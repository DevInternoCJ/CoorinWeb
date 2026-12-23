import React, { useEffect, useRef, useState } from "react";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { getExportReportPayments } from "../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../utils/avisarError";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";
import {
    CampoCartera, CampoConsulta, CamposPeriodo, EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion,
} from "./FormularioInformacion";
import { accionAmpliar, aplicarCartera, useCarteraConConsultas, usePeriodo } from "./useFiltrosInformacion";

const TITULO = "Pagos reportados";
const JERARQUIA_MINIMA = 2;

const columnas = (fila) => ({
    Cartera: fila.Cartera,
    Cuenta: fila.Cuenta,
    "Nombre ejecutivo": fila.NombreEjecutivo,
    "Fecha pago": fila.FechaPago,
    Hora: fila.Hora,
    "Monto pago": fila.MontoPago,
    Referencia: fila.Referencia,
    Sucursal: fila.Sucursal,
});

const ReportingPaymentsContent = ({ setMostrarTabla }) => {
    const user = useUserStore((state) => state.user);
    const jerarquia = user?.Jerarquía ?? 0;
    const sinPermiso = Number(jerarquia) < JERARQUIA_MINIMA;
    const filtros = useCarteraConConsultas();
    const periodo = usePeriodo(filtros.cartera);
    const [buscando, setBuscando] = useState(false);
    const [resultado, setResultado] = useState(null);
    const montado = useRef(true);

    useEffect(() => {
        montado.current = true;
        return () => { montado.current = false; };
    }, []);

    const buscar = async (rango = periodo) => {
        const falta = filtros.cartera ? periodo.validar(rango) : "Selecciona una cartera.";
        if (falta) {
            notificarError(falta);
            return;
        }
        const { desde, hasta } = rango;
        setBuscando(true);
        setResultado(null);
        try {
            const respuesta = await getExportReportPayments({
                idCartera: filtros.cartera,
                idConsulta: filtros.consulta || "0",
                idProducto: user?.idProducto ?? 0,
                desde,
                hasta,
                jerarquia,
            });
            if (!montado.current) return;
            const datos = [respuesta?.data, respuesta?.data?.data].find(Array.isArray) ?? [];
            setResultado({ datos, rows: datos.map(columnas), archivo: `pagos_reportados_${desde}_a_${hasta}` });
            if (datos.length) setMostrarTabla?.(true);
        } catch (error) {
            if (!montado.current) return;
            if (error?.response?.status === 404) setResultado({ rows: [] });
            else notificarError("No se pudieron consultar los pagos reportados.", error);
        } finally {
            if (montado.current) setBuscando(false);
        }
    };

    const estado = () => {
        if (sinPermiso) return { titulo: `${TITULO} requiere jerarquía ${JERARQUIA_MINIMA} o superior`, detalle: "Solicita el acceso a tu supervisor." };
        if (buscando) return { titulo: "Consultando pagos reportados…", detalle: "Puede tardar unos segundos." };
        if (resultado) return { titulo: "Sin resultados", detalle: "No hay pagos reportados en el período elegido. Prueba con otra consulta o amplía las fechas.", accion: accionAmpliar(periodo, buscar) };
        return { titulo: "Consulta los pagos reportados", detalle: "Elige la consulta y el período. Después puedes descargar el resultado en Excel." };
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion titulo={TITULO} onSubmit={buscar} ocupado={buscando} deshabilitado={sinPermiso} accion="Buscar" accionOcupado="Buscando…" atajos={{ pantalla: "pagos-reportados", periodo, valores: { cartera: filtros.cartera, consulta: filtros.consulta }, onAplicar: (valores) => { setResultado(null); return aplicarCartera(filtros, valores); } }}>
                <CampoCartera id="pagos-reportados" filtros={filtros} onCambio={() => setResultado(null)} />
                <CampoConsulta id="pagos-reportados" filtros={filtros} />
                <CamposPeriodo id="pagos-reportados" periodo={periodo} />
            </FormularioInformacion>
            {resultado?.rows.length
                ? <ResultadosInformacion titulo={TITULO} rows={resultado.rows} onDescargar={() => exportDataToXLSX(resultado.datos, resultado.archivo)} />
                : <EstadoInformacion {...estado()} />}
        </SeccionInformacion>
    );
};

export default ReportingPaymentsContent;
