import { create } from "zustand";
import GoalsService from "../services/processes/GoalsService";

const initialState = {
  policy: null,
  policyStatus: "idle",
  policyError: null,
  uploadStatus: "idle",
  uploadResult: null,
  uploadError: null,
};

export const useGoalsUploadStore = create((set, get) => ({
  ...initialState,

  loadPolicy: async (usuario, force = false) => {
    if (!usuario) {
      set({ policy: null, policyStatus: "error", policyError: "No se encontró el usuario de la sesión." });
      return null;
    }
    if (!force && get().policyStatus === "ready" && get().policy) return get().policy;
    set({ policyStatus: "loading", policyError: null });
    try {
      const policy = await GoalsService.getDatePolicy(usuario);
      set({ policy, policyStatus: "ready", policyError: null });
      return policy;
    } catch (error) {
      const message = error?.response?.data?.message ?? error?.response?.data?.error ?? error.message ?? "No se pudo consultar el periodo permitido.";
      set({ policy: null, policyStatus: "error", policyError: message });
      throw error;
    }
  },

  upload: async (payload) => {
    set({ uploadStatus: "loading", uploadResult: null, uploadError: null });
    try {
      const result = await GoalsService.uploadGoals(payload);
      const success = result?.Success ?? result?.success ?? false;
      set({ uploadStatus: success ? "success" : "rejected", uploadResult: result, uploadError: null });
      return result;
    } catch (error) {
      const message = error?.response?.data?.message ?? error?.response?.data?.error ?? (typeof error?.response?.data === "string" ? error.response.data : null) ?? error.message ?? "No se pudo cargar el archivo de metas.";
      set({ uploadStatus: "error", uploadResult: error?.response?.data ?? null, uploadError: message });
      throw error;
    }
  },

  clearUpload: () => set({ uploadStatus: "idle", uploadResult: null, uploadError: null }),
  clear: () => set(initialState),
}));

export default useGoalsUploadStore;
