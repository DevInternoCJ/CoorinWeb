import React from "react";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import ModalConsultaHistoricosFiltros from "./ModalConsultaHistoricosFiltros";
import { IconHistoricos } from "../IconesConsultations";

const HistoricosModal = ({
    isOpen,
    onClose,
    enableBounce = false,
    enableShakeOnBackdropClick = true,
    enableBounceOnBackdropOrEscape = true,
    closeOnBackdropClick = false,
    ...props
}) => (
    <ReusableModal
        isOpen={isOpen}
        onClose={onClose}
        size="xl"
        height="tall"
        bodyLayout="fill"
        showHeader={true}
        title="Históricos"
        icon={IconHistoricos}
        enableBounce={enableBounce}
        enableShakeOnBackdropClick={enableShakeOnBackdropClick}
        enableBounceOnBackdropOrEscape={enableBounceOnBackdropOrEscape}
        closeOnBackdropClick={closeOnBackdropClick}
        {...props}
    >
        {isOpen && <ModalConsultaHistoricosFiltros />}
    </ReusableModal>
);

export default HistoricosModal;
