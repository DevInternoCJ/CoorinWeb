import { descargarBlob } from "./exportarExcel";
import { crearZip } from "./zipPorPartes";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006";
const TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml";

// cellXfs: 0 general, 1 texto y 2 encabezado.
const ESTILOS = `${XML}<styleSheet xmlns="${NS}">`
    + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>'
    + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
    + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>'
    + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escapar = (texto) => String(texto).replace(/[&<>"]/g, (caracter) => ESCAPES[caracter]);

const letraColumna = (indice) => {
    let letra = "";
    for (let n = indice + 1; n > 0; n = Math.floor((n - 1) / 26)) letra = String.fromCharCode(65 + ((n - 1) % 26)) + letra;
    return letra;
};

/**
 * Libro con una sola fila de encabezados. El formato de texto se aplica a la columna y no a celdas
 * vacías: NORI podría leer esas celdas como registros en blanco.
 * @param {Array<{ nombre: string, texto?: boolean }>} columnas
 * @returns {Promise<Blob>}
 */
export const crearPlantilla = async (columnas) => {
    const zip = crearZip();
    const cols = columnas.map(({ nombre, texto }, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(nombre.length + 4, 14)}"${texto ? ' style="1"' : ""} customWidth="1"/>`).join("");
    const celdas = columnas.map(({ nombre }, i) => `<c r="${letraColumna(i)}1" s="2" t="inlineStr"><is><t>${escapar(nombre)}</t></is></c>`).join("");

    await zip.agregar("xl/worksheets/sheet1.xml", `${XML}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData><row r="1">${celdas}</row></sheetData></worksheet>`);
    await zip.agregar("xl/styles.xml", ESTILOS);
    await zip.agregar("xl/workbook.xml", `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets><sheet name="Plantilla" sheetId="1" r:id="rId1"/></sheets></workbook>`);
    await zip.agregar("xl/_rels/workbook.xml.rels", `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`);
    await zip.agregar("_rels/.rels", `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    await zip.agregar("[Content_Types].xml", `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
        + `<Override PartName="/xl/workbook.xml" ContentType="${TIPO}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TIPO}.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TIPO}.worksheet+xml"/></Types>`);
    return zip.terminar(XLSX_MIME);
};

export const descargarPlantilla = async (columnas, nombre) => descargarBlob(await crearPlantilla(columnas), `plantilla_${nombre}.xlsx`);
