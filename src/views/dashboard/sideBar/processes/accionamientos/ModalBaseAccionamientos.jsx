// src/hu/dashboard/sideBar/processes/accionamientos/ModalBaseAccionamientos.jsx

import React, { useState, useEffect, useRef } from 'react';
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import ModalCicle from '../../consultations/information/ModalCicle';
import { tabsListAccionamientos, COMPONENT_ICONS_ACCIONAMIENTOS } from './ModalAccionamientosTabs';

const MODAL_SIZES = {
    informacion: { maxWidth: "min(1100px, 98vw)", minWidth: "min(320px, calc(100vw - 2rem))", width: "min(1300px, 98vw)", height: "240px", maxHeight: "85vh" },
    "informacion-xl": { maxWidth: "min(1100px, 98vw)", minWidth: "min(320px, calc(100vw - 2rem))", width: "min(1300px, 98vw)", height: "min(80dvh, 700px)", maxHeight: "90vh" },
    "pagos-xl": { maxWidth: "min(1800px, 95vw)", minWidth: "min(320px, calc(100vw - 2rem))", width: "min(1700px, 95vw)", height: "85vh", maxHeight: "90vh" },
    pagos: { maxWidth: "min(420px, 95vw)", minWidth: "min(280px, calc(100vw - 2rem))", width: "min(380px, 95vw)", height: "340px", maxHeight: "85vh" },
    consultaVisits: { maxWidth: "min(644px, 95vw)", minWidth: "min(320px, calc(100vw - 2rem))", width: "min(483px, 95vw)", height: "506px", maxHeight: "90vh" },
    capturaVisit: { maxWidth: "min(805px, 95vw)", minWidth: "min(320px, calc(100vw - 2rem))", width: "min(370px, 95vw)", height: "380px", maxHeight: "90vh" },
    cargaVisitas: { maxWidth: "min(1104px, 95vw)", minWidth: "min(320px, calc(100vw - 2rem))", width: "min(900px, 95vw)", height: "220px", maxHeight: "85vh" },
    custom: {},
};

const ModalBaseAccionamientos = ({
    onClose,
    size = "informacion-xl",
    modalStyle = {},
    showHeader = true,
    showFooter = false,
    contentClassName = "",
    modalClassName = "",
    overlayClassName = "",
    enableBounce = true,
    backdropBlur = true,
    initialTab = 0,
}) => {
    console.log("ModalBaseAccionamientos renderizado");
    const [localBounce, setLocalBounce] = useState(false);
    const [activeTab, setActiveTab] = useState(initialTab);
    const bounceTimerRef = useRef(null);

    const triggerBounce = () => {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        clearTimeout(bounceTimerRef.current);
        setLocalBounce(true);
        bounceTimerRef.current = setTimeout(() => setLocalBounce(false), 300);
    };

    const handleBackdropClick = (e) => {
        if (enableBounce && e.target === e.currentTarget) {
            triggerBounce();
        }
    };

    useEffect(() => () => clearTimeout(bounceTimerRef.current), []);

    useEffect(() => {
        window.dispatchEvent(new CustomEvent('coorin-modal-open', { detail: { open: true } }));
        return () => {
            window.dispatchEvent(new CustomEvent('coorin-modal-open', { detail: { open: false, byClose: true } }));
        };
    }, []);

    const defaultModalStyle = MODAL_SIZES[size] || MODAL_SIZES.informacion;
    const mergedModalStyle = { ...defaultModalStyle, ...modalStyle };

    const headerIcon = (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6" style={{ color: 'var(--color-jerarquia3)' }} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
        </svg>
    );

    return (
        <GlobalModal isOpen onClose={onClose} onBackdropClick={handleBackdropClick} title="Accionamientos" mode="content" showHeader={false} showCloseButton={!showHeader} closeOnBackdropClick={false} backdropBlur={backdropBlur} overlayClassName={overlayClassName}>
            <div
                className={`modal-container relative flex w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-border bg-surface text-foreground shadow-xl ${modalClassName} ${localBounce ? 'animate-bounce-modal' : ''}`}
                style={mergedModalStyle}
            >
                {showHeader && (
                    <header className="flex items-center justify-between p-4 bg-surface-secondary border-b border-border">
                        <div className="flex items-center gap-3 flex-1">
                            {headerIcon}
                            <div className="flex gap-2 ml-4">
                                {tabsListAccionamientos.map((tab, index) => (
                                    <button
                                        key={tab.key}
                                        onClick={() => setActiveTab(index)}
                                        className={`px-2 py-1 text-sm rounded-md transition-colors ${activeTab === index ? 'bg-jerarquia3 text-white' : 'bg-surface text-muted-foreground hover:bg-layer hover:text-foreground'}`}
                                    >
                                        {COMPONENT_ICONS_ACCIONAMIENTOS[tab.key]}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex-1 text-center px-4">
                            <label className={`text-sm font-medium text-foreground ${activeTab === 2 ? '' : 'invisible'}`}>Nombre: Federico Uriel Maradonio Pascual Montes Gomez</label>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-muted-foreground hover:text-destructive focus:outline-none rounded-md focus-visible:ring-2 focus-visible:ring-jerarquia3"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </header>
                )}
                <div className={`modal-scroll-body p-4 ${contentClassName}`}>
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
                </div>
                {showFooter && (
                    <footer className="p-4 bg-surface-secondary border-t border-border">
                        {/* Footer content */}
                    </footer>
                )}
            </div>
        </GlobalModal>
    );
};

export default ModalBaseAccionamientos;
