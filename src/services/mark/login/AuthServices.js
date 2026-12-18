import api from "../../../loki/apiConfig";
import { getToken, isTokenValid, setToken } from "../../auth/session";

const API_URL = import.meta.env.VITE_API_URL;

// --- ENDPOINT PARA EL INICIO DE SESIÓN ---
export const loginUser = async (userData) => {
  try {
    const requestData = {
      usuario: userData.usuario,
      contrasenia: userData.contrasenia,
      extension: 0,
      bloqueo: 0,
      dominio: "CONJUR",
      computadora: "Coorin",
      usuarioWindows: userData.usuarioWindows,
      ip: "192.168.7.33",
      aplicacion: "Coorin",
      version: "3.4.2",
      servidor: "Albaz",
    };
    const response = await api.post("/Auth/login", requestData, {
      headers: {
        Accept: "application/json, text/plain, */*",
        "Content-Type": "application/json",
      },
      transformResponse: [
        (data) => {
          try {
            return JSON.parse(data);
          } catch {
            console.log(
              "Respuesta en texto plano, devolviendo como string:",
              data,
            );
            return data;
          }
        },
      ],
    });

    if (
      response.data &&
      response.data.ejecutivo &&
      response.data.ejecutivo.Token
    ) {
      // Guardar en sessionStorage para que persista en recargas pero se borre al cerrar la pestaña
      setToken(response.data.ejecutivo.Token);
      // Guardar datos del usuario en sessionStorage
      sessionStorage.setItem(
        "userData",
        JSON.stringify({
          idEjecutivo: response.data.ejecutivo.idEjecutivo,
          usuario: response.data.ejecutivo.Usuario,
          nombre: response.data.ejecutivo.NombreEjecutivo,
          dias: response.data.ejecutivo.Días,
          Jerarquía: response.data.ejecutivo.Jerarquía,
        }),
      );
      // Emitir una señal breve en localStorage para sincronizar otras pestañas
      try {
        const syncPayload = {
          token: response.data.ejecutivo.Token,
          userData: {
            idEjecutivo: response.data.ejecutivo.idEjecutivo,
            usuario: response.data.ejecutivo.Usuario,
            nombre: response.data.ejecutivo.NombreEjecutivo,
            dias: response.data.ejecutivo.Días,
            Jerarquía: response.data.ejecutivo.Jerarquía,
          },
        };
        localStorage.setItem(
          "coorin-session-sync",
          JSON.stringify(syncPayload),
        );
        // remove immediately to trigger storage event on other tabs
        localStorage.removeItem("coorin-session-sync");
      } catch (e) {
        console.warn("No se pudo emitir sincronización de sesión:", e);
      }
    } else {
      console.warn("No se recibió token en la respuesta");
      console.warn("Estructura completa de la respuesta:", response.data);
    }
    return response.data;
  } catch (error) {
    console.error("Error en el inicio de sesión:", error);
    if (error.response && typeof error.response.data === "string") {
      const customError = new Error(error.response.data);
      customError.response = error.response;
      throw customError;
    }
    throw error;
  }
};

// --- ENDPOINT PARA RENOVAR EL TOKEN ---
// Contrato: POST /Auth/renovar-token con el JWT vigente en Authorization
// y sin body; responde 200 { token } o 401 si la sesión ya no está activa.
export const renewToken = async () => {
  const currentToken = getToken();
  const { data } = await api.post("/Auth/renovar-token", undefined, {
    // useSessionControl contempla que el backend aún no tenga este endpoint.
    logIgnorar: [404, 405],
  });
  if (!isTokenValid(data?.token)) {
    throw new Error("El backend no devolvió un token renovado válido.");
  }
  // No revivir la sesión si el usuario la cerró mientras se renovaba.
  if (getToken() === currentToken) setToken(data.token);
};

//(userData, idEjecutivo)
// export const ValidatePassword = async () => {
//   try {
//     const requestData = {
//       // contrasenia: userData.contrasenia,
//       // servidor: "Cronoss",
//       // idEjecutivo
//     };
//     console.log('Enviando a /Auth/validar-contrasenia:', requestData);
//     const response = await api.post('/Auth/validar-contrasenia', requestData);
//     console.log('Respuesta de /Auth/validar-contrasenia:', response.data);
//     return response.data;
//   } catch (error) {
//     console.error('Error en validación de contraseña:', error);
//     throw error;
//   }
// };
