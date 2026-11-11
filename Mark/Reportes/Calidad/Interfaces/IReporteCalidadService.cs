namespace Loki.Mark.Reportes.Calidad.Interfaces
{
    public interface IReporteCalidadService
    {
        Task<IEnumerable<dynamic>> ObtenerMonitoreosAsync(string servidor, string usuario);
    }
}
