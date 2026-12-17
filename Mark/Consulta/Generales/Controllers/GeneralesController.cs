using CoorinWeb.Loki.Global;
using Loki.DTOs.BusquedaDTOs;
using Loki.DTOs.GeneralesDTOs;
using Loki.Mark.Administracion.Carteras.Interfaces;
using Loki.Mark.Consulta.Generales.Interfaces;
using Loki.Global;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Consulta.Generales.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Tags("Consulta - Generales")]
    public class GeneralesController : ControllerBase
    {
        private readonly IGeneralesService _generalesService; 
        private readonly IGeneralesDao _generalesDao;
        private readonly IDbContextFactory _dbContextFactory;
        public GeneralesController(IDbContextFactory dbContextFactory, IGeneralesService generalesService, IGeneralesDao generalesDao)
        {
            _generalesService = generalesService;
            _generalesDao = generalesDao;
            _dbContextFactory = dbContextFactory;

        }
        [HttpGet("carga-herramientas")]
        [Authorize]
        [SwaggerOperation(
            Summary = "Carga Herramientas - Irene",
            Description = "Carga las herramientas de una cartera especificada."
        )]
        public async Task<IActionResult> CargaHerramientas([FromQuery] int idCartera)
        {
            string tipoBase = "Collection";

            string? servidorClaim = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidorClaim))
            {
                return Unauthorized(new { error = "No se encontró el claim 'Servidor' en el token." });
            }
            try
            {
                var resultado = await _generalesService.CargaHerramienta(idCartera, servidorClaim);
                return Ok(resultado);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = "Ocurrió un error al procesar la solicitud." });
            }
        }

        [HttpGet("carga-municipios")]
        [Authorize]
        [SwaggerOperation(
            Summary = "Carga Municipios - Irene",
            Description = "Obtiene la lista de municipios activos de una cartera."
        )]
        public async Task<IActionResult> CargaMunicipios([FromQuery] int idCartera)
        {
            string? servidorClaim = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidorClaim))
            {
                return Unauthorized(new { error = "No se encontró el claim 'Servidor' en el token." });
            }
            try
            {
                var resultado = await _generalesService.CargaMunicipios(idCartera, servidorClaim);
                return Ok(resultado);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = "Ocurrió un error al procesar la solicitud." });
            }
        }
        //busqueda general
        [HttpPost("busqueda-general")]
        [Authorize]
        [SwaggerOperation(
            Summary = "realizar busqueda - irene",
            Description = "TipoResultado: 1=Contar registros del concepto, 2=Detalle, 3=Cuentas distintas (COUNT DISTINCT idCuenta), 4=Filas de Trabajo."
        )]
        public async Task<IActionResult> RealizaBusqueda([FromBody] SearchGeneral request)
        {
            if (request.TipoResultado is < 1 or > 4)
            {
                return BadRequest(new
                {
                    error = "TipoResultado debe ser 1 (Contar), 2 (Detalle), 3 (Cuentas distintas) o 4 (Filas de trabajo)."
                });
            }

            // Servidor y jerarquía son propiedades históricas del body, pero
            // nunca deben conceder acceso ni reducir el enmascaramiento: se
            // toman del JWT y de la jerarquía vigente en la base.
            var servidorClaim = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidorClaim) ||
                !int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) ||
                idEjecutivo <= 0)
            {
                return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
            }

            int jerarquia;
            try
            {
                using var connection = _dbContextFactory.GetSqlConnection(servidorClaim, "Collection");
                jerarquia = await ClasesCoorinMethods.ObtenerJerarquiaEjecutivo(connection, idEjecutivo);
            }
            catch (Exception)
            {
                return StatusCode(StatusCodes.Status500InternalServerError,
                    new { error = "No fue posible validar la jerarquía del ejecutivo autenticado." });
            }

            if (jerarquia <= 0)
                return Unauthorized(new { error = "El ejecutivo autenticado no tiene una jerarquía vigente." });

            // frmGenerales y frmCuentas solo muestran el modo Detalle cuando
            // la jerarquía Legacy es mayor que 1. No permitir omitir esa regla
            // enviando TipoResultado=2 directamente a la API.
            if (request.TipoResultado == 2 && jerarquia <= 1)
                return StatusCode(StatusCodes.Status403Forbidden,
                    new { error = "El modo Detalle requiere jerarquía mayor que 1." });

            var resultado = await _generalesDao.RealizaBusqueda(
                request.IdProducto,
                request.IdCartera,
                servidorClaim,
                request.TipoResultado,
                jerarquia,
                idEjecutivo,
                request.IdConsulta,
                request.ParametrosExtra,
                request.AgruparExtra,
                request.DesdeFecha
            );

            if (resultado.EsError)
                return BadRequest(resultado);

            return Ok(resultado);
        }

    }
}

