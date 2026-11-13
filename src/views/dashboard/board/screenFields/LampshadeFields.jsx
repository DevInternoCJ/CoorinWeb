import React, { useState, useCallback, useMemo } from "react";
import GlobalModal from "../../../../components/Modal/GlobalModal";
import ModalHeader from "../../sideBar/Administration/gespa/ModalHeader";
import InfoSection from "./InfoSection";
import TableEditFields from "./TableEditFields";
import GridLampsFields from "./GridLampsFields";
import IconCircular from "../../../../components/Iconos/IconCircular";
import { IconPantalla } from "../../board/executives/IconesEjecutives";
import { IconWarning } from "../../board/executives/scripts/IconScripts";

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
    <GlobalModal isOpen={isOpen} onClose={onClose} title="Campos Pantalla" mode="content" showHeader={false} showCloseButton={false}>
      <div className="modal-stable-size w-[min(92vw,72rem)] bg-[var(--color-surface-modal)] text-[var(--color-text-primary)] modal-container rounded-xl shadow-2xl max-w-6xl overflow-hidden border border-[var(--color-border)] flex flex-col">
        <ModalHeader
          icon={
            <IconCircular size="size-10">
              <IconPantalla className="size-5" />
            </IconCircular>
          }
          title="Campos Pantalla"
          onClose={onClose}
          selectedProduct={selectedProduct}
          setSelectedProduct={setSelectedProduct} // <-- ¡Verifica que esta línea sea idéntica!
          verifyResult={verifyResult}
          setVerifyResult={setVerifyResult}
          loading={loading}
          setLoading={setLoading}
        />
        <div className="modal-scroll-body scrollbar-gray bg-surface-modal">
          {selectedProduct ? (
            <div className="min-h-full space-y-4 p-3 sm:p-4">
              {memoizedInfoSection}
              {selectedProduct.value !== 0 && (
                <>
                  {memoizedTableEditFields}
                  {memoizedGridLampsFields}
                </>
              )}
            </div>
          ) : (
            <div className="flex min-h-full items-center justify-center p-5">
              <div className="flex w-full flex-col items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] py-20 text-center text-[var(--color-text-muted)]">
                <IconWarning className="size-8" />
                <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                  Seleccione el producto para gestionar scripts.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </GlobalModal>
  );
};

export default LampshadeFields;
