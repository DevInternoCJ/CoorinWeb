import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { StrictMode } from "react";
import "./index.css";
import App from "./App.jsx";
import "preline";
import { useThemeStore } from "./contextGlobal/themeStore.js";
import ErrorBoundary from "./components/LogError/ErrorBoundary.jsx";
import { iniciarCapturaGlobal } from "./services/logs/LogErrorService.js";
import { iniciarEnvioErrores } from "./services/logs/LogErrorSync.js";

iniciarCapturaGlobal();
iniciarEnvioErrores();

// Inicializar tema ANTES del render para evitar parpadeo (flash of wrong theme)
useThemeStore.getState().initTheme();

// Sincronización de sesión entre pestañas:
// Al iniciar sesión en una pestaña emitimos una señal breve en localStorage
// con la clave `coorin-session-sync`. Otras pestañas escuchan ese evento
// y copian el `token` y `userData` a su `sessionStorage` para poder usar
// la sesión inmediatamente sin persistirla en localStorage.
window.addEventListener("storage", (e) => {
  try {
    if (!e.key) return;
    if (e.key !== "coorin-session-sync") return;
    const payload = JSON.parse(e.newValue || "null");
    if (payload && payload.token) {
      sessionStorage.setItem("token", payload.token);
    }
    if (payload && payload.userData) {
      sessionStorage.setItem("userData", JSON.stringify(payload.userData));
    }
  } catch {
    // silencioso
  }
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
);
