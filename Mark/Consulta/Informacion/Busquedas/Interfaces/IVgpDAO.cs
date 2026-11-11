namespace Loki.Mark.Consulta.Informacion.Busquedas.Interfaces
{
    public interface IVgpDAO
    {
        Task<IEnumerable<dynamic>> ObtenerAsync(string servidor, string sql, object parametros);
    }
}
