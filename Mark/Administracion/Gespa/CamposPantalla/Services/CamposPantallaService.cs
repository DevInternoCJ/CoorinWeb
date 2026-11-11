using CoorinWeb.Loki.Global;
using Dapper;
using Loki.DTOs.CamposPantallaDTOs;
using Loki.Mark.Administracion.Ejecutivos.Encargados.DAOs;
using Loki.Mark.Administracion.Ejecutivos.Encargados.Interfaces;
using Loki.Mark.Administracion.Gespa.CamposPantalla.DAOs;
using Loki.Mark.Administracion.Gespa.CamposPantalla.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using System.Data;
using System.Globalization;
using System.Linq.Dynamic.Core;
using System.Text.Json;
using static CoorinWeb.Loki.Global.EntityTypeHelper;

namespace Loki.Mark.Administracion.Gespa.CamposPantalla.Services
{
	public class CamposPantallaService : ICamposPantallaService
	{
		private readonly CustomDbContextFactory _dbContFactory;
		private readonly CamposPantallaDao _camposPantallaDao;

		public CamposPantallaService(CustomDbContextFactory dbContFactory, CamposPantallaDao camposPantallaDao)
		{
			_dbContFactory = dbContFactory;
			_camposPantallaDao = camposPantallaDao;
		}


		/// <summary>
		/// Verifica si existe la tabla dinámica Producto_{idProducto} en el servidor especificado.
		/// </summary>
		/// <param name="servidor">Nombre del servidor.</param>
		/// <param name="idProducto">ID del producto asociado a la tabla dinámica.</param>
		/// <returns>Object ID de la tabla si existe, de lo contrario null.</returns>
		public async Task<int?> ObtenerObjectIdProductoAsync(string servidor, int idProducto)
		{
			string nombreTabla = $"Producto_{idProducto}";
			return await _camposPantallaDao.ObtenerObjectIdTablaAsync(servidor, nombreTabla);
		}

		/// <summary>
		/// Obtiene los campos de pantalla configurados para un producto específico.
		/// </summary>
		/// <param name="servidor">Nombre del servidor.</param>
		/// <param name="idProducto">ID del producto.</param>
		/// <returns>Lista de objetos con los campos de pantalla configurados.</returns>
		public async Task<List<object>> GetCamposPantalla(string servidor, int idProducto)
		{
			var context = _dbContFactory.GetDbContext(servidor, "Collection");

			var nombreModelo = "CamposPantalla";

			var campos = new List<string>
			{
				"Posición",
				"AliasCampo",
				"NombreCampo",
				"idFormatoCampo",
				"Resaltado"
			};

			var filtrosEncargados = new List<DynamicFilter>
			{
				new() { Campo = "idProducto", Operador = "=", Valor = idProducto },
			};

			var encargados = await FetchEntityTableWithFilters(context, nombreModelo, filtrosEncargados, campos);
			return encargados;
		}


		/// <summary>
		/// Procesa y prepara los datos de los campos configurados para la pantalla de un producto.
		/// Este método obtiene la configuración de campos, genera un valor de marcador de posición para cada uno,
		/// le aplica el formato y el estilo de resaltado correspondiente, y devuelve un diccionario
		/// con la información lista para ser mostrada en la interfaz de usuario.
		/// </summary>
		/// <param name="servidor">El nombre del servidor de donde se obtendrá la configuración.</param>
		/// <param name="idProducto">El identificador único del producto.</param>
		/// <returns>
		/// Un <see cref="Task"/> que resulta en un <see cref="Dictionary{TKey, TValue}"/> donde la clave es el alias del campo
		/// y el valor es un objeto <see cref="ProductDataResponse"/> con el valor formateado y sus estilos.
		/// </returns>
		public async Task<Dictionary<string, ProductDataResponse>> MostrarCamposPantalla(string servidor, int idProducto)
		{
			// 1. Obtenemos la configuración de los campos.
			var camposPantalla = await GetCamposPantalla(servidor, idProducto);

			var resultado = new Dictionary<string, ProductDataResponse>();
			// 2. Iteramos sobre cada campo configurado.
			foreach (dynamic campo in camposPantalla)
			{
				// Aseguramos que tenemos los datos necesarios del objeto dinámico.
				string aliasCampo = campo.AliasCampo;
				var formatoId = campo.IdFormatoCampo;
				var resaltado = campo.Resaltado;

				// 3. Generamos un valor "placeholder" en lugar de calcularlo con datos reales.
				object valorPlaceholder = GenerarValorPlaceholder(formatoId);

				// 4. Aplicamos el formato original al valor placeholder.
				object valorFormateado = Formato(valorPlaceholder, formatoId);

				// 5. Reutilizamos la misma lógica de resaltado (color y estilo).
				string campoColor = "F5F5F5"; // Default: WhiteSmoke
				string campoStyle = "font-weight-normal"; // Default: Regular

				switch (resaltado?.ToString())
				{
					case "1":
						campoColor = "7FFFD4"; // Aquamarine
						break;
					case "2":
						campoColor = "ADFF2F"; // GreenYellow
						campoStyle = "font-weight-bold";
						break;
				}

				// 6. Construimos el objeto de respuesta y lo añadimos al diccionario.
				resultado[aliasCampo] = new ProductDataResponse
				{
					Valor = valorFormateado,
					FontWeight = campoStyle,
					Color = campoColor
				};
			}

			return resultado;
		}

		/// <summary>
		/// Evalúa la configuración de pantalla usando la fila seleccionada por el frontend
		/// desde el grid de muestra del producto, reproduciendo CampoCalculado de Legacy.
		/// </summary>
		public async Task<Dictionary<string, ProductDataResponse>> MostrarCamposPantallaConDatos(
			string servidor,
			int idProducto,
			IReadOnlyDictionary<string, JsonElement> datosProducto)
		{
			if (idProducto <= 0)
				throw new ArgumentOutOfRangeException(nameof(idProducto), "El producto debe ser positivo.");
			if (datosProducto == null || datosProducto.Count == 0)
				throw new ArgumentException("DatosProducto debe contener la fila seleccionada del grid.", nameof(datosProducto));

			var valoresProducto = datosProducto.ToDictionary(
				par => par.Key.Trim(),
				par => ConvertirValorJsonLegacy(par.Value),
				StringComparer.Ordinal);
			var camposPantalla = await GetCamposPantalla(servidor, idProducto);
			var resultado = new Dictionary<string, ProductDataResponse>(StringComparer.Ordinal);

			foreach (dynamic campo in camposPantalla)
			{
				string aliasCampo = Convert.ToString(campo.AliasCampo, CultureInfo.CurrentCulture) ?? string.Empty;
				if (string.IsNullOrWhiteSpace(aliasCampo))
					continue;

				string expresion = Convert.ToString(campo.NombreCampo, CultureInfo.CurrentCulture) ?? string.Empty;
				object formatoId = campo.IdFormatoCampo;
				var resaltado = campo.Resaltado;
				var valorCalculado = CalcularCampoLegacy(expresion, valoresProducto);
				var valorFormateado = FormatoLegacy(valorCalculado, formatoId);

				string campoColor = "F5F5F5";
				string campoStyle = "font-weight-normal";
				switch (resaltado?.ToString())
				{
					case "1":
						campoColor = "7FFFD4";
						break;
					case "2":
						campoColor = "ADFF2F";
						campoStyle = "font-weight-bold";
						break;
				}

				resultado[aliasCampo] = new ProductDataResponse
				{
					Valor = valorFormateado,
					FontWeight = campoStyle,
					Color = campoColor
				};
			}

			return resultado;
		}

		private static string? ConvertirValorJsonLegacy(JsonElement valor)
		{
			return valor.ValueKind switch
			{
				JsonValueKind.Null or JsonValueKind.Undefined => null,
				JsonValueKind.String => valor.GetString(),
				JsonValueKind.Number when valor.TryGetInt64(out var entero) => entero.ToString(CultureInfo.CurrentCulture),
				JsonValueKind.Number when valor.TryGetDecimal(out var decimalValor) => decimalValor.ToString(CultureInfo.CurrentCulture),
				JsonValueKind.Number => valor.GetDouble().ToString(CultureInfo.CurrentCulture),
				JsonValueKind.True => bool.TrueString,
				JsonValueKind.False => bool.FalseString,
				_ => valor.GetRawText()
			};
		}

		private static object CalcularCampoLegacy(string expresion, IReadOnlyDictionary<string, string?> valoresProducto)
		{
			var segmentos = expresion.Split(new[] { '[', ']' }, StringSplitOptions.RemoveEmptyEntries);
			string resultado = System.Text.RegularExpressions.Regex.Replace(
				expresion,
				@"\[([^\]]+)\]",
				coincidencia => valoresProducto.TryGetValue(coincidencia.Groups[1].Value, out var valor) && valor != null
					? valor.Trim()
					: coincidencia.Value);

			if (expresion.StartsWith('#'))
				return EvaluarFechaLegacy(resultado.Replace("#", string.Empty, StringComparison.Ordinal));

			if (segmentos.Length > 1 && (expresion.Contains('+') || expresion.Contains('-') ||
				expresion.Contains('*') || expresion.Contains('/') || expresion.Contains('^')))
				return EvaluarAritmeticaLegacy(resultado);

			return resultado;
		}

		private static double EvaluarAritmeticaLegacy(string expresion)
		{
			if (System.Text.RegularExpressions.Regex.IsMatch(expresion, "[a-zA-Z]"))
				return 0;

			try
			{
				using var tabla = new DataTable();
				tabla.Columns.Add(new DataColumn("Eval", typeof(double), expresion.Replace("%", "/100", StringComparison.Ordinal)));
				tabla.Rows.Add(tabla.NewRow());
				return double.TryParse(tabla.Rows[0]["Eval"].ToString(), out var valor) ? valor : 0;
			}
			catch
			{
				return 0;
			}
		}

		private static object EvaluarFechaLegacy(string expresion)
		{
			if (System.Text.RegularExpressions.Regex.IsMatch(expresion, "[a-zA-Z]"))
				return new DateTime(0);

			var partes = expresion.Trim().Split(' ');
			if (partes.Length != 3 || !TryParseFechaLegacy(partes[0], out var primeraFecha))
				return string.Empty;

			if (partes[1] == "+" && int.TryParse(partes[2], out var diasASumar))
				return primeraFecha.AddDays(diasASumar);

			if (partes[1] == "-")
			{
				if (TryParseFechaLegacy(partes[2], out var segundaFecha))
					return (primeraFecha - segundaFecha).TotalDays;
				if (int.TryParse(partes[2], out var diasARestar))
					return primeraFecha.AddDays(-diasARestar);
			}

			return partes[0];
		}

		private static bool TryParseFechaLegacy(string texto, out DateTime fecha)
		{
			return DateTime.TryParse(texto, out fecha) || DateTime.TryParseExact(
				texto,
				new[] { "yyyyMMdd" },
				null,
				DateTimeStyles.None,
				out fecha);
		}

		private static string FormatoLegacy(object? texto, object formato)
		{
			if (texto == null)
				return string.Empty;

			string resultado = Convert.ToString(texto, CultureInfo.CurrentCulture) ?? string.Empty;
			switch (formato.ToString())
			{
				case "2":
					resultado = float.TryParse(resultado, out var numero) ? numero.ToString("#,#") : resultado;
					break;
				case "3":
					resultado = double.TryParse(resultado, out var moneda) ? moneda.ToString("$ #,#.00") : resultado;
					break;
				case "4":
					resultado = resultado.Replace("12:00:00 a.m.", string.Empty, StringComparison.Ordinal);
					if (TryParseFechaLegacy(resultado, out var fecha))
						resultado = fecha.ToString("dd/MM/yyyy", CultureInfo.CurrentCulture);
					break;
				case "5":
					resultado = float.TryParse(resultado, out var porcentaje)
						? Math.Round(porcentaje * 100, 0).ToString(CultureInfo.CurrentCulture) + " %"
						: resultado;
					break;
			}

			return resultado;
		}

		/// <summary>
		/// Genera un valor de ejemplo basado en el tipo de formato esperado.
		/// </summary>
		/// <param name="formatoId">El ID del formato (1:Texto, 2:Número, etc.).</param>
		/// <returns>Un valor de ejemplo del tipo adecuado.</returns>
		private object GenerarValorPlaceholder(object formatoId)
		{
			return (formatoId?.ToString()) switch
			{
				// Número
				"2" => 12345.67,
				// Moneda
				"3" => 9876.54,
				// Fecha
				"4" => DateTime.Now,
				// Porcentaje
				"5" => 0.85,// Se convertirá a "85 %" en el método Formato
							// Texto
				_ => "Valor de ejemplo",
			};
		}

		/// <summary>
		/// Cambia el formato del texto
		/// </summary>
		/// <param name="Texto">Texto que va cambiar el formato.</param>
		/// <param name="Formato">1 Texto, 2 Número, 3 Moneda, 4 Fecha</param>
		static public string Formato(object Texto, object Formato)
		{
			if (Texto == null)
				return "";

			string sTexto = Texto.ToString();

			switch (Formato.ToString())
			{
				case "2":
					double fTexto;
					sTexto = double.TryParse(sTexto, out fTexto) ? fTexto.ToString("#,#.00") : sTexto; // Añadido decimales para el placeholder
					break;

				case "3":
					double dTexto;
					sTexto = double.TryParse(sTexto, out dTexto) ? dTexto.ToString("$ #,#.00") : sTexto;
					break;

				case "4":
					sTexto = sTexto.Replace("12:00:00 a.m.", "");
					DateTime dtTexto = new();
					if (DateTime.TryParse(sTexto, out dtTexto))
						sTexto = dtTexto.ToString("dd/MM/yyyy");
					break;

				case "5":
					double pTexto;
					sTexto = double.TryParse(sTexto, out pTexto) ? Math.Round(pTexto * 100, 0) + " %" : sTexto;
					break;
			}

			return sTexto;
		}



		/// <summary>
		/// Obtiene una muestra TABLESAMPLE sobre la tabla dinámica Producto_{idProducto}.
		/// </summary>
		/// <param name="servidor">Servidor donde se encuentra la base de datos.</param>
		/// <param name="idProducto">ID del producto (usado en el nombre de la tabla).</param>
		/// <param name="porcentaje">Porcentaje TABLESAMPLE, mayor que cero y menor o igual a 100 (Legacy: 70).</param>
		/// <param name="maximo">Número máximo de filas; debe ser positivo o null.</param>
		/// <returns>Filas obtenidas mediante TABLESAMPLE, limitadas por maximo.</returns>
		public async Task<IEnumerable<dynamic>> GridProductoTableSample(
			string servidor,
			int idProducto,
			double porcentaje = 70,
			int? maximo = 5)
		{
			if (idProducto <= 0)
				throw new ArgumentOutOfRangeException(nameof(idProducto), "El producto debe ser positivo.");
			if (double.IsNaN(porcentaje) || double.IsInfinity(porcentaje) || porcentaje <= 0 || porcentaje > 100)
				throw new ArgumentOutOfRangeException(nameof(porcentaje), "El porcentaje debe ser mayor que 0 y menor o igual a 100.");
			if (maximo is <= 0)
				throw new ArgumentOutOfRangeException(nameof(maximo), "El máximo de filas debe ser positivo o nulo.");

			// Usamos el factory para obtener una conexión SQL directa
			using var connection = _dbContFactory.GetSqlConnection(servidor, "Collection");
			// Legacy aplica TABLESAMPLE sobre páginas y limita la salida con TOP;
			// no cuenta toda la tabla ni ordena sus registros con NEWID(). SQL Server
			// no admite parametrizar el porcentaje de TABLESAMPLE, por eso se valida
			// como número finito y se formatea con cultura invariante antes de incluirlo.
			var porcentajeSql = porcentaje.ToString("0.################", CultureInfo.InvariantCulture);
			var topSql = maximo.HasValue ? "TOP (@takeAmount) " : string.Empty;
			var querySql = $"SELECT {topSql}* FROM Y.Producto_{idProducto} TABLESAMPLE ({porcentajeSql} PERCENT);";
			var parametros = maximo.HasValue ? new { takeAmount = maximo.Value } : null;
			var filas = await connection.QueryAsync<dynamic>(querySql, parametros);
			var resultados = new List<dynamic>();
			foreach (var fila in filas)
			{
				if (fila is IDictionary<string, object> columnas)
				{
					var columnasVisibles = columnas
						.Where(columna => !columna.Key.Equals("idCuenta", StringComparison.OrdinalIgnoreCase))
						.ToDictionary(columna => columna.Key, columna => columna.Value, StringComparer.Ordinal);
					resultados.Add(columnasVisibles);
				}
				else
				{
					resultados.Add(fila);
				}
			}

			return resultados;
		}

		/// <summary>
		/// Realiza un conteo dinámico sobre un IQueryable sin conocer el tipo en tiempo de compilación.
		/// </summary>
		/// <param name="queryable">Consulta dinámica.</param>
		/// <returns>Total de elementos encontrados.</returns>
		public static async Task<int> CountAsyncDinamico(IQueryable queryable)
		{
			var method = typeof(EntityFrameworkQueryableExtensions)
				.GetMethods()
				.First(m => m.Name == "CountAsync" && m.GetParameters().Length == 2);

			var entityType = queryable.ElementType;
			var genericMethod = method.MakeGenericMethod(entityType);

			var task = (Task)genericMethod.Invoke(null, new object[] { queryable, CancellationToken.None })!;
			await task.ConfigureAwait(false);

			var resultProperty = task.GetType().GetProperty("Result");
			return (int)resultProperty!.GetValue(task)!;
		}

		/// <summary>
		/// Inserta o actualiza una lista de campos de pantalla de forma transaccional.
		/// </summary>
		/// <param name="servidor">Servidor de base de datos.</param>
		/// <param name="request">Solicitud con los datos a guardar.</param>
		/// <returns>Un objeto GuardarCamposResult con el estado y detalles de la operación.</returns>
		public async Task<GuardarCamposResult> InsertaActualizaCamposPantalla(string servidor, CampoPantallaRequest request)
		{
			// 1. Validación de entrada básica
			if (request?.Campos == null || request.Campos.Count == 0)
			{
				return new GuardarCamposResult { Exito = false, Mensaje = "La lista de campos no puede ser nula o vacía." };
			}

			// 2. Usar una única conexión y transacción para toda la operación
			await using var connection = _dbContFactory.GetSqlConnection(servidor, "Collection");
			await connection.OpenAsync();
			await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync();

			try
			{
				foreach (var campo in request.Campos)
				{
					var dto = new CampoPantallaDto
					{
						IdEjecutivo = request.IdEjecutivo,
						IdProducto = request.IdProducto,
						Posicion = campo.Posicion,
						Alias = campo.Alias,
						NombreCampo = campo.NombreCampo,
						FormatoCampo = campo.FormatoCampo,
						Resaltado = campo.Resaltado,
						Editar = campo.Editar
					};

					// 3. Pasar la conexión y transacción al método del DAO
					var exito = await _camposPantallaDao.GuardaCampoPantalla(dto, connection, transaction);

					// 4. Si alguna operación falla, lanzamos una excepción para provocar el rollback
					if (!exito)
					{
						// Este error es más específico y ayuda a depurar.
						throw new InvalidOperationException($"Falló la operación de guardado para el campo '{campo.Alias}' en la posición {campo.Posicion}.");
					}
				}

				// 5. Si todo el bucle se completa sin errores, confirmamos la transacción
				await transaction.CommitAsync();

				return new GuardarCamposResult { Exito = true, Mensaje = "Campos guardados exitosamente." };
			}
			catch (Exception ex)
			{
				// 6. Si ocurre cualquier excepción, revertimos la transacción
				await transaction.RollbackAsync();

				// Devolvemos un resultado de error con el detalle
				return new GuardarCamposResult
				{
					Exito = false,
					Mensaje = "Ocurrió un error al guardar los campos. Se revirtieron todos los cambios.",
					Errores = new List<string> { ex.Message }
				};
			}
			// La conexión se cierra automáticamente gracias al 'await using'
		}
	}




}
