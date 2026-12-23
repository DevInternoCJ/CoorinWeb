import React, { Suspense, useEffect, useState } from "react";
import { useDashboardModalUrlSync } from "../../../../hooks/useDashboardModalUrlSync";
import DataDashConsul from "../../DataDashConsul";
import { ExecutiveChart } from "../../DashboardIcons";
import { IconCuentas, IconProductividad, IconGenerales, IconHistoricos,IconExecutive,IconDayExecutive } from "./IconesConsultations";
import ModalBaseCuentas from "./Counts/ModalBaseCuentas";
import ModalBaseGenerales from "./Generals/ModalBaseGenerales";
import { useUserStore } from "../../../../contextGlobal/userStore";
import { useCatalogStore } from "../../../../contextGlobal/catalogStore";
import { contenidoDiferido, modalDiferido } from "../../../../utils/cargaDiferida";

// Los modales se descargan la primera vez que se abren.
const ProductivityModal = modalDiferido(() => import("./Productivity/ModalProductivityModal"));
const HistoricosModal = modalDiferido(() => import("./Historical/ModalHistoricosModal"));
const ModalConsultaEjecutivosModal = modalDiferido(() => import("./Executives/ModalConsultaEjecutivosModal"));
const ModalDayExecutive = modalDiferido(() => import("./DayExecutive/ModalDayExecutive"));
const ModalConsultaCuentas = contenidoDiferido(() => import("./Counts/ModalConsultaCuentas"));
const ModalConsultaGenerales = contenidoDiferido(() => import("./Generals/ModalConsultaGenerales"));

const CARGANDO = <div className="p-5 text-center text-sm text-muted-foreground">Cargando consulta...</div>;

const CardConsultations = ({ onModalOpen, onModalClose }) => {
    const user = useUserStore((state) => state.user);
    const loadCatalogs = useCatalogStore((state) => state.loadCatalogs);

    useEffect(() => {
        if (user) loadCatalogs(user).catch(() => undefined);
    }, [user, loadCatalogs]);
    const [open, setOpen] = useState(false);
    const [openProductividad, setOpenProductividad] = useState(false);
    const [openGenerales, setOpenGenerales] = useState(false);
    const [openHistoricos, setOpenHistoricos] = useState(false);
    const [openEjecutivos, setOpenEjecutivos] = useState(false);
    const [openDayExecutive, setOpenDayExecutive] = useState(false);
    // Estado para el nombre del modal actual
    const [activeModalName, setActiveModalName] = useState("");

    // Funciones para manejar la apertura de modales
    const handleOpenModal = (modalSetter, modalName) => {
        modalSetter(true);
        setActiveModalName(modalName);
        if (onModalOpen) onModalOpen();
    };

    // Función para manejar el cierre de modales
    const handleCloseModal = (modalSetter) => {
        modalSetter(false);
        setActiveModalName("");
        if (onModalClose) onModalClose();
    };

    // Función y no componente: definido aquí se volvería a montar (y animar) en cada render.
    const renderCard = (catalog, onClick) => {
        return (
            <div
                key={catalog.id}
                className="card card-sm sm:max-w-sm rounded-2xl p-2 xl:max-w-none transition-transform duration-200 ease-out hover:scale-[1.02] motion-reduce:transition-none motion-reduce:hover:scale-100 group relative overflow-visible animated-border cursor-pointer shadow-none h-[156px] min-h-[156px] flex flex-col justify-between"
                style={{ backgroundColor: `var(--${catalog.color})` }}
                tabIndex={0}
                role="button"
                onClick={onClick}
                onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onClick?.();
                    }
                }}
            >
                <div className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-15 transition-opacity duration-100"></div>
                <div className="card-header p-1">
                    <h5 className={`card-title font-weight-600`} style={{ color: `var(--${catalog.fontcolor})` }}>
                        {catalog.title}
                    </h5>
                </div>
                <div className="card-body p-3 mb-0">
                    <div className="flex justify-center">
                        <div className="avatar avatar-placeholder">
                            <div 
                                className="w-15 h-15 rounded-full flex items-center justify-center transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                                style={{ 
                                    backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                    
                                }}
                            >
                                {catalog.title === "Cuentas" ? (
                                    <IconCuentas className="size-9 transition-transform duration-200 ease-out group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100" style={{ color: `var(--${catalog.fontcolor})` }} />
                                ) : catalog.title === "Productividad" ? (
                                    <IconProductividad className="size-9 transition-transform duration-200 ease-out group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100" style={{ color: `var(--${catalog.fontcolor})` }} />
                                ) : catalog.title === "Generales" ? (
                                    <IconGenerales className="size-9 transition-transform duration-200 ease-out group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100" style={{ color: `var(--${catalog.fontcolor})` }} />
                                ) : catalog.title === "Historicos" ? (
                                    <IconHistoricos className="size-9 transition-transform duration-200 ease-out group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100" style={{ color: `var(--${catalog.fontcolor})` }} />
                                ) : catalog.title === "Ejecutivos" ? (
                                    <IconExecutive className="size-9 transition-transform duration-200 ease-out group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100" style={{ color: `var(--${catalog.fontcolor})` }} />
                                ) : catalog.title === "Dia del Ejecutivo" ? (
                                    <IconDayExecutive className="size-9 transition-transform duration-200 ease-out group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100" style={{ color: `var(--${catalog.fontcolor})` }} />
                                ) : (
                                    <ExecutiveChart className="size-9 transition-transform duration-200 ease-out group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100" style={{ color: `var(--${catalog.fontcolor})` }} />
                                )}
                            </div>
                        </div>
                    </div>
                </div>
                <div className="card-footer text-center">
                    <p className={`group-hover:text-black transition-colors duration-200`} style={{ color: `var(--${catalog.fontcolor})` }}>
                        Abrir
                    </p>
                </div>
            </div>
        );
    };

    // Sincroniza la URL con el nombre del modal abierto
    useDashboardModalUrlSync(
        "dashboardPage",
        open ? "Cuentas" :
        openProductividad ? "Productividad" :
        openGenerales ? "Generales" :
        openHistoricos ? "Historicos" :
        openEjecutivos ? "Ejecutivos" :
        openDayExecutive ? "Dia del Ejecutivo" :
        activeModalName ? activeModalName : ""
    );

    return (
        <>
            {DataDashConsul.map((catalog) =>
                catalog.title === "Cuentas" ? (
                    renderCard(catalog, () => handleOpenModal(setOpen, "Cuentas"))
                ) : (
                    renderCard(catalog, () => {
                        if (catalog.title === "Productividad") {
                            handleOpenModal(setOpenProductividad, "Productividad");
                        } else if (catalog.title === "Generales") {
                            handleOpenModal(setOpenGenerales, "Generales");
                        } else if (catalog.title === "Historicos") {
                            handleOpenModal(setOpenHistoricos, "Historicos");
                        } else if (catalog.title === "Ejecutivos") {
                            handleOpenModal(setOpenEjecutivos, "Ejecutivos");
                        } else if (catalog.title === "Dia del Ejecutivo") {
                            handleOpenModal(setOpenDayExecutive, "Dia del Ejecutivo");
                        } else {
                            setActiveModalName(catalog.title);
                            alert(`Click en ${catalog.title}`);
                        }
                    })
                )
            )}
            <ModalBaseCuentas open={open} onClose={() => handleCloseModal(setOpen)}>
                <Suspense fallback={CARGANDO}>
                    <ModalConsultaCuentas onClose={() => handleCloseModal(setOpen)} />
                </Suspense>
            </ModalBaseCuentas>
            <ProductivityModal 
                isOpen={openProductividad} 
                onClose={() => handleCloseModal(setOpenProductividad)}
            />
            <ModalBaseGenerales open={openGenerales} onClose={() => handleCloseModal(setOpenGenerales)}>
                <Suspense fallback={CARGANDO}>
                    <ModalConsultaGenerales onClose={() => handleCloseModal(setOpenGenerales)} />
                </Suspense>
            </ModalBaseGenerales>
            
            {/* Modal de Históricos */}
            <HistoricosModal 
                isOpen={openHistoricos}
                onClose={() => handleCloseModal(setOpenHistoricos)}
            />
            <ModalConsultaEjecutivosModal 
                isOpen={openEjecutivos}
                onClose={() => handleCloseModal(setOpenEjecutivos)}
            />
            <ModalDayExecutive
                isOpen={openDayExecutive}
                onClose={() => handleCloseModal(setOpenDayExecutive)}
            />
        </>
    );
};

export default CardConsultations;
