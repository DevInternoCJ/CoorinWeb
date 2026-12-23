import { esMonto, esPorcentaje } from "./columnasResultado.js";
import { crearZip } from "./zipPorPartes.js";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006";
const TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml";
// El mismo estilo que NORI (ClosedXML) aplica al detalle de Consulta de cuentas.
const TABLE_STYLE = "TableStyleMedium2";
// Filas que se miden para calcular el ancho de cada columna.
const WIDTH_SAMPLE = 1000;
// Excel admite 1,048,576 filas por hoja: se descuentan el encabezado y la fila de totales.
const MAX_FILAS_HOJA = 1048574;
const MAX_TEXTO_CELDA = 32767;
// Tiempo de trabajo continuo antes de devolver el control a la pantalla.
const PAUSA_MS = 12;
const FILAS_POR_BLOQUE = 250;

// Formatos de celda, en el orden de cellXfs.
const FORMATO = { general: 0, monto: 1, porcentaje: 2, fecha: 3 };
const ESTILOS = `${XML}<styleSheet xmlns="${NS}"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.00&quot;%&quot;"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts>`
  + '<fonts count="1"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>'
  + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
  + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + `<cellXfs count="4">${[0, 4, 164, 165].map((id) => `<xf numFmtId="${id}" fontId="0" fillId="0" borderId="0" xfId="0"${id ? ' applyNumberFormat="1"' : ""}/>`).join("")}</cellXfs>`
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "\r": "&#13;" };
// Los caracteres de control no son válidos en XML y harían que Excel marque el archivo como dañado.
// eslint-disable-next-line no-control-regex
const NO_VALIDOS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;
const escapeXml = (text) => String(text).replace(NO_VALIDOS, "").replace(/[&<>"\r]/g, (caracter) => ESCAPES[caracter]);
// En una referencia de tabla estos caracteres se anteponen con apóstrofo.
const escapeReference = (name) => name.replace(/[[\]#'@]/g, "'$&");

const letraColumna = (indice) => {
  let letra = "";
  for (let n = indice + 1; n > 0; n = Math.floor((n - 1) / 26)) letra = String.fromCharCode(65 + ((n - 1) % 26)) + letra;
  return letra;
};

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

// Número de serie de Excel, calculado en UTC para que la zona horaria no mueva el día.
const serieFecha = (value) => {
  if (value.length !== 19 || !value.endsWith("T00:00:00")) return null;
  const date = /^(\d{4})-(\d{2})-(\d{2})T/.exec(value);
  // Excel no representa fechas anteriores a 1900: esas se conservan como texto.
  return date && date[1] >= 1901 ? Date.UTC(date[1], date[2] - 1, date[3]) / 86400000 + 25569 : null;
};

const celda = (referencia, formato, value, formula = "") => {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return `<c r="${referencia}"${formato ? ` s="${formato}"` : ""}>${formula}<v>${value}</v></c>`;
  if (typeof value === "boolean") return `<c r="${referencia}" t="b"><v>${value ? 1 : 0}</v></c>`;
  const texto = typeof value === "object" ? JSON.stringify(value) : String(value);
  const fecha = serieFecha(texto);
  if (fecha !== null) return `<c r="${referencia}" s="${FORMATO.fecha}"><v>${fecha}</v></c>`;
  return `<c r="${referencia}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(texto.slice(0, MAX_TEXTO_CELDA))}</t></is></c>`;
};

const largoVisible = (key, value) => {
  if (value === null || value === undefined) return 0;
  if (typeof value === "boolean") return 12; // Excel muestra VERDADERO o FALSO
  if (typeof value === "number" && (esMonto(key) || esPorcentaje(key))) {
    const entero = Math.trunc(Math.abs(value)).toString().length;
    return entero + Math.floor((entero - 1) / 3) + 4;
  }
  const texto = typeof value === "object" ? JSON.stringify(value) : String(value);
  return texto.endsWith("T00:00:00") ? 10 : texto.length;
};

// A diferencia de setTimeout, no se frena cuando la pestaña queda en segundo plano.
const cederPantalla = () => new Promise((resolve) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    resolve();
  };
  port2.postMessage(null);
});

/**
 * Crea un libro con los datos en una tabla de Excel: encabezado de color, filas alternadas y filtros.
 * Escribe la hoja por bloques para admitir cientos de miles de filas sin congelar la pantalla; si no
 * caben en una hoja, continúa en otra.
 * @param {Array<object>} rows - Registros a exportar
 * @param {object} options
 * @param {string} [options.sheetName]
 * @param {boolean} [options.hasTotals] - Si la última fila contiene los totales
 * @param {"sum"|"average"} [options.totalFunction] - Cómo recalcula Excel la fila final al filtrar
 * @param {boolean} [options.averagePercentages] - Promedia las columnas de porcentaje aunque el resto se sume
 * @param {string} [options.totalLabel]
 * @param {(avance: number) => void} [options.onProgress] - Recibe el avance de 0 a 1
 * @param {number} [options.maxFilasHoja]
 * @returns {Promise<Blob>}
 */
export const crearExcelConTabla = async (rows, { sheetName = "Datos", hasTotals = false, totalFunction = "sum", averagePercentages = false, totalLabel = "Total", onProgress, maxFilasHoja = MAX_FILAS_HOJA } = {}) => {
  // SUBTOTAL 109 = suma, 101 = promedio; ambos ignoran filas ocultas por el filtro.
  const functionFor = (key) => (averagePercentages && esPorcentaje(key) ? "average" : totalFunction);
  const subtotalCode = (key) => (functionFor(key) === "average" ? 101 : 109);
  const keys = Object.keys(rows[0]);
  const headers = uniqueHeaders(keys);
  const letras = keys.map((_, index) => letraColumna(index));
  const formatos = keys.map((key) => (esPorcentaje(key) ? FORMATO.porcentaje : esMonto(key) ? FORMATO.monto : FORMATO.general));
  const totals = hasTotals && rows.length > 1 ? rows.at(-1) : null;
  const totalDatos = totals ? rows.length - 1 : rows.length;
  const labelIndex = totals ? keys.findIndex((key) => typeof totals[key] !== "number") : -1;
  const hojas = Math.ceil(totalDatos / maxFilasHoja);
  // Repartidos en varias hojas, la fila final conserva los valores de NORI: ninguna tabla tiene todos los datos.
  const totalesConFormula = totals && hojas === 1;

  const muestra = rows.slice(0, Math.min(WIDTH_SAMPLE, totalDatos));
  if (totals) muestra.push(totals);
  const columnas = keys.map((key, index) => {
    const ancho = muestra.reduce((max, row) => Math.max(max, largoVisible(key, row[key])), headers[index].length + 3); // espacio para el botón de filtro
    return `<col min="${index + 1}" max="${index + 1}" width="${Math.min(ancho + 2, 60)}" customWidth="1"/>`;
  }).join("");

  const zip = crearZip();
  let ultimaPausa = performance.now();

  for (let hoja = 0; hoja < hojas; hoja++) {
    const numero = hoja + 1;
    const desde = hoja * maxFilasHoja;
    const hasta = Math.min(desde + maxFilasHoja, totalDatos);
    const lastDataRow = hasta - desde + 1;
    const conTotales = totals && numero === hojas;
    const lastRow = lastDataRow + (conTotales ? 1 : 0);
    const lastTableRow = totalesConFormula ? lastRow : lastDataRow;
    const lastColumn = letras.at(-1);

    const archivo = zip.abrir(`xl/worksheets/sheet${numero}.xml`);
    await archivo.escribir(`${XML}<worksheet xmlns="${NS}" xmlns:r="${REL}"><dimension ref="A1:${lastColumn}${lastRow}"/><cols>${columnas}</cols><sheetData>`
      + `<row r="1">${letras.map((letra, index) => `<c r="${letra}1" t="s"><v>${index}</v></c>`).join("")}</row>`);

    for (let inicio = desde; inicio < hasta; inicio += FILAS_POR_BLOQUE) {
      const fin = Math.min(inicio + FILAS_POR_BLOQUE, hasta);
      let bloque = "";
      for (let i = inicio; i < fin; i++) {
        const fila = i - desde + 2;
        const row = rows[i];
        bloque += `<row r="${fila}">`;
        for (let c = 0; c < keys.length; c++) bloque += celda(letras[c] + fila, formatos[c], row[keys[c]]);
        bloque += "</row>";
      }
      await archivo.escribir(bloque);
      if (performance.now() - ultimaPausa > PAUSA_MS) {
        onProgress?.(fin / totalDatos);
        await cederPantalla();
        ultimaPausa = performance.now();
      }
    }

    if (conTotales) {
      // SUBTOTAL da el mismo total que NORI y se recalcula al filtrar la tabla.
      await archivo.escribir(`<row r="${lastRow}">${keys.map((key, index) => {
        const referencia = letras[index] + lastRow;
        if (index === labelIndex) return celda(referencia, 0, totalLabel);
        // Texto de la fila final (p. ej. tiempos promedio de Ejecutivos) se conserva sin fórmula.
        const formula = totalesConFormula ? `<f>${escapeXml(`SUBTOTAL(${subtotalCode(key)},Table1[${escapeReference(headers[index])}])`)}</f>` : "";
        return celda(referencia, formatos[index], totals[key], formula);
      }).join("")}</row>`);
    }
    await archivo.escribir('</sheetData><tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>');
    await archivo.cerrar();

    const tableColumns = headers.map((name, index) => {
      const total = !totalesConFormula ? "" : index === labelIndex ? ` totalsRowLabel="${escapeXml(totalLabel)}"` : typeof totals[keys[index]] === "number" ? ` totalsRowFunction="${functionFor(keys[index])}"` : "";
      return `<tableColumn id="${index + 1}" name="${escapeXml(name)}"${total}/>`;
    }).join("");
    await zip.agregar(`xl/tables/table${numero}.xml`, `${XML}<table xmlns="${NS}" id="${numero}" name="Table${numero}" displayName="Table${numero}" ref="A1:${lastColumn}${lastTableRow}" ${totalesConFormula ? 'totalsRowCount="1"' : 'totalsRowShown="0"'}>`
      + `<autoFilter ref="A1:${lastColumn}${lastDataRow}"/><tableColumns count="${headers.length}">${tableColumns}</tableColumns>`
      + `<tableStyleInfo name="${TABLE_STYLE}" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`);
    await zip.agregar(`xl/worksheets/_rels/sheet${numero}.xml.rels`, `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/table" Target="../tables/table${numero}.xml"/></Relationships>`);
  }

  const numeros = Array.from({ length: hojas }, (_, index) => index + 1);
  const nombreHoja = (numero) => (numero === 1 ? sheetName : `${sheetName.slice(0, 27)} ${numero}`);
  // Excel exige que los encabezados de una tabla sean textos compartidos con el mismo nombre que sus columnas.
  await zip.agregar("xl/sharedStrings.xml", `${XML}<sst xmlns="${NS}" count="${headers.length * hojas}" uniqueCount="${headers.length}">${headers.map((name) => `<si><t xml:space="preserve">${escapeXml(name)}</t></si>`).join("")}</sst>`);
  await zip.agregar("xl/styles.xml", ESTILOS);
  await zip.agregar("xl/workbook.xml", `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${numeros.map((n) => `<sheet name="${escapeXml(nombreHoja(n))}" sheetId="${n}" r:id="rId${n}"/>`).join("")}</sheets></workbook>`);
  await zip.agregar("xl/_rels/workbook.xml.rels", `${XML}<Relationships xmlns="${PKG}/relationships">${numeros.map((n) => `<Relationship Id="rId${n}" Type="${REL}/worksheet" Target="worksheets/sheet${n}.xml"/>`).join("")}`
    + `<Relationship Id="rId${hojas + 1}" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId${hojas + 2}" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`);
  await zip.agregar("_rels/.rels", `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  await zip.agregar("[Content_Types].xml", `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
    + `<Override PartName="/xl/workbook.xml" ContentType="${TIPO}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TIPO}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${TIPO}.sharedStrings+xml"/>`
    + `${numeros.map((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${TIPO}.worksheet+xml"/><Override PartName="/xl/tables/table${n}.xml" ContentType="${TIPO}.table+xml"/>`).join("")}</Types>`);

  onProgress?.(1);
  return zip.terminar(XLSX_MIME);
};
