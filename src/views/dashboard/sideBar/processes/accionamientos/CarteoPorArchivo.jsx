import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import ResumenCarga from "../../../../../components/CargaArchivo/ResumenCarga";
import SelectorArchivo from "../../../../../components/CargaArchivo/SelectorArchivo";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import { useCargaPendiente } from "../../../../../components/Modal/cierreProtegido";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import CarteoService from "../../../../../services/processes/CarteoService";
import { notificarError } from "../../../../../utils/avisarError";
import { motivoCarga } from "../../../../../utils/motivoCarga";
import { hoyLocalIso } from "../../../../../utils/fechaLocal";
import { CampoCartera, EstadoInformacion, FormularioInformacion, ResultadosInformacion } from "../../consultations/information/FormularioInformacion";
import ErroresArchivo from "../managements/ErroresArchivo";
import { filasParaTabla } from "./leerExcel";
import { useArchivoExcel } from "./useArchivoExcel";

const COLUMNAS = 9;
const CONTENIDOS = [
    { value: "cuenta", label: "Números de cuenta" },
    { value: "expediente", label: "Números de expediente" },
];
const numero = (valor) => Number(valor ?? 0).toLocaleString("es-MX");

export default function CarteoPorArchivo({ filtros }) {
    const { cartera, carterasOptions } = filtros;
    const [selector, setSelector] = useState("cuenta");
    const [resultado, setResultado] = useState(null);
    const [cargando, setCargando] = useState(false);
    const [confirmar, setConfirmar] = useState(false);
    const { archivo, contenido, leyendo, elegir, limpiar } = useArchivoExcel(() => setResultado(null));

    const errores = useMemo(() => {
        if (!contenido) return [];
        const lista = [];
        if (contenido.encabezados.length !== COLUMNAS) lista.push(`El archivo tiene ${contenido.encabezados.length} columnas y se esperan ${COLUMNAS}.`);
        if (!contenido.filas.length) lista.push("El archivo no tiene filas para cargar.");
        return lista;
    }, [contenido]);
    const rows = useMemo(() => (contenido ? filasParaTabla(contenido) : []), [contenido]);
    const listo = Boolean(contenido) && !errores.length;
    const rechazadas = resultado?.filas ?? [];
    useCargaPendiente(listo && archivo, cargando);

    const cargar = async () => {
        setConfirmar(false);
        setCargando(true);
        try {
            const data = await CarteoService.cargarMasivo({ idCartera: Number(cartera), selector, archivoExcel: archivo });
            const texto = `Registros cargados: ${numero(data?.totalRegistrosInsertados)} de ${numero(data?.totalRegistrosLeidos)}.`;
            if (data?.errores?.length || !data?.totalRegistrosInsertados) toast.warning(texto);
            else toast.success(texto);
            setResultado({
                archivo: archivo.name,
                leidos: data?.totalRegistrosLeidos,
                cargados: data?.totalRegistrosInsertados,
                rechazados: (data?.errores ?? []).length,
                filas: (data?.errores ?? []),
                nombreExcel: `carteo_no_cargado_${hoyLocalIso()}`,
            });
            // Se limpia para no cargar dos veces el mismo archivo.
            limpiar();
        } catch (causa) {
            notificarError("No se pudo cargar el archivo de carteo.", causa);
        } finally {
            setCargando(false);
        }
    };

    const estado = () => {
        if (leyendo) return { titulo: "Revisando el archivo…" };
        if (resultado) return { titulo: "Puedes elegir otro archivo", detalle: "Aquí verás los registros antes de cargarlos." };
        return { titulo: "Elige el Excel con el carteo devuelto", detalle: "Aquí verás los registros antes de cargarlos." };
    };

    return (
        <>
            <FormularioInformacion titulo="Carga de carteo devuelto" onSubmit={() => setConfirmar(true)} ocupado={cargando} accionDeshabilitada={!listo || !cartera || leyendo} motivo={motivoCarga({ cartera, archivo, leyendo, listo })} accion="Cargar carteo" accionOcupado="Cargando…" ayuda={`Excel con encabezados y ${COLUMNAS} columnas, en el orden del formato de carteo.`}>
                <CampoCartera id="carteo-archivo" filtros={filtros} />
                <FloatingSelect id="carteo-archivo-selector" label="El archivo contiene" value={selector} onChange={(event) => setSelector(event.target.value)} options={CONTENIDOS} />
                <SelectorArchivo id="carteo-archivo-excel" archivo={archivo} onElegir={elegir} accept=".xlsx,.xls" etiqueta="Archivo de carteo devuelto" ocupado={leyendo} className="sm:col-span-2" />
            </FormularioInformacion>
            <ErroresArchivo errores={errores} />
            <ResumenCarga resumen={resultado} />
            {rechazadas.length > 0 ? (
                <ResultadosInformacion key="rechazadas" titulo={`Registros no cargados: ${numero(rechazadas.length)}`} rows={rechazadas} />
            ) : rows.length > 0 ? (
                <ResultadosInformacion key={archivo?.lastModified} titulo={listo ? "Archivo listo para cargar" : "Contenido del archivo"} rows={rows} />
            ) : <EstadoInformacion {...estado()} />}
            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={cargar} title="Confirmar carga" confirmText="Cargar carteo">
                <p>¿Cargar {numero(rows.length)} registros en {carterasOptions.find((opcion) => opcion.value === String(cartera))?.label ?? "la cartera elegida"}?</p>
            </ConfirmModal>
        </>
    );
}
