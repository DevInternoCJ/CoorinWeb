// En: /Mark/Reportes/Productividad/Controllers/ProductividadInfoController.cs
using Loki.DTOs.Reportes.ProductividadDTOs;
using Loki.Global;
using Loki.Mark.Reportes.Productividad.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;
using System.Collections.Generic;
using System.Linq;
using System.Globalization;
using System.Threading.Tasks;

namespace Loki.Mark.Reportes.Productividad.Controllers
{
	[Authorize]
	[ApiController]
	[Route("api/reportes/[controller]")]
	[SwaggerTag("Reportes")]
    [Tags("Reportes - ProductividadInfo")]
    public class ProductividadInfoController : ControllerBase
	{
		private readonly IProductividadInfoService _service;

		public ProductividadInfoController(IProductividadInfoService service)
		{
			_service = service;
		}

		[HttpPost("consultar")]
		[SwaggerOperation(
			Summary = "Consultar Reporte de Productividad - Yoshi",
			Description = "Obtiene los datos de productividad para una cartera y producto en un rango de fechas."
		)]
		[ProducesResponseType(typeof(IEnumerable<ProductividadDto>), 200)]
		[ProducesResponseType(typeof(object), 404)]
		[ProducesResponseType(typeof(object), StatusCodes.Status400BadRequest)]
		[ProducesResponseType(typeof(object), StatusCodes.Status401Unauthorized)]
		[ProducesResponseType(typeof(object), StatusCodes.Status403Forbidden)]
		public async Task<IActionResult> Consultar([FromBody] ProductividadRequestDto request)
		{
			if (request.IdCartera <= 0)
				return BadRequest(new { error = "IdCartera debe ser un entero positivo." });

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
			{
				if (!EsRangoMensualLegacy(request.FechaInicial, request.FechaFinal))
					return BadRequest(new { error = "FechaFinal no puede ser posterior al día de ayer, salvo para el cierre del mes en curso." });

				var hoy = DateTime.Today;
				if (request.FechaInicial.Year != hoy.Year || request.FechaInicial.Month != hoy.Month)
					return BadRequest(new { error = "Solo se permite una fecha final futura para consultar el mes en curso." });
			}

			string? servidorClaim = User.FindFirst("Servidor")?.Value;


			if (string.IsNullOrWhiteSpace(servidorClaim))
			{
				return Unauthorized(new { error = "Claim 'Servidor' no encontrado." });
			}

			if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var idEjecutivoAutenticado) ||
				idEjecutivoAutenticado <= 0)
				return Unauthorized(new { error = "Claim 'idEjecutivo' no encontrado o no válido." });

			IEnumerable<ProductividadDto> resultados;
			try
			{
				resultados = await _service.ConsultarProductividadAsync(servidorClaim, idEjecutivoAutenticado, request);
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
				return NotFound(new { message = "No se encontraron registros de productividad para los criterios especificados." });
			}

			return Ok(resultados);
		}

		private static bool EsRangoMensualLegacy(DateTime desde, DateTime hasta)
		{
			return desde.Year == hasta.Year &&
				desde.Day == 1 &&
				desde.Month == hasta.Month &&
				hasta.Day == DateTime.DaysInMonth(hasta.Year, hasta.Month);
		}
	}
}
