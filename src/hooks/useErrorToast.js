import { useCallback, useState } from "react";
import { notificarError } from "../utils/avisarError";

/**
 * Sustituye a `useState` para errores: el mensaje se avisa por toast y la vista solo
 * conserva si hubo error. Uso: `setError("No se pudo guardar.", error)`, `setError("")`.
 */
export const useErrorToast = () => {
    const [hayError, setHayError] = useState(false);

    const setError = useCallback((mensaje, causa) => {
        setHayError(Boolean(mensaje));
        if (mensaje) notificarError(mensaje, causa);
    }, []);

    return [hayError, setError];
};

export default useErrorToast;
