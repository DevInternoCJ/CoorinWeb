// src/hu/dashboard/sideBar/processes/accionamientos/ModalBaseAccionamientos.jsx

import React, { useState, useEffect } from 'react';
import { StarIcon } from '@heroicons/react/24/outline';
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import ModalTabs from "../../../../../components/Modal/ModalTabs";
import ModalCicle from '../../consultations/information/ModalCicle';
import { tabsListAccionamientos, COMPONENT_ICONS_ACCIONAMIENTOS } from './ModalAccionamientosTabs';

const TABS = tabsListAccionamientos.map(({ key }) => ({ key, icon: COMPONENT_ICONS_ACCIONAMIENTOS[key] }));

const ModalBaseAccionamientos = ({ onClose, initialTab = 0 }) => {
    const [activeTab, setActiveTab] = useState(initialTab);

    useEffect(() => {
        window.dispatchEvent(new CustomEvent('coorin-modal-open', { detail: { open: true } }));
        return () => {
            window.dispatchEvent(new CustomEvent('coorin-modal-open', { detail: { open: false, byClose: true } }));
        };
    }, []);

    return (
        <GlobalModal
            isOpen
            onClose={onClose}
            title="Accionamientos"
            icon={StarIcon}
            size="xl"
            closeOnBackdropClick={false}
            enableShakeOnBackdropClick
            headerProps={{
                nodoEjecutivoHeader: activeTab === 2 ? "Nombre: Federico Uriel Maradonio Pascual Montes Gomez" : null,
            }}
            headerTabs={(
                <ModalTabs
                    label="Secciones de accionamientos"
                    idPrefix="tab-info-item"
                    panelPrefix="tab-info-content"
                    tabs={TABS}
                    activeIndex={activeTab}
                    onChange={setActiveTab}
                />
            )}
        >
            <ModalCicle
                tabsList={tabsListAccionamientos}
                componentIcons={COMPONENT_ICONS_ACCIONAMIENTOS}
                mostrarTabla={false}
                setMostrarTabla={(view) => {
                    if (view === 'consulta') setActiveTab(0);
                }}
                onNavigationReady={() => { }}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                headerControlsActive={false}
                headerStates={{}}
            />
        </GlobalModal>
    );
};

export default ModalBaseAccionamientos;
