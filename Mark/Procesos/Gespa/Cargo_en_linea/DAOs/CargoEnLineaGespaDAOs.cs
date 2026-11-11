using CoorinWeb.Loki.Global;
using CoorinWeb.Loki.Mark.Auth.DAOs;
using Loki.DTOs.GespaDTOs;
using Loki.Mark.Procesos.Gespa.Cargo_en_linea.Interfaces;
using Microsoft.Data.SqlClient;
using System.Globalization;

namespace Loki.Mark.Procesos.Gespa.Cargo_en_linea.DAOs
{
    public class CargoEnLineaGespaDAOs : ICargoEnLineaGespaDAOs
    {
        private readonly CustomDbContextFactory _dbContFactory;
        private readonly DaoBase _daoBase;

        public CargoEnLineaGespaDAOs(IServiceProvider serviceProvider)
        {
            _dbContFactory = new CustomDbContextFactory(serviceProvider);
            _daoBase = new DaoBase();
        }

        public async Task<dynamic?> ValidateCargoEnLineaAutorizarBuscar(CargoEnLineaGespaAutorizarBuscar request)
        {
            var tipoBase = "Collection";
            var servidor = request.servidor;

            var sqlConnection = _dbContFactory.GetSqlConnection(servidor, tipoBase);

            var queryCargoEnLineaAutorizarBuscar = @"[4.6.CargosEnLínea]";

            return await _daoBase.ExecuteStoredProcedure(
                sqlConnection,
                queryCargoEnLineaAutorizarBuscar,
                new SqlParameter("@Selector", request.selector),
                new SqlParameter("@idCartera", request.idCartera)
            );


        }
        public async Task<dynamic?> ValidateCargoEnLineaAutorizar(CargoEnLineaAutorizar request)
        {
            var tipoBase = "Collection";
            var servidor = request.servidor;
            if (!int.TryParse(request.idCartera, NumberStyles.None, CultureInfo.InvariantCulture, out var idCartera) || idCartera <= 0)
                throw new ArgumentException("idCartera debe ser un entero positivo.", nameof(request.idCartera));

            var sqlConnection = _dbContFactory.GetSqlConnection(servidor, tipoBase);

            var queryCargoEnLineaAutorizar = @"[4.6.CargosEnLínea]";

            if (idCartera == 13 || idCartera == 9 || idCartera == 8)
            {
                return await _daoBase.ExecuteStoredProcedure(
                sqlConnection,
                queryCargoEnLineaAutorizar,
                new SqlParameter("@Selector", request.selector),
                new SqlParameter("@idCartera", idCartera),
                new SqlParameter("@FechaInicial", request.fechaInicial),
                new SqlParameter("@FechaFinal", request.fechaFinal),
                new SqlParameter("@Autorizacion", request.autorizacion),
                new SqlParameter("@idEjecutivo", request.idEjecutivo),
                new SqlParameter("@idCuenta", request.idCuenta),
                new SqlParameter("@Fecha_Insert", request.fechaInsert),
                new SqlParameter("@Segundo_Insert", request.segundoInsert),
                new SqlParameter("@Motivo", request.motivo)                
                );                
            }
            else
            {
                return await _daoBase.ExecuteStoredProcedure(
                sqlConnection,
                queryCargoEnLineaAutorizar,
                new SqlParameter("@Selector", request.selector),
                new SqlParameter("@idCartera", idCartera),
                new SqlParameter("@FechaInicial", request.fechaInicial),
                new SqlParameter("@FechaFinal", request.fechaFinal),
                new SqlParameter("@Autorizacion", request.autorizacion),
                new SqlParameter("@idEjecutivo", request.idEjecutivo),
                new SqlParameter("@idCuenta", request.idCuenta),
                new SqlParameter("@Fecha_Insert", request.fechaInsert),
                new SqlParameter("@Segundo_Insert", request.segundoInsert)                
                );
            }

        }

        public async Task<dynamic?> ValidateCargoEnLineaCorregirBuscar(CargoEnLineaCorregirBuscar request)
        {
            var tipoBase = "Collection";
            var servidor = request.servidor;

            var sqlConnection = _dbContFactory.GetSqlConnection(servidor, tipoBase);

            var queryCargoEnLineaAutorizarBuscar = @"[4.6.CargosEnLínea_Prueba]";

            return await _daoBase.ExecuteStoredProcedure(
                sqlConnection,
                queryCargoEnLineaAutorizarBuscar,
                new SqlParameter("@Selector", request.selector),
                new SqlParameter("@idCartera", request.idCartera)
            );


        }

        public async Task<dynamic?> ValidateCargoEnLineaCorregir(CargoEnLineaCorregir request)
        {
            var tipoBase = "Collection";
            var servidor = request.servidor;
            var vencimientoTexto = request.vencimiento;
            if (vencimientoTexto is null || vencimientoTexto.Length != 5 || vencimientoTexto[2] != '/' ||
                !char.IsAsciiDigit(vencimientoTexto[0]) || !char.IsAsciiDigit(vencimientoTexto[1]) ||
                !char.IsAsciiDigit(vencimientoTexto[3]) || !char.IsAsciiDigit(vencimientoTexto[4]) ||
                !int.TryParse(vencimientoTexto.AsSpan(0, 2), out var mes) ||
                !int.TryParse(vencimientoTexto.AsSpan(3, 2), out var anioCorto) ||
                mes is < 1 or > 12)
            {
                throw new ArgumentException("El vencimiento debe tener el formato MM/YY con un mes entre 01 y 12.", nameof(request.vencimiento));
            }
            var vencimiento = new DateTime(2000 + anioCorto, mes, 1);

            var sqlConnection = _dbContFactory.GetSqlConnection(servidor, tipoBase);

            var queryCargoEnLineaCorregir = @"UPDATE  dbCollection..CargosATM
                                        SET     Tarjeta = @Tarjeta,
                                                Vencimiento = @Vencimiento,
                                                Autorización = @Autorización,
                                                Monto = @Monto,
                                                Domiciliado = @Recurrente 
                                        WHERE   idCartera = @idCartera 
                                                AND idCuenta = @idCuenta 
                                                AND Fecha_Insert = CAST(LEFT(@Fecha, 10) AS DATE) 
                                                AND Segundo_Insert = @Segundo_Insert";

            var Tarjeta = new SqlParameter("@Tarjeta", request.tarjeta);
            var Vencimiento = new SqlParameter("@Vencimiento", vencimiento);
            var Autorización = new SqlParameter("@Autorización", request.autorizacion);
            var Monto = new SqlParameter("@Monto", request.monto);
            var Domiciliado = new SqlParameter("@Recurrente", request.recurrente);
            var idCartera = new SqlParameter("@idCartera", request.idCartera);
            var idCuenta = new SqlParameter("@idCuenta", request.idCuenta);
            var Fecha_Insert = new SqlParameter("@Fecha", request.fechaInsert);
            var Segundo_Insert = new SqlParameter("@Segundo_Insert", request.segundoInsert);


            var rowsAffected = await _daoBase.ExecuteNonQueryAsync(
                sqlConnection,
                queryCargoEnLineaCorregir,
                Tarjeta,
                Vencimiento,
                Autorización,
                Monto,
                Domiciliado,
                idCartera,
                idCuenta,
                Fecha_Insert,
                Segundo_Insert
            );
            return rowsAffected;
        }

    }
}
