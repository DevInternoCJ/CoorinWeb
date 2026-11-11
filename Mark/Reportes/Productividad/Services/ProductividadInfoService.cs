using Dapper;
using Loki.DTOs.Reportes.ProductividadDTOs;
using Loki.Mark.Reportes.Productividad.DAOs;

namespace Loki.Mark.Reportes.Productividad.Services
{
	public class ProductividadInfoService : IProductividadInfoService
	{
		private readonly IProductividadInfoDAO _dao;

		public ProductividadInfoService(IProductividadInfoDAO dao)
		{
			_dao = dao;
		}

		/// <summary>
		/// Orquesta la consulta del reporte de productividad.
		/// </summary>
		public async Task<IEnumerable<ProductividadDto>> ConsultarProductividadAsync(string servidor, int idEjecutivoAutenticado, ProductividadRequestDto request)
		{
			if (idEjecutivoAutenticado <= 0)
				throw new UnauthorizedAccessException("El ejecutivo autenticado no es válido.");

			if (request.IdProducto is <= 0)
				throw new ArgumentException("IdProducto debe ser positivo cuando se proporciona.", nameof(request));

			if (!await _dao.EjecutivoTieneAlcanceAsync(servidor, idEjecutivoAutenticado, request.IdCartera, request.IdProducto))
				throw new UnauthorizedAccessException("La cartera o producto solicitado no está dentro del alcance del ejecutivo autenticado.");

			if (request.IdProducto.HasValue &&
				!await _dao.ProductoPerteneceACarteraAsync(servidor, request.IdCartera, request.IdProducto.Value))
				throw new ArgumentException("El producto seleccionado no pertenece a la cartera indicada.", nameof(request));

			var parametros = new DynamicParameters();
			parametros.Add("idCartera", request.IdCartera);
			parametros.Add("idProducto", request.IdProducto);
			parametros.Add("FechaProductividadInicial", request.FechaInicial);
			parametros.Add("FechaProductividadFinal", request.FechaFinal);

			return await _dao.ObtenerProductividadAsync(servidor, parametros);
		}
	}
}
