import React, { useState } from "react";
import ModalCampanasCampanias from "./ModalCampanasCampanias";
import ModalCampanasEjecutivos from "./ModalCampanasEjecutivos";
import ModalHeader from "../gespa/ModalHeader";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import { IconCampaign } from "./IconCampaign";

const ModalCampanas = ({ onClose }) => {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedCartera, setSelectedCartera] = useState(null); //  Nuevo estado
  const [verifyResult, setVerifyResult] = useState(null);
  const [loading, setLoading] = useState(false);
  
  const [campañaSeleccionada, setCampañaSeleccionada] = useState({
    id: null,
    nombre: "",
  });

  const handleProductChange = (product) => {
    setSelectedProduct(product);
  };

  const handleCarteraChange = (cartera) => { //  Nueva función
    setSelectedCartera(cartera);
  };

  const handleSeleccionCampaña = (idCampaña, nombreCampaña) => {
    setCampañaSeleccionada({ id: idCampaña, nombre: nombreCampaña || "" });
  };

  return (
    <GlobalModal
      isOpen
      onClose={onClose}
      title="Campañas"
      size="xl"
      closeOnBackdropClick={false}
      enableShakeOnBackdropClick
      headerComponent={ModalHeader}
      customHeaderHasCloseButton
      headerProps={{
        title: "Campañas",
        icon: IconCampaign,
        selectedProduct,
        setSelectedProduct: handleProductChange,
        selectedCartera,
        setSelectedCartera: handleCarteraChange,
        verifyResult,
        setVerifyResult,
        loading,
        setLoading,
      }}
    >
      <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col">
          <ModalCampanasCampanias
            onSeleccionCampaña={handleSeleccionCampaña}
            selectedCartera={selectedCartera}
            selectedProduct={selectedProduct}
          />
        </div>
        <div className="flex min-w-0 flex-col">
          <ModalCampanasEjecutivos
            idCampaña={campañaSeleccionada.id}
            nombreCampaña={campañaSeleccionada.nombre}
          />
        </div>
      </div>
    </GlobalModal>
  );
};

export default ModalCampanas;
