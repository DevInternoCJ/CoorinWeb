using CoorinWeb.Loki.Common;
using CoorinWeb.Loki.Global;
using CoorinWeb.Loki.Mark.Auth.DAOs;
using Dapper;
using Loki.DTOs.GeneralesDTOs;
using Loki.DTOs.Global;
using Loki.Global;
using Loki.Mark.Consulta.Cuenta.Services;
using Loki.Mark.Consulta.Generales.Interfaces;
using System.Collections;
using System.Data;
using System.Text.RegularExpressions;
using static CoorinWeb.Loki.Global.AccionamientosQueryHelper;
using Loki.Global.DAOs;

namespace Loki.Mark.Consulta.Generales.DAOs
{
    public class GeneralesDao : IGeneralesDao
    {
        // Desde este volumen el Detalle se entrega como archivo: el navegador no puede armarlo.
        private const int FilasParaExcelEnServidor = 100_000;
        private const int FilasPorPestana = 250_000;
        // Filas que acompañan al archivo para revisarlas en pantalla.
        private const int FilasVistaPrevia = 50_000;
        private static readonly TimeSpan VigenciaExcel = TimeSpan.FromHours(24);

        private static readonly string[] ConceptosGeneralesLegacy =
        {
            "Teléfonos", "Gestiones", "Negociaciones", "Seguimientos", "Chats"
        };

        private static readonly Dictionary<string, HashSet<string>> CamposGeneralesLegacy = new(StringComparer.Ordinal)
        {
            ["Teléfonos"] = new(StringComparer.Ordinal)
            {
                "Telefonía", "Clase", "Origen", "Confirmado", "EntidadFederativa", "HusoHorario",
                "Teléfono", "# SinContacto", "# Desconocidos", "# Conocidos", "# Titulares", "Municipio",
                "# Descolgaron_ViciDial", "# Intentos_ViciDial", "Extensión", "ÚltimaMarcación",
                "Calificacion", "EstatusNegociación", "Ranking"
            },
            ["Gestiones"] = new(StringComparer.Ordinal)
            {
                "Contacto", "Situación", "Sucursal", "Modo", "Acercamiento", "Parentesco", "CausaNoPago",
                "Fecha", "Hora", "Duración", "TiempoEnCuenta", "NombreContacto", "Usuario", "Teléfono",
                "Extensión", "Comentario"
            },
            ["Negociaciones"] = new(StringComparer.Ordinal)
            {
                "Estado", "Herramienta", "FechaCreación", "Hora", "Usuario", "Validador", "MontoNegociado",
                "Plazos", "Fecha_Plazo", "FechaAcordada", "FechaFinNegociación", "CartaConvenio", "Correo",
                "Pagos", "MontoPagado", "SaldoNegociación", "TipoNegociación", "Modo", "NúmeroTelefónico", "Folio"
            },
            ["Seguimientos"] = new(StringComparer.Ordinal)
            {
                "FechaCreación", "HoraCreación", "Usuario", "FechaSeguimiento", "HoraSeguimiento", "Teléfono",
                "Recordatorio", "Realizado"
            },
            ["Chats"] = new(StringComparer.Ordinal)
            {
                "Salida", "Contacto", "Etapa", "Situación", "Parentesco", "CausaNoPago", "Sucursal", "Fecha",
                "Hora", "Duración", "Usuario", "Teléfono", "Comentario"
            }
        };

        private static readonly Dictionary<string, HashSet<string>> CamposCatalogoLegacy = new(StringComparer.Ordinal)
        {
            ["Teléfonos"] = new(StringComparer.Ordinal) { "Clase", "Telefonía", "Origen", "Confirmado", "Municipio" },
            ["Gestiones"] = new(StringComparer.Ordinal) { "Contacto", "Situación", "Sucursal", "Modo", "Acercamiento", "Parentesco", "CausaNoPago" },
            ["Negociaciones"] = new(StringComparer.Ordinal) { "Estado", "Herramienta", "CartaConvenio", "TipoNegociación", "Modo", "NúmeroTelefónico", "Folio" },
            ["Seguimientos"] = new(StringComparer.Ordinal) { "Recordatorio", "Realizado" },
            ["Chats"] = new(StringComparer.Ordinal) { "Salida", "Contacto", "Etapa", "Situación", "Parentesco", "CausaNoPago", "Sucursal" }
        };

        private readonly IDbContextFactory _dbContFactory;
        private readonly DaoBase _daoBase;
        private readonly EjecutivoDao _ejecutivoDao;
        private readonly AccionamientosQueryHelper _accionamientosQueryHelper;
        private readonly IConsultaConfigDAO _consultaConfigDAO;

        public GeneralesDao(
            IDbContextFactory dbContFactory,
            DaoBase daoBase,
            EjecutivoDao ejecutivoDao,
            AccionamientosQueryHelper accionamientosQueryHelper,
            IConsultaConfigDAO consultaConfigDAO)
        {
            _dbContFactory = dbContFactory;
            _daoBase = daoBase;
            _ejecutivoDao = ejecutivoDao;
            _accionamientosQueryHelper = accionamientosQueryHelper;
            _consultaConfigDAO = consultaConfigDAO;
        }

        public async Task<SearchResultDto> RealizaBusqueda(
            int idProducto,
            int idCartera,
            string servidor,
            int tipoResultado,
            int jerarquia,
            int idEjecutivo,
            int? idConsulta = null,
            IEnumerable<ParameterDto>? parametrosExtra = null,
            IEnumerable<AgruparDTO>? agruparExtra = null,
            DateTime? desdeFecha = null)
        {
            try
            {
                var modoResultado = DeterminarModoDeResultado(tipoResultado);
                var query = await PrepararQueryAsync(
                    servidor, idCartera, modoResultado, idEjecutivo, idConsulta,
                    parametrosExtra, agruparExtra, desdeFecha);

                // Aplicar enmascaramiento según jerarquía si es detalle
                LogJerarquiaEnmascaramiento(jerarquia, modoResultado);
                if (modoResultado == Resultado.Detalle && jerarquia < 3)
                    query = AplicarEnmascaramientoCuenta(query, idCartera);

                Console.WriteLine(query);
                query = $"WAITFOR DELAY '00:00:00'; USE dbCollection; SET DATEFORMAT YMD;\r\n{query}";                var tblCuentas = await EjecutarConsultaAsync(servidor, query);
                var totalFilasConsulta = tblCuentas.Rows.Count;

                if (modoResultado is Resultado.Contar or Resultado.ContarCuentas or Resultado.Cuentas)
                {
                    // frmGenerales en cualquier salida agregada calcula el
                    // porcentaje de la primera columna y agrega la fila total.
                    if (tblCuentas.Columns.Count > 0)
                    {
                        var columnaConteo = tblCuentas.Columns[0].ColumnName;
                        BusquedasService.Funciones.ColumnaPorcentaje(ref tblCuentas, columnaConteo);
                    }

                    BusquedasService.Funciones.FilaTotales(ref tblCuentas);
                }

                if (modoResultado == Resultado.Detalle && totalFilasConsulta > FilasParaExcelEnServidor)
                {
                    var excel = await Task.Run(() => GenerarExcelDetalle(tblCuentas, idCartera, jerarquia, servidor, idEjecutivo));
                    if (excel is { } archivo)
                    {
                        return new SearchResultDto
                        {
                            Mensaje = archivo.Pestanas > 1
                                ? $"Búsqueda terminada. El Excel tiene {archivo.Pestanas} pestañas"
                                : "Búsqueda terminada",
                            EsError = false,
                            TotalFilasEncontradas = totalFilasConsulta,
                            RutaDescargaExcel = archivo.Ruta,
                            Datos = ConvertirTablaRespuesta(tblCuentas, idCartera, jerarquia, FilasVistaPrevia)
                        };
                    }
                }

                return new SearchResultDto
                {
                    Mensaje = "Búsqueda terminada",
                    EsError = false,
                    TotalFilasEncontradas = totalFilasConsulta,
                    Datos = ConvertirTablaRespuesta(tblCuentas, idCartera, jerarquia)
                };
            }
            catch (Exception ex)
            {
                return CrearResultadoError($"Error al realizar la búsqueda: {ex.Message}");
            }
        }

        public static bool EsConceptoGenerales(string? concepto) =>
            ConceptosGeneralesLegacy.Contains(concepto?.Trim(), StringComparer.OrdinalIgnoreCase);

        /// <summary>Genera el texto que Legacy envía a CargaFilasConsulta desde frmGenerales.</summary>
        public async Task<string> GenerarQueryFilasTrabajoAsync(
            int idCartera, string servidor, int idEjecutivo, int? idConsulta,
            IEnumerable<ParameterDto>? parametrosExtra, IEnumerable<AgruparDTO>? agruparExtra, DateTime? desdeFecha)
        {
            var query = await PrepararQueryAsync(
                servidor, idCartera, Resultado.FilaDeTrabajo, idEjecutivo, idConsulta,
                parametrosExtra, agruparExtra, desdeFecha);
            return $"SET DATEFORMAT YMD;\r\n{query}";
        }

        private async Task<string> PrepararQueryAsync(
            string servidor, int idCartera, Resultado modoResultado, int idEjecutivo, int? idConsulta,
            IEnumerable<ParameterDto>? parametrosExtra, IEnumerable<AgruparDTO>? agruparExtra, DateTime? desdeFecha)
        {
            var parametros = parametrosExtra?.ToList() ?? new List<ParameterDto>();
            var agrupaciones = agruparExtra?.ToList() ?? new List<AgruparDTO>();
            ConsultaConfigDto? configuracion = null;

            if (idConsulta.GetValueOrDefault() > 0)
            {
                configuracion = await _consultaConfigDAO.GetConsultaConfigAsync(servidor, idConsulta!.Value, idCartera)
                    ?? throw new ArgumentException($"La consulta {idConsulta.Value} no está disponible para la cartera {idCartera}.");
            }

            await ConsultaGenerador.CargarDesdeBDAsync(_dbContFactory, servidor);

            var (tblParametros, tblAgrupar, fechaDesde) = InicializarTablas(idCartera, idConsulta, desdeFecha);
            var fechaMinima = AccionamientosReportRules.ObtenerFechaMinima(idCartera, DateTime.Today);
            if (fechaDesde.Date < fechaMinima)
                throw new ArgumentException($"DesdeFecha no puede ser anterior al mínimo de la cartera ({fechaMinima:dd/MM/yyyy}).");

            if (configuracion != null)
                idConsulta = AplicarConsultaBase(configuracion, parametros, agrupaciones, idConsulta!.Value);

            var errorValidacion = ProcesarYValidarParametros(parametros, tblParametros);
            if (!string.IsNullOrEmpty(errorValidacion))
                throw new ArgumentException($"Error en validación de parámetros: {errorValidacion}");

            ProcesarAgrupacionesExtra(agrupaciones, tblAgrupar);
            var conceptoPrincipal = DeterminarConceptoPrincipal(parametros, agrupaciones);

            // 0 (y la ausencia de consulta) limita a los ejecutivos propios; -1 no limita.
            return await new ConsultaGenerador(_dbContFactory).QueryGeneral(
                servidor, idCartera, conceptoPrincipal, tblParametros, tblAgrupar,
                modoResultado, fechaDesde, idEjecutivo, idConsulta ?? 0);
        }

        /// <summary>
        /// Una consulta guardada de cuentas se aplica como subconsulta, así que sus filtros no deben
        /// repetirse como filtros de Generales. Una guardada desde Generales no tiene subconsulta:
        /// sus filtros son los que envía el cliente.
        /// </summary>
        private static int AplicarConsultaBase(
            ConsultaConfigDto configuracion, List<ParameterDto> parametros, List<AgruparDTO> agrupaciones, int idConsulta)
        {
            var conceptosGuardados = configuracion.Parametros.Select(p => p.Concepto)
                .Concat(configuracion.Agrupaciones.Select(a => a.Concepto)).ToList();
            if (conceptosGuardados.Count > 0 && conceptosGuardados.All(EsConceptoGenerales))
                return -1;

            var enviados = parametros.Where(p => !EsConceptoGenerales(p.Concepto)).ToList();
            var gruposEnviados = agrupaciones.Where(a => !EsConceptoGenerales(a.Concepto)).ToList();
            if (enviados.Count == 0 && gruposEnviados.Count == 0)
                return idConsulta;

            // Legacy guarda los IDs sin signo y deja el ≠ en Valores; la web manda "<>1012,<>1015".
            static string Compactar(string? valores, string? parametros)
            {
                var expresion = string.IsNullOrWhiteSpace(parametros) || parametros.Trim().Equals("AND", StringComparison.OrdinalIgnoreCase)
                    ? valores : parametros;
                static string Limpiar(string? texto) => Regex.Replace(texto ?? "", @"[\s']+", "")
                    .Replace("≠", "<>").Replace("≤", "<=").Replace("≥", ">=");
                static string Signo(string texto) => Regex.Match(texto, "^(<>|<=|>=|<|>|=)").Value;

                var signoBase = Signo(Limpiar(valores));
                if (signoBase == "") signoBase = "=";
                return string.Join(",", Limpiar(expresion).Split(',')
                    .Select(parte => Signo(parte) == "" ? signoBase + parte : parte));
            }
            bool sinCambios =
                enviados.Count == configuracion.Parametros.Count &&
                gruposEnviados.Count == configuracion.Agrupaciones.Count &&
                enviados.All(e => configuracion.Parametros.Any(g =>
                    g.Concepto == e.Concepto && g.Campo == e.Campo &&
                    Compactar(g.Valores, g.Parametros) == Compactar(e.Valores, e.Parámetros))) &&
                gruposEnviados.All(e => configuracion.Agrupaciones.Any(g =>
                    g.Concepto == e.Concepto && g.Campo == e.Campo));
            if (!sinCambios)
                throw new ArgumentException("Los filtros de cuentas no coinciden con la consulta guardada. Guarde los cambios de la consulta antes de usarla en Consultas Generales.");

            parametros.RemoveAll(p => !EsConceptoGenerales(p.Concepto));
            agrupaciones.RemoveAll(a => !EsConceptoGenerales(a.Concepto));
            return idConsulta;
        }

        #region Métodos de Inicialización
        private (DataTable tblParametros, DataTable tblAgrupar, DateTime fechaDesde) InicializarTablas(
            int idCartera, int? idConsulta, DateTime? desdeFecha)
        {
            var tblParametros = CrearTablaParametros();
            var tblAgrupar = CrearTablaAgrupar();
            var fechaDesde = desdeFecha ?? DateTime.Today.AddMonths(-1);

            // Legacy usa -1 cuando no se selecciona una consulta guardada;
            // 0 también es un registro sintético de la lista, no un ID válido.
            if (idConsulta.GetValueOrDefault() > 0)
                AplicarConsultaGuardada(idConsulta.Value, ref idCartera, ref fechaDesde, desdeFecha.HasValue);


            return (tblParametros, tblAgrupar, fechaDesde);
        }

        private static DataTable CrearTablaParametros()
        {
            var tabla = new DataTable();
            tabla.Columns.Add("Concepto");
            tabla.Columns.Add("Campo");
            tabla.Columns.Add("Valores");
            tabla.Columns.Add("Parámetros");
            tabla.Columns.Add("Dato");
            return tabla;
        }

        private static DataTable CrearTablaAgrupar()
        {
            var tabla = new DataTable();
            tabla.Columns.Add("Campo");
            tabla.Columns.Add("Concepto");
            return tabla;
        }
        #endregion

        #region Métodos de Procesamiento de Parámetros
        private string ProcesarYValidarParametros(IEnumerable<ParameterDto>? parametrosExtra, DataTable tblParametros)
        {
            if (parametrosExtra == null) return null;

            foreach (var parametro in parametrosExtra)
            {
                ValidarCampoGenerales(parametro.Concepto, parametro.Campo);
                foreach (var (simbolo, valor) in SepararExpresiones(parametro))
                {
                    var error = ValidarYAgregarParametro(
                        parametro.Concepto, parametro.Campo, simbolo, valor, valor, tblParametros);

                    if (!string.IsNullOrEmpty(error))
                        return error;
                }
            }
            return null;
        }

        private (string simbolo, string valor) ExtraerSimboloYValor(string valores)
        {
            if (string.IsNullOrEmpty(valores))
                return ("=", "");

            valores = valores.Trim();
            var simbolos = new[] { "<>", "!=", "<=", ">=", "≠", "≤", "≥", ">", "<", "=" };
            var simboloEncontrado = simbolos.FirstOrDefault(s => valores.StartsWith(s, StringComparison.Ordinal));
            if (simboloEncontrado == null)
                return ("=", valores);

            var simboloCanonico = simboloEncontrado switch
            {
                "<>" or "!=" => "≠",
                "<=" => "≤",
                ">=" => "≥",
                _ => simboloEncontrado
            };
            return (simboloCanonico, valores.Substring(simboloEncontrado.Length).Trim());
        }

        private static readonly Regex SeparadorExpresiones =
            new(@",(?=\s*(?:<|>|=|!=|≠|≤|≥))", RegexOptions.CultureInvariant);

        /// <summary>
        /// Convierte el filtro recibido en condiciones individuales. Acepta tanto la expresión con signo
        /// en ambos campos ("=2301,=2302") como el formato Legacy (etiqueta en Valores, IDs en Parámetros).
        /// </summary>
        private List<(string simbolo, string valor)> SepararExpresiones(ParameterDto parametro)
        {
            bool esCatalogo = CamposCatalogoLegacy[ResolverConceptoLegacy(parametro.Concepto)].Contains(parametro.Campo);
            if (!esCatalogo)
                return SeparadorExpresiones.Split(parametro.Valores ?? "").Select(ExtraerSimboloYValor).ToList();

            var ids = parametro.Parámetros?.Trim();
            if (string.IsNullOrEmpty(ids) || ids.Equals("AND", StringComparison.OrdinalIgnoreCase))
                ids = parametro.Valores ?? "";

            // Sin signo en los IDs, el operador es el que acompaña a la etiqueta.
            var simboloEtiqueta = ExtraerSimboloYValor(parametro.Valores).simbolo;
            string[] partes = parametro.Campo == "Municipio"
                ? ids.Split("','").SelectMany(parte => SeparadorExpresiones.Split(parte)).ToArray()
                : ids.Split(',');

            return partes.Select(parte =>
            {
                var (simbolo, id) = ExtraerSimboloYValor(parte);
                bool traeSimbolo = id.Length != parte.Trim().Length;
                ValidarIdentificadorCatalogo(parametro.Concepto, parametro.Campo, id);
                return (traeSimbolo ? simbolo : simboloEtiqueta, id);
            }).ToList();
        }

        private string ValidarYAgregarParametro(string concepto, string campo, string simbolo,
            string valor, string id, DataTable tblParametros)
        {
            valor = valor?.Replace("'", "") ?? "";
            var signos = ConvertirSimboloASigno(simbolo);
            var drFila = ObtenerOCrearFilaParametro(concepto, campo, tblParametros);

            // Validaciones de consistencia de símbolos
            var errorValidacion = ValidarConsistenciaSimbolos(drFila, signos, simbolo);
            if (!string.IsNullOrEmpty(errorValidacion))
                return errorValidacion;

            // Validaciones específicas por concepto
            var error = concepto?.ToLower() switch
            {
                "teléfonos" => ValidarParametroTelefonos(campo, simbolo, valor, id, signos, drFila),
                "gestiones" => ValidarParametroGestiones(campo, simbolo, valor, id, signos, drFila),
                "negociaciones" => ValidarParametroNegociaciones(campo, simbolo, valor, id, signos, drFila),
                "seguimientos" => ValidarParametroSeguimientos(campo, simbolo, valor, id, signos, drFila),
                "chats" => ValidarParametroChats(campo, simbolo, valor, id, signos, drFila),
                _ => ValidarParametroGeneral(campo, simbolo, valor, id, signos, drFila)
            };
            if (!string.IsNullOrEmpty(error))
                return error;

            // Las listas se aplican con IN / NOT IN (o LIKE): un rango se perdería sin avisar.
            return drFila["Dato"].ToString() == "list" && simbolo != "=" && simbolo != "≠"
                ? $"El campo '{campo}' solo admite los operadores = y ≠."
                : null;
        }

        private string ValidarConsistenciaSimbolos(DataRow drFila, string signos, string simbolo)
        {
            var parametros = drFila["Parámetros"].ToString();
            var valores = drFila["Valores"].ToString();

            if (parametros.Contains(">") && (signos == "=" || signos.StartsWith(">")))
                return "Solo puede asignar una desigualdad en el otro sentido <.";

            if (parametros.Contains("<") && (signos == "=" || signos.StartsWith("<")))
                return "Solo puede asignar una desigualdad en el otro sentido >.";

            if (valores.Contains("≠") && simbolo != "≠")
                return "Ya tiene un signo ≠, solo puede agregar más parámetros de ≠.";

            if (valores.Contains("=") && simbolo != "=")
                return "Ya tiene un signo =, solo puede agregar más parámetros de =.";

            return null;
        }

        private DataRow ObtenerOCrearFilaParametro(string concepto, string campo, DataTable tblParametros)
        {
            var filaExistente = tblParametros.AsEnumerable()
                .FirstOrDefault(r => r["Concepto"].ToString() == concepto && r["Campo"].ToString() == campo);

            return filaExistente ?? tblParametros.Rows.Add(concepto, campo, "", "", "");
        }
        #endregion

        #region Validadores por Concepto
        private string ValidarParametroTelefonos(string campo, string simbolo, string valor, string id, string signos, DataRow drFila)
        {
            return campo?.ToLower() switch
            {
                "teléfono" => ValidarTelefono(campo, simbolo, valor, drFila),
                "entidadfederativa" => ValidarEntidadFederativa(campo, simbolo, valor, drFila),
                "clase" or "telefonía" or "origen" or "confirmado" or "municipio"
                    => ValidarCampoCatalogo(campo, simbolo, valor, id, drFila),
                "extensión" => ValidarExtension(campo, simbolo, valor, drFila),
                "últimamarcación" => ValidarFecha(campo, simbolo, valor, signos, drFila, "date"),
                _ => ValidarNumeroEntero(campo, simbolo, valor, signos, drFila)
            };
        }

        private string ValidarParametroGestiones(string campo, string simbolo, string valor, string id, string signos, DataRow drFila)
        {
            return campo?.ToLower() switch
            {
                "fecha" => ValidarFecha(campo, simbolo, valor, signos, drFila, "date"),
                "hora" or "duración" or "tiempoencuenta" => ValidarTiempo(campo, simbolo, valor, signos, drFila),
                "usuario" => ValidarUsuario(campo, simbolo, valor, drFila),
                "teléfono" => ValidarTelefono(campo, simbolo, valor, drFila),
                "extensión" => ValidarExtension(campo, simbolo, valor, drFila),
                "comentario" or "nombrecontacto" => ValidarTextoBusqueda(campo, simbolo, valor, drFila),
                _ => ValidarCampoCatalogo(campo, simbolo, valor, id, drFila)
            };
        }

        private string ValidarParametroNegociaciones(string campo, string simbolo, string valor, string id, string signos, DataRow drFila)
        {
            return campo?.ToLower() switch
            {
                "fechacreación" or "fechaacordada" or "fechafinnegociación" or "fecha_plazo"
                    => ValidarFecha(campo, simbolo, valor, signos, drFila, "date"),
                "hora" => ValidarTiempo(campo, simbolo, valor, signos, drFila),
                "usuario" or "validador" => ValidarUsuario(campo, simbolo, valor, drFila),
                "correo" => ValidarCorreo(campo, simbolo, valor, drFila),
                "pagos" or "plazos" or "montonegociado" or "montopagado" or "saldonegociación"
                    => ValidarNumeroEntero(campo, simbolo, valor, signos, drFila),
                _ => ValidarCampoCatalogo(campo, simbolo, valor, id, drFila)
            };
        }

        private string ValidarParametroSeguimientos(string campo, string simbolo, string valor, string id, string signos, DataRow drFila)
        {
            return campo?.ToLower() switch
            {
                "fechacreación" or "fechaseguimiento" => ValidarFecha(campo, simbolo, valor, signos, drFila, "date"),
                "horacreación" or "horaseguimiento" => ValidarTiempo(campo, simbolo, valor, signos, drFila),
                "usuario" => ValidarUsuario(campo, simbolo, valor, drFila),
                "teléfono" => ValidarTelefono(campo, simbolo, valor, drFila),
                "recordatorio" or "realizado" => ValidarCampoCatalogo(campo, simbolo, valor, id, drFila),
                _ => ValidarCampoCatalogo(campo, simbolo, valor, id, drFila)
            };
        }

        private string ValidarParametroChats(string campo, string simbolo, string valor, string id, string signos, DataRow drFila)
        {
            return campo?.ToLower() switch
            {
                "fecha" => ValidarFecha(campo, simbolo, valor, signos, drFila, "date"),
                "hora" or "duración" => ValidarTiempo(campo, simbolo, valor, signos, drFila),
                "usuario" => ValidarUsuario(campo, simbolo, valor, drFila),
                "teléfono" => ValidarTelefono(campo, simbolo, valor, drFila),
                "extensión" => ValidarExtension(campo, simbolo, valor, drFila),
                "comentario" => ValidarTextoBusqueda(campo, simbolo, valor, drFila),
                "salida" => ValidarCampoCatalogo(campo, simbolo, valor, id, drFila),
                _ => ValidarCampoCatalogo(campo, simbolo, valor, id, drFila)
            };
        }

        private string ValidarParametroGeneral(string campo, string simbolo, string valor, string id, string signos, DataRow drFila)
        {
            if (drFila["Parámetros"].ToString().Contains(id))
                return "Ya estableció dicho parámetro.";

            ActualizarFilaParametro(drFila, $"{simbolo} {valor}", id, "list");
            return null;
        }

        // Métodos de validación específicos
        private string ValidarTelefono(string campo, string simbolo, string valor, DataRow drFila)
        {
            if (!long.TryParse(valor, out _) || valor.Trim().Length != 10 || valor.Contains("-"))
                return "El número telefónico debe ser a 10 dígitos.";

            return ValidarDuplicadoYActualizar(drFila, simbolo, $"\"{valor}\"", valor, "list");
        }

        private string ValidarUsuario(string campo, string simbolo, string valor, DataRow drFila)
        {
            if (valor.Trim().Length < 4 || valor.Trim().Length > 5 || !SonLetras(valor))
                return "El usuario debe de ser de 4 o 5 letras.";

            return ValidarDuplicadoYActualizar(drFila, simbolo, $"\"{valor.ToUpper()}\"", $"'{valor.ToUpper()}'", "list");
        }

        private string ValidarExtension(string campo, string simbolo, string valor, DataRow drFila)
        {
            if (!long.TryParse(valor, out _) || valor.Trim().Length > 5 || valor.Trim().Length < 3 || valor.Contains("-"))
                return "La extensión debe ser de 3 a 5 dígitos.";

            return ValidarDuplicadoYActualizar(drFila, simbolo, $"\"{valor}\"", long.Parse(valor).ToString(), "list");
        }

        private string ValidarCorreo(string campo, string simbolo, string valor, DataRow drFila)
        {
            return ValidarDuplicadoYActualizar(drFila, simbolo, $"\"{valor.ToUpper()}\"", $"'{valor.ToUpper()}'", "list");
        }

        private string ValidarFecha(string campo, string simbolo, string valor, string signos, DataRow drFila, string tipoDato)
        {
            if (!DateTime.TryParse(valor, out var dtFecha))
                return "Ingrese una fecha válida, de preferencia en formato (yyyy-mm-dd).";

            var valorFormateado = dtFecha.ToString("yyyy-MM-dd");
            return ValidarDuplicadoYActualizar(drFila, simbolo, valorFormateado, $"{signos}'{valorFormateado}'", tipoDato);
        }

        private string ValidarTiempo(string campo, string simbolo, string valor, string signos, DataRow drFila)
        {
            if (!TimeSpan.TryParse(valor, out var tsTiempo))
                return "El tiempo debe escribirse en formato de 24hrs (hh:mm:ss).";

            var valorFormateado = tsTiempo.ToString(@"hh\:mm\:ss");
            return ValidarDuplicadoYActualizar(drFila, simbolo, valorFormateado, $"{signos}'{valorFormateado}'", "time");
        }

        private string ValidarEntidadFederativa(string campo, string simbolo, string valor, DataRow drFila)
        {
            return ValidarDuplicadoYActualizar(drFila, simbolo, $"\"{valor.ToUpper()}\"", $"'{valor.ToUpper()}'", "list");
        }

        private string ValidarCampoCatalogo(string campo, string simbolo, string valor, string id, DataRow drFila)
        {
            var parametro = campo == "Municipio" ? $"'{id.Replace("'", "''")}'" : id;
            if (drFila["Parámetros"].ToString().Split(", ").Contains(parametro))
                return "Ya estableció dicho parámetro.";

            ActualizarFilaParametro(drFila, $"{simbolo} {valor}", parametro, "list");
            return null;
        }

        private string ValidarTextoBusqueda(string campo, string simbolo, string valor, DataRow drFila)
        {
            valor = valor.Trim('%');
            return ValidarDuplicadoYActualizar(drFila, simbolo, $"\"{valor}\"", $"'%{valor}%'", "list");
        }

        private string ValidarNumeroEntero(string campo, string simbolo, string valor, string signos, DataRow drFila)
        {
            if (!long.TryParse(valor, out var numero))
                return "Indique una cantidad de números enteros.";

            return ValidarDuplicadoYActualizar(drFila, simbolo, valor, $"{signos}{numero}", "int");
        }

        private string ValidarDuplicadoYActualizar(DataRow drFila, string simbolo, string valores, string parametros, string tipoDato)
        {
            if (drFila["Valores"].ToString() != "" && drFila["Valores"].ToString().ToLower().Contains(simbolo + valores.ToLower()))
                return "Ya estableció dicho parámetro.";

            ActualizarFilaParametro(drFila, $"{simbolo} {valores}", parametros, tipoDato);
            return null;
        }
        #endregion

        #region Métodos de Construcción y Ejecución de Query
        private void LogJerarquiaEnmascaramiento(int jerarquia, Resultado modoResultado)
        {
            Console.WriteLine($"   Aplicar enmascaramiento: {(modoResultado == Resultado.Detalle && jerarquia < 3 ? "SÍ" : "NO")}");

        }

        private string AplicarEnmascaramientoCuenta(string query, int idCartera)
        {

            var queryEnmascarado = idCartera == 1
                ? query.Replace("Z.idCuenta AS 'Cuenta'", "STUFF(STUFF(Z.idCuenta,1,2,'XX'),13, 2,'XX') [Cuenta]")
                : query.Replace("Z.idCuenta AS 'Cuenta'", "STUFF(Z.idCuenta,1,LEN(Z.idCuenta)-4,'XXX-XXX-') [Cuenta]");

            return queryEnmascarado;
        }
        #endregion

        #region Métodos de Utilidad
        private string ConvertirSimboloASigno(string simbolo) => simbolo switch
        {
            "≤" => "<=",
            "≥" => ">=",
            _ => simbolo
        };

        private void ActualizarFilaParametro(DataRow drFila, string valores, string parametros, string tipoDato)
        {
            var valoresActual = drFila["Valores"].ToString();
            var parametrosActual = drFila["Parámetros"].ToString();

            if (!string.IsNullOrEmpty(valoresActual))
            {
                drFila["Valores"] = $"{valoresActual}, {valores}";
                drFila["Parámetros"] = $"{parametrosActual}, {parametros}";
            }
            else
            {
                drFila["Valores"] = valores;
                drFila["Parámetros"] = parametros;
            }
            drFila["Dato"] = tipoDato;
        }

        private bool SonLetras(string texto) =>
            !string.IsNullOrEmpty(texto) && texto.All(char.IsLetter);

        private SearchResultDto CrearResultadoError(string mensaje) => new()
        {
            Mensaje = mensaje,
            EsError = true
        };
        #endregion

        #region Métodos de Respuesta y Conversión
        /// <summary>
        /// Guarda el Detalle en un Excel por pestañas para descargarlo con busquedas/download-excel.
        /// Devuelve null si no se pudo crear; entonces la respuesta lleva todas las filas, como antes.
        /// </summary>
        private (string Ruta, int Pestanas)? GenerarExcelDetalle(DataTable tabla, int idCartera, int jerarquia, string servidor, int idEjecutivo)
        {
            var carpeta = Path.Combine(Directory.GetCurrentDirectory(), "ExcelExports");
            var nombre = $"Generales_{Guid.NewGuid():N}.xlsx";
            var rutaArchivo = Path.Combine(carpeta, nombre);
            var rutaPropietario = rutaArchivo + ".owner";
            try
            {
                Directory.CreateDirectory(carpeta);
                BorrarExcelVencidos(carpeta);

                // El mismo enmascaramiento que la respuesta en pantalla.
                Func<DataColumn, object, object>? enmascarar = jerarquia < 3
                    ? (columna, valor) => columna.ColumnName.Equals("Cuenta", StringComparison.OrdinalIgnoreCase)
                        ? AplicarEnmascaramientoSiNecesario(valor, idCartera)
                        : valor
                    : null;

                var pestanas = ExcelPorPestanas.Exportar(tabla, rutaArchivo, "Detalle", FilasPorPestana, enmascarar);
                File.WriteAllText(rutaPropietario,
                    $"{servidor.Trim().ToLowerInvariant()}|{idEjecutivo.ToString(System.Globalization.CultureInfo.InvariantCulture)}");
                return ($"/api/busquedas/download-excel?filename={nombre}", pestanas);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"No se pudo generar el Excel del Detalle: {ex.Message}");
                BorrarSiSePuede(rutaArchivo);
                BorrarSiSePuede(rutaPropietario);
                return null;
            }
        }

        // Solo borra los archivos que genera este módulo (Generales_*).
        private static void BorrarExcelVencidos(string carpeta)
        {
            var limite = DateTime.UtcNow - VigenciaExcel;
            foreach (var archivo in Directory.EnumerateFiles(carpeta, "Generales_*"))
            {
                if (File.GetLastWriteTimeUtc(archivo) < limite) BorrarSiSePuede(archivo);
            }
        }

        private static void BorrarSiSePuede(string ruta)
        {
            try
            {
                File.Delete(ruta);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                // Puede estar en descarga; se intentará en la siguiente exportación.
            }
        }

        private List<Dictionary<string, object>> ConvertirTablaRespuesta(DataTable tabla, int idCartera, int jerarquia, int maximoFilas = int.MaxValue)
        {
            if (tabla == null || tabla.Rows.Count == 0)
                return new List<Dictionary<string, object>>();

            Console.WriteLine($"🔍 Procesando {tabla.Rows.Count} filas - Jerarquía: {jerarquia}");

            return tabla.Rows.Cast<DataRow>()
                .Take(maximoFilas)
                .Select(row => CrearDiccionarioFila(row, idCartera, jerarquia))
                .ToList();
        }

        private Dictionary<string, object> CrearDiccionarioFila(DataRow row, int idCartera, int jerarquia)
        {
            var dict = new Dictionary<string, object>();

            foreach (DataColumn col in row.Table.Columns)
            {
                var value = row[col];

                if (jerarquia < 3 && col.ColumnName.Equals("Cuenta", StringComparison.OrdinalIgnoreCase))
                    value = AplicarEnmascaramientoSiNecesario(value, idCartera);

                dict[col.ColumnName] = value == DBNull.Value ? null : value;
            }

            return dict;
        }

        private object AplicarEnmascaramientoSiNecesario(object value, int idCartera)
        {
            if (value == DBNull.Value || string.IsNullOrEmpty(value.ToString()))
                return value;

            var cuenta = value.ToString();

            // Si ya está enmascarada, no hacer nada
            if (cuenta.Contains("XXX") || cuenta.Contains("XX"))
                return cuenta;

            return EnmascararCuentaPorJerarquia(cuenta, idCartera);
        }

        private string EnmascararCuentaPorJerarquia(string cuenta, int idCartera)
        {
            if (string.IsNullOrEmpty(cuenta)) return cuenta;

            return idCartera == 1
                ? EnmascararCartera1(cuenta)
                : EnmascararOtrasCarteras(cuenta);
        }

        private string EnmascararCartera1(string cuenta)
        {
            if (cuenta.Length >= 13)
                return "XX" + cuenta.Substring(2, 11) + "XX";
            else if (cuenta.Length >= 2)
                return "XX" + cuenta.Substring(2);

            return cuenta;
        }

        private string EnmascararOtrasCarteras(string cuenta)
        {
            if (cuenta.Length > 4)
                return "XXX-XXX-" + cuenta.Substring(cuenta.Length - 4);

            return new string('X', Math.Max(0, cuenta.Length - 5)) + cuenta[^5..];
        }
        #endregion

        #region Métodos de Consulta y Agrupación
        private void AplicarConsultaGuardada(int idConsulta, ref int idCartera, ref DateTime fechaDesde, bool fechaDesdeEnviada)
        {
            var consultaRow = ConsultaGenerador.ObtenerConsulta(idConsulta);
            if (consultaRow == null)
                throw new Exception($"No se encontró la consulta con ID {idConsulta}");

            idCartera = Convert.ToInt32(consultaRow["idCartera"]);
            // Legacy usa el valor actual del control de fecha; la fecha guardada
            // solo es el valor inicial cuando el cliente no envía una explícita.
            if (!fechaDesdeEnviada && consultaRow["Desde"] != DBNull.Value)
                fechaDesde = Convert.ToDateTime(consultaRow["Desde"]);
        }

        private void ProcesarAgrupacionesExtra(IEnumerable<AgruparDTO>? agruparExtra, DataTable tblAgrupar)
        {
            if (agruparExtra == null) return;

            foreach (var agrupacion in agruparExtra)
            {
                ValidarCampoGenerales(agrupacion.Concepto, agrupacion.Campo);
                if (!AgrupacionExiste(tblAgrupar, agrupacion.Campo, agrupacion.Concepto))
                    tblAgrupar.Rows.Add(agrupacion.Campo, agrupacion.Concepto);
            }
        }

        private static void ValidarCampoGenerales(string? concepto, string? campo)
        {
            var conceptoCanonico = ResolverConceptoLegacy(concepto);
            if (string.IsNullOrWhiteSpace(campo) ||
                !CamposGeneralesLegacy[conceptoCanonico].Contains(campo))
            {
                throw new ArgumentException($"El campo '{campo}' no está disponible para el concepto '{conceptoCanonico}'.");
            }
        }

        private static void ValidarIdentificadorCatalogo(string? concepto, string? campo, string? identificadores)
        {
            if (string.IsNullOrWhiteSpace(concepto) || string.IsNullOrWhiteSpace(campo) ||
                !CamposCatalogoLegacy.TryGetValue(ResolverConceptoLegacy(concepto), out var camposCatalogo) ||
                !camposCatalogo.Contains(campo))
                return;

            if (string.Equals(campo, "Municipio", StringComparison.Ordinal))
            {
                // Legacy arma Z.Municipio IN ('{lista}'), concatenando los
                // municipios con "','" entre selecciones. Evitar comillas,
                // paréntesis y separadores SQL en el valor recibido.
                var municipios = identificadores?.Split(new[] { "','" }, StringSplitOptions.None) ?? Array.Empty<string>();
                if (municipios.Length == 0 || municipios.Any(municipio =>
                        string.IsNullOrWhiteSpace(municipio) ||
                        !Regex.IsMatch(municipio, @"^[\p{L}\p{N} .-]+$", RegexOptions.CultureInvariant)))
                    throw new ArgumentException("El municipio contiene caracteres no permitidos.");
                return;
            }

            if (string.IsNullOrWhiteSpace(identificadores) ||
                identificadores.Split(',').Any(id =>
                    !long.TryParse(id.Trim(), System.Globalization.NumberStyles.None,
                        System.Globalization.CultureInfo.InvariantCulture, out _)))
                throw new ArgumentException($"El identificador de catálogo para '{campo}' debe ser una lista de enteros no negativos.");
        }

        private static Resultado DeterminarModoDeResultado(int tipoResultado) => tipoResultado switch
        {
            2 => Resultado.Detalle,
            // frmGenerales.rdoCuentas usa ContarCuentas: COUNT(DISTINCT idCuenta).
            3 => Resultado.ContarCuentas,
            4 => Resultado.FilaDeTrabajo,
            _ => Resultado.Contar
        };

        private async Task<DataTable> EjecutarConsultaAsync(string servidor, string sql)
        {
            using var connection = _dbContFactory.GetSqlConnection(servidor, "Collection");
            await connection.OpenAsync();
            using var reader = await connection.ExecuteReaderAsync(sql);

            var tabla = new DataTable("Cuentas");
            tabla.Load(reader);
            return tabla;
        }

        private bool AgrupacionExiste(DataTable tblAgrupar, string campo, string concepto) =>
            tblAgrupar.AsEnumerable().Any(row =>
                row["Campo"].ToString() == campo &&
                row["Concepto"].ToString() == concepto);

        private string DeterminarConceptoPrincipal(IEnumerable<ParameterDto>? parametrosExtra, IEnumerable<AgruparDTO>? agruparExtra)
        {
            var conceptosSolicitados = (parametrosExtra ?? Enumerable.Empty<ParameterDto>())
                .Select(parametro => parametro.Concepto)
                .Concat((agruparExtra ?? Enumerable.Empty<AgruparDTO>())
                    .Select(agrupacion => agrupacion.Concepto))
                .ToList();

            var conceptoSolicitado = conceptosSolicitados.FirstOrDefault();

            // frmGenerales conserva Teléfonos como primer elemento seleccionado
            // cuando se inicializa/cambia la cartera. Nunca usar texto libre del
            // request como nombre de tabla en QueryGeneral.
            if (string.IsNullOrWhiteSpace(conceptoSolicitado))
                return ConceptosGeneralesLegacy[0];

            var conceptoPrincipal = ResolverConceptoLegacy(conceptoSolicitado);
            foreach (var concepto in conceptosSolicitados.Skip(1))
            {
                if (!string.Equals(ResolverConceptoLegacy(concepto), conceptoPrincipal, StringComparison.Ordinal))
                    throw new ArgumentException("Todos los filtros y agrupaciones deben pertenecer al mismo concepto de Consultas Generales.");
            }

            return conceptoPrincipal;
        }

        private static string ResolverConceptoLegacy(string? conceptoSolicitado)
        {
            if (string.IsNullOrWhiteSpace(conceptoSolicitado))
                throw new ArgumentException("Cada filtro y agrupación debe indicar un concepto válido.");

            return ConceptosGeneralesLegacy.FirstOrDefault(concepto =>
                       string.Equals(concepto, conceptoSolicitado.Trim(), StringComparison.OrdinalIgnoreCase))
                   ?? throw new ArgumentException(
                       $"El concepto '{conceptoSolicitado}' no está disponible en Consultas Generales.");
        }

        private void ProcesarParametrosExtra(IEnumerable<ParameterDto>? parametrosExtra, DataTable tblParametros)
        {
            if (parametrosExtra == null) return;

            foreach (var p in parametrosExtra)
            {
                ValidarParametro(p);
                string tipoDato = ObtenerTipoDato(p.Concepto, p.Campo, p.Dato);

                if (EsDuplicado(tblParametros, p))
                    continue;

                tblParametros.Rows.Add(p.Concepto, p.Campo, p.Valores, p.Parámetros, tipoDato);
            }
        }

        private void ValidarParametro(ParameterDto p)
        {
            if (string.IsNullOrWhiteSpace(p.Concepto))
                throw new Exception("El parámetro recibido no tiene 'Concepto'.");

            if (string.IsNullOrWhiteSpace(p.Campo))
                throw new Exception($"El parámetro del concepto '{p.Concepto}' no tiene 'Campo'.");

            if (string.IsNullOrWhiteSpace(p.Valores))
                throw new Exception($"El campo '{p.Campo}' del concepto '{p.Concepto}' no contiene valores.");

            string tipoDato = ObtenerTipoDato(p.Concepto, p.Campo, p.Dato);

            var tiposPermitidos = new[] { "int", "char", "string", "list", "date" };
            if (!tiposPermitidos.Contains(tipoDato))
                throw new Exception($"El tipo de dato '{tipoDato}' del campo '{p.Campo}' no es válido.");
        }

        private string ObtenerTipoDato(string concepto, string campo, string? datoFromRequest)
        {
            if (!string.IsNullOrEmpty(datoFromRequest))
                return datoFromRequest.ToLower();

            return concepto?.ToLower() switch
            {
                "teléfonos" => campo?.ToLower() switch
                {
                    "confirmado" or "clase" or "origen" or "telefonía" => "list",
                    "teléfono" or "número telefónico" or "númerotelefónico" => "char",
                    "extensión" or "idclase" or "idtelefonía" or "idorígen" or "confirmado" => "int",
                    _ => "string"
                },
                "cuenta" => campo?.ToLower() switch
                {
                    "situación" or "nivel" or "sucursal" or "causanopago" => "list",
                    "rfc" or "idcuenta" => "char",
                    "bloqueo" or "idcartera" => "int",
                    _ => "string"
                },
                "gestiones" or "negociaciones" or "seguimientos" or "chats" => campo?.ToLower() switch
                {
                    "fecha" or "fechacreación" or "fecha_insert" => "date",
                    "hora" or "horacreación" or "segundo_insert" => "string",
                    "duración" or "montonegociado" or "montopagado" => "int",
                    _ => "string"
                },
                "producto" => "char",
                "conteos" => "int",
                "fechas" => "date",
                _ => "string"
            };
        }

        private bool EsDuplicado(DataTable tblParametros, ParameterDto p) =>
            tblParametros.AsEnumerable().Any(r =>
                r["Concepto"].ToString() == p.Concepto &&
                r["Campo"].ToString() == p.Campo &&
                r["Valores"].ToString() == p.Valores);
        #endregion
    }
}
