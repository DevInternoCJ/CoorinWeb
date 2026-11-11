using Loki.DTOs.Informacion.DatosErroneos;
using Loki.DTOs.Informacion.DatosErroneosDTOs;
using Loki.Mark.Consulta.Informacion.DatosErroneos.Interfaces;
using Loki.Global;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Consulta.Informacion.DatosErroneos.Controllers
{
	[Authorize]
	[Route("api/informacion/[controller]")]
    [Tags("Consulta - DatosErroneos")]
    [ApiController]
	public class DatosErroneosController : ControllerBase
	{
		private readonly IDatosErroneosService _service;

		public DatosErroneosController(IDatosErroneosService service)
		{
			_service = service;
		}

		[HttpPost("consultar")]
		[SwaggerOperation(
			Summary = "Consultar Datos Erróneos - Yoshi",
			Description = "Obtiene una lista de los datos reportados como erróneos por los ejecutivos en un rango de fechas para una cartera específica. " +
			"El IdDatoErroneo se debe obtener desde el endpoint valores-catalogo con un idCatalogo = 18."
		)]
		[ProducesResponseType(typeof(IEnumerable<DatoErroneoDto>), 200)]
		public async Task<IActionResult> Consultar([FromBody] DatosErroneosRequestDto request)
		{
			if (request.IdCartera <= 0)
				return BadRequest(new { error = "IdCartera es obligatorio y debe ser positivo." });

			if (request.Desde == default || request.Hasta == default)
				return BadRequest(new { error = "Desde y Hasta son obligatorios." });

			if (request.Desde.Date > request.Hasta.Date)
				return BadRequest(new { error = "Desde debe ser menor o igual a Hasta." });

			// frmDatosErroneos configura ambos DateTimePicker con MaxDate = hoy.
			if (request.Desde.Date > DateTime.Today || request.Hasta.Date > DateTime.Today)
				return BadRequest(new { error = "Desde y Hasta no pueden ser posteriores al día de hoy." });

			var fechaMinima = AccionamientosReportRules.ObtenerFechaMinima(request.IdCartera, DateTime.Today);
			if (request.Desde.Date < fechaMinima || request.Hasta.Date < fechaMinima)
				return BadRequest(new { error = $"Desde y Hasta no pueden ser anteriores al mínimo de la cartera ({fechaMinima:dd/MM/yyyy})." });

			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			//string? servidorClaim = "Albaz";

			if (string.IsNullOrWhiteSpace(servidorClaim))
			{
				return Unauthorized(new { error = "Claim 'Servidor' no encontrado." });
			}

			var resultados = await _service.ConsultarDatosErroneosAsync(servidorClaim, request);

			if (!resultados.Any())
			{
				return NotFound(new { mensaje = "No se encontraron registros para los Datos Erróneos." });
			}

			return Ok(resultados);
		}
	}
}
