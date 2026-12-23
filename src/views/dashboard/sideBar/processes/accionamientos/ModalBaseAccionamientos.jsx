import React, { useEffect, useState } from "react";
import { StarIcon } from "@heroicons/react/24/outline";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import ModalTabs from "../../../../../components/Modal/ModalTabs";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { EstadoInformacion } from "../../consultations/information/FormularioInformacion";
import ModalCicle from "../../consultations/information/ModalCicle";
import { tabsListAccionamientos } from "./ModalAccionamientosTabs";

const ModalBaseAccionamientos = ({ onClose, initialTab = 0 }) => {
    const [activeTab, setActiveTab] = useState(initialTab);
    // NORI y el legacy exigen jerarquía 2 en todas las secciones.
    const permitido = useUserStore((state) => Number(state.user?.Jerarquía ?? state.user?.jerarquia ?? 0) >= 2);

    useEffect(() => {
        window.dispatchEvent(new CustomEvent("coorin-modal-open", { detail: { open: true } }));
        return () => {
            window.dispatchEvent(new CustomEvent("coorin-modal-open", { detail: { open: false, byClose: true } }));
        };
    }, []);

    return (
        <GlobalModal
            isOpen
            onClose={onClose}
            title="Accionamientos"
            ayuda={`accionamientos:${tabsListAccionamientos[activeTab].key}`}
            icon={StarIcon}
            size="xl"
            bodyLayout="fill"
            modalClassName="modal-compacto"
            closeOnBackdropClick={false}
            enableShakeOnBackdropClick
            headerTabs={permitido ? (
                <ModalTabs
                    label="Secciones de accionamientos"
                    idPrefix="tab-info-item"
                    panelPrefix="tab-info-content"
                    tabs={tabsListAccionamientos}
                    activeIndex={activeTab}
                    onChange={setActiveTab}
                />
            ) : undefined}
        >
            {permitido
                ? <ModalCicle llenar tabsList={tabsListAccionamientos} activeTab={activeTab} setActiveTab={setActiveTab} />
                : <EstadoInformacion titulo="No tienes permiso para usar Accionamientos" detalle="Se requiere jerarquía 2 o superior." tono="alerta" />}
        </GlobalModal>
    );
};

export default ModalBaseAccionamientos;
