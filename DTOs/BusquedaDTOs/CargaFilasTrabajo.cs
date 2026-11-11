using System.Text.Json.Serialization;

namespace Loki.DTOs.BusquedaDTOs
{
    public class CargaFilasTrabajo
    {
        public int IdCampania { get; set; } //prb alan web 5
        public int? IdConsulta { get; set; }
        public int IdCartera { get; set; }
        /// <summary>Producto objetivo; 0 consulta la vista general de la cartera.</summary>
        public int IdProducto { get; set; }
        /// <summary>Fecha inicial de la búsqueda dinámica; si se omite, se usa un mes antes de hoy.</summary>
        public DateTime? DesdeFecha { get; set; }
        public bool IncluirCuenta { get; set; }
        public bool IncluirUsuario { get; set; } = false;
       
        public bool IncluirTelefono { get; set; } = false;
        public List<ParametroDto> Parametros { get; set; } = new();
        public List<AgruparDto> Agrupar { get; set; } = new();


    }
}
