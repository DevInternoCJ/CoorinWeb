import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { getSuperInfo, InsertSuper } from "../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../utils/avisarError";
import { FALTA_CARTERA } from "../../../../../utils/motivoCarga";
import {
    CampoCartera, EstadoInformacion, FormularioInformacion, ResultadosInformacion,
} from "../../consultations/information/FormularioInformacion";

const plural = (cantidad, uno, varios) => `${cantidad.toLocaleString("es-MX")} ${cantidad === 1 ? uno : varios}`;

const normalizar = (fila) => ({
    idEjecutivo: fila.idEjecutivo ?? fila.IdEjecutivo,
    usuario: fila.Usuario ?? fila.usuario ?? "",
    nombre: fila.NombreEjecutivo ?? fila.nombreEjecutivo ?? "",
    segmento: fila.Segmento ?? fila.segmento ?? "",
});

export default function AsignarCuentas({ filtros }) {
    const { cartera, consulta, consultas, cargandoConsultas, setConsulta } = filtros;
    const [supervisores, setSupervisores] = useState([]);
    const [estado, setEstado] = useState("cargando");
    const [intento, setIntento] = useState(0);
    // Por ejecutivo y no por fila: quien tiene varios segmentos aparece más de una vez.
    const [elegidos, setElegidos] = useState(() => new Set());
    const [cuentas, setCuentas] = useState("");
    const [confirmar, setConfirmar] = useState(false);
    const [asignando, setAsignando] = useState(false);

    useEffect(() => {
        if (!cartera) return undefined;
        let vigente = true;
        setEstado("cargando");
        getSuperInfo(cartera)
            .then((data) => {
                if (!vigente) return;
                const filas = (Array.isArray(data) ? data : []).map(normalizar);
                setSupervisores(filas.sort((a, b) => a.nombre.localeCompare(b.nombre, "es")));
                setEstado("listo");
            })
            .catch((error) => {
                if (!vigente) return;
                setEstado("error");
                notificarError("No se pudieron cargar los supervisores.", error);
            });
        return () => { vigente = false; };
    }, [cartera, intento]);

    const rows = useMemo(
        () => supervisores.map(({ usuario, nombre, segmento }) => ({ Usuario: usuario, Nombre: nombre, Segmento: segmento })),
        [supervisores],
    );
    const seleccionada = useMemo(
        () => new Set(supervisores.flatMap((fila, indice) => (elegidos.has(fila.idEjecutivo) ? [indice] : []))),
        [supervisores, elegidos],
    );

    const marcar = (indices, elegir) => setElegidos((actuales) => {
        const nuevos = new Set(actuales);
        indices.forEach((indice) => nuevos[elegir ? "add" : "delete"](supervisores[indice].idEjecutivo));
        return nuevos;
    });

    const cantidad = Number(cuentas);
    const consultaElegida = consultas.find((item) => String(item.idConsulta) === String(consulta));

    const pedirConfirmacion = () => {
        if (estado === "error") return setIntento((actual) => actual + 1);
        if (!consultaElegida) return toast.error("Selecciona una consulta.");
        if (!Number.isInteger(cantidad) || cantidad <= 0) return toast.error("Escribe cuántas cuentas recibirá cada supervisor.");
        if (!elegidos.size) return toast.error("Elige al menos un supervisor.");
        setConfirmar(true);
    };

    const asignar = async () => {
        setConfirmar(false);
        setAsignando(true);
        try {
            await InsertSuper({
                idCartera: Number(cartera),
                idConsulta: Number(consulta),
                numeroCuentasAAsignar: cantidad,
                ejecutivos: [...elegidos].map((idEjecutivo) => ({ idEjecutivo, asignar: true })),
            });
            // NORI no informa cuántas cuentas encontró; pueden ser menos que las pedidas.
            toast.success(`Asignación lista para ${plural(elegidos.size, "supervisor", "supervisores")}: hasta ${plural(cantidad, "cuenta", "cuentas")} para cada uno.`);
            setElegidos(new Set());
            setConsulta("");
            setCuentas("");
        } catch (error) {
            notificarError("No se pudieron asignar las cuentas.", error);
        } finally {
            setAsignando(false);
        }
    };

    const vacio = () => {
        if (!cartera) return { titulo: "Selecciona una cartera" };
        if (estado === "cargando") return { titulo: "Cargando supervisores…" };
        if (estado === "error") return { titulo: "No se pudieron cargar los supervisores", detalle: "Vuelve a intentarlo para poder asignar.", tono: "alerta" };
        return { titulo: "Esta cartera no tiene supervisores" };
    };

    return (
        <>
            <FormularioInformacion
                titulo="Asignar cuentas"
                onSubmit={pedirConfirmacion}
                ocupado={asignando}
                accionDeshabilitada={!cartera || estado === "cargando"}
                motivo={cartera ? "Espera a que carguen los supervisores." : FALTA_CARTERA}
                accion={estado === "error" ? "Reintentar" : "Asignar cuentas"}
                accionOcupado="Asignando…"
                ayuda="Las cuentas se toman al azar de la consulta. Se omiten las que ya se revisaron en los últimos 30 días y las asignadas hoy."
            >
                <CampoCartera id="supervisor" filtros={filtros} />
                <FloatingSelect
                    id="supervisor-consulta"
                    label={cargandoConsultas ? "Consulta (cargando…)" : "Consulta"}
                    value={consulta}
                    onChange={(event) => setConsulta(event.target.value)}
                    options={[
                        { value: "", label: consultas.length || cargandoConsultas ? "Selecciona una consulta" : "Sin consultas guardadas" },
                        ...consultas.map((item) => ({ value: String(item.idConsulta), label: item.nombreConsulta })),
                    ]}
                    disabled={cargandoConsultas}
                    required
                />
                <FloatingInput id="supervisor-cuentas" label="Cuentas por supervisor" type="number" min="1" step="1" value={cuentas} onChange={(event) => setCuentas(event.target.value)} required />
            </FormularioInformacion>

            {estado === "listo" && rows.length > 0 ? (
                <ResultadosInformacion
                    titulo={elegidos.size ? `Supervisores: ${plural(elegidos.size, "elegido", "elegidos")}` : "Elige los supervisores"}
                    rows={rows}
                    seleccionada={seleccionada}
                    onSeleccionar={(indice) => marcar([indice], !seleccionada.has(indice))}
                    onSeleccionarTodas={marcar}
                    puedeElegir={() => !asignando}
                />
            ) : (
                <EstadoInformacion {...vacio()} />
            )}

            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={asignar} title="Confirmar asignación" confirmText="Asignar cuentas">
                <p>¿Asignar hasta {plural(cantidad, "cuenta", "cuentas")} de «{consultaElegida?.nombreConsulta}» a {elegidos.size === 1 ? "1 supervisor" : `cada uno de los ${elegidos.size} supervisores`}?</p>
                <p className="text-muted-foreground">Si ya tienen cuentas asignadas hoy, se reemplazan por estas.</p>
            </ConfirmModal>
        </>
    );
}
