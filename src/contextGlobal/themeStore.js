import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Cambia la clase 'dark' sin animar: cada elemento tiene su propia transición de color para el hover
 * y, al dispararse todas a la vez, el cambio de tema se veía lento y por partes.
 */
const aplicarTema = (isDark) => {
  const raiz = document.documentElement;
  raiz.classList.add('sin-transiciones');
  raiz.classList.toggle('dark', isDark);
  // Obliga a calcular los colores nuevos antes de volver a permitir transiciones.
  void document.body.offsetHeight;
  setTimeout(() => raiz.classList.remove('sin-transiciones'), 50);
};

/**
 * Store para la gestión del tema (claro/oscuro).
 * Persiste la preferencia del usuario en localStorage bajo la clave 'coorin-theme'.
 * Aplica / quita la clase 'dark' en <html> para activar los estilos de Tailwind darkMode:'class'.
 */
export const useThemeStore = create(
  persist(
    (set, get) => ({
      isDark: false,

      /** Inicializa el DOM según el valor guardado — llamar en main.jsx o App.jsx */
      initTheme: () => {
        aplicarTema(get().isDark);
      },

      /** Activa el modo oscuro */
      enableDark: () => {
        aplicarTema(true);
        set({ isDark: true });
      },

      /** Activa el modo claro */
      enableLight: () => {
        aplicarTema(false);
        set({ isDark: false });
      },

      /** Alterna entre los dos modos */
      toggleTheme: () => {
        const isDark = !get().isDark;
        aplicarTema(isDark);
        set({ isDark });
      },
    }),
    {
      name: 'coorin-theme',
      getStorage: () => localStorage,
    },
  ),
);
