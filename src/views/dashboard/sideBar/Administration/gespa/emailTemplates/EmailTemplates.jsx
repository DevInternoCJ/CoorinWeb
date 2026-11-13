import React, { useState, useEffect, useRef } from "react";
import GlobalModal from "../../../../../../components/Modal/GlobalModal";
import ModalHeader from "../ModalHeader";
import Template from "./Template";
import LoadDates from "./LoadDates";
import { PostLoadData } from "../../../../../../services/mark/Orochi/LokiServices";
import ModalBase from "../../../../board/ModalBase";
import { IconTemplate } from "../IconsTemplates";
import { useWalletProducts } from "../../../../../login/WalletProduct";
import IconCircular from "../../../../../../components/Iconos/IconCircular";
import { IconWarning } from "../../../../board/executives/scripts/IconScripts";

const EmailTemplates = ({ onClose }) => {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [verifyResult, setVerifyResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showDataTables, setShowDataTables] = useState(false); // Estado para controlar la visibilidad de las tablas
  const [plantillas, setPlantillas] = useState([]);
  const modalRef = useRef(null);
  const { bounce } = ModalBase.useModalLogic();
  const [datosDeudor, setDatosDeudor] = useState({}); // Nuevo estado para datosDeudor
  const [datosProductoCompleto, setDatosProductoCompleto] = useState({});
  const { walletProducts } = useWalletProducts();
  const idProducto = walletProducts?.[0]?.idProducto;
  const idCartera = walletProducts?.[0]?.idCartera;

  const actualizarPlantillas = async () => {
    const data = { idCartera, idProducto };
    console.log(
      "Body enviado a PostLoadData:",
      data,
      typeof data,
      Array.isArray(data),
    );

    const response = await PostLoadData(data);
    console.log("requestData", data);
    if (response && response.plantillas) {
      setPlantillas(response.plantillas);
    }
  };

  // Función para actualizar datosDeudor desde LoadDates
  const handleDatosDeudorChange = (nuevosDatosDeudor) => {
    setDatosDeudor(nuevosDatosDeudor);
  };
  //  NUEVA FUNCIÓN: Actualizar datosProductoCompleto desde LoadDates
  const handleDatosProductoCompletoChange = (nuevosDatosProducto) => {
    setDatosProductoCompleto(nuevosDatosProducto);
  };
  // Limpiar estados cuando el modal se cierra
  useEffect(() => {
    return () => {
      setSelectedProduct(null);
      setVerifyResult(null);
      setLoading(false);
      setShowDataTables(false);
      setPlantillas([]);
      setDatosProductoCompleto({});
    };
  }, []);

  return (
    <GlobalModal isOpen onClose={onClose} title="Plantillas de correo" mode="content" showHeader={false} showCloseButton={false}>
      <div
        ref={modalRef}
        className={`${
          bounce ? " animate-bounce-modal" : ""
        } modal-stable-size w-[min(90vw,56rem)] bg-[var(--color-surface-modal)] text-[var(--color-text-primary)] modal-container rounded-xl shadow-2xl max-w-4xl overflow-hidden border border-[var(--color-border)] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={
            <IconCircular size="size-10">
              <IconTemplate className="size-6" />
            </IconCircular>
          }
          title="Plantillas de Correo"
          onClose={onClose}
          selectedProduct={selectedProduct}
          setSelectedProduct={setSelectedProduct}
          verifyResult={verifyResult}
          setVerifyResult={setVerifyResult}
          loading={loading}
          setLoading={setLoading}
          setShowDataTables={setShowDataTables}
        />
        <div className="modal-scroll-body bg-surface-secondary">
          {selectedProduct ? (
            <div className="min-h-full space-y-4 px-3 pb-3 sm:px-6 sm:pb-6">
              <Template
                plantillas={plantillas}
                onActualizarPlantillas={actualizarPlantillas}
                idProducto={selectedProduct.value}
                datosDeudor={datosDeudor}
                datosProductoCompleto={datosProductoCompleto}
              />
              {showDataTables && (
                <div>
                  <LoadDates
                    selectedProduct={selectedProduct}
                    onPlantillasChange={setPlantillas}
                    onDatosDeudorChange={handleDatosDeudorChange}
                    onDatosProductoCompletoChange={
                      handleDatosProductoCompletoChange
                    }
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="flex min-h-full items-center justify-center p-5">
              <div className="flex w-full flex-col items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] py-20 text-center text-[var(--color-text-muted)]">
                <IconWarning className="size-8" />
                <p className="mt-1 text-sm text-muted-foreground">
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

export default EmailTemplates;
