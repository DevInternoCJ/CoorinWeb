using Loki.DTOs.ScriptsDTOs;
using CoorinWeb.Loki.Global;
using Microsoft.Data.SqlClient;
using CoorinWeb.Loki.Mark.Auth.DAOs;
using Loki.Mark.Administracion.Gespa.Scripts.Interfaces;
using System.Data;


namespace Loki.Mark.Administracion.Gespa.Scripts.DAOs
{
	public class ScriptsDAO : IScriptsDAO
	{
		private readonly CustomDbContextFactory _dbContFactory;
		private readonly DaoBase _daoBase;


		public ScriptsDAO(CustomDbContextFactory dbContFactory, DaoBase daoBase)
		{
			this._dbContFactory = dbContFactory;
			_daoBase = daoBase;
		}

		public async Task<int> InsertScript(string servidor, guardarScriptsDTO request, int idProducto, int idEjecutivo)
		{
			// Validaciones básicas: Asegúrate de que los IDs y el nombre/script no estén vacíos.
			if (idProducto <= 0)
			{
				throw new ArgumentException("El IdProducto debe ser un valor válido.", nameof(idProducto));
			}
			if (idEjecutivo <= 0)
			{
				throw new ArgumentException("El IdEjecutivo debe ser un valor válido.", nameof(idEjecutivo));
			}
			if (string.IsNullOrWhiteSpace(request.Nombre) || string.IsNullOrWhiteSpace(request.Script1))
			{
				throw new ArgumentException("El nombre y el script no pueden estar vacíos.");
			}
			var nombre = request.Nombre.Trim();
			var descripcion = request.Descripción?.Trim();

			const string tipoBase = "Collection";
			// Obtiene la conexión SQL. Asegúrate de que _dbContFactory.GetSqlConnection la abra.
			using (var sqlConnection = _dbContFactory.GetSqlConnection(servidor, tipoBase))
			{
				await sqlConnection.OpenAsync();
				using var transaction = sqlConnection.BeginTransaction(IsolationLevel.Serializable);
				try
				{
					// Legacy carga los scripts del producto activo y rechaza un nombre
					// ya existente antes de insertar. El bloqueo serializable evita
					// que dos requests simultáneos creen el mismo nombre para producto.
					using (var duplicateCommand = new SqlCommand(
						"SELECT TOP (1) 1 FROM dbCollection..Scripts WITH (UPDLOCK, HOLDLOCK) WHERE idProducto = @idProducto AND Nombre = @Nombre;",
						sqlConnection,
						transaction))
					{
						duplicateCommand.Parameters.AddWithValue("@idProducto", idProducto);
						duplicateCommand.Parameters.AddWithValue("@Nombre", nombre);
						var existe = await duplicateCommand.ExecuteScalarAsync();
						if (existe != null && existe != DBNull.Value)
							throw new ArgumentException("Script ya existente.", nameof(request.Nombre));
					}

					const string sqlQuery = "INSERT INTO dbCollection..Scripts (idProducto, Nombre, Descripción, Script, Fecha_Insert, idEjecutivo_Insert) " +
						"VALUES(@idProducto, @Nombre, @Descripcion, @Script, GETDATE(), @idEjecutivo); " +
						"SELECT SCOPE_IDENTITY();";

					using var insertCommand = new SqlCommand(sqlQuery, sqlConnection, transaction);
					insertCommand.Parameters.AddWithValue("@idProducto", idProducto);
					insertCommand.Parameters.AddWithValue("@Nombre", nombre);
					insertCommand.Parameters.AddWithValue("@Descripcion", (object?)descripcion ?? DBNull.Value);
					insertCommand.Parameters.AddWithValue("@Script", request.Script1);
					insertCommand.Parameters.AddWithValue("@idEjecutivo", idEjecutivo);

					var identity = await insertCommand.ExecuteScalarAsync();
					var newId = Convert.ToInt32(identity);
					await transaction.CommitAsync();
					return newId;
				}
				catch
				{
					await transaction.RollbackAsync();
					throw;
				}
			}
		}
		public async Task<int> UpdateScript(string servidor, actualizarScriptDTO request)
		{
			if (!request.IdScript.HasValue || request.IdScript.Value <= 0)
			{
				throw new ArgumentException("El IdScript debe ser un valor válido para actualizar.", nameof(request.IdScript));
			}
			if (request.IdProducto <= 0)
			{
				throw new ArgumentException("El IdProducto debe ser un valor válido.", nameof(request.IdProducto));
			}
			if (string.IsNullOrWhiteSpace(request.Nombre) || string.IsNullOrWhiteSpace(request.Script1))
			{
				throw new ArgumentException("El nombre y el script no pueden estar vacíos.");
			}

			var nombre = request.Nombre.Trim();
			var descripcion = request.Descripción?.Trim();

			const string tipoBase = "Collection";
			using (var sqlConnection = _dbContFactory.GetSqlConnection(servidor, tipoBase))
			{
				await sqlConnection.OpenAsync();
				using var transaction = sqlConnection.BeginTransaction(IsolationLevel.Serializable);
				try
				{
					using (var scriptCommand = new SqlCommand(
						"SELECT TOP (1) 1 FROM dbCollection..Scripts WITH (UPDLOCK, HOLDLOCK) WHERE idScript = @IdScript AND idProducto = @IdProducto;",
						sqlConnection,
						transaction))
					{
						scriptCommand.Parameters.AddWithValue("@IdScript", request.IdScript.Value);
						scriptCommand.Parameters.AddWithValue("@IdProducto", request.IdProducto);
						var perteneceAlProducto = await scriptCommand.ExecuteScalarAsync();
						if (perteneceAlProducto == null || perteneceAlProducto == DBNull.Value)
						{
							await transaction.RollbackAsync();
							return 0;
						}
					}

					using (var duplicateCommand = new SqlCommand(
						"SELECT TOP (1) 1 FROM dbCollection..Scripts WITH (UPDLOCK, HOLDLOCK) WHERE idProducto = @IdProducto AND Nombre = @Nombre AND idScript <> @IdScript;",
						sqlConnection,
						transaction))
					{
						duplicateCommand.Parameters.AddWithValue("@IdProducto", request.IdProducto);
						duplicateCommand.Parameters.AddWithValue("@Nombre", nombre);
						duplicateCommand.Parameters.AddWithValue("@IdScript", request.IdScript.Value);
						var existe = await duplicateCommand.ExecuteScalarAsync();
						if (existe != null && existe != DBNull.Value)
							throw new ArgumentException("Script ya existente.", nameof(request.Nombre));
					}

					const string sqlQuery = @"
						UPDATE dbCollection..Scripts
						SET Script = @Script, Nombre = @Nombre, Descripción = @Descripción
						WHERE idScript = @IdScript AND idProducto = @IdProducto";
					using var updateCommand = new SqlCommand(sqlQuery, sqlConnection, transaction);
					updateCommand.Parameters.AddWithValue("@Script", request.Script1);
					updateCommand.Parameters.AddWithValue("@Nombre", nombre);
					updateCommand.Parameters.AddWithValue("@Descripción", (object?)descripcion ?? DBNull.Value);
					updateCommand.Parameters.AddWithValue("@IdScript", request.IdScript.Value);
					updateCommand.Parameters.AddWithValue("@IdProducto", request.IdProducto);

					var rowsAffected = await updateCommand.ExecuteNonQueryAsync();
					await transaction.CommitAsync();
					return rowsAffected;
				}
				catch
				{
					await transaction.RollbackAsync();
					throw;
				}
			}
		}
        public async Task<int> DeleteScript(int idScript, string servidor, string nombreBaseDatos)
        {
            using var connection = _dbContFactory.GetSqlConnection(servidor, nombreBaseDatos);
            await connection.OpenAsync();

            const string sql = "DELETE FROM dbCollection..Scripts WHERE idScript = @idScript";
            using var command = new SqlCommand(sql, connection);
            command.Parameters.Add(new SqlParameter("@idScript", idScript));

            // Propagar errores de SQL para no confundirlos con “ID no existe”.
            // El controller usa 0 filas para responder NotFound.
            return await command.ExecuteNonQueryAsync();
        }

    }

}
