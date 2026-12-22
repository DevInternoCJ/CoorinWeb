using Loki.DTOs.GespaDTOs;
using Loki.Mark.Procesos.Gespa.Arrepentimientos.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Procesos.Gespa.Arrepentimientos.Controllers
{
    [Route("api/[controller]")]
    [Tags("Procesos - ArrepentimientosGespa")]
    [ApiController]
    [Authorize]
    [SwaggerTag("Controladores de la pestaña Gespa/Arrepentimientos.")]
    public class ArrepentimientosGespaController : ControllerBase
    {
        private readonly IArrepentimientosGespaDAOs _arrepentimientosGespaInterfaces;

        public ArrepentimientosGespaController(IArrepentimientosGespaDAOs arrepentimientosGespaInterfaces)
        {
            _arrepentimientosGespaInterfaces = arrepentimientosGespaInterfaces;
        }

        [HttpPost("Buscar")]
        [SwaggerOperation(
            Summary = "Arrepentimientos Gespa Búsqueda - Padrino",
            Description = "Hace una búsqueda de la cuenta segun el criterio seleccionado."
        )]
        public async Task<IActionResult> ValidateArrepentimientoBusqueda([FromBody]DefinicionBusqueda request)
        {
            // El servidor sale de la sesión; el que venga en el body se ignora.
            request.Servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(request.Servidor))
            {
                return Unauthorized(new { error = "El token no contiene el claim Servidor requerido." });
            }

            var resultadoArrepentimientoBusqueda = await _arrepentimientosGespaInterfaces.ValidateArrepentimientoBusqueda(request);

            if (resultadoArrepentimientoBusqueda != null)
            {
                return Ok(resultadoArrepentimientoBusqueda);
            }
            else
            {
                return BadRequest(new { error = "No se encontró información de la cuenta con los parámetros proporcionados." });
            }

        }

        [HttpPost("Arrepentimiento")]
        [SwaggerOperation(
            Summary = "Arrepentimientos Gespa - Padrino",
            Description = "Realiza el arrepentimiento de la cuenta segun el criterio seleccionado."
        )]
        public async Task<IActionResult> ValidateArrepentimiento([FromBody] Arrepentimiento request)
        {
            // El servidor sale de la sesión; el que venga en el body se ignora.
            request.Servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(request.Servidor))
            {
                return Unauthorized(new { error = "El token no contiene el claim Servidor requerido." });
            }
            // Quien ejecuta la acción es siempre el titular de la sesión.
            if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
            {
                return Unauthorized(new { error = "El token no contiene un claim idEjecutivo válido." });
            }
            request.idEjecutivo = idEjecutivo;

            var resultadoArrepentimiento = await _arrepentimientosGespaInterfaces.ValidateArrepentimiento(request);

            if(resultadoArrepentimiento == null)
            {
                return Ok("Actualizacion de manera correcta.");
            }
            else
            {
                return BadRequest(new { error = "No se pudo procesar el arrepentimiento con los parámetros proporcionados." });
            }

        }


    }
}
