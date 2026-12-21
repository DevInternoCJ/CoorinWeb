// Control central del token de sesión. No importa stores ni axios para que
// apiConfig pueda usarlo sin dependencias circulares.

const TOKEN_KEY = "token";
const USER_DATA_KEY = "userData";

const expiredListeners = new Set();

export const getToken = () => {
    try {
        return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || null;
    } catch {
        return null;
    }
};

export const setToken = (token) => {
    sessionStorage.setItem(TOKEN_KEY, token);
};

export const clearSession = () => {
    for (const storage of [sessionStorage, localStorage]) {
        try {
            storage.removeItem(TOKEN_KEY);
            storage.removeItem(USER_DATA_KEY);
            storage.removeItem("coorin-user");
        } catch {
            // Almacenamiento no disponible: no hay nada que limpiar.
        }
    }
};

/** Vencimiento del JWT en milisegundos, o null si el token no se puede leer. */
export const getTokenExpiration = (token = getToken()) => {
    try {
        const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const { exp } = JSON.parse(atob(payload));
        return Number.isFinite(exp) ? exp * 1000 : null;
    } catch {
        return null;
    }
};

/** Milisegundos de vida restantes; 0 si el token falta, es ilegible o venció. */
export const getTokenRemainingTime = (token = getToken()) => {
    const expiration = getTokenExpiration(token);
    return expiration === null ? 0 : Math.max(0, expiration - Date.now());
};

export const isTokenValid = (token = getToken()) => getTokenRemainingTime(token) > 0;

/** Registra un aviso de sesión terminada. Devuelve la función para cancelarlo. */
export const onSessionExpired = (listener) => {
    expiredListeners.add(listener);
    return () => expiredListeners.delete(listener);
};

export const expireSession = () => {
    clearSession();
    expiredListeners.forEach((listener) => listener());
};
