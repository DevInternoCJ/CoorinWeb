import React from "react";
import { modalButton } from "./modalStyles";

// Pie único: muestra `children` o, si hay `onSave`, los botones Cancelar/Guardar.
const DefaultModalFooter = ({
    children,
    onClose,
    onSave,
    saveText = "Guardar",
    cancelText = "Cancelar",
    showSave = true,
    showCancel = true,
    saveDisabled = false,
    saveLoading = false,
    saveTone = "primary",
}) => {
    if (!children && !onSave) return null;

    return (
        <footer className="shrink-0 border-t border-border bg-surface-modal px-3 py-3 text-sm text-foreground sm:px-4 md:px-6">
            {children ?? (
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    {showCancel && <button type="button" onClick={onClose} className={modalButton.secondary}>{cancelText}</button>}
                    {showSave && (
                        <button type="button" onClick={onSave} disabled={saveDisabled || saveLoading} className={modalButton[saveTone]}>
                            {saveLoading ? "Procesando…" : saveText}
                        </button>
                    )}
                </div>
            )}
        </footer>
    );
};

export default DefaultModalFooter;
