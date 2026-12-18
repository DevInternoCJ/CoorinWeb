import React from "react";

// Único botón de cierre de la aplicación: mismo tamaño, color y foco en todos los modales.
const ModalCloseButton = ({ onClose, label = "Cerrar", className = "" }) => (
    <button
        type="button"
        onClick={() => onClose?.()}
        aria-label={label}
        className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-secondary hover:text-destructive focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2 ${className}`}
    >
        <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
        </svg>
    </button>
);

export default ModalCloseButton;
