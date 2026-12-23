import api from "../../loki/apiConfig";

const enviar = async (ruta, archivo, datos) => {
    const formData = new FormData();
    formData.append("archivo", archivo);
    Object.entries(datos).forEach(([clave, valor]) => {
        if (valor !== undefined && valor !== null && valor !== "") formData.append(clave, String(valor));
    });
    const response = await api.post(`/gespa/cargas/${ruta}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
};

/** Cargas por archivo de Gespa. `ruta`: definicion, bloqueo, arrepentimientos o comentarios. */
export const GespaUploadService = {
    // NORI lee el archivo con el mismo código de la carga, sin modificar datos.
    validar: (ruta, archivo, datos) => enviar(ruta, archivo, { ...datos, soloValidar: true }),
    cargar: (ruta, archivo, datos) => enviar(ruta, archivo, datos),
};

export default GespaUploadService;
