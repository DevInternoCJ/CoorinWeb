import api from "../../loki/apiConfig";

const unwrap = (response) => response?.data ?? response;

const CarteoService = {
  async buscarCuenta({ idCartera, cuentaOrExpediente, esExpediente }) {
    const response = await api.get("/procesos/carteo/buscar-cuenta", {
      params: { idCartera, cuentaOrExpediente, esExpediente },
    });
    return unwrap(response);
  },

  async guardarManual(payload) {
    const response = await api.post("/procesos/carteo/guardar-manual", payload);
    return unwrap(response);
  },

  async cargarMasivo({ idCartera, selector, archivoExcel }) {
    const formData = new FormData();
    formData.append("idCartera", String(idCartera));
    formData.append("selector", selector);
    formData.append("archivoExcel", archivoExcel);
    const response = await api.post("/procesos/carteo/carga-masiva", formData);
    return unwrap(response);
  },

  async consultar(payload) {
    const response = await api.post("/procesos/carteo/consultar", payload);
    return unwrap(response);
  },
};

export default CarteoService;
