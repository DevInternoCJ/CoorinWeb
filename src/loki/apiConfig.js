// services/apiConfig.js
import axios from 'axios';
import { expireSession, getToken } from '../services/auth/session';
import { registrarErrorPeticion, registrarErrorRespuesta } from '../services/logs/LogErrorService';
import { limpiarRespuesta, normalizarError } from '../utils/mensajeError';

const API_URL = import.meta.env.VITE_API_URL;

const api = axios.create({
  baseURL: API_URL,
  // No establecer 'Content-Type' global aquí: dejar que axios
  // determine el Content-Type por petición (JSON vs FormData).
  headers: {},
});

// Interceptores
api.interceptors.request.use(
  config => {
    // Si la URL es la de login, no añadas el token
    if (config.url !== '/Auth/login') {
        const token = getToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
    }
    return config;
  },
  error => {
    return Promise.reject(error);
  }
);

// Un 401 en una petición autenticada significa que el token ya no es válido.
api.interceptors.response.use(
  response => {
    registrarErrorRespuesta(response);
    const { data } = response;
    const fallo = (data?.esError ?? data?.EsError) === true
      || (data?.exito ?? data?.Exito ?? data?.success ?? data?.Success) === false;
    if (fallo) limpiarRespuesta(response);
    return response;
  },
  async error => {
    registrarErrorPeticion(error);
    // El log ya guardó el detalle técnico; a partir de aquí solo viaja un mensaje legible.
    await normalizarError(error);
    const sentAuth = error.config?.headers?.Authorization;
    // Si el token se renovó con la petición en curso, la sesión sigue viva.
    if (error.response?.status === 401 && sentAuth === `Bearer ${getToken()}`) {
      expireSession();
    }
    return Promise.reject(error);
  }
);

export default api;
