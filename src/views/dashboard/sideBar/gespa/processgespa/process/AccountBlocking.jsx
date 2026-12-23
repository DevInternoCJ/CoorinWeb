import React, { useState } from "react";
import { toast } from "sonner";
import CargaGespa from "../../../../../../components/CargaArchivo/CargaGespa";
import ModoCaptura from "../../../../../../components/CargaArchivo/ModoCaptura";
import ConfirmModal from "../../../../../../components/Modal/ConfirmModal";
import { modalButton } from "../../../../../../components/Modal/modalStyles";
import { ACTIVE_SERVER } from "../../../../../../config/backend";
import { FORMATOS } from "../../../../../../config/formatosCarga";
import { useUserStore } from "../../../../../../contextGlobal/userStore";
import { buscarBloqueoCuentaGespa, ejecutarBloqueoCuentaGespa } from "../../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../../utils/avisarError";
import { SeccionInformacion } from "../../../consultations/information/FormularioInformacion";
import CuentaGespa, { CampoComentario } from "./CuentaGespa";
import { useCuentaGespa } from "./useCuentaGespa";

const ACCIONES_ARCHIVO = [
    { label: "Desbloquear", tone: "secondary", datos: { bloquear: false }, pregunta: (total) => `¿Está seguro(a) que desea desbloquear ${total} cuentas?` },
    { label: "Bloquear", tone: "danger", datos: { bloquear: true }, pregunta: (total) => `¿Está seguro(a) que desea bloquear ${total} cuentas?` },
];

const estaBloqueada = (ficha) => ["1", "true"].includes(String(ficha?.bloqueo ?? "").trim().toLowerCase());
const mensajeDe = (respuesta) => {
    const fila = Array.isArray(respuesta) ? respuesta[0] : respuesta;
    return fila?.Mensaje ?? fila?.mensaje;
};

const BloqueoIndividual = () => {
    const user = useUserStore((state) => state.user);
    const idEjecutivo = String(user?.idEjecutivo ?? user?.IdEjecutivo ?? "");
    const [comentario, setComentario] = useState("");
    const [confirmar, setConfirmar] = useState(false);
    const gespa = useCuentaGespa(async (cuenta) => {
        setComentario("");
        return buscarBloqueoCuentaGespa({ ...cuenta, idEjecutivo, comentarios: "", bloqueo: false, servidor: ACTIVE_SERVER });
    });

    // Legacy: solo se ofrece el cambio contrario al estado actual.
    const bloqueada = estaBloqueada(gespa.ficha);
    const accion = bloqueada ? "Desbloquear" : "Bloquear";
    const cuenta = gespa.ficha?.cuenta ?? gespa.cuenta.trim();

    const ejecutar = async () => {
        setConfirmar(false);
        gespa.setOcupado("guardar");
        try {
            const respuesta = await ejecutarBloqueoCuentaGespa({
                idCuenta: cuenta,
                idCartera: Number(gespa.cartera),
                idEjecutivo,
                comentarios: comentario.trim(),
                bloqueo: !bloqueada,
                servidor: ACTIVE_SERVER,
            });
            const mensaje = mensajeDe(respuesta);
            const titulo = mensaje || `Cuenta ${cuenta} ${bloqueada ? "desbloqueada" : "bloqueada"}.`;
            // El mensaje del procedimiento puede ser una advertencia: no se presenta como éxito.
            if (mensaje) toast.info(titulo, { duration: 8000 });
            else toast.success(titulo);
            gespa.terminar({ titulo, detalle: "Puedes buscar otra cuenta." });
        } catch (error) {
            notificarError("No fue posible actualizar el bloqueo.", error);
        } finally {
            gespa.setOcupado("");
        }
    };

    return (
        <>
            <CuentaGespa id="bloqueo" titulo="Bloqueo de cuentas" gespa={gespa} omitir={["bloqueo"]} ayudaInicial="Verás si está bloqueada y podrás cambiar su estado.">
                <p className="flex flex-wrap items-center gap-2 text-sm text-foreground">
                    Estado actual:
                    <strong className={`rounded-full border px-2.5 py-0.5 text-xs ${bloqueada ? "border-destructive text-destructive" : "border-jerarquia3 text-jerarquia3"}`}>{bloqueada ? "Bloqueada" : "Gestionable"}</strong>
                </p>
                <CampoComentario id="bloqueo-comentarios" value={comentario} onChange={setComentario} disabled={Boolean(gespa.ocupado)} />
                <div className="flex justify-end">
                    <button type="button" className={modalButton[bloqueada ? "primary" : "danger"]} disabled={Boolean(gespa.ocupado)} onClick={() => setConfirmar(true)}>
                        {gespa.ocupado === "guardar" ? "Guardando…" : `${accion} cuenta`}
                    </button>
                </div>
            </CuentaGespa>
            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={ejecutar} title="Confirmar acción" confirmText={accion} tone={bloqueada ? "primary" : "danger"}>
                <p>¿Está seguro(a) que desea marcar la cuenta {cuenta} como {bloqueada ? "Gestionable" : "No Gestionable"}?</p>
            </ConfirmModal>
        </>
    );
};

const AccountBlocking = () => {
    const [modo, setModo] = useState("individual");

    return (
        <SeccionInformacion>
            <ModoCaptura name="bloqueo-modo" value={modo} onChange={setModo} />
            {modo === "archivo"
                ? <CargaGespa ruta="bloqueo" columnas={FORMATOS.bloqueo.columnas} conEncabezado acciones={ACCIONES_ARCHIVO} />
                : <BloqueoIndividual />}
        </SeccionInformacion>
    );
};

export default AccountBlocking;
