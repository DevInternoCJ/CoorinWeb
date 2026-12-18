import { useEffect } from "react";
import { toast } from "sonner";
import { useUserStore } from "../contextGlobal/userStore";
import { renewToken } from "../services/mark/login/AuthServices";
import {
    expireSession,
    getTokenRemainingTime,
    onSessionExpired,
} from "../services/auth/session";

// El backend solo puede renovar un token vigente: se pide antes de que venza.
const RENEW_BEFORE_MS = 15 * 60 * 1000;
const RETRY_MS = 60 * 1000;

/**
 * Mantiene viva la sesión mientras haya una ruta protegida montada: renueva el
 * token antes de que venza y, si deja de ser válido, cierra la sesión.
 * ProtectedRoute redirige al login en cuanto el store queda sin usuario.
 */
const useSessionControl = (enabled) => {
    useEffect(() => {
        if (!enabled) return undefined;

        let timer;
        let active = true;
        let renewing = false;
        let canRenew = true;

        const schedule = (delay) => {
            clearTimeout(timer);
            timer = setTimeout(check, delay);
        };

        const scheduleNext = () => {
            const remaining = getTokenRemainingTime();
            if (remaining > RENEW_BEFORE_MS) schedule(remaining - RENEW_BEFORE_MS);
            else schedule(canRenew ? Math.min(RETRY_MS, remaining) : remaining);
        };

        async function check() {
            const remaining = getTokenRemainingTime();
            if (remaining === 0) {
                expireSession();
                return;
            }
            if (renewing) return;

            if (canRenew && remaining <= RENEW_BEFORE_MS) {
                renewing = true;
                try {
                    await renewToken();
                } catch (error) {
                    // Sin endpoint de renovación no tiene caso reintentar: la
                    // sesión dura lo que le quede al token actual.
                    if ([404, 405].includes(error.response?.status)) canRenew = false;
                } finally {
                    renewing = false;
                }
            }
            if (active) scheduleNext();
        }

        // Los temporizadores se detienen si el equipo se suspende.
        const handleVisibility = () => {
            if (document.visibilityState === "visible") check();
        };

        const unsubscribe = onSessionExpired(() => {
            active = false;
            clearTimeout(timer);
            useUserStore.getState().logout();
            toast.error("Tu sesión expiró. Inicia sesión nuevamente.", { id: "session-expired" });
        });
        document.addEventListener("visibilitychange", handleVisibility);
        check();

        return () => {
            active = false;
            clearTimeout(timer);
            unsubscribe();
            document.removeEventListener("visibilitychange", handleVisibility);
        };
    }, [enabled]);
};

export default useSessionControl;
