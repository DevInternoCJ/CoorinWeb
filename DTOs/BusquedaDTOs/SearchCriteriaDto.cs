namespace Loki.DTOs.BusquedaDTOs
{
    public class SearchCriteriaDto
    {
        /// <summary>Se conserva por compatibilidad; el servidor autorizado se obtiene del JWT.</summary>
        public string Servidor { get; set; }
        public int IdCartera { get; set; }
        /// <summary>Use 0 para consultar la vista general de cartera, sin restringir a un producto.</summary>
        public int IdProducto { get; set; }
        public DateTime? DesdeFecha { get; set; }
        public bool EsDetalleResultado { get; set; }
        public int? IdConsulta { get; set; }
        public IEnumerable<ParametroDto> Parametros { get; set; }
        public IEnumerable<AgruparDto> Agrupar { get; set; }
        /// <summary>Se conserva por compatibilidad; el backend obtiene la jerarquía vigente del JWT en Collection.</summary>
        public int JerarquiaEjecutivo { get; set; }
    }
}
