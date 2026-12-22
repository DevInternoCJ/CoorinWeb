namespace Loki.DTOs.CampaniasDTOs
{
    public class ResultadoCarga
    {
        public int FilasCargadas { get; set; }
        public int TotalRegistros { get; set; }
        /// <summary>Números de fila de Excel que no se cargaron por cuenta vacía o teléfono inválido.</summary>
        public List<int> FilasRechazadas { get; set; } = new();
    }
}
