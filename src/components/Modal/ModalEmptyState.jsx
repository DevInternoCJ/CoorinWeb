import React from "react";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";

// Aviso inicial de los modales que necesitan una selección antes de mostrar contenido.
const ModalEmptyState = ({ children }) => (
    <div className="flex min-h-56 w-full flex-col items-center justify-center gap-2 rounded-lg border border-border bg-surface-secondary px-4 py-10 text-center text-sm text-muted-foreground">
        <ExclamationTriangleIcon className="size-8" aria-hidden="true" />
        <p>{children}</p>
    </div>
);

export default ModalEmptyState;
