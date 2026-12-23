import { obtenerMensajeError } from "../../../../../utils/mensajeError";
import React, { useEffect, useState } from "react";
import DefaultModalHeader from "../../../../../components/Modal/DefaultModalHeader";
import CustomSelect from "../../../board/screenFields/SelectWallet";
import { GetVerifyProduct } from "../../../../../services/mark/orochi/LokiServices";
import useCatalogOptions from "../../../../../hooks/useCatalogOptions";
import { ACTIVE_SERVER } from "../../../../../config/backend";
import { toast } from "sonner";

const ModalHeader = ({
  onClose,
  onAyuda,
  ayudaRef,
  title,
  icon,
  selectedProduct,
  setSelectedProduct,
  setSelectedCartera, // ⭐ Nueva prop del padre
  setVerifyResult,
  setLoading,
  setShowDataTables, // opcional: notificar al padre para mostrar LoadDates
}) => {
  const servidor = ACTIVE_SERVER;
  // Estado interno para manejar la cartera localmente
  const [internalSelectedCartera, setInternalSelectedCartera] = useState("");
  const { carteraOptions: storedCarteraOptions, productoOptions: storedProductOptions } = useCatalogOptions({
    idCartera: internalSelectedCartera,
  });
  const carteraOptions = [{ label: "Seleccione una cartera", value: "" }, ...storedCarteraOptions];
  const productOptions = internalSelectedCartera
    ? [{ label: "Seleccione un producto", value: "" }, ...storedProductOptions]
    : [{ label: "Selecciona una cartera primero", value: "" }];

  // Efecto para la verificación del producto
  useEffect(() => {
    if (
      !selectedProduct ||
      !selectedProduct.value ||
      selectedProduct.value === "" ||
      selectedProduct.value === 0
    ) {
      setVerifyResult(null);
      toast.dismiss("product-verify");
      return;
    }

    const toastId = "product-verify";
    const fetchVerifyProduct = async () => {
      setLoading(true);
      toast.loading("Verificando producto, por favor espera...", {
        id: toastId,
      });
      try {
        const result = await GetVerifyProduct(selectedProduct.value);
        toast.success("Producto verificado correctamente.", {
          id: toastId,
          duration: 3000,
        });
        setVerifyResult(result);
      } catch (error) {
        const errorMessage = obtenerMensajeError(error, "No se pudo verificar el producto.");
        toast.error(`${errorMessage}`, {
          id: toastId,
          duration: 5000,
        });
        setVerifyResult(null);
      } finally {
        setLoading(false);
      }
    };

    fetchVerifyProduct();
  }, [selectedProduct, servidor, setLoading, setVerifyResult]);

  // ⭐ Handler actualizado para notificar al componente padre
  const handleCarteraChange = (value) => {
    setInternalSelectedCartera(value);

    // ⭐ Notificar al componente padre (ModalCampanas)
    if (setSelectedCartera) {
      setSelectedCartera(value ? Number(value) : null);
    }

    // Resetear el producto seleccionado cuando cambia la cartera
    if (setSelectedProduct) {
      setSelectedProduct(null);
    }
  };

  const handleProductChange = (value) => {
    console.log("Producto seleccionado:", value);
    // Solo actualizar si se seleccionó un producto válido
    if (value && value !== "" && setSelectedProduct) {
      setSelectedProduct({ value: Number(value) });
      if (typeof setShowDataTables === "function") setShowDataTables(true);
    } else if (setSelectedProduct) {
      setSelectedProduct(null);
      if (typeof setShowDataTables === "function") setShowDataTables(false);
    }
  };

  return (
    <DefaultModalHeader title={title} icon={icon} onClose={onClose} onAyuda={onAyuda} ayudaRef={ayudaRef}>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:ml-auto lg:max-w-xl lg:gap-3">
        <CustomSelect
          id="modal-header-cartera"
          options={carteraOptions}
          value={String(internalSelectedCartera)}
          label="Cartera"
          onChange={handleCarteraChange}
        />
        <CustomSelect
          id="modal-header-producto"
          options={productOptions}
          value={String(selectedProduct?.value ?? "")}
          label="Producto"
          onChange={handleProductChange}
        />
      </div>
    </DefaultModalHeader>
  );
};

export default ModalHeader;
