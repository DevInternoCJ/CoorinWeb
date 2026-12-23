import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useUserStore } from "./userStore";

const CLAVE = "coorin-preferencias";
const MAX_RECIENTES = 8;
export const MAX_FILTROS = 6;

const SIN_PREFERENCIAS = {};
const LISTA_VACIA = [];

const idUsuario = (user) => String(user?.idEjecutivo ?? user?.IdEjecutivo ?? user?.id ?? "");

/**
 * Accesos y filtros de cada ejecutivo, guardados en este navegador.
 * Solo preferencias: nunca cuentas, archivos ni datos de clientes.
 */
export const usePreferenciasStore = create(persist((set) => {
    const cambiar = (cambio) => set((state) => {
        const id = idUsuario(useUserStore.getState().user);
        if (!id) return state;
        const actuales = state.usuarios[id] ?? SIN_PREFERENCIAS;
        return { usuarios: { ...state.usuarios, [id]: { ...actuales, ...cambio(actuales) } } };
    });

    return {
        usuarios: {},
        alternarFavorito: (menu) => cambiar(({ favoritos = LISTA_VACIA }) => ({
            favoritos: favoritos.includes(menu) ? favoritos.filter((item) => item !== menu) : [...favoritos, menu],
        })),
        registrarReciente: (menu) => cambiar(({ recientes = LISTA_VACIA }) => ({
            recientes: [menu, ...recientes.filter((item) => item !== menu)].slice(0, MAX_RECIENTES),
        })),
        /** Un nombre repetido reemplaza al anterior. */
        guardarFiltro: (pantalla, filtro) => cambiar(({ filtros = SIN_PREFERENCIAS }) => ({
            filtros: { ...filtros, [pantalla]: [...(filtros[pantalla] ?? LISTA_VACIA).filter(({ nombre }) => nombre !== filtro.nombre), filtro] },
        })),
        eliminarFiltro: (pantalla, nombre) => cambiar(({ filtros = SIN_PREFERENCIAS }) => ({
            filtros: { ...filtros, [pantalla]: (filtros[pantalla] ?? LISTA_VACIA).filter((filtro) => filtro.nombre !== nombre) },
        })),
        marcarNovedades: (id) => cambiar(() => ({ novedadVista: id })),
        terminarRecorrido: () => cambiar(() => ({ recorridoVisto: true })),
    };
}, { name: CLAVE, partialize: ({ usuarios }) => ({ usuarios }) }));

// Cada pestaña guarda todas las preferencias: se releen para no pisar lo que cambió otra.
window.addEventListener("storage", (event) => {
    if (event.key === CLAVE) usePreferenciasStore.persist.rehydrate();
});

const usePreferencias = () => {
    const id = useUserStore((state) => idUsuario(state.user));
    return usePreferenciasStore((state) => state.usuarios[id] ?? SIN_PREFERENCIAS);
};

export const useNovedadVista = () => usePreferencias().novedadVista;
/** `true` si hay un usuario que todavía no termina ni salta el recorrido. */
export const useRecorridoPendiente = () => {
    const hayUsuario = useUserStore((state) => idUsuario(state.user) !== "");
    return !usePreferencias().recorridoVisto && hayUsuario;
};
export const useFavoritos = () => usePreferencias().favoritos ?? LISTA_VACIA;
export const useRecientes = () => usePreferencias().recientes ?? LISTA_VACIA;
export const useFiltrosDe = (pantalla) => usePreferencias().filtros?.[pantalla] ?? LISTA_VACIA;
