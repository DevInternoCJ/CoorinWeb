import React, { useRef, useState } from "react";
import { useCampoActivoStore } from "./campoActivoStore";

/** Texto editable donde se inserta un campo: arrastrando su encabezado o eligiéndolo y haciendo clic aquí. */
const CampoDestino = ({ value, onChange, label, placeholder }) => {
    const inputRef = useRef(null);
    const [encima, setEncima] = useState(false);
    const { campo, arrastrando, soltar } = useCampoActivoStore();
    const texto = value || "";

    const insertar = (nuevo) => {
        if (!nuevo) return;
        let cursor = inputRef.current?.selectionStart ?? texto.length;
        // Si el cursor cae dentro de otro [Campo], se inserta después para no partirlo.
        const abre = cursor > 0 ? texto.lastIndexOf("[", cursor - 1) : -1;
        const cierra = abre >= 0 ? texto.indexOf("]", abre) : -1;
        if (cierra >= cursor) cursor = cierra + 1;
        onChange(texto.slice(0, cursor) + nuevo + texto.slice(cursor));
        // El valor llega en el siguiente render; entonces se deja el cursor después de lo insertado.
        requestAnimationFrame(() => {
            inputRef.current?.focus({ preventScroll: true });
            inputRef.current?.setSelectionRange(cursor + nuevo.length, cursor + nuevo.length);
        });
    };

    let estado = "border-transparent bg-surface-secondary";
    if (encima) estado = "border-solid border-jerarquia2 bg-jerarquia2/30 ring-2 ring-jerarquia2";
    else if (campo) estado = "border-dashed border-jerarquia2 bg-jerarquia2/10 hover:bg-jerarquia2/25";

    return (
        <input
            ref={inputRef}
            type="text"
            aria-label={label}
            value={texto}
            title={texto || undefined}
            onChange={(event) => onChange(event.target.value)}
            onClick={() => {
                if (!campo || arrastrando) return;
                insertar(`[${campo}]`);
                soltar();
            }}
            onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
                setEncima(true);
            }}
            onDragLeave={() => setEncima(false)}
            onDrop={(event) => {
                event.preventDefault();
                setEncima(false);
                insertar(event.dataTransfer.getData("text/plain"));
                soltar();
            }}
            className={`w-full min-w-0 rounded-md border px-2 py-0.5 text-sm leading-5 text-foreground transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-jerarquia2 ${campo ? "cursor-copy" : ""} ${estado}`}
            placeholder={campo ? `Insertar [${campo}] aquí` : placeholder}
        />
    );
};

export default CampoDestino;
