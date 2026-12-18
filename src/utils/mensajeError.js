// Traduce cualquier error a un mensaje para el usuario. El detalle técnico se conserva
// en LogErrorService; aquí solo se decide qué texto puede verse en pantalla.

const CLAVES_MENSAJE = ["error", "Error", "mensaje", "Mensaje", "message", "Message", "detail", "title"];
const MAX_LARGO = 240;

// Textos de axios, .NET, SQL o JavaScript que no le sirven al usuario.
const TECNICO = new RegExp([
    "status code \\d", "network error", "time-?out", "\\bECONN", "\\bERR_", "exception", "\\bsql\\b", "stack ?trace",
    "request failed", "unexpected (token|end)", "internal server", "bad request", "object reference", "one or more validation",
    "invalid (column|object|cast)", "conversion failed", "string or binary", "could not be", "the \\S+ field is required",
    "cannot (read|convert|open|insert)", "is not (a function|defined|valid|iterable)", "undefined", "\\bJSON\\b", "\\bNaN\\b",
    "(http|error|c[oó]digo|status|estatus)\\s*:?\\s*[45]\\d\\d\\b", "<\\/?[a-z!][^>]*>", "^\\s*[[{]", "\\n\\s+at ",
    "not found", "unauthorized", "forbidden",
].join("|"), "i");

const MENSAJES_ESTATUS = {
    400: "Revisa los datos capturados e intenta de nuevo.",
    404: "No se encontró la información solicitada.",
    409: "La información ya existe o cambió. Actualiza e intenta de nuevo.",
    413: "El archivo es demasiado grande.",
    422: "Revisa los datos capturados e intenta de nuevo.",
    429: "Hay demasiadas solicitudes. Espera un momento e intenta de nuevo.",
};

const esObjeto = (valor) => valor !== null && typeof valor === "object";
const esBinario = (valor) => valor instanceof Blob || valor instanceof ArrayBuffer;

/** Devuelve el texto si puede mostrarse; cadena vacía si es técnico. */
export const textoSeguro = (texto) => {
    const limpio = typeof texto === "string" ? texto.trim() : "";
    return limpio && limpio.length <= MAX_LARGO && !TECNICO.test(limpio) ? limpio : "";
};

const mensajeDeDatos = (data) => {
    if (typeof data === "string") return textoSeguro(data);
    if (!esObjeto(data) || esBinario(data)) return "";
    for (const clave of CLAVES_MENSAJE) {
        const texto = textoSeguro(data[clave]);
        if (texto) return texto;
    }
    return "";
};

export const esCancelacion = (error) =>
    error?.code === "ERR_CANCELED" || error?.name === "AbortError" || error?.name === "CanceledError";

/**
 * Mensaje para el usuario, en este orden: el que envió el servidor si es legible, la causa
 * conocida (sin red, sesión, permisos), `respaldo` y, por último, uno según el estatus.
 */
export const obtenerMensajeError = (error, respaldo = "") => {
    const response = error?.response;
    if (!response && !error?.isAxiosError) {
        return textoSeguro(typeof error === "string" ? error : error?.message)
            || respaldo
            || "Ocurrió un error inesperado. Intenta de nuevo.";
    }

    const delServidor = textoSeguro(error.mensajeServidor) || mensajeDeDatos(response?.data);
    if (delServidor) return delServidor;
    if (!response) {
        return ["ECONNABORTED", "ETIMEDOUT"].includes(error.code)
            ? "El servidor tardó demasiado en responder. Intenta de nuevo."
            : "No hay conexión con el servidor. Revisa tu red o VPN e intenta de nuevo.";
    }
    if (response.status === 401) return "Tu sesión terminó. Inicia sesión nuevamente.";
    if (response.status === 403) return "No tienes permiso para realizar esta acción.";
    return respaldo
        || MENSAJES_ESTATUS[response.status]
        || "El servidor no pudo completar la operación. Intenta más tarde.";
};

/** Quita de una respuesta los mensajes técnicos para que ninguna vista llegue a pintarlos. */
export const limpiarRespuesta = (response) => {
    const data = response?.data;
    if (typeof data === "string") {
        if (!textoSeguro(data)) response.data = "";
        return;
    }
    if (!esObjeto(data) || Array.isArray(data) || esBinario(data)) return;
    for (const clave of CLAVES_MENSAJE) {
        if (typeof data[clave] === "string" && !textoSeguro(data[clave])) delete data[clave];
    }
};

/** Normaliza un error de axios. Debe llamarse después de registrarlo en el log. */
export const normalizarError = async (error) => {
    try {
        if (esCancelacion(error)) return error;
        const data = error.response?.data;
        // Las descargas reciben también sus errores como binario.
        if (esBinario(data)) {
            const texto = await new Blob([data]).text();
            try {
                error.mensajeServidor = mensajeDeDatos(JSON.parse(texto));
            } catch {
                error.mensajeServidor = textoSeguro(texto);
            }
        } else {
            limpiarRespuesta(error.response);
        }
        error.message = obtenerMensajeError(error);
    } catch {
        // Un fallo al traducir no debe ocultar el error original.
    }
    return error;
};
