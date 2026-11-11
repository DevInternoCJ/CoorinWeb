namespace Loki.DTOs.Procesos.Accionamientos.CargaDTOs
{
    public class CatalogoAccionamientoDto
    {
        public required string TipoMensaje { get; set; }
        public required string Mensaje { get; set; }
        public int? Descuento { get; set; }
        public int? Pagos { get; set; }
        public int? Activo { get; set; }
    }

    public class ActualizarCatalogoAccionamientosRequestDto
    {
        public required List<CatalogoAccionamientoDto> Registros { get; set; }
    }

    public class ActualizarCatalogoAccionamientosResponseDto
    {
        public int RegistrosProcesados { get; set; }
        public int FilasAfectadas { get; set; }
    }
}
