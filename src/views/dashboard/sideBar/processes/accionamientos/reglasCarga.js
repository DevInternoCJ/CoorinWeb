import { hoyLocalIso } from "../../../../../utils/fechaLocal";

export const ACERCAMIENTOS_CARGA = { includeValues: [1604, 1605, 1606, 1607, 1608, 1609, 1614, 1618, 1619] };

const AMEX = 1;
const BLASTER = 1605;
const SMS = 1606;
const EMAIL = 1607;
const WHATSAPP = 1609;

const USUARIOS_AMEX = ["BELF", "ONDR", "VBRO", "SEJN", "FRMI", "PLCA", "LODR", "INTH", "RGMD", "OSGZ", "ROAC"];
const USUARIOS_180_DIAS = { 4: ["BELF", "ONDR", "VBRO", "HESA"], 47: ["BELF", "ONDR", "VBRO"] };

/** Primera fecha permitida según la cartera y el usuario; son los mismos límites que valida NORI. */
export const fechaMinimaCarga = (cartera, usuario = "") => {
    const id = Number(cartera);
    const nombre = String(usuario).trim().toUpperCase();
    let dias = 365;
    if (id === AMEX) dias = USUARIOS_AMEX.includes(nombre) ? 200 : nombre === "HAKI" ? 15 : 2;
    else if (USUARIOS_180_DIAS[id]) dias = USUARIOS_180_DIAS[id].includes(nombre) ? 180 : 0;
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - dias);
    return hoyLocalIso(fecha);
};

/** Solo la cartera 7 distingue el tipo de mensaje, en SMS y correo. */
export const admiteTipoMensaje = (cartera, acercamiento) => Number(cartera) === 7 && [SMS, EMAIL].includes(Number(acercamiento));

/** Amex no pide nombre ni descripción del paquete. */
export const requierePaquete = (cartera) => Number(cartera) !== AMEX;

/** Columnas del archivo, en el orden que espera NORI (CargaAccionamientosService). */
export const columnasCarga = (cartera, acercamiento, conTipoMensaje) => {
    const canal = Number(acercamiento);
    const amex = Number(cartera) === AMEX;
    if (conTipoMensaje && admiteTipoMensaje(cartera, acercamiento)) {
        return canal === SMS
            ? ["Expediente", "Mensaje", "Telefono", "TipoMensaje"]
            : ["Expediente", "CorreoElectrónico", "Asunto", "Mensaje", "TipoMensaje"];
    }
    if (amex && [BLASTER, SMS, 1618, 1619].includes(canal)) return ["Expediente", "Mensaje", "Telefono", "Hora", "Resultados"];
    if (canal === EMAIL) return ["Expediente", "CorreoElectrónico", "Asunto", "Mensaje", ...(amex ? ["Hora"] : []), "Resultados"];
    if ([BLASTER, SMS, WHATSAPP].includes(canal)) return ["Expediente", "Mensaje", "Telefono", "Resultados"];
    return ["Expediente", "Mensaje", "Resultados"];
};

export const revisarColumnas = ({ encabezados, filas }, columnas) => {
    const errores = [];
    // NORI admite una columna Resultados adicional al final.
    const conResultados = encabezados.length === columnas.length + 1 && encabezados.at(-1).toLowerCase() === "resultados";
    if (encabezados.length !== columnas.length && !conResultados) {
        errores.push(`El archivo tiene ${encabezados.length} columnas y se esperan ${columnas.length}, en este orden: ${columnas.join(", ")}.`);
    }
    if (!filas.length) errores.push("El archivo no tiene filas para cargar.");
    return errores;
};
