using CoorinWeb.Loki.Global;
using Dapper;
using Loki.DTOs.Global;
using Microsoft.AspNetCore.Http;

namespace Loki.Global.DAOs
{
	public class ConsultaConfigDAO : IConsultaConfigDAO
	{
		private readonly IDbContextFactory _dbContextFactory;
		private readonly IHttpContextAccessor _httpContextAccessor;

		public ConsultaConfigDAO(IDbContextFactory dbContextFactory, IHttpContextAccessor httpContextAccessor)
		{
			_dbContextFactory = dbContextFactory;
			_httpContextAccessor = httpContextAccessor;
		}

		public async Task<IReadOnlyList<ConsultaResumenDto>> GetConsultasAsync(string servidor, int idCartera)
		{
			if (idCartera <= 0)
				throw new ArgumentException("La cartera debe ser un ID positivo.", nameof(idCartera));

			if (!int.TryParse(_httpContextAccessor.HttpContext?.User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
				return Array.Empty<ConsultaResumenDto>();

			const string sql = @"
				SELECT Q.idConsulta, Q.idProducto, Q.idCartera, Q.NombreConsulta, Q.Desde
				FROM dbo.Consultas Q
				WHERE Q.idEjecutivo_Insert = @IdEjecutivo
				  AND (
					Q.idCartera = @IdCartera
					OR Q.idProducto IN (
						SELECT CP.idProducto
						FROM dbCollection..vw_CarterasProductos CP
						WHERE CP.idCartera = @IdCartera
					)
				  )
				ORDER BY Q.NombreConsulta, Q.idConsulta;";

			using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
			var consultas = await connection.QueryAsync<ConsultaResumenDto>(
				sql, new { IdEjecutivo = idEjecutivo, IdCartera = idCartera });
			return consultas.AsList();
		}

		public async Task<ConsultaConfigDto?> GetConsultaConfigAsync(string servidor, int idConsulta, int idCartera)
		{
			// Legacy expone al formulario las consultas del ejecutivo de la sesión.
			// No aceptar un idConsulta ajeno aunque coincida cartera/producto.
			if (!int.TryParse(_httpContextAccessor.HttpContext?.User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
				return null;

			// El combo Legacy limita consultas a la cartera seleccionada: las
			// vinculadas directamente a la cartera o a uno de sus productos.
			var sql = @"
			SELECT Q.idConsulta AS IdConsulta, Q.idCartera AS IdCartera,
			       Q.NombreConsulta AS NombreConsulta, Q.idProducto AS IdProducto, Q.Desde AS Desde
            FROM dbo.Consultas Q
            WHERE Q.idConsulta = @IdConsulta
              AND Q.idEjecutivo_Insert = @IdEjecutivo
              AND (
                    Q.idCartera = @IdCartera
                    OR Q.idProducto IN (
                        SELECT CP.idProducto
                        FROM dbCollection..vw_CarterasProductos CP
                        WHERE CP.idCartera = @IdCartera
                    )
              );
            SELECT Concepto, Campo, Valores, Parámetros AS Parametros, Dato FROM ConsultaParámetros WHERE idConsulta = @IdConsulta;
            SELECT Concepto, Campo, Concepto AS Origen FROM ConsultaAgrupar WHERE idConsulta = @IdConsulta;
			";

			using var connection = _dbContextFactory.GetSqlConnection(servidor, "collection");
		using var multi = await connection.QueryMultipleAsync(sql, new { IdConsulta = idConsulta, IdCartera = idCartera, IdEjecutivo = idEjecutivo });


			// Leemos el primer resultado (la tabla Consultas)
			var consulta = await multi.ReadSingleOrDefaultAsync<ConsultaConfigDto>();
			if (consulta == null)
			{
				return null; // Si no se encuentra la consulta, devolvemos null
			}

			// Leemos los siguientes resultados y los asignamos al objeto
			consulta.Parametros = (await multi.ReadAsync<ConsultaParametroDto>()).ToList();
			consulta.Agrupaciones = (await multi.ReadAsync<ConsultaAgruparDto>()).ToList();

			return consulta;
		}
	}
}
