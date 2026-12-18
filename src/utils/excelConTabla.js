import * as XLSX from "xlsx";
import { esMonto, esPorcentaje } from "./columnasResultado";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const TABLE_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml";
// El mismo estilo que NORI (ClosedXML) aplica al detalle de Consulta de cuentas.
const TABLE_STYLE = "TableStyleMedium2";
// Filas que se miden para calcular el ancho de cada columna.
const WIDTH_SAMPLE = 1000;

const escapeXml = (text) => String(text)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// En una referencia de tabla estos caracteres se anteponen con apóstrofo.
const escapeReference = (name) => name.replace(/[[\]#'@]/g, "'$&");

// Excel exige nombres de columna únicos sin distinguir mayúsculas.
const uniqueHeaders = (keys) => {
  const used = new Set();
  return keys.map((key, index) => {
    const base = key.trim() || `Columna${index + 1}`;
    let name = base;
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base} ${i}`;
    used.add(name.toLowerCase());
    return name;
  });
};

const toCell = (key, value) => {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    if (esPorcentaje(key)) return { t: "n", v: value, z: '0.00"%"' };
    return esMonto(key) ? { t: "n", v: value, z: "#,##0.00" } : { t: "n", v: value };
  }
  if (typeof value === "boolean") return { t: "b", v: value };
  const date = /^(\d{4})-(\d{2})-(\d{2})T00:00:00$/.exec(value);
  // Número de serie de Excel, calculado en UTC para que la zona horaria no mueva el día.
  if (date) return { t: "n", v: Date.UTC(date[1], date[2] - 1, date[3]) / 86400000 + 25569, z: "dd/mm/yyyy" };
  return { t: "s", v: typeof value === "object" ? JSON.stringify(value) : String(value) };
};

/**
 * Crea un libro con los datos en una tabla de Excel: encabezado de color, filas alternadas y filtros.
 * @param {Array<object>} rows - Registros a exportar
 * @param {object} options
 * @param {string} [options.sheetName]
 * @param {boolean} [options.hasTotals] - Si la última fila contiene los totales
 * @param {"sum"|"average"} [options.totalFunction] - Cómo recalcula Excel la fila final al filtrar
 * @param {string} [options.totalLabel]
 * @returns {Blob}
 */
export const crearExcelConTabla = (rows, { sheetName = "Datos", hasTotals = false, totalFunction = "sum", totalLabel = "Total" } = {}) => {
  // SUBTOTAL 109 = suma, 101 = promedio; ambos ignoran filas ocultas por el filtro.
  const subtotalCode = totalFunction === "average" ? 101 : 109;
  const keys = Object.keys(rows[0]);
  const headers = uniqueHeaders(keys);
  const totals = hasTotals && rows.length > 1 ? rows.at(-1) : null;
  const data = totals ? rows.slice(0, -1) : rows;
  const labelIndex = totals ? keys.findIndex((key) => typeof totals[key] !== "number") : -1;

  const sheet = XLSX.utils.aoa_to_sheet([headers, ...data.map((row) => keys.map((key) => toCell(key, row[key])))]);
  const lastColumn = XLSX.utils.encode_col(keys.length - 1);
  const lastDataRow = data.length + 1;
  const lastRow = lastDataRow + (totals ? 1 : 0);

  if (totals) {
    // SUBTOTAL da el mismo total que NORI y se recalcula al filtrar la tabla.
    XLSX.utils.sheet_add_aoa(sheet, [keys.map((key, index) => {
      if (index === labelIndex) return totalLabel;
      return typeof totals[key] === "number"
        ? { ...toCell(key, totals[key]), f: `SUBTOTAL(${subtotalCode},Table1[${escapeReference(headers[index])}])` }
        // Texto de la fila final (p. ej. tiempos promedio de Ejecutivos) se conserva sin fórmula.
        : toCell(key, totals[key]);
    })], { origin: -1 });
  }

  sheet["!cols"] = keys.map((key, index) => {
    const widest = [...data.slice(0, WIDTH_SAMPLE), ...(totals ? [totals] : [])].reduce((max, row) => {
      const cell = toCell(key, row[key]);
      return cell ? Math.max(max, cell.z === "dd/mm/yyyy" ? 10 : XLSX.SSF.format(cell.z ?? "General", cell.v).length) : max;
    }, headers[index].length + 3); // espacio para el botón de filtro
    return { wch: Math.min(widest + 2, 60) };
  });

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, sheetName);

  // SheetJS no escribe tablas de Excel: se agregan sus partes al archivo ya generado.
  const zip = XLSX.CFB.read(new Uint8Array(XLSX.write(book, { bookType: "xlsx", type: "array", bookSST: true })), { type: "array" });
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const add = (path, content) => XLSX.CFB.utils.cfb_add(zip, path, encoder.encode(content));
  const insertBefore = (path, tag, content) => {
    const part = XLSX.CFB.find(zip, path);
    const text = decoder.decode(new Uint8Array(part.content));
    const position = text.lastIndexOf(tag);
    part.content = encoder.encode(text.slice(0, position) + content + text.slice(position));
    part.size = part.content.length;
  };

  const tableColumns = headers.map((name, index) => {
    const total = index === labelIndex ? ` totalsRowLabel="${escapeXml(totalLabel)}"` : totals && typeof totals[keys[index]] === "number" ? ` totalsRowFunction="${totalFunction}"` : "";
    return `<tableColumn id="${index + 1}" name="${escapeXml(name)}"${total}/>`;
  }).join("");
  add("/xl/tables/table1.xml", `${XML}<table xmlns="${NS}" id="1" name="Table1" displayName="Table1" ref="A1:${lastColumn}${lastRow}" ${totals ? 'totalsRowCount="1"' : 'totalsRowShown="0"'}>`
    + `<autoFilter ref="A1:${lastColumn}${lastDataRow}"/><tableColumns count="${headers.length}">${tableColumns}</tableColumns>`
    + `<tableStyleInfo name="${TABLE_STYLE}" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`);
  add("/xl/worksheets/_rels/sheet1.xml.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdTable1" Type="${REL}/table" Target="../tables/table1.xml"/></Relationships>`);
  insertBefore("/xl/worksheets/sheet1.xml", "</worksheet>", '<tableParts count="1"><tablePart r:id="rIdTable1"/></tableParts>');
  insertBefore("/[Content_Types].xml", "</Types>", `<Override PartName="/xl/tables/table1.xml" ContentType="${TABLE_TYPE}"/>`);

  return new Blob([new Uint8Array(XLSX.CFB.write(zip, { fileType: "zip", type: "array", compression: true }))], { type: XLSX_MIME });
};
