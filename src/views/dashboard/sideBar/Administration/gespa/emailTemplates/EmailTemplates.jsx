import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GlobalModal from "../../../../../../components/Modal/GlobalModal";
import ModalEmptyState from "../../../../../../components/Modal/ModalEmptyState";
import { useProductoActivo } from "../../../../../../hooks/useProductoActivo";
import { PostLoadData } from "../../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../../utils/avisarError";
import PanelCampos from "../../../../board/screenFields/PanelCampos";
import { IconTemplate } from "../IconsTemplates";
import ModalHeader from "../ModalHeader";
import Template from "./Template";
import { valorCampo } from "./camposPlantilla";

const EmailTemplates = ({ onClose }) => {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [verifyResult, setVerifyResult] = useState(null);
  const [verificando, setVerificando] = useState(false);
  const [datos, setDatos] = useState(null);
  const [fallo, setFallo] = useState(false);
  const { idProducto, idCartera } = useProductoActivo(selectedProduct?.value);
  // Ignora la respuesta de un producto que ya no está elegido.
  const turno = useRef(0);

  const cargar = useCallback(async () => {
    const actual = ++turno.current;
    setFallo(false);
    try {
      const respuesta = await PostLoadData({ idCartera, idProducto });
      if (actual !== turno.current) return;
      if (!respuesta?.exito) throw new Error(respuesta?.mensajeError || "No se pudieron cargar los datos.");
      setDatos({
        // NORI agrega " -- Nuevo -- " con id 0; esa opción ya está en la lista.
        plantillas: (respuesta.plantillas ?? []).filter(({ idCorreoScript }) => idCorreoScript > 0),
        cuenta: respuesta.cuenta ?? {},
        producto: respuesta.producto ?? {},
        ocultas: (respuesta.columnasOcultas ?? []).map((columna) => columna.toLowerCase()),
      });
    } catch (error) {
      if (actual !== turno.current) return;
      setFallo(true);
      notificarError("Error al cargar los datos.", error);
    }
  }, [idCartera, idProducto]);

  useEffect(() => {
    setDatos(null);
    if (selectedProduct && idCartera && idProducto) cargar();
    return () => { turno.current += 1; };
  }, [selectedProduct, idCartera, idProducto, cargar]);

  // Como en el legacy, si el campo existe en ambos gana el del producto.
  const valores = useMemo(() => ({ ...datos?.cuenta, ...datos?.producto }), [datos]);
  const grupos = useMemo(() => {
    const conEjemplo = (origen) => Object.entries(origen).map(([nombre, valor]) => [nombre, valorCampo(valor, nombre)]);
    if (!datos) return [];
    return [
      { titulo: "Cuenta", campos: conEjemplo(datos.cuenta) },
      // Las plantillas que ya usan un campo oculto siguen mostrando su valor.
      { titulo: "Producto", campos: conEjemplo(datos.producto).filter(([nombre]) => !datos.ocultas.includes(nombre.toLowerCase())) },
    ];
  }, [datos]);

  let contenido;
  if (!selectedProduct) {
    contenido = <ModalEmptyState>Seleccione el producto para gestionar las plantillas de correo.</ModalEmptyState>;
  } else if (datos) {
    contenido = (
      <div className="flex flex-col gap-2 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-rows-[minmax(0,1fr)]">
        <Template
          key={idProducto}
          plantillas={datos.plantillas}
          valores={valores}
          idProducto={idProducto}
          onActualizarPlantillas={cargar}
        />
        <PanelCampos grupos={grupos} destino="el mensaje" />
      </div>
    );
  } else if (fallo) {
    contenido = <ModalEmptyState>No se pudo cargar la información. Intenta de nuevo.</ModalEmptyState>;
  } else {
    contenido = (
      <div role="status" className="flex items-center justify-center gap-3 rounded-lg border border-border bg-surface p-6 text-sm text-muted-foreground">
        <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-jerarquia2 border-t-transparent motion-reduce:animate-none" />
        Cargando datos del producto…
      </div>
    );
  }

  return (
    <GlobalModal
      isOpen
      onClose={onClose}
      title="Plantillas de Correo"
      size="xl"
      height="tall"
      bodyLayout="fill"
      headerComponent={ModalHeader}
      customHeaderHasCloseButton
      headerProps={{
        title: "Plantillas de Correo",
        icon: IconTemplate,
        selectedProduct,
        setSelectedProduct,
        verifyResult,
        setVerifyResult,
        loading: verificando,
        setLoading: setVerificando,
      }}
    >
      {contenido}
    </GlobalModal>
  );
};

export default EmailTemplates;
