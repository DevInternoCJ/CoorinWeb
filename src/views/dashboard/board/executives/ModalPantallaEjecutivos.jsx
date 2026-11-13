import React, { useState, useRef } from "react";
import GlobalModal from "../../../../components/Modal/GlobalModal";
import ModalPantallaHeader from "./ModalPantallaHeader";
import ModalPantallaContent from "./ModalPantallaContent";
import ModalPantallaFooter from "./ModalPantallaFooter";

const ModalPantallaEjecutivos = ({ onClose }) => {
    const [shakeAnimation, setShakeAnimation] = useState(false);
    const modalRef = useRef(null);

    const handleBackdropClick = (e) => {
        if (modalRef.current && !modalRef.current.contains(e.target)) {
            // Activar animación de shake en lugar de cerrar
            setShakeAnimation(true);
            setTimeout(() => setShakeAnimation(false), 500);
        }
    };

    return (
        <GlobalModal isOpen onClose={onClose} onBackdropClick={handleBackdropClick} title="Pantalla de ejecutivos" mode="content" showHeader={false} showCloseButton={false} closeOnBackdropClick={false}>
            <div
                ref={modalRef}
                style={{ backgroundColor: "var(--color-surface-modal)" }}
                className={`modal-container modal-stable-size flex w-[min(92vw,72rem)] min-w-0 flex-col overflow-hidden rounded-xl border border-border p-3 text-foreground shadow-2xl sm:p-5 scrollbar-gray${shakeAnimation ? " animate-shake-modal" : ""}`}
            >
                <div className="modal-xl-container flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                    <ModalPantallaHeader onClose={onClose} />
                    
                    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                        {/* Contenido principal con los campos */}
                        <div className="modal-scroll-body flex min-h-0 min-w-0 flex-1 justify-center overflow-auto">
                            <ModalPantallaContent />
                        </div>

                        {/* Footer con mensaje informativo - siempre visible */}
                        <div className="shrink-0 border-t border-border bg-surface-secondary px-2 py-2 sm:px-4">
                            <ModalPantallaFooter />
                        </div>
                    </div>
                </div>
            </div>
        </GlobalModal>
    );
};

export default ModalPantallaEjecutivos;
