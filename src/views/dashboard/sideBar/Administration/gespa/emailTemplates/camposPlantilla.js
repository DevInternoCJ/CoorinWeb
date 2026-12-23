/** Valor de un campo como texto. NORI envía los nulos como un objeto vacío. */
export const valorCampo = (valor, nombre) => {
    if (valor === null || valor === undefined || typeof valor === "object") return "";
    // Legacy (Funciones.ReemplazaInfo): de la cuenta solo se muestran los últimos 4 dígitos.
    if (nombre.toLowerCase() === "idcuenta") return String(valor).trim().slice(-4);
    if (nombre === "Saldo" && typeof valor === "number") {
        return valor.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
    }
    return String(valor).trim();
};

/**
 * Separa el mensaje en texto y campos con su valor. Un campo desconocido se deja como texto.
 * @returns {Array<{texto: string, esCampo: boolean}>}
 */
export const separarMensaje = (mensaje, valores) => {
    const porNombre = new Map(Object.entries(valores).map(([nombre, valor]) => [nombre.toLowerCase(), valorCampo(valor, nombre)]));
    return mensaje.split(/(\[[^[\]]+\])/).map((texto) => {
        const nombre = /^\[(.+)\]$/.exec(texto)?.[1].toLowerCase();
        return nombre && porNombre.has(nombre)
            ? { texto: porNombre.get(nombre), esCampo: true }
            : { texto, esCampo: false };
    });
};
