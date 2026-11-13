import React from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";

const ModalBaseGenerales = ({ open, onClose, children }) => (
  <GlobalModal
    isOpen={open}
    onClose={onClose}
    title="Consulta generales"
    showHeader={false}
    showCloseButton={false}
    mode="content"
    size="custom"
    modalClassName="modal-container modal-stable-size !w-[min(94vw,80rem)] !max-w-[calc(100vw-1rem)] !p-0 !border !border-[var(--color-border)] !bg-[var(--color-surface-modal)] !text-[var(--color-text-primary)] !rounded-xl !shadow-2xl !overflow-hidden"
    contentClassName="!p-0 !overflow-hidden !flex-1 !min-h-0"
  >
    {children}
  </GlobalModal>
);

export default ModalBaseGenerales;
