using System.Data;
using Loki.DTOs.BusquedaDTOs;
using Loki.DTOs.Global;

namespace Loki.Mark.Consulta.Cuenta.Interfaces
{
    public interface IBusqueda
    {
        Task<IReadOnlyList<ConsultaResumenDto>> ListarConsultasAsync(string servidor, int idCartera);
        Task<ConsultaConfigDto?> ObtenerConsultaGuardadaAsync(string servidor, int idConsulta, int idCartera);
        Task<string> GenerarQueryFilasTrabajoAsync(
            int idProducto,
            int idCartera,
            string servidor,
            IEnumerable<ParametroDto>? parametrosExtra,
            IEnumerable<AgruparDto>? agruparExtra,
            DateTime? desdeFecha);
        Task<SearchResultDto> RealizaBusqueda(
          int idProducto,
          int idCartera,
          string servidor,
          bool esDetalleResultado,
          int jerarquiaEjecutivo,
          int idEjecutivo,
          int? idConsulta = null,
          IEnumerable<ParametroDto>? parametrosExtra = null,
          IEnumerable<AgruparDto>? agruparExtra = null,
          DateTime? desdeFecha = null);
        Task<string> GuardarConsulta(int idConsulta, string nombreConsulta,int idProducto,int idCartera,DataTable parametros,
        DataTable agrupar, DateTime desde,int idEjecutivo, string servidor,string tipoBase);
    }
}
