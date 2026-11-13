import React, { useEffect, useState } from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import { topCampaign } from "../../../../../services/mark/Orochi/LokiServices";
import { toast } from "sonner";

const ModalToponeHundred = ({ open, onClose, idCampaña }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open && idCampaña) {
      setLoading(true);
      setError(null);
      topCampaign({ idCampaña })
        .then((data) => {
          setRows(Array.isArray(data) ? data : []);
          if (Array.isArray(data) && data.length === 0) {
            toast.warning("Aún no se cuenta con registros");
          } else {
            toast.success("Datos cargados correctamente (Top 100)");
          }
        })
        .catch((err) => {
          // Si el error es 404 y el mensaje es "No se encontraron datos.", mostrar tabla vacía y toast informativo
          if (
            err?.response?.status === 404 &&
            typeof err?.response?.data === "string" &&
            err.response.data.includes("No se encontraron datos")
          ) {
            setRows([]);
            toast.warning("Aún no se cuenta con registros");
          } else {
            setError("Error al cargar los datos");
            toast.error("Error al cargar los datos del Top 100");
          }
        })
        .finally(() => setLoading(false));
    } else if (!open) {
      setRows([]);
      setError(null);
    }
  }, [open, idCampaña]);

  if (!open) return null;
  return (
    <GlobalModal isOpen={open} onClose={onClose} title="Top 100" mode="content" showHeader={false} showCloseButton={false}>
      <div className="modal-container modal-stable-size flex w-[min(92vw,56rem)] max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-surface-modal p-3 text-foreground shadow-2xl sm:p-5">
        {/* Botón de cerrar en la esquina superior derecha */}
        <button
          className="modal-btn modal-btn-close"
          style={{
            fontSize: 20,
            position: "absolute",
            right: 12,
            top: 8,
            zIndex: 10,
          }}
          onClick={onClose}
          aria-label="Cerrar"
        >
          &times;
        </button>
        <div className="mb-3 flex shrink-0 items-center">
          <span className="pl-1 pr-8 text-lg font-semibold text-jerarquia3 sm:text-xl">
            Top 100
          </span>
        </div>
        {error ? (
          <div className="modal-scroll-body rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive" role="alert">
            {error}
          </div>
        ) : (
          <div className="modal-scroll-body min-h-0 flex-1 overflow-auto">
            <table className="modal-table w-full min-w-[25rem]">
              <thead>
                <tr>
                  <th style={{ textAlign: "center" }}>Cuenta</th>
                  <th style={{ textAlign: "center" }}>Personalizada</th>
                  <th style={{ textAlign: "center" }}>Teléfono</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={3}
                      style={{ textAlign: "center", padding: "24px 0" }}
                    >
                      <div className="flex flex-col items-center justify-center">
                        <div
                          className="inline-block size-6 animate-spin rounded-full border-3 border-current border-t-transparent text-primary"
                          role="status"
                          aria-label="loading"
                        />
                        <span className="mt-2 text-sm text-muted-foreground">
                          Cargando datos...
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      style={{ textAlign: "center", padding: "24px 0" }}
                    >
                      <span className="text-muted-foreground text-sm">
                        Aún no se cuenta con registros
                      </span>
                    </td>
                  </tr>
                ) : (
                  rows.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ textAlign: "center" }}>{row.Cuenta}</td>
                      <td style={{ textAlign: "center" }}>
                        {row.Personalizada}
                      </td>
                      <td style={{ textAlign: "center" }}>{row.Teléfono}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </GlobalModal>
  );
};

export default ModalToponeHundred;
