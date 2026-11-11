using Dapper;
using Loki.DTOs.Global;
using Loki.DTOs.Informacion.PagosDTOs;
using Loki.Global;
using Loki.Mark.Consulta.Informacion.Busquedas.Interfaces;

namespace Loki.Mark.Consulta.Informacion.Busquedas.Services
{
    public sealed class VgpService : IVgpService
    {
        private readonly IVgpDAO _dao;
        private readonly IQueryGeneratorService _queryGenerator;

        public VgpService(IVgpDAO dao, IQueryGeneratorService queryGenerator)
        {
            _dao = dao;
            _queryGenerator = queryGenerator;
        }

        public async Task<IEnumerable<dynamic>> ConsultarAsync(string servidor, ConsultaPagosRequest request)
        {
            if (request.IdCartera <= 0)
                throw new ArgumentException("IdCartera es obligatorio y debe ser positivo.");
            if (request.Desde == default || request.Hasta == default)
                throw new ArgumentException("Debe proporcionar las fechas Desde y Hasta.");
            if (request.Desde.Date > request.Hasta.Date)
                throw new ArgumentException("La fecha Desde no puede ser posterior a Hasta.");
			var fechaMinima = AccionamientosReportRules.ObtenerFechaMinima(request.IdCartera, DateTime.Today);
			if (request.Desde.Date < fechaMinima || request.Hasta.Date < fechaMinima)
				throw new ArgumentException($"Las fechas no pueden ser anteriores al mínimo de la cartera ({fechaMinima:dd/MM/yyyy}).");

            var subconsulta = await _queryGenerator.GenerarQueryCuentas(servidor, new QueryGenerationOptions
            {
                IdConsulta = request.IdConsulta,
                IdCartera = request.IdCartera
            });

            var columnas = string.Concat(subconsulta.Columns
                .Cast<string>()
                .Select(columna => $", CC.[{columna.Replace("]", "]]", StringComparison.Ordinal)}]"));

            // La subconsulta de filtros usa @DesdeConsulta (fecha guardada de
            // la consulta); las fechas de la función VGP son un rango distinto.
            var sql = $"SELECT Z.*{columnas} FROM dbHistory.dbo.fn_ConsultaVGP(@VgpDesde, @VgpHasta, @IdCartera) Z";
            var parametros = new DynamicParameters(subconsulta.Parameters);
            parametros.Add("VgpDesde", request.Desde.Date);
            parametros.Add("VgpHasta", request.Hasta.Date);
            parametros.Add("IdCartera", request.IdCartera);

            if (!string.IsNullOrWhiteSpace(subconsulta.Sql))
                sql += $" INNER JOIN ({subconsulta.Sql}) CC ON Z.Cuenta = CC.idCuenta";

            return await _dao.ObtenerAsync(servidor, sql, parametros);
        }
    }
}
