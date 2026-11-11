using System.Collections;
using CoorinWeb.Loki.Global;
using Loki.DTOs.CampaniasDTOs;
using Loki.Global;
using Loki.Global.DAOs;
using Loki.Mark.Administracion.Campanias.Interfaces;
using Loki.Mark.Administracion.Carteras.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Swashbuckle.AspNetCore.Annotations;
using static CoorinWeb.Loki.Global.AccionamientosQueryHelper;

namespace Loki.Mark.Administracion.Carteras.Controllers
{


	[ApiController]
	[Route("api/carteras")]
    [Tags("Administración - carteras")]
    public class CarterasController : ControllerBase
	{
		private readonly ICarterasService _carterasService;
		private readonly ICarterasDAOs _carterasDao;
		private readonly ICampaniasDao _campaniasDao;
		private readonly IDbContextFactory _dbContFactory;
		private readonly IInfoEjecutivoDao _infoEjecutivo;
		private readonly ILogger<CarterasController> _logger;
		private readonly IDbContextFactory dbContextFactory;
		private readonly IConsultaConfigDAO _consultaConfigDAO;
		public CarterasController(ICarterasService campaniasService, ICarterasDAOs carterasDao, ICampaniasDao campaniasDao, IDbContextFactory contextfactory, IInfoEjecutivoDao infoEjecutivo, ILogger<CarterasController> logger, IDbContextFactory dbContextFactory, IConsultaConfigDAO consultaConfigDAO)
		{
			_carterasService = campaniasService;
			_carterasDao = carterasDao;
			_campaniasDao = campaniasDao;

			_dbContFactory = contextfactory;
			_infoEjecutivo = infoEjecutivo;
			_logger = logger;
			this.dbContextFactory = dbContextFactory;
			_consultaConfigDAO = consultaConfigDAO;
		}
		//[HttpGet("get-carteras")]
		//[Authorize]
		//[SwaggerOperation(
		//    Summary = "Carteras",
		//    Description = "obtiene una lista de carteras existentes del servidor"
		//    )]
		//public async Task<IActionResult> GetCuentas([FromQuery] string tipoBase)
		//{
		//    // Extraer el servidor del token
		//    //var servidorClaim = User.Claims.FirstOrDefault(c => c.Type == "servidor");
		//    string? servidorClaim = User.FindFirst("Servidor")?.Value;
		//    if (string.IsNullOrWhiteSpace(servidorClaim))
		//    {
		//        return BadRequest(new { error = "No se encontró el claim 'Servidor' en el token." });
		//    }
		//    //var servidor = servidorClaim.Value;

		//    if (string.IsNullOrWhiteSpace(tipoBase))
		//    {
		//        return BadRequest(new { error = "El tipo de base es obligatorio." });
		//    }
		//    var cuentas = await _carterasService.GetCarteras(servidorClaim, tipoBase);
		//    if (cuentas == null || cuentas.Count == 0)
		//    {
		//        return NotFound(new { error = "No se encontraron cuentas." });
		//    }
		//    return Ok(cuentas);
		//}


		//[HttpGet("get-carteras-productos")]
		//[Authorize]
		//[SwaggerOperation(
		//    Summary = "Obtener carteras productos",
		//    Description = ""
		//    )]
		//public async Task<IActionResult> GetCuentasProductos(string servidor, string tipobase)
		//{
		//    if (string.IsNullOrWhiteSpace(servidor) || string.IsNullOrWhiteSpace(tipobase))
		//    {
		//        return BadRequest(new { error = "Servidor y tipo de base son obligatorios." });
		//    }
		//    var cuentas = await _carterasService.GetCarterasProductos(servidor, tipobase);
		//    if (cuentas == null || cuentas.Count == 0)
		//    {
		//        return NotFound(new { error = "No se encontraron cuentas." });
		//    }
		//    return Ok(cuentas);
		//}

		[HttpPost("nueva-campania")]
		[Authorize]
		[SwaggerOperation(
			Summary = "Inserta Campaña - Irene",
			Description = "Crea una nueva campaña."
			)]

		public async Task<ActionResult<object>> NuevaCampaña([FromBody] CampañaDTO request)
		{
			if (!ModelState.IsValid)
			{
				return BadRequest(ModelState);
			}
			string? servidor = User.FindFirst("Servidor")?.Value;
			if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
				idEjecutivoAutenticado <= 0)
				return Unauthorized(new { Error = "El token no contiene un claim idEjecutivo válido." });

			if (string.IsNullOrWhiteSpace(servidor))
			{
				return Unauthorized(new { Error = "No se encontró la información del servidor en el token." });
			}

			try
			{
				// Legacy atribuye la campaña al ejecutivo de la sesión, no a un
				// identificador seleccionable en el formulario.
				request.IdEjecutivoInsert = idEjecutivoAutenticado;
				bool insercionExitosa = await _carterasDao.NuevaCampaña(request, servidor);

				if (insercionExitosa)
				{
					return StatusCode(201, new { Message = "Campaña creada correctamente." });
				}
				else
				{
					return StatusCode(500, new { Error = $"Error al crear la campaña en el servidor {servidor}: No se insertó ninguna fila." });
				}
			}
			catch (SqlException ex)
			{
				return StatusCode(500, new { Error = $"Error en la base de datos al crear la campaña: {ex.Message}" });
			}
			catch (Exception ex)
			{
				return StatusCode(500, new { Error = $"Error inesperado al crear la campaña: {ex.Message}" });
			}
		}

		[HttpDelete("eliminar-campania")]
		[Authorize]
		[SwaggerOperation(
			Summary = "Eliminar Campaña - Irene",
			Description = "Elimina una campaña de la db Memory."
		//Description = ""
		)]
		public async Task<ActionResult<string>> EliminarCampaña([FromQuery] int idCampaña)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			if (string.IsNullOrWhiteSpace(servidorClaim) ||
				!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
				idEjecutivoAutenticado <= 0)
			{
				return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
			}
			if (idCampaña <= 0) return BadRequest("El parámetro 'idCampaña' es inválido.");
			if (await ObtenerCampañaDelEncargadoAsync(servidorClaim, idEjecutivoAutenticado, idCampaña) == null)
				return Forbid();

			var resultado = await _carterasDao.EliminarCampaña(idCampaña, servidorClaim);
			if (resultado.StartsWith("Error:", StringComparison.OrdinalIgnoreCase))
			{
				return BadRequest(resultado);
			}
			else
			{
				return Ok(resultado);
			}
		}


		[HttpPut("limpiar-campania")]
		[Authorize]
		[SwaggerOperation(
		Summary = "Limpiar Campaña - Irene",
			Description = "Elimina el número de cuentas de la campaña correspondiente reseteandolo a 0."
		)]
		public async Task<ActionResult<string>> LimpiarCampaña([FromQuery] int idCampaña)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			if (string.IsNullOrWhiteSpace(servidorClaim) ||
				!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
				idEjecutivoAutenticado <= 0)
			{
				return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
			}
			if (idCampaña <= 0) return BadRequest("El parámetro 'idCampaña' es inválido.");
			if (await ObtenerCampañaDelEncargadoAsync(servidorClaim, idEjecutivoAutenticado, idCampaña) == null)
				return Forbid();

			var resultado = await _carterasDao.LimpiarCampaña(idCampaña, servidorClaim);
			if (resultado.StartsWith("Error:", StringComparison.OrdinalIgnoreCase))
			{
				return BadRequest(resultado);
			}
			else
			{
				return Ok(resultado);
			}
		}



		[HttpPost("asigna-ejecutivos-campaña")]
		[Authorize]
		[SwaggerOperation(
		   Summary = "Asigna Ejecutivos - Irene",
			Description = "Se asigna un ejecutivo a la campaña indicada."
		   )]
		public async Task<ActionResult<string>> AsignaEjecutivoCampaña([FromQuery] bool inserta, int idCampaña, [FromQuery] int idEjecutivo)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			if (string.IsNullOrWhiteSpace(servidorClaim) ||
				!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
				idEjecutivoAutenticado <= 0)
			{
				return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
			}
			if (idCampaña <= 0 || idEjecutivo <= 0) return BadRequest("Parámetros inválidos.");

			using (var connection = dbContextFactory.GetSqlConnection(servidorClaim, "Collection"))
			{
				var dependientes = await ClasesCoorinMethods.GetIdEjecutivosPropiosAsync(
					connection, idEjecutivoAutenticado, soloDescendientes: true);
				if (!dependientes.Contains(idEjecutivo))
					return Forbid();
			}

			// Legacy solo permite actuar sobre campañas de la lista obtenida para
			// el encargado autenticado. Reutilizar el mismo SP/listado evita confiar
			// en un idCampaña ajeno recibido por query string.
			var campañaSeleccionada = await ObtenerCampañaDelEncargadoAsync(
				servidorClaim, idEjecutivoAutenticado, idCampaña);
			if (campañaSeleccionada == null)
				return Forbid();
			if (!campañaSeleccionada.TryGetValue("Encendida", out var valorEncendida) ||
				valorEncendida == null || valorEncendida == DBNull.Value)
				return StatusCode(500, "La consulta de campañas no devolvió el estado Encendida.");
			bool encendida;
			try
			{
				encendida = Convert.ToBoolean(valorEncendida);
			}
			catch (FormatException)
			{
				return StatusCode(500, "La consulta de campañas devolvió un estado Encendida inválido.");
			}

			try
			{
				var resultado = await _carterasDao.AsignaEjecutivoCampaña(
					inserta, idCampaña, idEjecutivo, encendida, servidorClaim);
				return string.IsNullOrWhiteSpace(resultado) || resultado.StartsWith("Error")
					? StatusCode(500, resultado ?? "Error al asignar ejecutivo.")
					: Ok(resultado);
			}
			catch (ArgumentException ex) { return BadRequest(ex.Message); }
			catch (Exception ex) { return StatusCode(500, $"Error inesperado: {ex.Message}"); }
		}


		[HttpGet("FilasRestantesPorCampaña")]
		[Authorize]
		[SwaggerOperation(
			 Summary = "Actualiza Avance - Irene",
			 Description = "Se obtiene un registro de las filas restantes por idcampaña con avance calculado."
		 )]
		public async Task<IActionResult> GetFilasRestantesPorCampaña(
			 [FromQuery] int idEncargado,  // Quitar el "?" y el "= null"
			 [FromQuery] short? idCartera = null,
			 [FromQuery] short? idProducto = null)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			if (string.IsNullOrWhiteSpace(servidorClaim) ||
				!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
				idEjecutivoAutenticado <= 0)
			{
				return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
			}
			if (idEncargado <= 0)
				return BadRequest("El parámetro 'idEncargado' debe ser positivo.");
			// En Legacy el avance se actualiza para las campañas cargadas por el
			// ejecutivo de sesión; el parámetro se conserva, pero no autoriza otro encargado.
			if (idEncargado != idEjecutivoAutenticado)
				return Forbid();

			try
			{
				var resultado = await _carterasService.GetAvanceCompletoCampañas(servidorClaim, idEjecutivoAutenticado, idCartera, idProducto);

				return resultado == null || !resultado.Any()
					? NotFound("No se encontraron datos.")
					: Ok(resultado);
			}
			catch (Exception ex)
			{
				return StatusCode(500, $"Error inesperado: {ex.Message}");
			}
		}
		[HttpGet("Top100Filas")]
		[Authorize]
		[SwaggerOperation(
			Summary = "Top 100 Filas - Irene",
			Description = "Se obtiene un conjunto de registros de la tabla FilasDeTrabajo correspondientes a la campaña seleccionada."
			)]
		public async Task<IActionResult> Top100Filas([FromQuery] int idCampaña)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			if (string.IsNullOrWhiteSpace(servidorClaim) ||
				!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
				idEjecutivoAutenticado <= 0)
			{
				return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
			}

			if (idCampaña <= 0)
				return BadRequest("El parámetro 'idCampaña' es inválido.");
			if (await ObtenerCampañaDelEncargadoAsync(servidorClaim, idEjecutivoAutenticado, idCampaña) == null)
				return Forbid();
			try
			{
				var resultado = await _carterasService.Top100Filas(idCampaña, servidorClaim);
				return resultado == null || !resultado.Any()
					? NotFound("No se encontraron datos.")
					: Ok(resultado);
			}
			catch (Exception ex)
			{
				return ex is ArgumentException
					? BadRequest(ex.Message)
					: StatusCode(500, $"Error inesperado: {ex.Message}");
			}
		}

		[HttpPost("cargar-consulta")]
		[Authorize]
		[SwaggerOperation(
			   Summary = "Cargar Consulta - Irene",
			   Description = "Carga filas de trabajo a una campaña."
		   )]
		public async Task<IActionResult> CargarFilasDesdeConsulta([FromBody] CargaConsultaRequest request)
		{
			try
			{
				string? servidorClaim = User.FindFirst("Servidor")?.Value;
				if (string.IsNullOrWhiteSpace(servidorClaim) ||
					!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
					idEjecutivoAutenticado <= 0)
					return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
				if (request.IdCampania <= 0) return BadRequest("El Id de campaña es inválido.");
				if (request.IdCartera <= 0) return BadRequest(new { error = "IdCartera es obligatorio y debe ser positivo." });
				if (await ObtenerCampañaDelEncargadoAsync(servidorClaim, idEjecutivoAutenticado, request.IdCampania) == null)
					return Forbid();
				if (!request.IdConsulta.HasValue || request.IdConsulta.Value <= 0)
					return BadRequest(new { error = "El Id de consulta es requerido y debe ser positivo." });

				_logger.LogInformation($"Iniciando carga de consulta: Campaña={request.IdCampania}, Consulta={request.IdConsulta}");


				await ConsultaGenerador.CargarDesdeBDAsync(_dbContFactory, servidorClaim);
				var configVisible = await _consultaConfigDAO.GetConsultaConfigAsync(
					servidorClaim, request.IdConsulta.Value, request.IdCartera);
				if (configVisible == null)
					return BadRequest(new { error = $"La consulta {request.IdConsulta.Value} no está disponible para la cartera {request.IdCartera}." });

				_logger.LogInformation($"Consulta encontrada: {request.IdConsulta.Value}");

				ArrayList columnas = new ArrayList();
				_ = ConsultaGenerador.QueryCuentas(request.IdConsulta.Value, ref columnas);
				var parametros = AccionamientosQueryHelper.Ejecutivo1.CrearTablaParametros();
				var agrupar = AccionamientosQueryHelper.Ejecutivo1.CrearTablaAgrupar();
				foreach (var parametro in configVisible.Parametros)
					parametros.Rows.Add(parametro.Concepto, parametro.Campo, parametro.Valores, parametro.Parametros, parametro.Dato);
				foreach (var agrupacion in configVisible.Agrupaciones)
					agrupar.Rows.Add(agrupacion.Concepto, agrupacion.Campo, agrupacion.Origen);

				var query = ConsultaGenerador.PreparaQueryBúsqueda(
					configVisible.IdProducto ?? 0, parametros, agrupar, CoorinWeb.Loki.Common.Resultado.Cuentas,
					configVisible.Desde ?? DateTime.Today.AddMonths(-1), request.IdCartera);
				if (string.IsNullOrEmpty(query))
					return BadRequest(new { error = "No se pudo generar la consulta SQL" });

				_logger.LogInformation($"Query generada para la consulta {request.IdConsulta.Value}.");
				var resultado = await _carterasDao.CargaFilasConsulta(
					request.IdCampania, query, request.IncluirUsuario, request.IncluirTelefono, servidorClaim);
				return Ok(new
				{
					mensaje = "Consulta ejecutada correctamente",
					//filasCargadas = resultado,
					columnasGeneradas = columnas,
					queryGenerada = query
				});
			}
			catch (ArgumentException ex)
			{
				_logger.LogWarning(ex, "Solicitud inválida al cargar consulta en campaña");
				return BadRequest(new { error = ex.Message });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error al ejecutar consulta");
				return StatusCode(500, new { error = $"Error al ejecutar consulta: {ex.Message}" });
			}
		}

		[HttpPost("cargar-archivo")]
		[Authorize]
		[SwaggerOperation(
		 Summary = "Cargar Archivo - Irene",
		 Description = "Carga filas de trabajo a una campaña desde un archivo Excel (.xlsx, .xls)."
	 )]
		[ProducesResponseType(StatusCodes.Status200OK)]
		[ProducesResponseType(StatusCodes.Status400BadRequest)]
		[ProducesResponseType(StatusCodes.Status500InternalServerError)]
		public async Task<IActionResult> CargarFilasDesdeArchivo([FromForm] CargaArchivoRequest request)
		{
			try
			{
				// 1. Validar claims y datos
				string? servidorClaim = User.FindFirst("Servidor")?.Value;
				if (string.IsNullOrWhiteSpace(servidorClaim) ||
					!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
					idEjecutivoAutenticado <= 0)
					return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });

				if (request.Archivo == null || request.Archivo.Length == 0)
					return BadRequest(new { error = "No se proporcionó archivo o está vacío." });

				if (request.IdCampania <= 0)
					return BadRequest(new { error = "El Id de campaña es requerido." });
				if (await ObtenerCampañaDelEncargadoAsync(servidorClaim, idEjecutivoAutenticado, request.IdCampania) == null)
					return Forbid();

				var extension = Path.GetExtension(request.Archivo.FileName).ToLower();
				if (extension != ".xlsx" && extension != ".xls")
					return BadRequest(new { error = "Solo se permiten archivos Excel (.xlsx, .xls)" });

				// 2. Procesar archivo y cargar filas
				var resultado = await _carterasService.CargarFilasDesdeArchivo(
					servidorClaim,
					request.IdCampania,
					request.IdCartera,
					request.Archivo
				);

				return Ok(new
				{
					mensaje = "carga filas procesadas correctamente",
					//filasCargadas = resultado.FilasCargadas,
					totalRegistros = resultado.TotalRegistros
				});
			}
			catch (Exception ex)
			{
				return StatusCode(500, new { error = $"Error al procesar archivo: {ex.Message}" });
			}
		}


		[HttpGet("ejecutivos-campaña")]
		[Authorize]
		[SwaggerOperation(
		   Summary = "Ejecutivos en Campaña - Irene",
		   Description = "Lista de los ejecutivos existentes en una campaña."
		   //Descripcion = ""
		   )]
		public async Task<IActionResult> EejecutivosEnCampaña([FromQuery] int idCampaña)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			if (string.IsNullOrWhiteSpace(servidorClaim) ||
				!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
				idEjecutivoAutenticado <= 0)
			{
				return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
			}

			if (idCampaña <= 0)
				return BadRequest("El parámetro 'idCampaña' es inválido.");
			if (await ObtenerCampañaDelEncargadoAsync(servidorClaim, idEjecutivoAutenticado, idCampaña) == null)
				return Forbid();
			try
			{
				var resultado = await _carterasService.EjecutivoDeCampaña(idCampaña, servidorClaim);
				return resultado == null || !resultado.Any()
					? NotFound("No se encontraron datos.")
					: Ok(resultado);
			}
			catch (Exception ex)
			{
				return ex is ArgumentException
					? BadRequest(ex.Message)
					: StatusCode(500, $"Error inesperado: {ex.Message}");
			}
		}

		private async Task<IDictionary<string, object>?> ObtenerCampañaDelEncargadoAsync(
			string servidor, int idEjecutivo, int idCampaña)
		{
			var campañas = await _campaniasDao.GetCampañasEncargado(servidor, idEjecutivo, null, null);
			return campañas?
				.OfType<IDictionary<string, object>>()
				.FirstOrDefault(fila =>
					fila.TryGetValue("idCampaña", out var id) &&
					int.TryParse(Convert.ToString(id), out var idDevuelto) &&
					idDevuelto == idCampaña);
		}
	}
}

