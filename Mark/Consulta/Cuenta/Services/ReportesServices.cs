using System;
using System.Data;
using System.Collections;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Data.SqlClient;
using System.Threading.Tasks;

using CoorinWeb.Loki.Global;
using CoorinWeb.Loki.Common;
using Loki.Global; // Asumiendo que ExcelGeneratorService está aquí
using static CoorinWeb.Loki.Global.AccionamientosQueryHelper; // Para SqlQueryData y Ejecutivo1
using Loki.Global.DAOs;

namespace TuAplicacion.Services
{
	public class ReporteGeneradorService
	{
		private readonly ExcelGeneratorService _excelGenerator;
		private readonly IDbContextFactory _dbContextFactory;
		private readonly IConsultaConfigDAO _consultaConfigDAO;

		// El servidor se recibe desde el claim autenticado del usuario; no se fija a una sola instancia.
		public ReporteGeneradorService(IDbContextFactory dbContextFactory, IConsultaConfigDAO consultaConfigDAO)
		{
			_excelGenerator = new ExcelGeneratorService();
			_dbContextFactory = dbContextFactory;
			_consultaConfigDAO = consultaConfigDAO;
		}

		/// <summary>
		/// Genera un reporte basado en el tipo de consulta seleccionada y los parámetros,
		/// y lo devuelve como un MemoryStream de un archivo Excel.
		/// </summary>
		/// <param name="tipoReporte">Define qué tipo de consulta se realizará (ej. "Cuentas", "Pagos", "Accionamientos").</param>
		/// <param name="parametrosConsulta">Un diccionario que contenga los parámetros necesarios para la consulta.</param>
		/// <param name="sheetName">Nombre de la hoja del Excel. Por defecto es "Datos".</param>
		/// <returns>Un MemoryStream con el contenido del archivo Excel, o null si falla.</returns>
		public async Task<MemoryStream?> GenerarReporteExcelStreamAsync(string servidor, string tipoReporte, Dictionary<string, object> parametrosConsulta, string sheetName = "Datos", int idEjecutivoSolicitante = 0)
		{
			string sqlQuery = string.Empty;
			ArrayList columnasResultantes = new ArrayList();
			DataTable resultadosDataTable = null;

			// tipoBase se determina con el switch, servidor es fijo.
			string tipoBase = string.Empty;

			switch (tipoReporte.ToLower())
			{
				case "cuentas":
					tipoBase = "collection";
					break;
				case "pagos":
					tipoBase = "history";
					break;
				case "accionamientos":
					tipoBase = "memory";
					break;
				// Añade más casos aquí para tus otros tipos de reporte, asignando solo el tipoBase correcto.

				default:
					Console.WriteLine($"Tipo de reporte '{tipoReporte}' no soportado o sin configuración de base de datos.");
					return null;
			}

			// Validar que se haya establecido tipoBase.
			if (string.IsNullOrEmpty(tipoBase))
			{
				Console.WriteLine($"Error interno: No se pudo determinar el tipo de base de datos para el reporte '{tipoReporte}'.");
				return null;
			}

			// Pagos y Accionamientos incorporan un filtro guardado por IdConsulta;
			// cargarlo en el contexto async de esta petición, sin depender de un caché global.
			if (tipoReporte.Equals("pagos", StringComparison.OrdinalIgnoreCase) ||
				tipoReporte.Equals("accionamientos", StringComparison.OrdinalIgnoreCase))
			{
				if (!parametrosConsulta.ContainsKey("IdCartera") || !parametrosConsulta.ContainsKey("IdConsulta"))
					return null;

				int idCarteraValidacion = Convert.ToInt32(parametrosConsulta["IdCartera"]);
				int idConsultaValidacion = Convert.ToInt32(parametrosConsulta["IdConsulta"]);
				if (idConsultaValidacion != 0 &&
					await _consultaConfigDAO.GetConsultaConfigAsync(servidor, idConsultaValidacion, idCarteraValidacion) == null)
					return null;

				await AccionamientosQueryHelper.ConsultaGenerador.CargarDesdeBDAsync(
					_dbContextFactory, servidor);
			}

			// Paso 1: Determinar y generar la consulta SQL según el tipo de reporte
			switch (tipoReporte.ToLower())
			{
				case "cuentas":
					if (!parametrosConsulta.ContainsKey("IdConsulta") || !parametrosConsulta.ContainsKey("IdProducto") ||
						!parametrosConsulta.ContainsKey("IdCartera") || !parametrosConsulta.ContainsKey("Desde"))
					{
						Console.WriteLine("Parámetros incompletos para reporte de cuentas.");
						return null;
					}

					int idConsultaCuentas = Convert.ToInt32(parametrosConsulta["IdConsulta"]);
					int idProductoCuentas = Convert.ToInt32(parametrosConsulta["IdProducto"]);
					int idCarteraCuentas = Convert.ToInt32(parametrosConsulta["IdCartera"]);
					DateTime desdeCuentas = Convert.ToDateTime(parametrosConsulta["Desde"]);
					var configCuentas = await _consultaConfigDAO.GetConsultaConfigAsync(
						servidor, idConsultaCuentas, idCarteraCuentas);
					if (configCuentas == null ||
						(configCuentas.IdProducto.HasValue && configCuentas.IdProducto.Value != idProductoCuentas))
						return null;

					var camposProducto = configCuentas.Parametros
						.Where(parametro => string.Equals(parametro.Concepto, "Producto", StringComparison.Ordinal))
						.Select(parametro => parametro.Campo)
						.Concat(configCuentas.Agrupaciones
							.Where(agrupacion => string.Equals(agrupacion.Concepto, "Producto", StringComparison.Ordinal))
							.Select(agrupacion => agrupacion.Campo));
					await ProductoColumnasValidator.ValidarAsync(
						_dbContextFactory, servidor, idProductoCuentas, idCarteraCuentas, camposProducto);

					var parametrosCuentas = Ejecutivo1.CrearTablaParametros();
					var agruparCuentas = Ejecutivo1.CrearTablaAgrupar();
					foreach (var parametro in configCuentas.Parametros)
						parametrosCuentas.Rows.Add(parametro.Concepto, parametro.Campo, parametro.Valores, parametro.Parametros, parametro.Dato);
					foreach (var agrupacion in configCuentas.Agrupaciones)
						agruparCuentas.Rows.Add(agrupacion.Concepto, agrupacion.Campo, agrupacion.Origen);

					SqlQueryData queryDataCuentas =
						ConsultaGenerador.GeneraQueryCuentas(
							idProductoCuentas,
							parametrosCuentas,
							agruparCuentas,
							Resultado.Cuentas, // Asegúrate de que Resultado.Cuentas sea accesible aquí
							desdeCuentas,
							idCarteraCuentas,
							ref columnasResultantes
						);
					sqlQuery = queryDataCuentas.Query;
					break;

				case "pagos":
					if (!parametrosConsulta.ContainsKey("IdCartera") || !parametrosConsulta.ContainsKey("Desde") ||
						!parametrosConsulta.ContainsKey("Hasta") || !parametrosConsulta.ContainsKey("IdConsulta"))
					{
						Console.WriteLine("Parámetros incompletos para reporte de pagos.");
						return null;
					}
					int idCarteraPagos = Convert.ToInt32(parametrosConsulta["IdCartera"]);
					DateTime desdePagos = Convert.ToDateTime(parametrosConsulta["Desde"]);
					DateTime hastaPagos = Convert.ToDateTime(parametrosConsulta["Hasta"]);
					int idConsultaPagos = Convert.ToInt32(parametrosConsulta["IdConsulta"]);
					sqlQuery = ConsultaGenerador.QueryPagos(idCarteraPagos, desdePagos, hastaPagos, idConsultaPagos);
					break;

				case "accionamientos":
					if (!parametrosConsulta.ContainsKey("IdCartera") || !parametrosConsulta.ContainsKey("IdConsulta") ||
						!parametrosConsulta.ContainsKey("Conteo") || !parametrosConsulta.ContainsKey("Desde") ||
						!parametrosConsulta.ContainsKey("Hasta") || !parametrosConsulta.ContainsKey("Base") ||
						!parametrosConsulta.ContainsKey("IdAcercamiento"))
					{
						Console.WriteLine("Parámetros incompletos para reporte de accionamientos.");
						return null;
					}
					int idCarteraAccionamientos = Convert.ToInt32(parametrosConsulta["IdCartera"]);
					int idConsultaAccionamientos = Convert.ToInt32(parametrosConsulta["IdConsulta"]);
					Resultado conteoAccionamientos = (Resultado)parametrosConsulta["Conteo"];
					DateTime desdeAccionamientos = Convert.ToDateTime(parametrosConsulta["Desde"]);
					DateTime hastaAccionamientos = Convert.ToDateTime(parametrosConsulta["Hasta"]);
					DateTime fechaMinimaAccionamientos = AccionamientosReportRules.ObtenerFechaMinima(
						idCarteraAccionamientos, DateTime.Today);
					if (desdeAccionamientos.Date < fechaMinimaAccionamientos ||
						hastaAccionamientos.Date < fechaMinimaAccionamientos)
						throw new ArgumentException(
							$"Las fechas del informe no pueden ser anteriores a {fechaMinimaAccionamientos:yyyy-MM-dd} para la cartera seleccionada.");
					string baseAccionamientos = parametrosConsulta["Base"].ToString();
					int idAcercamientoAccionamientos = Convert.ToInt32(parametrosConsulta["IdAcercamiento"]);

					sqlQuery = ConsultaGenerador.QueryAccionamientos(
						idCarteraAccionamientos,
						idConsultaAccionamientos,
						conteoAccionamientos,
						desdeAccionamientos,
						hastaAccionamientos,
						baseAccionamientos,
						idAcercamientoAccionamientos
					);
					break;

				default:
					Console.WriteLine($"Tipo de reporte '{tipoReporte}' no soportado.");
					return null;
			}

			// Paso 2: Ejecutar la consulta SQL y obtener los resultados en un DataTable
			try
			{
				Console.WriteLine($"Ejecutando reporte en servidor {servidor}/{tipoBase}.");
				resultadosDataTable = ObtenerDatosDeBaseDeDatos(sqlQuery, servidor, tipoBase);
			}
			catch (Exception dbEx)
			{
				// ***** CAMBIO CRÍTICO AQUÍ: Relanzamos la excepción con un mensaje más específico *****
				Console.Error.WriteLine($"Error al ejecutar la consulta SQL: {dbEx.Message}");
				throw new ApplicationException($"Error al ejecutar la consulta para el reporte '{tipoReporte}': {dbEx.Message}", dbEx);
			}

			// La identidad se obtiene en el controlador desde el JWT. Los reportes son
			// streams inmediatos (no archivos descargables por filename reutilizable).
			// Enmascarar Cuenta también en los Excels genéricos, igual que en búsqueda.
			DataColumn? columnaCuenta = resultadosDataTable?.Columns
				.Cast<DataColumn>()
				.FirstOrDefault(columna => string.Equals(columna.ColumnName, "Cuenta", StringComparison.OrdinalIgnoreCase));
			if (resultadosDataTable != null && resultadosDataTable.Rows.Count > 0 &&
				idEjecutivoSolicitante > 0 && columnaCuenta != null)
			{
				int idCartera = parametrosConsulta.TryGetValue("IdCartera", out var carteraValue)
					? Convert.ToInt32(carteraValue)
					: 0;
				using var connection = _dbContextFactory.GetSqlConnection(servidor, "collection");
				await connection.OpenAsync();
				int jerarquia = await ClasesCoorinMethods.ObtenerJerarquiaEjecutivo(connection, idEjecutivoSolicitante);
				if (jerarquia <= 0)
					throw new UnauthorizedAccessException("No se pudo validar la jerarquía del ejecutivo para exportar el reporte.");

				foreach (DataRow fila in resultadosDataTable.Rows)
				{
					if (fila[columnaCuenta] == DBNull.Value) continue;
					fila[columnaCuenta] = EnmascararNumeroCuenta(fila[columnaCuenta].ToString()!, jerarquia, idCartera);
				}
			}

			// Paso 3: Generar el archivo Excel a partir del DataTable
			if (resultadosDataTable != null && resultadosDataTable.Rows.Count > 0)
			{
				return _excelGenerator.ExportToExcelStream(resultadosDataTable, sheetName);
			}
			else
			{
				Console.WriteLine("No se encontraron datos para generar el reporte Excel.");
				return null; // Retorna null si no hay datos para generar el reporte
			}
		}

		private static string EnmascararNumeroCuenta(string cuenta, int jerarquiaEjecutivo, int idCartera)
		{
			if (jerarquiaEjecutivo >= 3) return cuenta;
			if (idCartera == 1 && cuenta.Length >= 14)
			{
				char[] caracteres = cuenta.ToCharArray();
				caracteres[0] = caracteres[1] = caracteres[12] = caracteres[13] = 'X';
				return new string(caracteres);
			}
			if (idCartera != 1 && cuenta.Length > 4)
				return new string('X', cuenta.Length - 4) + cuenta[^4..];
			return cuenta;
		}

		/// <summary>
		/// Implementación real para obtener datos de la base de datos usando IDbContextFactory.
		/// </summary>
		private DataTable ObtenerDatosDeBaseDeDatos(string query, string servidor, string tipoBase)
		{
			DataTable dt = new DataTable();
			using (SqlConnection connection = _dbContextFactory.GetSqlConnection(servidor, tipoBase))
			{
				if (query.Contains("ServerLetterPlaceholder", StringComparison.Ordinal))
					query = query.Replace(
						"ServerLetterPlaceholder",
						ServerLetterResolver.FromDataSource(connection.DataSource),
						StringComparison.Ordinal);

				using (SqlCommand command = new SqlCommand(query, connection))
				{
					try
					{
						connection.Open();
						using (SqlDataAdapter adapter = new SqlDataAdapter(command))
						{
							adapter.Fill(dt);
						}
					}
					catch (Exception ex)
					{
						Console.Error.WriteLine($"Error al ejecutar la consulta SQL '{query}' en {servidor}/{tipoBase}: {ex.Message}");
						throw; // Re-lanza la excepción para que sea capturada en GenerarReporteExcelStream
					}
				}
			}
			return dt;
		}
	}
}
