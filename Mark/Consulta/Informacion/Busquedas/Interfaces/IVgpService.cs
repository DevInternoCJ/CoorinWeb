using Loki.DTOs.Informacion.PagosDTOs;

namespace Loki.Mark.Consulta.Informacion.Busquedas.Interfaces
{
    public interface IVgpService
    {
        Task<IEnumerable<dynamic>> ConsultarAsync(string servidor, ConsultaPagosRequest request);
    }
}
