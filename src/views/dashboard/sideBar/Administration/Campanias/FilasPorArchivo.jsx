import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import ResumenCarga from "../../../../../components/CargaArchivo/ResumenCarga";
import SelectorArchivo from "../../../../../components/CargaArchivo/SelectorArchivo";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import { useCargaPendiente } from "../../../../../components/Modal/cierreProtegido";
import { FORMATOS } from "../../../../../config/formatosCarga";
import { sendArchiveCampanias } from "../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../utils/avisarError";
import { motivoCarga } from "../../../../../utils/motivoCarga";
import { comoXlsx } from "../../../../../utils/comoXlsx";
import { EstadoInformacion, FormularioInformacion, ResultadosInformacion } from "../../consultations/information/FormularioInformacion";
import { filasParaTabla } from "../../processes/accionamientos/leerExcel";
import { useArchivoExcel } from "../../processes/accionamientos/useArchivoExcel";
import ErroresArchivo from "../../processes/managements/ErroresArchivo";

const COLUMNAS = FORMATOS.campanias.columnas;
const numero = (valor) => valor.toLocaleString("es-MX");
const normalizar = (texto) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const revisar = ({ encabezados, filas, numeros }) => {
    if (encabezados.length !== COLUMNAS.length || COLUMNAS.some((columna, i) => normalizar(columna) !== normalizar(encabezados[i]))) {
        return [`El archivo debe tener exactamente estas 3 columnas, en este orden: ${COLUMNAS.join(", ")}.`];
    }
    if (!filas.length) return ["El archivo no tiene filas para cargar."];
    // Usuario puede ir vacío.
    return filas.flatMap((fila, i) => [0, 2].flatMap((columna) => (
        String(fila[columna] ?? "").trim() ? [] : [{ fila: numeros[i], columna: COLUMNAS[columna], motivo: "Es obligatorio", dato: "" }]
    )));
};

/** Carga las filas de trabajo de una campaña desde un Excel. */
const FilasPorArchivo = ({ idCampaña, nombreCampaña, idCartera, onSuccess }) => {
    const [resumen, setResumen] = useState(null);
    const [cargando, setCargando] = useState(false);
    const [confirmar, setConfirmar] = useState(false);
    const { archivo, contenido, leyendo, elegir, limpiar } = useArchivoExcel(() => setResumen(null));

    const errores = useMemo(() => (contenido ? revisar(contenido) : []), [contenido]);
    const rows = useMemo(() => (contenido ? filasParaTabla(contenido) : []), [contenido]);
    const listo = Boolean(contenido) && !errores.length;
    useCargaPendiente(listo && archivo, cargando);

    const cargar = async () => {
        setConfirmar(false);
        if (!idCampaña) return notificarError("No se encontró la campaña.");
        if (!idCartera) return notificarError("No se pudo identificar la cartera seleccionada.");
        setCargando(true);
        try {
            const enviado = await comoXlsx(archivo);
            const formData = new FormData();
            formData.append("Archivo", enviado, enviado.name);
            formData.append("IdCampania", idCampaña);
            formData.append("IdCartera", idCartera);
            const { data } = (await sendArchiveCampanias(formData)) ?? {};
            if (!data) throw new Error("El servidor no confirmó la carga.");

            const cargados = data.totalRegistros ?? 0;
            const rechazadas = data.filasRechazadas ?? [];
            const texto = `Filas cargadas: ${numero(cargados)} de ${numero(rows.length)}.`;
            if (rechazadas.length || !cargados) toast.warning(texto);
            else toast.success(texto);
            setResumen({
                archivo: archivo.name,
                leidos: rows.length,
                cargados,
                rechazados: rechazadas.length,
                filas: rechazadas.map((fila) => ({ Fila: fila, Motivo: "Cuenta vacía o teléfono sin 10 dígitos" })),
                nombreExcel: "filas_no_cargadas",
            });
            // Se limpia para no cargar dos veces el mismo archivo.
            limpiar();
            Promise.resolve(onSuccess?.()).catch((error) => console.error("No se pudo actualizar la lista de campañas:", error));
        } catch (error) {
            notificarError("No se pudieron cargar las filas.", error);
        } finally {
            setCargando(false);
        }
    };

    return (
        <>
            <FormularioInformacion titulo="Filas de trabajo por archivo" onSubmit={() => setConfirmar(true)} ocupado={cargando} accionDeshabilitada={!listo || leyendo} motivo={motivoCarga({ archivo, leyendo, listo })} accion="Cargar filas" accionOcupado="Cargando…">
                <SelectorArchivo id="filas-archivo" archivo={archivo} onElegir={elegir} accept=".xlsx,.xls" etiqueta="Archivo de filas" ocupado={leyendo} formato="campanias" columnas={COLUMNAS} className="sm:col-span-2" />
            </FormularioInformacion>
            <ErroresArchivo errores={errores} />
            <ResumenCarga resumen={resumen} />
            {rows.length > 0
                ? <ResultadosInformacion key={archivo?.lastModified} titulo={listo ? `Archivo listo para cargar: ${numero(rows.length)} filas` : "Contenido del archivo"} rows={rows} />
                : leyendo
                    ? <EstadoInformacion titulo="Revisando el archivo…" />
                    : <EstadoInformacion titulo={resumen ? "Puedes elegir otro archivo" : "Elige el Excel con las filas"} detalle="Aquí verás los registros antes de cargarlos." />}
            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={cargar} title="Confirmar carga" confirmText="Cargar filas">
                <p>¿Cargar {numero(rows.length)} filas en {nombreCampaña ? `la campaña «${nombreCampaña}»` : "la campaña elegida"}?</p>
            </ConfirmModal>
        </>
    );
};

export default FilasPorArchivo;
