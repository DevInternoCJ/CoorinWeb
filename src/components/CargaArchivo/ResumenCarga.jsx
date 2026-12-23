import React from "react";
import { CheckCircleIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { exportDataToXLSX } from "../../utils/ExcelExporter";
import { modalButton } from "../Modal/modalStyles";

const numero = (valor) => Number(valor).toLocaleString("es-MX");

/**
 * Resultado de una carga; se queda en pantalla hasta elegir otro archivo.
 * Solo muestra las cantidades que se conocen.
 * @param {{ archivo?: string, mensaje?: string, leidos?: number, cargados?: number, rechazados?: number, filas?: object[], nombreExcel?: string, textoExcel?: string }} resumen
 */
const ResumenCarga = ({ resumen }) => {
    if (!resumen) return null;
    const { archivo, mensaje, leidos, cargados, rechazados, filas = [], nombreExcel = "resultado", textoExcel = "Descargar rechazados" } = resumen;
    const conProblemas = rechazados > 0 || cargados === 0;
    const Icono = conProblemas ? ExclamationTriangleIcon : CheckCircleIcon;
    const cantidades = [["Leídos", leidos], ["Cargados", cargados], ["Rechazados", rechazados]].filter(([, valor]) => valor !== undefined && valor !== null);

    return (
        <section role="status" aria-label="Resultado de la carga" className={`flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border bg-surface p-3 text-sm text-foreground ${conProblemas ? "border-destructive" : "border-jerarquia2"}`}>
            <div className="flex min-w-0 items-start gap-3">
                <Icono className={`size-6 shrink-0 ${conProblemas ? "text-destructive" : "text-jerarquia3"}`} aria-hidden="true" />
                <div className="min-w-0">
                    <p className="font-semibold [overflow-wrap:anywhere]">{mensaje || (conProblemas ? "La carga terminó con registros rechazados" : "Carga terminada")}</p>
                    {archivo && <p className="truncate text-xs text-muted-foreground">{archivo}</p>}
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                {cantidades.length > 0 && (
                    <dl className="flex gap-6">
                        {cantidades.map(([titulo, valor]) => (
                            <div key={titulo}>
                                <dt className="text-xs text-muted-foreground">{titulo}</dt>
                                <dd className={`text-lg font-semibold leading-tight ${titulo === "Rechazados" && valor > 0 ? "text-destructive" : ""}`}>{numero(valor)}</dd>
                            </div>
                        ))}
                    </dl>
                )}
                {filas.length > 0 && <button type="button" onClick={() => exportDataToXLSX(filas, nombreExcel)} className={modalButton.secondary}>{textoExcel}</button>}
            </div>
        </section>
    );
};

export default ResumenCarga;
