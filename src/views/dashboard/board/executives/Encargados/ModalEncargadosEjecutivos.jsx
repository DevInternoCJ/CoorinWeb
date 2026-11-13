import React, { useState, useRef } from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import ModalEncargadosHeader from "../Encargados/ModalEncargadosHeader";
import ModalEncargadosContent from "./Encargados/ModalEncargadosContent";
import ModalEncargadosFooter from "./Encargados/ModalEncargadosFooter";

const ModalEncargadosEjecutivos = ({ onClose }) => {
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
        <GlobalModal isOpen onClose={onClose} onBackdropClick={handleBackdropClick} title="Encargados de ejecutivos" mode="content" showHeader={false} showCloseButton={false} closeOnBackdropClick={false}>
            <div
                ref={modalRef}
                className={`modal-container modal-stable-size flex w-[min(800px,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-border bg-surface-modal p-4 text-foreground shadow-2xl scrollbar-gray${shakeAnimation ? " animate-shake-modal" : ""}`}
            >
                <div className="modal-xl-container flex min-h-0 w-full flex-1 flex-col overflow-hidden">
                    <ModalEncargadosHeader onClose={onClose} />
                    
                    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
                        {/* Contenido principal con filtros */}
                        <div className="modal-scroll-body flex min-h-0 flex-1 justify-center">
                            <ModalEncargadosContent />
                        </div>

                        {/* Footer con mensaje informativo - siempre visible */}
                        <div className="shrink-0 rounded-b-lg border-t border-border bg-surface-secondary px-4 py-3 text-foreground">
                            <ModalEncargadosFooter />
                        </div>
                    </div>
                </div>
            </div>
        </GlobalModal>
    );
};

export default ModalEncargadosEjecutivos;
