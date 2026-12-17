using Loki.DTOs.LogErrorDTOs;

namespace Loki.Mark.Administracion.LogError.Interfaces
{
    public interface ILogErrorDao
    {
        Task<int> GuardarAsync(string servidor, int idEjecutivo, string usuario, string ip, IReadOnlyCollection<LogErrorRequest> errores);

        /// <summary>Errores web del ejecutivo y de sus subordinados, del más reciente al más antiguo.</summary>
        Task<IEnumerable<LogErrorDto>> ConsultarAsync(string servidor, int idEjecutivo, DateTime desde, DateTime hasta, string? texto);
    }
}
