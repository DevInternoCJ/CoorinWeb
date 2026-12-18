import React from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import { IconGenerales } from "../IconesConsultations";

const ModalBaseGenerales = ({ open, onClose, children }) => (
  <GlobalModal isOpen={open} onClose={onClose} title="Consulta generales" icon={IconGenerales} size="xl" height="tall" bodyLayout="fill">
    {children}
  </GlobalModal>
);

export default ModalBaseGenerales;
