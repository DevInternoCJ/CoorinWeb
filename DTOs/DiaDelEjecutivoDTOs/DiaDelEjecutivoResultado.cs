namespace Loki.DTOs.DiaDelEjecutivoDTOs
{
    public class DiaDelEjecutivoResultado
    {
        public TimeSpan? horaInicio { get; set; }
        public TimeSpan? horaFin { get; set; }
        public TimeSpan? duracion { get; set; }
        public TimeSpan? tiempoEnCuenta { get; set; }
        public string? acción { get; set; }
        public string? modo { get; set; }
        public string? resultado { get; set; }
        public string? cuenta { get; set; }
        public string? teléfono { get; set; }
    }
}
