import React, { useEffect, useMemo, useState } from "react";
import { BookOpenIcon } from "@heroicons/react/24/outline";
import { GlobalModal, ModalEmptyState } from "../Modal";
import CatalogService from "../../services/catalogs/CatalogService";
import { notificarError } from "../../utils/avisarError";

// Legacy: Funciones.TraduceVersionamiento.
const ETIQUETAS = {
    Added: "Añadido",
    Changed: "Cambiado",
    Improved: "Mejorado",
    Fixed: "Reparado",
    New: "Nuevo",
    Removed: "Quitado",
};

const cambiosDe = (descripcion) => String(descripcion ?? "")
    .split(/\r?\n/)
    .map((linea) => linea.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((linea) => {
        const [, tipo, texto] = /^(Added|Changed|Improved|Fixed|New|Removed):\s*(.*)$/.exec(linea) ?? [null, null, linea];
        return { tipo: ETIQUETAS[tipo] ?? "", texto };
    });

const compararVersion = (a, b) => String(b.version).localeCompare(String(a.version), undefined, { numeric: true });

const fechaTexto = (fecha) => String(fecha ?? "").slice(0, 10).split("-").reverse().join("/");

const ModalVersionamiento = ({ onClose }) => {
    const [versiones, setVersiones] = useState([]);
    const [estado, setEstado] = useState("cargando");
    const [seleccion, setSeleccion] = useState("");

    useEffect(() => {
        let activo = true;
        CatalogService.getVersionamiento()
            .then((filas) => {
                if (!activo) return;
                const ordenadas = [...filas].sort((a, b) =>
                    String(b.fecha).localeCompare(String(a.fecha)) || compararVersion(a, b));
                setVersiones(ordenadas);
                setSeleccion(ordenadas[0]?.version ?? "");
                setEstado("listo");
            })
            .catch((error) => {
                if (!activo) return;
                setEstado("error");
                notificarError("No se pudo cargar el historial de versiones.", error);
            });
        return () => { activo = false; };
    }, []);

    const actual = versiones.find((item) => item.version === seleccion);
    const cambios = useMemo(() => cambiosDe(actual?.descripcion), [actual]);

    return (
        <GlobalModal isOpen onClose={onClose} title="Versionamiento" icon={BookOpenIcon} size="lg" showSave={false} cancelText="Cerrar">
            {estado === "cargando" && <p className="py-10 text-center text-sm text-muted-foreground">Cargando versiones…</p>}
            {estado === "error" && <ModalEmptyState>No se pudo cargar el historial de versiones.</ModalEmptyState>}
            {estado === "listo" && !versiones.length && <ModalEmptyState>No hay versiones registradas.</ModalEmptyState>}
            {estado === "listo" && versiones.length > 0 && (
                <div className="grid grid-cols-1 gap-4 p-2 md:grid-cols-[220px_minmax(0,1fr)]">
                    <ul className="max-h-60 space-y-1 overflow-y-auto rounded-lg border border-border bg-layer p-2 md:max-h-[55vh]">
                        {versiones.map((item) => (
                            <li key={item.version}>
                                <button
                                    type="button"
                                    aria-pressed={item.version === seleccion}
                                    onClick={() => setSeleccion(item.version)}
                                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm focus:outline-none focus:ring-2 focus:ring-jerarquia2 ${item.version === seleccion ? "bg-jerarquia2 font-semibold text-white" : "text-foreground hover:bg-surface-secondary"}`}
                                >
                                    <span>{item.version}</span>
                                    <span className="text-xs">{fechaTexto(item.fecha)}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    <section className="min-w-0 rounded-lg border border-border bg-surface p-4">
                        <h4 className="font-semibold text-foreground">Versión {actual?.version}</h4>
                        <p className="mb-3 text-xs text-muted-foreground">{fechaTexto(actual?.fecha)}</p>
                        {cambios.length ? (
                            <ul className="space-y-2 text-sm text-foreground">
                                {cambios.map((cambio, indice) => (
                                    <li key={indice}>
                                        {cambio.tipo && <span className="font-semibold">{cambio.tipo}: </span>}
                                        {cambio.texto}
                                    </li>
                                ))}
                            </ul>
                        ) : <p className="text-sm text-muted-foreground">Esta versión no tiene descripción.</p>}
                    </section>
                </div>
            )}
        </GlobalModal>
    );
};

export default ModalVersionamiento;
