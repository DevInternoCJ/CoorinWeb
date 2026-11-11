using Loki.DTOs.Procesos.Accionamientos.CargaDTOs;
using Loki.Mark.Procesos.Accionamientos.Carga.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Procesos.Accionamientos.Carga.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/procesos/accionamientos/catalogo")]
    [Tags("Procesos - Accionamientos")]
    public class CatalogoAccionamientosController : ControllerBase
    {
        private readonly ICargaAccionamientosService _service;

        public CatalogoAccionamientosController(ICargaAccionamientosService service)
        {
            _service = service;
        }

        [HttpGet]
        [SwaggerOperation(Summary = "Consultar catálogo SMS de Amex")]
        [ProducesResponseType(typeof(IEnumerable<CatalogoAccionamientoDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> ObtenerCatalogo()
        {
            if (!EsEjecutivoAutorizado()) return Forbid();
            var servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidor)) return Unauthorized(new { error = "Claim 'Servidor' no encontrado." });

            return Ok(await _service.ObtenerCatalogoAccionamientosAsync(servidor));
        }

        [HttpPut]
        [SwaggerOperation(Summary = "Modificar catálogo SMS de Amex")]
        [ProducesResponseType(typeof(ActualizarCatalogoAccionamientosResponseDto), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(object), StatusCodes.Status400BadRequest)]
        public async Task<IActionResult> ActualizarCatalogo([FromBody] ActualizarCatalogoAccionamientosRequestDto request)
        {
            if (!EsEjecutivoAutorizado()) return Forbid();
            var servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidor)) return Unauthorized(new { error = "Claim 'Servidor' no encontrado." });

            try
            {
                return Ok(await _service.ActualizarCatalogoAccionamientosAsync(servidor, request));
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        private bool EsEjecutivoAutorizado()
            => int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) && idEjecutivo == 21340;
    }
}
