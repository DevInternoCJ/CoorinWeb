import { create } from "zustand";
import { getQualityReport } from "../services/reports/qualityService";

const rowsFrom = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.datos)) return response.datos;
  if (Array.isArray(response?.Datos)) return response.Datos;
  return [];
};

let qualityReportRequest = null;
let qualityReportVersion = 0;

export const useQualityReportStore = create((set, get) => ({
  rows: [],
  status: "idle",
  error: null,

  loadReport: async (force = false) => {
    if (!force && get().status === "ready") return get().rows;
    if (qualityReportRequest) return qualityReportRequest;
    const requestVersion = ++qualityReportVersion;
    set({ status: "loading", error: null });
    qualityReportRequest = getQualityReport()
      .then(rowsFrom)
      .then((rows) => {
        if (requestVersion === qualityReportVersion) set({ rows, status: "ready", error: null });
        return rows;
      })
      .catch((error) => {
        const message = error?.response?.status === 404
          ? "La API activa aún no tiene disponible la consulta de calidad."
          : error?.response?.data?.error
            ?? error?.response?.data?.message
            ?? error?.message
            ?? "No fue posible consultar los monitoreos de calidad.";
        if (requestVersion === qualityReportVersion) set({ rows: [], status: "error", error: message });
        throw error;
      })
      .finally(() => {
        if (requestVersion === qualityReportVersion) qualityReportRequest = null;
      });
    return qualityReportRequest;
  },

  clearReport: () => {
    qualityReportVersion += 1;
    qualityReportRequest = null;
    set({ rows: [], status: "idle", error: null });
  },
}));

export default useQualityReportStore;
