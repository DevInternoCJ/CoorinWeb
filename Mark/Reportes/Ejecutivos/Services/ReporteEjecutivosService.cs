using Dapper;
using Loki.DTOs.Reportes.EjecutivosDTOs;
using Loki.Mark.Reportes.Ejecutivos.DAOs;
using CoorinWeb.Loki.Global;

namespace Loki.Mark.Reportes.Ejecutivos.Services
{
	public class ReporteEjecutivosService : IReporteEjecutivosService
	{
		private readonly IReporteEjecutivosDAO _dao;
		private readonly IDbContextFactory _dbContextFactory;
		public ReporteEjecutivosService(IReporteEjecutivosDAO dao, IDbContextFactory dbContextFactory)
		{
			_dao = dao;
			_dbContextFactory = dbContextFactory;
		}

		/// <summary>
		/// Orquesta la consulta del reporte de productividad de ejecutivos.
		/// </summary>
		public async Task<IEnumerable<ReporteEjecutivoDto>> ConsultarReporteAsync(string servidor, int idEjecutivoAutenticado, ReporteEjecutivosRequestDto request)
		{
			// Legacy deja cmbEncargado.SelectedIndex=-1 cuando no se filtra.
			// Los clientes JSON pueden representar ese estado como "" o espacios.
			var encargado = string.IsNullOrWhiteSpace(request.Encargado)
				? null
				: request.Encargado.Trim();

			using (var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection"))
			{
				const string sqlAlcance = @"
					SELECT CASE WHEN EXISTS (
						SELECT 1
						FROM dbCollection..Ejecutivos
						WHERE idEjecutivo = @IdEjecutivo
						  AND (idCartera IS NULL OR idCartera = @IdCartera)
						  AND (idProducto IS NULL OR (@IdProducto IS NOT NULL AND idProducto = @IdProducto))
					) THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END";
				var dentroDelAlcance = await connection.ExecuteScalarAsync<bool>(sqlAlcance, new
				{
					IdEjecutivo = idEjecutivoAutenticado,
					request.IdCartera,
					request.IdProducto
				});

				if (!dentroDelAlcance)
					throw new UnauthorizedAccessException("La cartera o producto solicitado no está dentro del alcance del ejecutivo autenticado.");

				if (request.IdProducto.HasValue)
				{
					const string sqlProducto = @"
						SELECT CASE WHEN EXISTS (
							SELECT 1
							FROM dbCollection..vw_CarterasProductos
							WHERE idCartera = @IdCartera AND idProducto = @IdProducto
						) THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END";
					var productoPertenece = await connection.ExecuteScalarAsync<bool>(sqlProducto, new
					{
						request.IdCartera,
						IdProducto = request.IdProducto.Value
					});
					if (!productoPertenece)
						throw new ArgumentException("El producto seleccionado no pertenece a la cartera indicada.", nameof(request));
				}
			}

			if (encargado != null)
			{
				using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
				const string sql = @"
					SELECT CASE WHEN EXISTS (
						SELECT 1
						FROM dbCollection..Ejecutivos
						WHERE Usuario = @Encargado
						  AND Jerarquía > 0
						  AND idÁrea = 1204
						  AND idEncargado <> 1
						  AND (idEncargado = @IdEjecutivo OR idEjecutivo = @IdEjecutivo)
						  AND (
							(@IdProducto IS NULL AND idProducto = 0)
							OR (@IdProducto IS NOT NULL AND idProducto = @IdProducto)
						  )
					) THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END";
				var permitido = await connection.ExecuteScalarAsync<bool>(sql, new
				{
					Encargado = encargado,
					IdEjecutivo = idEjecutivoAutenticado,
					request.IdProducto
				});

				if (!permitido)
					throw new UnauthorizedAccessException("El encargado seleccionado no pertenece a las opciones disponibles para el usuario, producto y reporte Legacy.");
			}

			var parametros = new DynamicParameters();
			parametros.Add("IdCartera", request.IdCartera);
			parametros.Add("FechaInicial", request.FechaInicial);
			parametros.Add("FechaFinal", request.FechaFinal);
			parametros.Add("IdProducto", request.IdProducto);
			parametros.Add("Encargado", encargado);

			var filas = (await _dao.ObtenerReporteAsync(servidor, parametros)).ToList();
			if (filas.Count == 0)
				return filas;

			var totales = new ReporteEjecutivoDto();
			var propiedades = typeof(ReporteEjecutivoDto).GetProperties();
			foreach (var propiedad in propiedades)
			{
				var tipo = Nullable.GetUnderlyingType(propiedad.PropertyType) ?? propiedad.PropertyType;
				if (tipo == typeof(int))
					propiedad.SetValue(totales, filas.Sum(f => (int)(propiedad.GetValue(f) ?? 0)));
				else if (tipo == typeof(double) && propiedad.Name.StartsWith("Porcentaje", StringComparison.Ordinal))
				{
					// Legacy (FilaTotales) promedia los porcentajes e ignora los vacíos.
					var porcentajes = filas
						.Select(f => (double?)propiedad.GetValue(f))
						.Where(valor => valor.HasValue)
						.ToList();
					propiedad.SetValue(totales, porcentajes.Count == 0 ? null : porcentajes.Average());
				}
				else if (tipo == typeof(double))
					propiedad.SetValue(totales, filas.Sum(f => (double)(propiedad.GetValue(f) ?? 0d)));
				else if (tipo == typeof(decimal))
					propiedad.SetValue(totales, filas.Sum(f => (decimal)(propiedad.GetValue(f) ?? 0m)));
				else if (tipo == typeof(TimeSpan))
				{
					var duraciones = filas
						.Select(f => (TimeSpan?)propiedad.GetValue(f))
						.Where(valor => valor.HasValue)
						.Select(valor => valor!.Value.Ticks)
						.ToList();
					long ticksPromedio = duraciones.Count == 0
						? 0
						: duraciones.Sum() / duraciones.Count;
					propiedad.SetValue(totales, TimeSpan.FromTicks(ticksPromedio));
				}
			}
			// Legacy FilaTotales marca la fila sintética como Promedio cuando
			// promedia columnas Single/TimeSpan; este DTO contiene duraciones.
			totales.Ejecutivo = "Promedio";
			filas.Add(totales);
			return filas;
		}
	}
}
