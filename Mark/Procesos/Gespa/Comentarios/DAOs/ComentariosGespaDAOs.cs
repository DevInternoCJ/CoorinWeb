using CoorinWeb.Loki.Global;
using Dapper;
using Loki.DTOs.GespaDTOs;
using Loki.Mark.Procesos.Gespa.Comentarios.Interfaces;

namespace Loki.Mark.Procesos.Gespa.Comentarios.DAOs
{
    public class ComentariosGespaDAOs : IComentariosGespaDAOs
    {

        private readonly CustomDbContextFactory _dbContFactory;

        public ComentariosGespaDAOs(IServiceProvider serviceProvider)
        {
            _dbContFactory = new CustomDbContextFactory(serviceProvider);
        }


        public async Task<dynamic?> ValidateComentario(ComentariosGespacs request)
        {
            if (string.IsNullOrWhiteSpace(request.Servidor))
                throw new ArgumentException("Servidor es obligatorio.", nameof(request.Servidor));
            if (request.idCartera is null || request.idCartera <= 0)
                throw new ArgumentException("idCartera debe ser un valor positivo.", nameof(request.idCartera));
            if (string.IsNullOrWhiteSpace(request.idCuenta))
                throw new ArgumentException("idCuenta es obligatorio.", nameof(request.idCuenta));
            if (request.idEjecutivo is null || request.idEjecutivo <= 0)
                throw new ArgumentException("idEjecutivo debe ser un valor positivo.", nameof(request.idEjecutivo));
            if (string.IsNullOrWhiteSpace(request.Comentario))
                throw new ArgumentException("Comentario es obligatorio.", nameof(request.Comentario));
            if (request.situacion == 1 && request.idSituacion is null)
                throw new ArgumentException("idSituacion es requerido cuando situacion es 1.", nameof(request.idSituacion));

            const string tipoBase = "Collection";
            using var connection = _dbContFactory.GetSqlConnection(request.Servidor, tipoBase);
            await connection.OpenAsync();
            using var transaction = connection.BeginTransaction();

            const string queryValida = @"
                SELECT CASE WHEN EXISTS (
                    SELECT 1 FROM dbCollection..Cuentas
                    WHERE idCuenta = @Cuenta AND idCartera = @idCartera
                ) THEN 1 ELSE 0 END";

            var cuentaExiste = await connection.ExecuteScalarAsync<int>(
                queryValida,
                new { Cuenta = request.idCuenta, request.idCartera },
                transaction);

            if (cuentaExiste != 1)
            {
                transaction.Rollback();
                return 0;
            }

            const string queryInserta = @"
                INSERT INTO dbCollection..Comentarios
                    (idCartera, idCuenta, Fecha_Insert, Segundo_Insert, idEjecutivo, Comentario)
                VALUES
                    (@idCartera, @idCuenta, GETDATE(), GETDATE(), @idEjecutivo, @Comentario)";

            var rowsAffected = await connection.ExecuteAsync(
                queryInserta,
                new { request.idCartera, request.idCuenta, request.idEjecutivo, request.Comentario },
                transaction);

            if (request.situacion == 1)
            {
                const string queryActualiza = @"
                    UPDATE dbCollection.dbo.Cuentas
                    SET idSituación = @idSituacion, Fecha_Update = GETDATE()
                    WHERE idCartera = @idCartera AND idCuenta = @idCuenta";

                var filasActualizadas = await connection.ExecuteAsync(
                    queryActualiza,
                    new { request.idSituacion, request.idCartera, request.idCuenta },
                    transaction);

                if (filasActualizadas != 1)
                    throw new InvalidOperationException("No se pudo actualizar la situación de la cuenta.");
            }

            transaction.Commit();
            return rowsAffected;
        }
    }
}
