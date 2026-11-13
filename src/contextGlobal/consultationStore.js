import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import ConsultationService from "../services/consultations/ConsultationService";
import { normalizeSavedQuery } from "../forms/queryAdapters";

const initialState = {
  consultasGuardadas: [],
  consultasCampania: {},
  consultaActual: null,
  consultasStatus: "idle",
  consultasError: null,
  carteraConsultada: null,
};

const rowsFrom = (payload) => Array.isArray(payload)
  ? payload
  : payload?.consultas ?? payload?.Consultas ?? payload?.data ?? [];

export const useConsultationStore = create(
  persist(
    (set, get) => ({
      ...initialState,

      loadConsultas: async (idCartera, force = false) => {
        const cartera = Number(idCartera);
        if (!cartera) {
          set({ consultasGuardadas: [], carteraConsultada: null, consultasStatus: "idle" });
          return [];
        }
        if (!force && get().carteraConsultada === cartera && get().consultasStatus === "ready") {
          return get().consultasGuardadas;
        }

        set({ consultasStatus: "loading", consultasError: null, carteraConsultada: cartera });
        try {
          const result = await ConsultationService.listarConsultas(cartera);
          const consultasGuardadas = rowsFrom(result).map(normalizeSavedQuery);
          if (get().carteraConsultada !== cartera) return [];
          set({ consultasGuardadas, consultasStatus: "ready", consultasError: null });
          return consultasGuardadas;
        } catch (error) {
          if (get().carteraConsultada === cartera) {
            set({ consultasStatus: "error", consultasError: error?.response?.data?.error ?? error.message });
          }
          throw error;
        }
      },

      loadConsulta: async (idConsulta, idCartera) => {
        const result = await ConsultationService.obtenerConsulta(idConsulta, idCartera);
        const consultaActual = normalizeSavedQuery(result);
        set({ consultaActual });
        return consultaActual;
      },

      cacheConsultasCampania: (cacheKey, consultas) => set((state) => ({
        consultasCampania: { ...state.consultasCampania, [cacheKey]: consultas },
      })),

      saveConsulta: async (payload) => {
        const result = await ConsultationService.guardarConsulta(payload);
        try {
          await get().loadConsultas(payload.idCartera ?? payload.IdCartera, true);
        } catch (error) {
          error.persisted = true;
          throw error;
        }
        return result;
      },

      deleteConsulta: async (payload) => {
        const result = await ConsultationService.guardarConsulta({
          ...payload,
          nombreConsulta: "",
        });
        set({ consultaActual: null });
        try {
          await get().loadConsultas(payload.idCartera ?? payload.IdCartera, true);
        } catch (error) {
          error.persisted = true;
          throw error;
        }
        return result;
      },

      clearConsultas: () => set(initialState),
    }),
    {
      name: "coorin-consultas-guardadas-v1",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        consultasGuardadas: state.consultasGuardadas,
        consultasCampania: state.consultasCampania,
        carteraConsultada: state.carteraConsultada,
      }),
    },
  ),
);

export default useConsultationStore;
