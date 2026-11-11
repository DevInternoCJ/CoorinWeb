// Ubicación: /Mark/Reportes/Cliente/DAOs/ReportesClienteDAO.cs
using CoorinWeb.Loki.Global;
using Dapper;
using Loki.DTOs.Reportes.ClienteDTOs;
using System.Data;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Text;
using Microsoft.EntityFrameworkCore; // O el namespace correcto para DbContext
using Microsoft.Data.SqlClient; // O System.Data.SqlClient según tu proyecto

namespace Loki.Mark.Reportes.Cliente.DAOs
{
	public class ReportesClienteDAO : IReportesClienteDAO
	{
		private readonly IDbContextFactory _dbContextFactory;

		// Caché simple para almacenar los nombres de parámetros obtenidos (opcional pero recomendado)
		// private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, List<string>> _parameterNameCache = new(); // Removido

		public ReportesClienteDAO(IDbContextFactory dbContextFactory)
		{
			_dbContextFactory = dbContextFactory;
		}

		public async Task<IEnumerable<ReporteDefinicionDto>> GetReporteDefinicionesAsync(string servidor)
		{
			var context = _dbContextFactory.GetDbContext(servidor, "Collection"); // O donde esté ReportesAlCliente
			var definicionesDinamicas = await EntityTypeHelper.GetFullEntityTable(context, "ReportesAlCliente");

			var definicionesDto = definicionesDinamicas
				.Cast<dynamic>()
				.Where(d => d.Activo == true)
				.Select(d => new ReporteDefinicionDto
				{
					IdReporte = d.IdReporte,
					Reporte = d.Reporte,
					Descripcion = d.Descripción, // Cuidado con la tilde
					IdCartera = d.IdCartera,
					RequiereProducto = d.ParamProducto,
					RequiereDesde = d.ParamDesde,
					RequiereHasta = d.ParamHasta
				})
				.OrderBy(d => d.IdCartera).ThenBy(d => d.Reporte);

			return definicionesDto;
		}

		// --- INICIO DEL MÉTODO COMPLETO ---
		/// <summary>
		/// Ejecuta dinámicamente un reporte definido en la tabla ReportesAlCliente.
		/// Obtiene los nombres de los parámetros requeridos desde los metadatos de la BD.
		/// Puede ejecutar tanto Procedimientos Almacenados (SP) como Funciones de Tabla (Fn).
		/// Maneja reportes que devuelven múltiples conjuntos de resultados (tablas).
		/// </summary>
		/// <param name="servidor">El nombre del servidor donde se ejecutará la consulta (obtenido del claim).</param>
		/// <param name="definicion">Un objeto 'dynamic' que contiene la fila de configuración de ReportesAlCliente para el reporte solicitado.</param>
		/// <param name="parametrosUsuario">El DTO con los parámetros proporcionados por el usuario (fechas, idProducto, etc.).</param>
		/// <returns>
		/// Un diccionario donde cada clave es el nombre de una tabla devuelta por el reporte
		/// y el valor es una lista de objetos 'dynamic' que representan las filas de esa tabla.
		/// </returns>
		public async Task<Dictionary<string, IEnumerable<dynamic>>> GenerarReporteAsync(
					string servidor,
					int idEjecutivo,
					dynamic definicion,
					GenerarReporteRequestDto parametrosUsuario)
		{
			if (idEjecutivo <= 0)
				throw new ArgumentException("El ejecutivo autenticado no es válido.", nameof(idEjecutivo));

			var dapperParams = new DynamicParameters();
			var sqlBuilder = new StringBuilder(); // Solo para funciones
			string sqlFinal;
			CommandType commandTypeFinal;

			// Accedemos a las propiedades una vez
			bool esSP = definicion.EsProcedimientoOfunción;
			string baseDatos = definicion.BaseDatos;
			string esquema = string.IsNullOrWhiteSpace((string?)definicion.Esquema) ? "dbo" : definicion.Esquema;
			string funcionStoreOriginal = definicion.FunciónStore;
			bool nombresTabla = definicion.NombresTabla;
			bool paramDesde = definicion.ParamDesde;
			bool paramHasta = definicion.ParamHasta;
			bool paramProducto = definicion.ParamProducto;
			bool esAnalisisCartera = funcionStoreOriginal.Contains("AnalisisCartera", StringComparison.OrdinalIgnoreCase);
			short idCartera = definicion.IdCartera;
			short idReporte = definicion.IdReporte;

			// Nombre limpio del objeto (sin BD, con esquema si no es dbo, con corchetes)
			string funcionStoreLimpio = funcionStoreOriginal.Replace("[", "").Replace("]", "");
			if (funcionStoreLimpio.Contains(".."))
			{
				funcionStoreLimpio = funcionStoreLimpio.Split(new[] { ".." }, StringSplitOptions.RemoveEmptyEntries).LastOrDefault() ?? funcionStoreLimpio;
			}
			string nombreCalificado = $"[{esquema}].[{funcionStoreLimpio}]"; // Construimos Schema.Object

			string baseDatosParaConexion = baseDatos.StartsWith("db", StringComparison.OrdinalIgnoreCase)
											? baseDatos.Substring(2)
											: baseDatos;

			List<string> expectedParamNames; // No inicializamos aquí

			using var connection = _dbContextFactory.GetSqlConnection(servidor, baseDatosParaConexion);
			await connection.OpenAsync();

			// --- 1. Obtener Nombres de Parámetros Reales (SIEMPRE desde BD) ---
			// Limpiamos corchetes del nombre para la búsqueda en metadatos
			expectedParamNames = await GetRoutineParameterNamesAsync(connection, esquema, funcionStoreLimpio.Replace("[", "").Replace("]", ""));

			// Legacy construye argumentos posicionales en este orden. Se asignan
			// por ordinal SQL, no por el nombre formal (que puede variar por reporte).
			var valoresLegacy = new List<(object Value, DbType Type)>();
			if (esAnalisisCartera)
			{
				if (paramProducto)
				{
					valoresLegacy.Add((idCartera, DbType.Int16));
					valoresLegacy.Add((ObtenerValorProducto(parametrosUsuario, idCartera, idReporte), DbType.Int32));
				}
				valoresLegacy.Add((idEjecutivo, DbType.Int32));
			}
			else
			{
				bool usaFechaTipada = idCartera == 5 && idReporte == 21;
				if (paramDesde)
					valoresLegacy.Add(ConvertirFechaLegacy(parametrosUsuario.FechaDesde!.Value, usaFechaTipada));
				if (paramHasta)
					valoresLegacy.Add(ConvertirFechaLegacy(parametrosUsuario.FechaHasta!.Value, usaFechaTipada));
				if (paramProducto)
					valoresLegacy.Add((ObtenerValorProducto(parametrosUsuario, idCartera, idReporte), DbType.Int32));
			}

			if (expectedParamNames.Count < valoresLegacy.Count)
				throw new InvalidOperationException(
					$"La definición SQL del reporte {idReporte} tiene {expectedParamNames.Count} parámetros de entrada y Legacy envía {valoresLegacy.Count}.");

			for (int i = 0; i < valoresLegacy.Count; i++)
			{
				string dapperName = expectedParamNames[i].TrimStart('@');
				if (string.IsNullOrWhiteSpace(dapperName))
					throw new InvalidOperationException("La definición del reporte contiene un parámetro SQL sin nombre.");
				dapperParams.Add(dapperName, valoresLegacy[i].Value, valoresLegacy[i].Type);
			}

			// Parámetro de salida
			if (nombresTabla && esSP)
			{
				// En Legacy @NombresParam es la variable cliente enlazada al parámetro formal @NombresTablas.
				dapperParams.Add("NombresTablas", dbType: DbType.String, direction: ParameterDirection.Output, size: 8000);
			}

			// --- 3. Determinar SQL final y CommandType ---
			if (esSP)
			{
				sqlFinal = nombreCalificado; // [Schema].[NombreSP]
				commandTypeFinal = CommandType.StoredProcedure;
			}
			else // Es Función
			{
				sqlBuilder.Append($"SELECT * FROM {nombreCalificado}("); // [Schema].[NombreFn]
				sqlBuilder.Append(string.Join(", ", expectedParamNames.Take(valoresLegacy.Count))); // argumentos posicionales Legacy
				sqlBuilder.Append(')');
				sqlFinal = sqlBuilder.ToString();
				commandTypeFinal = CommandType.Text;
			}

			int commandTimeoutSeconds = 1800;
			// --- 4. Ejecutar y Procesar Resultados ---
			var tablas = new List<List<dynamic>>();
			using (var multi = await connection.QueryMultipleAsync(
				sqlFinal,
				dapperParams,
				commandType: commandTypeFinal,
				commandTimeout: commandTimeoutSeconds
				))
			{
				while (!multi.IsConsumed)
				{
					var tablaActual = await multi.ReadAsync<dynamic>();
					tablas.Add(tablaActual.ToList());
				}
			}

			// Dapper fija los parámetros OUTPUT al cerrar GridReader; leerlos antes
			// del using produce nombres vacíos aunque el procedimiento los haya enviado.
			string[] nombresTablaArray = (nombresTabla && esSP)
				? dapperParams.Get<string>("NombresTablas")?.Split('|') ?? Array.Empty<string>()
				: Array.Empty<string>();
			var resultados = new Dictionary<string, IEnumerable<dynamic>>();
			// Legacy detiene la exportación si el primer result set no contiene filas.
			if (tablas.Count == 0 || tablas[0].Count == 0)
				return resultados;

			for (int tableIndex = 0; tableIndex < tablas.Count; tableIndex++)
			{
				// Se conserva el contrato JSON existente: los result sets vacíos no se incluyen.
				if (tablas[tableIndex].Count == 0)
					continue;

				string nombreTabla = (nombresTablaArray.Length > tableIndex && !string.IsNullOrWhiteSpace(nombresTablaArray[tableIndex]))
					? nombresTablaArray[tableIndex].Trim()
					: $"Tabla{tableIndex + 1}";
				resultados.Add(nombreTabla, tablas[tableIndex]);
			}
			return resultados;
			// La conexión se cierra aquí
		}

		private static int ObtenerValorProducto(
			GenerarReporteRequestDto parametrosUsuario,
			short idCartera,
			short idReporte)
		{
			if (idCartera == 5 && idReporte == 21)
				return string.Equals(parametrosUsuario.Segmento, "Castigo", StringComparison.OrdinalIgnoreCase) ? 10 : 40;

			return parametrosUsuario.IdProducto
				?? throw new ArgumentException("El parámetro 'IdProducto' es requerido para este reporte.");
		}

		private static (object Value, DbType Type) ConvertirFechaLegacy(DateTime fecha, bool tipada)
		{
			if (tipada)
				return (fecha, DbType.DateTime);

			return (fecha.ToString("yyyy-MM-dd"), DbType.String);
		}


		/// <summary>
		/// Obtiene los nombres de los parámetros de un SP o Función desde los metadatos de SQL Server.
		/// </summary>
		private async Task<List<string>> GetRoutineParameterNamesAsync(SqlConnection connection, string schema, string routineName)
		{
			// Limpiamos corchetes aquí también por seguridad
			routineName = routineName.Replace("[", "").Replace("]", "");
			string sql = @"
                SELECT PARAMETER_NAME
                FROM INFORMATION_SCHEMA.PARAMETERS
                WHERE SPECIFIC_SCHEMA = @SchemaName
                  AND SPECIFIC_NAME = @RoutineName
                  AND PARAMETER_MODE = 'IN' -- Solo parámetros de entrada
                ORDER BY ORDINAL_POSITION;
            ";
			var parameters = await connection.QueryAsync<string>(sql, new { SchemaName = schema, RoutineName = routineName });
			return parameters.ToList();
		}
	}
}
