import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import ConsultationService from "../services/consultations/ConsultationService";
import { normalizeSavedQuery } from "../forms/queryAdapters";

const initialState = {
  consultasGuardadas: [],
  consultasEjecutivo: {},
  consultasEjecutivoStatus: {},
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

      loadConsultasEjecutivo: async (idEjecutivo, force = false) => {
        const ejecutivo = Number(idEjecutivo);
        if (!Number.isInteger(ejecutivo) || ejecutivo <= 0) return [];
        const key = String(ejecutivo);
        if (!force && ["ready", "loading"].includes(get().consultasEjecutivoStatus[key])) return get().consultasEjecutivo[key] ?? [];

        set((state) => ({ consultasEjecutivoStatus: { ...state.consultasEjecutivoStatus, [key]: "loading" } }));
        try {
          const result = await ConsultationService.listarConsultasEjecutivo(ejecutivo);
          const consultas = result?.consultas ?? result?.Consultas ?? [];
          const parametros = result?.parametros ?? result?.Parametros ?? [];
          const agrupaciones = result?.agrupar ?? result?.Agrupar ?? [];
          const normalized = consultas.map((consulta) => {
            const consultaId = Number(consulta.idConsulta ?? consulta.IdConsulta);
            const queryParameters = parametros
              .filter((row) => Number(row.idConsulta ?? row.IdConsulta) === consultaId)
              .map((row) => ({
                ...row,
                apiValores: row["parámetros"] ?? row["Parámetros"] ?? row.parametros ?? row.Parametros ?? row.valores ?? row.Valores ?? "",
                valorTexto: row.valores ?? row.Valores ?? row["parámetros"] ?? row["Parámetros"] ?? "",
              }));
            return normalizeSavedQuery({
              ...consulta,
              parametros: queryParameters,
              agrupar: agrupaciones.filter((row) => Number(row.idConsulta ?? row.IdConsulta) === consultaId),
            });
          });
          set((state) => ({
            consultasEjecutivo: { ...state.consultasEjecutivo, [key]: normalized },
            consultasEjecutivoStatus: { ...state.consultasEjecutivoStatus, [key]: "ready" },
          }));
          return normalized;
        } catch (error) {
          if (error?.response?.status === 404) {
            set((state) => ({
              consultasEjecutivo: { ...state.consultasEjecutivo, [key]: [] },
              consultasEjecutivoStatus: { ...state.consultasEjecutivoStatus, [key]: "ready" },
            }));
            return [];
          }
          set((state) => ({ consultasEjecutivoStatus: { ...state.consultasEjecutivoStatus, [key]: "error" } }));
          throw error;
        }
      },

      loadConsultaEjecutivo: (idConsulta, idEjecutivo) => {
        const key = String(Number(idEjecutivo));
        return (get().consultasEjecutivo[key] ?? []).find((consulta) => Number(consulta.idConsulta) === Number(idConsulta)) ?? null;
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

      saveConsultaEjecutivo: async (payload) => {
        const result = await ConsultationService.guardarConsulta(payload);
        try {
          await get().loadConsultasEjecutivo(payload.idEjecutivo ?? payload.IdEjecutivo, true);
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

      deleteConsultaEjecutivo: async (payload) => {
        const result = await ConsultationService.guardarConsulta({ ...payload, nombreConsulta: "" });
        try {
          await get().loadConsultasEjecutivo(payload.idEjecutivo ?? payload.IdEjecutivo, true);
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
        consultasEjecutivo: state.consultasEjecutivo,
        consultasEjecutivoStatus: state.consultasEjecutivoStatus,
        consultasCampania: state.consultasCampania,
        carteraConsultada: state.carteraConsultada,
      }),
    },
  ),
);

export default useConsultationStore;
