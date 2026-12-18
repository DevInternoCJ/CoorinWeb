// src/hu/dashboard/sideBar/processes/supervisor/ModalBaseSupervisor.jsx

import React from 'react';
import { UserGroupIcon } from '@heroicons/react/24/outline';
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";

const MODOS = ['Asignar', 'Consultar'];

const ModalBaseSupervisor = ({ onClose, cartera, setCartera, modo, setModo, children }) => (
    <GlobalModal
        isOpen
        onClose={onClose}
        title="Supervisor"
        icon={UserGroupIcon}
        size="lg"
        closeOnBackdropClick={false}
        enableShakeOnBackdropClick
        headerControls={(
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="w-full min-w-0 sm:max-w-xs">
                    <CatalogSelect
                        id="cartera-supervisor-select"
                        label="Cartera"
                        value={cartera}
                        onChange={(e) => setCartera(e.target.value)}
                        required
                    />
                </div>
                <div className="flex items-center gap-5" role="radiogroup" aria-label="Modo">
                    {MODOS.map((value) => (
                        <label key={value} className="flex cursor-pointer select-none items-center">
                            <input
                                type="radio"
                                name="modoSupervisor"
                                value={value}
                                checked={modo === value}
                                onChange={(e) => setModo(e.target.value)}
                                className="modal-radio mr-2"
                            />
                            <span className={`text-sm ${modo === value ? 'font-semibold text-jerarquia3' : 'text-foreground'}`}>{value}</span>
                        </label>
                    ))}
                </div>
            </div>
        )}
    >
        {children}
    </GlobalModal>
);

export default ModalBaseSupervisor;
