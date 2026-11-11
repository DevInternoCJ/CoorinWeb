using CoorinWeb.Loki.Global;
using CoorinWeb.Loki.Mark.Auth.DAOs;
using Dapper;
using Loki.DTOs.DiaDelEjecutivoDTOs;
using Loki.Global;
using Loki.Mark.Procesos.Gespa.Estados_de_cuenta.Interfaces;
using Loki.Mark.Reportes.DiaDelEjecutivo.Interfaces;

namespace Loki.Mark.Reportes.DiaDelEjecutivo.DAOs
{
    public class DiaDelEjecutivoDAOs : IDiaDelEjecutivoDAOs
    {
        private readonly CustomDbContextFactory _dbContFactory;
        private readonly DaoBase _daoBase;

        public DiaDelEjecutivoDAOs(IServiceProvider serviceProvider)
        {
            _dbContFactory = new CustomDbContextFactory(serviceProvider);
            _daoBase = new DaoBase();
        }

        public async Task<IEnumerable<DiaDelEjecutivoResultado>> ValidateDiaDelEjecutivo(
            DiaDelEjecutivoDTOs request, int idEjecutivoAutenticado)
        {
            var tipoBase = "History";
            var servidor = request.servidor;

            using var sqlConnection = _dbContFactory.GetSqlConnection(servidor, tipoBase);
            await sqlConnection.OpenAsync();

            var ejecutivosPermitidos = await ClasesCoorinMethods.GetIdEjecutivosPropiosAsync(
                sqlConnection, idEjecutivoAutenticado, soloDescendientes: false);
            if (!int.TryParse(request.idEjecutivo, out var idEjecutivoSolicitado) ||
                !ejecutivosPermitidos.Contains(idEjecutivoSolicitado))
                throw new UnauthorizedAccessException(
                    "El ejecutivo solicitado no pertenece a la jerarquía del usuario autenticado.");

            var queryDiaDelEjecutivo = @"
                SELECT
                    HoraInicio AS horaInicio,
                    HoraFin AS horaFin,
                    [Duración] AS duracion,
                    TiempoEnCuenta AS tiempoEnCuenta,
                    [Acción] AS acción,
                    Modo AS modo,
                    Resultado AS resultado,
                    Cuenta AS cuenta,
                    [Teléfono] AS teléfono
                FROM dbHistory..fn_TiemposEjecutivoDía(@idEjecutivo, @Fecha)";

            var resultado = await sqlConnection.QueryAsync<DiaDelEjecutivoResultado>(
                queryDiaDelEjecutivo,
                new { idEjecutivo = idEjecutivoSolicitado, Fecha = request.fecha }
            );
            return resultado.OrderBy(fila => fila.horaInicio).ToList();

        }

    }
}
