import * as XLSX from "xlsx";

/**
 * NORI lee Excel con ClosedXML, que no abre el formato .xls anterior.
 * Convierte ese archivo a .xlsx antes de enviarlo; los demás se devuelven sin cambios.
 * @param {File} archivo
 * @returns {Promise<File>}
 */
export const comoXlsx = async (archivo) => {
    if (!/\.xls$/i.test(archivo.name)) return archivo;
    // cellNF conserva el formato de fecha y hora de cada celda.
    const libro = XLSX.read(await archivo.arrayBuffer(), { type: "array", cellNF: true });
    const contenido = XLSX.write(libro, { type: "array", bookType: "xlsx" });
    return new File([contenido], archivo.name.replace(/\.xls$/i, ".xlsx"), {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
};

export default comoXlsx;
