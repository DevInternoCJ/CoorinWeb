import React from "react";
import { PERIODOS, periodoDe, rangoDe } from "../../utils/periodos";

export const claseAtajo = "rounded-full border px-3 py-1 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50";

/**
 * Atajos para llenar Desde y Hasta. Se deshabilitan los que quedan fuera de los límites del módulo.
 * @param {(rango: { desde: string, hasta: string }) => void} onElegir
 */
const PeriodosRapidos = ({ desde, hasta, minima, maxima, onElegir, disabled = false, className = "" }) => {
    const elegido = periodoDe({ desde, hasta, minima, maxima });
    return (
        <div role="group" aria-label="Períodos rápidos" className={`flex flex-wrap gap-1.5 ${className}`}>
            {PERIODOS.map(({ id, texto }) => {
                const rango = rangoDe(id, { minima, maxima });
                const activo = id === elegido;
                return (
                    <button
                        key={id}
                        type="button"
                        aria-pressed={activo}
                        disabled={disabled || !rango}
                        onClick={() => onElegir(rango)}
                        className={`${claseAtajo} ${activo ? "border-jerarquia2 bg-jerarquia2/15 text-foreground" : "border-border bg-surface text-foreground hover:border-jerarquia2"}`}
                    >
                        {texto}
                    </button>
                );
            })}
        </div>
    );
};

export default PeriodosRapidos;
