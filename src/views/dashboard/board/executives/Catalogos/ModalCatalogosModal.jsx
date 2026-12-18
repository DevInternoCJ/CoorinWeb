import React from "react";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import ModalCatalogosContent from "./ModalCatalogosContent";
import { IconCatalogos } from "../IconesEjecutives";

const CatalogosModal = ({ isOpen, onClose }) => {

    return (
        <ReusableModal
            isOpen={isOpen}
            onClose={onClose}
            size="lg"
            title="Catálogos"
            icon={IconCatalogos}
            enableBounce={false}
            enableBounceOnBackdropOrEscape={true}
            footer={(
                <p className="text-sm text-muted-foreground">
                    Consulte los catálogos disponibles y sus valores correspondientes.
                </p>
            )}
        >
            {/* Contenido principal con las tablas */}
            <div className="flex w-full justify-center">
                <ModalCatalogosContent />
            </div>
        </ReusableModal>
    );
};

export default CatalogosModal;
