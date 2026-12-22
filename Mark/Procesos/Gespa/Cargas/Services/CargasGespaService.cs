using CoorinWeb.Loki.Global;
using Dapper;
using ExcelDataReader;
using Loki.DTOs.GespaDTOs;
using Loki.Mark.Procesos.Gespa.Cargas.Interfaces;
using Microsoft.Data.SqlClient;
using System.Collections.Concurrent;
using System.Data;
using System.Globalization;

namespace Loki.Mark.Procesos.Gespa.Cargas.Services
{
    /// <summary>
    /// Cargas por archivo de frmDefinirCuentas, frmBloqueoCuentas, frmArrepentimientos y frmComentarios.
    /// Cada una llena una tabla Temp por ejecutivo y ejecuta el mismo procedimiento que el legacy.
    /// </summary>
    public class CargasGespaService : ICargasGespaService
    {
        private const int TiempoMaximo = 30 * 60;
        private const int FilasVistaPrevia = 100;

        // La tabla temporal lleva el idEjecutivo: dos cargas simultáneas del mismo ejecutivo se mezclarían.
        private static readonly ConcurrentDictionary<string, byte> CargasEnCurso = new();

        private readonly IDbContextFactory _dbContextFactory;

        public CargasGespaService(IDbContextFactory dbContextFactory)
        {
            _dbContextFactory = dbContextFactory;
        }

        public async Task<CargaGespaResponse> DefinirAsync(string servidor, int idEjecutivo, CargaDefinicionRequest request)
        {
            var datos = LeerArchivo(request, request.TieneEncabezado, "Cuenta", "Comentario");
            RecortarCuentas(datos);
            if (request.SoloValidar) return Validado(datos);
            if (request.IdSituacion <= 0) throw new ArgumentException("Seleccione una situación.");

            const string sql = "EXEC dbCollection.dbo.[4.4.DefineCuentas] @idCartera, @idEjecutivo, @Selector, @idSituacion";
            object Parametros(string selector) => new { idCartera = request.IdCartera, idEjecutivo, Selector = selector, idSituacion = request.IdSituacion };

            return await EnExclusivaAsync(servidor, idEjecutivo, "Definición", async connection =>
            {
                await connection.ExecuteAsync(sql, Parametros("CreaTabla"), commandTimeout: TiempoMaximo);
                await CopiarAsync(connection, $"dbComplemento.Temp.Cue_{idEjecutivo}", datos);
                await connection.ExecuteAsync(sql, Parametros("ActualizaCuentas"), commandTimeout: TiempoMaximo);

                var respuesta = new CargaGespaResponse { Total = datos.Rows.Count };
                try
                {
                    respuesta.Resultado = Filas(await connection.QueryAsync(sql, Parametros("Resultado"), commandTimeout: TiempoMaximo));
                    respuesta.Mensaje = $"Proceso terminado con {datos.Rows.Count} cuentas.";
                }
                catch (SqlException)
                {
                    // Las cuentas ya se definieron: un error aquí no debe invitar a repetir la carga.
                    respuesta.Mensaje = "Las cuentas se procesaron, pero no se pudo obtener el resultado. No repita la carga.";
                }
                return respuesta;
            });
        }

        public async Task<CargaGespaResponse> BloquearAsync(string servidor, int idEjecutivo, CargaBloqueoRequest request)
        {
            var datos = LeerArchivo(request, request.TieneEncabezado, "Cuenta", "Comentario");
            var cuentas = datos.Rows.Cast<DataRow>().Select(fila => fila[0].ToString()!).ToList();
            var vacia = cuentas.FindIndex(cuenta => cuenta.Length == 0);
            if (vacia >= 0) throw new ArgumentException($"El registro {vacia + 1} no tiene cuenta.");
            var repetida = cuentas.GroupBy(cuenta => cuenta, StringComparer.Ordinal).FirstOrDefault(grupo => grupo.Count() > 1);
            if (repetida != null) throw new ArgumentException($"El archivo tiene cuentas repetidas, por ejemplo {repetida.Key}.");
            var larga = cuentas.FirstOrDefault(cuenta => cuenta.Length > 19);
            if (larga != null) throw new ArgumentException($"La cuenta {larga} tiene más de 19 caracteres.");
            if (request.SoloValidar) return Validado(datos);
            if (request.Bloquear is null) throw new ArgumentException("Indique si las cuentas se bloquean o se desbloquean.");

            return await EnExclusivaAsync(servidor, idEjecutivo, "Bloqueo", async connection =>
            {
                var tabla = $"dbComplemento.Temp.BLOQ_{idEjecutivo}";
                await CrearTablaAsync(connection, tabla, "idCuenta VARCHAR(19) COLLATE Modern_Spanish_BIN2 NOT NULL, Comentario VARCHAR(8000) NULL");
                await CopiarAsync(connection, tabla, datos);

                var filas = Filas(await connection.QueryAsync(
                    "EXEC dbComplemento.dbo.[4.5.BloqueaCuenta] @idCartera, NULL, @idEjecutivo, @Bloqueo, NULL",
                    new { idCartera = request.IdCartera, idEjecutivo, Bloqueo = request.Bloquear.Value },
                    commandTimeout: TiempoMaximo));

                return new CargaGespaResponse
                {
                    Total = datos.Rows.Count,
                    Mensaje = Valor(filas, "Mensaje") ?? (request.Bloquear.Value ? "Cuentas bloqueadas." : "Cuentas desbloqueadas.")
                };
            });
        }

        public async Task<CargaGespaResponse> ArrepentirAsync(string servidor, int idEjecutivo, CargaArrepentimientoRequest request)
        {
            var esTelefono = request.Concepto == "Teléfono";
            if (!esTelefono && request.Concepto != "Correo")
                throw new ArgumentException("El concepto debe ser Teléfono o Correo.");

            var datos = LeerArchivo(request, true, "Cuenta", request.Concepto!);
            RecortarCuentas(datos);
            for (var i = 0; i < datos.Rows.Count; i++)
            {
                var dato = datos.Rows[i][1].ToString()!;
                if (esTelefono && !long.TryParse(dato, NumberStyles.None, CultureInfo.InvariantCulture, out _))
                    throw new ArgumentException($"El teléfono de la cuenta {datos.Rows[i][0]} debe tener solo números.");
                if (!esTelefono && (dato.Length == 0 || dato.Length > 50))
                    throw new ArgumentException($"El correo de la cuenta {datos.Rows[i][0]} debe tener entre 1 y 50 caracteres.");
            }
            if (request.SoloValidar) return Validado(datos);

            return await EnExclusivaAsync(servidor, idEjecutivo, "Arrepentimiento", async connection =>
            {
                var tabla = $"dbComplemento.Temp.{(esTelefono ? "TelsNuevo" : "CorreosArch")}_{idEjecutivo}";
                await CrearTablaAsync(connection, tabla, "Cuenta CHAR(16) COLLATE Modern_Spanish_BIN2 NOT NULL, "
                    + (esTelefono ? "NúmeroTelefónico BIGINT NOT NULL" : "Correo VARCHAR(50) NOT NULL"));
                await CopiarAsync(connection, tabla, datos);

                var clasificados = await connection.ExecuteScalarAsync<object?>(
                    "EXEC dbCollection.dbo.[4.2.Arrepentimientos] @idCartera, NULL, @idEjecutivo, @Concepto",
                    new { idCartera = request.IdCartera, idEjecutivo, Concepto = esTelefono ? "TelefónoArchivo" : "CorreoArchivo" },
                    commandTimeout: TiempoMaximo);

                return new CargaGespaResponse
                {
                    Total = datos.Rows.Count,
                    Mensaje = $"{clasificados ?? 0} " + (esTelefono ? "teléfonos clasificados como nuevos." : "correos clasificados como Sin Verificar.")
                };
            });
        }

        public async Task<CargaGespaResponse> ComentarAsync(string servidor, int idEjecutivo, CargaGespaRequest request)
        {
            var datos = LeerArchivo(request, true, "Cuenta", "Fecha", "Segundo_insert", "idEjecutivo", "Comentario");
            if (request.SoloValidar) return Validado(datos);

            return await EnExclusivaAsync(servidor, idEjecutivo, "Comentarios", async connection =>
            {
                await connection.ExecuteAsync("EXEC dbComplemento.dbo.[1.2.1.CreaTamblaTempComentarios] @idEjecutivo",
                    new { idEjecutivo }, commandTimeout: TiempoMaximo);
                await CopiarAsync(connection, $"dbComplemento.Temp.Com_{idEjecutivo}", datos);

                var rechazados = Filas(await connection.QueryAsync(
                    "EXEC dbComplemento.dbo.[1.3.1.InsertaComentarios] @idEjecutivo, @idCartera",
                    new { idEjecutivo, idCartera = request.IdCartera }, commandTimeout: TiempoMaximo));

                var error = Valor(rechazados, "MensajeError");
                if (error != null) throw new ArgumentException(error);

                return new CargaGespaResponse
                {
                    Total = datos.Rows.Count,
                    Resultado = rechazados,
                    Mensaje = $"Comentarios cargados: {datos.Rows.Count - rechazados.Count} de {datos.Rows.Count}."
                };
            });
        }

        private async Task<CargaGespaResponse> EnExclusivaAsync(string servidor, int idEjecutivo, string proceso, Func<SqlConnection, Task<CargaGespaResponse>> carga)
        {
            var clave = $"{servidor.ToLowerInvariant()}:{idEjecutivo}:{proceso}";
            if (!CargasEnCurso.TryAdd(clave, 0))
                throw new InvalidOperationException("Ya tiene una carga de este tipo en proceso. Espere a que termine.");
            try
            {
                using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
                if (connection.State != ConnectionState.Open) await connection.OpenAsync();
                return await carga(connection);
            }
            finally
            {
                CargasEnCurso.TryRemove(clave, out _);
            }
        }

        // El nombre de la tabla se arma con el idEjecutivo numérico del token, nunca con texto del cliente.
        private static Task CrearTablaAsync(SqlConnection connection, string tabla, string columnas) =>
            connection.ExecuteAsync($"IF OBJECT_ID('{tabla}') IS NOT NULL DROP TABLE {tabla}; CREATE TABLE {tabla} ({columnas});");

        // Como en el legacy, las columnas se copian por posición.
        private static async Task CopiarAsync(SqlConnection connection, string tabla, DataTable datos)
        {
            using var copia = new SqlBulkCopy(connection) { DestinationTableName = tabla, BulkCopyTimeout = TiempoMaximo };
            try
            {
                await copia.WriteToServerAsync(datos);
            }
            catch (InvalidOperationException ex)
            {
                throw new ArgumentException("El archivo tiene datos con un formato no válido: " + ex.Message);
            }
        }

        private static DataTable LeerArchivo(CargaGespaRequest request, bool tieneEncabezado, params string[] columnas)
        {
            if (request.IdCartera <= 0) throw new ArgumentException("Seleccione una cartera.");
            if (request.Archivo == null || request.Archivo.Length == 0) throw new ArgumentException("Seleccione un archivo.");

            DataTable hoja;
            try
            {
                System.Text.Encoding.RegisterProvider(System.Text.CodePagesEncodingProvider.Instance);
                using var stream = request.Archivo.OpenReadStream();
                using var reader = ExcelReaderFactory.CreateReader(stream);
                var libro = reader.AsDataSet(new ExcelDataSetConfiguration
                {
                    ConfigureDataTable = _ => new ExcelDataTableConfiguration { UseHeaderRow = tieneEncabezado }
                });
                if (libro.Tables.Count == 0) throw new ArgumentException("El archivo no contiene hojas.");
                hoja = libro.Tables[0];
            }
            catch (Exception ex) when (ex is not ArgumentException)
            {
                throw new ArgumentException("No se pudo leer el archivo. Use un libro de Excel (.xlsx o .xls) sin contraseña.");
            }

            var esperadas = $"{columnas.Length} columnas: {string.Join(", ", columnas)}";
            var sobraConDatos = Enumerable.Range(0, hoja.Columns.Count).Skip(columnas.Length)
                .Any(i => hoja.Rows.Cast<DataRow>().Any(fila => Texto(fila[i]).Length > 0));
            if (hoja.Columns.Count < columnas.Length || sobraConDatos)
                throw new ArgumentException($"El archivo debe contener {esperadas}.");

            var datos = new DataTable();
            foreach (var columna in columnas) datos.Columns.Add(columna, typeof(object));

            var ultima = columnas.Length - 1;
            foreach (DataRow fila in hoja.Rows)
            {
                var valores = Enumerable.Range(0, columnas.Length).Select(i => fila[i]).ToArray();
                if (valores.All(valor => Texto(valor).Length == 0)) continue;

                if (valores[0] is double numero && Math.Abs(numero) >= 1e15)
                    throw new ArgumentException($"La cuenta {Texto(numero)} está guardada como número y Excel solo conserva 15 dígitos. Dé formato de texto a la columna y capture las cuentas de nuevo.");

                valores[0] = Texto(valores[0]);
                var texto = Texto(valores[ultima]);
                valores[ultima] = texto.Length == 0 && columnas[ultima] == "Comentario" ? DBNull.Value : texto;
                datos.Rows.Add(valores);
            }
            if (datos.Rows.Count == 0) throw new ArgumentException("El archivo no contiene registros.");
            return datos;
        }

        // Legacy: conserva los últimos 16 caracteres de la cuenta y omite las filas sin cuenta.
        private static void RecortarCuentas(DataTable datos)
        {
            for (var i = datos.Rows.Count - 1; i >= 0; i--)
            {
                var cuenta = datos.Rows[i][0].ToString()!;
                if (cuenta.Length == 0) datos.Rows.RemoveAt(i);
                else if (cuenta.Length > 16) datos.Rows[i][0] = cuenta[^16..];
            }
            if (datos.Rows.Count == 0) throw new ArgumentException("El archivo no contiene cuentas.");
        }

        private static string Texto(object? valor) => valor switch
        {
            null or DBNull => string.Empty,
            // Sin notación científica en cuentas y teléfonos.
            double numero when numero == Math.Truncate(numero) => numero.ToString("F0", CultureInfo.InvariantCulture),
            DateTime fecha => fecha.ToString(fecha.TimeOfDay == TimeSpan.Zero ? "yyyy-MM-dd" : "yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            _ => Convert.ToString(valor, CultureInfo.InvariantCulture)?.Trim() ?? string.Empty
        };

        private static CargaGespaResponse Validado(DataTable datos) => new()
        {
            Mensaje = $"Archivo con {datos.Rows.Count} registros.",
            Total = datos.Rows.Count,
            Columnas = datos.Columns.Cast<DataColumn>().Select(columna => columna.ColumnName).ToList(),
            VistaPrevia = datos.Rows.Cast<DataRow>().Take(FilasVistaPrevia)
                .Select(fila => fila.ItemArray.Select(valor => (string?)Texto(valor)).ToArray()).ToList()
        };

        private static List<IDictionary<string, object?>> Filas(IEnumerable<dynamic> filas) =>
            filas.Select(fila => (IDictionary<string, object?>)fila).ToList();

        private static string? Valor(List<IDictionary<string, object?>> filas, string columna) =>
            filas.Count > 0 && filas[0].TryGetValue(columna, out var valor) ? Convert.ToString(valor) : null;
    }
}
