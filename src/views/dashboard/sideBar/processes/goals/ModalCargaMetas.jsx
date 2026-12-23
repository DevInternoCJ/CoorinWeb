import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpTrayIcon } from "@heroicons/react/24/outline";
import { toast } from "sonner";
import ResumenCarga from "../../../../../components/CargaArchivo/ResumenCarga";
import SelectorArchivo from "../../../../../components/CargaArchivo/SelectorArchivo";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import { useCargaPendiente } from "../../../../../components/Modal/cierreProtegido";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import DatePicker from "../../../../../components/Select/DatePicker";
import { useGoalsUploadStore } from "../../../../../contextGlobal/goalsUploadStore";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { notificarError } from "../../../../../utils/avisarError";
import { motivoCarga } from "../../../../../utils/motivoCarga";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";
import { hoyLocalIso } from "../../../../../utils/fechaLocal";
import {
    EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion,
} from "../../consultations/information/FormularioInformacion";
import ErroresArchivo from "../managements/ErroresArchivo";
import { COLUMNAS_METAS, leerMetas, validarArchivo } from "./leerMetas";

const soloFecha = (valor) => (valor ? String(valor).slice(0, 10) : "");
const fechaCorta = (iso) => iso.split("-").reverse().join("/");
const numero = (valor) => valor.toLocaleString("es-MX");
const limitesDe = (policy) => ({
    minima: soloFecha(policy?.minDate ?? policy?.MinDate),
    maxima: soloFecha(policy?.maxDate ?? policy?.MaxDate),
});

export default function ModalCargaMetas({ isOpen, onClose, size = "xl" }) {
    const usuario = useUserStore((state) => state.user?.usuario ?? state.user?.Usuario ?? "");
    const policy = useGoalsUploadStore((state) => state.policy);
    const policyStatus = useGoalsUploadStore((state) => state.policyStatus);
    const uploadStatus = useGoalsUploadStore((state) => state.uploadStatus);
    const uploadResult = useGoalsUploadStore((state) => state.uploadResult);
    const loadPolicy = useGoalsUploadStore((state) => state.loadPolicy);
    const upload = useGoalsUploadStore((state) => state.upload);
    const clearUpload = useGoalsUploadStore((state) => state.clearUpload);
    const clear = useGoalsUploadStore((state) => state.clear);
    const [archivo, setArchivo] = useState(null);
    const [contenido, setContenido] = useState(null);
    const [leyendo, setLeyendo] = useState(false);
    const [fechaMeta, setFechaMeta] = useState("");
    const [confirmar, setConfirmar] = useState(false);
    const [resumen, setResumen] = useState(null);
    // Si se elige otro archivo o se cierra, la lectura anterior se descarta.
    const turno = useRef(0);

    const { minima, maxima } = limitesDe(policy);
    const cargando = uploadStatus === "loading";
    const rechazadas = uploadResult?.errores ?? uploadResult?.Errores ?? [];
    const listo = policyStatus === "ready" && Boolean(contenido) && !contenido.errores.length && !rechazadas.length;
    const cargaPendiente = useCargaPendiente(listo && archivo, cargando);

    const consultarPeriodo = useCallback(async () => {
        try {
            const nueva = await loadPolicy(usuario, true);
            if (!nueva) return notificarError("No se encontró el usuario de la sesión.");
            // Legacy: el calendario inicia en hoy, o en la fecha permitida más cercana.
            const limites = limitesDe(nueva);
            const hoy = hoyLocalIso();
            setFechaMeta(hoy > limites.maxima ? limites.maxima : hoy < limites.minima ? limites.minima : hoy);
        } catch (error) {
            notificarError("No se pudo consultar el período permitido.", error);
        }
    }, [loadPolicy, usuario]);

    useEffect(() => {
        if (isOpen) consultarPeriodo();
    }, [isOpen, consultarPeriodo]);

    useEffect(() => () => { turno.current += 1; clear(); }, [clear]);

    const elegir = async (file) => {
        const error = validarArchivo(file);
        if (error) return notificarError(error);
        const actual = ++turno.current;
        clearUpload();
        setResumen(null);
        setArchivo(file);
        setContenido(null);
        setLeyendo(true);
        try {
            const leido = await leerMetas(file);
            if (actual === turno.current) setContenido(leido);
        } catch {
            if (actual !== turno.current) return;
            setArchivo(null);
            notificarError("No se pudo leer el Excel. Revisa que sea un archivo .xlsx válido.");
        } finally {
            if (actual === turno.current) setLeyendo(false);
        }
    };

    const pedirConfirmacion = () => {
        if (!fechaMeta || fechaMeta < minima || fechaMeta > maxima) {
            return notificarError(`Elige una fecha entre el ${fechaCorta(minima)} y el ${fechaCorta(maxima)}.`);
        }
        setConfirmar(true);
    };

    const cargar = async () => {
        setConfirmar(false);
        try {
            const resultado = await upload({ archivo, fechaMeta });
            const texto = resultado?.message ?? resultado?.Message;
            if (resultado?.success ?? resultado?.Success) {
                toast.success(texto || "Las metas se cargaron correctamente.");
                setResumen({ archivo: archivo.name, mensaje: texto || "Las metas se cargaron correctamente.", leidos: contenido.rows.length });
                // Se limpia para no cargar dos veces el mismo archivo.
                setArchivo(null);
                setContenido(null);
            } else if (!(resultado?.errores ?? resultado?.Errores)?.length) {
                toast.error(texto || "El servidor no confirmó la carga.", { duration: 8000 });
            }
        } catch (error) {
            notificarError("No se pudo cargar el archivo de metas.", error);
        }
    };

    const descargarErrores = () => {
        const marca = new Date().toISOString().slice(2, 19).replace(/[-T:]/g, "");
        exportDataToXLSX(rechazadas, `xIncorrectas_${marca}`);
    };

    const estado = () => {
        if (policyStatus === "error") return { titulo: "No se pudo consultar el período permitido", detalle: "Vuelve a consultarlo para poder cargar metas.", tono: "alerta" };
        if (leyendo) return { titulo: "Revisando el archivo…" };
        if (resumen) return { titulo: "Puedes elegir otro archivo", detalle: "Aquí verás los registros antes de cargarlos." };
        return { titulo: "Elige el Excel con las metas", detalle: "Aquí verás los registros antes de cargarlos." };
    };

    const ayuda = policyStatus === "ready"
        ? `Puedes cargar metas del ${fechaCorta(minima)} al ${fechaCorta(maxima)}.`
        : policyStatus === "loading" ? "Consultando el período permitido…" : undefined;

    return (
        <GlobalModal isOpen={isOpen} onClose={onClose} size={size} title="Carga de metas" cargaPendiente={cargaPendiente} icon={ArrowUpTrayIcon} bodyLayout="fill" modalClassName="modal-compacto" closeOnBackdropClick={false}>
            <SeccionInformacion>
                <FormularioInformacion
                    titulo="Carga de metas"
                    onSubmit={policyStatus === "error" ? consultarPeriodo : pedirConfirmacion}
                    ocupado={cargando}
                    accionDeshabilitada={policyStatus !== "error" && (!listo || leyendo)}
                    motivo={policyStatus === "ready" ? motivoCarga({ archivo, leyendo, listo }) : undefined}
                    accion={policyStatus === "error" ? "Consultar período" : "Cargar metas"}
                    accionOcupado="Validando y cargando…"
                    ayuda={ayuda}
                >
                    <DatePicker id="carga-metas-fecha" label="Fecha de metas" value={fechaMeta} min={minima || undefined} max={maxima || undefined} disabled={policyStatus !== "ready"} onChange={setFechaMeta} required />
                    <SelectorArchivo id="carga-metas-archivo" archivo={archivo} onElegir={elegir} accept=".xlsx" etiqueta="Archivo de metas" formato="metas" columnas={COLUMNAS_METAS} ocupado={leyendo} className="sm:col-span-2" />
                </FormularioInformacion>

                {contenido && <ErroresArchivo errores={contenido.errores} />}
                <ResumenCarga resumen={resumen} />

                {rechazadas.length > 0 ? (
                    <>
                        <p role="alert" className="shrink-0 rounded-lg border border-destructive bg-surface p-3 text-sm text-destructive">
                            No se cargó ninguna meta. Corrige estos registros en tu archivo y vuelve a elegirlo.
                        </p>
                        <ResultadosInformacion key="errores" titulo={`Registros con errores: ${numero(rechazadas.length)}`} rows={rechazadas} onDescargar={descargarErrores} />
                    </>
                ) : contenido?.rows.length ? (
                    <ResultadosInformacion key={turno.current} titulo={contenido.errores.length ? "Contenido del archivo" : "Archivo listo para cargar"} rows={contenido.rows} />
                ) : (
                    <EstadoInformacion {...estado()} />
                )}
            </SeccionInformacion>

            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={cargar} title="Confirmar carga" confirmText="Cargar metas">
                <p>¿Cargar {numero(contenido?.rows.length ?? 0)} metas con fecha {fechaMeta && fechaCorta(fechaMeta)}?</p>
                <p className="text-muted-foreground">Si ya hay metas de ese mes, se reemplazan por las del archivo.</p>
            </ConfirmModal>
        </GlobalModal>
    );
}
