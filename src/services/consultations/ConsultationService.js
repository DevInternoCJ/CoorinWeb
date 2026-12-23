import { postReportCampaign } from "../mark/orochi/LokiServices";
import { ACTIVE_SERVER } from "../../config/backend";
import api from "../../loki/apiConfig";

const unwrapData = (response) => response?.data ?? response;

const ensureAuthenticated = () => {
  const token = sessionStorage.getItem("token") || localStorage.getItem("token");
  if (!token) throw new Error("La sesión terminó. Inicia sesión nuevamente.");
};

/**
 * Fachada estable para consultas. Conserva la implementación Loki existente
 * mientras permite migrar los formularios sin acoplarlos al archivo legacy.
 */
const ConsultationService = {
  realizarBusqueda(payload) {
    // El backend de pruebas debe recibir siempre el servidor activo, aunque
    // un formulario antiguo conserve un valor de servidor en su payload.
    return postReportCampaign({ ...payload, servidor: ACTIVE_SERVER });
  },

  async realizarBusquedaGeneral(payload) {
    ensureAuthenticated();
    const response = await api.post("/Generales/busqueda-general", {
      ...payload,
      servidor: ACTIVE_SERVER,
    });
    return unwrapData(response);
  },

  async descargarExcelBusqueda(rutaDescarga) {
    ensureAuthenticated();
    const filename = new URL(rutaDescarga, window.location.origin).searchParams.get("filename");
    if (!/^(Cuentas|Generales)_[0-9a-fA-F]{32}\.xlsx$/.test(filename ?? "")) {
      throw new Error("La ruta de descarga del reporte no es válida.");
    }
    const response = await api.get("/Busquedas/download-excel", {
      params: { filename },
      responseType: "blob",
    });
    return response.data;
  },

  /** Devuelve un objeto con las filas de cada concepto: { Cuenta: [...], Gestiones: [...] }. */
  async consultarHistorico(filtros) {
    ensureAuthenticated();
    const response = await api.post("/Historico/individual", filtros);
    return unwrapData(response);
  },

  async consultarHistoricoArchivo({ archivo, ...filtros }) {
    ensureAuthenticated();
    const formData = new FormData();
    formData.append("Archivo", archivo);
    Object.entries(filtros).forEach(([campo, valor]) => {
      if (valor !== null && valor !== undefined) formData.append(campo, valor);
    });
    const response = await api.post("/Historico/archivo", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return unwrapData(response);
  },

  async listarConsultas(idCartera) {
    ensureAuthenticated();
    const response = await api.get("/Busquedas/consultas", { params: { idCartera } });
    return unwrapData(response);
  },

  async listarConsultasEjecutivo(idEjecutivo) {
    ensureAuthenticated();
    const id = Number(idEjecutivo);
    if (!Number.isInteger(id) || id <= 0) throw new Error("No se pudo identificar al ejecutivo.");
    const response = await api.get(`/info-ejecutivo/consultas/${id}`);
    return unwrapData(response);
  },

  async obtenerConsulta(idConsulta, idCartera) {
    ensureAuthenticated();
    const response = await api.get(`/Busquedas/consultas/${idConsulta}`, {
      params: { idCartera },
    });
    return unwrapData(response);
  },

  async guardarConsulta(payload) {
    ensureAuthenticated();
    const request = { ...payload };
    if (request.idEjecutivo == null && request.IdEjecutivo == null) request.idEjecutivo = 0;
    const response = await api.post("/Busquedas/guardar-consulta", request);
    const result = unwrapData(response);
    if (typeof result === "string" && /^(?:❌\s*)?error\s*:/i.test(result.trim())) {
      throw new Error(result.replace(/^(?:❌\s*)?error\s*:\s*/i, "").trim() || "No se pudo guardar la consulta.");
    }
    return result;
  },

  async cargarFilasTrabajo(payload) {
    ensureAuthenticated();
    const response = await api.post("/Busquedas/carga-filas-trabajo", payload);
    return unwrapData(response);
  },

  async cargarHerramientas(idCartera) {
    ensureAuthenticated();
    const response = await api.get("/Generales/carga-herramientas", { params: { idCartera } });
    return unwrapData(response);
  },

  async cargarMunicipios(idCartera) {
    ensureAuthenticated();
    const response = await api.get("/Generales/carga-municipios", { params: { idCartera } });
    return unwrapData(response);
  },

};

export default ConsultationService;
