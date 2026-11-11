using System.ComponentModel.DataAnnotations;
using Loki.DTOs.GeneralesDTOs;

namespace Loki.DTOs.GeneralesDTOs
{
    public class SearchGeneral
    {
        /// <summary>
        /// Se conserva por compatibilidad del JSON. La API usa Servidor del JWT como fuente autorizada.
        /// </summary>
        public string Servidor { get; set; }
        public int IdCartera { get; set; }
        public int IdProducto { get; set; }
        public DateTime? DesdeFecha { get; set; }

        /// <summary>
        /// 1 = Contar | 2 = Detalle (requiere jerarquía > 1) | 3 = Cuentas distintas (COUNT DISTINCT idCuenta) | 4 = Filas de Trabajo
        /// </summary>
        public int TipoResultado { get; set; }  

        public int? IdConsulta { get; set; }

        /// <summary>
        /// Se conserva por compatibilidad del JSON. La API obtiene la jerarquía vigente del ejecutivo autenticado.
        /// </summary>
        public int Jerarquia { get; set; }
        public IEnumerable<ParameterDto>? ParametrosExtra { get; set; }
        public IEnumerable<AgruparDTO>? AgruparExtra { get; set; }
    }

}
