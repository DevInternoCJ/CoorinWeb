import React from "react";
import ModalTabs from "../../../../../components/Modal/ModalTabs";
import { tabsListInformacion, COMPONENT_ICONS_INFORMACION } from "./ModalCicle";

// Mapa de alias cortos de las pestañas
const TAB_SHORT_LABELS = {
  "Datos Erróneos": "Errores",
};

const TABS = tabsListInformacion.map(({ key }) => ({
  key,
  label: TAB_SHORT_LABELS[key] ?? key,
  icon: COMPONENT_ICONS_INFORMACION[key],
}));

const TabsInformacion = ({ carouselNav }) => (
  <ModalTabs
    label="Secciones de información"
    idPrefix="tab-info-item"
    panelPrefix="tab-info-content"
    tabs={TABS}
    activeIndex={carouselNav?.currentIndex ?? 0}
    onChange={(index) => carouselNav?.onTabChange?.(index)}
  />
);

export default TabsInformacion;
