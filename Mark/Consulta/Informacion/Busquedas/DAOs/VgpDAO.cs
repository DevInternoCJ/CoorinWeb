using CoorinWeb.Loki.Global;
using Dapper;
using Loki.Mark.Consulta.Informacion.Busquedas.Interfaces;

namespace Loki.Mark.Consulta.Informacion.Busquedas.DAOs
{
    public sealed class VgpDAO : IVgpDAO
    {
        private readonly IDbContextFactory _dbContextFactory;

        public VgpDAO(IDbContextFactory dbContextFactory)
        {
            _dbContextFactory = dbContextFactory;
        }

        public async Task<IEnumerable<dynamic>> ObtenerAsync(string servidor, string sql, object parametros)
        {
            using var connection = _dbContextFactory.GetSqlConnection(servidor, "History");
            await connection.OpenAsync();
            return await connection.QueryAsync(sql, parametros, commandTimeout: 1800);
        }
    }
}
