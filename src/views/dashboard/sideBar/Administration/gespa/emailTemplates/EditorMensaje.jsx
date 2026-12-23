import React, { useRef, useState } from "react";
import { toast } from "sonner";
import { useCampoActivoStore } from "../../../../board/screenFields/campoActivoStore";

const MAX_MENSAJE = 8000;

// Posición del texto bajo el puntero; si el navegador no la da, la del cursor.
const posicionBajoPuntero = (area, { clientX, clientY }) => {
    const punto = document.caretPositionFromPoint?.(clientX, clientY);
    return punto?.offsetNode === area ? punto.offset : area.selectionStart;
};

// Si la posición cae dentro de otro [Campo], se pasa al final para no partirlo.
const fueraDeCampo = (texto, posicion) => {
    for (const { index, 0: campo } of texto.matchAll(/\[[^[\]]+\]/g)) {
        if (posicion > index && posicion < index + campo.length) return index + campo.length;
    }
    return posicion;
};

/** Mensaje de la plantilla: recibe los campos en el punto donde se sueltan o donde se hace clic. */
const EditorMensaje = ({ mensaje, onChange }) => {
    const areaRef = useRef(null);
    const [encima, setEncima] = useState(false);
    const { campo, arrastrando, soltar } = useCampoActivoStore();

    const insertar = (posicion) => {
        const area = areaRef.current;
        const texto = `[${campo}]`;
        soltar();
        if (mensaje.length + texto.length > MAX_MENSAJE) {
            toast.warning(`El mensaje no puede pasar de ${MAX_MENSAJE.toLocaleString("es-MX")} caracteres.`);
            return;
        }
        const destino = fueraDeCampo(mensaje, posicion);
        area.focus({ preventScroll: true });
        area.setSelectionRange(destino, destino);
        // insertText conserva Ctrl+Z y dispara onChange.
        if (!document.execCommand("insertText", false, texto)) {
            onChange(mensaje.slice(0, destino) + texto + mensaje.slice(destino));
        }
    };

    let estado = "border-border bg-surface-secondary";
    if (campo && encima) estado = "border-solid border-jerarquia2 bg-jerarquia2/20 ring-2 ring-jerarquia2";
    else if (campo) estado = "border-dashed border-jerarquia2 bg-jerarquia2/10";

    return (
        <textarea
            ref={areaRef}
            aria-label="Mensaje"
            maxLength={MAX_MENSAJE}
            value={mensaje}
            onChange={(event) => onChange(event.target.value)}
            onClick={(event) => {
                if (campo && !arrastrando) insertar(event.currentTarget.selectionStart);
            }}
            onDragOver={(event) => {
                if (!campo) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
                setEncima(true);
                // El cursor sigue al puntero para mostrar dónde quedará el campo.
                const posicion = posicionBajoPuntero(event.currentTarget, event);
                event.currentTarget.focus({ preventScroll: true });
                event.currentTarget.setSelectionRange(posicion, posicion);
            }}
            onDragLeave={() => setEncima(false)}
            onDrop={(event) => {
                setEncima(false);
                if (!campo) return;
                event.preventDefault();
                insertar(posicionBajoPuntero(event.currentTarget, event));
            }}
            placeholder="Escribe el mensaje y agrega los campos donde van"
            className={`scrollbar-gray min-h-60 w-full flex-1 resize-none overflow-auto rounded-lg border px-3 py-2 text-sm leading-6 text-foreground outline-none transition-[background-color,border-color,box-shadow] duration-150 placeholder:text-muted-foreground focus:ring-2 focus:ring-jerarquia2 lg:min-h-0 ${estado} ${campo ? "cursor-copy" : ""}`}
        />
    );
};

export default EditorMensaje;
