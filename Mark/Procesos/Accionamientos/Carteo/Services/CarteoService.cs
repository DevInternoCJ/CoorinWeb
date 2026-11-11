using ExcelDataReader;
using Loki.DTOs.Procesos.Accionamientos.CarteoDTOs;
using Loki.Mark.Procesos.Accionamientos.Carteo.Interfaces;
using Loki.DTOs.Global;
using Loki.Global;
using System.Data;
using System.Security.Claims;
using System.Text;

namespace Loki.Mark.Procesos.Accionamientos.Carteo.Services
{
    public class CarteoService : ICarteoService
    {
        private readonly ICarteoDAO _dao;
        private readonly IQueryGeneratorService _queryGenerator;

        public CarteoService(ICarteoDAO dao, IQueryGeneratorService queryGenerator)
        {
            _dao = dao;
            _queryGenerator = queryGenerator;
        }

        public async Task<IEnumerable<dynamic>> ConsultarCarteosAsync(string servidor, ConsultaCarteoRequestDto request)
        {
            var subconsulta = await _queryGenerator.GenerarQueryCuentas(servidor, new QueryGenerationOptions
            {
                IdConsulta = request.IdConsulta,
                IdCartera = request.IdCartera
            });

            var parametros = new Dapper.DynamicParameters();
            parametros.AddDynamicParams(subconsulta.Parameters);
            parametros.Add("IdCartera", request.IdCartera);
            parametros.Add("FechaDesde", request.FechaDesde.Date);
            parametros.Add("FechaHasta", request.FechaHasta.Date);

            string columnasCuenta = subconsulta.Columns.Count > 0
                ? ", " + string.Join(", ", subconsulta.Columns.Cast<string>().Select(c => $"CC.[{c.Replace("]", "]]", StringComparison.Ordinal)}]"))
                : string.Empty;

            var sql = new StringBuilder();
            sql.AppendLine("SELECT Z.*" + columnasCuenta);
            sql.AppendLine("FROM dbCollection.dbo.fn_CarteoDevuelto(@FechaDesde, @FechaHasta, @IdCartera) Z");
            if (!string.IsNullOrWhiteSpace(subconsulta.Sql))
                sql.AppendLine($"INNER JOIN ({subconsulta.Sql}) CC ON Z.Cuenta = CC.idCuenta");

            return await _dao.ConsultarCarteosAsync(servidor, sql.ToString(), parametros);
        }

        public async Task<CuentaCarteoResponseDto?> BuscarCuentaAsync(string servidor, int idCartera, string cuentaOrExpediente, bool esExpediente)
        {
            var cuenta = await _dao.BuscarCuentaAsync(servidor, idCartera, cuentaOrExpediente, esExpediente);

            if (cuenta == null) return null;

            var domicilios = await _dao.ObtenerDomiciliosAsync(servidor, idCartera, cuenta.IdCuenta);

            return new CuentaCarteoResponseDto
            {
                Cuenta = cuenta,
                Domicilios = domicilios.ToList()
            };
        }

        public async Task<bool> GuardarCarteoManualAsync(string servidor, GuardarCarteoManualRequestDto request, ClaimsPrincipal user)
        {
            if (request.IdCartera <= 0)
                throw new ArgumentException("IdCartera es obligatorio y debe ser positivo.");
            if (string.IsNullOrWhiteSpace(request.IdCuenta))
                throw new ArgumentException("IdCuenta es obligatorio.");
            if (string.IsNullOrWhiteSpace(request.Domicilio) || string.IsNullOrWhiteSpace(request.CodigoPostal))
                throw new ArgumentException("Debe seleccionar un domicilio y su código postal.");
            if (request.IdRechazo <= 0)
                throw new ArgumentException("Debe seleccionar una causa de devolución válida.");
            if (request.FechaEnvio == default || request.FechaRechazo == default)
                throw new ArgumentException("Las fechas de envío y devolución son obligatorias.");
            if (request.FechaEnvio.Date > DateTime.Today || request.FechaRechazo.Date > DateTime.Today)
                throw new ArgumentException("Las fechas de envío y devolución no pueden ser futuras.");
            var fechaMinima = AccionamientosReportRules.ObtenerFechaMinima(request.IdCartera, DateTime.Today);
            if (request.FechaEnvio.Date < fechaMinima || request.FechaRechazo.Date < fechaMinima)
                throw new ArgumentException($"Las fechas de envío y devolución no pueden ser anteriores al mínimo de la cartera ({fechaMinima:dd/MM/yyyy}).");
            if (request.FechaRechazo < request.FechaEnvio)
            {
                throw new ArgumentException("La fecha de devolución no puede ser menor a la fecha de envío.");
            }

            var cuenta = await _dao.BuscarCuentaAsync(servidor, request.IdCartera, request.IdCuenta, esExpediente: false);
            if (cuenta == null)
                throw new ArgumentException("La cuenta indicada no existe en la cartera seleccionada.");

            var domicilios = await _dao.ObtenerDomiciliosAsync(servidor, request.IdCartera, request.IdCuenta);
            if (!domicilios.Any(d => string.Equals(d.Domicilio, request.Domicilio, StringComparison.Ordinal) &&
                                     string.Equals(d.CodigoPostal, request.CodigoPostal, StringComparison.Ordinal)))
                throw new ArgumentException("El domicilio y código postal no corresponden a la cuenta seleccionada.");

            if (!await _dao.ExisteCausaDevolucionAsync(servidor, request.IdRechazo))
                throw new ArgumentException("La causa de devolución no pertenece al catálogo 30.");

            var idEjecutivoClaim = user.FindFirst("idEjecutivo")?.Value;
            if (!int.TryParse(idEjecutivoClaim, out int idEjecutivo))
                throw new UnauthorizedAccessException("No se pudo identificar al ejecutivo.");

            return await _dao.InsertarCarteoManualAsync(servidor, request, idEjecutivo);
        }

        public async Task<CargaCarteoResponseDto> ProcesarCargaMasivaAsync(string servidor, CargaCarteoRequestDto request, ClaimsPrincipal user)
        {
            var idEjecutivoClaim = user.FindFirst("idEjecutivo")?.Value;
            if (!int.TryParse(idEjecutivoClaim, out int idEjecutivo))
                throw new UnauthorizedAccessException("No se pudo identificar al ejecutivo.");

            // 1. Leer Excel
            DataTable datosExcel;
            using (var stream = request.ArchivoExcel.OpenReadStream())
            {
                System.Text.Encoding.RegisterProvider(System.Text.CodePagesEncodingProvider.Instance);
                using var reader = ExcelReaderFactory.CreateReader(stream);
                var conf = new ExcelDataSetConfiguration { ConfigureDataTable = _ => new ExcelDataTableConfiguration { UseHeaderRow = true } }; // Asumimos headers
                var ds = reader.AsDataSet(conf);
                if (ds.Tables.Count == 0) throw new ArgumentException("El archivo está vacío.");
                datosExcel = ds.Tables[0];
            }

            // frmCapturaCarteoDevuelto.MuestraVistaPrevia exige exactamente
            // Columnas=9. Bulk copy es posicional, así que también se rechazan
            // columnas extra para evitar desplazar/cargar campos inesperados.
            if (datosExcel.Columns.Count != 9)
                throw new ArgumentException($"El archivo debe contener exactamente 9 columnas; se recibieron {datosExcel.Columns.Count}.");


            // 2. Crear Tabla Temporal
            string nombreTablaTemp = $"Temp.Carteo_{idEjecutivo}";
            await _dao.CrearTablaTemporalAsync(servidor, idEjecutivo);

            // 3. Bulk Insert
            await _dao.RealizarBulkCopyAsync(servidor, datosExcel, nombreTablaTemp);

            // 4. Procesar
            var errores = await _dao.ProcesarCargaAsync(servidor, idEjecutivo, request.IdCartera, request.Selector);

            // 5. Respuesta
            int totalLeidos = datosExcel.Rows.Count;
            int totalErrores = errores.Count();
            int totalInsertados = totalLeidos - totalErrores;

            return new CargaCarteoResponseDto
            {
                TotalRegistrosLeidos = totalLeidos,
                TotalRegistrosInsertados = totalInsertados,
                Mensaje = totalInsertados > 0 ? "Carga finalizada." : "No se cargaron registros.",
                Errores = errores
            };
        }
    }
}
