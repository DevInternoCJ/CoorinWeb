using Loki.DTOs.LogErrorDTOs;
using Loki.Mark.Administracion.LogError.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Administracion.LogError.Controllers
{
    [Route("api/[controller]")]
    [Tags("Administración - Registro de errores")]
    [ApiController]
    [Authorize]
    public class LogErrorController : ControllerBase
    {
        private const int MaxPorLote = 50;
        private const int MaxDias = 31;

        private readonly ILogErrorDao _logErrorDao;

        public LogErrorController(ILogErrorDao logErrorDao)
        {
            _logErrorDao = logErrorDao;
        }

        [HttpPost]
        [SwaggerOperation(
            Summary = "Guardar errores de la web",
            Description = "Registra en LogErrorApp los errores ocurridos en la web (máximo 50 por petición)."
        )]
        public async Task<IActionResult> Guardar([FromBody] List<LogErrorRequest> errores)
        {
            if (!TryObtenerIdentidad(out var servidor, out var idEjecutivo)) return SinIdentidad();
            if (errores.Count == 0 || errores.Count > MaxPorLote)
                return BadRequest(new { error = $"Envía entre 1 y {MaxPorLote} errores." });

            var direccion = HttpContext.Connection.RemoteIpAddress;
            var ip = (direccion?.IsIPv4MappedToIPv6 == true ? direccion.MapToIPv4() : direccion)?.ToString() ?? string.Empty;
            var usuario = User.FindFirst("Usuario")?.Value ?? string.Empty;

            var registrados = await _logErrorDao.GuardarAsync(servidor, idEjecutivo, usuario, ip, errores);
            return Ok(new { registrados });
        }

        [HttpGet]
        [SwaggerOperation(
            Summary = "Consultar errores de la web",
            Description = "Devuelve hasta 200 errores propios y de ejecutivos subordinados. Sin fechas usa los últimos 7 días; el rango máximo es de 31 días."
        )]
        public async Task<IActionResult> Consultar([FromQuery] LogErrorConsulta consulta)
        {
            if (!TryObtenerIdentidad(out var servidor, out var idEjecutivo)) return SinIdentidad();

            var hasta = (consulta.Hasta ?? DateTime.Today).Date;
            var desde = (consulta.Desde ?? hasta.AddDays(-6)).Date;
            if (desde > hasta) return BadRequest(new { error = "La fecha inicial no puede ser mayor a la final." });
            if ((hasta - desde).TotalDays >= MaxDias) return BadRequest(new { error = $"El rango máximo es de {MaxDias} días." });

            return Ok(await _logErrorDao.ConsultarAsync(servidor, idEjecutivo, desde, hasta, consulta.Texto));
        }

        private bool TryObtenerIdentidad(out string servidor, out int idEjecutivo)
        {
            servidor = User.FindFirst("Servidor")?.Value ?? string.Empty;
            return int.TryParse(User.FindFirst("idEjecutivo")?.Value, out idEjecutivo)
                && idEjecutivo > 0
                && !string.IsNullOrWhiteSpace(servidor);
        }

        private IActionResult SinIdentidad() =>
            Unauthorized(new { error = "El token no contiene los claims Servidor e idEjecutivo requeridos." });
    }
}
