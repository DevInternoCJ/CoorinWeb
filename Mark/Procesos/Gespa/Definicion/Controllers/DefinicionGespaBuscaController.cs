using Loki.DTOs.GespaDTOs;
using Loki.Mark.Procesos.Gespa.Definicion.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Procesos.Gespa.Definicion.Controllers
{

    [Route("api/[controller]")]
    [Tags("Procesos - DefinicionGespaBusca")]
    [ApiController]
    [Authorize]
    [SwaggerTag("Controladores de la pestaña Gespa/Definicion.")]
    public class DefinicionGespaBuscaController : ControllerBase
    {
        private readonly IDefinicionGespaBuscaDAOs _definicionGespaInterfaces;

        public DefinicionGespaBuscaController(IDefinicionGespaBuscaDAOs definicionGespaInterfaces)
        {
            _definicionGespaInterfaces = definicionGespaInterfaces;
        }

        [HttpPost("Buscar")]
        [SwaggerOperation(
            Summary = "DefinicionBusqueda - Padrino",
            Description = "Hace una busqueda de la cuenta."
        )]
        public async Task<IActionResult> DefinicionGespaBusca([FromBody] DefinicionBusqueda request)
        {
            // El servidor sale de la sesión; el que venga en el body se ignora.
            request.Servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(request.Servidor))
            {
                return Unauthorized(new { error = "El token no contiene el claim Servidor requerido." });
            }

            var resultadoDefinicionBusqueda = await _definicionGespaInterfaces.ValidateDefinicionBusqueda(request);
            
            // El método QueryFirstOrDefaultAsync<T> de Dapper devuelve 'null' si no encuentra filas.
            if (resultadoDefinicionBusqueda == null)
            {
                // Si es NULL, la cuenta NO se encontró. Devolvemos 400 Bad Request.
                return BadRequest(new { error = "No se encontró información de la cuenta con los parámetros proporcionados." });
            }
            else
            {
                // Si NO es NULL, se encontró el objeto de la cuenta. Devolvemos 200 OK y el objeto.
                return Ok(resultadoDefinicionBusqueda);
            }

        }


        [HttpPost("Define")]
        [SwaggerOperation(
            Summary = "DefinicionGespa - Padrino",
            Description = "Define la cuenta la cuenta."
        )]
        public async Task<IActionResult> DefinicionGespa([FromBody] Define request)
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
            request.idEjecutivo = idEjecutivo.ToString();

            var resultadoDefinicion = await _definicionGespaInterfaces.ValidateDefinicion(request);

            if (string.IsNullOrEmpty(resultadoDefinicion))
            {
                // ESCENARIO 2: No hay mensaje o la cadena está vacía (Validación Exitosa)
                // Esto significa que el proceso de la base de datos no devolvió ninguna condición especial.             

                return Ok(new { mensaje = "Cuenta definida." });
            }
            else
            {
                // ESCENARIO 1: La variable contiene un mensaje (Mensaje de la Base de Datos)
                // Esto significa que la base de datos reportó una condición o un error específico.

                // Devolvemos 400 Bad Request junto con el mensaje que regresó la base de datos.
                return BadRequest(new { error = resultadoDefinicion });
            }

        }

    }
}
