import React from "react";
import ModalTabs from "../../../../../components/Modal/ModalTabs";
import ModalCicle from "./ModalCicle";

/**
 * Pestañas laterales desde `md` y en fila desplazable en móvil.
 * Usado por el modo "Gestiones".
 */
const VerticalTabsLayout = ({
  tabsList,
  componentIcons,
  activeTab,
  setActiveTab,
  sectionTitle,
  onNavigationReady,
  llenar = false,
}) => (
  <div className={`flex w-full min-w-0 flex-col gap-4 md:flex-row ${llenar ? "min-h-0 flex-1 md:items-stretch" : "md:items-start"}`}>
    <div className="min-w-0 shrink-0 rounded-lg border border-border bg-surface-secondary p-2 md:w-56 md:self-start">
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
    <div className={`min-w-0 flex-1 ${llenar ? "flex min-h-0 flex-col" : ""}`}>
      <ModalCicle
        llenar={llenar}
        tabsList={tabsList}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onNavigationReady={onNavigationReady}
      />
    </div>
  </div>
);

export default VerticalTabsLayout;
