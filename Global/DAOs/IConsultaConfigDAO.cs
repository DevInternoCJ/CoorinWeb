using Loki.DTOs.Global;

namespace Loki.Global.DAOs
{
	public interface IConsultaConfigDAO
	{
		Task<IReadOnlyList<ConsultaResumenDto>> GetConsultasAsync(string servidor, int idCartera);
		Task<ConsultaConfigDto?> GetConsultaConfigAsync(string servidor, int idConsulta, int idCartera);
	}
}
