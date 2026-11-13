import api from "../../loki/apiConfig";

export const getAuditReport = async (filters) => {
  const response = await api.post("/Auditoria/consulta-auditoria", filters);
  return response.data;
};

export default getAuditReport;
