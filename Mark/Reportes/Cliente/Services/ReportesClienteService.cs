using Loki.DTOs.Reportes.ClienteDTOs;
using Loki.Mark.Reportes.Cliente.DAOs;
using CoorinWeb.Loki.Global;
using Dapper;
using Loki.Global;
using static CoorinWeb.Loki.Global.EntityTypeHelper;

namespace Loki.Mark.Reportes.Cliente.Services
{
	public class ReportesClienteService : IReportesClienteService
	{
		private sealed class EjecutivoReporteScope
		{
			public int? IdCartera { get; set; }
			public int? IdProducto { get; set; }
		}

		private readonly IReportesClienteDAO _dao;
		private readonly IDbContextFactory _dbContextFactory;
		// Asumiendo EntityTypeHelper estático o inyectado
		// private readonly EntityTypeHelper _entityTypeHelper;

		public ReportesClienteService(IReportesClienteDAO dao, IDbContextFactory dbContextFactory /*, EntityTypeHelper entityTypeHelper */)
		{
			_dao = dao;
			_dbContextFactory = dbContextFactory;
			// _entityTypeHelper = entityTypeHelper;
		}

		public async Task<IEnumerable<ReporteDefinicionDto>> GetReporteDefinicionesAsync(string servidor)
		{
			// Llama al DAO que ahora usa EntityTypeHelper
			return await _dao.GetReporteDefinicionesAsync(servidor);
		}

		public async Task<Dictionary<string, IEnumerable<dynamic>>> GenerarReporteAsync(string servidor, int idEjecutivo, GenerarReporteRequestDto request)
		{
			if (idEjecutivo <= 0)
				throw new ArgumentException("El ejecutivo autenticado no es válido.", nameof(idEjecutivo));

			dynamic? definicion = await ObtenerDefinicionReporteConHelperAsync(servidor, request.IdReporte);
			if (definicion == null)
			{
				throw new KeyNotFoundException($"No se encontró la definición activa para el reporte con ID {request.IdReporte}.");
			}

			// Validación usando las propiedades dinámicas
			if (definicion.ParamDesde && !request.FechaDesde.HasValue)
				throw new ArgumentException("El parámetro 'FechaDesde' es requerido para este reporte.");
			if (definicion.ParamHasta && !request.FechaHasta.HasValue)
				throw new ArgumentException("El parámetro 'FechaHasta' es requerido para este reporte.");
			var idCarteraReporte = (int)definicion.IdCartera;
			const string sqlAlcanceEjecutivo = @"
				SELECT idCartera AS IdCartera, idProducto AS IdProducto
				FROM dbCollection..Ejecutivos
				WHERE idEjecutivo = @IdEjecutivo";
			using (var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection"))
			{
				var alcance = await connection.QuerySingleOrDefaultAsync<EjecutivoReporteScope>(
					sqlAlcanceEjecutivo, new { IdEjecutivo = idEjecutivo });
				if (alcance == null)
					throw new UnauthorizedAccessException("No se encontró el ejecutivo autenticado en Collection.");
				if (alcance.IdCartera.HasValue && alcance.IdCartera.Value != idCarteraReporte)
					throw new UnauthorizedAccessException("El reporte solicitado está fuera de la cartera asignada al ejecutivo autenticado.");

				bool esSegmentoEspecial = idCarteraReporte == 5 && (short)definicion.IdReporte == 21;
				if (alcance.IdProducto.HasValue && definicion.ParamProducto && !esSegmentoEspecial &&
					request.IdProducto != alcance.IdProducto.Value)
					throw new UnauthorizedAccessException("El producto solicitado no coincide con el producto asignado al ejecutivo autenticado.");
			}

			var fechaMinima = AccionamientosReportRules.ObtenerFechaMinima(idCarteraReporte, DateTime.Today);
			if (definicion.ParamDesde && request.FechaDesde.HasValue && request.FechaDesde.Value.Date < fechaMinima)
				throw new ArgumentException($"FechaDesde no puede ser anterior al mínimo de la cartera del reporte ({fechaMinima:dd/MM/yyyy}).");
			if (definicion.ParamHasta && request.FechaHasta.HasValue && request.FechaHasta.Value.Date < fechaMinima)
				throw new ArgumentException($"FechaHasta no puede ser anterior al mínimo de la cartera del reporte ({fechaMinima:dd/MM/yyyy}).");
			if (definicion.ParamHasta && request.FechaHasta.HasValue && request.FechaHasta.Value.Date > DateTime.Today)
				throw new ArgumentException("FechaHasta no puede ser posterior al día de hoy.");
			if (definicion.ParamProducto && !request.IdProducto.HasValue && !(definicion.IdCartera == 5 && definicion.IdReporte == 21))
				throw new ArgumentException("El parámetro 'IdProducto' es requerido para este reporte.");

			bool requiereProductoDeRequest = definicion.ParamProducto &&
				!(definicion.IdCartera == 5 && definicion.IdReporte == 21);
			if (requiereProductoDeRequest && request.IdProducto!.Value <= 0)
				throw new ArgumentException("El parámetro 'IdProducto' debe ser positivo.", nameof(request));

			if (requiereProductoDeRequest)
			{
				var idCartera = (int)definicion.IdCartera;
				using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
				const string sqlProductoPerteneceACartera = @"
					SELECT CASE WHEN EXISTS (
						SELECT 1
						FROM dbCollection..vw_CarterasProductos
						WHERE idCartera = @IdCartera AND idProducto = @IdProducto
					) THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END";
				var productoPerteneceACartera = await connection.ExecuteScalarAsync<bool>(
					sqlProductoPerteneceACartera,
					new { IdCartera = idCartera, IdProducto = request.IdProducto!.Value });
				if (!productoPerteneceACartera)
					throw new ArgumentException("El producto seleccionado no pertenece a la cartera del reporte.", nameof(request));
			}

			bool requiereSegmentoEspecial = (short)definicion.IdCartera == 5 && (short)definicion.IdReporte == 21;
			if (requiereSegmentoEspecial &&
				request.Segmento is not ("Castigo" or "Vencida"))
			{
				throw new ArgumentException("El parámetro 'Segmento' debe ser 'Castigo' o 'Vencida' para este reporte.");
			}

			return await _dao.GenerarReporteAsync(servidor, idEjecutivo, definicion, request);
		}

		private async Task<dynamic?> ObtenerDefinicionReporteConHelperAsync(string servidor, short idReporte)
		{
			var context = _dbContextFactory.GetDbContext(servidor, "Collection"); // O donde esté la tabla

			var filtros = new List<DynamicFilter>
			{
				new() { Campo = "IdReporte", Operador = "=", Valor = idReporte },
				new() { Campo = "Activo", Operador = "=", Valor = true }
			};

			var resultados = await EntityTypeHelper.FetchEntityTableWithFilters(
				context, "ReportesAlCliente", filtros, null, null, 1);

			return resultados.FirstOrDefault();
		}
	}
}
