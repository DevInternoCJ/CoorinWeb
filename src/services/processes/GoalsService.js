import api from "../../loki/apiConfig";

const ensureAuthenticated = () => {
  const token = sessionStorage.getItem("token") || localStorage.getItem("token");
  if (!token) throw new Error("La sesión terminó. Inicia sesión nuevamente.");
};

const GoalsService = {
  async getDatePolicy(usuario) {
    ensureAuthenticated();
    const response = await api.get("/ProcesosMetas/bloqueo%20-%20irene", {
      params: { usuario },
    });
    return response.data;
  },

  async uploadGoals({ archivo, fechaMeta }) {
    ensureAuthenticated();
    const formData = new FormData();
    formData.append("Archivo", archivo);
    formData.append("FechaMeta", `${fechaMeta}T00:00:00`);
    const response = await api.post("/ProcesosMetas/cargar-metas", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },
};

export default GoalsService;
