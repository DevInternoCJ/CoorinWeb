import React from "react";
import GlobalModal from "./GlobalModal";

// Confirmación breve: Cancelar a la izquierda y la acción a la derecha.
const ConfirmModal = ({
    isOpen,
    onClose,
    onConfirm,
    title,
    icon,
    confirmText = "Aceptar",
    cancelText = "Cancelar",
    tone = "primary",
    children,
}) => (
    <GlobalModal
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        icon={icon}
        size="sm"
        height="auto"
        onSave={onConfirm}
        saveText={confirmText}
        saveTone={tone}
        cancelText={cancelText}
    >
        <div className="space-y-2 text-sm text-foreground">{children}</div>
    </GlobalModal>
);

export default ConfirmModal;
