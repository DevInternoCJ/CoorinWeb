using CoorinWeb.Loki.Global;
using Loki.Global;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Loki.Mark.Consulta.Informacion.Authorization
{
    /// <summary>
    /// Aplica el umbral de jerarquía Legacy configurado para la acción.
    /// La identidad se obtiene del JWT; el nivel vigente se consulta en Collection.
    /// </summary>
    public sealed class MinimumExecutiveHierarchyFilter : IAsyncActionFilter
    {
        private readonly IDbContextFactory _dbContextFactory;
        private readonly int _minimumHierarchy;

        public MinimumExecutiveHierarchyFilter(IDbContextFactory dbContextFactory, int minimumHierarchy = 2)
        {
            _dbContextFactory = dbContextFactory;
            if (minimumHierarchy < 0)
                throw new ArgumentOutOfRangeException(nameof(minimumHierarchy));
            _minimumHierarchy = minimumHierarchy;
        }

        public async Task OnActionExecutionAsync(
            ActionExecutingContext context,
            ActionExecutionDelegate next)
        {
            var user = context.HttpContext.User;
            var servidor = user.FindFirst("Servidor")?.Value;
            if (string.IsNullOrWhiteSpace(servidor) ||
                !int.TryParse(user.FindFirst("idEjecutivo")?.Value, out var idEjecutivo) ||
                idEjecutivo <= 0)
            {
                context.Result = new UnauthorizedObjectResult(new
                {
                    error = "El token no contiene los claims Servidor e idEjecutivo requeridos. Inicie sesión nuevamente."
                });
                return;
            }

            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            var jerarquia = await ClasesCoorinMethods.ObtenerJerarquiaEjecutivo(connection, idEjecutivo);
            if (jerarquia < _minimumHierarchy)
            {
                context.Result = new ObjectResult(new
                {
                    error = "Carece de permisos para realizar esta consulta."
                })
                {
                    StatusCode = StatusCodes.Status403Forbidden
                };
                return;
            }

            await next();
        }
    }
}
