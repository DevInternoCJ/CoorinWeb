import ModalEmptyState from "../../../../../components/Modal/ModalEmptyState";
import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useState, useEffect } from "react";
import { PostDataCharge } from "../../../../../services/mark/orochi/LokiServices";
import { useWalletProducts } from "../../../../login/WalletProduct";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { useProductoActivo } from "../../../../../hooks/useProductoActivo";
import PanelCampos from "../../screenFields/PanelCampos";

const DataCharges = ({ onDataLoaded, idProducto: idProductoElegido }) => {
  // Estados
  const [ejemploCuentas, setEjemploCuentas] = useState(null);
  const [ejemploProducto, setEjemploProducto] = useState(null);
  const [, setScripts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useErrorToast();
  const [lastFetchParams, setLastFetchParams] = useState(null);
  const user = useUserStore((state) => state.user);
  const NombreEjecutivo = user?.nombre;
  const { isLoading: isLoadingStore } = useWalletProducts();
  const { idProducto, idCartera } = useProductoActivo(idProductoElegido);
  // Fetch data cuando tengamos idCartera e idProducto
  useEffect(() => {
    return () => {
      localStorage.removeItem("ejemploCuentas");
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const fetchData = async () => {
      // Verificar si tenemos los datos necesarios y no estamos ya cargando
      if (!idCartera || !idProducto || isLoadingStore) {
        return;
      }
      // Crear un objeto de parámetros para comparar
      const currentParams = JSON.stringify({ idCartera, idProducto });
      // Evitar llamadas duplicadas con los mismos parámetros
      if (lastFetchParams === currentParams) {
        return;
      }
      if (isMounted) {
        setLoading(true);
        setError(null);
        setLastFetchParams(currentParams);
      }
      try {
        const params = {
          idCartera: idCartera,
          idProducto: idProducto,
        };
        const response = await PostDataCharge(params);
        if (response?.exitoso) {
          // Preparar los datos
          if (
            response.ejemploCuentas ||
            response.ejemploProducto ||
            response.scripts
          ) {
            // Preparar los valores de reemplazo
            const allValues = {
              ...response.ejemploCuentas,
              ...(response.ejemploProducto || {}),
              NombreEjecutivo: NombreEjecutivo,
            };
            // Actualizar estados locales
            if (response.ejemploCuentas) {
              setEjemploCuentas(response.ejemploCuentas);
            }
            if (response.ejemploProducto) {
              setEjemploProducto(response.ejemploProducto);
            }
            if (response.scripts) {
              setScripts(response.scripts);
            }
            // Notificar al componente padre con todos los datos
            if (onDataLoaded) {
              onDataLoaded(response.scripts || [], allValues);
            }
          }
        } else {
          setError(
            response?.mensaje || "No se pudieron cargar los datos ",
          );
        }
      } catch (err) {
        console.error(" Error al cargar datos:", err);
        setError("Error al cargar los datos", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    return () => {
      isMounted = false;
    };
  }, [
    idCartera,
    idProducto,
    isLoadingStore,
    onDataLoaded,
    NombreEjecutivo,
    lastFetchParams,
    setError,
  ]);
  // Función para formatear valores
  const formatValue = (value, key) => {
    if (
      value === null ||
      value === undefined ||
      value === "" ||
      value === " "
    ) {
      return "";
    }
    // Formatear saldo como moneda
    if (key === "Saldo" && typeof value === "number") {
      return `$${value.toLocaleString("es-MX", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
    return String(value).trim();
  };

  // Spinner de carga
  if (loading || isLoadingStore) {
    return (
      <div className="min-h-60 flex flex-col bg-[var(--color-surface-modal)] border border-border shadow-2xs rounded-xl">
        <div className="flex flex-auto flex-col justify-center items-center p-4 md:p-5">
          <div className="flex justify-center">
            <div
              className="animate-spin inline-block size-6 border-[3px] border-current border-t-transparent text-jerarquia2 rounded-full"
              role="status"
              aria-label="loading"
            >
              <span className="sr-only">Cargando...</span>
            </div>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Cargando datos del producto...
          </p>
        </div>
      </div>
    );
  }
  if (error) return <ModalEmptyState>No se pudo cargar la información. Intenta de nuevo.</ModalEmptyState>;

  const grupos = [
    {
      titulo: "Cuenta",
      datos: ejemploCuentas && {
        NombreEjecutivo,
        NombreDeudor: ejemploCuentas.NombreDeudor,
        idCuenta: ejemploCuentas.idCuenta,
        RFC: ejemploCuentas.RFC,
        NúmeroCliente: ejemploCuentas.NúmeroCliente,
        Saldo: ejemploCuentas.Saldo,
      },
    },
    { titulo: "Producto", datos: ejemploProducto },
  ].map(({ titulo, datos }) => ({
    titulo,
    campos: Object.entries(datos || {}).map(([nombre, valor]) => [nombre, formatValue(valor, nombre)]),
  }));

  return <PanelCampos grupos={grupos} destino="el texto" />;
};

export default DataCharges;
