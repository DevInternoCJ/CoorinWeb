import React from "react";
import { ExclamationTriangleIcon, TrashIcon } from "@heroicons/react/24/solid";

/** Contenido de un `toast.custom` que pide confirmar. `children` son los botones. */
const ToastConfirmacion = ({ mensaje, tono = "warning", children }) => {
    const Icono = tono === "error" ? TrashIcon : ExclamationTriangleIcon;

    return (
        <div className="coorin-toast-confirm" data-type={tono}>
            <div className="flex items-start gap-3">
                <span className="coorin-toast-icon">
                    <Icono aria-hidden="true" />
                </span>
                <p className="min-w-0 flex-1 self-center text-sm font-semibold leading-snug">{mensaje}</p>
            </div>
            <div className="flex justify-end gap-2">{children}</div>
        </div>
    );
};

export default ToastConfirmacion;
