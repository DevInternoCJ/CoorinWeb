using Loki.DTOs.GespaDTOs;
using Loki.Mark.Procesos.Gespa.Cargo_en_linea.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Procesos.Gespa.Cargo_en_linea.Controllers
{

    [Route("api/[controller]")]
    [Tags("Procesos - CargoEnLineaGespa")]
    [ApiController]
    [Authorize]
    [SwaggerTag("Controladores de la pestaña Gespa/CargoEnLinea.")]
    public class CargoEnLineaGespaController : ControllerBase
    {
        private readonly ICargoEnLineaGespaDAOs _cargoEnLineaGespaInterfaces;

        public CargoEnLineaGespaController(ICargoEnLineaGespaDAOs cargoEnLineaGespaInterfaces)
        {
            _cargoEnLineaGespaInterfaces = cargoEnLineaGespaInterfaces;
        }

        [HttpPost("BusquedaAutorizar")]
        [SwaggerOperation(
            Summary = "CargoEnLineaGespaBusquedaAutorizar - Padrino",
            Description = "Ejecuta distintos stored dependiendo la opcion seleccionada."
        )]
        public async Task<dynamic?> ValidateCargoEnLineaAutorizarBuscar([FromBody]CargoEnLineaGespaAutorizarBuscar request)
        {
            // El servidor sale de la sesión; el que venga en el body se ignora.
            request.servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(request.servidor))
            {
                return Unauthorized(new { error = "El token no contiene el claim Servidor requerido." });
            }

            var resultadoCargoEnLineaAutorizar = await _cargoEnLineaGespaInterfaces.ValidateCargoEnLineaAutorizarBuscar(request);

            if(resultadoCargoEnLineaAutorizar != null)
            {
                return Ok(resultadoCargoEnLineaAutorizar);
            }
            else
            {
                return BadRequest(new { error = "No se encontró información con los parámetros proporcionados." });
            }
        }

        [HttpPost("EjecutaAutorizar")]
        [SwaggerOperation(
            Summary = "CargoEnLineaGespaAutorizar/NoAutorizar - Padrino",
            Description = "Ejecuta distintos stored dependiendo la cartera."
        )]
        public async Task<dynamic?> ValidateCargoEnLineaAutorizar([FromBody] CargoEnLineaAutorizar request)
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
            try
            {
                var resultadoCargoEnLineaAutorizar = await _cargoEnLineaGespaInterfaces.ValidateCargoEnLineaAutorizar(request);
                if (resultadoCargoEnLineaAutorizar != null)
                {
                    return Ok(new {Mensaje = "Proceso correcto"});
                }

                return BadRequest(new { error = "No se encontró información con los parámetros proporcionados." });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        [HttpPost("BusquedaCorregir")]
        [SwaggerOperation(
            Summary = "CargoEnLineaGespaBusquedaCorregir - Padrino",
            Description = "Ejecuta distintos stored dependiendo la opcion seleccionada."
        )]
        public async Task<dynamic?> ValidateCargoEnLineaCorregirBuscar([FromBody] CargoEnLineaCorregirBuscar request)
        {
            // El servidor sale de la sesión; el que venga en el body se ignora.
            request.servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(request.servidor))
            {
                return Unauthorized(new { error = "El token no contiene el claim Servidor requerido." });
            }

            var resultadoCargoEnLineaAutorizar = await _cargoEnLineaGespaInterfaces.ValidateCargoEnLineaCorregirBuscar(request);

            if (resultadoCargoEnLineaAutorizar != null)
            {
                return Ok(resultadoCargoEnLineaAutorizar);
            }
            else
            {
                return BadRequest(new { error = "No se encontró información con los parámetros proporcionados." });
            }
        }

        [HttpPost("EjecutaCorregir")]
        [SwaggerOperation(
            Summary = "CargoEnLineaGespaCorregir - Padrino",
            Description = "Realiza un update a la tabña cargos ATM"
        )]
        public async Task<dynamic?> ValidateCargoEnLineaCorregir(CargoEnLineaCorregir request)
        {
            // El servidor sale de la sesión; el que venga en el body se ignora.
            request.servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(request.servidor))
            {
                return Unauthorized(new { error = "El token no contiene el claim Servidor requerido." });
            }
            try
            {
                var resultadoCargoEnLineaCorregir = await _cargoEnLineaGespaInterfaces.ValidateCargoEnLineaCorregir(request);
                if (resultadoCargoEnLineaCorregir == 1)
                {
                    return Ok(new { Mensaje = "Actualizacion realizada con éxito." });
                }

                return BadRequest(new { Mensaje = "La cuenta no existe." });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }



        }




    }
}
