import { notificarError } from "../../../../../utils/avisarError";
import React, { useState, useEffect } from "react";
import { QueueListIcon } from "@heroicons/react/24/outline";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import ModoCaptura from "../../../../../components/CargaArchivo/ModoCaptura";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { toast } from "sonner";
import {
  infoEjecutivo,
  CargarFilasConsulta,
} from "../../../../../services/mark/orochi/LokiServices";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { SeccionInformacion } from "../../consultations/information/FormularioInformacion";
import FilasPorArchivo from "./FilasPorArchivo";
import { useConsultationStore } from "../../../../../contextGlobal/consultationStore";

const ORIGENES = [
  { value: "archivo", label: "Archivo" },
  { value: "consulta", label: "Consulta" },
];

const ModalFilasCampañas = ({
  open,
  onClose,
  idCartera: campaignWallet,
  idProducto: campaignProduct,
  idCampaña,
  nombreCampaña,
  onSuccess, // Callback para ejecutar después del éxito
}) => {
  // Estado para loading del botón cargar
  const [loading, setLoading] = useState(false);
  const [tipoFilas, setTipoFilas] = useState("archivo");
  // Estados para las consultas
  const [consultas, setConsultas] = useState([]);
  const [loadingConsultas, setLoadingConsultas] = useState(false);
  const [selectedConsulta, setSelectedConsulta] = useState("");
  const user = useUserStore((state) => state.user);
  const cacheConsultasCampania = useConsultationStore((state) => state.cacheConsultasCampania);

  // Estados para el resultado de carga de consulta
  const [consultaCargada, setConsultaCargada] = useState(false);
  const [mensajeCarga, setMensajeCarga] = useState("");

  const safeToString = (value) => {
    if (value === undefined || value === null) {
      return "";
    }
    return value.toString();
  };

  // Limpiar estados al cerrar el modal
  React.useEffect(() => {
    if (!open) {
      setTipoFilas("archivo");
      setConsultas([]);
      setSelectedConsulta("");
      setConsultaCargada(false);
      setMensajeCarga("");
    }
  }, [open]);

  // Cargar consultas cuando se abre el modal
  useEffect(() => {
    let cancelled = false;
    const cargarConsultas = async () => {
      if (!open) return;

      const idEjecutivo = user?.idEjecutivo ?? user?.IdEjecutivo ?? user?.id;
      const walletId = Number(campaignWallet);
      const productId = Number(campaignProduct);
      if (!idEjecutivo || !Number.isFinite(walletId) || !walletId || !Number.isFinite(productId) || !productId) {
        setConsultas([]);
        setSelectedConsulta("");
        setLoadingConsultas(false);
        return;
      }

      try {
        setLoadingConsultas(true);
        const cacheKey = `${idEjecutivo}:${walletId}:${productId}`;
        const cachedConsultas = useConsultationStore.getState().consultasCampania?.[cacheKey];
        if (Array.isArray(cachedConsultas)) {
          if (!cancelled) {
            setConsultas(cachedConsultas);
            setSelectedConsulta(safeToString(cachedConsultas[0]?.idConsulta ?? cachedConsultas[0]?.IdConsulta));
          }
          return;
        }

        const response = await infoEjecutivo(idEjecutivo);
        const consultasArray = Array.isArray(response)
          ? response
          : response?.consultas ?? response?.Consultas ?? [];
        const filteredConsultas = consultasArray.filter((consulta) =>
          Number(consulta.idCartera ?? consulta.IdCartera) === walletId &&
          Number(consulta.idProducto ?? consulta.IdProducto) === productId,
        );

        cacheConsultasCampania(cacheKey, filteredConsultas);
        if (!cancelled) {
          setConsultas(filteredConsultas);
          setSelectedConsulta(safeToString(filteredConsultas[0]?.idConsulta ?? filteredConsultas[0]?.IdConsulta));
        }
      } catch (error) {
        console.error("Error al cargar consultas:", error);
        if (!cancelled) toast.error("Error al cargar las consultas disponibles");
      } finally {
        if (!cancelled) setLoadingConsultas(false);
      }
    };

    cargarConsultas();
    return () => { cancelled = true; };
  }, [open, campaignWallet, campaignProduct, user, cacheConsultasCampania]);

  // Función para obtener idCartera desde localStorage
  const getIdCartera = () => {
    if (campaignWallet) return Number(campaignWallet);
    return user?.idCartera ?? user?.IdCartera ?? user?.idcartera ?? null;
  };

  // Acción al presionar Cargar (modo consulta)
  const handleCargarConsulta = async () => {
    if (!selectedConsulta) {
      toast.error("Por favor selecciona una consulta.");
      return;
    }

    if (!idCampaña) {
      toast.error("No se encontró el id de la campaña.");
      return;
    }

    setLoading(true);
    try {
      const idCartera = getIdCartera();
      if (!idCartera) {
        toast.error("Selecciona una cartera para cargar la consulta.");
        return;
      }

      // Preparar el payload para el endpoint
      const payload = {
        idCampania: idCampaña,
        idConsulta: parseInt(selectedConsulta),
        idCartera: idCartera,
      };

      // Llamar al endpoint
      const response = await CargarFilasConsulta(payload);

      // Validar que la respuesta tenga la estructura esperada
      if (!response) {
        throw new Error("No se recibió respuesta del servidor");
      }
      // Manejar la respuesta exitosa
      const { mensaje } = response;
      const totalFilas = response.totalRegistros ?? response.TotalRegistros ?? null;
      const mensajeResultado = totalFilas == null
        ? (mensaje || "Consulta procesada correctamente.")
        : `${mensaje || "Consulta procesada correctamente."} · ${totalFilas} filas`;
      toast.success(mensajeResultado);

      // Actualizar los estados para mostrar en el footer
      setConsultaCargada(true);
      setMensajeCarga(mensajeResultado);

      if (typeof onSuccess === "function") {
        Promise.resolve().then(onSuccess).catch((refreshError) =>
          console.error("No se pudo actualizar la lista de campañas:", refreshError),
        );
      }
    } catch (err) {
      console.error("  Error al cargar la consulta:", err);

      notificarError("No se pudo realizar la carga de filas.", err);
    } finally {
      setLoading(false);
    }
  };
  if (!open) return null;

  return (
    <GlobalModal isOpen onClose={onClose} title="Filas de trabajo" icon={QueueListIcon} size="xl" bodyLayout="fill" modalClassName="modal-compacto" closeOnBackdropClick={false}>
      <SeccionInformacion>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-foreground">
          <ModoCaptura name="filas-origen" value={tipoFilas} onChange={setTipoFilas} opciones={ORIGENES} etiqueta="Origen de las filas" disabled={loading} />
          <p><span className="font-semibold">Cartera:</span> {user?.cartera ?? user?.Cartera ?? campaignWallet ?? "—"}</p>
        </div>
        {tipoFilas === "archivo" ? (
          <FilasPorArchivo idCampaña={idCampaña} nombreCampaña={nombreCampaña} idCartera={getIdCartera()} onSuccess={onSuccess} />
        ) : (
          <div className="flex min-h-44 w-full flex-col items-center justify-center">
                <div className="mb-4 mt-0 flex w-full max-w-lg items-end justify-center gap-3">
                  <FloatingSelect
                    id="campanias-consulta-select"
                    label="Consulta"
                    size="sm"
                    className="min-w-0 flex-1"
                    value={selectedConsulta}
                    onChange={(e) => {
                      setSelectedConsulta(e.target.value);
                    }}
                    disabled={loadingConsultas}
                    placeholder={loadingConsultas ? "Cargando consultas…" : consultas.length ? "Seleccionar…" : "No hay consultas disponibles"}
                    options={consultas.map((consulta) => ({
                      value: safeToString(consulta.idConsulta ?? consulta.IdConsulta),
                      label: consulta.NombreConsulta ?? consulta.nombreConsulta ?? consulta.nombre,
                    }))}
                  />
                </div>

                {!consultaCargada && (
                  <button
                    type="button"
                    className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50"
                    onClick={handleCargarConsulta}
                    disabled={loading || !selectedConsulta}
                  >
                    {loading ? "Cargando..." : "Cargar"}
                  </button>
                )}
                {consultaCargada && <p role="status" className="text-sm font-medium text-foreground">{mensajeCarga}</p>}
              </div>
        )}
      </SeccionInformacion>
    </GlobalModal>
  );
};

export default ModalFilasCampañas;
