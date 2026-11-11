using Loki.Mark.Administracion.Gespa.CamposPantalla.DAOs;
using Loki.DTOs.CamposPantallaDTOs;
using Loki.Mark.Administracion.Gespa.CamposPantalla.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;
using Loki.Mark.Administracion.Gespa.CamposPantalla.Interfaces;
using Microsoft.AspNetCore.Authorization;
using CoorinWeb.Loki.Global;
using Loki.Global;

namespace Loki.Mark.Administracion.Gespa.CamposPantalla.Controllers
{
	[Route("api/[controller]")]
    [Tags("Administración - CamposPantalla")]
    [ApiController]
	[Authorize]
	[SwaggerTag("Operaciones relacionadas con Campos Pantalla. Recuerda llenar antes los dropdowns llamando los endpoints de Cartera y Producto.")]
	public class CamposPantallaController : ControllerBase
	{
		private readonly ICamposPantallaService _campService;
		private readonly IDbContextFactory _dbContextFactory;
		public CamposPantallaController(ICamposPantallaService service, IDbContextFactory dbContextFactory)
		{
			_campService = service;
			_dbContextFactory = dbContextFactory;
		}


		[HttpGet("existe-tabla-producto/{idProducto}")]
		[SwaggerOperation(
			Summary = "Verificar existencia de tabla de producto - Yoshi",
			Description = "Verifica si existe la tabla Producto_{idProducto} en el servidor especificado."
		)]
		[ProducesResponseType(typeof(bool), 200)]
		public async Task<IActionResult> ExisteTablaProducto(int idProducto)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			//string? servidorClaim = "Albaz";

			if (string.IsNullOrWhiteSpace(servidorClaim))
			{
				return BadRequest(new { error = "No se encontró el claim 'Servidor' en el token." });
			}
			if (idProducto <= 0)
				return BadRequest(new { error = "idProducto debe ser positivo." });

			var existe = await _campService.ObtenerObjectIdProductoAsync(servidorClaim, idProducto);
			return Ok(existe.HasValue);
		}

		[HttpGet("obtener/{idProducto}")]
		[SwaggerOperation(
			Summary = "Obtener Campos Pantalla - Yoshi",
			Description = "Obtiene los campos configurados para la pantalla del producto indicado en el servidor especificado."
		)]
		[ProducesResponseType(typeof(List<object>), 200)]
		public async Task<IActionResult> GetCamposPantalla(int idProducto)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			//string? servidorClaim = "Albaz";

			if (string.IsNullOrWhiteSpace(servidorClaim))
			{
				return BadRequest(new { error = "No se encontró el claim 'Servidor' en el token." });
			}

			var campos = await _campService.GetCamposPantalla(servidorClaim, idProducto);
			return Ok(campos);
		}

		[HttpGet("mostrar/{idProducto}")]
		[SwaggerOperation(
			Summary = "Muestra Campos Pantalla - Yoshi",
			Description = "Compatibilidad con el GET anterior, que usa valores de ejemplo. Para calcular los campos con una fila real seleccionada del grid, usar POST mostrar/{idProducto} enviando DatosProducto."
		)]
		public async Task<IActionResult> GetProductData(int idProducto)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			//string? servidorClaim = "Albaz";

			if (string.IsNullOrWhiteSpace(servidorClaim))
			{
				return BadRequest(new { error = "No se encontró el claim 'Servidor' en el token." });
			}

			var datos = await _campService.MostrarCamposPantalla(servidorClaim, idProducto);
			return Ok(datos);
		}

		[HttpPost("mostrar/{idProducto}")]
		[SwaggerOperation(
			Summary = "Previsualizar Campos Pantalla con fila seleccionada",
			Description = "Evalúa los campos configurados con la fila elegida por el usuario desde grid-producto-sample. Requiere jerarquía >= 3 según el ejecutivo autenticado. El body debe incluir DatosProducto como objeto de columnas y valores de esa fila. No consulta ni guarda datos de producto enviados en el body."
		)]
		[ProducesResponseType(typeof(Dictionary<string, ProductDataResponse>), 200)]
		[ProducesResponseType(400)]
		[ProducesResponseType(403)]
		public async Task<IActionResult> PrevisualizarProductData(
			int idProducto,
			[FromBody] CampoPantallaPreviewRequest request)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			if (string.IsNullOrWhiteSpace(servidorClaim))
				return Unauthorized(new { error = "No se encontró el claim 'Servidor' en el token." });
			if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
				return Unauthorized(new { error = "El token no contiene un claim idEjecutivo válido." });
			if (idProducto <= 0)
				return BadRequest(new { error = "idProducto debe ser positivo." });
			if (request?.DatosProducto == null || request.DatosProducto.Count == 0)
				return BadRequest(new { error = "El body debe incluir DatosProducto con la fila seleccionada." });

			int jerarquia;
			try
			{
				using var connection = _dbContextFactory.GetSqlConnection(servidorClaim, "Collection");
				jerarquia = await ClasesCoorinMethods.ObtenerJerarquiaEjecutivo(connection, idEjecutivo);
			}
			catch (Exception)
			{
				return StatusCode(StatusCodes.Status500InternalServerError,
					new { error = "No fue posible validar la jerarquía del ejecutivo autenticado." });
			}
			if (jerarquia < 3)
				return Forbid();

			var datos = await _campService.MostrarCamposPantallaConDatos(
				servidorClaim,
				idProducto,
				request.DatosProducto);
			return Ok(datos);
		}


		[HttpGet("grid-producto-sample/{idProducto}/{porcentaje}/{maximo}")]
		[SwaggerOperation(
			Summary = "Grid de Producto - Yoshi",
			Description = "Devuelve una muestra SQL Server TABLESAMPLE de Producto_{idProducto}, limitada por maximo. Requiere jerarquía >= 3 según el ejecutivo autenticado. porcentaje debe ser > 0 y <= 100; maximo debe ser positivo (segmento requerido en esta ruta). Replica la muestra del formulario Legacy."
		)]
		[ProducesResponseType(typeof(List<object>), 200)]
		[ProducesResponseType(404)]
		[ProducesResponseType(400)]
		[ProducesResponseType(403)]
		public async Task<IActionResult> GridProductoSample(int idProducto, double porcentaje = 70, int? maximo = 5)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			//string? servidorClaim = "Albaz";

			if (string.IsNullOrWhiteSpace(servidorClaim))
			{
				return BadRequest(new { error = "No se encontró el claim 'Servidor' en el token." });
			}
			if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
				return Unauthorized(new { error = "El token no contiene un claim idEjecutivo válido." });
			if (idProducto <= 0)
				return BadRequest(new { error = "idProducto debe ser positivo." });
			if (double.IsNaN(porcentaje) || double.IsInfinity(porcentaje) || porcentaje <= 0 || porcentaje > 100)
				return BadRequest(new { error = "porcentaje debe ser finito, mayor que 0 y menor o igual a 100." });
			if (maximo is <= 0)
				return BadRequest(new { error = "maximo debe ser positivo o nulo." });

			int jerarquia;
			try
			{
				using var connection = _dbContextFactory.GetSqlConnection(servidorClaim, "Collection");
				jerarquia = await ClasesCoorinMethods.ObtenerJerarquiaEjecutivo(connection, idEjecutivo);
			}
			catch (Exception)
			{
				return StatusCode(StatusCodes.Status500InternalServerError,
					new { error = "No fue posible validar la jerarquía del ejecutivo autenticado." });
			}
			if (jerarquia < 3)
				return Forbid();

			var existe = await _campService.ObtenerObjectIdProductoAsync(servidorClaim, idProducto);
			if (!existe.HasValue)
				return NotFound($"Error: No se encuentra la tabla Producto_{idProducto} en el servidor '{servidorClaim}'.");

			var resultado = await _campService.GridProductoTableSample(servidorClaim, idProducto, porcentaje, maximo);
			return Ok(resultado);
		}

		/// <summary>
		/// Inserta o actualiza los campos visibles de la pantalla del producto.
		/// </summary>
		/// <param name="request">Datos del producto y los campos a insertar/actualizar.</param>
		/// <returns>True si se actualizó correctamente.</returns>
		[HttpPost("guardar")]
		[SwaggerOperation(
			Summary = "Guardar Campos Pantalla - Yoshi",
			Description = "Permite actualizar o agregar los Campos Pantalla visibles en Gespa para el menú de Cuentas."
		)]
		[ProducesResponseType(typeof(bool), 200)]
		[ProducesResponseType(400)]
		[ProducesResponseType(403)]
		public async Task<IActionResult> GuardarCamposPantalla([FromBody] CampoPantallaRequest request)
		{
			string? servidorClaim = User.FindFirst("Servidor")?.Value;
			if (string.IsNullOrWhiteSpace(servidorClaim) ||
				!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) ||
				idEjecutivo <= 0)
			{
				return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
			}

			if (request == null || request.Campos == null || request.Campos.Count == 0)
			{
				return BadRequest("No se recibieron campos para guardar.");
			}

			int jerarquia;
			try
			{
				using var connection = _dbContextFactory.GetSqlConnection(servidorClaim, "Collection");
				jerarquia = await ClasesCoorinMethods.ObtenerJerarquiaEjecutivo(connection, idEjecutivo);
			}
			catch (Exception)
			{
				return StatusCode(StatusCodes.Status500InternalServerError,
					new { error = "No fue posible validar la jerarquía del ejecutivo autenticado." });
			}

			if (jerarquia < 3)
				return StatusCode(StatusCodes.Status403Forbidden, new { Mensaje = "Permisos insuficientes" });

			foreach (var (item, index) in request.Campos.Select((val, i) => (val, i + 1)))
			{
				if (string.IsNullOrWhiteSpace(item.Alias) && !string.IsNullOrWhiteSpace(item.NombreCampo))
					return BadRequest($"El campo {index} debe tener un Alias.");

				if (string.IsNullOrWhiteSpace(item.NombreCampo) && !string.IsNullOrWhiteSpace(item.Alias))
					return BadRequest($"El campo {index} debe tener un campo asociado.");
			}

			// La autoría de los registros sigue al usuario autenticado, nunca al ID del body.
			request.IdEjecutivo = idEjecutivo;
			var resultado = await _campService.InsertaActualizaCamposPantalla(servidorClaim, request);
			return Ok(resultado);
		}



	}
}
