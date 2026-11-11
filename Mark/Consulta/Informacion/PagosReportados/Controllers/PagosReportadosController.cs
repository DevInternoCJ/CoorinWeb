using Loki.DTOs.Informacion.PagosDTOs;
using Loki.DTOs.Informacion.PagosReportadosDTOs;
using Loki.Mark.Consulta.Informacion.PagosReportados.Interfaces;
using Loki.Mark.Consulta.Informacion.Authorization;
using Loki.Global;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Consulta.Informacion.PagosReportados.Controllers
{
	[Authorize]
	[TypeFilter(typeof(MinimumExecutiveHierarchyFilter))]
	[Route("api/informacion/[controller]")]
    [Tags("Consulta - PagosReportados")]
    [ApiController]
	public class PagosReportadosController : ControllerBase
	{
		private readonly IPagosReportadosService _service;

		public PagosReportadosController(IPagosReportadosService service)
		{
			_service = service;
		}

		[HttpPost("consultar")]
		[SwaggerOperation(
			Summary = "Consultar Pagos Reportados - Yoshi",
			Description = "Obtiene una lista de los pagos reportados en un rango de fechas, permitiendo aplicar filtros dinámicos basados en un ID de consulta predefinido."
		)]
		[ProducesResponseType(typeof(IEnumerable<dynamic>), 200)]
		public async Task<IActionResult> Consultar([FromBody] ConsultaPagosRequest request)
		{
			if (request.IdCartera <= 0)
				return BadRequest(new { error = "IdCartera es obligatorio y debe ser positivo." });

			if (request.Desde == default || request.Hasta == default)
				return BadRequest(new { error = "Desde y Hasta son obligatorios." });

			if (request.Desde.Date > request.Hasta.Date)
				return BadRequest(new { error = "Desde debe ser menor o igual a Hasta." });
			var fechaMinima = AccionamientosReportRules.ObtenerFechaMinima(request.IdCartera, DateTime.Today);
			if (request.Desde.Date < fechaMinima || request.Hasta.Date < fechaMinima)
				return BadRequest(new { error = $"Desde y Hasta no pueden ser anteriores al mínimo de la cartera ({fechaMinima:dd/MM/yyyy})." });

			if (request.Desde.Date > DateTime.Today || request.Hasta.Date > DateTime.Today)
				return BadRequest(new { error = "Desde y Hasta no pueden ser posteriores al día de hoy." });

			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			//string? servidorClaim = "Albaz";

			if (string.IsNullOrWhiteSpace(servidorClaim))
			{
				return Unauthorized(new { error = "Claim 'Servidor' no encontrado." });
			}

			var resultados = await _service.ConsultarPagosReportadosAsync(servidorClaim, request);

			if (!resultados.Any())
			{
				return NotFound(new { mensaje = "No se encontraron registros para los pagos reportados." });
			}
			return Ok(resultados);
		}
	}
}
