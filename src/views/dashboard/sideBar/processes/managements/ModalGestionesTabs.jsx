// src/hu/dashboard/sideBar/processes/managements/ModalGestionesTabs.jsx

// Importar componentes de gestiones
import React from 'react';
import TabEditComment from './TabEditComment.jsx';
import TabComplementLoad from './TabComplementLoad.jsx';
import TabEditManagement from './TabEditManagement.jsx';
import TabQueryComplement from './TabQueryComplement.jsx';
import TabVicidialLoad from './TabVicidialLoad.jsx';

// Identificadores para los componentes
const COMPONENT_KEYS = {
    COMPLEMENT_LOAD: "Carga Complemento",
    QUERY_COMPLEMENT: "Consulta Complemento",
    EDIT_MANAGEMENT: "Editar Gestión",
    EDIT_COMMENT: "Editar Comentarios",
    VICIDIAL_LOAD: "Carga Intentos Vicidial",
};

// Iconos para cada componente
const COMPONENT_ICONS = {
    [COMPONENT_KEYS.EDIT_COMMENT]: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" className="w-6 h-6">
            <path fill="currentColor" d="M20.71 7.04c.39-.39.39-1.04 0-1.41l-2.34-2.34c-.37-.39-1.02-.39-1.41 0l-1.84 1.83l3.75 3.75M3 17.25V21h3.75L17.81 9.93l-3.75-3.75z" />
        </svg>
    ),
    [COMPONENT_KEYS.COMPLEMENT_LOAD]: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" className="w-6 h-6">
            <path fill="currentColor" d="M9 16h6v-6h4l-7-7l-7 7h4zm-4 2h14v2H5z" />
        </svg>
    ),
    [COMPONENT_KEYS.EDIT_MANAGEMENT]: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" className="w-6 h-6">
            <path fill="currentColor" d="M14.06 9.02l.92.92L5.92 19H5v-.92zM17.66 3c-.25 0-.51.1-.7.29l-1.83 1.83l3.75 3.75l1.83-1.83a.996.996 0 0 0 0-1.41l-2.34-2.34c-.2-.2-.45-.29-.71-.29m-3.6 3.19L3 17.25V21h3.75L17.81 9.94z" />
        </svg>
    ),
    [COMPONENT_KEYS.QUERY_COMPLEMENT]: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" className="w-6 h-6">
            <path fill="currentColor" d="M7 9H2V7h5zm0 3H2v2h5zm13.59 7l-3.83-3.83c-.8.52-1.74.83-2.76.83c-2.76 0-5-2.24-5-5s2.24-5 5-5s5 2.24 5 5c0 1.02-.31 1.96-.83 2.75L22 17.59zM17 11c0-1.65-1.35-3-3-3s-3 1.35-3 3s1.35 3 3 3s3-1.35 3-3M2 19h10v-2H2z" />
        </svg>
    ),
    [COMPONENT_KEYS.VICIDIAL_LOAD]: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" className="w-6 h-6">
            <path fill="currentColor" d="M5 20h14v-2H5zm7-16l-5.5 5.5l1.42 1.42L11 7.83V16h2V7.83l3.08 3.09l1.42-1.42z" />
        </svg>
    ),
};

// Lista de tabs para Gestiones
export const tabsListGestiones = [
    { key: COMPONENT_KEYS.COMPLEMENT_LOAD, component: TabComplementLoad },
    { key: COMPONENT_KEYS.QUERY_COMPLEMENT, component: TabQueryComplement },
    { key: COMPONENT_KEYS.EDIT_MANAGEMENT, component: TabEditManagement },
    { key: COMPONENT_KEYS.EDIT_COMMENT, component: TabEditComment },
    { key: COMPONENT_KEYS.VICIDIAL_LOAD, component: TabVicidialLoad },
];

// Exportar iconos para uso externo
export { COMPONENT_ICONS as COMPONENT_ICONS_GESTIONES };
