using Dapper;
using Loki.DTOs.Global;
using Loki.DTOs.Procesos.Accionamientos.InformeDTOs;
using Loki.Global;
using Loki.Mark.Procesos.Accionamientos.Informe.Interfaces;
using System.Text;

namespace Loki.Mark.Procesos.Accionamientos.Informe.Services
{
    public class InformeService : IInformeService
    {
        private readonly IInformeDAO _dao;
        private readonly IQueryGeneratorService _queryGenerator;

        public InformeService(IInformeDAO dao, IQueryGeneratorService queryGenerator)
        {
            _dao = dao;
            _queryGenerator = queryGenerator;
        }

        public async Task<IEnumerable<dynamic>> ConsultarInformeAsync(string servidor, InformeRequestDto request)
        {
            if (request.IdCartera <= 0)
                throw new ArgumentException("IdCartera debe ser un entero positivo.", nameof(request));

            if (request.IdConsulta < 0)
                throw new ArgumentException("IdConsulta no puede ser negativo; use 0 para todas las consultas.", nameof(request));

            int[] acercamientosPermitidos = { 0, 1604, 1605, 1606, 1607, 1608, 1609 };
            if (!acercamientosPermitidos.Contains(request.IdAcercamiento))
                throw new ArgumentException("IdAcercamiento no está disponible en el selector del informe.", nameof(request));

            if (!Enum.IsDefined(typeof(TipoConteoAccionamiento), request.Conteo))
                throw new ArgumentException("Conteo no corresponde a una opción válida del informe.", nameof(request));

            // [Required] no descarta DateTime.MinValue porque DateTime es tipo
            // de valor; Legacy siempre envía fechas seleccionadas en controles.
            if (request.FechaDesde == default || request.FechaHasta == default)
                throw new ArgumentException("FechaDesde y FechaHasta deben contener fechas válidas.", nameof(request));

            var fechaMinima = AccionamientosReportRules.ObtenerFechaMinima(request.IdCartera, DateTime.Today);
            if (request.FechaDesde.Date < fechaMinima || request.FechaHasta.Date < fechaMinima)
                throw new ArgumentException(
                    $"Las fechas del informe no pueden ser anteriores a {fechaMinima:yyyy-MM-dd} para la cartera seleccionada.",
                    nameof(request));

            // 1. Obtener la subconsulta de cuentas (CC) usando el servicio reutilizable
            var queryOptions = new QueryGenerationOptions { IdConsulta = request.IdConsulta, IdCartera = request.IdCartera };
            var subQueryResult = await _queryGenerator.GenerarQueryCuentas(servidor, queryOptions);

            // 2. Construir la consulta principal (Detalle o Agrupado)
            var (sqlFinal, parametros) = ConstruirQuerySeguro(request, subQueryResult);

            // 3. Ejecutar
            var resultado = await _dao.ObtenerInformeAsync(servidor, sqlFinal, parametros);
            return OrdenarYAgregarFilaTotales(resultado);
        }

        private static IEnumerable<dynamic> OrdenarYAgregarFilaTotales(IEnumerable<dynamic> resultado)
        {
            var filas = new List<Dictionary<string, object?>>();
            foreach (var item in resultado)
            {
                if (item is not IDictionary<string, object> fila)
                    return resultado;

                filas.Add(fila.ToDictionary(
                    columna => columna.Key,
                    columna => (object?)columna.Value,
                    StringComparer.OrdinalIgnoreCase));
            }

            if (filas.Count == 0)
                return filas;

            // frmInformeAccionamientos ordena el DataView por la primera columna
            // proyectada antes de llamar a Funciones.FilaTotales.
            string columnaOrden = filas[0].Keys.First();
            filas = filas
                .OrderBy(fila => fila[columnaOrden], Comparer<object?>.Create(CompararValoresLegacy))
                .ToList();

            // Funciones.FilaTotales solo suma columnas DataTable de tipo
            // Int32, Double o Decimal; el resto de las celdas de la fila total
            // queda DBNull (null en la respuesta JSON).
            var total = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
            foreach (string columna in filas[0].Keys)
            {
                var valores = filas
                    .Select(fila => fila[columna])
                    .Where(valor => valor != null && valor != DBNull.Value)
                    .ToList();

                if (valores.Count == 0)
                {
                    total[columna] = null;
                    continue;
                }

                Type tipo = valores[0]!.GetType();
                if (tipo == typeof(int))
                    total[columna] = valores.Sum(valor => Convert.ToInt32(valor, System.Globalization.CultureInfo.InvariantCulture));
                else if (tipo == typeof(double))
                    total[columna] = valores.Sum(valor => Convert.ToDouble(valor, System.Globalization.CultureInfo.InvariantCulture));
                else if (tipo == typeof(decimal))
                    total[columna] = valores.Sum(valor => Convert.ToDecimal(valor, System.Globalization.CultureInfo.InvariantCulture));
                else
                    total[columna] = null;
            }

            filas.Add(total);
            return filas;
        }

        private static int CompararValoresLegacy(object? izquierda, object? derecha)
        {
            bool izquierdaNula = izquierda == null || izquierda == DBNull.Value;
            bool derechaNula = derecha == null || derecha == DBNull.Value;
            if (izquierdaNula || derechaNula)
                return izquierdaNula == derechaNula ? 0 : izquierdaNula ? -1 : 1;

            if (izquierda is IComparable comparable && izquierda.GetType() == derecha!.GetType())
                return comparable.CompareTo(derecha);

            return StringComparer.CurrentCultureIgnoreCase.Compare(
                Convert.ToString(izquierda, System.Globalization.CultureInfo.CurrentCulture),
                Convert.ToString(derecha, System.Globalization.CultureInfo.CurrentCulture));
        }

        private (string Sql, DynamicParameters Params) ConstruirQuerySeguro(InformeRequestDto request, SubQueryResult subQueryResult)
        {
            var parametros = new DynamicParameters();
            // Añadimos parámetros de la subconsulta de cuentas
            parametros.AddDynamicParams(subQueryResult.Parameters);

            // Parámetros principales
            parametros.Add("IdCartera", request.IdCartera);
            parametros.Add("FechaDesde", request.FechaDesde.ToString("yyyy-MM-dd"));
            parametros.Add("FechaHasta", request.FechaHasta.ToString("yyyy-MM-dd"));
            if (request.IdAcercamiento != 0) parametros.Add("IdAcercamiento", request.IdAcercamiento);

            // Determinar base de datos y tablas
            string dbPrefix = request.UsarComplemento ? "dbComplemento.." : "dbCollection..";

            // Columnas dinámicas de la subconsulta CC
            string columnasCC = subQueryResult.Columns.Count > 0
                ? string.Join(", ", subQueryResult.Columns.Cast<string>().Select(c => $"CC.[{c}]"))
                : "";

            var sb = new StringBuilder();

            if (request.Conteo == TipoConteoAccionamiento.Detalle)
            {
                ConstruirQueryDetalle(sb, request, subQueryResult, columnasCC);
            }
            else
            {
                ConstruirQueryAgrupado(sb, request, dbPrefix, subQueryResult, columnasCC);
            }

            return (sb.ToString(), parametros);
        }

        private void ConstruirQueryDetalle(StringBuilder sb, InformeRequestDto request, SubQueryResult subQueryResult, string columnasCC)
        {
            string columnasCCSelect = string.IsNullOrEmpty(columnasCC) ? "" : "," + columnasCC;
            // QueryAccionamientos (Legacy): Hora solo se proyecta para SMS/Mail
            // en cartera 1; TipoMensaje se omite exclusivamente para SMS cartera 1.
            bool incluirHora = request.IdCartera == 1 && request.IdAcercamiento is 1606 or 1607;
            bool incluirTipoMensaje = !(request.IdCartera == 1 && request.IdAcercamiento == 1606);
            string columnaHoraAccionamiento = incluirHora ? "A.Segundo_Insert AS Hora, " : string.Empty;
            string columnaHoraCorreo = incluirHora ? "A.Segundo_Insert AS Hora, " : string.Empty;
            string columnaTipoMensajeAccionamiento = incluirTipoMensaje ? ", A.IdTipoMensaje" : string.Empty;
            string columnaTipoMensajeCorreo = incluirTipoMensaje ? ", A.IdTipoMensaje" : string.Empty;
            string columnaTipoMensajeSalida = incluirTipoMensaje ? "TipoMensaje.Valor AS TipoMensaje, " : string.Empty;

            sb.AppendLine($"SELECT X.Fecha, {(incluirHora ? "X.Hora, " : string.Empty)}E.NombreEjecutivo AS [Cargó], ");
            sb.AppendLine($"Carteras.Abreviación + CONVERT(VARCHAR(20), CA.Expediente) + @ServerLetter AS Expediente, ");
            sb.AppendLine($"Acercamiento.Valor AS Acercamiento, X.Nombre, X.Mensaje, X.Destino, {columnaTipoMensajeSalida}Resultados.Valor AS Resultados ");
            sb.AppendLine(columnasCCSelect);

            sb.AppendLine("FROM ( ");
            AppendDetalleAccionamientos(sb, "dbCollection..", columnaHoraAccionamiento, columnaTipoMensajeAccionamiento);
            sb.AppendLine("   UNION ALL ");
            AppendDetalleCorreos(sb, "dbCollection..", columnaHoraCorreo, columnaTipoMensajeCorreo);

            // En Legacy la rama principal siempre consulta Collection. Si Base
            // es dbComplemento, el detalle agrega además el bloque de Complemento.
            if (request.UsarComplemento)
            {
                sb.AppendLine("   UNION ALL ");
                // dbComplemento..Accionamientos no tiene IdTipoMensaje ni Resultados.
                // CorreosEnviados es una tabla compartida que ya incluye la rama principal:
                // unirla otra vez duplicaría cada correo.
                AppendDetalleAccionamientos(sb, "dbComplemento..", columnaHoraAccionamiento,
                    incluirTipoMensaje ? ", CAST(NULL AS INT) AS IdTipoMensaje" : string.Empty,
                    "CAST(NULL AS INT) AS Resultados");
            }
            sb.AppendLine(") X ");

            // JOINS Principales
            sb.AppendLine("INNER JOIN dbCollection..Cuentas CA WITH (NOLOCK) ON X.idCartera = CA.idCartera AND X.idCuenta = CA.idCuenta ");
            sb.AppendLine("INNER JOIN dbCollection..Carteras WITH (NOLOCK) ON X.idCartera = Carteras.idCartera ");
            sb.AppendLine("LEFT JOIN dbCollection..Ejecutivos E ON X.Ejecutivo = E.idEjecutivo ");
            sb.AppendLine("LEFT JOIN dbCollection..ValoresCatálogo Acercamiento ON X.idAcercamiento = Acercamiento.idValor ");
            sb.AppendLine("LEFT JOIN dbCollection..ValoresCatálogo Resultados ON X.Resultados = Resultados.idValor ");
            if (incluirTipoMensaje)
                sb.AppendLine("LEFT JOIN dbCollection..ValoresCatálogo TipoMensaje ON X.IdTipoMensaje = TipoMensaje.idValor ");

            // INNER JOIN con Subconsulta CC (si existe)
            if (!string.IsNullOrEmpty(subQueryResult.Sql))
            {
                sb.AppendLine($"INNER JOIN ({subQueryResult.Sql}) CC ON X.idCuenta COLLATE DATABASE_DEFAULT = CC.idCuenta COLLATE DATABASE_DEFAULT ");
            }

            // WHERE Global
            sb.AppendLine("WHERE X.Fecha BETWEEN @FechaDesde AND @FechaHasta AND X.idCartera = @IdCartera ");
            if (request.IdAcercamiento != 0) sb.AppendLine("AND X.idAcercamiento = @IdAcercamiento ");
        }

        private static void AppendDetalleAccionamientos(
            StringBuilder sb, string dbPrefix, string columnaHora, string columnaTipoMensaje, string columnaResultados = "A.Resultados")
        {
            sb.AppendLine($"   SELECT A.idCartera, A.Fecha_Insert AS Fecha, {columnaHora}");
            sb.AppendLine("          P.idEjecutivo_Insert AS Ejecutivo, A.idAcercamiento, A.idCuenta COLLATE DATABASE_DEFAULT AS idCuenta, P.Nombre COLLATE DATABASE_DEFAULT AS Nombre,");
            sb.AppendLine($"          P.Descripción COLLATE DATABASE_DEFAULT AS Descripción{columnaTipoMensaje}, A.Mensaje COLLATE DATABASE_DEFAULT AS Mensaje, CONVERT(VARCHAR(20), A.NúmeroTelefónico) COLLATE DATABASE_DEFAULT AS Destino, {columnaResultados}");
            sb.AppendLine($"   FROM {dbPrefix}Accionamientos A");
            sb.AppendLine($"   LEFT JOIN {dbPrefix}Paquetes P ON A.idCartera = P.idCartera AND A.Fecha_Insert = P.Fecha_insert AND A.Segundo_Paquete = P.Segundo_insert");
        }

        private static void AppendDetalleCorreos(
            StringBuilder sb, string dbPrefix, string columnaHora, string columnaTipoMensaje)
        {
            sb.AppendLine($"   SELECT A.idCartera, A.Fecha_Insert AS Fecha, {columnaHora}");
            sb.AppendLine("          A.idEjecutivo_Insert AS Ejecutivo, 1607 AS idAcercamiento, A.idCuenta COLLATE DATABASE_DEFAULT AS idCuenta, P.Nombre,");
            sb.AppendLine($"          P.Descripción{columnaTipoMensaje}, A.Mensaje, A.CorreoElectrónico AS Destino, A.Resultados");
            sb.AppendLine("   FROM CorreosEnviados A");
            sb.AppendLine($"   LEFT JOIN {dbPrefix}Paquetes P ON A.idCartera = P.idCartera AND A.Fecha_Insert = P.Fecha_insert AND A.Segundo_Paquete = P.Segundo_insert");
        }

        private void ConstruirQueryAgrupado(StringBuilder sb, InformeRequestDto request, string dbPrefix, SubQueryResult subQueryResult, string columnasCC)
        {
            sb.Append("SELECT ");
            // Las columnas de conceptos se proyectan como parte de la subconsulta
            // AC; el alias CC solo existe dentro de cada rama del UNION y no es
            // visible desde este SELECT/GROUP BY exterior.
            string columnasAgrupadas = subQueryResult.Columns.Count > 0
                ? string.Join(", ", subQueryResult.Columns.Cast<string>()
                    .Select(c => "AC.[" + c.Replace("]", "]]", StringComparison.Ordinal) + "]"))
                : string.Empty;
            if (!string.IsNullOrEmpty(columnasAgrupadas)) sb.Append(columnasAgrupadas + ", ");

            string conteoCol = request.Conteo == TipoConteoAccionamiento.ContarCuentas
                ? "COUNT(DISTINCT AC.idCuenta) AS Cuentas"
                : "COUNT(AC.idCuenta) AS Accionamientos";
            sb.AppendLine(conteoCol + ", ");

            // Columnas fijas de conteo por tipo
            sb.AppendLine("SUM(CASE WHEN AC.idAcercamiento = 1604 THEN 1 ELSE 0 END) AS Carta,");
            sb.AppendLine("SUM(CASE WHEN AC.idAcercamiento = 1605 THEN 1 ELSE 0 END) AS Blaster,");
            sb.AppendLine("SUM(CASE WHEN AC.idAcercamiento = 1606 THEN 1 ELSE 0 END) AS SMS,");
            sb.AppendLine("SUM(CASE WHEN AC.idAcercamiento = 1607 THEN 1 ELSE 0 END) AS Mail,");
            sb.AppendLine("SUM(CASE WHEN AC.idAcercamiento = 1609 THEN 1 ELSE 0 END) AS Whatsapp,");
            sb.AppendLine("SUM(CASE WHEN AC.idAcercamiento = 1608 THEN 1 ELSE 0 END) AS Telegrama");

            // En Legacy, ContarCuentas conserva DISTINCT en las ramas internas;
            // ContarAccionamientos elimina DISTINCT para que cada envío cuente,
            // incluso si la misma cuenta recibió el mismo tipo varias veces.
            string distinctRama = request.Conteo == TipoConteoAccionamiento.ContarCuentas
                ? "DISTINCT "
                : string.Empty;

            sb.AppendLine("FROM (");
            // Subconsulta AC (Unión de Accionamientos y Correos)
            sb.AppendLine("   SELECT " + distinctRama + (string.IsNullOrEmpty(columnasCC) ? "" : columnasCC + ",") + " A.idAcercamiento, A.idCuenta");
            sb.AppendLine($"   FROM {dbPrefix}Accionamientos A");

            // El INNER JOIN con CC debe ir DENTRO del UNION para filtrar antes de unir
            if (!string.IsNullOrEmpty(subQueryResult.Sql))
                sb.AppendLine($"   INNER JOIN ({subQueryResult.Sql}) CC ON A.idCuenta COLLATE DATABASE_DEFAULT = CC.idCuenta COLLATE DATABASE_DEFAULT");

            sb.AppendLine("   WHERE A.Fecha_Insert BETWEEN @FechaDesde AND @FechaHasta AND A.idCartera = @IdCartera");

            sb.AppendLine("   UNION ALL");

            sb.AppendLine("   SELECT " + distinctRama + (string.IsNullOrEmpty(columnasCC) ? "" : columnasCC + ",") + " 1607 AS idAcercamiento, A.idCuenta");
            sb.AppendLine("   FROM CorreosEnviados A");

            if (!string.IsNullOrEmpty(subQueryResult.Sql))
                sb.AppendLine($"   INNER JOIN ({subQueryResult.Sql}) CC ON A.idCuenta COLLATE DATABASE_DEFAULT = CC.idCuenta COLLATE DATABASE_DEFAULT");

            sb.AppendLine("   WHERE A.Fecha_Insert BETWEEN @FechaDesde AND @FechaHasta AND A.idCartera = @IdCartera");

            sb.AppendLine(") AC");

            // GROUP BY (Solo si hay columnas dinámicas)
            if (!string.IsNullOrEmpty(columnasCC))
            {
                sb.AppendLine($"GROUP BY {columnasAgrupadas}");
            }
        }
    }
}
