import { useState } from "react";
import { useUserStore } from "../../../../../../contextGlobal/userStore";
import { notificarError } from "../../../../../../utils/avisarError";

/** Búsqueda de una cuenta activa para definirla o bloquearla. `buscarCuenta` recibe { idCartera, idCuenta }. */
export const useCuentaGespa = (buscarCuenta) => {
    const carteraFija = useUserStore((state) => state.user?.idCartera);
    const [cartera, setCartera] = useState(carteraFija ? String(carteraFija) : "");
    const [cuenta, setCuenta] = useState("");
    const [ficha, setFicha] = useState(null);
    const [aviso, setAviso] = useState(null);
    const [ocupado, setOcupado] = useState("");

    const reiniciar = (mensaje = null) => {
        setFicha(null);
        setAviso(mensaje);
    };

    const buscar = async () => {
        if (!cartera || !cuenta.trim()) return notificarError("Selecciona una cartera e indica la cuenta.");
        reiniciar();
        setOcupado("buscar");
        try {
            setFicha(await buscarCuenta({ idCartera: Number(cartera), idCuenta: cuenta.trim() }));
        } catch (error) {
            // NORI responde 400 cuando la cuenta no existe, no está activa o ya está definida.
            const { status, data } = error?.response ?? {};
            if (status === 400 && /no se encontró/i.test(data?.error ?? "")) {
                setAviso({ titulo: "Ninguna cuenta se encontró", detalle: "Verifica la cartera y que la cuenta siga activa." });
            } else {
                notificarError("No fue posible buscar la cuenta.", error);
            }
        } finally {
            setOcupado("");
        }
    };

    return {
        cartera,
        cambiarCartera: (valor) => { setCartera(valor); reiniciar(); },
        carteraFija: Boolean(carteraFija),
        cuenta,
        cambiarCuenta: (valor) => { setCuenta(valor); reiniciar(); },
        ficha,
        aviso,
        ocupado,
        setOcupado,
        buscar,
        /** Limpia la cuenta ya procesada y deja el resultado a la vista. */
        terminar: (mensaje) => { setCuenta(""); reiniciar(mensaje); },
    };
};

export default useCuentaGespa;
