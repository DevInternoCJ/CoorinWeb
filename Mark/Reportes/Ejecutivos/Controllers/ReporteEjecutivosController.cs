using Loki.DTOs.Reportes.EjecutivosDTOs;
using Loki.Global;
using Loki.Mark.Reportes.Ejecutivos.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;
using System.Globalization;

namespace Loki.Mark.Reportes.Ejecutivos.Controllers
{
	[Authorize]
	[ApiController]
	[Route("api/reportes/[controller]")]
	[SwaggerTag("Endpoints para la generación de reportes de productividad y otros indicadores.")]
    [Tags("Reportes - ReporteEjecutivos")]
    public class ReporteEjecutivosController : ControllerBase
	{
		private readonly IReporteEjecutivosService _service;
		public ReporteEjecutivosController(IReporteEjecutivosService service) => _service = service;

		[HttpPost("consultar")]
		[SwaggerOperation(
			Summary = "Consultar Reporte de Productividad de Ejecutivos - Yoshi",
			Description = "Obtiene los indicadores de productividad para un grupo de ejecutivos en un rango de fechas, cartera y producto específicos."
		)]
		[ProducesResponseType(typeof(IEnumerable<ReporteEjecutivoDto>), 200)]
		public async Task<IActionResult> Consultar([FromBody] ReporteEjecutivosRequestDto request)
		{
			if (request.IdCartera <= 0)
				return BadRequest(new { error = "IdCartera debe ser un entero positivo." });

			if (request.IdProducto is <= 0)
				return BadRequest(new { error = "IdProducto debe ser positivo cuando se proporciona." });

			if (request.FechaInicial == default || request.FechaFinal == default)
				return BadRequest(new { error = "FechaInicial y FechaFinal son obligatorias." });

			var fechaMinima = AccionamientosReportRules.ObtenerFechaMinima(request.IdCartera, DateTime.Today);
			if (request.FechaInicial.Date < fechaMinima || request.FechaFinal.Date < fechaMinima)
				return BadRequest(new
				{
					error = $"Las fechas no pueden ser anteriores al mínimo de la cartera ({fechaMinima:dd/MM/yyyy})."
				});

			if (request.FechaInicial > request.FechaFinal)
				return BadRequest(new { error = "FechaInicial debe ser menor o igual a FechaFinal." });

			if (request.FechaFinal.Date > DateTime.Today.AddDays(-1))
				return BadRequest(new { error = "FechaFinal no puede ser posterior al día de ayer." });

			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			//string? servidorClaim = "Albaz";

			if (string.IsNullOrWhiteSpace(servidorClaim))
			{
				return Unauthorized(new { error = "Claim 'Servidor' no encontrado." });
			}

			if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var idEjecutivo) || idEjecutivo <= 0)
			{
				return Unauthorized(new { error = "Claim 'idEjecutivo' no encontrado o inválido." });
			}

			IEnumerable<ReporteEjecutivoDto> resultados;
			try
			{
				resultados = await _service.ConsultarReporteAsync(servidorClaim, idEjecutivo, request);
			}
			catch (UnauthorizedAccessException ex)
			{
				return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
			}
			catch (ArgumentException ex)
			{
				return BadRequest(new { error = ex.Message });
			}

			if (resultados == null || !resultados.Any())
			{
				// Devolvemos un 404 Not Found con un mensaje claro.
				return NotFound(new { message = "No se encontraron registros para los criterios de búsqueda especificados." });
			}

			// Si hay resultados, devolvemos 200 OK con los datos.
			return Ok(resultados);
		}
	}
}
