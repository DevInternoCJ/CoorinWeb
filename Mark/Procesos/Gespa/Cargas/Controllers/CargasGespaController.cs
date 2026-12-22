using Loki.DTOs.GespaDTOs;
using Loki.Mark.Consulta.Informacion.Authorization;
using Loki.Mark.Procesos.Gespa.Cargas.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Procesos.Gespa.Cargas.Controllers
{
    [Route("api/gespa/cargas")]
    [Tags("Procesos - Gespa - Cargas por archivo")]
    [ApiController]
    [Authorize]
    [Consumes("multipart/form-data")]
    public class CargasGespaController : ControllerBase
    {
        private readonly ICargasGespaService _service;

        public CargasGespaController(ICargasGespaService service)
        {
            _service = service;
        }

        [HttpPost("definicion")]
        [SwaggerOperation(Summary = "Definir cuentas por archivo", Description = "Columnas: Cuenta y Comentario. Devuelve el resultado por cuenta.")]
        public Task<IActionResult> Definicion([FromForm] CargaDefinicionRequest request) =>
            EjecutarAsync((servidor, idEjecutivo) => _service.DefinirAsync(servidor, idEjecutivo, request));

        [HttpPost("bloqueo")]
        [SwaggerOperation(Summary = "Bloquear o desbloquear cuentas por archivo", Description = "Columnas: Cuenta y Comentario, sin cuentas repetidas.")]
        public Task<IActionResult> Bloqueo([FromForm] CargaBloqueoRequest request) =>
            EjecutarAsync((servidor, idEjecutivo) => _service.BloquearAsync(servidor, idEjecutivo, request));

        [HttpPost("arrepentimientos")]
        [SwaggerOperation(Summary = "Arrepentimiento de teléfonos o correos por archivo", Description = "Columnas: Cuenta y Teléfono, o Cuenta y Correo.")]
        public Task<IActionResult> Arrepentimientos([FromForm] CargaArrepentimientoRequest request) =>
            EjecutarAsync((servidor, idEjecutivo) => _service.ArrepentirAsync(servidor, idEjecutivo, request));

        // Legacy (frmComentarios): cargar comentarios requiere jerarquía 2 o superior.
        [HttpPost("comentarios")]
        [TypeFilter(typeof(MinimumExecutiveHierarchyFilter), Arguments = new object[] { 2 })]
        [SwaggerOperation(Summary = "Insertar comentarios por archivo", Description = "Columnas: Cuenta, Fecha, Segundo_insert, idEjecutivo y Comentario. Devuelve los rechazados.")]
        public Task<IActionResult> Comentarios([FromForm] CargaGespaRequest request) =>
            EjecutarAsync((servidor, idEjecutivo) => _service.ComentarAsync(servidor, idEjecutivo, request));

        private async Task<IActionResult> EjecutarAsync(Func<string, int, Task<CargaGespaResponse>> carga)
        {
            var servidor = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidor))
                return Unauthorized(new { error = "El token no contiene el claim Servidor requerido." });
            if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
                return Unauthorized(new { error = "El token no contiene un claim idEjecutivo válido." });

            try
            {
                return Ok(await carga(servidor, idEjecutivo));
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { error = ex.Message });
            }
        }
    }
}
