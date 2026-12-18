import React, { useState } from "react";
import GlobalModal from "../../../../../../components/Modal/GlobalModal";
import ModalEmptyState from "../../../../../../components/Modal/ModalEmptyState";
import ModalHeader from "../ModalHeader";
import { InputPhrases } from "./InputPhrases";
import SavePhrases from "./SavePhrases";
import { IconPhrases } from "../IconsTemplates";

const Phrases = ({ onClose }) => {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [verifyResult, setVerifyResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeView, setActiveView] = useState(null); // 'add', 'list', o null
  const handleProductChange = (product) => {
    setSelectedProduct(product);
    if (!product) {
      setActiveView(null); // Resetear vista si se deselecciona el producto
    }
  };
  // Manejar cambio de vista (mutuamente excluyente)
  const handleViewChange = (view) => {
    setActiveView(activeView === view ? null : view);
  };

  // Configuración de checkboxes
  const checkboxOptions = [
    {
      id: "add-checkbox",
      label: "Agregar",
      view: "add",
      checked: activeView === "add",
      onChange: () => handleViewChange("add"),
    },
    {
      id: "list-checkbox",
      label: "Ver Lista",
      view: "list",
      checked: activeView === "list",
      onChange: () => handleViewChange("list"),
    },
  ];

  return (
    <GlobalModal
      isOpen
      onClose={onClose}
      title="Frases"
      size="lg"
      headerComponent={ModalHeader}
      customHeaderHasCloseButton
      headerProps={{
        title: "Frases",
        icon: IconPhrases,
        selectedProduct,
        setSelectedProduct: handleProductChange,
        verifyResult,
        setVerifyResult,
        loading,
        setLoading,
      }}
    >
      {selectedProduct && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mb-3 rounded-lg border border-border bg-surface px-3 py-3">
          {checkboxOptions.map((option) => (
            <label
              key={option.id}
              htmlFor={option.id}
              className="flex items-center gap-3 cursor-pointer group"
            >
              <input
                type="checkbox"
                id={option.id}
                checked={option.checked}
                onChange={option.onChange}
                className="modal-checkbox shrink-0 w-4 h-4 rounded transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
              />
              <span className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                {option.label}
              </span>
            </label>
          ))}
        </div>
      )}
      {/* Contenido principal */}
      <div className="min-h-full">
        {!selectedProduct && (
          <ModalEmptyState>Seleccione un producto para continuar.</ModalEmptyState>
        )}
        {/* Mensaje cuando hay producto pero no hay vista seleccionada */}
        {selectedProduct && !activeView && (
          <ModalEmptyState>Seleccione si desea agregar una frase o ver la lista.</ModalEmptyState>
        )}
        {/* Vista: Agregar Frase */}
        {selectedProduct && activeView === "add" && (
          <div>
            <InputPhrases idProducto={selectedProduct?.value} />
          </div>
        )}
        {/* Vista: Lista de Frases */}
        {selectedProduct && activeView === "list" && (
          <div>
            <SavePhrases />
          </div>
        )}
      </div>
    </GlobalModal>
  );
};

export default Phrases;
