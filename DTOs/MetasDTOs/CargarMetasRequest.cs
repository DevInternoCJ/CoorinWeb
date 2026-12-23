namespace Loki.DTOs.MetasDTOs
{
    public class CargarMetasRequest
    {
        public IFormFile Archivo { get; set; }
        public DateTime FechaMeta { get; set; }

        // Lo llena el controlador a partir del archivo: si no es opcional, la API rechaza toda carga con 400.
        public List<MetaDetalleDto>? DatosMetas { get; set; }

        /// <summary>
        /// Se conserva en el multipart existente por compatibilidad; el backend atribuye la carga al ejecutivo autenticado del JWT.
        /// </summary>
        public int IdEjecutivo { get; set; }

    }
}
