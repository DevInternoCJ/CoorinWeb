import api from "../../loki/apiConfig";
import { clearAuth, getToken } from "../mark/orochi/LokiServices";

const getErrorMessage = (error) => {
  const data = error?.response?.data;
  if (typeof data === "string") return data;
  return data?.message ?? data?.error ?? data?.mensaje ?? error?.message;
};

export const uploadVicidialAttempts = async ({ idCartera, idEjecutivo, archivo }) => {
  if (!getToken()) throw new Error("No hay sesión activa. Inicia sesión nuevamente.");

  const formData = new FormData();
  formData.append("Archivo", archivo);
  formData.append("IdCartera", String(idCartera));
  formData.append("IdEjecutivo", String(idEjecutivo));

  try {
    const response = await api.post("/Gestiones/cargar-intentos-vicidial", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  } catch (error) {
    if ([401, 403].includes(error.response?.status)) clearAuth();
    const message = getErrorMessage(error);
    if (message) error.message = message;
    throw error;
  }
};
