import { toast } from "sonner";
import { useLogErrorStore } from "../contextGlobal/logErrorStore";
import { registrarError } from "../services/logs/LogErrorService";
import { esCancelacion, obtenerMensajeError, textoSeguro } from "./mensajeError";

/** Muestra el error con su folio y acceso directo al detalle registrado. */
export const avisarError = (mensaje, error, contexto) => {
    if (esCancelacion(error)) return;
    const folio = registrarError(error, contexto);
    const texto = textoSeguro(mensaje) || obtenerMensajeError(error);
    // El texto como id evita apilar el mismo aviso cuando fallan varias peticiones a la vez.
    toast.error(texto, {
        id: texto,
        ...(folio && {
            description: `Folio ${folio}`,
            duration: 12000,
            action: { label: "Ver detalle", onClick: () => useLogErrorStore.getState().abrir(folio) },
        }),
    });
};

/**
 * Aviso único para las vistas: con `causa` es una falla y se muestra como error; sin ella
 * es una validación y se muestra como advertencia. `mensaje` describe la acción que falló.
 */
export const notificarError = (mensaje, causa, contexto) => {
    if (causa) avisarError(obtenerMensajeError(causa, mensaje), causa, contexto);
    else toast.warning(mensaje, { id: mensaje });
};
