import React, { useState, lazy, Suspense } from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import ModalTabs from "../../../../../components/Modal/ModalTabs";
import usePermisosMenu from "../../../../../hooks/usePermisosMenu";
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
const AccountBlocking = lazy(() => import("./process/AccountBlocking"));
const OnlineCharges = lazy(() => import("./process/OnlineCharges"));
const AccountStatements = lazy(() => import("./process/AccountStatements"));
const BranchOffice = lazy(() => import("./process/BranchOffice"));

const ProcessGespa = ({ onClose, initialTab = "definicion" }) => {
  // Estado para controlar qué tab está activo
  const permisos = usePermisosMenu();
  const [activeTab, setActiveTab] = useState(initialTab);
  // Cada sección se carga al abrirla y conserva lo capturado al cambiar de pestaña.
  const [visitadas, setVisitadas] = useState(() => new Set([initialTab]));
  const abrir = (id) => {
    setVisitadas((actuales) => new Set(actuales).add(id));
    setActiveTab(id);
  };
  // Configuración de tabs
  const tabs = [
    {
      id: "definicion",
      Seccion: Definition,
      label: "Definición",
      icon: <IconDefinition className="size-5" />,
    },
    {
      id: "arrepentimientos",
      Seccion: Repentance,
      label: "Arrepentimientos",
      icon: <IconRepentance className="size-5" />,
    },
    {
      id: "bloqueo-cuentas",
      Seccion: AccountBlocking,
      label: "Bloqueo cuentas",
      icon: <IconAccountBlock className="size-5" />,
    },
    {
      id: "cargos-en-linea",
      Seccion: OnlineCharges,
      label: "Cargos en línea",
      icon: <IconOnlineCharges className="size-5" />,
    },
    {
      id: "estados-cuenta",
      Seccion: AccountStatements,
      label: "Estados de cuenta",
      icon: <IconStatement className="size-5" />,
    },
    {
      id: "sucursales",
      Seccion: BranchOffice,
      label: "Sucursales",
      icon: <IconBranchOffice className="size-5" />,
    },
  ].filter((tab) => tab.id !== "cargos-en-linea" || permisos.cargosEnLinea);

  return (
    <GlobalModal isOpen onClose={onClose} title="Procesos > Gespa" ayuda={`gespa:${activeTab}`} icon={IconProcess} size="xl" bodyLayout="fill" modalClassName="modal-compacto">
      <div className="flex w-full min-w-0 flex-col gap-4 md:flex-row lg:min-h-0">
        <div className="min-w-0 shrink-0 rounded-lg border border-border bg-surface-secondary p-2 md:w-56 md:self-start">
          <ModalTabs
            label="Procesos Gespa"
            conservaContenido
            orientation="vertical"
            idPrefix="gespa-tab"
            panelPrefix="gespa-panel"
            tabs={tabs.map(({ id, label, icon }) => ({ key: id, label, icon }))}
            activeIndex={tabs.findIndex((tab) => tab.id === activeTab)}
            onChange={(index) => abrir(tabs[index].id)}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {tabs.map((tab, index) => visitadas.has(tab.id) && (
            <div
              key={tab.id}
              id={`gespa-panel-${index}`}
              role="tabpanel"
              aria-labelledby={`gespa-tab-${index}`}
              className={activeTab === tab.id ? "flex min-h-0 flex-1 flex-col" : "hidden"}
            >
              <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando proceso…</p>}>
                <tab.Seccion />
              </Suspense>
            </div>
          ))}
        </div>
      </div>
    </GlobalModal>
  );
};

export default ProcessGespa;
