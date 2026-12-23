import React, { useState, useEffect } from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import ModalEmptyState from "../../../../../components/Modal/ModalEmptyState";
import ModalHeader from "../../../sideBar/Administration/gespa/ModalHeader";
import EditionScripts from "./EditionScripts";
import DataCharges from "./DataCharges";
import { IconScripts } from "../../../board/executives/IconesEjecutives";

const Scripts = ({ onClose }) => {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [verifyResult, setVerifyResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [scripts, setScripts] = useState([]); // Scripts disponibles
  const [placeholderValues, setPlaceholderValues] = useState({}); // Valores de vista previa

  // Cargar datos iniciales
  const handleDataLoaded = (loadedScripts, valores) => {
    setScripts(loadedScripts);
    setPlaceholderValues(valores);
  };

  // Actualizar scripts desde EditionScripts
  const handleScriptsUpdate = (updatedScripts) => {
    setScripts(updatedScripts);
  };

  // Al cambiar de producto no deben quedar a la vista los scripts del anterior.
  useEffect(() => {
    setScripts([]);
    setPlaceholderValues({});
  }, [selectedProduct?.value]);

  return (
    <GlobalModal
      isOpen
      onClose={onClose}
      title="Scripts"
      size="xl"
      height="tall"
      bodyLayout="fill"
      headerComponent={ModalHeader}
      customHeaderHasCloseButton
      headerProps={{
        title: "Scripts",
        icon: IconScripts,
        selectedProduct,
        setSelectedProduct,
        verifyResult,
        setVerifyResult,
        loading,
        setLoading,
      }}
    >
      {selectedProduct ? (
        <div className="flex flex-col gap-2 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-rows-[minmax(0,1fr)]">
          <EditionScripts
            key={selectedProduct.value}
            scripts={scripts}
            placeholderValues={placeholderValues}
            onScriptsUpdate={handleScriptsUpdate}
            idProducto={selectedProduct.value}
          />
          <DataCharges onDataLoaded={handleDataLoaded} idProducto={selectedProduct.value} />
        </div>
      ) : (
        <ModalEmptyState>Seleccione el producto para gestionar scripts.</ModalEmptyState>
      )}
    </GlobalModal>
  );
};

export default Scripts;
