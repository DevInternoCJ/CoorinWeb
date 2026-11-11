using ClosedXML.Excel;
using Loki.Mark.Reportes.Calidad.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;
using System.Globalization;

namespace Loki.Mark.Reportes.Calidad.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/reportes/calidad")]
    [Tags("Reportes - Calidad")]
    public sealed class ReporteCalidadController : ControllerBase
    {
        private readonly IReporteCalidadService _service;

        public ReporteCalidadController(IReporteCalidadService service)
        {
            _service = service;
        }

        [HttpGet("consultar")]
        [SwaggerOperation(
            Summary = "Consultar monitoreos de calidad",
            Description = "Devuelve los monitoreos del usuario autenticado. El servidor y el usuario se obtienen del JWT; no se aceptan como parámetros del cliente.")]
        [ProducesResponseType(typeof(IEnumerable<dynamic>), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public async Task<IActionResult> Consultar()
        {
            var servidor = User.FindFirst("Servidor")?.Value;
            var usuario = User.FindFirst("Usuario")?.Value;
            if (string.IsNullOrWhiteSpace(servidor) || string.IsNullOrWhiteSpace(usuario))
                return Unauthorized(new { error = "El token no contiene los claims 'Servidor' y 'Usuario' requeridos." });

            var monitoreos = await _service.ObtenerMonitoreosAsync(servidor, usuario);
            return Ok(monitoreos);
        }

        [HttpGet("exportar")]
        [SwaggerOperation(
            Summary = "Exportar monitoreos de calidad",
            Description = "Genera el Excel de los monitoreos del usuario autenticado. Omite las columnas internas idEjecutivo_Insert, Ejecutivo_Retroalimentación y Usuario, como el Legacy.")]
        [Produces("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> Exportar()
        {
            var servidor = User.FindFirst("Servidor")?.Value;
            var usuario = User.FindFirst("Usuario")?.Value;
            if (string.IsNullOrWhiteSpace(servidor) || string.IsNullOrWhiteSpace(usuario))
                return Unauthorized(new { error = "El token no contiene los claims 'Servidor' y 'Usuario' requeridos." });

            var resultado = await _service.ObtenerMonitoreosAsync(servidor, usuario);
            var filas = resultado.Cast<object>().ToList();
            if (filas.Count == 0)
                return NotFound(new { error = "No hay monitoreos de calidad para exportar." });

            var diccionarios = filas.Select(fila => fila as IDictionary<string, object>).ToList();
            if (diccionarios.Any(fila => fila is null))
                return Problem("El procedimiento devolvió filas con un formato no compatible con la exportación.");

            var columnasInternas = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "idEjecutivo_Insert",
                "Ejecutivo_Retroalimentación",
                "Usuario"
            };
            var columnas = diccionarios[0]!.Keys
                .Where(columna => !columnasInternas.Contains(columna))
                .ToList();
            if (columnas.Count == 0)
                return Problem("El procedimiento no devolvió columnas exportables.");

            using var workbook = new XLWorkbook();
            var hoja = workbook.Worksheets.Add("Calidad");

            for (var columna = 0; columna < columnas.Count; columna++)
                hoja.Cell(1, columna + 1).Value = columnas[columna];

            for (var fila = 0; fila < diccionarios.Count; fila++)
            {
                foreach (var columna in columnas.Select((nombre, indice) => (nombre, indice)))
                {
                    var diccionario = diccionarios[fila]!;
                    if (!diccionario.TryGetValue(columna.nombre, out var valor) || valor is null || valor is DBNull)
                        continue;

                    hoja.Cell(fila + 2, columna.indice + 1).Value =
                        XLCellValue.FromObject(valor, CultureInfo.CurrentCulture);
                }
            }

            hoja.Row(1).Style.Font.Bold = true;
            using var stream = new MemoryStream();
            workbook.SaveAs(stream);

            var nombreArchivo = $"MonitoreosCalidad_{DateTime.Now:yyyyMMddHHmmss}.xlsx";
            return File(
                stream.ToArray(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                nombreArchivo);
        }
    }
}
