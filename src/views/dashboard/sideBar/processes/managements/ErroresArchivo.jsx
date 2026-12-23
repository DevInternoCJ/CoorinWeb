import React, { useMemo } from "react";
import { modalButton } from "../../../../../components/Modal/modalStyles";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";

const FILAS_VISIBLES = 8;
const numero = (valor) => valor.toLocaleString("es-MX");

const agrupar = (errores) => {
    const grupos = new Map();
    errores.forEach((error) => {
        const { fila, columna = "", motivo } = typeof error === "string" ? { motivo: error } : error;
        const clave = `${columna}|${motivo}`;
        if (!grupos.has(clave)) grupos.set(clave, { clave, columna, motivo, filas: [] });
        if (fila) grupos.get(clave).filas.push(fila);
    });
    return [...grupos.values()];
};

const textoFilas = (filas) => {
    if (filas.length === 1) return `Fila ${filas[0]}`;
    const resto = filas.length - FILAS_VISIBLES;
    return `${numero(filas.length)} filas: ${filas.slice(0, FILAS_VISIBLES).join(", ")}${resto > 0 ? ` y ${numero(resto)} más` : ""}`;
};

/**
 * Errores encontrados al revisar un archivo, agrupados por columna y motivo.
 * @param {Array<string | { fila: number, columna: string, motivo: string, dato?: unknown }>} errores - texto si afecta a todo el archivo
 */
const ErroresArchivo = ({ errores }) => {
    const grupos = useMemo(() => agrupar(errores), [errores]);
    if (!errores.length) return null;
    const porFila = errores.filter((error) => typeof error !== "string");
    const descargar = () => exportDataToXLSX(porFila.map(({ fila, columna, motivo, dato }) => ({ Fila: fila, Columna: columna, Motivo: motivo, Dato: String(dato ?? "") })), "errores_del_archivo");

    return (
        <div role="alert" className="shrink-0 rounded-lg border border-destructive bg-surface p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-destructive">
                    {errores.length === 1 ? "Corrige este error y vuelve a elegir el archivo" : `Corrige estos ${numero(errores.length)} errores y vuelve a elegir el archivo`}
                </p>
                {porFila.length > 0 && <button type="button" onClick={descargar} className={modalButton.secondary}>Descargar errores</button>}
            </div>
            <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-foreground scrollbar-gray">
                {grupos.map(({ clave, columna, motivo, filas }) => (
                    <li key={clave} className="whitespace-pre-line">
                        {columna && <strong>{columna}: </strong>}{motivo}
                        {filas.length > 0 && <span className="text-muted-foreground"> · {textoFilas(filas)}</span>}
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default ErroresArchivo;
