import { toast } from "sonner";
import { TIPOS_ERROR } from "../services/logs/LogErrorService";
import { avisarError } from "./avisarError";
import { crearExcelConTabla } from "./excelConTabla";

// A partir de estas filas el archivo tarda lo suficiente para mostrar el avance.
const FILAS_CON_AVANCE = 20000;

export const descargarBlob = (blob, nombre) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nombre;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revocar de inmediato puede cancelar la descarga en Firefox/Safari.
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
};

/**
 * Descarga el Excel que NORI ya generó.
 * @param {() => Promise<Blob>} obtener - Petición que devuelve el archivo
 * @returns {Promise<boolean>} Si se descargó
 */
export const descargarExcelServidor = async (obtener, { nombreArchivo, modulo }) => {
  const id = toast.loading("Descargando el Excel…");
  try {
    descargarBlob(await obtener(), nombreArchivo);
    toast.success("Excel descargado", { id });
    return true;
  } catch (error) {
    toast.dismiss(id);
    const mensaje = error?.response?.status === 404
      ? "El Excel ya no está disponible. Vuelve a consultar para generarlo."
      : "No se pudo descargar el Excel. Intenta con Exportar.";
    avisarError(mensaje, error, { modulo: `${modulo}: Excel`, tipo: TIPOS_ERROR.CONSULTA });
    return false;
  }
};

/**
 * Genera el Excel y lo descarga, con avance en los archivos grandes. Avisa los errores por su cuenta,
 * para no confundirlos con una falla de la consulta.
 * @returns {Promise<boolean>} Si se descargó
 */
export const exportarExcel = async (rows, { nombreArchivo, modulo, ...opciones }) => {
  const id = rows.length >= FILAS_CON_AVANCE ? toast.loading("Generando el Excel…") : null;
  let anterior = 0;
  const onProgress = id === null ? undefined : (avance) => {
    const porcentaje = Math.floor(avance * 100);
    if (porcentaje === anterior) return;
    anterior = porcentaje;
    toast.loading(`Generando el Excel… ${porcentaje}%`, { id });
  };
  try {
    descargarBlob(await crearExcelConTabla(rows, { ...opciones, onProgress }), nombreArchivo);
    if (id !== null) toast.success("Excel descargado", { id });
    return true;
  } catch (error) {
    if (id !== null) toast.dismiss(id);
    avisarError("No se pudo generar el Excel.", error, { modulo: `${modulo}: Excel`, tipo: TIPOS_ERROR.CONSULTA });
    return false;
  }
};
