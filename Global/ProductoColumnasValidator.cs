using Dapper;

namespace CoorinWeb.Loki.Global
{
    /// <summary>
    /// Valida que los campos dinámicos de Producto correspondan al esquema
    /// que Legacy carga para el producto o la cartera seleccionados.
    /// </summary>
    public static class ProductoColumnasValidator
    {
        public static async Task ValidarAsync(
            IDbContextFactory dbContextFactory,
            string servidor,
            int idProducto,
            int idCartera,
            IEnumerable<string?> campos)
        {
            var solicitados = campos
                .Where(campo => !string.IsNullOrWhiteSpace(campo))
                .Select(campo => campo!.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToArray();

            if (solicitados.Length == 0)
                return;

            if (idProducto < 0 || idCartera <= 0)
                throw new ArgumentException("Se requiere una cartera válida y un producto igual o mayor que cero.");

            // Legacy usa Producto_<idProducto> con producto y Cartera_<idCartera>
            // en modo general (idProducto = 0).
            string tabla = idProducto == 0 ? $"Cartera_{idCartera}" : $"Producto_{idProducto}";
            const string sql = @"
                SELECT LOWER(name)
                FROM dbCollection.sys.columns
                WHERE object_id = OBJECT_ID(QUOTENAME(N'Y') + N'.' + QUOTENAME(@Tabla))
                  AND LOWER(name) <> N'idcuenta';";

            using var connection = dbContextFactory.GetSqlConnection(servidor, "Collection");
            var columnas = (await connection.QueryAsync<string>(sql, new { Tabla = tabla }))
                .ToHashSet(StringComparer.OrdinalIgnoreCase);

            if (columnas.Count == 0)
                throw new ArgumentException($"No se encontraron columnas para la tabla de consulta '{tabla}'.");

            var campoNoEncontrado = solicitados.FirstOrDefault(campo => !columnas.Contains(campo));
            if (campoNoEncontrado != null)
                throw new ArgumentException($"Falta el campo '{campoNoEncontrado}' en el producto o cartera seleccionados.");
        }
    }
}
