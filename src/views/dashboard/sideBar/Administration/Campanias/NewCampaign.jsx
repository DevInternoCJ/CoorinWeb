import React, { useState } from "react";
import { newCampaign } from "../../../../../services/mark/Orochi/LokiServices";
import { toast } from "sonner";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import FloatingInput from "../../../../../components/Select/FloatingInput";

const NewCampaign = ({ onCreated, buttonClassName, selectedProduct }) => {
  const [nuevaCampania, setNuevaCampania] = useState("");
  const [loadingNueva, setLoadingNueva] = useState(false);
  const [errorNueva, setErrorNueva] = useState("");

  // El store usa la clave `user` (no `userData`). Obtener user y usar fallbacks.
  const user = useUserStore((state) => state.user);
  const idEjecutivo =
    user?.idEjecutivo ?? user?.id ?? user?.IdEjecutivo ?? null;

  const handleNuevaCampania = async () => {
    setErrorNueva("");
    const nombre = nuevaCampania.trim();
    if (!nombre) {
      toast.warning("Ingresa el nombre de la campaña");
      return;
    }
    if (nombre.length < 6) {
      toast.warning("El nombre debe tener al menos 6 caracteres");
      return;
    }
    if (nombre.length > 40) {
      toast.warning("El nombre no puede exceder 40 caracteres");
      return;
    }
    setLoadingNueva(true);
    try {
      const idEjecutivoInsert = idEjecutivo;
      // Aceptar varios shapes para selectedProduct (value, id, IdProducto, idProducto)
      const idProducto =
        selectedProduct?.value ??
        selectedProduct?.id ??
        selectedProduct?.IdProducto ??
        selectedProduct?.idProducto ??
        null;

      // Validaciones preventivas para evitar enviar `undefined`
      if (!idEjecutivoInsert) {
        toast.error("No se encontró idEjecutivo. Vuelve a iniciar sesión.");
        setLoadingNueva(false);
        return;
      }
      if (!idProducto) {
        toast.error("Selecciona un producto antes de crear la campaña.");
        setLoadingNueva(false);
        return;
      }
      const body = {
        campania: nombre,
        idEjecutivoInsert,
        idProducto,
      };
      await newCampaign(body);
      toast.success("¡Campaña creada exitosamente!");
      setNuevaCampania("");
      if (onCreated) onCreated();
    } catch (err) {
      // Validación de error por campaña duplicada
      const errorMsg = err?.response?.data?.error || "";
      if (
        err?.response?.status === 500 &&
        errorMsg.includes("Violation of UNIQUE KEY constraint") &&
        errorMsg.includes("AK_Nombre")
      ) {
        toast.error("Ya existe una campaña con el mismo nombre creada por ti");
        setErrorNueva("");
      } else {
        toast.error("Error al crear campaña", err);
        setErrorNueva("Error al crear campaña");
      }
    } finally {
      setLoadingNueva(false);
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <div className="flex w-full min-w-0 flex-col items-stretch justify-center gap-2 sm:flex-row sm:items-end">
        <FloatingInput
          id="nueva-campania-input"
          label="Ingresa Nueva Campaña"
          value={nuevaCampania}
          onChange={(e) => setNuevaCampania(e.target.value)}
          disabled={loadingNueva}
          maxLength={40}
          size="sm"
          className="w-full min-w-0 flex-1"
        />
        <button
          type="button"
          className={buttonClassName || "inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50"}
          onClick={handleNuevaCampania}
          disabled={loadingNueva}
        >
          {loadingNueva ? "Creando..." : "Nueva"}
        </button>
      </div>
      {errorNueva && (
        <div
          style={{
            color: "red",
            textAlign: "center",
            marginTop: 4,
            fontSize: 13,
          }}
        >
          {errorNueva}
        </div>
      )}
    </div>
  );
};

export default NewCampaign;
