// Equivalente web de DataBaseConn.LogError (legacy): conserva módulo, error, query,
// usuario e idEjecutivo de cada falla. No importa axios ni stores para que apiConfig
// pueda usarlo sin dependencias circulares.

const STORAGE_KEY = "coorin-log-error-v1";
const MAX_REGISTROS = 200;
const MAX_DIAS = 15;
const MAX_TEXTO = 2000;
const MAX_QUERY = 8000;
const VENTANA_REPETIDO_MS = 60 * 1000;

export const TIPOS_ERROR = {
    CONSULTA: "Consulta",
    SERVICIO: "Servicio",
    APLICACION: "Aplicación",
};

const MODULOS = [
    [/^\/busquedas\/realizar-busqueda/i, "Consulta de cuentas"],
    [/^\/busquedas\/download-excel/i, "Consulta de cuentas: Excel"],
    [/^\/busquedas\/(guardar-consulta|consultas)/i, "Consultas guardadas"],
    [/^\/info-ejecutivo\/consultas/i, "Consultas guardadas"],
    [/^\/busquedas\/carga-filas-trabajo/i, "Filas de trabajo"],
    [/^\/generales\/busqueda-general/i, "Consulta de generales"],
    [/^\/historico\//i, "Consulta de históricos"],
    [/^\/productividad\//i, "Consulta de productividad"],
];
const RUTA_CONSULTA = /busqueda|consulta|historico|generales|productividad|informe/i;
const CLAVE_SECRETA = /contrase|password|token|authorization|secret|credencial/i;

// Error o respuesta ya registrada -> folio, para no duplicarla al volver a capturarla.
const folios = new WeakMap();
const suscriptores = new Set();
let cache = null;

const recortar = (texto, max = MAX_TEXTO) => {
    const valor = String(texto ?? "");
    return valor.length > max ? `${valor.slice(0, max)}…` : valor;
};

const leer = () => {
    try {
        const registros = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        if (!Array.isArray(registros)) return [];
        const limite = Date.now() - MAX_DIAS * 24 * 60 * 60 * 1000;
        return registros.filter((registro) => Date.parse(registro?.fechaHora) >= limite);
    } catch {
        return [];
    }
};

const guardar = (registros) => {
    cache = registros.slice(0, MAX_REGISTROS);
    // Sin espacio disponible se conservan solo los más recientes.
    for (const cantidad of [MAX_REGISTROS, 50, 10]) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cache.slice(0, cantidad)));
            break;
        } catch {
            // Se reintenta con menos registros; en memoria siguen disponibles.
        }
    }
    suscriptores.forEach((avisar) => avisar());
};

const usuarioActual = () => {
    try {
        const user = JSON.parse(sessionStorage.getItem("userData") || "null");
        return { idEjecutivo: Number(user?.idEjecutivo) || 0, usuario: user?.usuario ?? "" };
    } catch {
        return { idEjecutivo: 0, usuario: "" };
    }
};

const crearFolio = (fecha) => {
    const dosDigitos = (valor) => String(valor).padStart(2, "0");
    const azar = Math.random().toString(36).slice(2, 7).padEnd(5, "0").toUpperCase();
    return `W${dosDigitos(fecha.getMonth() + 1)}${dosDigitos(fecha.getDate())}-${azar}`;
};

const ocultarSecretos = (clave, valor) => (CLAVE_SECRETA.test(clave) ? "***" : valor);

const serializarQuery = (query) => {
    if (query == null || query === "") return "";
    if (typeof query === "string") return recortar(query, MAX_QUERY);
    try {
        return recortar(JSON.stringify(query, ocultarSecretos, 2), MAX_QUERY);
    } catch {
        return "";
    }
};

const esObjeto = (valor) => valor !== null && typeof valor === "object";

/** Folio con el que ya quedó registrado un error (o su causa), si existe. */
export const obtenerFolio = (error) => {
    if (!esObjeto(error)) return null;
    return folios.get(error)
        ?? (esObjeto(error.response) ? folios.get(error.response) : null)
        ?? (esObjeto(error.cause) ? folios.get(error.cause) : null)
        ?? null;
};

const agregar = ({ tipo, modulo, error, query, estatus = null, detalle = "" }) => {
    const ahora = new Date();
    const registro = {
        folio: crearFolio(ahora),
        fechaHora: ahora.toISOString(),
        tipo,
        modulo: recortar(modulo, 200),
        error: recortar(error || "Error sin descripción"),
        query: serializarQuery(query),
        estatus,
        detalle: recortar(detalle),
        ruta: window.location.pathname,
        veces: 1,
        enviado: false,
        ...usuarioActual(),
    };

    const registros = leer();
    const repetido = registros.find((previo) =>
        ahora - Date.parse(previo.fechaHora) < VENTANA_REPETIDO_MS
        && ["tipo", "modulo", "error", "query", "estatus", "idEjecutivo"].every((campo) => previo[campo] === registro[campo]));
    if (repetido) {
        registro.folio = repetido.folio;
        registro.veces = (repetido.veces ?? 1) + 1;
        registro.enviado = repetido.enviado;
    }
    guardar([registro, ...registros.filter((previo) => previo !== repetido)]);
    return registro.folio;
};

/**
 * Registra un error y devuelve su folio. Nunca lanza: un fallo del registro no debe
 * interrumpir la operación. Si el error ya se registró devuelve el folio existente.
 */
export const registrarError = (error, { modulo = "Aplicación", tipo = TIPOS_ERROR.APLICACION, query, detalle } = {}) => {
    try {
        const existente = obtenerFolio(error);
        if (existente) return existente;
        const folio = agregar({
            tipo,
            modulo,
            error: error?.message ?? error,
            query,
            detalle: detalle ?? error?.stack ?? "",
        });
        if (esObjeto(error)) folios.set(error, folio);
        return folio;
    } catch {
        return null;
    }
};

const mensajeDeRespuesta = (data) => {
    if (typeof data === "string") return data.trim();
    if (!esObjeto(data)) return "";
    const validaciones = esObjeto(data.errors) ? Object.values(data.errors).flat().join(" ") : "";
    const mensaje = data.error ?? data.Error ?? data.mensaje ?? data.Mensaje ?? data.message ?? data.Message
        ?? data.detail ?? (validaciones || data.title);
    return typeof mensaje === "string" ? mensaje : "";
};

// GlobalErrorHandler del backend agrega tipo de excepción, método y traza.
const detalleDeRespuesta = (data) => {
    if (!esObjeto(data)) return "";
    const { exceptionType, method, file, line } = data.details ?? {};
    return [
        exceptionType && `Excepción: ${exceptionType}`,
        method && `Método: ${method}`,
        file && `Archivo: ${file}${line ? `:${line}` : ""}`,
        (data.instance ?? data.traceId) && `Traza: ${data.instance ?? data.traceId}`,
    ].filter(Boolean).join("\n");
};

const describirPeticion = (config = {}) => {
    const [ruta, queryString] = String(config.url ?? "").split("?");
    const url = ruta.startsWith("/") ? ruta : `/${ruta}`;
    const esConsulta = RUTA_CONSULTA.test(url);
    const query = { metodo: (config.method ?? "get").toUpperCase(), url };

    const parametros = config.params instanceof URLSearchParams
        ? Object.fromEntries(config.params)
        : config.params;
    const params = { ...Object.fromEntries(new URLSearchParams(queryString ?? "")), ...parametros };
    if (Object.keys(params).length) query.params = params;

    let body = config.data;
    if (typeof body === "string") {
        try {
            body = JSON.parse(body);
        } catch {
            body = null;
        }
    }
    if (body instanceof FormData) {
        query.campos = [...new Set(body.keys())];
    } else if (esObjeto(body)) {
        // Los criterios se guardan completos para poder repetir la consulta. En el resto
        // (capturas, accesos) solo los nombres de los campos, sin datos personales.
        if (esConsulta) query.body = body;
        else query.campos = Object.keys(body);
    }

    return {
        query,
        tipo: esConsulta ? TIPOS_ERROR.CONSULTA : TIPOS_ERROR.SERVICIO,
        modulo: MODULOS.find(([patron]) => patron.test(url))?.[1] ?? url,
    };
};

const completarConBlob = async (folio, blob) => {
    try {
        const texto = await blob.text();
        let data = texto;
        try {
            data = JSON.parse(texto);
        } catch {
            // Respuesta en texto plano.
        }
        const mensaje = mensajeDeRespuesta(data);
        if (!mensaje) return;
        guardar(leer().map((registro) => (registro.folio === folio
            ? { ...registro, error: recortar(mensaje), detalle: recortar(detalleDeRespuesta(data)) || registro.detalle }
            : registro)));
    } catch {
        // Se conserva el mensaje genérico ya registrado.
    }
};

// Los endpoints de consulta responden 404 con mensaje cuando no hay filas: es un resultado
// vacío. Un 404 sin cuerpo indica que la ruta no existe y sí se registra.
const esResultadoVacio = (response) => {
    if (response?.status !== 404) return false;
    const { data } = response;
    if (data instanceof Blob) return data.size > 0;
    if (data instanceof ArrayBuffer) return data.byteLength > 0;
    return Boolean(data);
};

/** Registra una petición fallida. `config.logIgnorar` lista los estatus esperados o es true. */
export const registrarErrorPeticion = (error) => {
    try {
        const { config, response } = error;
        if (error.code === "ERR_CANCELED" || config?.logIgnorar === true) return;
        if (config?.logIgnorar?.includes(response?.status)) return;
        if (esResultadoVacio(response)) return;
        let data = response?.data;
        if (data instanceof ArrayBuffer) data = new Blob([data]);
        const esBlob = data instanceof Blob;
        const sinRespuesta = !response && `No se recibió respuesta del servidor (${error.code ?? error.message})`;
        const folio = agregar({
            ...describirPeticion(config),
            error: sinRespuesta || (!esBlob && mensajeDeRespuesta(data)) || error.message,
            estatus: response?.status ?? null,
            detalle: esBlob ? "" : detalleDeRespuesta(data),
        });
        folios.set(error, folio);
        // Algunos servicios relanzan otro Error conservando solo `response`.
        if (response) folios.set(response, folio);
        if (esBlob) completarConBlob(folio, data);
    } catch {
        // El registro nunca interrumpe el flujo de la petición.
    }
};

/** Registra respuestas 2xx que reportan una falla en el cuerpo (p. ej. esError en búsquedas). */
export const registrarErrorRespuesta = (response) => {
    try {
        const { data, config, status } = response;
        if (!esObjeto(data)) return;
        const fallo = (data.esError ?? data.EsError) === true
            || (data.exito ?? data.Exito ?? data.success ?? data.Success) === false;
        if (!fallo) return;
        const folio = agregar({
            ...describirPeticion(config),
            error: mensajeDeRespuesta(data) || "El servidor reportó un error sin descripción",
            estatus: status,
            detalle: detalleDeRespuesta(data),
        });
        folios.set(data, folio);
        folios.set(response, folio);
    } catch {
        // El registro nunca interrumpe el flujo de la petición.
    }
};

/** Captura errores de JavaScript y promesas sin manejar de toda la aplicación. */
export const iniciarCapturaGlobal = () => {
    window.addEventListener("error", (event) => {
        // Aviso benigno del navegador, no una falla de la aplicación.
        if (/ResizeObserver loop/i.test(event.message ?? "")) return;
        if (!event.error && !event.message) return;
        registrarError(event.error ?? event.message, { modulo: "Error no controlado" });
    });
    window.addEventListener("unhandledrejection", (event) => {
        if (event.reason?.code === "ERR_CANCELED" || event.reason?.name === "AbortError") return;
        registrarError(event.reason, { modulo: "Promesa no controlada" });
    });
    window.addEventListener("storage", (event) => {
        if (event.key !== STORAGE_KEY) return;
        cache = null;
        suscriptores.forEach((avisar) => avisar());
    });
};

/** Lista estable entre cambios, apta para useSyncExternalStore. */
export const obtenerRegistros = () => {
    cache ??= leer();
    return cache;
};

export const suscribirRegistros = (avisar) => {
    suscriptores.add(avisar);
    return () => suscriptores.delete(avisar);
};

/** Registros del ejecutivo en sesión que aún no llegan a la base de datos. */
export const obtenerPendientes = () => {
    const { idEjecutivo } = usuarioActual();
    if (!idEjecutivo) return [];
    return leer().filter((registro) => !registro.enviado && registro.idEjecutivo === idEjecutivo);
};

export const marcarEnviados = (enviados) => {
    const lote = new Set(enviados.map((registro) => registro.folio));
    guardar(leer().map((registro) => (lote.has(registro.folio) ? { ...registro, enviado: true } : registro)));
};

// En equipos compartidos cada ejecutivo ve lo suyo y lo ocurrido sin sesión.
export const esDeEjecutivo = (registro, idEjecutivo) =>
    !registro.idEjecutivo || registro.idEjecutivo === Number(idEjecutivo);

export const limpiarRegistros = (idEjecutivo) =>
    guardar(leer().filter((registro) => !esDeEjecutivo(registro, idEjecutivo)));

/** Texto con el mismo orden de campos que el archivo Error_Coorin_*.log de legacy. */
export const formatearRegistro = (registro) => [
    `${new Date(registro.fechaHora).toLocaleString("es-MX")} · Folio ${registro.folio}${registro.veces > 1 ? ` · ${registro.veces} veces` : ""}`,
    `Usuario: ${registro.nombre ? `${registro.nombre} · ` : ""}${registro.usuario || "Sin sesión"} (${registro.idEjecutivo})`,
    `Módulo: Coorin Web: ${registro.modulo}`,
    registro.ruta && `Ruta: ${registro.ruta}`,
    registro.estatus && `Estatus HTTP: ${registro.estatus}`,
    `Error: ${registro.error}`,
    registro.query && `Query: ${registro.query}`,
    registro.detalle && `Detalle: ${registro.detalle}`,
].filter(Boolean).join("\r\n");
