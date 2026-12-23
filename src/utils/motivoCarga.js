export const FALTA_CARTERA = "Selecciona una cartera para continuar.";

/** Qué falta para habilitar el botón de una carga por archivo. */
export const motivoCarga = ({ cartera = true, archivo, leyendo, listo }) => {
    if (!cartera) return FALTA_CARTERA;
    if (!archivo) return "Elige un archivo para continuar.";
    if (leyendo) return "Espera a que termine la revisión del archivo.";
    return listo ? "" : "Corrige los errores del archivo para continuar.";
};
