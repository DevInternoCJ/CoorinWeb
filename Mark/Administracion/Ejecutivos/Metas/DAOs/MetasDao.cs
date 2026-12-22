using CoorinWeb.Loki.Global;
using Dapper;
using Loki.DTOs.EjecutivosDTO;
using Loki.Mark.Administracion.Ejecutivos.Metas.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using System.Data;

namespace Loki.Mark.Administracion.Ejecutivos.Metas.DAOs
{
    public class MetasDao : IMetasDAOs
    {
        private readonly IDbContextFactory _dbContFactory;

        public MetasDao(IDbContextFactory dbContFactory)
        {
            _dbContFactory = dbContFactory;
        }

        public async Task<ActionResult<MetasResponse>> EstableceMetaEjecutivo(EjecutivosMetasDto model, string servidor)
        {
            try
            {
                if (model == null)
                {
                    return new NotFoundObjectResult(new { errors = "El modelo no puede ser nulo." });
                }
                if (string.IsNullOrEmpty(servidor))
                {
                    return new NotFoundObjectResult(new { errors = "El servidor no puede ser nulo o vacío." });
                }

                // Validaciones adicionales
                decimal iMontoCumplido = model.MontoCumplido;
                decimal iSaldoSolucionado = model.SaldoSolucionado ?? 0;
                int iNegociaciones = model.Negociaciones;
                int iCumplimientos = model.Cumplimientos;
                int iTitulares = model.Titulares;
                int iCuentas = model.Cuentas;

                TimeSpan tsHoraEntrada = model.HoraEntrada ?? TimeSpan.Zero;
                TimeSpan tsHoraSalida = model.HoraSalida ?? TimeSpan.Zero;

                // Validación 1: Monto Cumplido vs Saldo Solucionado
                if (iMontoCumplido > 0 && iSaldoSolucionado > 0 && iSaldoSolucionado <= iMontoCumplido)
                {
                    return new NotFoundObjectResult(new { errors = "El monto cumplido debe ser menor al saldo solucionado." });
                }

                // Validación 2: Negociaciones vs Cumplimientos
                if (iNegociaciones > 0 && iCumplimientos > 0 && iNegociaciones < iCumplimientos)
                {
                    return new NotFoundObjectResult(new { errors = "Los cumplimientos deben ser menor o igual a las negociaciones." });
                }

                // Validación 3: Titulares vs Negociaciones
                if (iTitulares > 0 && iNegociaciones > 0 && iTitulares <= iNegociaciones)
                {
                    return new NotFoundObjectResult(new { errors = "Las negociaciones deben ser menor a los contactos con titulares." });
                }

                // Validación 4: Cuentas vs Titulares
                if (iCuentas > 0 && iTitulares > 0 && iCuentas <= iTitulares)
                {
                    return new NotFoundObjectResult(new { errors = "Los contactos con titulares deben ser menor a las cuentas tocadas." });
                }

                // Validación 5: Horario de entrada (7-15 horas)
                if (tsHoraEntrada.Hours < 7 || tsHoraEntrada.Hours > 15)
                {
                    return new NotFoundObjectResult(new { errors = "El horario de entrada debe de ser entre las 7 y 15 horas." });
                }

                // Validación 6: Horario de salida (12-22 horas)
                if (tsHoraSalida.Hours < 12 || tsHoraSalida.Hours > 22)
                {
                    return new NotFoundObjectResult(new { errors = "El horario de salida debe de ser entre las 12 y 22 horas." });
                }

                // Validación 7: Horario entrada vs salida
                if (tsHoraEntrada >= tsHoraSalida)
                {
                    return new NotFoundObjectResult(new { errors = "El horario de salida debe de ser después del horario de entrada." });
                }

                string tipoBase = "Collection";

                using (var connection = _dbContFactory.GetSqlConnection(servidor, tipoBase))
                {
                    await connection.OpenAsync();

                    var parameters = new
                    {
                        IdEjecutivo = model.IdEjecutivo,
                        Cuentas = model.Cuentas,
                        Titulares = model.Titulares,
                        Negociaciones = model.Negociaciones,
                        Cumplimientos = model.Cumplimientos,
                        MontoCumplido = model.MontoCumplido,
                        SaldoSolucionado = model.SaldoSolucionado,
                        Segmento = model.Segmento,
                        HoraEntrada = model.HoraEntrada,
                        HoraSalida = model.HoraSalida
                    };

                    int result;
                    if (model.Nuevo == 1)
                    {
                        // Insertar nueva meta
                        var query = @"INSERT INTO MetasEjecutivo 
                             (idEjecutivo, Fecha_Update, Cuentas, Titulares, Negociaciones, 
                              Cumplimientos, MontoCumplido, SaldoSolucionado, Segmento, HoraEntrada, HoraSalida)
                             VALUES (@IdEjecutivo, GETDATE(), @Cuentas, @Titulares, @Negociaciones, 
                                     @Cumplimientos, @MontoCumplido, @SaldoSolucionado, @Segmento, @HoraEntrada, @HoraSalida)";

                        result = await connection.ExecuteAsync(query, parameters);
                    }
                    else if (model.Nuevo == 0)
                    {
                        // Legacy (frmMetasEjecutivos): un campo vacío o en 0 conserva lo guardado,
                        // salvo SaldoSolucionado, que se borra. La captura se compara con lo guardado.
                        var guardada = await connection.QueryFirstOrDefaultAsync<(int Cuentas, int Titulares, int Negociaciones, int Cumplimientos, decimal MontoCumplido)>(
                            @"SELECT CAST(ISNULL(Cuentas, 0) AS int), CAST(ISNULL(Titulares, 0) AS int), CAST(ISNULL(Negociaciones, 0) AS int),
                                     CAST(ISNULL(Cumplimientos, 0) AS int), CAST(ISNULL(MontoCumplido, 0) AS decimal(19, 4))
                              FROM MetasEjecutivo WHERE idEjecutivo = @IdEjecutivo", new { model.IdEjecutivo });
                        int cuentas = iCuentas > 0 ? iCuentas : guardada.Cuentas;
                        int titulares = iTitulares > 0 ? iTitulares : guardada.Titulares;
                        int negociaciones = iNegociaciones > 0 ? iNegociaciones : guardada.Negociaciones;
                        int cumplimientos = iCumplimientos > 0 ? iCumplimientos : guardada.Cumplimientos;
                        decimal montoCumplido = iMontoCumplido > 0 ? iMontoCumplido : guardada.MontoCumplido;

                        string? conflicto = null;
                        if (iSaldoSolucionado > 0 && iSaldoSolucionado <= montoCumplido)
                            conflicto = "El monto cumplido debe ser menor al saldo solucionado.";
                        else if ((iNegociaciones > 0 || iCumplimientos > 0) && negociaciones > 0 && negociaciones < cumplimientos)
                            conflicto = "Los cumplimientos deben ser menor o igual a las negociaciones.";
                        else if ((iTitulares > 0 || iNegociaciones > 0) && titulares > 0 && negociaciones > 0 && titulares <= negociaciones)
                            conflicto = "Las negociaciones deben ser menor a los contactos con titulares.";
                        else if ((iCuentas > 0 || iTitulares > 0) && cuentas > 0 && titulares > 0 && cuentas <= titulares)
                            conflicto = "Los contactos con titulares deben ser menor a las cuentas tocadas.";
                        if (conflicto != null)
                            return new NotFoundObjectResult(new { errors = $"{conflicto} Se comparó con las metas ya guardadas del ejecutivo {model.IdEjecutivo}." });

                        // Actualizar meta existente
                        var query = @"UPDATE MetasEjecutivo SET
                             Fecha_Update = GETDATE(),
                             Cuentas = CASE WHEN @Cuentas > 0 THEN @Cuentas ELSE Cuentas END,
                             Titulares = CASE WHEN @Titulares > 0 THEN @Titulares ELSE Titulares END,
                             Negociaciones = CASE WHEN @Negociaciones > 0 THEN @Negociaciones ELSE Negociaciones END,
                             Cumplimientos = CASE WHEN @Cumplimientos > 0 THEN @Cumplimientos ELSE Cumplimientos END,
                             MontoCumplido = CASE WHEN @MontoCumplido > 0 THEN @MontoCumplido ELSE MontoCumplido END,
                             SaldoSolucionado = CASE WHEN @SaldoSolucionado > 0 THEN @SaldoSolucionado ELSE NULL END,
                             Segmento = COALESCE(NULLIF(LTRIM(RTRIM(@Segmento)), ''), Segmento),
                             HoraEntrada = @HoraEntrada,
                             HoraSalida = @HoraSalida
                             WHERE idEjecutivo = @IdEjecutivo";

                        result = await connection.ExecuteAsync(query, parameters);
                    }
                    else
                    {
                        return new NotFoundObjectResult(new { errors = "Valor inválido para el campo Nuevo." });
                    }

                    return new OkObjectResult(new { success = true, affectedRows = result });
                }
            }
            catch (SqlException sqlEx)
            {
                return new NotFoundObjectResult(new { errors = $"Error de base de datos: {sqlEx.Message}" });
            }
            catch (Exception ex)
            {
                return new NotFoundObjectResult(new { errors = $"Error inesperado: {ex.Message}" });
            }
        }
    }
}