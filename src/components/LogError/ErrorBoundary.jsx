import React from "react";
import { registrarError } from "../../services/logs/LogErrorService";
import { modalButton } from "../Modal/modalStyles";

// Evita la pantalla en blanco cuando falla el render y deja el error registrado.
class ErrorBoundary extends React.Component {
    state = { fallo: false, folio: null };

    static getDerivedStateFromError() {
        return { fallo: true };
    }

    componentDidCatch(error, info) {
        const folio = registrarError(error, {
            modulo: "Pantalla",
            detalle: `${error?.stack ?? ""}\n${info?.componentStack ?? ""}`,
        });
        this.setState({ folio });
    }

    render() {
        if (!this.state.fallo) return this.props.children;
        return (
            <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center text-foreground">
                <h1 className="text-xl font-medium">No se pudo mostrar la pantalla</h1>
                <p className="text-sm text-muted-foreground">
                    El error quedó registrado{this.state.folio ? ` con el folio ${this.state.folio}` : ""}. Recarga para continuar.
                </p>
                <button type="button" className={modalButton.primary} onClick={() => window.location.assign("/")}>
                    Recargar
                </button>
            </div>
        );
    }
}

export default ErrorBoundary;
