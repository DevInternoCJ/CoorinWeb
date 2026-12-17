namespace Loki.Mark.Administracion.Campanias.Interfaces
{
	public interface ICampaniasDao
	{
		Task<List<dynamic>?> GetCampañasEncargado(string servidor, int? idEncargado, short? idCartera = null, short? idProducto = null);

		/// <summary>Devuelve la campaña si pertenece al encargado; null si no existe o no le corresponde.</summary>
		Task<IDictionary<string, object>?> GetCampañaDelEncargado(string servidor, int idEncargado, int idCampaña);

		Task<List<dynamic>?> PatchEnciendeApagaCampañas(string servidor, short idCampaña, bool Encender);
	}
}
