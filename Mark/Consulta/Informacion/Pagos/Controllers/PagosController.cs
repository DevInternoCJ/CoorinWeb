using Loki.DTOs.Informacion.PagosDTOs;
using Loki.Mark.Consulta.Informacion.Pagos.Interfaces;
using Loki.Mark.Consulta.Informacion.Authorization;
using Loki.Global;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Consulta.Informacion.Pagos.Controllers
{
	[Authorize]
	[TypeFilter(typeof(MinimumExecutiveHierarchyFilter))]
	[Route("api/informacion/[controller]")]
    [Tags("Consulta - Pagos")]
    [ApiController]
	public class PagosController : ControllerBase
	{
		private readonly IPagosService _pagosService;

		public PagosController(IPagosService pagosService)
		{
			_pagosService = pagosService;
		}

		[HttpPost("consultar")]
		[SwaggerOperation(
			Summary = "Consultar Pagos - Yoshi",
			Description = "Obtiene los pagos de la cartera seleccionada en el rango de fechas indicado. Si se envía una consulta guardada, aplica sus filtros de cuentas y producto."
		)]
		public async Task<IActionResult> ConsultarPagos([FromBody] ConsultaPagosRequest request)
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
			//string? servidorClaim = "Albaz";

			if (string.IsNullOrWhiteSpace(servidorClaim))
			{
				return Unauthorized(new { error = "Claim 'Servidor' no encontrado o inválido." });
			}

			var resultados = await _pagosService.ConsultarPagosAsync(servidorClaim, request);

			if (!resultados.Any())
			{
				return NotFound(new { message = "No se encontraron registros para los Pagos." });
			}
			return Ok(resultados);

		}
	}
}
