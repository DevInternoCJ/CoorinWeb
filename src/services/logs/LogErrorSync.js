import api from "../../loki/apiConfig";
import { getToken } from "../auth/session";
import { marcarEnviados, obtenerPendientes, suscribirRegistros } from "./LogErrorService";

// Copia a dbCollection..LogErrorApp los errores guardados en el navegador. Si no hay
// conexión quedan pendientes y se reintentan, como el archivo .log local de legacy.

const URL_LOG = "/LogError";
const MAX_POR_LOTE = 50;
const ESPERA_MS = 1500;
const REINTENTO_MS = 60 * 1000;

let timer = null;
let enviando = false;
let pausadoHasta = 0;

const programar = (espera = ESPERA_MS) => {
    clearTimeout(timer);
    timer = setTimeout(enviarPendientes, Math.max(espera, pausadoHasta - Date.now()));
};

const aRequest = (registro) => ({
    folio: registro.folio,
    modulo: registro.modulo,
    error: registro.estatus ? `HTTP ${registro.estatus}: ${registro.error}` : registro.error,
    query: [registro.query, `Ruta: ${registro.ruta}`, registro.detalle].filter(Boolean).join("\n"),
    fechaHora: registro.fechaHora,
});

async function enviarPendientes() {
    if (enviando || !getToken()) return;
    const lote = obtenerPendientes().slice(0, MAX_POR_LOTE);
    if (!lote.length) return;

    enviando = true;
    try {
        // logIgnorar: un fallo al registrar no debe generar otro registro.
        await api.post(URL_LOG, lote.map(aRequest), { logIgnorar: true });
        pausadoHasta = 0;
        marcarEnviados(lote);
    } catch (error) {
        // Un lote rechazado por validación fallaría siempre; se descarta del envío.
        if (error.response?.status === 400) marcarEnviados(lote);
        else pausadoHasta = Date.now() + REINTENTO_MS;
    } finally {
        enviando = false;
    }
    if (obtenerPendientes().length) programar();
}

/** Inicia el envío automático. Se llama una sola vez al arrancar la aplicación. */
export const iniciarEnvioErrores = () => {
    suscribirRegistros(() => {
        if (obtenerPendientes().length) programar();
    });
    window.addEventListener("online", () => {
        pausadoHasta = 0;
        programar();
    });
    programar();
};

/** Errores web propios y de subordinados guardados en la base de datos. */
export const consultarLogError = async ({ desde, hasta, texto }, signal) => {
    const { data } = await api.get(URL_LOG, {
        params: { desde, hasta, texto: texto || undefined },
        signal,
        logIgnorar: true,
    });
    return data;
};
