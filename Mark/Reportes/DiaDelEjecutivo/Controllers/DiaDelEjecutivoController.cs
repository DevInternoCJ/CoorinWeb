using Loki.DTOs.DiaDelEjecutivoDTOs;
using Loki.Mark.Reportes.DiaDelEjecutivo.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;
using System.Globalization;

namespace Loki.Mark.Reportes.DiaDelEjecutivo.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [SwaggerTag("Controladores de DiaDelEjecutivo")]
    [Tags("Reportes - DiaDelEjecutivo")]
    public class DiaDelEjecutivoController : ControllerBase
    {
        private readonly IDiaDelEjecutivoDAOs _diaDelEjecutivoInterfaces;

        public DiaDelEjecutivoController(IDiaDelEjecutivoDAOs diaDelEjecutivoInterfaces)
        {
            _diaDelEjecutivoInterfaces = diaDelEjecutivoInterfaces;
        }

        [HttpPost("DiaDelEjecutivo")]
        [Authorize]
        [SwaggerOperation(
            Summary = "DiaDelEjecutivo - Padrino",
            Description = "Muestra los tiempos del ejecutivo durante un día."
        )]
        public async Task<IActionResult> ValidateDiaDelEjecutivo([FromBody] DiaDelEjecutivoDTOs request)
        {
            // Se conserva el servidor en el body por compatibilidad, pero el contexto de base viene del JWT.
            if (string.IsNullOrWhiteSpace(request.servidor))
            {
                return BadRequest(new { error = "Servidor es obligatorio." });
            }
            if (!DateTime.TryParseExact(request.fecha, "yyyy-MM-dd", CultureInfo.InvariantCulture,
                    DateTimeStyles.None, out var fechaSolicitada))
            {
                return BadRequest(new { error = "fecha es obligatoria y debe tener formato yyyy-MM-dd." });
            }
            var fechaMinima = new DateTime(2016, 6, 23);
            var fechaMaxima = DateTime.Today.AddDays(-1);
            if (fechaSolicitada.Date < fechaMinima)
                return BadRequest(new { error = $"fecha no puede ser anterior al {fechaMinima:yyyy-MM-dd}." });
            if (fechaSolicitada.Date > fechaMaxima)
                return BadRequest(new { error = $"fecha no puede ser posterior al {fechaMaxima:yyyy-MM-dd}." });
            var servidorClaim = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidorClaim))
                return Unauthorized(new { error = "Claim 'Servidor' no encontrado." });

            if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, NumberStyles.None,
                    CultureInfo.InvariantCulture, out var idEjecutivoAutenticado) || idEjecutivoAutenticado <= 0)
                return Unauthorized(new { error = "Claim 'idEjecutivo' no encontrado o inválido." });

            if (!int.TryParse(request.idEjecutivo, NumberStyles.None, CultureInfo.InvariantCulture, out var idEjecutivo) || idEjecutivo <= 0)
                return BadRequest(new { error = "idEjecutivo debe ser un entero positivo." });

            request.servidor = servidorClaim;
            IEnumerable<DiaDelEjecutivoResultado> resultadoDiaDelEjecutivo;
            try
            {
                resultadoDiaDelEjecutivo = await _diaDelEjecutivoInterfaces.ValidateDiaDelEjecutivo(
                    request, idEjecutivoAutenticado);
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
            }

            if (resultadoDiaDelEjecutivo.Any())
            {
                return Ok(resultadoDiaDelEjecutivo);
            }
            else
            {
                return BadRequest(new { error = "No se encontró información con los parámetros proporcionados." });
            }

        }

    }
}
