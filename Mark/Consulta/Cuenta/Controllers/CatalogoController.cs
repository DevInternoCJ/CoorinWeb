using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Loki.Mark.Consulta.Cuenta.Interfaces;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Threading.Tasks;
using Swashbuckle.AspNetCore.Annotations;

namespace Loki.Mark.Consulta.Cuenta.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Tags("Consulta - Catalogo")]
    [Authorize]
    public class CatalogoController : ControllerBase
    {
        private readonly ICatalogosServiceRe _catalogosService;

        public CatalogoController(ICatalogosServiceRe catalogosService) => _catalogosService = catalogosService;

        private List<Dictionary<string, object>> DataTableToList(DataTable dt)
        {
            return dt.AsEnumerable()
                     .Select(dr => dr.Table.Columns.Cast<DataColumn>()
                                 .ToDictionary(col => col.ColumnName, col => dr[col]))
                     .ToList();
        }


        [HttpGet("cargaCatalogos")]
        [Authorize]
        [SwaggerOperation(
     Summary = "Carga Catálogos - Irene",
     Description = "obtiene Carteras, Productos, Rechazos, Catalogos de consulta y Versiones."
 )]
        public async Task<IActionResult> CargarCatalogos([FromQuery] string servidor)
        {
            if (string.IsNullOrWhiteSpace(servidor))
                return BadRequest(new { error = "Debe enviar un servidor válido" });

            await _catalogosService.CargarCatalogosAsync(servidor);

            // Devuelve directamente las listas de DTO, incluyendo CatalogosConsultas
            return Ok(new
            {
                Carteras = _catalogosService.Carteras,
                Productos = _catalogosService.Productos,
                Rechazos = _catalogosService.Rechazos,
                CatalogosConsultas = _catalogosService.CatalogosConsultas, // <--- agregado
                Versiones = _catalogosService.Versiones
            });
        }

        [HttpGet("ColumnasProducto")]
        [SwaggerOperation(
            Summary = "Columnas Producto - Irene",
            Description = "Obtiene columnas de Producto_<idProducto> o, para consulta general, de Cartera_<idCartera>. En modo general envíe idProducto=0 e idCartera."
        )]
        public async Task<IActionResult> ColumnasProducto(
            [FromQuery] string servidor,
            [FromQuery] int idProducto,
            [FromQuery] int? idCartera = null)
        {
            if (string.IsNullOrWhiteSpace(servidor) || idProducto < 0 ||
                (idProducto == 0 && (!idCartera.HasValue || idCartera.Value <= 0)))
                return BadRequest(new { error = "Envíe servidor y un idProducto positivo, o idProducto=0 junto con un idCartera válido." });

            var columnas = await _catalogosService.ColumnasProductoAsync(servidor, idProducto, idCartera);
            return Ok(columnas);
        }

        [HttpGet("UsuariosRH")]
        [SwaggerOperation(
            Summary = "Usuarios RH - Irene",
            Description = "Obtiene los datos del usuario RH por nombre de usuario."
        )]
        public async Task<IActionResult> UsuariosRH([FromQuery] string servidor, [FromQuery] string usuario)
        {
            if (string.IsNullOrWhiteSpace(servidor) || string.IsNullOrWhiteSpace(usuario))
                return BadRequest(new { error = "Debe enviar servidor y usuario válidos" });

            var usuarios = await _catalogosService.CargarUsuariosRHAsync(servidor, "Collection", usuario);
            return Ok(usuarios);
        }

        [HttpGet("Versionamiento")]
        [SwaggerOperation(
            Summary = "Versionamiento - Irene",
            Description = "Obtiene las versiones de la aplicación Coorin."
        )]
        public async Task<IActionResult> Versionamiento([FromQuery] string servidor)
        {
            if (string.IsNullOrWhiteSpace(servidor))
                return BadRequest(new { error = "Debe enviar un servidor válido" });

            await _catalogosService.CargarVersionamientoAsync(servidor, "Collection");
            return Ok(_catalogosService.Versiones);
        }
    }
}
