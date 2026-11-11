using Loki.DTOs.Reportes.ProductividadDTOs;

namespace Loki.Mark.Reportes.Productividad.DAOs
{
	public interface IProductividadInfoDAO
	{
		/// <summary>
		/// Ejecuta el procedimiento almacenado del reporte de productividad.
		/// </summary>
		Task<IEnumerable<ProductividadDto>> ObtenerProductividadAsync(string servidor, object parametros);
		Task<bool> ProductoPerteneceACarteraAsync(string servidor, int idCartera, int idProducto);
		Task<bool> EjecutivoTieneAlcanceAsync(string servidor, int idEjecutivo, int idCartera, int? idProducto);
	}
}
