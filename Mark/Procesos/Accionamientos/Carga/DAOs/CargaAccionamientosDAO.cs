// Ubicación: /Mark/Procesos/Accionamientos/DAOs/CargaAccionamientosDAO.cs
using CoorinWeb.Loki.Global;
using Dapper;
using Loki.DTOs.Procesos.Accionamientos.CargaDTOs;
using Loki.Mark.Procesos.Accionamientos.Carga.Interfaces;
using Loki.Global;
using Microsoft.Data.SqlClient; // Necesario para SqlBulkCopy
using System;
using System.Collections.Generic;
using System.Data;
using System.Threading.Tasks;

namespace Loki.Mark.Procesos.Accionamientos.Carga.DAOs
{
    public class CargaAccionamientosDAO : ICargaAccionamientosDAO
    {
        private readonly IDbContextFactory _dbContextFactory;

        public CargaAccionamientosDAO(IDbContextFactory dbContextFactory)
        {
            _dbContextFactory = dbContextFactory;
        }

        public async Task<int> ObtenerJerarquiaEjecutivoAsync(string servidor, int idEjecutivo)
        {
            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            return await ClasesCoorinMethods.ObtenerJerarquiaEjecutivo(connection, idEjecutivo);
        }

        public async Task CrearTablaTemporalAsync(string servidor, int idEjecutivo, string tema, int idAcercamiento, int idCartera, bool esPorTipo)
        {
            // Selecciona el SP correcto basado en si la carga es "Por Tipo" o normal
            string spName = esPorTipo ? "dbComplemento.dbo.[1.2.1.CreaTablaTempExpTipo]" : "dbComplemento.dbo.[1.2.CreaTablaTempExp]";

            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            var parametros = new DynamicParameters();
            parametros.Add("idEjecutivo", idEjecutivo);
            parametros.Add("Tema", tema); // Ej: "Accionamientos"
                                          // El SP original para tipo (1.2.1) a veces usa parámetros extra, ajustamos según el código original
            // El flujo Legacy entrega estos dos parámetros también para una
            // carga normal, independientemente de la cartera.
            parametros.Add("idAcercamiento", idAcercamiento);
            parametros.Add("idCartera", idCartera);
            if (esPorTipo) parametros.Add("Tipo", 1); // Parámetro hardcodeado en el original

            await connection.ExecuteAsync(spName, parametros, commandType: CommandType.StoredProcedure);
        }

        public async Task CrearTablaTemporalCatalogoAsync(string servidor, int idEjecutivo)
        {
            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            await connection.ExecuteAsync(
                "dbComplemento.dbo.[1.2.CreaTablaTempExp]",
                new { idEjecutivo },
                commandType: CommandType.StoredProcedure);
        }

        public async Task RealizarBulkCopyAsync(string servidor, DataTable datos, string nombreTablaDestino)
        {
            // SqlBulkCopy requiere una conexión SqlConnection abierta explícitamente.
            // Usamos la base dbComplemento donde se crean las tablas temporales según el original.
            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Complemento");
            await connection.OpenAsync();

            using var bulkCopy = new SqlBulkCopy(connection);
            bulkCopy.DestinationTableName = nombreTablaDestino;
            bulkCopy.BulkCopyTimeout = 1800; // 30 minutos, igual que el original

            // Mapeo simple: asume que las columnas del DataTable coinciden en orden con la destino
            // Si se requiere mapeo por nombre, se añadirían aquí los ColumnMappings.

            await bulkCopy.WriteToServerAsync(datos);
        }

        public async Task<IEnumerable<dynamic>> ProcesarCargaAsync(string servidor, int idCartera, int idEjecutivo, int idAcercamiento, string nombrePaquete, string descripcion, string baseDatos, DateTime fechaInsert, bool esPorTipo)
        {
            string spName = esPorTipo ? "dbComplemento.dbo.[1.3.1.InsertaAccionamientosExpTipo]" : "dbComplemento.dbo.[1.3.InsertaAccionamientosExp]";

            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            var parametros = new DynamicParameters();
            parametros.Add("idCartera", idCartera);
            parametros.Add("idEjecutivo", idEjecutivo);
            parametros.Add("idAcercamiento", idAcercamiento);
            parametros.Add("NombrePaquete", nombrePaquete);
            parametros.Add("Descripcion", descripcion);
            parametros.Add("Base", baseDatos); // "dbCollection.." o "dbComplemento.."
            parametros.Add("FechaInsert", fechaInsert.Date);

            // Este SP devuelve los registros que fallaron (errores)
            return await connection.QueryAsync<dynamic>(spName, parametros, commandType: CommandType.StoredProcedure, commandTimeout: 600);
        }

        public async Task<IEnumerable<dynamic>> InsertarCatalogoAccionamientosAsync(string servidor, int idCartera, int idEjecutivo, DateTime fechaInsert)
        {
            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            var parametros = new DynamicParameters();
            parametros.Add("idCartera", idCartera);
            parametros.Add("idEjecutivo", idEjecutivo);
            parametros.Add("FechaInsert", fechaInsert.Date);
            parametros.Add("Activo", 1);

            return await connection.QueryAsync<dynamic>(
                "[dbCollection].[dbo].[7.2.InsertaCatalogoAcc]",
                parametros,
                commandType: CommandType.StoredProcedure,
                commandTimeout: 600);
        }

        public async Task<IEnumerable<CatalogoAccionamientoDto>> ObtenerCatalogoAccionamientosAsync(string servidor)
        {
            const string sql = @"
                SELECT Mensaje, TipoMensaje, Descuento, Pagos, Activo
                FROM [dbCollection].[dbo].[CatalogoAccionamientos]
                WHERE IdCartera = 1";

            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            await connection.OpenAsync();
            return await connection.QueryAsync<CatalogoAccionamientoDto>(sql);
        }

        public async Task<int> ActualizarCatalogoAccionamientosAsync(string servidor, IReadOnlyCollection<CatalogoAccionamientoDto> registros)
        {
            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            await connection.OpenAsync();
            using var transaction = await connection.BeginTransactionAsync();

            const string actualizarDescuento = @"
                UPDATE [dbCollection].[dbo].[CatalogoAccionamientos]
                SET Descuento = @Descuento
                WHERE IdCartera = 1 AND TipoMensaje = @TipoMensaje AND Mensaje = @Mensaje AND Descuento IS NOT NULL";
            const string actualizarPagos = @"
                UPDATE [dbCollection].[dbo].[CatalogoAccionamientos]
                SET Pagos = @Pagos
                WHERE IdCartera = 1 AND TipoMensaje = @TipoMensaje AND Mensaje = @Mensaje AND Pagos IS NOT NULL";
            const string actualizarActivo = @"
                UPDATE [dbCollection].[dbo].[CatalogoAccionamientos]
                SET Activo = @Activo
                WHERE IdCartera = 1 AND TipoMensaje = @TipoMensaje AND Mensaje = @Mensaje";

            var filasAfectadas = 0;
            foreach (var registro in registros)
            {
                if (registro.Descuento.HasValue)
                    filasAfectadas += await connection.ExecuteAsync(actualizarDescuento, registro, transaction);

                if (registro.Pagos.HasValue)
                    filasAfectadas += await connection.ExecuteAsync(actualizarPagos, registro, transaction);

                filasAfectadas += await connection.ExecuteAsync(actualizarActivo, registro, transaction);
            }

            await transaction.CommitAsync();
            return filasAfectadas;
        }

        public async Task RegistrarLogProcesoAsync(string servidor, int idCartera, int idEjecutivo, string nombreArchivo, int totalRegistros, int insertados)
        {
            string sql = @"
                INSERT INTO [dbCollection].[dbo].[LogProceso] 
                (Fecha1Hora, IdCartera, IdEjecutivo_Insert, Archivo, Registros, Dominio, Computadora, Usuario, Insertados, Error, Proceso) 
                VALUES 
                (@Fecha, @IdCartera, @IdEjecutivo, @Archivo, @Total, @Dominio, @PC, @Usuario, @Insertados, 'CORRECTO', 3)";

            using var connection = _dbContextFactory.GetSqlConnection(servidor, "Collection");
            var p = new
            {
                Fecha = DateTime.Now.ToString("yyyy/MM/dd HH:mm:ss"),
                IdCartera = idCartera,
                IdEjecutivo = idEjecutivo,
                Archivo = nombreArchivo,
                Total = totalRegistros,
                Dominio = "API",
                PC = "SERVER-API",
                Usuario = idEjecutivo,
                Insertados = insertados
            };
            await connection.ExecuteAsync(sql, p);
        }
    }
}
