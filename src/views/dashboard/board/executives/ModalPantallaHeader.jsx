import React from "react";
import { IconPantalla } from "./IconesEjecutives";

const ModalPantallaHeader = ({ onClose }) => {
    return (

        <div className="flex shrink-0 items-center gap-3 border-b border-border pb-3">
            <div className="flex items-center gap-3">
                <IconPantalla
                    className="size-6 text-jerarquia3"
                />
                <div>
                    <h2 className="text-base font-semibold text-foreground sm:text-lg">
                        Campos Pantalla - Coorin
                    </h2>
                </div>
            </div>

            <div className="ml-auto">
                <button
                    onClick={onClose}
                    type="button"
                    className="inline-flex size-8 items-center justify-center rounded-lg text-xl leading-none text-muted-foreground transition-colors hover:bg-surface-secondary hover:text-destructive focus:outline-none focus:ring-2 focus:ring-jerarquia2"
                    aria-label="Cerrar"
                >
                    &times;
                </button>
            </div>
        </div>
    );
};

export default ModalPantallaHeader;
