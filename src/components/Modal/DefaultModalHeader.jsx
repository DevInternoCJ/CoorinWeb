import React from "react";
import ModalCloseButton from "./ModalCloseButton";

/**
 * Encabezado único de los modales.
 * - Fila 1: icono + título, controles (`children` o selectores) y botón de cierre.
 *   En pantallas menores a `lg` los controles bajan a su propia fila.
 * - Fila 2 (opcional): contadores y acciones.
 * - Fila 3 (opcional): pestañas (`tabs`).
 */
const DefaultModalHeader = ({
    title,
    icon: Icon,
    onClose,
    showCloseButton = true,
    children,
    tabs,
    className = "",
    carteraSelector,
    productoSelector,
    radioButtons,
    encargadoSelector,
    contadorEncargados,
    validadoresCounter,
    cambiarButton,
    nodoEjecutivoHeader,
    arrepentimientosCheckbox,
}) => {
    const controls = [carteraSelector, productoSelector, radioButtons, encargadoSelector].filter(Boolean);
    const counter = contadorEncargados && !React.isValidElement(contadorEncargados) && typeof contadorEncargados === "object"
        ? `Encargados (${contadorEncargados.asignados ?? 0} / ${contadorEncargados.total ?? 0})`
        : contadorEncargados;
    const details = [counter, validadoresCounter, nodoEjecutivoHeader, cambiarButton, arrepentimientosCheckbox].filter(Boolean);

    return (
        <header className={`shrink-0 border-b border-border bg-surface-modal px-3 py-3 sm:px-4 md:px-6 ${className}`}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <div className="flex min-w-0 flex-1 items-center gap-2 lg:flex-none lg:max-w-[45%]">
                    {Icon && <Icon className="size-6 shrink-0 text-jerarquia3" aria-hidden="true" />}
                    <h2 className="min-w-0 text-lg font-semibold leading-tight text-jerarquia3 [overflow-wrap:anywhere] sm:text-xl">{title}</h2>
                </div>

                {(children || controls.length > 0) && (
                    <div className="order-last w-full min-w-0 lg:order-none lg:w-auto lg:flex-1">
                        {children ?? (
                            <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] lg:gap-3">
                                {controls.map((control, index) => <div key={index} className="min-w-0">{control}</div>)}
                            </div>
                        )}
                    </div>
                )}

                {showCloseButton && <ModalCloseButton onClose={onClose} label="Cerrar modal" className="ml-auto" />}
            </div>

            {details.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm font-semibold text-jerarquia3">
                    {details.map((detail, index) => <div key={index} className="min-w-0">{detail}</div>)}
                </div>
            )}

            {tabs && <div className="mt-3">{tabs}</div>}
        </header>
    );
};

export default DefaultModalHeader;
