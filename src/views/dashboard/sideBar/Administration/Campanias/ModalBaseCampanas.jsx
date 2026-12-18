import React from "react";
import ModalCampanasContent from "../Campanias/ModalCampanasContent";

const ModalBaseCampanas = ({ open, onClose }) => (open ? <ModalCampanasContent onClose={onClose} /> : null);

export default ModalBaseCampanas;
