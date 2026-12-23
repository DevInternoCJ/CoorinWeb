import React, { useEffect, useRef, useState } from "react";
import { BookmarkIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { toast } from "sonner";
import { MAX_FILTROS, useFiltrosDe, usePreferenciasStore } from "../../contextGlobal/preferenciasStore";
import { notificarError } from "../../utils/avisarError";
import { periodoDe, rangoDe } from "../../utils/periodos";
import { claseAtajo } from "./PeriodosRapidos";

const MAX_NOMBRE = 40;
// Evita guardar por descuido una cuenta, un teléfono o un correo como nombre.
const PARECE_DATO = /(\d[\s-]*){6,}|@/;

/**
 * Filtros con nombre de una pantalla. Un período rápido se guarda como tal, para que
 * "Mes actual" siga siendo el mes en curso cuando se use después.
 * @param {string} pantalla - identificador único de la pantalla
 * @param {object} valores - filtros a guardar; nunca cuentas ni datos de clientes
 * @param {(valores: object) => boolean | void} onAplicar - `false` si ya no se pueden usar
 * @param {{ desde, hasta, minima, maxima, elegir }} [periodo]
 */
const FiltrosGuardados = ({ pantalla, valores, onAplicar, periodo }) => {
    const filtros = useFiltrosDe(pantalla);
    const guardarFiltro = usePreferenciasStore((state) => state.guardarFiltro);
    const eliminarFiltro = usePreferenciasStore((state) => state.eliminarFiltro);
    const [nombre, setNombre] = useState(null);
    const campoRef = useRef(null);
    const botonRef = useRef(null);
    const abierto = nombre !== null;

    useEffect(() => { if (abierto) campoRef.current?.focus(); }, [abierto]);

    const cerrar = () => {
        setNombre(null);
        setTimeout(() => botonRef.current?.focus());
    };

    const guardar = () => {
        const limpio = nombre.trim();
        if (!limpio) return notificarError("Escribe un nombre para el filtro.");
        if (PARECE_DATO.test(limpio)) return notificarError("Usa un nombre sin cuentas, teléfonos ni correos.");
        const reemplaza = filtros.some((filtro) => filtro.nombre === limpio);
        if (!reemplaza && filtros.length >= MAX_FILTROS) return notificarError(`Puedes guardar hasta ${MAX_FILTROS} filtros. Elimina uno para agregar otro.`);
        const rapido = periodo && periodoDe(periodo);
        guardarFiltro(pantalla, {
            nombre: limpio,
            valores,
            ...(periodo && { periodo: rapido ?? { desde: periodo.desde, hasta: periodo.hasta } }),
        });
        toast.success(reemplaza ? `Filtro «${limpio}» actualizado.` : `Filtro «${limpio}» guardado.`);
        cerrar();
    };

    const aplicar = (filtro) => {
        if (onAplicar(filtro.valores) === false || !periodo || !filtro.periodo) return;
        // Sin la fecha mínima: depende de la cartera, que puede estar cambiando con este filtro.
        const rango = typeof filtro.periodo === "string" ? rangoDe(filtro.periodo, { maxima: periodo.maxima }) : filtro.periodo;
        if (rango) periodo.elegir(rango);
        else notificarError("El período de este filtro no está disponible hoy. Elige las fechas.");
    };

    const eliminar = (filtro) => {
        eliminarFiltro(pantalla, filtro.nombre);
        toast(`Filtro «${filtro.nombre}» eliminado.`, { action: { label: "Deshacer", onClick: () => guardarFiltro(pantalla, filtro) } });
    };

    return (
        <div role="group" aria-label="Filtros guardados" className="flex min-w-0 flex-wrap items-center gap-1.5">
            {filtros.map((filtro) => (
                <span key={filtro.nombre} className="inline-flex max-w-full items-center rounded-full border border-border bg-surface text-xs text-foreground">
                    <button type="button" onClick={() => aplicar(filtro)} title={`Aplicar «${filtro.nombre}»`} className="min-w-0 truncate rounded-s-full py-1 ps-3 pe-1 font-medium hover:text-jerarquia3 focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2">
                        {filtro.nombre}
                    </button>
                    <button type="button" onClick={() => eliminar(filtro)} aria-label={`Eliminar filtro ${filtro.nombre}`} className="shrink-0 rounded-e-full py-1 ps-1 pe-2 text-muted-foreground hover:text-destructive focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2">
                        <XMarkIcon className="size-3.5" aria-hidden="true" />
                    </button>
                </span>
            ))}
            {abierto ? (
                <span className="inline-flex max-w-full items-center gap-1.5">
                    <input
                        ref={campoRef}
                        type="text"
                        aria-label="Nombre del filtro"
                        placeholder="Ej. Mi cartera, este mes"
                        maxLength={MAX_NOMBRE}
                        autoComplete="off"
                        value={nombre}
                        onChange={(event) => setNombre(event.target.value)}
                        onKeyDown={(event) => {
                            // Enter guarda sin enviar la consulta; Escape no debe cerrar el modal.
                            if (event.key === "Enter") { event.preventDefault(); guardar(); }
                            if (event.key === "Escape") { event.stopPropagation(); cerrar(); }
                        }}
                        className="h-7 w-48 min-w-0 rounded-lg border border-border bg-surface px-2 text-xs text-foreground focus:border-jerarquia2 focus:outline-none focus:ring-1 focus:ring-jerarquia2"
                    />
                    <button type="button" onClick={guardar} className={`${claseAtajo} border-jerarquia2 bg-surface text-foreground`}>Guardar</button>
                    <button type="button" onClick={cerrar} className={`${claseAtajo} border-transparent text-muted-foreground`}>Cancelar</button>
                </span>
            ) : (
                <button ref={botonRef} type="button" onClick={() => setNombre("")} className={`${claseAtajo} inline-flex items-center gap-1 border-transparent text-jerarquia3 hover:border-border`}>
                    <BookmarkIcon className="size-4" aria-hidden="true" />
                    Guardar filtros
                </button>
            )}
        </div>
    );
};

export default FiltrosGuardados;
