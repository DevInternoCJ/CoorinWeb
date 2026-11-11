namespace Loki.Mark.Reportes.Calidad.Interfaces
{
    public interface IReporteCalidadDAO
    {
        Task<IEnumerable<dynamic>> ObtenerMonitoreosAsync(string servidor, string usuario);
    }
}
