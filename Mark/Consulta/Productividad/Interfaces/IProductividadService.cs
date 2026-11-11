using Loki.DTOs.EjecutivosDTO;
using Loki.DTOs.ProductividadDTO;

namespace Loki.Mark.Consulta.Productividad.Interfaces
{
    /// <summary>Resultado interno; TotalRegistros conserva el conteo mostrado por el Legacy.</summary>
    public sealed record ProductividadResult(object Datos, int TotalRegistros);

    public interface IProductividadService
    {
        Task<ProductividadResult> ObtieneProductividad(string indicador, int idEjecutivo, IReadOnlyCollection<int> idsEjecutivos, string servidor, int idEjecutivoAutenticado, bool esModoHora = false);
    }

}
