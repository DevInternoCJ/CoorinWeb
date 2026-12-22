using Loki.DTOs.GespaDTOs;
using Loki.Mark.Procesos.Gespa.Bloqueo_cuentas.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Procesos.Gespa.Bloqueo_cuentas.Controllers
{
    [Route("api/[controller]")]
    [Tags("Procesos - BloqueoCuentasGespa")]
    [ApiController]
    [Authorize]
    [SwaggerTag("Controladores de la pestaña Gespa/Bloqueo_Cuentas.")]
    public class BloqueoCuentasGespaController : ControllerBase
    {
        private readonly IBloqueoCuentasGespaDAOs _bloqueoCuentasGespaInterfaces;
        public BloqueoCuentasGespaController(IBloqueoCuentasGespaDAOs bloqueoCuentasGespaInterfaces)
        {
            _bloqueoCuentasGespaInterfaces = bloqueoCuentasGespaInterfaces;
        }

        [HttpPost("Buscar")]
        [SwaggerOperation(
            Summary = "Bloqueo Cuentas Gespa Búsqueda - Padrino",
            Description = "Hace una búsqueda de la cuenta."
        )]
        public async Task<IActionResult> ValidateBloqueoCuentasBusqueda([FromBody] BloqueoCuentasBusqueda request)
        {
            // El servidor sale de la sesión; el que venga en el body se ignora.
            request.servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(request.servidor))
            {
                return Unauthorized(new { error = "El token no contiene el claim Servidor requerido." });
            }
            // Quien ejecuta la acción es siempre el titular de la sesión.
            if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
            {
                return Unauthorized(new { error = "El token no contiene un claim idEjecutivo válido." });
            }
            request.idEjecutivo = idEjecutivo.ToString();

            var resultadoBloqueoCuentasBusqueda = await _bloqueoCuentasGespaInterfaces.ValidateBloqueoCuentasBusqueda(request);
            
            if (resultadoBloqueoCuentasBusqueda != null)
            {
                return Ok(resultadoBloqueoCuentasBusqueda);
            }
            else
            {
                return BadRequest(new { error = "No se encontró información de la cuenta con los parámetros proporcionados." });
            }



        }


        [HttpPost("Bloqueo")]
        [SwaggerOperation(
            Summary = "BloqueoCuentasGespa - Padrino",
            Description = "realiza un bloqueo de la cuenta."
        )]
        public async Task<IActionResult> ValidateBloqueoCuentas([FromBody] BloqueoCuentasBusqueda request)
        {
            // El servidor sale de la sesión; el que venga en el body se ignora.
            request.servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(request.servidor))
            {
                return Unauthorized(new { error = "El token no contiene el claim Servidor requerido." });
            }
            // Quien ejecuta la acción es siempre el titular de la sesión.
            if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
            {
                return Unauthorized(new { error = "El token no contiene un claim idEjecutivo válido." });
            }
            request.idEjecutivo = idEjecutivo.ToString();

            var resultadoBloqueoCuentas = await _bloqueoCuentasGespaInterfaces.ValidateBloqueoCuentas(request);

            if(resultadoBloqueoCuentas != null)
            {
                return Ok(resultadoBloqueoCuentas);
            }
            else
            {
                return BadRequest(new { error = "No se pudo realizar el bloqueo de la cuenta con los parámetros proporcionados." });
            }

        }



    }
}
