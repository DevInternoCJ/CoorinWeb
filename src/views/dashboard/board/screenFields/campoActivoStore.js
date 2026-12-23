import { useEffect } from "react";
import { create } from "zustand";

// Campo que se está arrastrando o que se eligió con un clic para insertarlo en Alias o Campos.
export const useCampoActivoStore = create((set) => ({
    campo: null,
    arrastrando: false,
    arrastrar: (campo) => set({ campo, arrastrando: true }),
    elegir: (campo) => set((estado) => ({ campo: estado.campo === campo ? null : campo, arrastrando: false })),
    soltar: () => set({ campo: null, arrastrando: false }),
}));

// Escape cancela el campo elegido sin cerrar el modal; al salir de la vista también se suelta.
export const useCancelarCampo = () => {
    const { campo, soltar } = useCampoActivoStore();

    useEffect(() => soltar, [soltar]);

    useEffect(() => {
        if (!campo) return undefined;
        const cancelar = (event) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
            soltar();
        };
        window.addEventListener("keydown", cancelar, true);
        return () => window.removeEventListener("keydown", cancelar, true);
    }, [campo, soltar]);
};
