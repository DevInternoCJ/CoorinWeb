using Microsoft.Data.SqlClient;
using CoorinWeb.Loki.Global;

using CoorinWeb.Loki.Mark.Auth.DAOs;
using Loki.Mark.Administracion.Campanias.Interfaces;




namespace Loki.Mark.Administracion.Campanias.DAOs
{
    public class Campanias : ICampaniasDao
    {
        private readonly DaoBase _daoBase;
        private readonly CustomDbContextFactory _dbContFactory;
        public Campanias(IServiceProvider serviceProvider, DaoBase daoBase)
        {
            _daoBase = daoBase;
            _dbContFactory = new CustomDbContextFactory(serviceProvider);
        }


        public async Task<List<dynamic>?> GetCampañasEncargado(string servidor, int? idEncargado, short? idCartera = null, short? idProducto = null)
        {
            const string tipoBase = "Collection";

            var sqlConnection = _dbContFactory.GetSqlConnection(servidor, tipoBase);
            var nombreSp = "[dbMemory].[AMS].[CampañasDelEncargado]";

            return await _daoBase.ExecuteStoredProcedure(
                sqlConnection,
                nombreSp,
                new SqlParameter("@idEncargado", idEncargado),
                new SqlParameter("@idCartera", idCartera.HasValue ? idCartera.Value : DBNull.Value),
                new SqlParameter("@idProducto", idProducto.HasValue ? idProducto.Value : DBNull.Value)
            );
        }

        public async Task<IDictionary<string, object>?> GetCampañaDelEncargado(string servidor, int idEncargado, int idCampaña)
        {
            // CampañasDelEncargado requiere cartera y producto (igual que en Legacy), por lo que
            // se obtienen de la propia campaña. Son dos consultas porque AMS.Campañas es una tabla
            // en memoria y no admite transacciones entre bases de datos.
            short? idProducto;
            using (var memoria = _dbContFactory.GetSqlConnection(servidor, "Memory"))
            {
                idProducto = (await _daoBase.ExecuteQueryAsync<short?>(
                    memoria,
                    "SELECT idProducto FROM AMS.Campañas WHERE idCampaña = @idCampaña",
                    new { idCampaña })).FirstOrDefault();
            }
            if (idProducto is null) return null;

            short? idCartera;
            using (var collection = _dbContFactory.GetSqlConnection(servidor, "Collection"))
            {
                idCartera = (await _daoBase.ExecuteQueryAsync<short?>(
                    collection,
                    "SELECT idCartera FROM dbo.Productos WHERE idProducto = @idProducto",
                    new { idProducto })).FirstOrDefault();
            }
            if (idCartera is null) return null;

            var campañas = await GetCampañasEncargado(servidor, idEncargado, idCartera, idProducto);
            return campañas?
                .OfType<IDictionary<string, object>>()
                .FirstOrDefault(fila =>
                    fila.TryGetValue("idCampaña", out var id) &&
                    int.TryParse(Convert.ToString(id), out var idDevuelto) &&
                    idDevuelto == idCampaña);
        }

        public async Task<List<dynamic>?> PatchEnciendeApagaCampañas(string servidor, short idCampaña, bool Encender)
        {
            const string tipoBase = "Memory";
            var sqlConnection = _dbContFactory.GetSqlConnection(servidor, tipoBase);
            var nombreSp = "[dbMemory].[AMS].[EnciendeApagaCampaña]";
            return await _daoBase.ExecuteStoredProcedure(
                sqlConnection,
                nombreSp,
                new SqlParameter("@idCampaña", idCampaña),
                new SqlParameter("@Encender", Encender)
            );
        }

    }
}