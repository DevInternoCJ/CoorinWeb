using Dapper;
using Loki.DTOs.Global;
using Loki.DTOs.Informacion.PagosDTOs;
using Loki.Global.DAOs;
using System.Collections;
using System.Data;
using System.Text;
using System.Text.RegularExpressions;

namespace Loki.Global
{
	public class QueryGeneratorService : IQueryGeneratorService
	{
        private static readonly HashSet<string> AllowedOperators = new(StringComparer.OrdinalIgnoreCase)
		{
			"=", ">", "<", ">=", "<=", "<>", "!=", "IN", "NOT IN", "LIKE"
		};

		private static readonly HashSet<string> AllowedAccountFields = new(StringComparer.OrdinalIgnoreCase)
		{
			"Situación", "Nivel", "Sucursal", "CausaNoPago", "RFC", "Bloqueo"
		};

		private readonly IConsultaConfigDAO _configDAO; // <-- NUEVA DEPENDENCIA

		// Si el servicio necesitara dependencias (ej. para obtener catálogos de la BD),
		// se inyectarían en este constructor.
		public QueryGeneratorService(IConsultaConfigDAO configDAO)
		{
			_configDAO = configDAO; // <-- SE INYECTA
		}


		public async Task<SubQueryResult> GenerarQueryCuentas(string servidor, QueryGenerationOptions options)
		{
			// Si idConsulta es 0, replicamos el comportamiento original: no se genera subconsulta.
			if (options.IdConsulta == 0)
			{
				// Devolvemos un resultado vacío. Los servicios que lo consumen
				// ya están diseñados para no añadir el INNER JOIN si el SQL está vacío.
				return new SubQueryResult();
			}

			var tblParámetros = CrearTablaParametros();
			var tblAgrupar = CrearTablaAgrupar();

			var (dtDesde, idProducto) = await LlenaParametrosConsultaAsync(servidor, options.IdConsulta, options.IdCartera, tblParámetros, tblAgrupar);

			var parametros = new DynamicParameters();
			var columnas = new ArrayList();

			// CORRECCIÓN: El SELECT ahora incluye idCartera como en el original.
			var selectBuilder = new StringBuilder(" C.idCartera, C.idCuenta");
			var fromBuilder = new StringBuilder(" FROM dbCollection..Cuentas C WITH (NOLOCK) ");
			var whereBuilder = new StringBuilder(" WHERE C.CuentaActiva = 1 AND C.idCartera = @IdCartera ");
			var groupByBuilder = new StringBuilder(); // Este lo usaremos condicionalmente

			parametros.Add("IdCartera", options.IdCartera);
			// Conteos de consultas guardadas usan la fecha Desde de su configuración.
			// Se separa del parámetro Desde que usan las funciones principales de
			// Información para que no colisionen al combinar ambas consultas.
			parametros.Add("DesdeConsulta", dtDesde);

			// CORRECCIÓN: Añadimos el filtro por idProducto si existes
			if (idProducto != null)
			{
				whereBuilder.Append(" AND C.idProducto = @IdProducto ");
				parametros.Add("IdProducto", idProducto);
			}

			AplicarFiltros(tblParámetros, fromBuilder, whereBuilder, parametros, options, dtDesde, idProducto);
			AplicarAgrupaciones(tblAgrupar, selectBuilder, fromBuilder, groupByBuilder, columnas, parametros, options, dtDesde, idProducto); ;

			// CORRECCIÓN: El GROUP BY solo se aplica si no es una consulta de 'Cuentas'
			// Para QueryPagos, options.Resultado será 'Agrupado', pero la lógica original no agrupa la subconsulta.
			// La consulta original NUNCA agrupa en este subquery, así que eliminamos el GROUP BY.
			string finalGroupBy = ""; // <--- Se elimina el GROUP BY

			string sqlFinal = $"SELECT {selectBuilder} {fromBuilder} {whereBuilder} {finalGroupBy}";

			return new SubQueryResult
			{
				Sql = sqlFinal,
				Parameters = parametros,
				Columns = columnas
			};
		}



		#region Métodos Privados de Construcción de Query


		// Dentro de QueryGeneratorService.cs

		private void AplicarFiltros(DataTable tblParámetros, StringBuilder fromBuilder, StringBuilder whereBuilder,
			DynamicParameters parametros, QueryGenerationOptions options, DateTime desde, int? idProducto)
		{
			int paramIndex = 0;
			foreach (DataRow drFila in tblParámetros.Rows)
			{
				string concepto = drFila["Concepto"].ToString();
				string campo = drFila["Campo"].ToString();
				string valoresMostrados = drFila["Valores"].ToString();
				string valores = drFila["Parámetros"].ToString(); // Contiene operadores y valores (ej. ">= 1", "'val1','val2'")
				if (EsExpresionVacia(valores)) valores = valoresMostrados;
				string datoTipo = drFila["Dato"].ToString();
				if (string.IsNullOrWhiteSpace(concepto) || string.IsNullOrWhiteSpace(campo) || string.IsNullOrWhiteSpace(valores))
					throw new ArgumentException("La configuración de consulta contiene un filtro sin concepto, campo o valor.");
				bool esLista = concepto == "Cuenta" || (concepto == "Producto" && datoTipo == "char");
				var (negado, listaValores) = esLista
					? LeerLista(campo, valores, valoresMostrados)
					: (false, Array.Empty<string>());
				string sNot = negado ? "NOT" : "";

				// --- Estandarización de Parámetros ---
				string dapperParamName = $"p{paramIndex++}"; // Nombre limpio para Dapper (ej. "p0")
				string sqlParamName = $"@{dapperParamName}"; // Nombre para el SQL (ej. "@p0")
					// En campos numéricos/fecha/conteos, ≠ debe conservarse como el
					// operador SQL <>; quitarlo convertía la condición en igualdad.
					var listaValoresConOperador = ExpresionComparacion(valores, valoresMostrados).Replace("≠", "<>", StringComparison.Ordinal).Split(',');
				// --- Fin Estandarización ---

				// if (!EsNombreDeColumnaValido(campo)) continue; // Validación

					switch (concepto)
				{
					case "Cuenta":
						ValidarCampoCuenta(campo);
						// --- Lógica de "Nivel" ---
						if (campo.Equals("Nivel", StringComparison.OrdinalIgnoreCase))
						{
							if (!fromBuilder.ToString().Contains("RelacionesCatálogos R"))
								fromBuilder.Append("\t INNER JOIN dbCollection..RelacionesCatálogos R ON C.idSituación = R.idValor1 \r\n");
							if (!fromBuilder.ToString().Contains("ValoresCatálogo Nivel"))
								fromBuilder.Append("\t INNER JOIN dbCollection..ValoresCatálogo Nivel ON R.idValor2 = Nivel.idValor \r\n");

							whereBuilder.Append($" AND R.idValor2 {sNot} IN {sqlParamName} ");
							whereBuilder.Append("\t AND Nivel.idCatálogo = 4 \r\n");
							parametros.Add(dapperParamName, listaValores);
						}
						// --- Fin Lógica de "Nivel" ---
						else if (campo.Equals("RFC", StringComparison.OrdinalIgnoreCase))
						{
							// El original formateaba los strings, la versión Dapper es más segura
							whereBuilder.Append($" AND RTRIM(LTRIM(C.RFC)) {sNot} IN {sqlParamName} ");
							parametros.Add(dapperParamName, listaValores);
						}
                        else if (campo.Equals("Bloqueo", StringComparison.OrdinalIgnoreCase))
						{
                            whereBuilder.Append($" AND C.[{EscapeSqlIdentifier(ValidarIdentificador(campo))}] {sNot} IN {sqlParamName} ");
							parametros.Add(dapperParamName, listaValores);
						}
						else
						{
                            whereBuilder.Append($" AND C.[id{EscapeSqlIdentifier(ValidarIdentificador(campo))}] {sNot} IN {sqlParamName} ");
							parametros.Add(dapperParamName, listaValores);
						}
						break;

					case "Producto":
						if (idProducto == null && !fromBuilder.ToString().Contains("Y.Cartera_"))
							fromBuilder.Append($"\t INNER JOIN dbCollection.Y.Cartera_{options.IdCartera} Y WITH (NOLOCK) ON C.idCuenta = Y.idcuenta \r\n");
						if (idProducto != null && !fromBuilder.ToString().Contains("Y.Producto_"))
							fromBuilder.Append($"\t INNER JOIN dbCollection.Y.Producto_{idProducto} Y WITH (NOLOCK) ON C.idCuenta = Y.idcuenta \r\n");

						if (datoTipo == "char")
						{
                            campo = ValidarIdentificador(campo);
                            whereBuilder.Append($"\t AND ISNULL(Y.[{EscapeSqlIdentifier(campo)}], '') {sNot} IN {sqlParamName} \r\n");
							parametros.Add(dapperParamName, listaValores);
						}
						else if (datoTipo == "int")
						{
							foreach (var valorOp in listaValoresConOperador)
							{
                                string op = ValidarOperador(new string(valorOp.Where(c => !char.IsDigit(c) && c != '.' && c != '-').ToArray()).Trim());
								string valNum = new string(valorOp.Where(c => char.IsDigit(c) || c == '.' || c == '-').ToArray());

								if (decimal.TryParse(valNum, out decimal dVal))
								{
									string currentDapperParam = $"p{paramIndex++}";
                                    whereBuilder.Append($"\t AND CASE WHEN ISNUMERIC(Y.[{EscapeSqlIdentifier(ValidarIdentificador(campo))}]) = 1 THEN CONVERT(MONEY, Y.[{EscapeSqlIdentifier(ValidarIdentificador(campo))}]) ELSE NULL END {op} @{currentDapperParam} \r\n");
									parametros.Add(currentDapperParam, dVal);
								}
								else
									throw new ArgumentException($"El valor '{valorOp}' del filtro numérico '{campo}' no es válido.");
							}
						}
						else if (datoTipo == "date")
						{
							foreach (var valorOp in listaValoresConOperador)
							{
                                string op = ValidarOperador(new string(valorOp.Where(c => c == '=' || c == '<' || c == '>').ToArray()));
								// Legacy guarda la fecha entre comillas (>='2026-01-01'); la web, sin ellas.
								string valFecha = SepararOperador(valorOp).Literal;
								if (string.IsNullOrWhiteSpace(valFecha))
									throw new ArgumentException($"El filtro de fecha '{campo}' no contiene una fecha válida.");

								if (DateTime.TryParse(valFecha, out DateTime dVal))
								{
									string currentDapperParam = $"p{paramIndex++}";
                                    whereBuilder.Append($"\t AND CASE WHEN ISDATE(Y.[{EscapeSqlIdentifier(ValidarIdentificador(campo))}]) = 1 THEN CONVERT(DATETIME, Y.[{EscapeSqlIdentifier(ValidarIdentificador(campo))}]) ELSE NULL END {op} @{currentDapperParam} \r\n");
									parametros.Add(currentDapperParam, dVal);
								}
								else
									throw new ArgumentException($"El valor '{valFecha}' del filtro de fecha '{campo}' no es válido.");
							}
						}
						else
						{
							throw new ArgumentException($"El filtro de producto '{campo}' tiene un tipo de dato no compatible: '{datoTipo}'.");
						}
						break;

					case "Conteos":
						string nombreTabla = campo;
						string alias = "";
						string sFecha = " AND Fecha_Insert >= @DesdeConsulta ";

						// --- Mapeo de Tablas (replicado de ClasesCoorin.cs) ---
						switch (campo)
						{
							case "Gestiones": nombreTabla = "GestionesTelefónicas"; alias = "G"; break;
							case "Visitas": nombreTabla = "GestionesDomiciliarias"; alias = "V"; sFecha = " AND Fecha_Visita >= @DesdeConsulta "; break;
							case "Comentarios": alias = "M"; break; // Legacy conserva la tabla "Comentarios" y usa este alias.
							case "Chats": nombreTabla = "GestionesChat"; alias = "H"; break;
							case "Correos": nombreTabla = "CorreosCuentas"; alias = "O"; sFecha = ""; break;
							case "Emails": nombreTabla = "CorreosEnviados"; alias = "CE"; break;
							case "Cartas": nombreTabla = "Accionamientos"; alias = "AC"; sFecha += " AND idAcercamiento = 1604 "; break;
							case "Blasters": nombreTabla = "Accionamientos"; alias = "AB"; sFecha += " AND idAcercamiento = 1605 "; break;
							case "SMSs": nombreTabla = "Accionamientos"; alias = "ASMS"; sFecha += " AND idAcercamiento = 1606 "; break;
							case "Telegramas": nombreTabla = "Accionamientos"; alias = "AT"; sFecha += " AND idAcercamiento = 1608 "; break;
							case "Domicilios": nombreTabla = "Domicilios"; alias = "D"; sFecha = ""; break;
							case "Teléfonos": nombreTabla = "Teléfonos"; alias = "T"; sFecha = ""; break;
							case "Pagos": nombreTabla = "Pagos"; alias = "P"; sFecha = " AND FechaPago >= @DesdeConsulta "; break;
							case "SumaPagos": nombreTabla = "Pagos"; alias = "SP"; sFecha = " AND FechaPago >= @DesdeConsulta "; break;
							case "Negociaciones": alias = "N"; break;
							case "Seguimientos": alias = "S"; break;
							default: throw new ArgumentException($"Concepto de conteo no permitido: {campo}");
						}
						// --- Fin Mapeo ---

						string countOrSum = (campo == "SumaPagos") ? "SUM(MontoPago)" : "COUNT(*)";

						if (!fromBuilder.ToString().Contains($" {alias} ON C.idCuenta"))
						{
							fromBuilder.Append($" LEFT JOIN (SELECT {countOrSum} Conteo, idCuenta FROM dbCollection..{nombreTabla} WITH (NOLOCK) WHERE idCartera = @IdCartera {sFecha} GROUP BY idCuenta) {alias} ON C.idCuenta = {alias}.idCuenta \r\n ");
						}

						foreach (var valorOp in listaValoresConOperador)
						{
                            string op = ValidarOperador(new string(valorOp.Where(c => !char.IsDigit(c) && c != '.').ToArray()).Trim());
							string valNum = new string(valorOp.Where(char.IsDigit).ToArray());

							if (string.IsNullOrEmpty(op)) op = "=";
							if (int.TryParse(valNum, out int valNumInt))
							{
								string currentDapperParam = $"p{paramIndex++}";
								whereBuilder.Append($"\t AND ISNULL({alias}.Conteo, 0) {op} @{currentDapperParam} \r\n");
								parametros.Add(currentDapperParam, valNumInt);
							}
							else
								throw new ArgumentException($"El valor '{valorOp}' del conteo '{campo}' no es un entero válido.");
						}

						break;

					case "Fechas":
						string sColumna = "";
						// --- Mapeo de Fechas (replicado de ClasesCoorin.cs) ---
						switch (campo)
						{
							case "Activación": sColumna = "Fecha_CambioActivación"; break;
							case "Última gestión": sColumna = "FechaÚltimaGestión"; break;
							case "Última visita": sColumna = "FechaÚltimaVisita"; break;
							case "Último pago": sColumna = "FechaÚltimoPago"; break;
							case "Última negociación": sColumna = "FechaÚltimaNegociación"; break;
							case "Próximo seguimiento": sColumna = "FechaPróximoSeguimiento"; break;
						}
						// --- Fin Mapeo ---

						if (!string.IsNullOrEmpty(sColumna))
						{
							foreach (var valorOp in listaValoresConOperador)
							{
                                string opFecha = ValidarOperador(new(valorOp.Where(c => c == '=' || c == '<' || c == '>').ToArray()));
								// Legacy guarda la fecha entre comillas (>='2026-01-01'); la web, sin ellas.
								string valFecha = SepararOperador(valorOp).Literal;
								if (string.IsNullOrWhiteSpace(valFecha))
									throw new ArgumentException($"El filtro de fecha '{campo}' no contiene una fecha válida.");

								if (DateTime.TryParse(valFecha, out DateTime dVal))
								{
									string currentDapperParam = $"p{paramIndex++}";
									whereBuilder.Append($"\t AND C.{sColumna} {opFecha} @{currentDapperParam} \r\n");
									parametros.Add(currentDapperParam, dVal);
								}
								else
									throw new ArgumentException($"El valor '{valFecha}' del filtro de fecha '{campo}' no es válido.");
							}
						}
						else
						{
							throw new ArgumentException($"El campo de fecha no está soportado: '{campo}'.");
						}
						break;

					default:
						throw new ArgumentException($"El concepto de filtro no está soportado: '{concepto}'.");
				}
			}
		}

		private void AplicarAgrupaciones(DataTable tblAgrupar, StringBuilder selectBuilder, StringBuilder fromBuilder,
										 StringBuilder groupByBuilder, ArrayList columnas, DynamicParameters parametros,
										 QueryGenerationOptions options, DateTime desde, int? idProducto)
		{
			bool esDetalle = options.Resultado == TipoResultadoQuery.Detalle;

			foreach (DataRow drFila in tblAgrupar.Rows)
			{
				string concepto = drFila["Concepto"].ToString();
				string campo = drFila["Campo"].ToString();

				// No validamos aquí para replicar el comportamiento original exacto con columnas numéricas
				// ValidarNombreDeColumna(campo);

				switch (concepto)
				{
					case "Cuenta":
						if (campo == "Situación")
						{
							string aliasSituacion = "SituaciónCuenta"; // <-- CORRECCIÓN: Renombrado
							selectBuilder.Append(esDetalle ?
								$"\t ,Situacion.Valor AS '{aliasSituacion}' \r\n " : // <-- CORRECCIÓN
								$"\t ,RIGHT('00' + CONVERT(VARCHAR(3), Situacion.Orden), 2) + ' ' + Situacion.Valor AS '{aliasSituacion}' \r\n "); // <-- CORRECCIÓN

							if (!fromBuilder.ToString().Contains("ValoresCatálogo Situacion"))
								fromBuilder.Append("\t INNER JOIN dbCollection..ValoresCatálogo Situacion ON C.idSituación = Situacion.idValor \r\n");

							groupByBuilder.Append("Situacion.Valor, Situacion.Orden, ");
							columnas.Add(aliasSituacion); // <-- CORRECCIÓN

							if (esDetalle)
							{
								selectBuilder.Append("\t ,SD.Valor AS 'SituaciónDesactivación' \r\n ");
								if (!fromBuilder.ToString().Contains("ValoresCatálogo SD"))
									fromBuilder.Append("\t LEFT JOIN dbCollection..ValoresCatálogo SD ON C.idSituaciónDesactivación = SD.idValor \r\n");
								groupByBuilder.Append("SD.Valor, ");
							}
						}
						else if (campo == "Sucursal")
						{
							selectBuilder.Append("\t ,Sucursal.Valor AS 'Sucursal' \r\n ");
							if (!fromBuilder.ToString().Contains("ValoresCatálogo Sucursal"))
								fromBuilder.Append("\t INNER JOIN dbCollection..ValoresCatálogo Sucursal ON C.idSucursal = Sucursal.idValor \r\n");
							groupByBuilder.Append("Sucursal.Valor, ");
							columnas.Add("Sucursal");
						}
						else if (campo == "Nivel")
						{
							selectBuilder.Append(esDetalle ?
								"\t ,Nivel.Valor AS 'Nivel' \r\n " :
								"\t ,CONVERT(VARCHAR(3),Nivel.Orden) + ' ' + Nivel.Valor AS 'Nivel' \r\n ");

							if (!fromBuilder.ToString().Contains("RelacionesCatálogos R"))
								fromBuilder.Append("\t INNER JOIN dbCollection..RelacionesCatálogos R ON C.idSituación = R.idValor1 \r\n");
							if (!fromBuilder.ToString().Contains("ValoresCatálogo Nivel"))
								fromBuilder.Append("\t INNER JOIN dbCollection..ValoresCatálogo Nivel ON R.idValor2 = Nivel.idValor \r\n");

							// No añadimos el WHERE aquí, se asume que el filtro lo hace si es necesario
							groupByBuilder.Append("Nivel.Valor, Nivel.Orden, ");
							columnas.Add("Nivel");
						}
						else if (campo == "CausaNoPago")
						{
							selectBuilder.Append("\t ,CausaNoPago.Valor AS 'CausaNoPago' \r\n ");
							if (!fromBuilder.ToString().Contains("ValoresCatálogo CausaNoPago"))
								fromBuilder.Append("\t LEFT JOIN dbCollection..ValoresCatálogo CausaNoPago ON C.idCausaNoPago = CausaNoPago.idValor \r\n");
							groupByBuilder.Append("CausaNoPago.Valor, ");
							columnas.Add("CausaNoPago");
						}
						else if (campo == "RFC")
						{
							selectBuilder.Append("\t ,C.RFC \r\n ");
							groupByBuilder.Append("C.RFC, ");
							columnas.Add("RFC");
						}
						else if (campo == "Bloqueo")
						{
							selectBuilder.Append("\t ,CASE WHEN C.Bloqueo = 1 THEN 'Sí' ELSE 'No' END Bloqueo \r\n ");
							groupByBuilder.Append("CASE WHEN C.Bloqueo = 1 THEN 'Sí' ELSE 'No' END, ");
							columnas.Add("Bloqueo");
						}
						else
						{
							throw new ArgumentException($"El campo de agrupación de cuenta no está soportado: '{campo}'.");
						}
						break;

					case "Producto":
						campo = ValidarIdentificador(campo);
						selectBuilder.Append($", Y.[{EscapeSqlIdentifier(campo)}] \r\n ");
						columnas.Add(campo);

						if (idProducto == null && !fromBuilder.ToString().Contains("Y.Cartera_"))
							fromBuilder.Append($"\t INNER JOIN dbCollection.Y.Cartera_{options.IdCartera} Y WITH (NOLOCK) ON C.idCuenta = Y.idcuenta \r\n");
						if (idProducto != null && !fromBuilder.ToString().Contains("Y.Producto_"))
							fromBuilder.Append($"\t INNER JOIN dbCollection.Y.Producto_{idProducto} Y WITH (NOLOCK) ON C.idCuenta = Y.idcuenta \r\n");

						groupByBuilder.Append($"Y.[{EscapeSqlIdentifier(campo)}], ");
						break;

					case "Conteos":
						string nombreTabla = campo;
						string alias = "";
						string sFecha = " AND Fecha_Insert >= @DesdeConsulta ";

						// --- Mapeo de Tablas (replicado de ClasesCoorin.cs) ---
						switch (campo)
						{
							case "Gestiones": nombreTabla = "GestionesTelefónicas"; alias = "G"; break;
							case "Visitas": nombreTabla = "GestionesDomiciliarias"; alias = "V"; sFecha = " AND Fecha_Visita >= @DesdeConsulta "; break;
							case "Comentarios": alias = "M"; break; // Legacy conserva la tabla "Comentarios" y usa este alias.
							case "Chats": nombreTabla = "GestionesChat"; alias = "H"; break;
							case "Correos": nombreTabla = "CorreosCuentas"; alias = "O"; sFecha = ""; break;
							case "Emails": nombreTabla = "CorreosEnviados"; alias = "CE"; break;
							case "Cartas": nombreTabla = "Accionamientos"; alias = "AC"; sFecha += " AND idAcercamiento = 1604 "; break;
							case "Blasters": nombreTabla = "Accionamientos"; alias = "AB"; sFecha += " AND idAcercamiento = 1605 "; break;
							case "SMSs": nombreTabla = "Accionamientos"; alias = "ASMS"; sFecha += " AND idAcercamiento = 1606 "; break;
							case "Telegramas": nombreTabla = "Accionamientos"; alias = "AT"; sFecha += " AND idAcercamiento = 1608 "; break;
							case "Domicilios": nombreTabla = "Domicilios"; alias = "D"; sFecha = ""; break;
							case "Teléfonos": nombreTabla = "Teléfonos"; alias = "T"; sFecha = ""; break;
							case "Pagos": nombreTabla = "Pagos"; alias = "P"; sFecha = " AND FechaPago >= @DesdeConsulta "; break;
							case "SumaPagos": nombreTabla = "Pagos"; alias = "SP"; sFecha = " AND FechaPago >= @DesdeConsulta "; break;
							case "Negociaciones": alias = "N"; break;
							case "Seguimientos": alias = "S"; break;
							default: throw new ArgumentException($"Concepto de conteo no permitido: {campo}");
						}
						// --- Fin Mapeo ---

						columnas.Add(campo);

						// --- Lógica de SumaPagos ---
						if (campo == "SumaPagos")
						{
							// --- CORRECCIÓN ---
							// Este método (GeneraQueryCuentas) SIEMPRE genera una subconsulta de listado (como Resultado.Cuentas),
							// nunca una consulta agregada. Por lo tanto, siempre tomamos el camino no agregado
							// y eliminamos la dependencia del enum 'TipoResultadoQuery.Cuentas' que no existe.
							selectBuilder.Append($"\t ,ISNULL({alias}.Conteo,0) AS '{campo}' \r\n ");
							// --- FIN CORRECCIÓN ---

							if (!fromBuilder.ToString().Contains($" {alias} ON "))
							{
								fromBuilder.Append($"\t LEFT JOIN ( SELECT SUM(MontoPago) Conteo, idCuenta FROM dbCollection..{nombreTabla} WITH (NOLOCK) WHERE idCartera = @IdCartera {sFecha} GROUP BY idCuenta) {alias} ON C.idCuenta = {alias}.idCuenta \r\n ");
							}
						}
						// --- Lógica del resto de Conteos ---
						else
						{
							selectBuilder.Append($"\t ,ISNULL({alias}.Conteo,0) AS '{campo}' \r\n ");
							if (!fromBuilder.ToString().Contains($" {alias} ON "))
							{
								fromBuilder.Append($"\t LEFT JOIN ( SELECT COUNT(*) Conteo, idCuenta FROM dbCollection..{nombreTabla} WITH (NOLOCK) WHERE idCartera = @IdCartera {sFecha} GROUP BY idCuenta) {alias} ON C.idCuenta = {alias}.idCuenta \r\n ");
							}
							groupByBuilder.Append($"{alias}.Conteo, ");
						}

						break;

					case "Fechas":
						string sColumna = "";
						string aliasCol = "";
						// --- Mapeo de Fechas (replicado de ClasesCoorin.cs) ---
						switch (campo)
						{
							case "Activación": sColumna = "Fecha_CambioActivación"; aliasCol = "Fecha activación"; break;
							case "Última gestión": sColumna = "FechaÚltimaGestión"; aliasCol = "Última gestión"; break;
							case "Última visita": sColumna = "FechaÚltimaVisita"; aliasCol = "Última visita"; break;
							case "Último pago": sColumna = "FechaÚltimoPago"; aliasCol = "Último pago"; break;
							case "Última negociación": sColumna = "FechaÚltimaNegociación"; aliasCol = "Última negociación"; break;
							case "Próximo seguimiento": sColumna = "FechaPróximoSeguimiento"; aliasCol = "Próximo seguimiento"; break;
						}
						// --- Fin Mapeo ---

						if (!string.IsNullOrEmpty(sColumna))
						{
							selectBuilder.Append($"\t ,C.{sColumna} AS '{aliasCol}' \r\n ");
							groupByBuilder.Append($"C.{sColumna}, ");
							columnas.Add(aliasCol);

							// --- Lógica Detalle (replicada de ClasesCoorin.cs) ---
							if (esDetalle)
							{
								if (campo == "Última gestión")
								{
									selectBuilder.Append("\t ,EG.Usuario AS 'EjecutivoGestión' \r\n ");
									if (!fromBuilder.ToString().Contains("Ejecutivos EG"))
										fromBuilder.Append("\t LEFT JOIN dbCollection..Ejecutivos EG ON C.idEjecutivoÚltimaGestión = EG.idEjecutivo \r\n");
									columnas.Add("EjecutivoGestión");
								}
								else if (campo == "Última visita")
								{
									selectBuilder.Append("\t ,EV.Usuario AS 'EjecutivoVisita' \r\n ");
									if (!fromBuilder.ToString().Contains("Ejecutivos EV"))
										fromBuilder.Append("\t LEFT JOIN dbCollection..Ejecutivos EV ON C.idEjecutivoÚltimaVisita = EV.idEjecutivo \r\n");
									columnas.Add("EjecutivoVisita");
								}
								else if (campo == "Última negociación")
								{
									selectBuilder.Append("\t ,EN.Usuario AS 'EjecutivoNegociación' \r\n ");
									if (!fromBuilder.ToString().Contains("Ejecutivos EN"))
										fromBuilder.Append("\t LEFT JOIN dbCollection..Ejecutivos EN ON C.idEjecutivoÚltimaNegociación = EN.idEjecutivo \r\n");
									columnas.Add("EjecutivoNegociación");
								}
								else if (campo == "Último pago")
								{
									selectBuilder.Append("\t ,C.MontoÚltimoPago AS 'Monto último pago' \r\n ");
									columnas.Add("Monto último pago");
								}
							}
						}
						else
						{
							throw new ArgumentException($"El campo de fecha no está soportado para agrupar: '{campo}'.");
						}
						break;

					// Columnas propias de Consulta general. Legacy (GeneraQueryCuentas) las omite
					// cuando la consulta guardada se usa para elegir cuentas.
					case "Teléfonos":
					case "Gestiones":
					case "Negociaciones":
					case "Seguimientos":
					case "Chats":
						break;

					default:
						throw new ArgumentException($"El concepto de agrupación no está soportado: '{concepto}'.");
				}
			}
		}


		#endregion

        #region Métodos de Seguridad

		private static void ValidarCampoCuenta(string campo)
		{
			if (!AllowedAccountFields.Contains(campo))
				throw new ArgumentException($"El campo de cuenta no está soportado: '{campo}'.");
		}

        private static string ValidarIdentificador(string nombreColumna)
        {
            // Los nombres de columnas vienen de la configuración guardada de
            // consultas y no se pueden parametrizar en SQL. Admitimos nombres
            // Unicode usados por Legacy, espacios, guion, % y underscore;
            // rechazamos separadores, corchetes y control characters. Algunos
            // esquemas Legacy identifican campos de producto solo con números.
            if (string.IsNullOrWhiteSpace(nombreColumna) ||
                !Regex.IsMatch(nombreColumna, @"^[\p{L}\p{N}_][\p{L}\p{N}_ %\-]*$", RegexOptions.CultureInvariant))
            {
                throw new InvalidOperationException($"Nombre de columna no permitido en la configuración de consulta: {nombreColumna}");
            }

            return nombreColumna;
        }

        private static string EscapeSqlIdentifier(string identificador) => identificador.Replace("]", "]]", StringComparison.Ordinal);

		private static readonly Regex OperadorInicial = new(@"^\s*(<>|!=|≠|>=|<=|=|>|<)", RegexOptions.CultureInvariant);

		private static (string Operador, string Literal) SepararOperador(string? expresion)
		{
			string texto = expresion ?? "";
			var coincidencia = OperadorInicial.Match(texto);
			string operador = coincidencia.Success ? coincidencia.Groups[1].Value : "";
			if (operador is "≠" or "!=") operador = "<>";
			string literal = texto[coincidencia.Length..].Trim().Trim('\'').Trim();
			return (operador, literal);
		}

		// Los clientes que solo envían Valores dejan un conector ("AND") en Parámetros.
		private static bool EsExpresionVacia(string? expresion)
		{
			string texto = expresion?.Trim() ?? "";
			return texto.Length == 0 ||
				texto.Equals("AND", StringComparison.OrdinalIgnoreCase) ||
				texto.Equals("OR", StringComparison.OrdinalIgnoreCase);
		}

		/// <summary>
		/// Lee una lista para IN / NOT IN. Legacy guarda los IDs sin signo en Parámetros y deja
		/// el ≠ en Valores; la web guarda el operador junto a cada valor (&lt;&gt;1012).
		/// </summary>
		private static (bool Negado, string[] Valores) LeerLista(string campo, string expresion, string valoresMostrados)
		{
			var partes = expresion.Split(',').Select(SepararOperador).ToArray();
			var operadores = partes.Select(parte => parte.Operador).Where(operador => operador.Length > 0).Distinct().ToArray();
			if (operadores.Any(operador => operador != "=" && operador != "<>"))
				throw new ArgumentException($"El filtro '{campo}' solo admite los operadores = y ≠.");

			bool negado = operadores.Length > 0
				? operadores.Contains("<>")
				: SepararOperador(valoresMostrados).Operador == "<>";
			return (negado, partes.Select(parte => parte.Literal).ToArray());
		}

		private static string ExpresionComparacion(string parametros, string valoresMostrados) =>
			SepararOperador(parametros).Operador.Length == 0 && SepararOperador(valoresMostrados).Operador.Length > 0
				? valoresMostrados
				: parametros;

        private static string ValidarOperador(string operador)
        {
            if (string.IsNullOrWhiteSpace(operador)) operador = "=";
            if (!AllowedOperators.Contains(operador))
			{
				throw new InvalidOperationException($"Se ha detectado un operador SQL no permitido: {operador}");
			}
			return operador;
		}

		#endregion

		#region Lógica de Carga de Parámetros (Heredada)
		// Esta sección replica la lógica original para determinar qué filtros y columnas usar.
		// En una evolución del sistema, esto debería venir de una base de datos de configuración.

		private async Task<(DateTime, int?)> LlenaParametrosConsultaAsync(string servidor, int idConsulta, int idCartera, DataTable tblParámetros, DataTable tblAgrupar)
		{
			var config = await _configDAO.GetConsultaConfigAsync(servidor, idConsulta, idCartera);

			if (config == null)
			{
				throw new KeyNotFoundException($"La consulta {idConsulta} no existe o no está disponible para la cartera {idCartera}.");
			}

			tblParámetros.Rows.Clear();
			tblAgrupar.Rows.Clear();

			// Se llenan las tablas a partir de los DTOs recibidos
			foreach (var p in config.Parametros)
			{
				tblParámetros.Rows.Add(p.Concepto, p.Campo, p.Valores, p.Parametros, p.Dato);
			}

			foreach (var a in config.Agrupaciones)
			{
				tblAgrupar.Rows.Add(a.Concepto, a.Campo, a.Origen);
			}

			return (config.Desde ?? DateTime.Today.AddMonths(-1), config.IdProducto);
		}


		private DataTable CrearTablaParametros()
		{
			var dt = new DataTable("Parametros");
			dt.Columns.Add("Concepto", typeof(string));
			dt.Columns.Add("Campo", typeof(string));
			dt.Columns.Add("Valores", typeof(string));
			dt.Columns.Add("Parámetros", typeof(string));
			dt.Columns.Add("Dato", typeof(string));
			return dt;
		}

		private DataTable CrearTablaAgrupar()
		{
			var dt = new DataTable("Agrupar");
			dt.Columns.Add("Concepto", typeof(string));
			dt.Columns.Add("Campo", typeof(string));
			dt.Columns.Add("Origen", typeof(string));
			return dt;
		}
		#endregion
	}
}
