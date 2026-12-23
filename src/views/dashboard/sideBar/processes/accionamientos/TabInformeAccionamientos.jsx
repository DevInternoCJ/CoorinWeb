import React, { useEffect, useRef, useState } from "react";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { getAccionamientosInforme } from "../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../utils/avisarError";
import { FALTA_CARTERA } from "../../../../../utils/motivoCarga";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";
import {
    CampoCartera, CampoConsulta, CamposPeriodo, EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion,
} from "../../consultations/information/FormularioInformacion";
import { accionAmpliar, aplicarCartera, useCarteraConConsultas, usePeriodo } from "../../consultations/information/useFiltrosInformacion";
import Casilla from "./Casilla";

// Valores de TipoConteoAccionamiento en NORI.
const DETALLE = "0";
const TIPOS_INFORME = [
    { value: DETALLE, label: "Detalle" },
    { value: "1", label: "Contar accionamientos" },
    { value: "2", label: "Contar cuentas" },
];
const ACERCAMIENTOS_INFORME = { includeValues: [1604, 1605, 1606, 1607, 1608, 1609] };

const estaVacio = (valor) => valor === null || valor === undefined || valor === "";

export default function InformeContent() {
    const filtros = useCarteraConConsultas();
    const { cartera } = filtros;
    const periodo = usePeriodo(cartera);
    const [tipo, setTipo] = useState(DETALLE);
    const [acercamiento, setAcercamiento] = useState("");
    const [usarComplemento, setUsarComplemento] = useState(false);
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

    const generar = async (rango = periodo) => {
        const error = periodo.validar(rango);
        if (error) return notificarError(error);
        const { desde, hasta } = rango;
        const actual = ++turno.current;
        setEstado("cargando");
        setResultado(null);
        try {
            const data = await getAccionamientosInforme({
                idCartera: Number(cartera),
                idConsulta: Number(filtros.consulta) || 0,
                // Legacy: el acercamiento solo filtra el detalle.
                idAcercamiento: tipo === DETALLE ? Number(acercamiento) || 0 : 0,
                fechaDesde: desde,
                fechaHasta: hasta,
                conteo: Number(tipo),
                usarComplemento,
            });
            if (actual !== turno.current) return;
            const filas = Array.isArray(data) ? data : [];
            // NORI agrega al final una fila de totales; en el detalle suele llegar vacía.
            const sinTotales = filas.length > 0 && Object.values(filas.at(-1)).every(estaVacio);
            setResultado({ rows: sinTotales ? filas.slice(0, -1) : filas, conTotales: !sinTotales, desde, hasta });
            setEstado("listo");
        } catch (causa) {
            if (actual !== turno.current) return;
            // NORI responde 404 cuando el período no tiene accionamientos: no es un error.
            if (causa?.response?.status === 404) return setEstado("listo");
            setEstado("error");
            notificarError("No se pudo generar el informe de accionamientos.", causa);
        }
    };

    const vacio = {
        inicio: { titulo: "Elige los filtros y presiona Generar informe", detalle: "El detalle lista cada accionamiento; los otros tipos muestran totales." },
        cargando: { titulo: "Generando informe…" },
        error: { titulo: "No se pudo generar el informe", detalle: "Presiona Generar informe para intentarlo de nuevo.", tono: "alerta" },
        listo: { titulo: "No hay accionamientos con estos filtros", detalle: "Prueba con otro acercamiento o amplía las fechas.", accion: accionAmpliar(periodo, generar) },
    }[estado];

    const aplicar = (valores) => {
        reiniciar();
        if (!aplicarCartera(filtros, valores)) return false;
        setTipo(valores.tipo);
        setAcercamiento(valores.acercamiento);
        setUsarComplemento(valores.usarComplemento);
        return true;
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion titulo="Informe de accionamientos" onSubmit={generar} ocupado={estado === "cargando"} accionDeshabilitada={!cartera} motivo={FALTA_CARTERA} atajos={{ pantalla: "informe-accionamientos", periodo, valores: { cartera: filtros.cartera, consulta: filtros.consulta, tipo, acercamiento, usarComplemento }, onAplicar: aplicar }} accion="Generar informe" accionOcupado="Generando…">
                <CampoCartera id="informe-accionamientos" filtros={filtros} onCambio={reiniciar} />
                <CampoConsulta id="informe-accionamientos" filtros={filtros} />
                <FloatingSelect id="informe-accionamientos-tipo" label="Tipo de informe" value={tipo} onChange={(event) => setTipo(event.target.value)} options={TIPOS_INFORME} />
                {tipo === DETALLE && (
                    <CatalogSelect id="informe-accionamientos-acercamiento" label="Acercamiento (opcional)" catalogId={8} filter={ACERCAMIENTOS_INFORME} value={acercamiento} onChange={(event) => setAcercamiento(event.target.value)} />
                )}
                <CamposPeriodo id="informe-accionamientos" periodo={periodo} />
                <Casilla checked={usarComplemento} onChange={setUsarComplemento}>Usar complemento</Casilla>
            </FormularioInformacion>
            {resultado?.rows.length ? (
                <ResultadosInformacion
                    titulo="Accionamientos"
                    rows={resultado.rows}
                    hasTotals={resultado.conTotales}
                    onDescargar={() => exportDataToXLSX(resultado.rows, `informe_accionamientos_${resultado.desde}_a_${resultado.hasta}`)}
                />
            ) : <EstadoInformacion {...vacio} />}
        </SeccionInformacion>
    );
}
