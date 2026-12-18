import api from "../../loki/apiConfig";
import { clearAuth, getToken } from "../mark/orochi/LokiServices";

const request = async (config) => {
  if (!getToken()) throw new Error("No hay token de autenticación disponible.");
  try {
    const response = await api.request(config);
    return response;
  } catch (error) {
    // Un 403 es falta de permiso (p. ej. jerarquía), no una sesión inválida.
    if (error.response?.status === 401) clearAuth();
    throw error;
  }
};

export const VisitService = {
  async buscarCuenta(params) {
    const response = await request({
      method: "GET",
      url: "/procesos/visitas/captura/buscar-cuenta",
      params,
    });
    return response.data;
  },

  async guardar(payload) {
    const response = await request({
      method: "POST",
      url: "/procesos/visitas/captura/guardar",
      data: payload,
    });
    return response.data;
  },

  // Contrato NORI: CargaVisitasRequestDto { IdCartera, UsarComplemento, ArchivoExcel }.
  async cargar({ idCartera, archivo, complemento = false }) {
    const formData = new FormData();
    formData.append("idCartera", String(idCartera));
    formData.append("usarComplemento", String(Boolean(complemento)));
    formData.append("archivoExcel", archivo);
    const response = await request({
      method: "POST",
      url: "/procesos/visitas/carga",
      data: formData,
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response;
  },

  // Contrato NORI: ConsultaVisitasRequestDto { IdCartera, IdConsulta, FechaDesde, FechaHasta, IncluirComplemento }.
  async consultar({ idCartera, idConsulta, fechaInicio, fechaFin, complemento = false }) {
    const response = await request({
      method: "POST",
      url: "/procesos/visitas/consulta",
      data: {
        idCartera,
        idConsulta,
        fechaDesde: fechaInicio,
        fechaHasta: fechaFin,
        incluirComplemento: Boolean(complemento),
      },
      responseType: "blob",
    });
    return response;
  },

  async buscarCorreccion(params) {
    const response = await request({
      method: "GET",
      url: "/procesos/visitas/corregir/buscar",
      params,
    });
    return response.data;
  },

  async editarCorreccion(payload) {
    const response = await request({
      method: "PUT",
      url: "/procesos/visitas/corregir/editar",
      data: payload,
    });
    return response.data;
  },

  // Contrato NORI: EliminarVisitasRequestDto { IdCartera, ArchivoExcel }.
  async eliminar({ idCartera, archivo }) {
    const formData = new FormData();
    formData.append("idCartera", String(idCartera));
    formData.append("archivoExcel", archivo);
    const response = await request({
      method: "POST",
      url: "/procesos/visitas/eliminar",
      data: formData,
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },
};

export default VisitService;
