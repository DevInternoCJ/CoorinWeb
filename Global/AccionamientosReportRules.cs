namespace Loki.Global;

internal static class AccionamientosReportRules
{
    public static DateTime ObtenerFechaMinima(int idCartera, DateTime fechaActual)
    {
        if (idCartera == 1)
            return new DateTime(2016, 1, 1);

        var fechaHaceUnAnio = fechaActual.AddYears(-1);
        return new DateTime(fechaHaceUnAnio.Year, fechaHaceUnAnio.Month, 1);
    }
}
