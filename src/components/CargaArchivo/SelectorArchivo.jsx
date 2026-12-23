import React, { useRef, useState } from "react";
import FormatoArchivo from "./FormatoArchivo";

/**
 * Campo para elegir o arrastrar un archivo. Quien lo usa valida la extensión en `onElegir`.
 * Con `formato` y `columnas` ofrece la plantilla y la explicación de las columnas.
 */
const SelectorArchivo = ({ id, archivo, onElegir, accept, etiqueta = "Archivo", ocupado = false, formato, columnas, className = "" }) => {
    const inputRef = useRef(null);
    const [arrastrando, setArrastrando] = useState(false);

    return (
        <div className={className}>
            <input
                ref={inputRef}
                id={id}
                type="file"
                accept={accept}
                aria-label={etiqueta}
                className="hidden"
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    // Permite volver a elegir el mismo archivo después de corregirlo.
                    event.target.value = "";
                    if (file) onElegir(file);
                }}
            />
            <button
                type="button"
                disabled={ocupado}
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => { event.preventDefault(); setArrastrando(true); }}
                onDragLeave={() => setArrastrando(false)}
                onDrop={(event) => {
                    event.preventDefault();
                    setArrastrando(false);
                    const file = event.dataTransfer.files?.[0];
                    if (file) onElegir(file);
                }}
                className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-dashed bg-surface px-3 text-left text-sm text-foreground transition-colors hover:border-jerarquia2 focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2 disabled:opacity-50 ${arrastrando ? "border-jerarquia2 ring-2 ring-jerarquia2" : "border-border"}`}
            >
                <span className="truncate" title={archivo?.name}>{archivo?.name || "Arrastra el archivo aquí o selecciónalo"}</span>
                <span className="shrink-0 font-semibold text-jerarquia3">{archivo ? "Cambiar" : "Examinar"}</span>
            </button>
            {formato && columnas && <FormatoArchivo formato={formato} columnas={columnas} className="mt-1" />}
        </div>
    );
};

export default SelectorArchivo;
