using Loki.DTOs.Informacion.BusquedasDTOs;
using Loki.DTOs.Informacion.PagosDTOs;
using Loki.Mark.Consulta.Informacion.Busquedas.Interfaces;
using Loki.Mark.Consulta.Informacion.Busquedas.Services;
using Loki.Mark.Consulta.Informacion.Authorization;
using Loki.Global;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Consulta.Informacion.Busquedas.Controllers
{
	[Authorize]
	[TypeFilter(typeof(MinimumExecutiveHierarchyFilter))]
	[ApiController]
	[Route("api/informacion/[controller]")]
    [Tags("Consulta - BusquedaInfo")]
    public class BusquedasInfoController : ControllerBase
	{
		private readonly IBusquedasInfoService _service;

		public BusquedasInfoController(IBusquedasInfoService service)
		{
			_service = service;
		}

		[HttpPost("consultar")]
		[SwaggerOperation(
			Summary = "Consultar Búsquedas de Cuentas - Yoshi",
			Description = "Obtiene un historial de las búsquedas de cuentas realizadas por los ejecutivos en un rango de fechas, con la opción de aplicar filtros de cuentas dinámicas."
		)]
		[ProducesResponseType(typeof(IEnumerable<BusquedaDto>), 200)]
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
				return BadRequest(new { error = $"Las fechas no pueden ser anteriores al mínimo de la cartera ({fechaMinima:dd/MM/yyyy})." });

			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			if (string.IsNullOrWhiteSpace(servidorClaim))
			{
				return Unauthorized(new { error = "Claim 'Servidor' no encontrado." });
			}

			var resultados = await _service.ConsultarBusquedasAsync(servidorClaim, request);
			if (!resultados.Any())
			{
				return NotFound(new { mensaje = "No se encontraron registros para los pagos reportados." });
			}

			return Ok(resultados);
		}
	}
}
