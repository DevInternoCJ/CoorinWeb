import React from "react";
import ModalTabs from "../../../../../components/Modal/ModalTabs";
import ModalCicle from "./ModalCicle";

/**
 * Pestañas laterales desde `md` y en fila desplazable en móvil.
 * Usado tanto por el modo "Accionamientos" como por "Gestiones".
 */
const VerticalTabsLayout = ({
  tabsList,
  componentIcons,
  activeTab,
  setActiveTab,
  sectionTitle,
  mostrarTabla,
  setMostrarTabla,
  onNavigationReady,
}) => (
  <div className="flex w-full min-w-0 flex-col gap-4 md:flex-row md:items-start">
    <div className="min-w-0 shrink-0 rounded-lg bg-surface-secondary p-2 md:w-56">
      <ModalTabs
        label={sectionTitle}
        orientation="vertical"
        idPrefix="tab-info-item"
        panelPrefix="tab-info-content"
        tabs={tabsList.map(({ key }) => ({ key, icon: componentIcons[key] }))}
        activeIndex={activeTab}
        onChange={setActiveTab}
      />
    </div>
    <div className="min-w-0 flex-1">
      <ModalCicle
        tabsList={tabsList}
        componentIcons={componentIcons}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        renderNavInHeader={false}
        mostrarTabla={mostrarTabla}
        setMostrarTabla={setMostrarTabla}
        onNavigationReady={onNavigationReady}
        headerControlsActive={false}
        headerStates={{}}
      />
    </div>
  </div>
);

export default VerticalTabsLayout;
