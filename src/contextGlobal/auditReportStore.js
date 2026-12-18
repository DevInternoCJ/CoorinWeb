import { obtenerMensajeError } from "../utils/mensajeError";
import { create } from "zustand";
import { getAuditReport } from "../services/reports/auditService";

const rowsFrom = (data) => data?.Registros ?? data?.registros ?? data?.Records ?? data?.records ?? [];
const totalFrom = (data, rows) => Number(data?.TotalRegistros ?? data?.totalRegistros ?? data?.total ?? rows.length) || 0;

export const useAuditReportStore = create((set, get) => ({
  filters: null,
  rows: [],
  total: 0,
  status: "idle",
  error: null,
  requestVersion: 0,

  loadPage: async (filters) => {
    const requestVersion = get().requestVersion + 1;
    set({ filters, status: "loading", error: null, requestVersion });
    try {
      const response = await getAuditReport(filters);
      if (get().requestVersion !== requestVersion) return response;
      const rows = rowsFrom(response);
      set({ rows, total: totalFrom(response, rows), status: rows.length ? "ready" : "empty", error: null });
      return response;
    } catch (error) {
      if (get().requestVersion === requestVersion) {
        set({ rows: [], total: 0, status: "error", error: obtenerMensajeError(error, "No fue posible consultar la auditoría.") });
      }
      throw error;
    }
  },

  clearReport: () => set((state) => ({ filters: null, rows: [], total: 0, status: "idle", error: null, requestVersion: state.requestVersion + 1 })),
}));
