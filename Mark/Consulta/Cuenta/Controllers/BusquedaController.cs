using Microsoft.AspNetCore.Mvc;
using Loki.DTOs.BusquedaDTOs; // Asegúrate de que este using sea correcto para tus DTOs de búsqueda
using Loki.DTOs.Global;
using Loki.Mark.Consulta.Cuenta.Interfaces; // Asegúrate de que IBusqueda esté aquí
using Microsoft.AspNetCore.Authorization; // Para el atributo [Authorize]
using System.IO; // Para Path
using System.Net.Mime; // Para MediaTypeNames
using System.Threading.Tasks; // Para Task
using Microsoft.AspNetCore.Http;
using Swashbuckle.AspNetCore.Annotations;
using Loki.Global;
using System.Data;
using static CoorinWeb.Loki.Global.AccionamientosQueryHelper;
using CoorinWeb.Loki.Global;
using Loki.Mark.Administracion.Carteras.Interfaces;
using Loki.Mark.Administracion.Campanias.Interfaces;
using Loki.DTOs.GeneralesDTOs;
using Loki.Mark.Consulta.Generales.DAOs;
using Loki.Mark.Consulta.Generales.Interfaces;
using System.Collections;
using System.Globalization;
using System.Text.RegularExpressions;
using CoorinWeb.Loki.Common; // Para StatusCodes

namespace Loki.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Tags("Consulta - Busqueda")]
    //[Authorize] // Asegura que solo usuarios autenticados puedan acceder a este controlador
    public class BusquedasController : ControllerBase
    {
        private readonly IBusqueda _busquedasService; // Inyecta la interfaz del servicio de búsquedas
        private readonly IDbContextFactory _dbContextFactory;
        private readonly ILogger<BusquedasController> _logger;
        private readonly ICarterasDAOs _carterasDao;
        private readonly ICampaniasDao _campaniasDao;
        private readonly IGeneralesDao _generalesDao;

        public BusquedasController(IBusqueda busquedasService, ILogger<BusquedasController> logger, IDbContextFactory dbContextFactory, ICarterasDAOs carterasdao, ICampaniasDao campaniasDao, IGeneralesDao generalesDao)
        {
            _busquedasService = busquedasService;
            _logger = logger;
            _dbContextFactory = dbContextFactory;
            _carterasDao = carterasdao;
            _campaniasDao = campaniasDao;
            _generalesDao = generalesDao;
        }

        /// <summary>Lista las consultas guardadas por el ejecutivo autenticado y disponibles para una cartera.</summary>
        [HttpGet("consultas")]
        [Authorize]
        [SwaggerOperation(Summary = "Listar consultas guardadas", Description = "Devuelve consultas propias asociadas a la cartera seleccionada o a sus productos.")]
        [ProducesResponseType(typeof(IReadOnlyList<ConsultaResumenDto>), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public async Task<IActionResult> ListarConsultas([FromQuery] int idCartera)
        {
            var servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidor) ||
                !int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
                return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
            if (idCartera <= 0)
                return BadRequest(new { error = "idCartera debe ser un entero positivo." });

            return Ok(await _busquedasService.ListarConsultasAsync(servidor, idCartera));
        }

        /// <summary>Obtiene los filtros y agrupaciones de una consulta propia visible para la cartera.</summary>
        [HttpGet("consultas/{idConsulta:int}")]
        [Authorize]
        [SwaggerOperation(Summary = "Obtener detalle de consulta guardada", Description = "Solo devuelve consultas del ejecutivo autenticado disponibles para la cartera.")]
        [ProducesResponseType(typeof(ConsultaConfigDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> ObtenerConsulta([FromRoute] int idConsulta, [FromQuery] int idCartera)
        {
            var servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidor) ||
                !int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
                return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
            if (idConsulta <= 0 || idCartera <= 0)
                return BadRequest(new { error = "idConsulta e idCartera deben ser enteros positivos." });

            var consulta = await _busquedasService.ObtenerConsultaGuardadaAsync(servidor, idConsulta, idCartera);
            return consulta == null
                ? NotFound(new { error = "La consulta no existe, no pertenece al ejecutivo o no está disponible para la cartera." })
                : Ok(consulta);
        }

        /// <summary>
        /// Realiza una búsqueda de cuentas basada en los criterios proporcionados.
        /// Este endpoint procesa los filtros y agrupaciones, y devuelve un resultado
        /// que puede ser un resumen en JSON o un enlace para descargar un Excel.
        /// </summary>
        /// <param name="criteria">DTO con los criterios de búsqueda (filtros, agrupaciones, tipo de resultado, etc.).</param>
        /// <returns>Un SearchResultDto con el mensaje de resultado, datos (si es conteo) o ruta de descarga (si es detalle).</returns>
        [HttpPost("realizar-busqueda")]
        [Authorize]
        [SwaggerOperation(
            Summary = "Realizar Busqueda - Irene",
            Description = "Realiza una búsqueda por idConsulta o filtros/agrupaciones. IdProducto=0 consulta la vista general de la cartera."
            )]
        public async Task<IActionResult> RealizarBusqueda([FromBody] SearchCriteriaDto criteria)
        {
            try
            {
                // El body conserva Servidor/JerarquiaEjecutivo por compatibilidad,
                // pero la identidad y el nivel de enmascaramiento salen del JWT
                // y de la jerarquía vigente en Collection.
                var servidorClaim = User.FindFirst("Servidor")?.Value;
                if (string.IsNullOrWhiteSpace(servidorClaim) ||
                    !int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) ||
                    idEjecutivo <= 0)
                {
                    return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
                }

                if (criteria.IdProducto < 0 || criteria.IdCartera <= 0)
                    return BadRequest(new { error = "Debe proporcionar un IdCartera válido e IdProducto igual o mayor que cero (cero indica consulta general de cartera)." });

                int jerarquiaEjecutivo;
                using (var connection = _dbContextFactory.GetSqlConnection(servidorClaim, "Collection"))
                {
                    jerarquiaEjecutivo = await ClasesCoorinMethods.ObtenerJerarquiaEjecutivo(connection, idEjecutivo);
                }

                if (jerarquiaEjecutivo <= 0)
                    return Unauthorized(new { error = "El ejecutivo autenticado no tiene una jerarquía vigente." });

                // Llamada al servicio de búsqueda
                var result = await _busquedasService.RealizaBusqueda(
                    idProducto: criteria.IdProducto,
                    idCartera: criteria.IdCartera,
                    servidor: servidorClaim,
                    esDetalleResultado: criteria.EsDetalleResultado,
                    jerarquiaEjecutivo: jerarquiaEjecutivo,
                    idConsulta: criteria.IdConsulta,
                    parametrosExtra: criteria.Parametros,
                    agruparExtra: criteria.Agrupar,  // ← Pasar las agrupaciones
                    desdeFecha: criteria.DesdeFecha,
                    idEjecutivo: idEjecutivo
                );

                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message });
            }
        }


        /// <summary>
        /// Permite la descarga de un archivo Excel previamente generado por una búsqueda de detalle.
        /// El frontend llamará a este endpoint con el nombre del archivo recibido en el SearchResultDto.
        /// </summary>
        /// <param name="filename">El nombre del archivo Excel a descargar (sin ruta, solo el nombre).</param>
        /// <returns>El archivo Excel como un flujo de bytes para descarga.</returns>
        [HttpGet("download-excel")]
        [Authorize]
        [SwaggerOperation(
            Summary = "Descargar Excel de búsqueda",
            Description = "Descarga un Excel de detalle generado por el ejecutivo autenticado."
            )]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        public IActionResult DownloadExcel([FromQuery] string filename)
        {
            if (string.IsNullOrWhiteSpace(filename) ||
                !Regex.IsMatch(filename, @"^(Cuentas|Generales)_[0-9a-fA-F]{32}\.xlsx$", RegexOptions.CultureInvariant))
                return BadRequest("El nombre del archivo no es válido.");

            string? servidorClaim = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidorClaim) ||
                !int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
                return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });

            string carpetaExcel = Path.Combine(Directory.GetCurrentDirectory(), "ExcelExports");
            string rutaArchivo = Path.Combine(carpetaExcel, filename);
            string rutaPropietario = rutaArchivo + ".owner";

            if (!System.IO.File.Exists(rutaArchivo) || !System.IO.File.Exists(rutaPropietario))
                return NotFound("El archivo no existe o ya no está disponible.");

            string propietario = System.IO.File.ReadAllText(rutaPropietario).Trim();
            string propietarioEsperado = $"{servidorClaim.Trim().ToLowerInvariant()}|{idEjecutivo.ToString(CultureInfo.InvariantCulture)}";
            if (!string.Equals(propietario, propietarioEsperado, StringComparison.Ordinal))
                return NotFound("El archivo no existe o ya no está disponible.");

            // Se envía desde el disco: los Excel por pestañas pueden pesar decenas de MB.
            return PhysicalFile(rutaArchivo, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", filename);
        }

        [HttpPost("guardar-consulta")]
        [Authorize]
        [SwaggerOperation(
           Summary = "Guardar/eliminar consulta - Irene",
           Description = "Se genera una consulta personalizada para reutilizarla posteriormente."
        )]

        public async Task<ActionResult<string>> GuardarConsulta([FromBody] GuardarConsultaRequest request)
        {
            string? servidorClaim = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidorClaim))
                return BadRequest(new { error = "No se encontró el claim 'Servidor' en el token." });

            if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
                idEjecutivoAutenticado <= 0)
            {
                return Unauthorized(new { error = "El token no contiene un claim idEjecutivo válido." });
            }

            // Legacy guarda la consulta para el usuario de la sesión actual;
            // conservar el campo del body, pero no confiar en él como autor.
            request.IdEjecutivo = idEjecutivoAutenticado;

            // Preparar DataTable de parámetros
 
            var parametros = new DataTable();
            parametros.Columns.Add("idConsulta", typeof(int)); 
            parametros.Columns.Add("Concepto", typeof(string));
            parametros.Columns.Add("Campo", typeof(string));
            parametros.Columns.Add("Valores", typeof(string));
            parametros.Columns.Add("Parámetros", typeof(string));
            parametros.Columns.Add("Dato", typeof(string));

            foreach (var p in request.Parametros)
            {
                var row = parametros.NewRow();
                row["Concepto"] = p.Concepto;
                row["Campo"] = p.Campo;
                row["Valores"] = p.Valores;
                row["Parámetros"] = p.Parámetros;
                row["Dato"] = p.Dato;
                parametros.Rows.Add(row);
            }

            // Preparar DataTable de agrupar
            var agrupar = new DataTable();
            agrupar.Columns.Add("idConsulta", typeof(int)); 
            agrupar.Columns.Add("Campo", typeof(string));
            agrupar.Columns.Add("Concepto", typeof(string));

            foreach (var a in request.Agrupar)
            {
                var row = agrupar.NewRow();
                row["Campo"] = a.Campo;
                row["Concepto"] = a.Concepto;
                agrupar.Rows.Add(row);
            }

            string tipoBase = "Collection";

            var result = await _busquedasService.GuardarConsulta(
                request.idConsulta,          
                request.NombreConsulta,
                request.IdProducto,
                request.IdCartera,
                parametros,
                agrupar,
                request.Desde,
                request.IdEjecutivo,
                servidorClaim,
                tipoBase
            );

            if (result.StartsWith("Error:", StringComparison.OrdinalIgnoreCase))
                return BadRequest(result);

            return Ok(result);
        }

        [HttpPost("carga-filas-trabajo")]
        [Authorize]
        [SwaggerOperation(
            Summary = "Cargar filas de búsqueda dinámica a campaña",
            Description = "Genera la consulta de filas de trabajo con los criterios recibidos y la carga en una campaña del ejecutivo autenticado.")]
        public async Task<IActionResult> CargarFilasDeTrabajo([FromBody] CargaFilasTrabajo request)
        {
            var servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidor) ||
                !int.TryParse(User.FindFirst("idEjecutivo")?.Value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var idEjecutivo) ||
                idEjecutivo <= 0)
                return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });

            if (request.IdCampania <= 0 || request.IdCartera <= 0 || request.IdProducto < 0)
                return BadRequest(new { error = "IdCampania e IdCartera deben ser positivos; IdProducto debe ser cero o positivo." });

            // La misma ruta atiende Cuentas y Generales; el concepto de los criterios indica el origen.
            var conceptoGenerales = request.Parametros.Select(p => p.Concepto)
                .Concat(request.Agrupar.Select(a => a.Concepto))
                .FirstOrDefault(GeneralesDao.EsConceptoGenerales);

            if (request.IdConsulta.HasValue && conceptoGenerales == null)
                return BadRequest(new { error = "Para una consulta guardada use POST /api/carteras/cargar-consulta. Esta ruta recibe criterios dinámicos." });

            try
            {
                if (await _campaniasDao.GetCampañaDelEncargado(servidor, idEjecutivo, request.IdCampania) == null)
                    return Forbid();

                string query;
                bool incluirUsuario = request.IncluirUsuario;
                bool incluirTelefono = request.IncluirTelefono;
                if (conceptoGenerales != null)
                {
                    query = await _generalesDao.GenerarQueryFilasTrabajoAsync(
                        request.IdCartera,
                        servidor,
                        idEjecutivo,
                        request.IdConsulta,
                        request.Parametros.Select(p => new ParameterDto
                        {
                            Concepto = p.Concepto, Campo = p.Campo, Valores = p.Valores, Parámetros = p.Parámetros, Dato = p.Dato
                        }),
                        request.Agrupar.Select(a => new AgruparDTO { Concepto = a.Concepto, Campo = a.Campo }),
                        request.DesdeFecha);

                    // frmCargaFilas deshabilita Usuario para Teléfonos y Teléfono para Negociaciones.
                    incluirUsuario &= !conceptoGenerales.Trim().Equals("Teléfonos", StringComparison.OrdinalIgnoreCase);
                    incluirTelefono &= !conceptoGenerales.Trim().Equals("Negociaciones", StringComparison.OrdinalIgnoreCase);
                }
                else
                {
                    query = await _busquedasService.GenerarQueryFilasTrabajoAsync(
                        request.IdProducto,
                        request.IdCartera,
                        servidor,
                        request.Parametros,
                        request.Agrupar,
                        request.DesdeFecha);
                }

                // El generador siempre selecciona idCuenta; el checkbox Legacy
                // chkCuenta está marcado y deshabilitado.
                var resultado = await _carterasDao.CargaFilasConsulta(
                    request.IdCampania,
                    query,
                    incluirUsuario,
                    incluirTelefono,
                    servidor);

                return Ok(new { mensaje = "Filas de trabajo cargadas correctamente.", resultado });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error al cargar filas de trabajo desde búsqueda dinámica.");
                return StatusCode(500, new { error = "Ocurrió un error al cargar las filas de trabajo." });
            }
        }

        // The original unfinished prototype is retained below as historical context.
        //[HttpPost("carga-filas-trabajo")]
        //[SwaggerOperation(
        //      Summary = "cargar filas de trabajo - Irene",
        //      Description = "Carga filas de trabajo a una campaña en búsqueda (admite idConsulta + parámetros/agrupaciones dinámicos)"
        //  )]

       
        //public async Task<IActionResult> CargarFilasDeTrabajo([FromBody] CargaFilasTrabajo request)
        //{
        //    try
        //    {
                
        //        string? servidorClaim = User.FindFirst("Servidor")?.Value;
        //        if (string.IsNullOrWhiteSpace(servidorClaim))
        //            return BadRequest(new { error = "No se encontró el claim 'Servidor' en el token." });

        
        //        await ConsultaGenerador.CargarDesdeBDAsync(_dbContextFactory, servidorClaim);

        //        ArrayList columnas = new ArrayList();
        //        string queryFinal;


        //        if (request.IdConsulta.HasValue)
        //        {
        //            var consulta = ConsultaGenerador.ObtenerConsulta(request.IdConsulta.Value);
        //            if (consulta == null)
        //                return BadRequest(new { error = $"No se encontró la consulta con ID {request.IdConsulta.Value}" });

        //            _logger.LogInformation($"Consulta encontrada: {consulta["NombreConsulta"]}");

        //            var queryData = ConsultaGenerador.QueryCuentas(request.IdConsulta.Value, ref columnas);
        //            if (string.IsNullOrEmpty(queryData.Query))
        //                return BadRequest(new { error = "No se pudo generar la consulta SQL base." });

        //            queryFinal = queryData.Query;
        //        }
        //        else
        //        {
        //            //  Generar consulta dinámica desde parámetros
        //            var tblParametros = AccionamientosQueryHelper.Ejecutivo1.TablaParámetros;
        //            var tblAgrupar = AccionamientosQueryHelper.Ejecutivo1.TablaAgrupar;

        //            tblParametros.Rows.Clear();
        //            tblAgrupar.Rows.Clear();


        //            tblParametros.Rows.Add("idCartera", "=", request.IdCartera.ToString(), "AND", "int");

        //            // Agregar parámetros adicionales dinámicamente
        //            foreach (var p in request.Parametros)
        //                tblParametros.Rows.Add(p.Concepto, p.Campo, p.Valores, "AND", p.Dato);

        //            // Agregar agrupaciones dinámicas
        //            foreach (var g in request.Agrupar)
        //                tblAgrupar.Rows.Add(g.Concepto, g.Campo);

        //            var queryData = ConsultaGenerador.GeneraQueryCuentas(
        //                request.IdCartera,
        //                tblParametros,
        //                tblAgrupar,
        //                Resultado.Detalle,
        //                DateTime.Today.AddMonths(-1),
        //                request.IdCartera,
        //                ref columnas
        //            );

        //            queryFinal = queryData.Query;
        //        }

        //        _logger.LogInformation($"Query generada final (antes de limpiar):\n{queryFinal}");

        //        // 5Limpiar filtros vacíos para que la query no rompa
        //        queryFinal = LimpiarFiltrosVacios(queryFinal);

        //        _logger.LogInformation($"Query final limpia:\n{queryFinal}");


        //        var resultado = await _carterasDao.CargaFilasConsulta(
        //            request.IdCampania,
        //            queryFinal,
        //            request.IncluirUsuario,
        //            request.IncluirTelefono,
        //            servidorClaim
        //        );

        
        //        return Ok(new
        //        {
        //            mensaje = "Filas de trabajo cargadas correctamente.",
        //            columnasGeneradas = columnas,
        //            queryGenerada = queryFinal,
        //            resultado
        //        });
        //    }
        //    catch (Exception ex)
        //    {
        //        _logger.LogError(ex, "Error al cargar filas de trabajo");
        //        return StatusCode(500, new { error = $"Error al cargar filas de trabajo: {ex.Message}" });
        //    }
        //}


        //private string LimpiarFiltrosVacios(string query)
        //{
        //    if (string.IsNullOrWhiteSpace(query)) return query;

        //    var lines = query.Split('\n')
        //                     .Select(l => l.TrimEnd())
        //                     .Where(l =>
        //                     {

        //                         if (l.EndsWith("IN (AND)", StringComparison.OrdinalIgnoreCase)) return false;
        //                         if (l.EndsWith("AND") && l.Contains("C.id")) return false;
        //                         return true;
        //                     });

        //    return string.Join("\n", lines);
        //}


    }

}
