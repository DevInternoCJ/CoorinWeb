using Dapper;
using Loki.DTOs.Global;
using Loki.DTOs.Procesos.Visitas;
using Loki.Global;
using Loki.Mark.Procesos.Visitas.Consulta.DAOs; // Namespace actualizado
using System.Text;

namespace Loki.Mark.Procesos.Visitas.Consulta.Services
{
    public class ConsultaVisitasService : IConsultaVisitasService
    {
        private readonly IConsultaVisitasDAO _dao;
        private readonly IQueryGeneratorService _queryGenerator;

        public ConsultaVisitasService(IConsultaVisitasDAO dao, IQueryGeneratorService queryGenerator)
        {
            _dao = dao;
            _queryGenerator = queryGenerator;
        }

        public async Task<IEnumerable<dynamic>> ConsultarVisitasAsync(string servidor, ConsultaVisitasRequestDto request)
        {
            var queryOptions = new QueryGenerationOptions { IdConsulta = request.IdConsulta, IdCartera = request.IdCartera };
            var subQueryResult = await _queryGenerator.GenerarQueryCuentas(servidor, queryOptions);

            var parametros = new DynamicParameters();
            parametros.AddDynamicParams(subQueryResult.Parameters);
            parametros.Add("IdCartera", request.IdCartera);
            parametros.Add("FechaDesde", request.FechaDesde.Date);
            parametros.Add("FechaHasta", request.FechaHasta.Date);

            string columnasCC = subQueryResult.Columns.Count > 0
                ? ", " + string.Join(", ", subQueryResult.Columns.Cast<string>().Select(c => $"CC.[{c}]"))
                : "";

            var sb = new StringBuilder();
            sb.AppendLine(ConstruirSelectBase("dbCollection", columnasCC, subQueryResult.Sql));

            if (request.IncluirComplemento)
            {
                sb.AppendLine(" UNION ALL ");
                sb.AppendLine(ConstruirSelectBase("dbComplemento", columnasCC, subQueryResult.Sql));
            }

            return await _dao.ObtenerVisitasAsync(servidor, sb.ToString(), parametros);
        }

        private string ConstruirSelectBase(string dbName, string columnasCC, string sqlSubQuery)
        {
            var sb = new StringBuilder();
            // Legacy (Ejecutivo.QueryVisitas): las visitas salen de fn_Visitas y TipoVisita
            // distingue las regulares (R) de las de Complemento (C).
            string tipoVisita = dbName == "dbComplemento" ? "C" : "R";
            sb.AppendLine($"SELECT Z.*{columnasCC}, '{tipoVisita}' AS TipoVisita ");
            sb.AppendLine($"FROM {dbName}..fn_Visitas(@IdCartera, @FechaDesde, @FechaHasta) Z ");

            if (!string.IsNullOrEmpty(sqlSubQuery))
            {
                sb.AppendLine($"INNER JOIN ({sqlSubQuery}) CC ON Z.Cuenta COLLATE DATABASE_DEFAULT = CC.idCuenta COLLATE DATABASE_DEFAULT ");
            }

            return sb.ToString();
        }
    }
}