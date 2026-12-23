import React, { useEffect, useMemo, useRef, useState } from "react";
import DatePicker from "../../../../../components/Select/DatePicker";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { getSuperInfoExcel } from "../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../utils/avisarError";
import { FALTA_CARTERA } from "../../../../../utils/motivoCarga";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";
import {
    CampoCartera, EstadoInformacion, FormularioInformacion, ResultadosInformacion,
} from "../../consultations/information/FormularioInformacion";
import { accionAmpliar, usePeriodo } from "../../consultations/information/useFiltrosInformacion";

const paraMostrar = (fila) => ({
    ...fila,
    Cuenta: String(fila.Cuenta ?? "").trim(),
    Realizado: fila.Realizado ? "Sí" : "No",
});

export default function ConsultarRevisiones({ filtros }) {
    // Legacy (frmRevisiónSupervisor): la jerarquía 1 consulta, pero no exporta.
    const puedeExportar = useUserStore((state) => String(state.user?.Jerarquía ?? state.user?.jerarquia ?? "") !== "1");
    const { cartera } = filtros;
    const periodo = usePeriodo(cartera);
    const [resultado, setResultado] = useState(null);
    const [estado, setEstado] = useState("inicio");
    const vigente = useRef(true);

    useEffect(() => {
        vigente.current = true;
        return () => { vigente.current = false; };
    }, []);

    const rows = useMemo(() => (resultado?.rows ?? []).map(paraMostrar), [resultado]);

    const cambiarDesde = (valor) => {
        periodo.setDesde(valor);
        // Legacy: Hasta nunca queda antes de Desde.
        if (valor && periodo.hasta && valor > periodo.hasta) periodo.setHasta(valor);
    };

    const buscar = async (rango = periodo) => {
        const error = periodo.validar(rango);
        if (error) return notificarError(error);
        const { desde, hasta } = rango;
        setEstado("cargando");
        setResultado(null);
        try {
            const data = await getSuperInfoExcel(cartera, desde, hasta);
            if (!vigente.current) return;
            setResultado({ rows: Array.isArray(data) ? data : [], desde, hasta });
            setEstado("listo");
        } catch (causa) {
            if (!vigente.current) return;
            setEstado("error");
            notificarError("No se pudieron consultar las cuentas.", causa);
        }
    };

    const vacio = {
        inicio: { titulo: "Elige el período y presiona Buscar", detalle: "Verás las cuentas asignadas a revisión y su resultado." },
        cargando: { titulo: "Consultando cuentas…" },
        error: { titulo: "No se pudieron consultar las cuentas", detalle: "Presiona Buscar para intentarlo de nuevo.", tono: "alerta" },
        listo: { titulo: "No hay cuentas para revisión en este período", detalle: "Revisa la cartera o amplía las fechas.", accion: accionAmpliar(periodo, buscar) },
    }[estado];

    return (
        <>
            <FormularioInformacion titulo="Consultar revisiones" onSubmit={buscar} ocupado={estado === "cargando"} accionDeshabilitada={!cartera} motivo={FALTA_CARTERA} atajos={{ periodo }} accion="Buscar" accionOcupado="Buscando…">
                <CampoCartera id="supervisor" filtros={filtros} />
                <DatePicker id="supervisor-desde" label="Desde" value={periodo.desde} onChange={cambiarDesde} min={periodo.minima} max={periodo.maxima} />
                <DatePicker id="supervisor-hasta" label="Hasta" value={periodo.hasta} onChange={periodo.setHasta} min={periodo.desde || periodo.minima} max={periodo.maxima} />
            </FormularioInformacion>

            {rows.length > 0 ? (
                <ResultadosInformacion
                    titulo="Cuentas a revisión"
                    rows={rows}
                    onDescargar={puedeExportar ? () => exportDataToXLSX(resultado.rows, `supervisor_${resultado.desde}_a_${resultado.hasta}`) : undefined}
                />
            ) : (
                <EstadoInformacion {...vacio} />
            )}
        </>
    );
}
