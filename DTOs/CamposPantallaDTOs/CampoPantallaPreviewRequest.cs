using System.Text.Json;

namespace Loki.DTOs.CamposPantallaDTOs
{
	/// <summary>
	/// Fila seleccionada por el usuario desde el grid de muestra de Producto.
	/// Los valores solo se usan para calcular la vista previa de CamposPantalla.
	/// </summary>
	public sealed class CampoPantallaPreviewRequest
	{
		public Dictionary<string, JsonElement> DatosProducto { get; set; } = new();
	}
}
