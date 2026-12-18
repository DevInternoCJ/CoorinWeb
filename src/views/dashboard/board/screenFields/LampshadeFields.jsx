import React, { useState, useCallback, useMemo } from "react";
import GlobalModal from "../../../../components/Modal/GlobalModal";
import ModalEmptyState from "../../../../components/Modal/ModalEmptyState";
import ModalHeader from "../../sideBar/Administration/gespa/ModalHeader";
import InfoSection from "./InfoSection";
import TableEditFields from "./TableEditFields";
import GridLampsFields from "./GridLampsFields";
import { IconPantalla } from "../../board/executives/IconesEjecutives";

const LampshadeFields = ({ isOpen, onClose }) => {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedRowData, setSelectedRowData] = useState(null);
  const [fieldNames, setFieldNames] = useState([]);
  const [verifyResult, setVerifyResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleRowSelect = useCallback((rowData) => {
    console.log("LampshadeFields - Fila seleccionada:", rowData);
    setSelectedRowData(rowData);
  }, []);

  const handleFieldNamesChange = useCallback((names) => {
    console.log("LampshadeFields - FieldNames recibidos:", names.length);
    setFieldNames(names);
  }, []);

  // USAR useMemo para memoizar componentes y evitar re-montaje
  const memoizedTableEditFields = useMemo(() => {
    if (!selectedProduct || selectedProduct.value === 0) return null;

    return (
      <TableEditFields
        key={`table-${selectedProduct.value}`} // Key única por producto
        idProducto={selectedProduct.value}
        selectedRowData={selectedRowData}
        onFieldNamesChange={handleFieldNamesChange}
      />
    );
  }, [selectedProduct, selectedRowData, handleFieldNamesChange]);

  const memoizedGridLampsFields = useMemo(() => {
    if (!selectedProduct || selectedProduct.value === 0) return null;

    return (
      <GridLampsFields
        key={`grid-${selectedProduct.value}`} // Key única por producto
        idProducto={selectedProduct.value}
        onRowClick={handleRowSelect}
      />
    );
  }, [selectedProduct, handleRowSelect]);

  const memoizedInfoSection = useMemo(() => {
    if (!selectedProduct) return null;

    return (
      <InfoSection
        key={`info-${selectedProduct.value}`} // Key única por producto
        idProducto={selectedProduct.value}
        fieldNames={fieldNames}
      />
    );
  }, [selectedProduct, fieldNames]);

  if (!isOpen) return null;

  return (
    <GlobalModal
      isOpen={isOpen}
      onClose={onClose}
      title="Campos Pantalla"
      size="xl"
      headerComponent={ModalHeader}
      customHeaderHasCloseButton
      headerProps={{
        title: "Campos Pantalla",
        icon: IconPantalla,
        selectedProduct,
        setSelectedProduct,
        verifyResult,
        setVerifyResult,
        loading,
        setLoading,
      }}
    >
      {selectedProduct ? (
        <div className="space-y-4">
          {memoizedInfoSection}
          {selectedProduct.value !== 0 && (
            <>
              {memoizedTableEditFields}
              {memoizedGridLampsFields}
            </>
          )}
        </div>
      ) : (
        <ModalEmptyState>Seleccione el producto para gestionar los campos de pantalla.</ModalEmptyState>
      )}
    </GlobalModal>
  );
};

export default LampshadeFields;
