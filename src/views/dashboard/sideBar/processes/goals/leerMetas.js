import * as XLSX from "xlsx";
import { FORMATOS } from "../../../../../config/formatosCarga";

const MAX_BYTES = 10 * 1024 * 1024;

export const COLUMNAS_METAS = FORMATOS.metas.columnas;

/** Mensaje si el archivo no se puede enviar a NORI, que solo acepta .xlsx. */
export const validarArchivo = (file) => {
    if (!/\.xlsx$/i.test(file.name)) return "Selecciona un archivo con formato .xlsx.";
    if (file.size > MAX_BYTES) return "El archivo no puede superar 10 MB.";
    return "";
};

export const leerMetas = async (file) => {
    const libro = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
    const hoja = libro.Sheets[libro.SheetNames[0]];
    const encabezados = (XLSX.utils.sheet_to_json(hoja, { header: 1, defval: "", blankrows: false })[0] ?? []).map((valor) => String(valor).trim());
    const rows = XLSX.utils.sheet_to_json(hoja, { defval: "", raw: false, blankrows: false });
    const faltantes = COLUMNAS_METAS.filter((columna) => !encabezados.includes(columna));
    const errores = [];
    if (faltantes.length) errores.push(`Faltan estos encabezados: ${faltantes.join(", ")}.`);
    if (!rows.length) errores.push("El archivo no tiene filas para cargar.");
    return { rows, errores };
};
