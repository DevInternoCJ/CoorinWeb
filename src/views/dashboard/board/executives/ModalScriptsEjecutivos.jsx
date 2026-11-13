import React, { useState, useRef } from "react";
import GlobalModal from "../../../../components/Modal/GlobalModal";
import ModalScriptsHeader from "./ModalScriptsHeader";
import ModalScriptsContent from "./ModalScriptsContent";
import ModalScriptsFooter from "./ModalScriptsFooter";

const ModalScriptsEjecutivos = ({ onClose }) => {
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
    <GlobalModal isOpen onClose={onClose} onBackdropClick={handleBackdropClick} title="Scripts de ejecutivos" mode="content" showHeader={false} showCloseButton={false} closeOnBackdropClick={false}>
      <div
        ref={modalRef}
        className={`modal-container modal-stable-size flex w-[min(92vw,72rem)] max-w-6xl flex-col overflow-hidden rounded-xl border border-border bg-surface-modal p-3 text-foreground shadow-2xl scrollbar-gray sm:p-4${shakeAnimation ? " animate-shake-modal" : ""}`}
      >
        <div className="modal-xl-container flex min-h-0 w-full flex-1 flex-col overflow-hidden">
          <ModalScriptsHeader onClose={onClose} />

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Contenido principal con los scripts */}
            <div className="modal-scroll-body flex min-h-0 flex-1 justify-center">
              <ModalScriptsContent />
            </div>

            {/* Footer con mensaje informativo - siempre visible */}
            <div className="shrink-0 rounded-b-lg border-t border-border bg-surface-secondary py-2 text-foreground">
              <ModalScriptsFooter />
            </div>
          </div>
        </div>
      </div>
      <style>{`
                .scrollbar-gray::-webkit-scrollbar {
                    height: 8px;
                    width: 8px;
                    background: #f5f5f5;
                }
                .scrollbar-gray::-webkit-scrollbar-thumb {
                    background: #b0b0b0;
                    border-radius: 4px;
                }
                .scrollbar-gray::-webkit-scrollbar-thumb:hover {
                    background: #888;
                }
            `}</style>
    </GlobalModal>
  );
};

export default ModalScriptsEjecutivos;
