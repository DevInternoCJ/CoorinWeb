import api from "../../loki/apiConfig";

export const getQualityReport = async () => {
  const response = await api.get("/reportes/calidad/consultar");
  return response.data;
};

export const downloadQualityReport = async () => {
  const response = await api.get("/reportes/calidad/exportar", {
    responseType: "blob",
  });

  return {
    blob: response.data,
    fileName: response.headers?.["content-disposition"]?.match(/filename\*?=(?:UTF-8''|"?)([^";]+)/i)?.[1]
      ?? `MonitoreosCalidad_${new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14)}.xlsx`,
  };
};

export default downloadQualityReport;
