import * as XLSX from "xlsx";

const vacia = (celda) => celda === undefined || celda === null || String(celda).trim() === "";

/** Mensaje si el archivo no es un Excel que NORI pueda leer. */
export const validarExcel = (file) => (/\.xlsx?$/i.test(file.name) ? "" : "Selecciona un archivo Excel (.xlsx o .xls).");

/** Filas con datos de una hoja, cada una con su número de fila en Excel. */
export const filasNumeradas = (hoja, opciones) => {
    if (!hoja?.["!ref"]) return [];
    const inicio = XLSX.utils.decode_range(hoja["!ref"]).s.r + 1;
    return XLSX.utils.sheet_to_json(hoja, { ...opciones, header: 1, blankrows: true })
        .map((fila, i) => ({ fila, numero: inicio + i }))
        .filter(({ fila }) => fila.some((celda) => !vacia(celda)));
};

/** Encabezados y filas de la primera hoja; `numeros` es la fila de Excel de cada registro. NORI toma las columnas por posición, no por nombre. */
export const leerExcel = async (file, opciones = {}) => {
    const libro = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const hoja = libro.Sheets[libro.SheetNames[0]];
    const conDatos = filasNumeradas(hoja, { raw: false, ...opciones });
    const [{ fila: primera } = { fila: [] }, ...registros] = conDatos;
    const filas = registros.map(({ fila }) => fila);
    const numeros = registros.map(({ numero }) => numero);
    // Se ignoran las columnas del final sin encabezado ni datos.
    const total = [primera, ...filas].reduce((max, fila) => Math.max(max, fila.findLastIndex((celda) => !vacia(celda)) + 1), 0);
    const encabezados = Array.from({ length: total }, (_, i) => String(primera[i] ?? "").trim());
    return { encabezados, filas, numeros };
};

/** Filas para la vista previa; los nombres repetidos o vacíos se completan para no perder columnas. */
export const filasParaTabla = ({ encabezados, filas }, nombres = encabezados) => {
    const usados = new Set();
    const columnas = encabezados.map((encabezado, i) => {
        let nombre = nombres[i] || encabezado || `Columna ${i + 1}`;
        if (usados.has(nombre)) nombre = `${nombre} (${i + 1})`;
        usados.add(nombre);
        return nombre;
    });
    return filas.map((fila) => Object.fromEntries(columnas.map((columna, i) => [columna, fila[i] ?? ""])));
};
