import React from "react";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import ModalMetasContent from "./ModalMetasContent";
import { IconMetas } from "../IconesEjecutives";

const MetasModal = ({
    isOpen,
    onClose,
    // Props opcionales para personalizar
    size = "xl",
    enableShakeOnBackdropClick = true,
    closeOnBackdropClick = false,
    ...props
}) => {

    return (
        <ReusableModal
            isOpen={isOpen}
            onClose={onClose}
            size={size}
            bodyLayout="fill"
            ayuda="metas"
            title={<><span className="hidden sm:inline">Metas diarias ejecutivos</span><span className="sm:hidden">Metas Ejecutivos</span></>}
            icon={IconMetas}
            enableBounce={false}
            enableShakeOnBackdropClick={enableShakeOnBackdropClick}
            closeOnBackdropClick={closeOnBackdropClick}
            enableBounceOnBackdropOrEscape={true}
            {...props}
        >
            <ModalMetasContent />
        </ReusableModal>
    );
};

export default MetasModal;
