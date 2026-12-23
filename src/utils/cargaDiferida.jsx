import React, { lazy, Suspense, useState } from "react";
import GlobalModal from "../components/Modal/GlobalModal";
import LoaderSuspense from "../components/Loading/LoaderSuspense";
import { modalButton } from "../components/Modal/modalStyles";
import { registrarError } from "../services/logs/LogErrorService";

const MensajeFallo = () => (
    <div role="alert" className="flex flex-col items-center gap-3 p-6 text-center text-sm text-foreground">
        <p>No se pudo descargar esta pantalla. Puede haber una versión nueva o una falla de red. Recarga la página para continuar.</p>
        <button type="button" className={modalButton.primary} onClick={() => window.location.reload()}>
            Recargar
        </button>
    </div>
);

const FalloModal = ({ isOpen = true, onClose }) => (
    <GlobalModal isOpen={isOpen} onClose={onClose} title="No se pudo abrir" size="sm" height="auto" showSave={false} cancelText="Cerrar">
        <MensajeFallo />
    </GlobalModal>
);

// Sin este respaldo, una descarga fallida llegaría al ErrorBoundary y tiraría toda la aplicación.
const cargarCon = (importar, Respaldo) => lazy(() => importar().catch((error) => {
    registrarError(error, { modulo: "Carga de pantalla" });
    return { default: Respaldo };
}));

const CargandoModal = () => (
    <div role="status" aria-label="Cargando" className="fixed inset-0 z-[1000] flex items-center justify-center" style={{ backgroundColor: "var(--color-modal-backdrop, rgb(15 23 42 / 0.38))" }}>
        <LoaderSuspense color="border-jerarquia3" />
    </div>
);

/** Contenido que se descarga al mostrarse. Quien lo usa pone el <Suspense>. */
export const contenidoDiferido = (importar) => cargarCon(importar, MensajeFallo);

/** Modal que se descarga la primera vez que se abre y después sigue montado, para conservar su estado al cerrarlo. */
export const modalDiferido = (importar) => {
    const Contenido = cargarCon(importar, FalloModal);
    const ModalDiferido = (props) => {
        const abierto = props.isOpen ?? true;
        const [montado, setMontado] = useState(abierto);
        if (abierto && !montado) setMontado(true);
        if (!montado) return null;
        return (
            <Suspense fallback={abierto ? <CargandoModal /> : null}>
                <Contenido {...props} />
            </Suspense>
        );
    };
    return ModalDiferido;
};
