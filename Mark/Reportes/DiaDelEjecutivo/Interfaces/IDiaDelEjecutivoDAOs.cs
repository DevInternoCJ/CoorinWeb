using Loki.DTOs.DiaDelEjecutivoDTOs;
namespace Loki.Mark.Reportes.DiaDelEjecutivo.Interfaces
{
    public interface IDiaDelEjecutivoDAOs
    {
        Task<IEnumerable<DiaDelEjecutivoResultado>> ValidateDiaDelEjecutivo(
            DiaDelEjecutivoDTOs request, int idEjecutivoAutenticado);



    }
}
