import React, { useState } from "react";
import { toast } from "sonner";
import CargaGespa from "../../../../../../components/CargaArchivo/CargaGespa";
import ModoCaptura from "../../../../../../components/CargaArchivo/ModoCaptura";
import ConfirmModal from "../../../../../../components/Modal/ConfirmModal";
import { modalButton } from "../../../../../../components/Modal/modalStyles";
import FloatingSelect from "../../../../../../components/Select/FloatingSelect";
import { ACTIVE_SERVER } from "../../../../../../config/backend";
import { FORMATOS } from "../../../../../../config/formatosCarga";
import { useUserStore } from "../../../../../../contextGlobal/userStore";
import { useSituacionesDefinicion } from "../../../../../../hooks/useSituacionesDefinicion";
import { buscarDefinicionGespa, definirCuentaGespa } from "../../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../../utils/avisarError";
import { SeccionInformacion } from "../../../consultations/information/FormularioInformacion";
import CuentaGespa, { CampoComentario } from "../../../gespa/processgespa/process/CuentaGespa";
import { useCuentaGespa } from "../../../gespa/processgespa/process/useCuentaGespa";

// Legacy: por archivo también se ofrece 1012, que redefine las cuentas (no aparece en la definición individual).
const REDEFINIR = "1012";

const DefinicionArchivo = ({ situaciones }) => {
    const [situacion, setSituacion] = useState("");
    const opciones = [...situaciones, { value: REDEFINIR, label: "Redefinida" }];
    const redefine = situacion === REDEFINIR;
    const nombre = opciones.find((item) => item.value === situacion)?.label;

    return (
        <CargaGespa
            ruta="definicion"
            columnas={FORMATOS.definicion.columnas}
            conEncabezado
            datos={{ idSituacion: situacion }}
            validarDatos={() => (situacion ? "" : "Selecciona una situación.")}
            nombreResultado="definicion_cuentas"
            acciones={[{
                label: redefine ? "Redefinir" : "Definir",
                pregunta: (total) => (redefine
                    ? `¿Está seguro(a) que desea redefinir ${total} cuentas?`
                    : `¿Está seguro(a) que desea definir ${total} cuentas como "${nombre}"?`),
            }]}
        >
            <FloatingSelect id="definicion-archivo-situacion" label="Situación" value={situacion} onChange={(event) => setSituacion(event.target.value)} options={opciones} required />
        </CargaGespa>
    );
};

const DefinicionIndividual = ({ situaciones }) => {
    const user = useUserStore((state) => state.user);
    const [situacion, setSituacion] = useState("");
    const [comentario, setComentario] = useState("");
    const [confirmar, setConfirmar] = useState(false);
    const gespa = useCuentaGespa((cuenta) => {
        setSituacion("");
        setComentario("");
        return buscarDefinicionGespa({ ...cuenta, criterioBusqueda: "Cuenta", servidor: ACTIVE_SERVER });
    });

    const cuenta = gespa.ficha?.cuenta ?? gespa.cuenta.trim();
    const nombre = situaciones.find((item) => item.value === situacion)?.label;

    const definir = async () => {
        setConfirmar(false);
        gespa.setOcupado("guardar");
        try {
            await definirCuentaGespa({
                idCartera: String(gespa.cartera),
                idEjecutivo: String(user?.idEjecutivo ?? user?.IdEjecutivo ?? ""),
                selector: null, // Legacy: @Selector va en NULL al definir una sola cuenta.
                idSituacion: String(situacion),
                idCuenta: cuenta,
                comentario: comentario.trim(),
                servidor: ACTIVE_SERVER,
            });
            const titulo = `Cuenta ${cuenta} definida como "${nombre}".`;
            toast.success(titulo);
            gespa.terminar({ titulo, detalle: "Puedes buscar otra cuenta." });
        } catch (error) {
            notificarError("No fue posible definir la cuenta.", error);
        } finally {
            gespa.setOcupado("");
        }
    };

    return (
        <>
            <CuentaGespa id="definicion" titulo="Definir cuenta" gespa={gespa} ayudaInicial="Verás sus datos y podrás elegir la situación con la que se define.">
                <div className="campos-parejos max-w-sm">
                    <FloatingSelect id="definicion-situacion" label="Situación" options={situaciones} value={situacion} onChange={(event) => setSituacion(event.target.value)} disabled={Boolean(gespa.ocupado)} required />
                </div>
                <CampoComentario id="definicion-comentario" value={comentario} onChange={setComentario} disabled={Boolean(gespa.ocupado)} />
                <div className="flex flex-wrap items-center justify-end gap-3">
                    {!situacion && !gespa.ocupado && <p role="status" className="text-xs font-medium text-foreground">Elige la situación para continuar.</p>}
                    <button type="button" className={modalButton.primary} onClick={() => setConfirmar(true)} disabled={!situacion || Boolean(gespa.ocupado)}>
                        {gespa.ocupado === "guardar" ? "Guardando…" : "Definir cuenta"}
                    </button>
                </div>
            </CuentaGespa>
            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={definir} title="Confirmar definición" confirmText="Definir">
                <p>¿Está seguro(a) que desea definir la cuenta {cuenta} como &quot;{nombre}&quot;?</p>
            </ConfirmModal>
        </>
    );
};

// Contenido reutilizable: se muestra en su propio modal y como pestaña de Procesos.
const DefinitionForm = () => {
    const [modo, setModo] = useState("individual");
    const situaciones = useSituacionesDefinicion();

    return (
        <SeccionInformacion>
            <ModoCaptura name="definicion-modo" value={modo} onChange={setModo} />
            {modo === "archivo" ? <DefinicionArchivo situaciones={situaciones} /> : <DefinicionIndividual situaciones={situaciones} />}
        </SeccionInformacion>
    );
};

export default DefinitionForm;
