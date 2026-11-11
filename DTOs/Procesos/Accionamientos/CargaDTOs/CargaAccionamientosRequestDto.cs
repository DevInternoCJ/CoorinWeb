// Ubicación: /Mark/Procesos/Accionamientos/DTOs/CargaAccionamientosRequestDto.cs
using System.ComponentModel.DataAnnotations;

namespace Loki.DTOs.Procesos.Accionamientos.CargaDTOs
{
    public class CargaAccionamientosRequestDto
    {
        public required int IdCartera { get; set; }
        public required int IdAcercamiento { get; set; } // Ej. 1606 (SMS), 1607 (Email)
        [Required(AllowEmptyStrings = true)]
        public required string NombrePaquete { get; set; }
        [Required(AllowEmptyStrings = true)]
        public required string Descripcion { get; set; }
        public required bool UsarComplemento { get; set; }

        // Parámetros opcionales para lógica específica (ej. SMS Amex)
        public bool EsActualizacion { get; set; }
        public bool TieneTipoMensaje { get; set; } // chkTipoM

        // Opcional: Legacy muestra cmbActualizar para que el operador elija
        // Agregar o Modificar el catálogo SMS de Amex. Ausente conserva el
        // comportamiento previo (Agregar).
        public string? ModoActualizacion { get; set; }

        // Legacy permite elegir la fecha de inserción para una carga normal.
        // Es opcional para no romper los clientes existentes; si se omite se
        // conserva el comportamiento histórico de usar la fecha de hoy.
        public DateTime? FechaAccionamiento { get; set; }

        // Esta propiedad recibe el archivo binario desde el frontend
        public required IFormFile ArchivoExcel { get; set; }
    }
}
