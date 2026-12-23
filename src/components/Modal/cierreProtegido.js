import { createContext, useContext, useEffect, useId } from "react";
import { getToken } from "../../services/auth/session";

const pasar = (accion) => accion();

/** Lo provee `GlobalModal`: guarda qué falta por cargar y pregunta antes de salir. */
export const CierreProtegidoContext = createContext({ registrar: () => {}, salir: pasar });

/** `salir(accion)` ejecuta la acción, o pregunta primero si hay una carga sin terminar. */
export const useSalidaProtegida = () => useContext(CierreProtegidoContext).salir;

/**
 * Avisa al cerrar el modal, cambiar de sección o recargar la página con una carga sin terminar.
 * Si el componente es quien dibuja el `GlobalModal`, debe pasarle el resultado en `cargaPendiente`.
 * @param {File|null|false} archivo - archivo listo para cargar
 * @param {boolean} cargando - si ya se está enviando
 * @returns {string} motivo del aviso, o vacío
 */
export const useCargaPendiente = (archivo, cargando) => {
    const { registrar } = useContext(CierreProtegidoContext);
    const id = useId();
    const motivo = cargando
        ? "La carga sigue en proceso. Si sales, no verás el resultado, pero puede completarse."
        : archivo ? `El archivo «${archivo.name}» todavía no se ha cargado.` : "";

    useEffect(() => {
        registrar(id, motivo);
        return () => registrar(id, "");
    }, [id, motivo, registrar]);

    useEffect(() => {
        if (!motivo) return undefined;
        const avisar = (event) => {
            // Con la sesión vencida, la redirección al inicio de sesión no debe detenerse.
            if (getToken()) event.preventDefault();
        };
        window.addEventListener("beforeunload", avisar);
        return () => window.removeEventListener("beforeunload", avisar);
    }, [motivo]);

    return motivo;
};
