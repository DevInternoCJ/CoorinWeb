using CoorinWeb.Loki.Global;
using Dapper;
using Loki.DTOs.LogErrorDTOs;
using Loki.Global;
using Loki.Mark.Administracion.LogError.Interfaces;

namespace Loki.Mark.Administracion.LogError.DAOs
{
    /// <summary>
    /// Escribe en la misma tabla que DataBaseConn.LogError de legacy. El prefijo del módulo
    /// distingue los errores de la web de los de escritorio ("Coorin: v...").
    /// </summary>
    public class LogErrorDao : ILogErrorDao
    {
        private const string PrefijoModulo = "Coorin Web: ";
        private const int MaxResultados = 200;

        private readonly IDbContextFactory _dbContextFactory;

        public LogErrorDao(IDbContextFactory dbContextFactory)
        {
            _dbContextFactory = dbContextFactory;
        }

        public async Task<int> GuardarAsync(string servidor, int idEjecutivo, string usuario, string ip, IReadOnlyCollection<LogErrorRequest> errores)
        {
            const string sql = @"
                INSERT INTO dbCollection..LogErrorApp (Dominio, Computadora, Usuario, idEjecutivo, IP, FechaHora, Módulo, Query, Error)
                VALUES ('WEB', 'Coorin Web', @Usuario, @IdEjecutivo, @Ip, @FechaHora, @Modulo, @Query, @Error)";

            var ahora = DateTime.Now;
            var filas = errores.Select(error =>
            {
                // La hora la da el equipo del usuario: fuera de rango se usa la del servidor.
                var fecha = error.FechaHora.LocalDateTime;
                if (fecha > ahora || fecha < ahora.AddDays(-15)) fecha = ahora;
                return new
                {
                    Usuario = Recortar(usuario, 50),
                    IdEjecutivo = idEjecutivo,
                    Ip = Recortar(ip, 50),
                    FechaHora = fecha,
                    Modulo = Recortar(PrefijoModulo + error.Modulo, 50),
                    Query = Recortar(error.Query ?? string.Empty, 8000),
                    Error = Recortar($"[{error.Folio}] {error.Error}", 1000)
                };
            }).ToList();

            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            await connection.OpenAsync();
            // Todo o nada: si falla, la web reintenta el lote completo sin duplicar filas.
            using var transaction = connection.BeginTransaction();
            var guardados = await connection.ExecuteAsync(sql, filas, transaction);
            transaction.Commit();
            return guardados;
        }

        public async Task<IEnumerable<LogErrorDto>> ConsultarAsync(string servidor, int idEjecutivo, DateTime desde, DateTime hasta, string? texto)
        {
            const string sql = @"
                SELECT TOP (@MaxResultados)
                    L.idLogErrorApp AS IdLogErrorApp, L.FechaHora, L.idEjecutivo AS IdEjecutivo, E.NombreEjecutivo,
                    L.Usuario, L.IP AS Ip, L.Módulo AS Modulo, L.Error, L.Query
                FROM dbCollection..LogErrorApp L
                LEFT JOIN dbCollection..Ejecutivos E ON E.idEjecutivo = L.idEjecutivo
                WHERE L.FechaHora >= @Desde AND L.FechaHora < @HastaExclusivo
                    AND L.Módulo LIKE @Prefijo
                    AND (L.idEjecutivo = @IdEjecutivo
                        OR L.idEjecutivo IN (SELECT P.idEjecutivo FROM dbCollection..fn_EjecutivosPropios(@IdEjecutivo) P))
                    AND (@Texto IS NULL
                        OR L.Error LIKE @Texto ESCAPE '\' OR L.Módulo LIKE @Texto ESCAPE '\'
                        OR L.Query LIKE @Texto ESCAPE '\' OR L.Usuario LIKE @Texto ESCAPE '\')
                ORDER BY L.FechaHora DESC, L.idLogErrorApp DESC
                OPTION (MAXRECURSION 0)";

            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            return await connection.QueryAsync<LogErrorDto>(sql, new
            {
                MaxResultados,
                IdEjecutivo = idEjecutivo,
                Desde = desde.Date,
                HastaExclusivo = hasta.Date.AddDays(1),
                Prefijo = PrefijoModulo + "%",
                Texto = string.IsNullOrWhiteSpace(texto) ? null : $"%{EscaparLike(texto.Trim())}%"
            });
        }

        private static string Recortar(string valor, int max) => valor.Length > max ? valor[..max] : valor;

        private static string EscaparLike(string valor) => valor
            .Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_").Replace("[", "\\[");
    }
}
