import React from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import { IconCuentas } from "../IconesConsultations";

const ModalBaseCuentas = ({ open, onClose, children }) => (
  <GlobalModal isOpen={open} onClose={onClose} title="Consulta de cuentas" icon={IconCuentas} size="xl" height="tall" bodyLayout="fill">
    {children}
  </GlobalModal>
);

export default ModalBaseCuentas;
