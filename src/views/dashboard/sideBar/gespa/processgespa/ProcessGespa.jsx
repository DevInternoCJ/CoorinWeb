import React, { useState, lazy, Suspense } from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import ModalTabs from "../../../../../components/Modal/ModalTabs";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { obtenerPermisosMenu } from "../../../../../utils/permisosMenu";
import {
  IconProcess,
  IconDefinition,
  IconAccountBlock,
  IconOnlineCharges,
  IconRepentance,
  IconStatement,
  IconBranchOffice
} from "./IconsProcessGespa";

const Definition = lazy(() => import("../../processes/gespa/definition/DefinitionForm"));
const Repentance = lazy(() => import("./process/Repentance"));
const AccountBloking = lazy(() => import("./process/AccountBlocking"));
const OnlineCharges = lazy(() => import("./process/OnlineCharges"));
const AccountStatements = lazy(() => import("./process/AccountStatements"));
const BranchOffice = lazy(() => import("./process/BranchOffice"));

const ProcessGespa = ({ onClose, initialTab = "definicion" }) => {
  // Estado para controlar qué tab está activo
  const permisos = obtenerPermisosMenu(useUserStore((state) => state.user));
  const [activeTab, setActiveTab] = useState(initialTab);
  // Configuración de tabs
  const tabs = [
    {
      id: "definicion",
      label: "Definición",
      icon: <IconDefinition className="size-5" />,
    },
    {
      id: "arrepentimientos",
      label: "Arrepentimientos",
      icon: <IconRepentance className="size-5" />,
      title: "Account",
      content:
        "Manage your account preferences here. You can update your personal information, change your password, configure notification settings, and customize your interface preferences to enhance your experience.",
    },
    {
      id: "bloqueo-cuentas",
      label: "Bloqueo cuentas",
      icon: <IconAccountBlock className="size-5" />,
      title: "User Management",
      content:
        "View and manage all users associated with your account or platform. You can edit user roles, deactivate accounts, invite new members, and track user activity from this section.",
    },
    {
      id: "cargos-en-linea",
      label: "Cargos en línea",
      icon: <IconOnlineCharges className="size-5" />,
      title: "Your Messages",
      content:
        "Stay in touch with your team or customers. This inbox shows all your recent messages, including system alerts and personal messages. Use filters and labels to stay organized.",
    },
    {
      id: "estados-cuenta",
      label: "Estados de cuenta",
      icon: <IconStatement className="size-5" />,
    },
    {
      id: "sucursales",
      label: "Sucursales",
      icon: <IconBranchOffice className="size-5" />,
    },
  ].filter((tab) => tab.id !== "cargos-en-linea" || permisos.cargosEnLinea);

  return (
    <GlobalModal isOpen onClose={onClose} title="Procesos > Gespa" icon={IconProcess} size="xl">
      <div className="flex w-full min-w-0 flex-col gap-4 md:flex-row md:items-start">
        <div className="min-w-0 shrink-0 rounded-lg bg-surface-secondary p-2 md:w-56">
          <ModalTabs
            label="Procesos Gespa"
            orientation="vertical"
            idPrefix="gespa-tab"
            panelPrefix="gespa-panel"
            tabs={tabs.map(({ id, label, icon }) => ({ key: id, label, icon }))}
            activeIndex={tabs.findIndex((tab) => tab.id === activeTab)}
            onChange={(index) => setActiveTab(tabs[index].id)}
          />
        </div>
        <div className="min-w-0 flex-1">
          <Suspense fallback={<div className="text-sm text-[var(--color-text-muted)]">Cargando proceso...</div>}>
            {tabs.map((tab, index) => (
              <div
                key={tab.id}
                id={`gespa-panel-${index}`}
                role="tabpanel"
                aria-labelledby={`gespa-tab-${index}`}
                className={`max-w-2xl ${
                  activeTab === tab.id ? "block" : "hidden"
                }`}
              >
                {/* Mostrar SearchBar SOLO en el tab Definición */}
                {tab.id === "definicion" && (
                  <Definition />
                )}
                {tab.id === "arrepentimientos" && <Repentance />}
                {tab.id === "bloqueo-cuentas" && <AccountBloking />}
                {tab.id === "cargos-en-linea" && <OnlineCharges />}
                {tab.id === "estados-cuenta" && <AccountStatements />}
                {tab.id === "sucursales" && (<BranchOffice />)}
              </div>
            ))}
          </Suspense>
        </div>
      </div>
    </GlobalModal>
  );
};

export default ProcessGespa;
