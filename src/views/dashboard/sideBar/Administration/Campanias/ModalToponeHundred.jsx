import ModalEmptyState from "../../../../../components/Modal/ModalEmptyState";
import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useEffect, useState } from "react";
import { TrophyIcon } from "@heroicons/react/24/outline";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import { topCampaign } from "../../../../../services/mark/orochi/LokiServices";
import { toast } from "sonner";

const ModalToponeHundred = ({ open, onClose, idCampaña }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useErrorToast();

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
            setError("No se pudieron cargar los datos del Top 100.", err);
          }
        })
        .finally(() => setLoading(false));
    } else if (!open) {
      setRows([]);
      setError(null);
    }
  }, [open, idCampaña, setError]);

  if (!open) return null;
  return (
    <GlobalModal isOpen={open} onClose={onClose} title="Top 100" icon={TrophyIcon} size="md">
      {error ? (
        <ModalEmptyState>No se pudo cargar la información. Intenta de nuevo.</ModalEmptyState>
      ) : (
        <div className="overflow-x-auto">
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
    </GlobalModal>
  );
};

export default ModalToponeHundred;
