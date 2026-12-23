import { create } from "zustand";

// Legacy (Ejecutivo.Complemento): vive solo en memoria y pertenece al ejecutivo que lo habilitó.
export const useComplementoStore = create((set) => ({
    habilitadoPara: null,
    habilitar: (idEjecutivo) => set({ habilitadoPara: String(idEjecutivo ?? "") }),
    deshabilitar: () => set({ habilitadoPara: null }),
}));
