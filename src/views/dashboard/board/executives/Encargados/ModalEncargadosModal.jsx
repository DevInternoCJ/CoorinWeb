import React, { useEffect, useState, useCallback, useRef } from "react";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import ModalEncargadosContent from "../Encargados/ModalEncargadosContent";
import { IconEncargados } from "../IconesEjecutives";
import { obetenerDropdownsEncargados } from "../../../../../services/mark/orochi/LokiServices";
import CatalogService from "../../../../../services/catalogs/CatalogService";
import { toast } from "sonner";

const EncargadosModal = ({
  isOpen,
  onClose,
  enableBounce = false,
  enableShakeOnBackdropClick = true,
  enableBounceOnBackdropOrEscape = true,
  closeOnBackdropClick = false,
  ...props
}) => {
  // Estados para los dropdowns y botón
  const [cartera, setCartera] = useState("");
  const [producto, setProducto] = useState("");
  const [carteras, setCarteras] = useState([]);
  const [productos, setProductos] = useState([]);
  const [carterasProductosData, setCarterasProductosData] = useState([]);
  const [encargadosFiltrados, setEncargadosFiltrados] = useState([]);
  const [selectedEncargado, setSelectedEncargado] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isChangingAssignment] = useState(false);

  // Ref para controlar si ya se mostró el toast
  const toastShownRef = useRef(false);

  // Carga real de datos desde servicios
  useEffect(() => {
    if (!isOpen) return; // Solo cargar cuando el modal esté abierto

    setLoading(true);
    Promise.all([
      CatalogService.getCarteras(),
      CatalogService.getCarterasProductos(),
      obetenerDropdownsEncargados(),
    ])
      .then(([carterasData, carterasProductosData, encargadosData]) => {
        setCarteras(
          carterasData
            .map((item) => item.cartera)
            .sort((a, b) => a.localeCompare(b)),
        );
        setCartera(carterasData[0]?.cartera || "");
        setCarterasProductosData(carterasProductosData);
        const productosDelEndpoint = carterasProductosData
          .filter((item) => item.cartera === (carterasData[0]?.cartera || ""))
          .map((item) => item.producto);
        setProductos(["-Sin Producto-", ...productosDelEndpoint]);
        setProducto("-Sin Producto-");
        setEncargadosFiltrados(encargadosData);
        setSelectedEncargado(encargadosData[0]?.idEjecutivo || "VACIO");
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error al cargar datos:", err);
        toast.error("Error al cargar los datos. Inténtalo de nuevo.");
        setLoading(false);
      });
  }, [isOpen]); // Solo ejecutar cuando cambia isOpen

  // Filtrar encargados según cartera y producto, usando los datos originales
  const filtrarEncargados = useCallback(
    (carteraSeleccionada, productoSeleccionado, encargadosOriginales) => {
      if (!carterasProductosData.length || !encargadosOriginales.length)
        return [];
      let filtrados = [];
      if (carteraSeleccionada && productoSeleccionado === "-Sin Producto-") {
        const idsCarteraRelacionados = carterasProductosData
          .filter((item) => item.cartera === carteraSeleccionada)
          .map((item) => item.idCartera)
          .filter((id, index, self) => self.indexOf(id) === index);
        filtrados = encargadosOriginales.filter((item) => {
          const matchCartera = idsCarteraRelacionados.includes(item.idCartera);
          const sinProducto = item.idProducto === null || item.idProducto === 0;
          return matchCartera && sinProducto;
        });
      } else if (
        productoSeleccionado &&
        productoSeleccionado !== "-Sin Producto-"
      ) {
        const idsProductoRelacionados = carterasProductosData
          .filter((item) => item.producto === productoSeleccionado)
          .map((item) => item.idProducto)
          .filter((id, index, self) => self.indexOf(id) === index);
        filtrados = encargadosOriginales.filter((item) => {
          const matchProducto = idsProductoRelacionados.includes(
            item.idProducto,
          );
          return matchProducto;
        });
      } else {
        filtrados = encargadosOriginales;
      }
      return filtrados;
    },
    [carterasProductosData],
  );

  // Actualizar productos al cambiar cartera
  useEffect(() => {
    if (cartera && carterasProductosData.length > 0) {
      const productosFiltrados = carterasProductosData
        .filter((item) => item.cartera === cartera)
        .map((item) => item.producto);
      const productosConDefault = ["-Sin Producto-", ...productosFiltrados];
      setProductos(productosConDefault);
      setProducto("-Sin Producto-");
    }
  }, [cartera, carterasProductosData]);

  // Guardar los encargados originales para filtrado
  const [encargadosOriginales, setEncargadosOriginales] = useState([]);

  // Cuando se cargan los datos, guardar los encargados originales
  useEffect(() => {
    if (encargadosFiltrados.length > 0 && encargadosOriginales.length === 0) {
      setEncargadosOriginales(encargadosFiltrados);
    }
  }, [encargadosFiltrados, encargadosOriginales]);

  // Filtrar encargados al cambiar cartera o producto
  useEffect(() => {
    if (!encargadosOriginales.length) return;
    const filtrados = filtrarEncargados(
      cartera,
      producto,
      encargadosOriginales,
    );
    setEncargadosFiltrados(filtrados);
    if (filtrados.length > 0) {
      setSelectedEncargado(filtrados[0].idEjecutivo);
    } else {
      setSelectedEncargado("VACIO");
    }
  }, [cartera, producto, filtrarEncargados, encargadosOriginales]);


  // Dropdowns como componentes JSX
  const carteraSelector = (
    <FloatingSelect
      id="cartera-select-header"
      label="Cartera"
      value={cartera}
      onChange={(e) => setCartera(e.target.value)}
      options={carteras}
    />
  );

  const productoSelector = (
    <FloatingSelect
      id="producto-select-header"
      label="Producto"
      value={producto}
      onChange={(e) => setProducto(e.target.value)}
      options={productos}
    />
  );

  const encargadoOptions = (encargadosFiltrados ?? [])
    .slice()
    .sort((a, b) => (a.nombreEjecutivo || "").localeCompare(b.nombreEjecutivo || ""))
    .map((item) => ({ value: item.idEjecutivo, label: item.nombreEjecutivo }));

  const encargadoSelector = (
    <>
      <FloatingSelect
        id="encargado-select-header"
        label="Encargado"
        value={selectedEncargado || ""}
        onChange={(e) => setSelectedEncargado(e.target.value)}
        options={encargadoOptions}
        disabled={loading}
        placeholder={loading ? "Cargando encargados…" : encargadoOptions.length ? "Seleccionar…" : "Sin encargados"}
      />
    </>
  );

  // Estado para el contador filtrado y el nodo raíz desde el content
  const [contadorEncargados, setContadorEncargados] = useState({
    asignados: 0,
    total: 0,
  });
  const [nodoEjecutivoHeader, setNodoEjecutivoHeader] = useState("");
  const [handleCambiarAsignacionContent, setHandleCambiarAsignacionContent] =
    useState(null);

  // Callback para recibir el contador filtrado desde el content
  const handleContadorChange = useCallback((contador) => {
    setContadorEncargados(contador);
  }, []);

  // Callback para recibir el nombre del nodo raíz desde el content
  const handleNodoEjecutivoHeaderChange = useCallback((nombre) => {
    setNodoEjecutivoHeader(nombre);
  }, []);

  // Callback para recibir la función de cambiar asignación desde el content
  const handleCambiarAsignacionCallback = useCallback((callback) => {
    setHandleCambiarAsignacionContent(() => callback);
  }, []);

  const cambiarButton = (
    <button
      type="button"
      className={`btn-success w-full sm:w-auto sm:min-w-[120px] px-4 py-2 text-base font-medium rounded-lg shadow-sm flex justify-center${
        isChangingAssignment || loading ? " opacity-70 cursor-not-allowed" : ""
      }`}
      onClick={() => handleCambiarAsignacionContent?.()}
      disabled={isChangingAssignment || loading || !handleCambiarAsignacionContent}
    >
      {isChangingAssignment ? "Procesando..." : "Cambiar"}
    </button>
  );

  // Mostrar toast informativo SOLO una vez cuando el modal se abre
  useEffect(() => {
    if (isOpen && !toastShownRef.current) {
      toast.info(
        "Palomee los Ejecutivos que desee pasar a otro encargado y presione Cambiar.",
      );
      toastShownRef.current = true;
    }

    // Resetear el ref cuando el modal se cierra
    if (!isOpen) {
      toastShownRef.current = false;
    }
  }, [isOpen]);

  return (
    <ReusableModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      bodyLayout="fill"
      title="Encargado"
      icon={IconEncargados}
      headerProps={{
        carteraSelector,
        productoSelector,
        encargadoSelector,
        contadorEncargados,
        nodoEjecutivoHeader,
        cambiarButton,
      }}
      enableBounce={enableBounce}
      enableShakeOnBackdropClick={enableShakeOnBackdropClick}
      enableBounceOnBackdropOrEscape={enableBounceOnBackdropOrEscape}
      closeOnBackdropClick={closeOnBackdropClick}
      {...props}
    >
      <ModalEncargadosContent
        onContadorChange={handleContadorChange}
        onNodoEjecutivoHeaderChange={handleNodoEjecutivoHeaderChange}
        onCambiarAsignacionCallback={handleCambiarAsignacionCallback}
        cartera={cartera}
        producto={producto}
        selectedEncargado={selectedEncargado}
        encargados={encargadosFiltrados}
      />
    </ReusableModal>
  );
};

export default EncargadosModal;
