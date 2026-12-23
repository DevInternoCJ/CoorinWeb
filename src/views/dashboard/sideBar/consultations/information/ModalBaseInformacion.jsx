import React, { useEffect, useState } from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import {
  CameraIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  InformationCircleIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import ModalCicle from "./ModalCicle";
import {
  tabsListGestiones,
  COMPONENT_ICONS_GESTIONES,
} from "../../processes/managements/ModalGestionesTabs";

import { INFORMATION_SIZES, TITULOS_MODAL } from "./modalConstants";
import VerticalTabsLayout from "./VerticalTabsLayout";
import TabsInformacion from "./TabsInformacion";
import usePermisosMenu from "../../../../../hooks/usePermisosMenu";

const MODAL_ICONS = {
  información: InformationCircleIcon,
  Gestiones: DocumentTextIcon,
  "Captura Visitas": CameraIcon,
  "Consulta Visitas": MapPinIcon,
  "Carga Visitas": MapPinIcon,
  "Corregir Visitas": MapPinIcon,
  "Eliminar Visitas": MapPinIcon,
  "Configuración Correos": EnvelopeIcon,
  "Envios Ejecutivos": EnvelopeIcon,
};

// Secciones que se abren solas desde el menú y llenan el alto del modal.
const SECCIONES_INFORMACION = new Set([
  "Lista Negra", "Arrepentimientos", "Pagos", "Pagos Reportados", "Datos Erroneos", "Domicilios",
  "Correos", "Búsquedas", "Ofrecimientos", "Comentarios", "Carga Visitas",
]);

const ModalBaseInformacion = ({
  onClose,
  tipoInformacion,
  children,
  size = "lg",
}) => {
  // Navegación del carrusel (modo información)
  const [carouselNav, setCarouselNav] = useState(null);

  const [activeTab, setActiveTab] = useState(0);

  // Confirmación de cierre mientras hay carga en curso
  const [loadingExcel] = useState(false);

  // Tipos de modal
  const isInformacion = tipoInformacion === "información";
  const isGestiones = tipoInformacion === "Gestiones";

  const permisosMenu = usePermisosMenu();

  // Cierre seguro: si hay carga activa se bloquea; de lo contrario se cierra
  const handleSafeClose = () => {
    if (!loadingExcel) onClose?.();
  };

  // Notificar al sidebar que el modal está abierto / cerrado
  useEffect(() => {
    const dispatch = (open, byClose = false) => {
      try {
        window.dispatchEvent(
          new CustomEvent("coorin-modal-open", { detail: { open, byClose } }),
        );
      } catch (err) {
        console.warn("dispatch modal-open failed", err);
      }
    };

    dispatch(true);
    return () => dispatch(false);
  }, []);

  // Los modos con pestañas conservan el mismo ancho al cambiar de vista.
  const hasTabs = isInformacion || isGestiones;
  const modalSize = hasTabs ? "xl" : INFORMATION_SIZES[size] ?? "lg";

  // Las secciones con filtros y tabla ocupan el alto del modal; el resto conserva su scroll.
  const llenar = isInformacion || isGestiones || SECCIONES_INFORMACION.has(tipoInformacion);

  const titulo = TITULOS_MODAL[tipoInformacion] ?? tipoInformacion;
  // Con pestañas, la ayuda es la de la sección que se está viendo.
  const ayuda = isInformacion ? carouselNav?.currentName : isGestiones ? `gestiones:${carouselNav?.currentName}` : titulo;

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <GlobalModal
      isOpen
      onClose={handleSafeClose}
      title={titulo}
      ayuda={ayuda}
      icon={MODAL_ICONS[tipoInformacion] ?? ClipboardDocumentListIcon}
      size={modalSize}
      modalClassName={hasTabs || llenar ? "modal-compacto" : ""}
      bodyLayout={llenar ? "fill" : "scroll"}
      headerTabs={isInformacion ? <TabsInformacion carouselNav={carouselNav} /> : undefined}
      closeOnBackdropClick={false}
      enableShakeOnBackdropClick
    >
      {isInformacion ? (
        <ModalCicle llenar onNavigationReady={setCarouselNav} />
      ) : isGestiones ? (
        <VerticalTabsLayout
          llenar
          tabsList={tabsListGestiones.filter(({ key }) =>
            (key !== "Editar Gestión" || permisosMenu.editarGestion) &&
            (key !== "Editar Comentarios" || permisosMenu.editarComentarios))}
          componentIcons={COMPONENT_ICONS_GESTIONES}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          sectionTitle="Gestiones"
          onNavigationReady={setCarouselNav}
        />
      ) : (
        children
      )}

    </GlobalModal>
  );
};

export default ModalBaseInformacion;
