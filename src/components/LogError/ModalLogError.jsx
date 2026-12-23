import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { toast } from "sonner";
import { ConfirmModal, GlobalModal, ModalEmptyState } from "../Modal";
import { modalButton } from "../Modal/modalStyles";
import PeriodosRapidos from "../Filtros/PeriodosRapidos";
import DatePicker from "../Select/DatePicker";
import FloatingInput from "../Select/FloatingInput";
import FloatingSelect from "../Select/FloatingSelect";
import { useLogErrorStore } from "../../contextGlobal/logErrorStore";
import { useUserStore } from "../../contextGlobal/userStore";
import {
    TIPOS_ERROR,
    esDeEjecutivo,
    formatearRegistro,
    limpiarRegistros,
    obtenerRegistros,
    suscribirRegistros,
} from "../../services/logs/LogErrorService";
import { consultarLogError } from "../../services/logs/LogErrorSync";

const OPCIONES_TIPO = [
    { value: "", label: "Todos" },
    ...Object.values(TIPOS_ERROR).map((tipo) => ({ value: tipo, label: tipo })),
];

const OPCIONES_ORIGEN = [
    { value: "navegador", label: "Este navegador" },
    { value: "servidor", label: "Base de datos" },
];

const fechaLocal = (diasAtras = 0) => {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - diasAtras);
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
};

// LogErrorApp guarda el folio al inicio del error: "[W1216-A1B2C] mensaje".
const desdeServidor = (fila) => {
    const [, folio, error] = /^\[([^\]]+)\]\s*([\s\S]*)$/.exec(fila.error) ?? [null, String(fila.idLogErrorApp), fila.error];
    return {
        ...fila,
        clave: fila.idLogErrorApp,
        folio,
        error,
        modulo: fila.modulo.replace(/^Coorin Web: /, ""),
        nombre: fila.nombreEjecutivo,
        veces: 1,
    };
};

const descargar = (registros) => {
    const contenido = registros.map(formatearRegistro).join("\r\n\r\n");
    const url = URL.createObjectURL(new Blob(["﻿", contenido], { type: "text/plain;charset=utf-8" }));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `Error_CoorinWeb_${new Date().toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" }).replaceAll("/", "-")}.log`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const copiar = async (registro) => {
    try {
        await navigator.clipboard.writeText(formatearRegistro(registro));
        toast.success(`Folio ${registro.folio} copiado`);
    } catch {
        toast.error("No se pudo copiar. Usa Descargar.");
    }
};

const Bloque = ({ titulo, children }) => (
    <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{titulo}</p>
        <pre className="scrollbar-gray mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-surface-secondary p-2 text-xs text-foreground">{children}</pre>
    </div>
);

const ModalLogError = () => {
    const { abierto, busqueda, cerrar, setBusqueda } = useLogErrorStore();
    const idEjecutivo = useUserStore((state) => state.user?.idEjecutivo);
    const registros = useSyncExternalStore(suscribirRegistros, obtenerRegistros);
    const [tipo, setTipo] = useState("");
    const [confirmar, setConfirmar] = useState(false);
    const [origen, setOrigen] = useState("navegador");
    const [desde, setDesde] = useState(() => fechaLocal(6));
    const [hasta, setHasta] = useState(() => fechaLocal());
    const [remoto, setRemoto] = useState({ estado: "cargando", registros: [], error: "" });
    const enServidor = origen === "servidor";

    // La búsqueda se hace en la base para no limitarla a los registros ya descargados.
    useEffect(() => {
        if (!abierto || !enServidor) return undefined;
        const control = new AbortController();
        setRemoto((previo) => ({ ...previo, estado: "cargando", error: "" }));
        const timer = setTimeout(async () => {
            try {
                const filas = await consultarLogError({ desde, hasta, texto: busqueda.trim() }, control.signal);
                setRemoto({ estado: "listo", registros: filas.map(desdeServidor), error: "" });
            } catch (error) {
                if (control.signal.aborted) return;
                setRemoto({
                    estado: "error",
                    registros: [],
                    error: error?.response?.data?.error ?? "No se pudo consultar la base de datos. Intenta de nuevo.",
                });
            }
        }, 400);
        return () => {
            clearTimeout(timer);
            control.abort();
        };
    }, [abierto, enServidor, desde, hasta, busqueda]);

    const propios = useMemo(
        () => registros.filter((registro) => esDeEjecutivo(registro, idEjecutivo)),
        [registros, idEjecutivo],
    );
    const visibles = useMemo(() => {
        if (enServidor) return remoto.registros;
        const texto = busqueda.trim().toLowerCase();
        return propios.filter((registro) => (!tipo || registro.tipo === tipo)
            && (!texto || [registro.folio, registro.modulo, registro.error, registro.query, registro.estatus]
                .some((valor) => String(valor ?? "").toLowerCase().includes(texto))));
    }, [enServidor, remoto.registros, propios, busqueda, tipo]);

    const cerrarVentana = () => {
        setTipo("");
        setOrigen("navegador");
        cerrar();
    };

    return (
        <>
            <GlobalModal
                isOpen={abierto}
                onClose={cerrarVentana}
                title="Registro de errores"
                icon={ExclamationTriangleIcon}
                size="lg"
                showSave={false}
                cancelText="Cerrar"
            >
                <div className="flex w-full min-w-0 flex-col gap-3">
                    <div className="campos-parejos grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        <FloatingInput id="log-error-busqueda" label="Buscar folio, módulo, error o filtro" value={busqueda} maxLength={100} onChange={(event) => setBusqueda(event.target.value)} className="sm:col-span-2 lg:col-span-1" />
                        <FloatingSelect id="log-error-origen" label="Origen" value={origen} onChange={(event) => setOrigen(event.target.value)} options={OPCIONES_ORIGEN} />
                        {enServidor ? (
                            <>
                                <DatePicker id="log-error-desde" label="Desde" value={desde} max={hasta} onChange={(valor) => valor && setDesde(valor)} />
                                <DatePicker id="log-error-hasta" label="Hasta" value={hasta} min={desde} onChange={(valor) => valor && setHasta(valor)} />
                            </>
                        ) : (
                            <FloatingSelect id="log-error-tipo" label="Tipo" placeholder="Todos" value={tipo} onChange={(event) => setTipo(event.target.value)} options={OPCIONES_TIPO} />
                        )}
                    </div>
                    {enServidor && <PeriodosRapidos desde={desde} hasta={hasta} onElegir={(rango) => { setDesde(rango.desde); setHasta(rango.hasta); }} />}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-muted-foreground" role="status">
                            {!enServidor && `${visibles.length} de ${propios.length} registros. Se guardan en este navegador durante 15 días.`}
                            {enServidor && remoto.estado === "cargando" && "Consultando…"}
                            {enServidor && remoto.estado === "listo" && `${visibles.length} registros tuyos y de tus ejecutivos. Se muestran los 200 más recientes.`}
                        </p>
                        <div className="flex gap-2">
                            <button type="button" className={modalButton.secondary} disabled={!visibles.length} onClick={() => descargar(visibles)}>Descargar</button>
                            {!enServidor && <button type="button" className={modalButton.secondary} disabled={!propios.length} onClick={() => setConfirmar(true)}>Limpiar</button>}
                        </div>
                    </div>

                    {enServidor && remoto.estado === "error" && <p role="alert" className="text-sm text-destructive">{remoto.error}</p>}
                    {visibles.length === 0 ? (
                        (!enServidor || remoto.estado === "listo") && (
                            <ModalEmptyState>{enServidor || propios.length ? "Ningún registro coincide con la búsqueda." : "No hay errores registrados."}</ModalEmptyState>
                        )
                    ) : (
                        <ul className="flex flex-col gap-2">
                            {visibles.map((registro) => (
                                <li key={registro.clave ?? registro.folio}>
                                    <details className="rounded-lg border border-border bg-surface" open={registro.folio === busqueda || undefined}>
                                        <summary className="cursor-pointer rounded-lg p-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2">
                                            <span className="font-medium text-foreground">{registro.modulo}</span>
                                            <span className="text-xs text-muted-foreground">
                                                {" · "}{new Date(registro.fechaHora).toLocaleString("es-MX")}
                                                {" · "}{registro.folio}
                                                {registro.estatus ? ` · HTTP ${registro.estatus}` : ""}
                                                {registro.veces > 1 ? ` · ${registro.veces} veces` : ""}
                                                {registro.enviado === false ? " · Pendiente de enviar" : ""}
                                            </span>
                                            <span className="mt-1 line-clamp-2 break-words text-destructive">{registro.error}</span>
                                        </summary>
                                        <div className="flex flex-col gap-3 border-t border-border p-3">
                                            <Bloque titulo="Error">{registro.error}</Bloque>
                                            {registro.query && <Bloque titulo="Query">{registro.query}</Bloque>}
                                            {registro.detalle && <Bloque titulo="Detalle técnico">{registro.detalle}</Bloque>}
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="text-xs text-muted-foreground">{[registro.nombre, registro.usuario || "Sin sesión", registro.ruta, registro.ip].filter(Boolean).join(" · ")}</p>
                                                <button type="button" className={modalButton.secondary} onClick={() => copiar(registro)}>Copiar</button>
                                            </div>
                                        </div>
                                    </details>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </GlobalModal>
            <ConfirmModal
                isOpen={abierto && confirmar}
                onClose={() => setConfirmar(false)}
                onConfirm={() => { limpiarRegistros(idEjecutivo); setConfirmar(false); }}
                title="Limpiar registro"
                confirmText="Limpiar"
                tone="danger"
            >
                <p>Se borrarán {propios.length} registros de este navegador. Los que ya se enviaron siguen en la base de datos; los pendientes se pierden.</p>
            </ConfirmModal>
        </>
    );
};

export default ModalLogError;
