using Loki.DTOs.Informacion.PagosDTOs;
using Loki.Mark.Consulta.Informacion.Authorization;
using Loki.Mark.Consulta.Informacion.Busquedas.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Loki.Mark.Consulta.Informacion.Busquedas.Controllers
{
    [Authorize]
    [TypeFilter(typeof(MinimumExecutiveHierarchyFilter))]
    [ApiController]
    [Route("api/informacion/vgp")]
    [Tags("Consulta - VGP")]
    public sealed class VgpController : ControllerBase
    {
        private readonly IVgpService _service;

        public VgpController(IVgpService service)
        {
            _service = service;
        }

        [HttpPost("consultar")]
        [ProducesResponseType(typeof(IEnumerable<dynamic>), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> Consultar([FromBody] ConsultaPagosRequest request)
        {
            var servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidor))
                return Unauthorized(new { error = "Claim 'Servidor' no encontrado." });

            try
            {
                var resultados = await _service.ConsultarAsync(servidor, request);
                if (!resultados.Any())
                    return NotFound(new { mensaje = "No se encontraron registros VGP para los criterios indicados." });

                return Ok(resultados);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }
    }
}
