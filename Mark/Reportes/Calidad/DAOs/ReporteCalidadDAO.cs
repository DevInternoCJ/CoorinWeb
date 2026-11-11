using CoorinWeb.Loki.Global;
using Dapper;
using Loki.Mark.Reportes.Calidad.Interfaces;
using System.Data;

namespace Loki.Mark.Reportes.Calidad.DAOs
{
    public sealed class ReporteCalidadDAO : IReporteCalidadDAO
    {
        private readonly IDbContextFactory _dbContextFactory;

        public ReporteCalidadDAO(IDbContextFactory dbContextFactory)
        {
            _dbContextFactory = dbContextFactory;
        }

        public async Task<IEnumerable<dynamic>> ObtenerMonitoreosAsync(string servidor, string usuario)
        {
            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            var rows = await connection.QueryAsync(
                "dbo.ConsultMonitoreo",
                new { Usuario = usuario },
                commandType: CommandType.StoredProcedure);
            return rows;
        }
    }
}
