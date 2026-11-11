// Ubicación: /Mark/Procesos/Accionamientos/DAOs/ICargaAccionamientosDAO.cs
using System.Data;
using Loki.DTOs.Procesos.Accionamientos.CargaDTOs;

namespace Loki.Mark.Procesos.Accionamientos.Carga.Interfaces
{
    public interface ICargaAccionamientosDAO
    {
        Task<int> ObtenerJerarquiaEjecutivoAsync(string servidor, int idEjecutivo);
        Task CrearTablaTemporalAsync(string servidor, int idEjecutivo, string tema, int idAcercamiento, int idCartera, bool esPorTipo);
        Task CrearTablaTemporalCatalogoAsync(string servidor, int idEjecutivo);
        Task RealizarBulkCopyAsync(string servidor, DataTable datos, string nombreTablaDestino);
        Task<IEnumerable<dynamic>> ProcesarCargaAsync(string servidor, int idCartera, int idEjecutivo, int idAcercamiento, string nombrePaquete, string descripcion, string baseDatos, DateTime fechaInsert, bool esPorTipo);
        Task<IEnumerable<dynamic>> InsertarCatalogoAccionamientosAsync(string servidor, int idCartera, int idEjecutivo, DateTime fechaInsert);
        Task<IEnumerable<CatalogoAccionamientoDto>> ObtenerCatalogoAccionamientosAsync(string servidor);
        Task<int> ActualizarCatalogoAccionamientosAsync(string servidor, IReadOnlyCollection<CatalogoAccionamientoDto> registros);
        Task RegistrarLogProcesoAsync(string servidor, int idCartera, int idEjecutivo, string nombreArchivo, int totalRegistros, int insertados);
    }
}
