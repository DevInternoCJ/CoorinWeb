import React, { useEffect, useState } from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import {
  CameraIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  InformationCircleIcon,
  MapPinIcon,
  StarIcon,
} from "@heroicons/react/24/outline";
import ModalCicle, { tabsListInformacion } from "./ModalCicle";
import {
  tabsListAccionamientos,
  COMPONENT_ICONS_ACCIONAMIENTOS,
} from "../../processes/accionamientos/ModalAccionamientosTabs";
import {
  tabsListGestiones,
  COMPONENT_ICONS_GESTIONES,
} from "../../processes/managements/ModalGestionesTabs";
import TableCargaAccionamientos from "../../processes/accionamientos/TwoTablesAccionamientos";

import { INFORMATION_SIZES, TITULOS_MODAL } from "./modalConstants";
import useEjecutivoInfo from "./useEjecutivoInfo";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import VerticalTabsLayout from "./VerticalTabsLayout";
import TabsInformacion from "./TabsInformacion";
import { obtenerPermisosMenu } from "../../../../../utils/permisosMenu";

const MODAL_ICONS = {
  información: InformationCircleIcon,
  Accionamientos: StarIcon,
  Gestiones: DocumentTextIcon,
  "Captura Visitas": CameraIcon,
  "Consulta Visitas": MapPinIcon,
  "Carga Visitas": MapPinIcon,
  "Corregir Visitas": MapPinIcon,
  "Eliminar Visitas": MapPinIcon,
  "Configuración Correos": EnvelopeIcon,
  "Envios Ejecutivos": EnvelopeIcon,
};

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
  const [mostrarTabla, setMostrarTabla] = useState("");

  // Tipos de modal
  const isInformacion = tipoInformacion === "información";
  const isAccionamientos = tipoInformacion === "Accionamientos";
  const isGestiones = tipoInformacion === "Gestiones";

  // Datos del ejecutivo (desde sessionStorage)
  const userData = useUserStore((state) => state.user);
  const permisosMenu = obtenerPermisosMenu(userData);
  const idProducto = userData?.idProducto ?? 0;
  const idEjecutivo = userData?.idEjecutivo ?? null;

  // Hook de datos del ejecutivo (solo activo en modo información)
  const {
    cartera,
    consulta,
    carterasOptions,
    consultasOptions,
    loadingConsultas,
    errorConsultas,
  } = useEjecutivoInfo({ idEjecutivo, idProducto, enabled: isInformacion });

  // Limpiar mostrarTabla al salir del tab de Carga (índice 1)
  useEffect(() => {
    if (activeTab !== 1) setMostrarTabla("");
  }, [activeTab]);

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
  const hasTabs = isInformacion || isAccionamientos || isGestiones;
  const modalSize = hasTabs ? "xl" : INFORMATION_SIZES[size] ?? "lg";

  // Pestaña activa de Ofrecimientos (controla controles extra en header)
  const isOffersTab =
    isInformacion &&
    carouselNav &&
    tabsListInformacion[carouselNav.currentIndex]?.key === "Ofrecimientos";

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <GlobalModal
      isOpen
      onClose={handleSafeClose}
      title={TITULOS_MODAL[tipoInformacion] ?? tipoInformacion}
      icon={MODAL_ICONS[tipoInformacion] ?? ClipboardDocumentListIcon}
      size={modalSize}
      headerTabs={isInformacion ? <TabsInformacion carouselNav={carouselNav} /> : undefined}
      closeOnBackdropClick={false}
      enableShakeOnBackdropClick
    >
      {isInformacion ? (
        <div className="w-full min-w-0">
          <ModalCicle
            renderNavInHeader={false}
            onNavigationReady={setCarouselNav}
            headerControlsActive={isOffersTab}
            mostrarTabla={mostrarTabla}
            setMostrarTabla={setMostrarTabla}
            headerStates={{
              cartera,
              consulta,
              carterasOptions,
              consultasOptions,
              loadingConsultas,
              errorConsultas,
            }}
          />
        </div>
      ) : isAccionamientos ? (
        <VerticalTabsLayout
          tabsList={tabsListAccionamientos}
          componentIcons={COMPONENT_ICONS_ACCIONAMIENTOS}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          sectionTitle="Accionamientos"
          mostrarTabla={mostrarTabla}
          setMostrarTabla={setMostrarTabla}
          onNavigationReady={setCarouselNav}
        />
      ) : isGestiones ? (
        <VerticalTabsLayout
          tabsList={tabsListGestiones.filter(({ key }) =>
            (key !== "Editar Gestión" || permisosMenu.editarGestion) &&
            (key !== "Editar Comentarios" || permisosMenu.editarComentarios))}
          componentIcons={COMPONENT_ICONS_GESTIONES}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          sectionTitle="Gestiones"
          mostrarTabla={mostrarTabla}
          setMostrarTabla={setMostrarTabla}
          onNavigationReady={setCarouselNav}
        />
      ) : (
        children
      )}

      {/* Tabla de Accionamientos */}
      {isAccionamientos && mostrarTabla && (
        <div className="mt-4 max-h-[min(40dvh,320px)] w-full overflow-auto">
          <TableCargaAccionamientos tipo={mostrarTabla} />
        </div>
      )}
    </GlobalModal>
  );
};

export default ModalBaseInformacion;
