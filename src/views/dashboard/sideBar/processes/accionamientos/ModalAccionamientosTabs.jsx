import React from "react";
import { ArrowUpTrayIcon, DocumentChartBarIcon, EnvelopeOpenIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import InformeContent from "./TabInformeAccionamientos";
import CargaContent from "./TabCargaAccionamientos";
import CapturaContent from "./TabCapturaAccionamientos";
import ConsultaContent from "./TabConsultaAccionamientos";

// El menú lateral abre cada sección por su posición (initialTab).
export const tabsListAccionamientos = [
    { key: "Informe", icon: <DocumentChartBarIcon />, component: InformeContent },
    { key: "Carga", icon: <ArrowUpTrayIcon />, component: CargaContent },
    { key: "Captura Carteo", icon: <EnvelopeOpenIcon />, component: CapturaContent },
    { key: "Consulta Carteo", icon: <MagnifyingGlassIcon />, component: ConsultaContent },
];
