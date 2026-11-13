import React, { useCallback, useEffect, useState } from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import IconCircular from "../../../../../components/Iconos/IconCircular";
import ModalFilasCampañas from "./ModalFilasCampanias";
import {
  campainghInCharge,
  campaignDeleteada,
  campaignCleaning,
  AvanceCampaing,
  toggleCampaignStatus,
} from "../../../../../services/mark/Orochi/LokiServices";
import { toast } from "sonner";
import NewCampaign from "./NewCampaign";
import ModalToponeHundred from "./ModalToponeHundred";
import { useUserStore } from "../../../../../contextGlobal/userStore";

const ModalCampanasCampanias = ({
  onSeleccionCampaña,
  selectedCartera, //
  selectedProduct, //
}) => {
  const [selectedId, setSelectedId] = useState(null);
  const [togglingCampaignId, setTogglingCampaignId] = useState(null);
  const [campanas, setCampanas] = useState([]);
  const [modalLimpiar, setModalLimpiar] = useState({
    open: false,
    idCampaña: null,
    nombre: "",
  });
  const [modalEliminar, setModalEliminar] = useState({
    open: false,
    idCampaña: null,
    nombre: "",
  });
  const [modalTop100, setModalTop100] = useState({
    open: false,
    idCampaña: null,
  });
  const [modalFilas, setModalFilas] = useState({
    open: false,
    idCampaña: null,
    nombreCampaña: "",
  });
  const [, setTipoFilas] = useState("archivo");

  const user = useUserStore((state) => state.user);
  const idEjecutivo = user?.idEjecutivo ?? user?.IdEjecutivo;
  const getCampaignId = (campaign) =>
    campaign?.idCampaña ?? campaign?.idCampania ?? campaign?.IdCampaña ?? campaign?.IdCampania;

  const isCampaignEnabled = (value) =>
    value === true || value === 1 || ["true", "1", "si", "sí", "activa", "encendida"].includes(String(value).trim().toLowerCase());

  const handleToggleCampaign = async (event, campaign) => {
    event.stopPropagation();
    const campaignId = getCampaignId(campaign);
    if (!Number.isInteger(Number(campaignId)) || Number(campaignId) <= 0 || togglingCampaignId != null) return;
    const enabled = isCampaignEnabled(campaign.Encendida ?? campaign.encendida ?? campaign.Activa ?? campaign.activa);
    const nextEnabled = !enabled;

    setTogglingCampaignId(campaignId);
    try {
      await toggleCampaignStatus(campaignId, nextEnabled);
      setCampanas((current) => current.map((item) => {
        const itemId = getCampaignId(item);
        return String(itemId) === String(campaignId) ? { ...item, Encendida: nextEnabled } : item;
      }));
      toast.success(`Campaña ${nextEnabled ? "activada" : "desactivada"}`);
      await cargarCampanas();
    } catch (error) {
      toast.error(error?.response?.data?.error ?? error?.response?.data?.title ?? error?.message ?? "No se pudo cambiar el estado de la campaña");
    } finally {
      setTogglingCampaignId(null);
    }
  };

  // Función para cargar campañas
  const cargarCampanas = useCallback(async () => {
    const idEncargado = idEjecutivo;
    const idCartera = selectedCartera?.value ?? selectedCartera?.idCartera ?? selectedCartera;
    const idProducto = selectedProduct?.value ?? selectedProduct?.idProducto ?? selectedProduct;
    const params = { idEncargado, idCartera, idProducto };

    if (!idEncargado || !idCartera || !idProducto) {
      setCampanas([]);
      return;
    }

    try {
      // Obtener las campañas
      const campanasData = await campainghInCharge(params);
      const campanasList = Array.isArray(campanasData)
        ? campanasData
        : campanasData
          ? [campanasData]
          : [];

      // Obtener el avance de las campañas
      const avanceResponse = await AvanceCampaing(
        idEncargado,
        idCartera,
        idProducto,
      );
      const avancePayload = avanceResponse?.data ?? avanceResponse;
      const avanceData = Array.isArray(avancePayload)
        ? avancePayload
        : avancePayload
          ? [avancePayload]
          : [];

      // Combinar los datos
      const campanasConAvance = campanasList.map((campana) => {
        const avanceInfo = avanceData.find(
          (avance) => String(getCampaignId(avance)) === String(getCampaignId(campana)),
        );
        return {
          ...campana,
          Avance: avanceInfo ? avanceInfo.avance : campana.Avance,
        };
      });

      setCampanas(campanasConAvance);
    } catch (error) {
      console.error("Error al cargar campañas o avances:", error);
      // Fallback
      try {
        const data = await campainghInCharge(params);
        setCampanas(Array.isArray(data) ? data : [data]);
      } catch (fallbackError) {
        console.error("Error en fallback:", fallbackError);
        setCampanas([]);
      }
    }
  }, [idEjecutivo, selectedCartera, selectedProduct]);

  // Recargar campañas cuando cambie la cartera o el producto
  // Solo realizar la petición cuando ambas selecciones (cartera y producto) sean válidas
  useEffect(() => {
    if (!selectedCartera || !selectedProduct || !idEjecutivo) {
      setCampanas([]);
      return;
    }
    cargarCampanas();
  }, [selectedCartera, selectedProduct, idEjecutivo, cargarCampanas]);

  // Ordenar campañas por nombre alfabéticamente (ignorando mayúsculas y tildes)
  const sortedCampanas = [...campanas].sort((a, b) => {
    if (!a.Campaña || !b.Campaña) return 0;
    return a.Campaña.localeCompare(b.Campaña, "es", { sensitivity: "base" });
  });

  return (
    <div
      className="bg-[var(--color-surface)] text-[var(--color-text-primary)] rounded-lg p-3 shadow border border-[var(--color-jerarquia1)] h-full flex flex-col justify-between"
      style={{ minWidth: 0 }}
    >
      <div>
        <div className="flex items-center mb-2 w-full">
          <span
            className="modal-span-1 pl-1 mr-4"
            style={{ color: "var(--color-jerarquia2)" }}
          >
            Campañas - {campanas.length}
          </span>
        </div>
        <div
          style={{
            overflowX: "auto",
            overflowY: "auto",
            maxHeight: "40vh",
            height: "100%",
          }}
          className="scrollbar-gray"
        >
          <table className="modal-table mb-2">
            <thead>
              <tr>
                <th
                  style={{
                    textAlign: "center",
                    position: "sticky",
                    top: 0,
                    zIndex: 2,
                  }}
                >
                  Filas
                </th>
                <th
                  style={{
                    textAlign: "center",
                    position: "sticky",
                    top: 0,
                    zIndex: 2,
                  }}
                >
                  Limpiar
                </th>
                <th
                  style={{
                    textAlign: "center",
                    position: "sticky",
                    top: 0,
                    zIndex: 2,
                  }}
                >
                  Encendida
                </th>
                <th
                  style={{
                    textAlign: "left",
                    position: "sticky",
                    top: 0,
                    zIndex: 2,
                  }}
                >
                  Creó
                </th>
                <th
                  style={{
                    textAlign: "left",
                    position: "sticky",
                    top: 0,
                    zIndex: 2,
                  }}
                >
                  Nombre
                </th>
                <th
                  style={{
                    textAlign: "left",
                    position: "sticky",
                    top: 0,
                    zIndex: 2,
                  }}
                >
                  Avance
                </th>
                <th
                  style={{
                    textAlign: "center",
                    position: "sticky",
                    top: 0,
                    zIndex: 2,
                  }}
                >
                  Cuentas
                </th>
                <th
                  style={{
                    textAlign: "center",
                    position: "sticky",
                    top: 0,
                    zIndex: 2,
                  }}
                >
                  Eliminar
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedCampanas.map((row, i) => (
                <tr
                  key={i}
                  style={{
                    minHeight: 0,
                    height: "28px",
                    lineHeight: "1.1",
                    cursor: "pointer",
                    background:
                      selectedId === row.idCampaña
                        ? "var(--color-jerarquia1)"
                        : undefined,
                  }}
                  onClick={() => {
                    if (row.idCampaña) {
                      setSelectedId(row.idCampaña);
                      if (typeof onSeleccionCampaña === "function") {
                        onSeleccionCampaña(row.idCampaña, row.Campaña);
                      }
                    }
                  }}
                  onDoubleClick={(e) => {
                    // Prevenir el doble clic si es sobre elementos interactivos
                    if (
                      e.target.type === "checkbox" ||
                      e.target.tagName === "BUTTON"
                    ) {
                      return;
                    }
                    if (row.idCampaña) {
                      setModalTop100({ open: true, idCampaña: row.idCampaña });
                    }
                  }}
                  className={
                    selectedId === row.idCampaña ? "selected-campaign-row" : ""
                  }
                >
                  <td
                    style={{
                      textAlign: "center",
                      height: "28px",
                      lineHeight: "1.1",
                      paddingTop: 0,
                      paddingBottom: 0,
                    }}
                  >
                    <button
                      className="modal-btn modal-btn-table"
                      style={{
                        padding: 0,
                        background: "transparent",
                        border: "none",
                        cursor: "pointer",
                      }}
                      onClick={() => {
                        setModalFilas({
                          open: true,
                          idCampaña: row.idCampaña,
                          nombreCampaña: row.Campaña,
                        });
                        setTipoFilas("archivo"); // Selecciona Archivo por defecto
                      }}
                    >
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          padding: 0,
                          margin: 0,
                        }}
                      >
                        <IconCircular
                          bgColor="bg-green-100"
                          textColor="text-green-800"
                          borderColor="border-green-400"
                          size="size-5"
                          borderWidth="border-2"
                          tooltip="Filas"
                        >
                          {/* Icono original de filas con verde intenso */}
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                          >
                            <path
                              fill="#02B567"
                              d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"
                            />
                          </svg>
                        </IconCircular>
                      </span>
                    </button>
                  </td>
                  <td
                    style={{
                      textAlign: "center",
                      height: "28px",
                      lineHeight: "1.1",
                      paddingTop: 0,
                      paddingBottom: 0,
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: 0,
                        margin: 0,
                      }}
                    >
                      <button
                        className="modal-btn modal-btn-table"
                        style={{
                          background: "transparent",
                          border: "none",
                          padding: 0,
                          cursor: "pointer",
                          margin: 0,
                        }}
                        onClick={() =>
                          setModalLimpiar({
                            open: true,
                            idCampaña: row.idCampaña,
                            nombre: row.Campaña,
                          })
                        }
                      >
                        <IconCircular
                          bgColor="bg-yellow-100"
                          textColor="text-yellow-700"
                          borderColor="border-yellow-800"
                          size="size-5"
                          borderWidth="border-2"
                          tooltip="Limpiar"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                          >
                            <path
                              fill="#B57002"
                              d="M16 11h-1V3c0-1.1-.9-2-2-2h-2c-1.1 0-2 .9-2 2v8H8c-2.76 0-5 2.24-5 5v7h18v-7c0-2.76-2.24-5-5-5m-5-8h2v8h-2zm8 18h-2v-3c0-.55-.45-1-1-1s-1 .45-1 1v3h-2v-3c0-.55-.45-1-1-1s-1 .45-1 1v3H9v-3c0-.55-.45-1-1-1s-1 .45-1 1v3H5v-5c0-1.65 1.35-3 3-3h8c1.65 0 3 1.35 3 3z"
                            />
                          </svg>
                        </IconCircular>
                      </button>
                    </span>
                  </td>
                  <td
                    style={{
                      textAlign: "center",
                      height: "28px",
                      lineHeight: "1.1",
                      paddingTop: 0,
                      paddingBottom: 0,
                    }}
                  >
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isCampaignEnabled(row.Encendida ?? row.encendida ?? row.Activa ?? row.activa)}
                        aria-label={`${isCampaignEnabled(row.Encendida ?? row.encendida ?? row.Activa ?? row.activa) ? "Desactivar" : "Activar"} campaña ${row.Campaña ?? row.Campania ?? ""}`}
                        title={isCampaignEnabled(row.Encendida ?? row.encendida ?? row.Activa ?? row.activa) ? "Desactivar campaña" : "Activar campaña"}
                        disabled={togglingCampaignId != null}
                        onClick={(event) => handleToggleCampaign(event, row)}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-jerarquia2)] focus:ring-offset-1 disabled:cursor-wait disabled:opacity-60 ${isCampaignEnabled(row.Encendida ?? row.encendida ?? row.Activa ?? row.activa) ? "bg-[var(--color-jerarquia2)]" : "bg-[var(--color-border)]"}`}
                      >
                        <span className="sr-only">{isCampaignEnabled(row.Encendida ?? row.encendida ?? row.Activa ?? row.activa) ? "Activa" : "Inactiva"}</span>
                        <span className={`pointer-events-none inline-block size-4 rounded-full bg-white shadow-sm ring-0 transition-transform ${isCampaignEnabled(row.Encendida ?? row.encendida ?? row.Activa ?? row.activa) ? "translate-x-4" : "translate-x-0.5"}`} />
                      </button>
                    </div>
                  </td>
                  <td
                    style={{
                      textAlign: "left",
                      height: "28px",
                      lineHeight: "1.1",
                      paddingTop: 0,
                      paddingBottom: 0,
                    }}
                  >
                    {row.Usuario}
                  </td>
                  <td
                    style={{
                      textAlign: "left",
                      height: "28px",
                      lineHeight: "1.1",
                      paddingTop: 0,
                      paddingBottom: 0,
                    }}
                  >
                    {row.Campaña}
                  </td>
                  <td
                    style={{
                      textAlign: "left",
                      height: "28px",
                      lineHeight: "1.1",
                      paddingTop: 0,
                      paddingBottom: 0,
                    }}
                  >
                    {row.Avance}
                  </td>
                  <td
                    style={{
                      textAlign: "center",
                      height: "28px",
                      lineHeight: "1.1",
                      paddingTop: 0,
                      paddingBottom: 0,
                    }}
                  >
                    {row.NúmeroCuentas}
                  </td>
                  <td
                    style={{
                      textAlign: "center",
                      height: "28px",
                      lineHeight: "1.1",
                      paddingTop: 0,
                      paddingBottom: 0,
                    }}
                  >
                    <button
                      className="modal-btn modal-btn-close"
                      style={{
                        padding: 0,
                        background: "transparent",
                        border: "none",
                        cursor: "pointer",
                      }}
                      onClick={() =>
                        setModalEliminar({
                          open: true,
                          idCampaña: row.idCampaña,
                          nombre: row.Campaña,
                        })
                      }
                    >
                      <IconCircular
                        bgColor="bg-surface"
                        textColor="text-white"
                        borderColor="border-red-800"
                        size="size-5"
                        borderWidth="border-2"
                        tooltip="Eliminar"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                        >
                          <path
                            fill="#b91c1c"
                            d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12z"
                          />
                        </svg>
                      </IconCircular>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Componente para crear nueva campaña */}
        {/* Modal Top 100 */}
        <ModalToponeHundred
          open={modalTop100.open}
          idCampaña={modalTop100.idCampaña}
          onClose={() => setModalTop100({ open: false, idCampaña: null })}
        />
      </div>
      <div className="flex justify-center mt-4 mb-2">
        <NewCampaign
          onCreated={cargarCampanas}
          buttonClassName="btn-success inline-flex w-full sm:w-auto items-center justify-center gap-x-2 rounded-lg border border-transparent px-3 py-2 text-sm font-medium shadow-sm transition focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50"
          selectedProduct={selectedProduct}
        />
      </div>
      {/* Modal visual de Filas de trabajo (Promesa Midprimes) */}
      <ModalFilasCampañas
        open={modalFilas.open}
        onClose={() =>
          setModalFilas({
            open: false,
            idCampaña: null,
            nombreCampaña: "",
          })
        }
        idCartera={selectedCartera?.value}
        idProducto={selectedProduct?.value}
        idCampaña={modalFilas.idCampaña}
        nombreCampaña={modalFilas.nombreCampaña}
        onSuccess={cargarCampanas}
      />
      {modalLimpiar.open && (
        <GlobalModal isOpen={modalLimpiar.open} onClose={() => setModalLimpiar({ open: false, idCampaña: null, nombre: "" })} title="Limpiar campaña" mode="content" showHeader={false} showCloseButton={false}>
          <div className="w-[min(92vw,28rem)] max-w-[calc(100vw-1rem)] rounded-xl border border-border bg-surface p-4 text-foreground shadow-2xl sm:p-5">
            <div className="mb-3 text-base font-semibold text-foreground">
              Limpiar Campaña
            </div>
            <div className="mb-4 text-sm text-foreground">
              ¿Desea remover todas las cuentas de la campaña "
              {modalLimpiar.nombre}"?
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2"
                onClick={async () => {
                  try {
                    await campaignCleaning({
                      idCampaña: modalLimpiar.idCampaña,
                    });
                    toast.success(`Campaña "${modalLimpiar.nombre}" limpiada`);
                    await cargarCampanas();
                  } catch (e) {
                    toast.error("Error al limpiar campaña", e);
                  } finally {
                    setModalLimpiar({
                      open: false,
                      idCampaña: null,
                      nombre: "",
                    });
                  }
                }}
              >
                Sí
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-jerarquia2"
                onClick={() =>
                  setModalLimpiar({ open: false, idCampaña: null, nombre: "" })
                }
              >
                No
              </button>
            </div>
          </div>
        </GlobalModal>
      )}

      {modalEliminar.open && (
        <GlobalModal isOpen={modalEliminar.open} onClose={() => setModalEliminar({ open: false, idCampaña: null, nombre: "" })} title="Eliminar campaña" mode="content" showHeader={false} showCloseButton={false}>
          <div className="w-[min(92vw,28rem)] max-w-[calc(100vw-1rem)] rounded-xl border border-border bg-surface p-4 text-foreground shadow-2xl sm:p-5">
            <div className="mb-3 text-base font-semibold text-foreground">
              Eliminar Campaña
            </div>
            <div className="mb-4 text-sm text-foreground">
              ¿Desea eliminar la campaña "{modalEliminar.nombre}"?
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2"
                onClick={async () => {
                  try {
                    await campaignDeleteada({
                      idCampaña: modalEliminar.idCampaña,
                    });
                    toast.success(
                      `Campaña "${modalEliminar.nombre}" eliminada`,
                    );
                    await cargarCampanas();
                  } catch (e) {
                    toast.error("Error al eliminar campaña", e);
                  } finally {
                    setModalEliminar({
                      open: false,
                      idCampaña: null,
                      nombre: "",
                    });
                  }
                }}
              >
                Sí
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-jerarquia2"
                onClick={() =>
                  setModalEliminar({ open: false, idCampaña: null, nombre: "" })
                }
              >
                No
              </button>
            </div>
          </div>
        </GlobalModal>
      )}
    </div>
  );
};

export default ModalCampanasCampanias;
