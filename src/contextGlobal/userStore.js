import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getWalletProduct } from '../services/mark/orochi/LokiServices';
import { useCatalogStore } from './catalogStore';
import { useConsultationStore } from './consultationStore';
import { useQualityReportStore } from './qualityReportStore';
import { useAuditReportStore } from './auditReportStore';
import { useGoalsUploadStore } from './goalsUploadStore';

// Nunca se guardan la contraseña ni el JWT con el usuario: el token vive solo en sessionStorage "token".
const sinSecretos = (user) => {
  if (!user || typeof user !== 'object') return user;
  // eslint-disable-next-line no-unused-vars
  const { contraActual, token, Token, ...rest } = user;
  return rest;
};

// Zustand 5 ignoraba `getStorage` y guardaba el usuario (con contraseña y token) en localStorage
// "coorin-user", donde sobrevivía al cerrar la pestaña. Se elimina esa copia en cuanto carga la app.
try {
  localStorage.removeItem('coorin-user');
} catch {
  // Almacenamiento no disponible.
}

export const useUserStore = create(
  persist(
    (set) => ({
      // Inicializar desde sessionStorage si existe
      user: sinSecretos(JSON.parse(sessionStorage.getItem('userData') || 'null')),
      isAuthenticated: !!JSON.parse(sessionStorage.getItem('userData') || 'null'),
      setUser: (rawUser) => {
        const user = sinSecretos(rawUser);
        try {
          sessionStorage.setItem('userData', JSON.stringify(user));
        } catch (e) {
          console.warn('No se pudo guardar userData en sessionStorage', e);
        }
        set({ user, isAuthenticated: !!user });
      },
      logout: () => {
        try {
          sessionStorage.removeItem('token');
          sessionStorage.removeItem('userData');
        } catch (e) {
          console.warn('No se pudo limpiar sessionStorage en logout', e);
        }
        set({ user: null, isAuthenticated: false });
        useCatalogStore.getState().clearCatalogs();
        useConsultationStore.getState().clearConsultas();
        useQualityReportStore.getState().clearReport();
        useAuditReportStore.getState().clearReport();
        useGoalsUploadStore.getState().clear();
      },
      
      clearUserData: () => {
        try {
          sessionStorage.removeItem('token');
          sessionStorage.removeItem('userData');
        } catch (e) {
          console.warn('No se pudo limpiar sessionStorage', e);
        }

        set({ user: null, isAuthenticated: false });
        useCatalogStore.getState().clearCatalogs();
        useConsultationStore.getState().clearConsultas();
        useQualityReportStore.getState().clearReport();
        useAuditReportStore.getState().clearReport();
        useGoalsUploadStore.getState().clear();
      }
    }),
    {
      name: 'coorin-user', // clave en sessionStorage (se borra al cerrar la pestaña)
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ user: sinSecretos(state.user), isAuthenticated: state.isAuthenticated }),
    },
  ),
);

export const useWalletProductStore = create((set) => ({
  walletProducts: null,
  isLoading: false,
  error: null,

  // Acción mejorada que se puede llamar desde cualquier componente
  loadWalletProducts: async () => {
    // Preferir sessionStorage (persistir en recarga, limpiar al cerrar pestaña),
    // pero mantener fallback a localStorage por compatibilidad.
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    if (!token) {
      set({ 
        error: "No se puede cargar: Usuario no autenticado.",
        isLoading: false 
      });
      return null;
    } 
    set({ isLoading: true, error: null });   
    try {
      const result = await getWalletProduct();
      set({ 
        walletProducts: result, 
        isLoading: false, 
        error: null 
      });
      return result;
    } catch (err) {
      const errorMessage = err.message || "Error al cargar carteras y productos.";
      set({ 
        error: errorMessage, 
        isLoading: false,
        walletProducts: null 
      });
      throw err;
    }
  },

  setWalletProducts: (data) => set({ 
    walletProducts: data, 
    isLoading: false, 
    error: null 
  }),

  setLoading: () => set({ 
    isLoading: true, 
    error: null 
  }),
  
  setError: (errorMessage) => set({ 
    error: errorMessage, 
    isLoading: false,
    walletProducts: null 
  }),

  clearWalletProducts: () => set({ 
    walletProducts: null, 
    isLoading: false, 
    error: null 
  }),
}));


