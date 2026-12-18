import { create } from "zustand";

// Solo controla la ventana; los registros viven en LogErrorService.
export const useLogErrorStore = create((set) => ({
    abierto: false,
    busqueda: "",
    abrir: (busqueda = "") => set({ abierto: true, busqueda }),
    cerrar: () => set({ abierto: false, busqueda: "" }),
    setBusqueda: (busqueda) => set({ busqueda }),
}));
