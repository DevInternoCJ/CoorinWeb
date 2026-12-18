import React, { useState, useEffect } from "react";
import GlobalModal from "../../../../../../components/Modal/GlobalModal";
import ModalEmptyState from "../../../../../../components/Modal/ModalEmptyState";
import ModalHeader from "../ModalHeader";
import Template from "./Template";
import LoadDates from "./LoadDates";
import { PostLoadData } from "../../../../../../services/mark/orochi/LokiServices";
import { IconTemplate } from "../IconsTemplates";
import { useProductoActivo } from "../../../../../../hooks/useProductoActivo";

const EmailTemplates = ({ onClose }) => {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [verifyResult, setVerifyResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showDataTables, setShowDataTables] = useState(false); // Estado para controlar la visibilidad de las tablas
  const [plantillas, setPlantillas] = useState([]);
  const [datosDeudor, setDatosDeudor] = useState({}); // Nuevo estado para datosDeudor
  const [datosProductoCompleto, setDatosProductoCompleto] = useState({});
  const { idProducto, idCartera } = useProductoActivo(selectedProduct?.value);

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
    <GlobalModal
      isOpen
      onClose={onClose}
      title="Plantillas de Correo"
      size="lg"
      headerComponent={ModalHeader}
      customHeaderHasCloseButton
      headerProps={{
        title: "Plantillas de Correo",
        icon: IconTemplate,
        selectedProduct,
        setSelectedProduct,
        verifyResult,
        setVerifyResult,
        loading,
        setLoading,
        setShowDataTables,
      }}
    >
      {selectedProduct ? (
        <div className="space-y-4">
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
        <ModalEmptyState>Seleccione el producto para gestionar las plantillas de correo.</ModalEmptyState>
      )}
    </GlobalModal>
  );
};

export default EmailTemplates;
