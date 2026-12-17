using CoorinWeb.Loki.Global;
using Dapper;
using Loki.DTOs.ProductividadDTO;
using Loki.Global;
using Loki.Mark.Consulta.Productividad.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using System.Collections;
using System.Data;
using System.Globalization;

namespace Loki.Mark.Consulta.Productividad.Services
{
    public class ProductividadService : IProductividadService
    {
        private readonly CustomDbContextFactory _dbContFactory;
        private readonly ILogger<ProductividadService> _logger;

        private sealed class EjecutivoProductividadTvpSource
        {
            public int IdEjecutivo { get; set; }
            public string Usuario { get; set; } = string.Empty;
            public int? IdEncargado { get; set; }
            public string? Encargado { get; set; }
            public int? Jerarquía { get; set; }
            public string NombreEjecutivo { get; set; } = string.Empty;
        }

        private static string ObtenerEncargadoTvp(string? encargado, string? usuarioAutenticado) =>
            string.IsNullOrEmpty(encargado) ? usuarioAutenticado ?? string.Empty : encargado;

        public ProductividadService(IServiceProvider serviceProvider, ILogger<ProductividadService> logger)
        {
            _dbContFactory = new CustomDbContextFactory(serviceProvider);
            _logger = logger;
        }


        #region Métodos de Utilidad

        private async Task<(DataTable tblEjecutivos, int idEjecutivoParaSP)> ObtenerEjecutivosYCrearTVP(
    SqlConnection connection, int idEjecutivo, IReadOnlyCollection<int> idsEjecutivos,
    int idEjecutivoAutenticado
)
        {
            const string sqlEjecutivos =
                "SELECT * FROM dbCollection..fn_EjecutivosPropios(@idEncargado) OPTION (MAXRECURSION 0)";
            var ejecutivos = (await connection.QueryAsync<EjecutivoProductividadTvpSource>(
                sqlEjecutivos, new { idEncargado = idEjecutivo })).ToList();
            var usuarioAutenticado = ejecutivos.Any(ejecutivo => string.IsNullOrEmpty(ejecutivo.Encargado))
                ? await connection.QuerySingleOrDefaultAsync<string>(
                    "SELECT Usuario FROM dbCollection..Ejecutivos WHERE idEjecutivo = @idEjecutivo",
                    new { idEjecutivo = idEjecutivoAutenticado })
                : null;

            // Legacy rellena Encargado vacío con el Usuario de la sesión antes
            // de recortar el árbol al nodo seleccionado.
            foreach (var ejecutivo in ejecutivos)
                ejecutivo.Encargado = ObtenerEncargadoTvp(ejecutivo.Encargado, usuarioAutenticado);

            var idsSolicitados = (idsEjecutivos ?? Array.Empty<int>()).ToHashSet();
            // Algunas pantallas mandan también el principal en el arreglo. En
            // Legacy el TVP contiene dependientes; el principal se representa
            // por @idEjecutivo, así que se excluye del TVP.
            idsSolicitados.Remove(idEjecutivo);
            var idsPermitidos = ejecutivos.Select(e => e.IdEjecutivo).ToHashSet();

            if (idsSolicitados.Any(id => !idsPermitidos.Contains(id)))
            {
                throw new ArgumentException("IdsEjecutivos contiene IDs que no pertenecen a la jerarquía del ejecutivo principal.");
            }

            // El frontend Web puede enviar una selección parcial mediante el
            // campo existente IdsEjecutivos; Legacy envía todos los descendientes.
            // Se conserva esa extensión del contrato, restringida a la jerarquía
            // autorizada, y el arreglo vacío representa la jerarquía completa.
            var ejecutivosFiltrados = idsSolicitados.Count == 0
                ? ejecutivos
                : ejecutivos.Where(e => idsSolicitados.Contains(e.IdEjecutivo)).ToList();

            DataTable tblEjecutivos = new DataTable("PS.tbl_Ejecutivos");
            tblEjecutivos.Columns.Add("idEjecutivo", typeof(int));
            tblEjecutivos.Columns.Add("Usuario", typeof(string));
            tblEjecutivos.Columns.Add("idEncargado", typeof(int));
            // Texto de Encargado conservado desde fn_EjecutivosPropios; el TVP se genera por solicitud.
            tblEjecutivos.Columns.Add("Encargado", typeof(string));
            tblEjecutivos.Columns.Add("Jerarquía", typeof(byte));
            tblEjecutivos.Columns.Add("NombreEjecutivo", typeof(string));

            foreach (var e in ejecutivosFiltrados)
            {
                tblEjecutivos.Rows.Add(
                    e.IdEjecutivo,
                    e.Usuario,
                    e.IdEncargado ?? 0,
                    e.Encargado ?? string.Empty,
                    e.Jerarquía.HasValue ? (object)Convert.ToByte(e.Jerarquía.Value, CultureInfo.InvariantCulture) : DBNull.Value,
                    e.NombreEjecutivo
                );
            }

            // En Legacy la selección se determina por si el nodo activo tiene
            // hijos: la consulta individual usa el ID del ejecutivo; la de
            // jerarquía usa cero. Se usa la jerarquía real, no el conteo de IDs
            // que el frontend eligió enviar (un gerente puede tener un solo hijo).
            int idEjecutivoParaSP = ejecutivos.Count == 0 ? idEjecutivo : 0;

            return (tblEjecutivos, idEjecutivoParaSP);
        }
        #endregion

        public async Task<ProductividadResult> ObtieneProductividad(string indicador, int idEjecutivo, IReadOnlyCollection<int> idsEjecutivos, string servidor, int idEjecutivoAutenticado, bool esModoHora = false)
        {
            var indicadorNormalizado = NormalizarIndicador(indicador);

            try
            {
                using var dbContext = _dbContFactory.GetDbContext(servidor, "Memory");
                var connection = (SqlConnection)dbContext.Database.GetDbConnection();
                await connection.OpenAsync();
                try
                {
                    var ejecutivosPermitidos = await ClasesCoorinMethods.GetIdEjecutivosPropiosAsync(
                        connection, idEjecutivoAutenticado);
                    if (!ejecutivosPermitidos.Contains(idEjecutivo))
                    {
                        throw new UnauthorizedAccessException(
                            "El ejecutivo seleccionado no pertenece a la jerarquía del usuario autenticado.");
                    }

                    var (tblEjecutivos, idEjecutivoParaSP) = await ObtenerEjecutivosYCrearTVP(
                        connection, idEjecutivo, idsEjecutivos, idEjecutivoAutenticado);

                    ValidarIndicador(indicadorNormalizado, esModoHora, idEjecutivoParaSP);

                    // Legacy pivota solo la vista horaria de un nodo con hijos.
                    // El Legacy deshabilita el modo hora cuando se selecciona
                    // un ejecutivo hoja, así que ese estado no debe llegar aquí.
                    object datos = esModoHora && idEjecutivoParaSP == 0
                        ? await EjecutarConsultaPivot(connection, indicadorNormalizado, tblEjecutivos)
                        : await EjecutarStoredProcedure(connection, indicadorNormalizado, idEjecutivoParaSP, tblEjecutivos);

                    var filas = (datos as IEnumerable)?.Cast<object>().ToList() ?? new List<object>();
                    int totalRegistros = idEjecutivoParaSP > 0
                        ? 1
                        : indicadorNormalizado.Equals("Sesiones", StringComparison.OrdinalIgnoreCase)
                            ? filas.Count
                            : Math.Max(0, filas.Count - (filas.Count > 0 ? 1 : 0));

                    return new ProductividadResult(datos, totalRegistros);
                }
                finally
                {
                    if (connection.State == ConnectionState.Open)
                        await connection.CloseAsync();
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, $"Error en ObtieneProductividad: {ex.Message}");
                throw;
            }
        }


        private async Task<object> EjecutarStoredProcedure(SqlConnection connection, string indicador, int idEjecutivoParaSP, DataTable tblEjecutivos)
        {
            try
            {
                var parameters = new DynamicParameters();
                parameters.Add("@Indicador", indicador);
                parameters.Add("@idEjecutivo", idEjecutivoParaSP);
                parameters.Add("@tbl_Ejecutivos", tblEjecutivos.AsTableValuedParameter("PS.tbl_Ejecutivos"));

                object result = null;

                switch (indicador.ToLower())
                {
                    case "sesiones":
                        // 1. Mapeo RAW
                        var rawSesiones = await connection.QueryAsync<SesionesRawDTO>(
                            "[PS].[ProductividadEnLínea]", parameters, commandType: CommandType.StoredProcedure);

                        // 2. Transformación y Formato
                        result = rawSesiones.Select(r => new SesionesOutputDTO
                        {
                            idEncargado = r.Encargado,
                            Ejecutivo = r.Ejecutivo,
                            Extension = r.Extensión ?? string.Empty,
                            Ingreso = r.Ingreso?.ToString("hh:mm tt", new CultureInfo("es-MX")) ?? string.Empty,
                            Salida = r.Salida?.ToString("hh:mm tt", new CultureInfo("es-MX")) ?? string.Empty,
                            PrimerGestion = r.PrimerGestión?.ToString("hh:mm tt", new CultureInfo("es-MX")) ?? string.Empty,
                            Modo = r.Modo,
                            TiempoEnModo = r.TiempoEnModo?.ToString(@"h\:mm\:ss") ?? string.Empty
                        }).ToList();
                        break;

                    case "contactos":
                    case "negociaciones":
                    case "tiempos":
                    case "tiempopromedio":
                    case "porcentajes":
                    case "cuentas":
                    case "titulares":
                    case "conocidos":
                    case "desconocidos":
                    case "sincontacto":
                    case "montonegociaciones":
                    case "saldosolucionado":

                        result = await connection.QueryAsync<dynamic>("[PS].[ProductividadEnLínea]", parameters, commandType: CommandType.StoredProcedure);
                        break;
                    default:

                        throw new ArgumentException($"Indicador '{indicador}' no soportado para modo día");
                }

                var resultList = (result as IEnumerable)?.Cast<object>().ToList() ?? new List<object>();
                // Legacy agrega las horas 6–22 siempre que el resultset
                // individual exponga Hora (Contactos/Negociaciones), aunque
                // la pantalla esté en modo día. El pivot jerárquico retorna
                // por otra ruta antes de llegar a este punto.
                if (idEjecutivoParaSP > 0 &&
                    (indicador.Equals("Contactos", StringComparison.OrdinalIgnoreCase) ||
                     indicador.Equals("Negociaciones", StringComparison.OrdinalIgnoreCase)))
                {
                    if (resultList.Count == 0)
                        resultList = CrearFilasIndividualesVaciasPorHora(indicador);

                    resultList = CompletarHorasSinDatos(resultList);
                }
                resultList = OrdenarFilasComoLegacy(resultList);
                return AgregarFilaResumen(resultList, indicador, idEjecutivoParaSP);
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        private static string NormalizarIndicador(string indicador)
        {
            if (string.IsNullOrWhiteSpace(indicador))
                throw new ArgumentException("El indicador es requerido.");

            // frmProductividad elimina los espacios del texto visible antes de
            // enviarlo al SP (p. ej. "Monto Negociaciones" -> "MontoNegociaciones").
            var indicadorSinEspacios = string.Concat(indicador.Where(caracter => !char.IsWhiteSpace(caracter)));
            var indicadoresCanonicos = new[]
            {
                "Sesiones", "Contactos", "Negociaciones", "Porcentajes", "Tiempos", "TiempoPromedio",
                "Cuentas", "Titulares", "Conocidos", "Desconocidos", "SinContacto",
                "MontoNegociaciones", "SaldoSolucionado"
            };

            // El SP compara @Indicador con COLLATE Modern_Spanish_BIN2; se
            // acepta la misma variación de mayúsculas que valida Web, pero se
            // envía al SP la grafía canónica para que coincida con sus ramas.
            return indicadoresCanonicos.FirstOrDefault(
                canonico => string.Equals(canonico, indicadorSinEspacios, StringComparison.OrdinalIgnoreCase))
                ?? indicadorSinEspacios;
        }

        private static void ValidarIndicador(string indicador, bool esModoHora, int idEjecutivoParaSP)
        {
            var indicadoresDiaBase = new[] { "Sesiones", "Contactos", "Negociaciones" };
            var indicadoresDiaJerarquia = new[] { "Porcentajes", "Tiempos", "TiempoPromedio" };
            var indicadoresHora = new[]
            {
                "Cuentas", "Titulares", "Conocidos", "Desconocidos",
                "SinContacto", "Negociaciones", "MontoNegociaciones", "SaldoSolucionado"
            };

            if (esModoHora)
            {
                if (idEjecutivoParaSP != 0)
                    throw new ArgumentException("El modo hora solo está disponible al seleccionar un ejecutivo con dependientes.");

                if (!indicadoresHora.Contains(indicador, StringComparer.OrdinalIgnoreCase))
                    throw new ArgumentException($"Indicador '{indicador}' no válido para modo hora.");

                return;
            }

            if (indicadoresDiaBase.Contains(indicador, StringComparer.OrdinalIgnoreCase))
                return;

            if (idEjecutivoParaSP == 0 && indicadoresDiaJerarquia.Contains(indicador, StringComparer.OrdinalIgnoreCase))
                return;

            if (indicadoresDiaJerarquia.Contains(indicador, StringComparer.OrdinalIgnoreCase))
                throw new ArgumentException($"El indicador '{indicador}' solo está disponible en modo día para una selección con dependientes.");

            throw new ArgumentException($"Indicador '{indicador}' no válido para modo día.");
        }

        private static List<object> CompletarHorasSinDatos(List<object> filas)
        {
            if (filas.Count == 0 || filas[0] is not IDictionary<string, object> primeraFila)
                return filas;

            var nombreHora = primeraFila.Keys.FirstOrDefault(k => k.Equals("Hora", StringComparison.OrdinalIgnoreCase));
            if (nombreHora == null) return filas;

            var horasExistentes = filas
                .OfType<IDictionary<string, object>>()
                .Select(f => f.TryGetValue(nombreHora, out var valor) && valor != null
                    ? Convert.ToInt32(valor, CultureInfo.InvariantCulture)
                    : -1)
                .ToHashSet();

            for (var hora = 6; hora <= 22; hora++)
            {
                if (horasExistentes.Contains(hora)) continue;
                var filaVacia = primeraFila.Keys.ToDictionary(
                    columna => columna,
                    _ => (object)null,
                    StringComparer.OrdinalIgnoreCase);
                filaVacia[nombreHora] = hora;
                filas.Add(filaVacia);
            }

            return filas
                .OrderBy(f => f is IDictionary<string, object> fila && fila.TryGetValue(nombreHora, out var valor)
                    ? Convert.ToInt32(valor, CultureInfo.InvariantCulture)
                    : int.MaxValue)
                .Cast<object>()
                .ToList();
        }

        private static List<object> CrearFilasIndividualesVaciasPorHora(string indicador)
        {
            string[] columnas = indicador.Equals("Contactos", StringComparison.OrdinalIgnoreCase)
                ? new[] { "Hora", "Cuentas", "Gestiones", "Entrada", "Titulares", "Conocidos", "Desconocidos", "SinContacto" }
                : new[] { "Hora", "Negociaciones", "MontoNegociaciones", "SaldoSolucionado", "MontoPromedio", "SaldoPromedio" };

            var filas = new List<object>();
            for (var hora = 6; hora <= 22; hora++)
            {
                var fila = columnas.ToDictionary(columna => columna, _ => (object)null, StringComparer.OrdinalIgnoreCase);
                fila["Hora"] = hora;
                filas.Add(fila);
            }

            return filas;
        }

        private static List<object> AgregarFilaResumen(List<object> filas, string indicador, int idEjecutivoParaSP)
        {
            // Legacy agrega una fila de resumen incluso cuando Fill devuelve
            // cero filas (pero conserva el esquema SQL). Sesiones es la única
            // excepción: FilaTotales retorna inmediatamente por nombre de tabla.
            if (filas.Count == 0)
            {
                var resumenVacio = CrearFilaResumenVacia(indicador, idEjecutivoParaSP);
                if (resumenVacio != null)
                    filas.Add(resumenVacio);
                return filas;
            }

            // Sesiones se proyecta a texto antes de llegar aquí y Legacy no
            // agrega resumen a esa tabla.
            if (indicador.Equals("Sesiones", StringComparison.OrdinalIgnoreCase) && filas[0] is SesionesOutputDTO)
                return filas;

            // Los resultados dinámicos de Dapper se exponen como IDictionary.
            if (filas[0] is not IDictionary<string, object> primeraFila)
                return filas;

            var total = primeraFila.Keys.ToDictionary(
                columna => columna,
                _ => (object)null,
                StringComparer.OrdinalIgnoreCase);
            string etiqueta = "Total";
            foreach (var columna in primeraFila.Keys)
            {
                var valores = filas
                    .OfType<IDictionary<string, object>>()
                    .Select(f => f.TryGetValue(columna, out var valor) ? valor : null)
                    .Where(v => v != null && v != DBNull.Value)
                    .ToList();
                if (valores.Count == 0)
                {
                    // Dapper dynamic no conserva el tipo SQL de una columna
                    // cuando todas sus filas son NULL. Legacy sí conoce que
                    // estas columnas son TimeSpan; AVG falla y su fallback
                    // genera TimeSpan.Zero si la tabla contiene filas.
                    if (EsColumnaDuracion(indicador, columna))
                    {
                        total[columna] = TimeSpan.Zero;
                        etiqueta = "Promedio";
                    }
                    else if (indicador.Equals("Porcentajes", StringComparison.OrdinalIgnoreCase))
                    {
                        // Legacy cambia la etiqueta al encontrar una columna
                        // Single aunque AVG devuelva DBNull para todas las filas.
                        etiqueta = "Promedio";
                    }

                    continue;
                }

                var tipo = valores[0]!.GetType();
                if (tipo == typeof(float) && valores.All(v => v is float))
                {
                    total[columna] = valores.Average(v => Convert.ToSingle(v, CultureInfo.InvariantCulture));
                    etiqueta = "Promedio";
                }
                else if (tipo == typeof(double) && valores.All(v => v is double))
                {
                    total[columna] = valores.Sum(v => Convert.ToDouble(v, CultureInfo.InvariantCulture));
                }
                else if (tipo == typeof(decimal) && valores.All(v => v is decimal))
                {
                    total[columna] = valores.Sum(v => Convert.ToDecimal(v, CultureInfo.InvariantCulture));
                }
                else if (EsTipoEntero(tipo) && valores.All(v => v != null && v.GetType() == tipo))
                {
                    total[columna] = SumarEnterosPreservandoTipo(valores, tipo);
                }
                else if (valores.All(v => v is TimeSpan))
                {
                    long ticks = valores.Sum(v => ((TimeSpan)v).Ticks);
                    // DataTable.Compute(AVG(TimeSpan)) en el .NET Framework 4.8
                    // objetivo de Legacy promedia valores no nulos; replicar esa
                    // rama normal. El fallback Legacy de Windows XP era distinto.
                    total[columna] = TimeSpan.FromTicks(ticks / valores.Count);
                    etiqueta = "Promedio";
                }
            }

            if (total.ContainsKey("Ejecutivo")) total["Ejecutivo"] = etiqueta;
            if (total.ContainsKey("Hora")) total["Hora"] = 0;
            filas.Add(total);
            return filas;
        }

        private static object? CrearFilaResumenVacia(string indicador, int idEjecutivoParaSP)
        {
            if (indicador.Equals("Sesiones", StringComparison.OrdinalIgnoreCase))
                return null;

            string[] columnas = indicador switch
            {
                "Contactos" when idEjecutivoParaSP != 0 => new[]
                    { "Hora", "Cuentas", "Gestiones", "Entrada", "Titulares", "Conocidos", "Desconocidos", "SinContacto" },
                "Negociaciones" when idEjecutivoParaSP != 0 => new[]
                    { "Hora", "Negociaciones", "MontoNegociaciones", "SaldoSolucionado", "MontoPromedio", "SaldoPromedio" },
                "Contactos" => new[]
                    { "Encargado", "Ejecutivo", "Cuentas", "Gestiones", "Entrada", "Titulares", "Conocidos", "Desconocidos", "SinContacto" },
                "Porcentajes" => new[]
                    { "Encargado", "Ejecutivo", "Negociación", "Gestión", "Entrada", "Titulares", "Conocidos", "Desconocidos", "SinContacto" },
                "Negociaciones" => new[]
                    { "Encargado", "Ejecutivo", "Negociaciones", "MontoNegociaciones", "SaldoSolucionado", "MontoPromedio", "SaldoPromedio" },
                "Tiempos" => new[]
                    { "Encargado", "Ejecutivo", "Sesión", "Cuentas", "Pausas", "Muerto", "Consulta", "Gestión", "Permiso", "Curso", "Comida", "Baño" },
                "TiempoPromedio" => new[]
                    { "Encargado", "Ejecutivo", "Negociaciones", "Cuentas", "Titulares", "Conocidos", "Desconocidos", "SinContacto" },
                _ => Array.Empty<string>()
            };

            if (columnas.Length == 0)
                return null;

            var fila = columnas.ToDictionary(columna => columna, _ => (object)null, StringComparer.OrdinalIgnoreCase);
            if (fila.ContainsKey("Ejecutivo"))
            {
                var usaPromedios = indicador.Equals("Porcentajes", StringComparison.OrdinalIgnoreCase)
                    || indicador.Equals("Tiempos", StringComparison.OrdinalIgnoreCase)
                    || indicador.Equals("TiempoPromedio", StringComparison.OrdinalIgnoreCase);
                fila["Ejecutivo"] = usaPromedios ? "Promedio" : "Total";
            }
            else if (fila.ContainsKey("Hora"))
            {
                fila["Hora"] = 0;
            }

            return fila;
        }

        private static bool EsColumnaDuracion(string indicador, string columna)
        {
            string[] columnas = indicador.Equals("Tiempos", StringComparison.OrdinalIgnoreCase)
                ? new[] { "Sesión", "Cuentas", "Pausas", "Muerto", "Consulta", "Gestión", "Permiso", "Curso", "Comida", "Baño" }
                : indicador.Equals("TiempoPromedio", StringComparison.OrdinalIgnoreCase)
                    ? new[] { "Negociaciones", "Cuentas", "Titulares", "Conocidos", "Desconocidos", "SinContacto" }
                    : Array.Empty<string>();

            return columnas.Contains(columna, StringComparer.OrdinalIgnoreCase);
        }

        private static bool EsTipoEntero(Type tipo)
        {
            tipo = Nullable.GetUnderlyingType(tipo) ?? tipo;
            return Type.GetTypeCode(tipo) is TypeCode.Byte or TypeCode.SByte
                or TypeCode.Int16 or TypeCode.UInt16 or TypeCode.Int32 or TypeCode.UInt32
                or TypeCode.Int64 or TypeCode.UInt64;
        }

        private static object SumarEnterosPreservandoTipo(IReadOnlyCollection<object?> valores, Type tipo)
        {
            checked
            {
                if (tipo == typeof(byte)) return valores.Sum(v => Convert.ToByte(v, CultureInfo.InvariantCulture));
                if (tipo == typeof(sbyte)) return valores.Sum(v => Convert.ToSByte(v, CultureInfo.InvariantCulture));
                if (tipo == typeof(short)) return valores.Sum(v => Convert.ToInt16(v, CultureInfo.InvariantCulture));
                if (tipo == typeof(ushort)) return valores.Sum(v => Convert.ToUInt16(v, CultureInfo.InvariantCulture));
                if (tipo == typeof(int)) return valores.Sum(v => Convert.ToInt32(v, CultureInfo.InvariantCulture));
                if (tipo == typeof(uint)) return valores.Aggregate(0u, (suma, v) => suma + Convert.ToUInt32(v, CultureInfo.InvariantCulture));
                if (tipo == typeof(long)) return valores.Sum(v => Convert.ToInt64(v, CultureInfo.InvariantCulture));
                if (tipo == typeof(ulong)) return valores.Aggregate(0ul, (suma, v) => suma + Convert.ToUInt64(v, CultureInfo.InvariantCulture));
            }

            throw new InvalidOperationException($"Tipo entero no soportado para resumen: {tipo.FullName}.");
        }

        private static List<object> OrdenarFilasComoLegacy(List<object> filas)
        {
            if (filas.Count < 2)
                return filas;

            if (filas[0] is SesionesOutputDTO)
            {
                return filas
                    .OfType<SesionesOutputDTO>()
                    .OrderBy(fila => fila.idEncargado, StringComparer.CurrentCultureIgnoreCase)
                    .ThenBy(fila => fila.Ejecutivo, StringComparer.CurrentCultureIgnoreCase)
                    .Cast<object>()
                    .ToList();
            }

            if (filas[0] is not IDictionary<string, object> primeraFila)
                return filas;

            // frmProductividad aplica DefaultView.Sort antes de FilaTotales:
            // Encargado/Ejecutivo para jerarquías, Ejecutivo para el resto y
            // Hora para resultados que vienen en formato de filas por hora.
            var columnas = primeraFila.Keys.ToHashSet(StringComparer.OrdinalIgnoreCase);
            var orden = columnas.Contains("Encargado")
                ? new[] { "Encargado", "Ejecutivo" }
                : columnas.Contains("Ejecutivo")
                    ? new[] { "Ejecutivo" }
                    : columnas.Contains("Hora")
                        ? new[] { "Hora" }
                        : Array.Empty<string>();

            if (orden.Length == 0)
                return filas;

            return filas
                .OrderBy(fila => fila, Comparer<object>.Create((a, b) => CompararFilas(a, b, orden)))
                .ToList();
        }

        private static int CompararFilas(object izquierda, object derecha, IReadOnlyList<string> columnas)
        {
            if (izquierda is not IDictionary<string, object> filaIzquierda ||
                derecha is not IDictionary<string, object> filaDerecha)
                return 0;

            foreach (var columna in columnas)
            {
                filaIzquierda.TryGetValue(columna, out var valorIzquierdo);
                filaDerecha.TryGetValue(columna, out var valorDerecho);
                var comparacion = CompararValores(valorIzquierdo, valorDerecho);
                if (comparacion != 0)
                    return comparacion;
            }

            return 0;
        }

        private static int CompararValores(object? izquierda, object? derecha)
        {
            var izquierdaNula = izquierda == null || izquierda == DBNull.Value;
            var derechaNula = derecha == null || derecha == DBNull.Value;
            if (izquierdaNula || derechaNula)
                return izquierdaNula == derechaNula ? 0 : izquierdaNula ? -1 : 1;

            if (izquierda is IComparable comparable && izquierda.GetType() == derecha!.GetType())
                return comparable.CompareTo(derecha);

            // Hora llega con tipos numéricos distintos: la fila del SP y las horas que agrega
            // CompletarHorasSinDatos (int). Compararlas como texto dejaba "22" antes de "9".
            // Los nulos ya regresaron arriba.
            if (EsNumero(izquierda!) && EsNumero(derecha!))
                return Convert.ToDouble(izquierda, CultureInfo.InvariantCulture)
                    .CompareTo(Convert.ToDouble(derecha, CultureInfo.InvariantCulture));

            return StringComparer.CurrentCultureIgnoreCase.Compare(
                Convert.ToString(izquierda, CultureInfo.CurrentCulture),
                Convert.ToString(derecha, CultureInfo.CurrentCulture));
        }

        private static bool EsNumero(object valor) =>
            EsTipoEntero(valor.GetType()) || valor is decimal or double or float;

        private async Task<object> EjecutarConsultaPivot(SqlConnection connection, string indicador, DataTable tblEjecutivos)
        {
                string queryPivot = $@"
                SELECT 
                    E.Encargado, E.Usuario as Ejecutivo, P.Hora, P.{indicador} as Valor 
                FROM PS.Productividad P 
                INNER JOIN @tblEjecutivos E ON P.idEjecutivo = E.idEjecutivo 
            ";

                string finalQuery = $@"
                SELECT 
                    Encargado, Ejecutivo, [6] as Hora6, [7] as Hora7, [8] as Hora8, [9] as Hora9, 
                    [10] as Hora10, [11] as Hora11, [12] as Hora12, [13] as Hora13, [14] as Hora14, 
                    [15] as Hora15, [16] as Hora16, [17] as Hora17, [18] as Hora18, [19] as Hora19, 
                    [20] as Hora20, [21] as Hora21, [22] as Hora22
                FROM (
                    {queryPivot}
                ) P 
                PIVOT (
                    SUM(Valor) FOR Hora IN ([6], [7], [8], [9], [10], [11], [12], [13], [14], [15], [16], [17], [18], [19], [20], [21], [22])
                ) AS PVT";


                var parameters = new DynamicParameters();
                parameters.Add("@tblEjecutivos", tblEjecutivos.AsTableValuedParameter("PS.tbl_Ejecutivos"));

                var result = (await connection.QueryAsync<PivotedProductividadDTO>(
                    finalQuery,
                    parameters,
                    commandType: CommandType.Text
                )).ToList();

                return AgregarResumenPorHora(result);
        }

        private static List<PivotedProductividadDTO> AgregarResumenPorHora(List<PivotedProductividadDTO> filas)
        {
            // Fill Legacy preserva el esquema del pivot vacío y FilaTotales
            // agrega una fila de resumen incluso cuando no hay datos.
            if (filas.Count == 0)
                return new List<PivotedProductividadDTO> { new() { Ejecutivo = "Total" } };

            // En la tabla pivot, Legacy conserva el mismo orden jerárquico que
            // en el día: Encargado y después Ejecutivo, antes de FilaTotales.
            filas = filas
                .OrderBy(f => f.Encargado, StringComparer.CurrentCultureIgnoreCase)
                .ThenBy(f => f.Ejecutivo, StringComparer.CurrentCultureIgnoreCase)
                .ToList();

            // El pivot Legacy expone una columna por hora (6–22). FilaTotales
            // suma columnas int/double/decimal y deja texto/otros tipos nulos.
            // Las columnas completamente nulas permanecen null, no se convierten a cero.
            var total = new PivotedProductividadDTO
            {
                Ejecutivo = "Total",
                Hora6 = SumarSiTieneValores(filas.Select(f => f.Hora6)),
                Hora7 = SumarSiTieneValores(filas.Select(f => f.Hora7)),
                Hora8 = SumarSiTieneValores(filas.Select(f => f.Hora8)),
                Hora9 = SumarSiTieneValores(filas.Select(f => f.Hora9)),
                Hora10 = SumarSiTieneValores(filas.Select(f => f.Hora10)),
                Hora11 = SumarSiTieneValores(filas.Select(f => f.Hora11)),
                Hora12 = SumarSiTieneValores(filas.Select(f => f.Hora12)),
                Hora13 = SumarSiTieneValores(filas.Select(f => f.Hora13)),
                Hora14 = SumarSiTieneValores(filas.Select(f => f.Hora14)),
                Hora15 = SumarSiTieneValores(filas.Select(f => f.Hora15)),
                Hora16 = SumarSiTieneValores(filas.Select(f => f.Hora16)),
                Hora17 = SumarSiTieneValores(filas.Select(f => f.Hora17)),
                Hora18 = SumarSiTieneValores(filas.Select(f => f.Hora18)),
                Hora19 = SumarSiTieneValores(filas.Select(f => f.Hora19)),
                Hora20 = SumarSiTieneValores(filas.Select(f => f.Hora20)),
                Hora21 = SumarSiTieneValores(filas.Select(f => f.Hora21)),
                Hora22 = SumarSiTieneValores(filas.Select(f => f.Hora22))
            };

            filas.Add(total);
            return filas;
        }

        private static decimal? SumarSiTieneValores(IEnumerable<decimal?> valores)
        {
            var valoresPresentes = valores.Where(valor => valor.HasValue).Select(valor => valor!.Value).ToList();
            return valoresPresentes.Count == 0 ? null : valoresPresentes.Sum();
        }

    }
}
