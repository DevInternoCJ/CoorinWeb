import React, { useState, useRef, useEffect } from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import ModalEmptyState from "../../../../../components/Modal/ModalEmptyState";
import ModalHeader from "../../../sideBar/Administration/gespa/ModalHeader";
import EditionScripts from "./EditionScripts";
import DataCharges from "./DataCharges";
import { IconScripts } from "../../../board/executives/IconesEjecutives";
import { toast } from "sonner";

const Scripts = ({ onClose }) => {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [verifyResult, setVerifyResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [scripts, setScripts] = useState([]); // Scripts disponibles
  const [placeholderValues, setPlaceholderValues] = useState({}); // Valores de vista previa
  const [, setIsDragging] = useState(false); // Estado global del drag
  const dropAreaRef = useRef(null); // Referencia para el área editable

  // Cargar datos iniciales
  const handleDataLoaded = (loadedScripts, valores) => {
    setScripts(loadedScripts);
    setPlaceholderValues(valores);
  };

  // Actualizar scripts desde EditionScripts
  const handleScriptsUpdate = (updatedScripts) => {
    console.log("Actualizando scripts en Scripts.jsx:", updatedScripts);
    setScripts(updatedScripts);
  };

  // Manejador global para evitar drops fuera del área editable
  useEffect(() => {
    const handleDragOver = (e) => {
      e.preventDefault(); // necesario para permitir el drop
      if (!dropAreaRef.current) return;

      const rect = dropAreaRef.current.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      document.body.style.cursor = inside ? "grabbing" : "not-allowed";
    };

    const handleDrop = (e) => {
      if (!dropAreaRef.current) return;
      const rect = dropAreaRef.current.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (!inside) {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        document.body.style.cursor = "default";

        toast.wa("Debes soltar el placeholder dentro del área editable.", {
          duration: 2500,
          position: "top-center",
          style: {
            background: "#fef2f2",
            border: "1px solid #fca5a5",
            color: "#b91c1c",
            fontWeight: "500",
          },
        });
      }
    };

    const handleDragStart = () => setIsDragging(true);
    const handleDragEnd = () => {
      setIsDragging(false);
      document.body.style.cursor = "default";
    };

    window.addEventListener("dragstart", handleDragStart);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("drop", handleDrop);
    window.addEventListener("dragend", handleDragEnd);

    return () => {
      window.removeEventListener("dragstart", handleDragStart);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("drop", handleDrop);
      window.removeEventListener("dragend", handleDragEnd);
      document.body.style.cursor = "default";
    };
  }, []);

  return (
    <GlobalModal
      isOpen
      onClose={onClose}
      title="Scripts"
      size="lg"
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
        <>
          {/* Área editable con referencia para controlar drops */}
          <div ref={dropAreaRef} className="relative">
            <EditionScripts
              scripts={scripts}
              placeholderValues={placeholderValues}
              onSaveScript={() => handleDataLoaded([], {})}
              onScriptsUpdate={handleScriptsUpdate}
              idProducto={selectedProduct.value}
            />
          </div>
          <DataCharges onDataLoaded={handleDataLoaded} idProducto={selectedProduct.value} />
        </>
      ) : (
        <ModalEmptyState>Seleccione el producto para gestionar scripts.</ModalEmptyState>
      )}
    </GlobalModal>
  );
};

export default Scripts;
