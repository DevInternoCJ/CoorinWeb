using ExcelDataReader; // ¡Librería Open Source!
using Loki.DTOs.Procesos.Accionamientos.CargaDTOs;
using Loki.Mark.Procesos.Accionamientos.Carga.Interfaces;
using System.Data;
using System.Security.Claims;

namespace Loki.Mark.Procesos.Accionamientos.Carga.Services
{
    public class CargaAccionamientosService : ICargaAccionamientosService
    {
        private readonly ICargaAccionamientosDAO _dao;

        public CargaAccionamientosService(ICargaAccionamientosDAO dao)
        {
            _dao = dao;
        }

        public Task<IEnumerable<CatalogoAccionamientoDto>> ObtenerCatalogoAccionamientosAsync(string servidor)
            => _dao.ObtenerCatalogoAccionamientosAsync(servidor);

        public async Task<ActualizarCatalogoAccionamientosResponseDto> ActualizarCatalogoAccionamientosAsync(
            string servidor,
            ActualizarCatalogoAccionamientosRequestDto request)
        {
            if (request.Registros == null || request.Registros.Count == 0)
                throw new ArgumentException("Debe incluir al menos un registro del catálogo.");

            foreach (var registro in request.Registros)
            {
                if (string.IsNullOrWhiteSpace(registro.Mensaje) || registro.Mensaje.Length > 255)
                    throw new ArgumentException("Cada registro debe incluir un Mensaje de hasta 255 caracteres.");
                if (string.IsNullOrWhiteSpace(registro.TipoMensaje) || registro.TipoMensaje.Length > 100)
                    throw new ArgumentException("Cada registro debe incluir un TipoMensaje de hasta 100 caracteres.");
                if (registro.Activo is not (0 or 1))
                    throw new ArgumentException("Activo debe ser 0 o 1.");
            }

            var filasAfectadas = await _dao.ActualizarCatalogoAccionamientosAsync(servidor, request.Registros);
            return new ActualizarCatalogoAccionamientosResponseDto
            {
                RegistrosProcesados = request.Registros.Count,
                FilasAfectadas = filasAfectadas
            };
        }

        public async Task<CargaAccionamientosResponseDto> ProcesarCargaAsync(string servidor, CargaAccionamientosRequestDto request, ClaimsPrincipal user)
        {
            if (request.IdCartera <= 0)
                throw new ArgumentException("IdCartera debe ser un entero positivo.", nameof(request));

            if (request.IdAcercamiento <= 0)
                throw new ArgumentException("IdAcercamiento debe ser un entero positivo.", nameof(request));

            // frmAccionamientos carga el catálogo y lo filtra explícitamente
            // con idValor IN (1604, 1605, 1607, 1606, 1608, 1609, 1614, 1618, 1619).
            // Replicar esa lista en servidor impide que un cliente envíe un ID
            // positivo que nunca pudo seleccionarse en Legacy.
            int[] acercamientosPermitidos = { 1604, 1605, 1606, 1607, 1608, 1609, 1614, 1618, 1619 };
            if (!acercamientosPermitidos.Contains(request.IdAcercamiento))
                throw new ArgumentException("IdAcercamiento no está disponible para cargas de accionamientos.", nameof(request));

            // frmAccionamientos.btnCargar_Click exige nombre y descripción
            // solo para carteras distintas de Amex (id 1). El modo de catálogo
            // SMS de Amex también oculta esos campos y permite que estén vacíos.
            if (request.IdCartera != 1 && !request.EsActualizacion &&
                (string.IsNullOrEmpty(request.NombrePaquete) || string.IsNullOrEmpty(request.Descripcion)))
            {
                throw new ArgumentException("El nombre y la descripción del paquete son obligatorios para esta cartera.", nameof(request));
            }

            // 1. Obtener ID del Ejecutivo
            var idEjecutivoClaim = user.FindFirst("idEjecutivo")?.Value;
            if (!int.TryParse(idEjecutivoClaim, out int idEjecutivo))
                throw new UnauthorizedAccessException("No se pudo identificar al ejecutivo.");

            // frmAccionamientos.btnCargar_Click bloquea jerarquías menores a 2.
            // Se consulta el valor vigente en BD; no se confía en el cliente.
            var jerarquiaEjecutivo = await _dao.ObtenerJerarquiaEjecutivoAsync(servidor, idEjecutivo);
            if (jerarquiaEjecutivo < 2)
                throw new UnauthorizedAccessException("Carece de permisos para realizar accionamientos.");

            // 2. Leer el archivo Excel a un DataTable
            // Esto carga el archivo en memoria. ExcelDataReader es muy eficiente.
            DataTable datosExcel;
            using (var stream = request.ArchivoExcel.OpenReadStream())
            {
                // Necesario para soportar codificaciones antiguas (aunque xlsx suele ser UTF8)
                System.Text.Encoding.RegisterProvider(System.Text.CodePagesEncodingProvider.Instance);

                using var reader = ExcelReaderFactory.CreateReader(stream);
                var conf = new ExcelDataSetConfiguration
                {
                    ConfigureDataTable = _ => new ExcelDataTableConfiguration { UseHeaderRow = true }
                };
                var dataSet = reader.AsDataSet(conf);

                if (dataSet.Tables.Count == 0)
                    throw new ArgumentException("El archivo Excel no contiene hojas.");

                datosExcel = dataSet.Tables[0]; // Usamos la primera hoja
            }

            if (datosExcel.Rows.Count == 0)
                throw new ArgumentException("El archivo Excel está vacío.");

            // 3. Validar columnas conforme a la vista previa Legacy.
            var (columnasEsperadas, tipoAccionamiento, esPorTipo) = DeterminarConfiguracionCarga(request);

            if (request.EsActualizacion && request.ModoActualizacion is not null &&
                !new[] { "Agregar", "Modificar" }.Contains(request.ModoActualizacion, StringComparer.OrdinalIgnoreCase))
                throw new ArgumentException("ModoActualizacion debe ser 'Agregar' o 'Modificar'.", nameof(request));

            var datosParaCarga = ValidarYPrepararColumnasExcel(datosExcel, columnasEsperadas, request);

            DateTime fechaInsert = request.FechaAccionamiento?.Date ?? DateTime.Today;
            if (!request.EsActualizacion)
            {
                if (fechaInsert > DateTime.Today)
                    throw new ArgumentException("La fecha de accionamiento no puede ser posterior al día actual.");

                var usuario = user.FindFirst("Usuario")?.Value;
                var fechaMinima = ObtenerFechaMinimaAccionamiento(request.IdCartera, usuario, DateTime.Today, request.UsarComplemento);
                if (fechaInsert < fechaMinima)
                    throw new ArgumentException($"La fecha de accionamiento no puede ser anterior al {fechaMinima:yyyy-MM-dd} para esta cartera.");
            }

            // 4. Crear Tabla Temporal
            string nombreTablaTemp;
            if (request.EsActualizacion)
            {
                // Legacy carga el catálogo Amex en una temporal distinta y no
                // usa el procedimiento de carga de accionamientos por tipo.
                await _dao.CrearTablaTemporalCatalogoAsync(servidor, idEjecutivo);
                nombreTablaTemp = $"Temp.ACCI_SMS_CATA_{idEjecutivo}";
            }
            else
            {
                await _dao.CrearTablaTemporalAsync(servidor, idEjecutivo, tipoAccionamiento, request.IdAcercamiento, request.IdCartera, esPorTipo);
                nombreTablaTemp = $"Temp.ACCI_{idEjecutivo}";
            }

            // 5. Bulk Insert (Subir datos a la tabla temporal)
            // Nota: SqlBulkCopy mapea columnas por orden si no se especifican mappings.
            // Aseguramos que el DataTable tenga solo las columnas necesarias en el orden correcto.
            DataTable datosLimpios = PrepararTablaParaBulk(datosParaCarga, columnasEsperadas);

            await _dao.RealizarBulkCopyAsync(servidor, datosLimpios, nombreTablaTemp);

            // 6. Procesar Carga (Mover de temporal a real)
            string baseDatos = request.UsarComplemento ? "dbComplemento.." : "dbCollection..";
            var errores = request.EsActualizacion
                ? await _dao.InsertarCatalogoAccionamientosAsync(servidor, request.IdCartera, idEjecutivo, DateTime.Today)
                : await _dao.ProcesarCargaAsync(
                    servidor,
                    request.IdCartera,
                    idEjecutivo,
                    request.IdAcercamiento,
                    request.NombrePaquete,
                    request.Descripcion,
                    baseDatos,
                    fechaInsert,
                    esPorTipo
                );

            // 7. Registrar Log y Responder
            var listaErrores = errores.ToList();
            int totalInsertados = datosExcel.Rows.Count - listaErrores.Count;

            await _dao.RegistrarLogProcesoAsync(servidor, request.IdCartera, idEjecutivo, request.ArchivoExcel.FileName, datosExcel.Rows.Count, totalInsertados);

            return new CargaAccionamientosResponseDto
            {
                TotalRegistrosLeidos = datosExcel.Rows.Count,
                TotalRegistrosCargados = totalInsertados,
                TotalErrores = listaErrores.Count,
                Mensaje = totalInsertados > 0 ? "Carga procesada correctamente." : "La carga se procesó pero ningún registro fue insertado.",
                RegistrosConError = listaErrores // El frontend puede usar esto para generar un Excel de errores
            };
        }

        private static DateTime ObtenerFechaMinimaAccionamiento(int idCartera, string? usuario, DateTime hoy, bool usarComplemento)
        {
            // Reproduce cmbCarteras_SelectedIndexChanged y chkComplemento_CheckedChanged
            // de frmAccionamientos. Se compara el nombre de usuario autenticado;
            // nunca se acepta un usuario enviado por el formulario.
            var usuarioNormalizado = usuario?.Trim().ToUpperInvariant();

            if (idCartera == 1)
            {
                var usuariosAmexExtendido = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
                {
                    "BELF", "ONDR", "VBRO", "SEJN", "FRMI", "PLCA",
                    "LODR", "INTH", "RGMD", "OSGZ", "ROAC"
                };

                if (usuarioNormalizado != null && usuariosAmexExtendido.Contains(usuarioNormalizado))
                    return hoy.AddDays(-200);

                // Legacy permite -15 días cuando HAKI selecciona cartera 1 sin
                // que el evento del CheckBox haya recalculado el mínimo; al
                // alternarlo el mínimo cambia a -2. El request no distingue
                // esos dos estados visuales, así que se conserva el rango que
                // Legacy puede permitir en su estado más amplio.
                if (string.Equals(usuarioNormalizado, "HAKI", StringComparison.OrdinalIgnoreCase))
                    return hoy.AddDays(-15);

                return hoy.AddDays(-2);
            }

            if (idCartera == 4)
            {
                var usuariosCartera4 = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
                {
                    "BELF", "ONDR", "VBRO", "HESA"
                };
                return usuarioNormalizado != null && usuariosCartera4.Contains(usuarioNormalizado)
                    ? hoy.AddDays(-180)
                    : hoy;
            }

            if (idCartera == 47)
            {
                var usuariosCartera47 = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
                {
                    "BELF", "ONDR", "VBRO"
                };
                return usuarioNormalizado != null && usuariosCartera47.Contains(usuarioNormalizado)
                    ? hoy.AddDays(-180)
                    : hoy;
            }

            return hoy.AddDays(-365);
        }

        // --- Métodos Auxiliares Privados ---

        private (string[] Columnas, string TipoAccionamiento, bool EsPorTipo) DeterminarConfiguracionCarga(CargaAccionamientosRequestDto r)
        {
            if (r.EsActualizacion)
            {
                if (r.IdCartera != 1 || r.IdAcercamiento != 1606)
                    throw new ArgumentException("La carga de catálogo SMS solo aplica a SMS de la cartera 1.");

                return (new[] { "TipoMensaje", "Mensaje", "Descuento", "Pagos" }, "AccionamientosSmsWhatsapp", false);
            }

            // Formato especial Amex para Blaster/Imabot/Voicebot.
            if (r.IdCartera == 1 && new[] { 1605, 1618, 1619 }.Contains(r.IdAcercamiento))
                return (new[] { "Expediente", "Mensaje", "Telefono", "Hora", "Resultados" }, "AccionamientosSmsWhatsapp", false);

            // La casilla de tipo de mensaje solo aparece para cartera 7,
            // SMS y Email/Carteo Electrónico.
            if (r.TieneTipoMensaje)
            {
                if (r.IdCartera != 7)
                    throw new ArgumentException("TipoMensaje solo está disponible para cargas de cartera 7.");

                if (r.IdAcercamiento == 1606)
                    return (new[] { "Expediente", "Mensaje", "Telefono", "TipoMensaje" }, "AccionamientosSmsWhatsapp", true);

                if (r.IdAcercamiento == 1607)
                    return (new[] { "Expediente", "CorreoElectrónico", "Asunto", "Mensaje", "TipoMensaje" }, "AccionamientosEmail", true);

                throw new ArgumentException("TipoMensaje solo está disponible para SMS o Email de cartera 7.");
            }

            // Caso: Email
            if (r.IdAcercamiento == 1607) // Email
            {
                if (r.IdCartera == 1)
                    return (new[] { "Expediente", "CorreoElectrónico", "Asunto", "Mensaje", "Hora", "Resultados" }, "AccionamientosEmail", false);

                return (new[] { "Expediente", "CorreoElectrónico", "Asunto", "Mensaje", "Resultados" }, "AccionamientosEmail", false);
            }

            // Caso: SMS/Whatsapp (Amex id 1 normal)
            if (r.IdAcercamiento == 1606 && r.IdCartera == 1)
            {
                return (new[] { "Expediente", "Mensaje", "Telefono", "Hora", "Resultados" }, "AccionamientosSmsWhatsapp", false);
            }

            // Caso: SMS Genérico (Otras carteras)
            if (r.IdAcercamiento == 1606 || r.IdAcercamiento == 1609 || r.IdAcercamiento == 1605) // SMS, WA, Blaster
            {
                return (new[] { "Expediente", "Mensaje", "Telefono", "Resultados" }, "AccionamientosSmsWhatsapp", false);
            }

            // Default (Cartas, Telegramas, etc.)
            return (new[] { "Expediente", "Mensaje", "Resultados" }, "Accionamientos", false);
        }

        private DataTable ValidarYPrepararColumnasExcel(
            DataTable dt,
            string[] columnasEsperadas,
            CargaAccionamientosRequestDto request)
        {
            // Legacy valida cantidad y asigna por posición; los nombres del
            // encabezado son informativos. Algunas vistas muestran una columna
            // final Resultados que no se sube a la tabla temporal.
            int columnasMinimas = columnasEsperadas.Length;
            if (request.EsActualizacion)
            {
                if (dt.Columns.Count == 5 && !string.Equals(request.ModoActualizacion, "Modificar", StringComparison.OrdinalIgnoreCase))
                    throw new ArgumentException("El formato de 5 columnas corresponde al modo Modificar del catálogo.");
                if (dt.Columns.Count == 6 && !string.Equals(request.ModoActualizacion, "Modificar", StringComparison.OrdinalIgnoreCase))
                    throw new ArgumentException("El formato de 6 columnas corresponde al modo Modificar del catálogo.");
                if (dt.Columns.Count is 5 or 6)
                {
                    var catalogo = new DataTable();
                    for (var i = 0; i < columnasEsperadas.Length; i++)
                        catalogo.Columns.Add(columnasEsperadas[i]);
                    foreach (DataRow row in dt.Rows)
                    {
                        var nueva = catalogo.NewRow();
                        for (var i = 0; i < columnasEsperadas.Length; i++)
                            nueva[i] = row[i];
                        catalogo.Rows.Add(nueva);
                    }
                    return catalogo;
                }
            }

            bool contieneResultados = dt.Columns.Count == columnasMinimas + 1 &&
                string.Equals(dt.Columns[dt.Columns.Count - 1].ColumnName, "Resultados", StringComparison.OrdinalIgnoreCase);
            if (dt.Columns.Count != columnasMinimas && !contieneResultados)
                throw new ArgumentException($"El archivo Excel debe contener {columnasMinimas} columnas de datos{(columnasMinimas == 4 && request.EsActualizacion ? " (o el formato Legacy de 5/6 columnas)" : "")}: {string.Join(", ", columnasEsperadas)}; se recibieron {dt.Columns.Count}.");

            return dt;
        }

        private DataTable PrepararTablaParaBulk(DataTable dtOriginal, string[] columnasEsperadas)
        {
            // Crea un nuevo DataTable con solo las columnas que vamos a insertar y en el orden correcto
            // SqlBulkCopy es posicional si no se mapea.
            DataTable dtBulk = new();
            foreach (var col in columnasEsperadas)
            {
                dtBulk.Columns.Add(col);
            }

            foreach (DataRow row in dtOriginal.Rows)
            {
                var newRow = dtBulk.NewRow();
                for (int i = 0; i < columnasEsperadas.Length; i++)
                {
                    // Copiamos por índice. Asumimos que el usuario subió el excel con las columnas en orden.
                    newRow[i] = row[i];
                }
                dtBulk.Rows.Add(newRow);
            }
            return dtBulk;
        }
    }
}
