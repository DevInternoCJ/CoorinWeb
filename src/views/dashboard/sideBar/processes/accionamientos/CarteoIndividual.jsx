import React, { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import DatePicker from "../../../../../components/Select/DatePicker";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import CarteoService from "../../../../../services/processes/CarteoService";
import { notificarError } from "../../../../../utils/avisarError";
import { FALTA_CARTERA } from "../../../../../utils/motivoCarga";
import { minimumInformationDate } from "../../../../../utils/consultationInfo";
import { hoyLocalIso } from "../../../../../utils/fechaLocal";
import { CampoCartera, EstadoInformacion, FormularioInformacion } from "../../consultations/information/FormularioInformacion";

const TIPOS_BUSQUEDA = [
    { value: "cuenta", label: "Cuenta" },
    { value: "expediente", label: "Expediente" },
];
const SIN_CAPTURA = { domicilio: "", causa: "", envio: "", devolucion: "" };
const CATALOGO_CAUSAS = 30;
// Legacy: la letra del servidor (A o E) que se muestra tras el número no forma parte del expediente.
const sinLetraServidor = (expediente) => expediente.slice(0, 3) + expediente.slice(3).replace(/[AE]/gi, "");
const fechaCorta = (iso) => iso.split("-").reverse().join("/");

export default function CarteoIndividual({ filtros }) {
    const { cartera } = filtros;
    const [tipo, setTipo] = useState("cuenta");
    const [texto, setTexto] = useState("");
    const [cuenta, setCuenta] = useState(null);
    const [domicilios, setDomicilios] = useState([]);
    const [captura, setCaptura] = useState(SIN_CAPTURA);
    const [estado, setEstado] = useState("inicio");
    const [confirmar, setConfirmar] = useState(false);
    // Si se busca otra cuenta o se cierra, la respuesta anterior se descarta.
    const turno = useRef(0);

    useEffect(() => () => { turno.current += 1; }, []);

    const minima = minimumInformationDate(cartera);
    const hoy = hoyLocalIso();
    const cambiar = (campo) => (valor) => setCaptura((actual) => ({ ...actual, [campo]: valor }));

    const limpiarCuenta = () => {
        turno.current += 1;
        setCuenta(null);
        setDomicilios([]);
        setCaptura(SIN_CAPTURA);
        setEstado("inicio");
    };

    const buscar = async () => {
        const valor = texto.trim();
        if (!valor) return notificarError(`Escribe ${tipo === "cuenta" ? "la cuenta" : "el expediente"}.`);
        limpiarCuenta();
        const actual = turno.current;
        setEstado("buscando");
        try {
            const data = await CarteoService.buscarCuenta({ idCartera: Number(cartera), cuentaOrExpediente: tipo === "expediente" ? sinLetraServidor(valor) : valor, esExpediente: tipo === "expediente" });
            if (actual !== turno.current) return;
            const encontrados = data?.domicilios ?? [];
            setCuenta(data?.cuenta ?? null);
            setDomicilios(encontrados);
            // Legacy: queda elegido el primer domicilio.
            if (encontrados.length) cambiar("domicilio")("0");
            setEstado(data?.cuenta ? "listo" : "no-existe");
        } catch (causa) {
            if (actual !== turno.current) return;
            if (causa?.response?.status === 404) return setEstado("no-existe");
            setEstado("error");
            notificarError("No se pudo buscar la cuenta.", causa);
        }
    };

    const pedirConfirmacion = () => {
        const { domicilio, causa, envio, devolucion } = captura;
        if (!domicilio || !causa || !envio || !devolucion) return notificarError("Completa el domicilio, la causa y las dos fechas.");
        if (envio > devolucion) return notificarError("La fecha de envío no puede ser posterior a la de devolución.");
        setConfirmar(true);
    };

    const guardar = async () => {
        setConfirmar(false);
        setEstado("guardando");
        const elegido = domicilios[Number(captura.domicilio)];
        try {
            await CarteoService.guardarManual({
                idCartera: Number(cartera),
                idCuenta: cuenta.idCuenta,
                fechaEnvio: `${captura.envio}T00:00:00`,
                fechaRechazo: `${captura.devolucion}T00:00:00`,
                domicilio: elegido.domicilio,
                codigoPostal: elegido.codigoPostal,
                idRechazo: Number(captura.causa),
            });
            toast.success("Carteo devuelto guardado.");
            // Legacy: al guardar se limpia para capturar la siguiente cuenta.
            setTexto("");
            limpiarCuenta();
        } catch (causa) {
            setEstado("listo");
            notificarError("No se pudo guardar el carteo devuelto.", causa);
        }
    };

    const vacio = {
        inicio: { titulo: "Busca la cuenta de la carta devuelta", detalle: "Después podrás capturar el domicilio, la causa y las fechas." },
        buscando: { titulo: "Buscando cuenta…" },
        "no-existe": { titulo: tipo === "cuenta" ? "La cuenta no existe en esta cartera" : "El expediente no existe en esta cartera", detalle: tipo === "cuenta" ? "Revisa el número y la cartera." : "Escríbelo con las 3 letras de la cartera, por ejemplo ABC12345." },
        error: { titulo: "No se pudo buscar la cuenta", detalle: "Presiona Buscar cuenta para intentarlo de nuevo.", tono: "alerta" },
    }[estado];

    return (
        <>
            <FormularioInformacion titulo="Buscar cuenta" onSubmit={buscar} ocupado={estado === "buscando"} deshabilitado={estado === "guardando"} accionDeshabilitada={!cartera} motivo={FALTA_CARTERA} accion="Buscar cuenta" accionOcupado="Buscando…">
                <CampoCartera id="carteo" filtros={filtros} />
                <FloatingSelect id="carteo-buscar-por" label="Buscar por" value={tipo} onChange={(event) => { setTipo(event.target.value); limpiarCuenta(); }} options={TIPOS_BUSQUEDA} />
                <FloatingInput id="carteo-cuenta" label={tipo === "cuenta" ? "Cuenta" : "Expediente"} value={texto} onChange={(event) => { setTexto(event.target.value); if (cuenta || estado !== "inicio") limpiarCuenta(); }} autoComplete="off" required />
            </FormularioInformacion>

            {cuenta ? (
                <>
                    <dl className="grid shrink-0 gap-x-6 gap-y-2 rounded-lg border border-border bg-surface p-3 text-sm sm:grid-cols-3">
                        {[["Cuenta", cuenta.idCuenta], ["Expediente", cuenta.expediente], ["Deudor", cuenta.nombreDeudor]].map(([nombre, valor]) => (
                            <div key={nombre} className="min-w-0">
                                <dt className="text-xs text-muted-foreground">{nombre}</dt>
                                <dd className="break-words font-medium text-foreground">{String(valor ?? "").trim() || "—"}</dd>
                            </div>
                        ))}
                    </dl>
                    {domicilios.length ? (
                        <FormularioInformacion titulo="Capturar carteo devuelto" onSubmit={pedirConfirmacion} ocupado={estado === "guardando"} accion="Guardar carteo" accionOcupado="Guardando…">
                            <FloatingSelect
                                id="carteo-domicilio"
                                label="Domicilio"
                                value={captura.domicilio}
                                onChange={(event) => cambiar("domicilio")(event.target.value)}
                                options={domicilios.map((fila, indice) => ({ value: String(indice), label: `${fila.domicilio} · C.P. ${fila.codigoPostal || "—"}` }))}
                                className="sm:col-span-2"
                                required
                            />
                            <CatalogSelect id="carteo-causa" label="Causa de devolución" catalogId={CATALOGO_CAUSAS} value={captura.causa} onChange={(event) => cambiar("causa")(event.target.value)} required />
                            <DatePicker id="carteo-fecha-envio" label="Fecha de envío" value={captura.envio} onChange={cambiar("envio")} min={minima} max={hoy} required />
                            <DatePicker id="carteo-fecha-devolucion" label="Fecha de devolución" value={captura.devolucion} onChange={cambiar("devolucion")} min={captura.envio || minima} max={hoy} required />
                        </FormularioInformacion>
                    ) : (
                        <EstadoInformacion titulo="La cuenta no tiene domicilios" detalle="Sin un domicilio no se puede registrar el carteo devuelto." tono="alerta" />
                    )}
                </>
            ) : <EstadoInformacion {...vacio} />}

            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={guardar} title="Guardar carteo devuelto" confirmText="Guardar">
                <p>¿Guardar el carteo devuelto de la cuenta {cuenta?.idCuenta}?</p>
                <p className="text-muted-foreground">Envío: {fechaCorta(captura.envio)}. Devolución: {fechaCorta(captura.devolucion)}.</p>
            </ConfirmModal>
        </>
    );
}
