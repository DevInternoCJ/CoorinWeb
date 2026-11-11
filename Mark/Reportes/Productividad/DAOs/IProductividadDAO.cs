using CoorinWeb.Loki.Global;
using Dapper;
using Loki.DTOs.Reportes.ProductividadDTOs;
using System.Data;

namespace Loki.Mark.Reportes.Productividad.DAOs
{
	public class ProductividadInfoDAO : IProductividadInfoDAO
	{
		private readonly IDbContextFactory _dbContextFactory;

		public ProductividadInfoDAO(IDbContextFactory dbContextFactory)
		{
			_dbContextFactory = dbContextFactory;
		}

		public async Task<IEnumerable<ProductividadDto>> ObtenerProductividadAsync(string servidor, object parametros)
		{
			string spName = "dbo.[3.2.ObtenerProductividad]";
			using var connection = _dbContextFactory.GetSqlConnection(servidor, "History");
			return await connection.QueryAsync<ProductividadDto>(
				spName,
				parametros,
				commandType: CommandType.StoredProcedure
			);
		}

		public async Task<bool> ProductoPerteneceACarteraAsync(string servidor, int idCartera, int idProducto)
		{
			const string sql = @"
				SELECT CASE WHEN EXISTS (
					SELECT 1
					FROM dbCollection..vw_CarterasProductos
					WHERE idCartera = @IdCartera AND idProducto = @IdProducto
				) THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END;";

			using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
			return await connection.ExecuteScalarAsync<bool>(sql, new { IdCartera = idCartera, IdProducto = idProducto });
		}

		public async Task<bool> EjecutivoTieneAlcanceAsync(string servidor, int idEjecutivo, int idCartera, int? idProducto)
		{
			const string sql = @"
				SELECT CASE WHEN EXISTS (
					SELECT 1
					FROM dbCollection..Ejecutivos
					WHERE idEjecutivo = @IdEjecutivo
					  AND (idCartera IS NULL OR idCartera = @IdCartera)
					  AND (idProducto IS NULL OR (@IdProducto IS NOT NULL AND idProducto = @IdProducto))
				) THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END;";

			using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
			return await connection.ExecuteScalarAsync<bool>(sql, new
			{
				IdEjecutivo = idEjecutivo,
				IdCartera = idCartera,
				IdProducto = idProducto
			});
		}
	}
}
