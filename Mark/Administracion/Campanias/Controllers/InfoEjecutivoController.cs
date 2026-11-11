using CoorinWeb.Loki.DTOs.AuthDTOs;
using Loki.DTOs.CampaniasDTOs;
using Loki.Mark.Administracion.Campanias.Interfaces;
using Loki.Mark.Administracion.Carteras.Interfaces;
using Loki.Global;
using CoorinWeb.Loki.Global;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;


namespace Loki.Mark.Administracion.Campanias.Controllers
{


	[ApiController]
	[Route("api/info-ejecutivo")]
    [Tags("Administración - InfoEjecutivo")]
    public class InfoEjecutivoController : ControllerBase
	{
		private readonly IInfoEjecutivoDao _infoEjecutivoDao;
		private readonly IDbContextFactory _dbContextFactory;

		public InfoEjecutivoController(IInfoEjecutivoDao infoDao, IDbContextFactory dbContextFactory)
		{
			_infoEjecutivoDao = infoDao;
			_dbContextFactory = dbContextFactory;
		}


		[HttpGet("consultas/{idEjecutivo}")]
		[SwaggerOperation(
			Summary = "Consultas del Ejecutivo - Yoshi",
			Description = "Obtiene las consultas generadas anteriormente por el ejecutivo seleccionado en el servidor escogido. El ejecutivo solicitado debe ser el usuario autenticado o pertenecer a su jerarquía."
		)]
		[ProducesResponseType(StatusCodes.Status200OK)]
		[ProducesResponseType(StatusCodes.Status400BadRequest)]
		[ProducesResponseType(StatusCodes.Status401Unauthorized)]
		[ProducesResponseType(StatusCodes.Status403Forbidden)]
		[ProducesResponseType(StatusCodes.Status404NotFound)]
		[Authorize]
        public async Task<IActionResult> Consultas(int idEjecutivo)
        {
            string? servidorClaim = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidorClaim) ||
                !int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivoAutenticado) ||
                idEjecutivoAutenticado <= 0)
            {
                return Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
            }

            if (idEjecutivo <= 0)
            {
                return BadRequest(new { error = "El idEjecutivo solicitado debe ser positivo." });
            }

            using var connection = _dbContextFactory.GetSqlConnection(servidorClaim, "Collection");
            var ejecutivosPermitidos = await ClasesCoorinMethods.GetIdEjecutivosPropiosAsync(
                connection, idEjecutivoAutenticado, soloDescendientes: false);
            if (!ejecutivosPermitidos.Contains(idEjecutivo))
            {
                return StatusCode(StatusCodes.Status403Forbidden,
                    new { error = "El ejecutivo solicitado no pertenece a la jerarquía del usuario autenticado." });
            }

            var resultadoCompleto = await _infoEjecutivoDao.GetConsultasEjecutivo(servidorClaim, idEjecutivo);

            if (resultadoCompleto == null)
            {
                return NotFound();
            }

            return Ok(resultadoCompleto); 
        }
    }
}
