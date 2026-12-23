import React from "react";

/** Opción de sí o no, alineada con los campos del formulario. */
const Casilla = ({ checked, onChange, children }) => (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-foreground">
        <input
            type="checkbox"
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            className="size-4 shrink-0 rounded border-border accent-primary focus:ring-2 focus:ring-jerarquia2"
        />
        {children}
    </label>
);

export default Casilla;
