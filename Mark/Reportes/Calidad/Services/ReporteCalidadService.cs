using Loki.Mark.Reportes.Calidad.Interfaces;

namespace Loki.Mark.Reportes.Calidad.Services
{
    public sealed class ReporteCalidadService : IReporteCalidadService
    {
        private readonly IReporteCalidadDAO _dao;

        public ReporteCalidadService(IReporteCalidadDAO dao)
        {
            _dao = dao;
        }

        public Task<IEnumerable<dynamic>> ObtenerMonitoreosAsync(string servidor, string usuario)
        {
            if (string.IsNullOrWhiteSpace(servidor))
                throw new ArgumentException("El servidor es obligatorio.", nameof(servidor));
            if (string.IsNullOrWhiteSpace(usuario))
                throw new ArgumentException("El usuario es obligatorio.", nameof(usuario));

            return _dao.ObtenerMonitoreosAsync(servidor, usuario);
        }
    }
}
