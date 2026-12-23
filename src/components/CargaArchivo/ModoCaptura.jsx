import React from "react";
import { useSalidaProtegida } from "../Modal/cierreProtegido";

const MODOS = [
    { value: "individual", label: "Individual" },
    { value: "archivo", label: "Por archivo" },
];

/** Selector segmentado; por defecto elige entre captura individual y por archivo. */
const ModoCaptura = ({ name, value, onChange, disabled = false, opciones = MODOS, etiqueta = "Forma de captura" }) => {
    const salir = useSalidaProtegida();

    return (
    <fieldset className="shrink-0 disabled:opacity-60" disabled={disabled}>
        <legend className="sr-only">{etiqueta}</legend>
        <div className="inline-flex max-w-full flex-wrap gap-1 rounded-lg border border-border bg-surface-secondary p-1">
            {opciones.map((opcion) => {
                const activa = value === opcion.value;
                return (
                    <label key={opcion.value} className={`relative cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-jerarquia2 ${activa ? "bg-primary" : "hover:bg-surface"}`}>
                        <input
                            type="radio"
                            name={name}
                            value={opcion.value}
                            checked={activa}
                            onChange={() => salir(() => onChange(opcion.value))}
                            className="sr-only"
                        />
                        <span className={activa ? "!text-primary-foreground" : "!text-muted-foreground"}>{opcion.label}</span>
                    </label>
                );
            })}
        </div>
    </fieldset>
    );
};

export default ModoCaptura;
