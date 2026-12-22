using Loki.DTOs.GespaDTOs;

namespace Loki.Mark.Procesos.Gespa.Cargas.Interfaces
{
    public interface ICargasGespaService
    {
        Task<CargaGespaResponse> DefinirAsync(string servidor, int idEjecutivo, CargaDefinicionRequest request);
        Task<CargaGespaResponse> BloquearAsync(string servidor, int idEjecutivo, CargaBloqueoRequest request);
        Task<CargaGespaResponse> ArrepentirAsync(string servidor, int idEjecutivo, CargaArrepentimientoRequest request);
        Task<CargaGespaResponse> ComentarAsync(string servidor, int idEjecutivo, CargaGespaRequest request);
    }
}
