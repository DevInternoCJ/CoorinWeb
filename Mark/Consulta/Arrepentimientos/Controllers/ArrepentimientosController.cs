using CoorinWeb.Loki.Global;
using Loki.Mark.Administracion.Consulta.Arrepentimientos.Interfaces;
using Loki.Global;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;


namespace Loki.Mark.Administracion.Consulta.Controllers
{


    [ApiController]
    [Route("api/arrepentimientos")]
    [Tags("Consulta - Arrepentimientos")]
    public class ArrepentimientosController : ControllerBase
    {
        private readonly IArrepentimientosService _arrepentimientoService;

        private readonly IDbContextFactory _dbContFactory;


        public ArrepentimientosController(IArrepentimientosService arrepentimientoService, IDbContextFactory contextfactory)
        {
            _arrepentimientoService = arrepentimientoService;


            _dbContFactory = contextfactory;
        }
        [HttpGet("get-arrepentimientos")]
        [Authorize]
        [SwaggerOperation(
           Summary = "Arrepentimientos",
           Description = ""
        )]
        public async Task<IActionResult> arrepentimientos(
        [FromQuery] int idCartera,
        [FromQuery] string cuenta)
        {
            if (idCartera <= 0)
                return BadRequest(new { error = "idCartera debe ser positivo." });

            if (string.IsNullOrWhiteSpace(cuenta) || cuenta.Trim().Length < 4)
                return BadRequest(new { error = "La cuenta debe contener al menos 4 caracteres." });

            string? servidorClaim = User.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidorClaim))
            {
                return Unauthorized(new { error = "No se encontró el claim 'Servidor' en el token." });
            }

            if (!int.TryParse(User.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) || idEjecutivo <= 0)
                return Unauthorized(new { error = "No se encontró un claim 'idEjecutivo' válido en el token." });

            using (var connection = _dbContFactory.GetSqlConnection(servidorClaim, "Collection"))
            {
                await connection.OpenAsync();
                var jerarquia = await ClasesCoorinMethods.ObtenerJerarquiaEjecutivo(connection, idEjecutivo);
                if (jerarquia < 2)
                    return StatusCode(StatusCodes.Status403Forbidden,
                        new { error = "Carece de permisos para consultar los arrepentimientos." });
            }

            var arrepentimiento = await _arrepentimientoService.arrepentimientos(idCartera, cuenta, servidorClaim);

            if (arrepentimiento == null || arrepentimiento.Count == 0)
            {
                return NotFound(new { error = "No se encontraron arrepentimientos." });
            }
            return Ok(arrepentimiento);
        }



    }
}

       
