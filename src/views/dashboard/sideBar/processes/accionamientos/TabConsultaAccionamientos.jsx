import React, { useEffect, useRef, useState } from "react";
import CarteoService from "../../../../../services/processes/CarteoService";
import { notificarError } from "../../../../../utils/avisarError";
import { FALTA_CARTERA } from "../../../../../utils/motivoCarga";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";
import {
    CampoCartera, CampoConsulta, CamposPeriodo, EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion,
} from "../../consultations/information/FormularioInformacion";
import { accionAmpliar, aplicarCartera, useCarteraConConsultas, usePeriodo } from "../../consultations/information/useFiltrosInformacion";

export default function ConsultaContent() {
    const filtros = useCarteraConConsultas();
    const { cartera } = filtros;
    const periodo = usePeriodo(cartera);
    const [resultado, setResultado] = useState(null);
    const [estado, setEstado] = useState("inicio");
    // Si cambia la cartera o se cierra, la respuesta pendiente se descarta.
    const turno = useRef(0);

    useEffect(() => () => { turno.current += 1; }, []);

    const reiniciar = () => {
        turno.current += 1;
        setResultado(null);
        setEstado("inicio");
    };

    const consultar = async (rango = periodo) => {
        const error = periodo.validar(rango);
        if (error) return notificarError(error);
        const { desde, hasta } = rango;
        const actual = ++turno.current;
        setEstado("cargando");
        setResultado(null);
        try {
            const data = await CarteoService.consultar({
                idCartera: Number(cartera),
                idConsulta: Number(filtros.consulta) || 0,
                fechaDesde: `${desde}T00:00:00`,
                fechaHasta: `${hasta}T00:00:00`,
            });
            if (actual !== turno.current) return;
            setResultado({ rows: Array.isArray(data) ? data : [], desde, hasta });
            setEstado("listo");
        } catch (causa) {
            if (actual !== turno.current) return;
            setEstado("error");
            notificarError("No se pudo consultar el carteo devuelto.", causa);
        }
    };

    const vacio = {
        inicio: { titulo: "Elige el período y presiona Consultar", detalle: "Verás las cartas devueltas y podrás descargarlas en Excel." },
        cargando: { titulo: "Consultando carteo devuelto…" },
        error: { titulo: "No se pudo consultar el carteo devuelto", detalle: "Presiona Consultar para intentarlo de nuevo.", tono: "alerta" },
        listo: { titulo: "No hay carteo devuelto en este período", detalle: "Prueba con otra consulta o amplía las fechas.", accion: accionAmpliar(periodo, consultar) },
    }[estado];

    return (
        <SeccionInformacion>
            <FormularioInformacion titulo="Consulta de carteo devuelto" onSubmit={consultar} ocupado={estado === "cargando"} accionDeshabilitada={!cartera} motivo={FALTA_CARTERA} atajos={{ pantalla: "consulta-carteo", periodo, valores: { cartera: filtros.cartera, consulta: filtros.consulta }, onAplicar: (valores) => { reiniciar(); return aplicarCartera(filtros, valores); } }} accion="Consultar" accionOcupado="Consultando…">
                <CampoCartera id="consulta-carteo" filtros={filtros} onCambio={reiniciar} />
                <CampoConsulta id="consulta-carteo" filtros={filtros} />
                <CamposPeriodo id="consulta-carteo" periodo={periodo} />
            </FormularioInformacion>
            {resultado?.rows.length ? (
                <ResultadosInformacion
                    titulo="Carteo devuelto"
                    rows={resultado.rows}
                    onDescargar={() => exportDataToXLSX(resultado.rows, `carteo_devuelto_${resultado.desde}_a_${resultado.hasta}`)}
                />
            ) : <EstadoInformacion {...vacio} />}
        </SeccionInformacion>
    );
}
