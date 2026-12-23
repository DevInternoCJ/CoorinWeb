import React, { useState } from "react";
import { ArrowDownTrayIcon, DocumentTextIcon, TableCellsIcon } from "@heroicons/react/24/outline";
import { FORMATOS } from "../../config/formatosCarga";
import { notificarError } from "../../utils/avisarError";
import { descargarPlantilla } from "../../utils/plantillaExcel";
import GlobalModal from "../Modal/GlobalModal";
import { modalButton } from "../Modal/modalStyles";

const enlace = "inline-flex min-h-8 items-center gap-1.5 rounded text-xs font-semibold text-jerarquia3 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2";
const OBLIGATORIA = new Map([[true, "Sí"], [false, "No"]]);

/**
 * Accesos a la plantilla y a la explicación de las columnas de una carga.
 * @param {string} formato - llave de `config/formatosCarga.js`
 * @param {string[]} columnas - las mismas que valida la carga, en orden
 */
const FormatoArchivo = ({ formato, columnas, className = "" }) => {
    const [abierto, setAbierto] = useState(false);
    const { nombre, reglas, notas = [], sinPlantilla = false } = FORMATOS[formato];

    const descargar = async () => {
        try {
            await descargarPlantilla(columnas.map((columna) => ({ nombre: columna, texto: reglas[columna]?.texto })), nombre);
        } catch (error) {
            notificarError("No se pudo generar la plantilla.", error);
        }
    };

    return (
        <div data-formato className={`flex flex-wrap items-center gap-x-4 ${className}`}>
            {!sinPlantilla && (
                <button type="button" onClick={descargar} className={enlace}>
                    <ArrowDownTrayIcon className="size-4" aria-hidden="true" />
                    Descargar plantilla
                </button>
            )}
            <button type="button" onClick={() => setAbierto(true)} className={enlace}>
                <TableCellsIcon className="size-4" aria-hidden="true" />
                Ver formato
            </button>

            <GlobalModal
                isOpen={abierto}
                onClose={() => setAbierto(false)}
                title="Formato del archivo"
                icon={DocumentTextIcon}
                size="md"
                height="auto"
                footer={(
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <button type="button" onClick={() => setAbierto(false)} className={modalButton.secondary}>Cerrar</button>
                        {!sinPlantilla && <button type="button" onClick={descargar} className={modalButton.primary}>Descargar plantilla</button>}
                    </div>
                )}
            >
                <div className="min-w-0 space-y-3 text-sm text-foreground">
                    <ul className="list-disc space-y-1 ps-5">{notas.map((nota) => <li key={nota}>{nota}</li>)}</ul>
                    <div className="max-h-[50dvh] overflow-auto rounded-lg border border-border scrollbar-gray">
                        <table className="w-full text-left text-sm">
                            <thead className="sticky top-0 bg-surface-secondary">
                                <tr>{["#", "Columna", "Obligatoria", "Regla", "Ejemplo"].map((titulo) => <th key={titulo} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold">{titulo}</th>)}</tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {columnas.map((columna, i) => {
                                    const { obligatoria, regla = "—", ejemplo = "—" } = reglas[columna] ?? {};
                                    return (
                                        <tr key={columna}>
                                            <td className="px-3 py-2 text-muted-foreground">{i + 1}</td>
                                            <th scope="row" className="px-3 py-2 font-medium">{columna}</th>
                                            <td className="px-3 py-2">{OBLIGATORIA.get(obligatoria) ?? "Se revisa al cargar"}</td>
                                            <td className="min-w-48 px-3 py-2">{regla}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{ejemplo}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <p className="text-xs text-muted-foreground">Los ejemplos son ficticios y no se incluyen en la plantilla.</p>
                </div>
            </GlobalModal>
        </div>
    );
};

export default FormatoArchivo;
