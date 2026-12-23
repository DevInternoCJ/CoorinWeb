import React, { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import DatePicker from "../../../../../components/Select/DatePicker";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import { modalButton } from "../../../../../components/Modal/modalStyles";
import { gestionSearchSchema } from "../../../../../schemas/formSchemas";
import { notificarError } from "../../../../../utils/avisarError";
import { hoyLocalIso } from "../../../../../utils/fechaLocal";
import {
    EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion,
} from "../../consultations/information/FormularioInformacion";

const MAX_COMENTARIO = 8000;
const soloFecha = (valor) => String(valor ?? "").split("T")[0];
const clave = (registro) => `${soloFecha(registro?.Fecha)}|${registro?.Hora}`;

/**
 * Busca los registros de una cuenta y permite corregir el comentario de uno.
 * @param {string} nombre - Lo que se edita, con artículo ("las gestiones")
 * @param {Function} buscarRegistros - Recibe { idCartera, idCuenta }
 * @param {Function} guardar - Recibe { idCartera, idCuenta, registro, fecha, comentario }
 * @param {Function} columnas - Convierte un registro en la fila que se muestra
 */
const EditorComentarios = ({ id, titulo, nombre, buscarRegistros, guardar, columnas, conFecha = false }) => {
    const [cartera, setCartera] = useState("");
    const [cuenta, setCuenta] = useState("");
    const [fecha, setFecha] = useState("");
    // Se guarda con la cuenta buscada aunque después se cambien los filtros.
    const [busqueda, setBusqueda] = useState(null);
    const [registros, setRegistros] = useState([]);
    const [elegido, setElegido] = useState(null);
    const [comentario, setComentario] = useState("");
    const [ocupado, setOcupado] = useState("");
    const montado = useRef(true);

    useEffect(() => {
        montado.current = true;
        return () => { montado.current = false; };
    }, []);

    const visibles = useMemo(
        () => (fecha ? registros.filter((registro) => soloFecha(registro.Fecha) === fecha) : registros),
        [registros, fecha],
    );
    const rows = useMemo(() => visibles.map(columnas), [visibles, columnas]);

    const limpiar = () => {
        setBusqueda(null);
        setRegistros([]);
        setElegido(null);
        setComentario("");
    };

    const elegir = (registro) => {
        setElegido(registro);
        setComentario(registro?.Comentario ?? "");
    };

    const buscar = async () => {
        const filtros = gestionSearchSchema.safeParse({ idCartera: cartera, idCuenta: cuenta });
        if (!filtros.success) {
            notificarError(filtros.error.issues[0].message);
            return;
        }
        limpiar();
        setOcupado("buscar");
        try {
            const datos = await buscarRegistros(filtros.data);
            if (!montado.current) return;
            setRegistros(Array.isArray(datos) ? datos : []);
            setBusqueda(filtros.data);
        } catch (error) {
            if (!montado.current) return;
            if (error?.response?.status === 404) setBusqueda(filtros.data);
            else notificarError(`No se pudieron consultar ${nombre}.`, error);
        } finally {
            if (montado.current) setOcupado("");
        }
    };

    const editar = async () => {
        const texto = comentario.trim();
        if (!texto) {
            notificarError("El comentario es obligatorio.");
            return;
        }
        setOcupado("guardar");
        try {
            await guardar({ ...busqueda, registro: elegido, fecha: soloFecha(elegido.Fecha), comentario: texto });
            toast.success("Comentario actualizado.");
        } catch (error) {
            notificarError("No se pudo guardar el comentario.", error);
            if (montado.current) setOcupado("");
            return;
        }
        // El cambio ya se guardó: si falla la recarga se conserva lo que está en pantalla.
        try {
            const datos = await buscarRegistros(busqueda);
            if (!montado.current) return;
            const nuevos = Array.isArray(datos) ? datos : [];
            setRegistros(nuevos);
            elegir(nuevos.find((registro) => clave(registro) === clave(elegido)) ?? null);
        } catch (error) {
            if (montado.current) notificarError("El comentario se guardó, pero no se pudo actualizar la lista.", error);
        } finally {
            if (montado.current) setOcupado("");
        }
    };

    const estado = () => {
        if (ocupado === "buscar") return { titulo: `Consultando ${nombre}…` };
        if (busqueda && registros.length) return { titulo: "Sin resultados en esa fecha", detalle: "Quita la fecha para ver todos los registros de la cuenta." };
        if (busqueda) return { titulo: "Sin resultados", detalle: `La cuenta no tiene registros en esa cartera.` };
        return { titulo: `Busca ${nombre} de una cuenta`, detalle: "Después elige un registro de la lista para corregir su comentario." };
    };

    const sinCambios = !elegido || comentario.trim() === String(elegido.Comentario ?? "").trim();

    return (
        <SeccionInformacion>
            <FormularioInformacion titulo={titulo} onSubmit={buscar} ocupado={ocupado === "buscar"} deshabilitado={ocupado === "guardar"} accion="Buscar" accionOcupado="Buscando…">
                <CatalogSelect id={`${id}-cartera`} label="Cartera" value={cartera} onChange={(event) => { setCartera(event.target.value); limpiar(); }} required />
                <FloatingInput id={`${id}-cuenta`} label="Cuenta" value={cuenta} onChange={(event) => { setCuenta(event.target.value); limpiar(); }} autoComplete="off" required />
                {conFecha && (
                    <DatePicker id={`${id}-fecha`} label="Fecha (opcional)" value={fecha} min="2016-01-01" max={hoyLocalIso()} onChange={(valor) => { setFecha(valor); elegir(null); }} />
                )}
            </FormularioInformacion>

            {rows.length > 0 ? (
                <>
                    <ResultadosInformacion titulo={titulo} rows={rows} seleccionada={visibles.indexOf(elegido)} onSeleccionar={(indice) => elegir(visibles[indice])} />
                    <div className="shrink-0 rounded-lg border border-border bg-surface-secondary p-3">
                        <label htmlFor={`${id}-comentario`} className="mb-1.5 block text-sm font-medium">
                            {elegido ? `Comentario del ${soloFecha(elegido.Fecha).split("-").reverse().join("/")} a las ${String(elegido.Hora ?? "").split(".")[0]}` : "Elige un registro de la lista para editar su comentario"}
                        </label>
                        <textarea
                            id={`${id}-comentario`}
                            rows={3}
                            maxLength={MAX_COMENTARIO}
                            value={comentario}
                            disabled={!elegido || Boolean(ocupado)}
                            onChange={(event) => setComentario(event.target.value)}
                            className="block min-h-20 w-full resize-y rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground scrollbar-gray focus:border-jerarquia2 focus:outline-none focus:ring-1 focus:ring-jerarquia2 disabled:opacity-50"
                        />
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs tabular-nums text-muted-foreground">{comentario.length.toLocaleString("es-MX")} de {MAX_COMENTARIO.toLocaleString("es-MX")} caracteres</span>
                            <div className="flex flex-wrap items-center justify-end gap-2">
                                {elegido && sinCambios && !ocupado && <span role="status" className="text-xs font-medium text-foreground">Cambia el comentario para poder guardarlo.</span>}
                                <button type="button" className={modalButton.secondary} disabled={sinCambios || Boolean(ocupado)} onClick={() => elegir(elegido)}>Deshacer cambios</button>
                                <button type="button" className={modalButton.primary} disabled={sinCambios || Boolean(ocupado)} onClick={editar}>{ocupado === "guardar" ? "Guardando…" : "Guardar comentario"}</button>
                            </div>
                        </div>
                    </div>
                </>
            ) : <EstadoInformacion {...estado()} />}
        </SeccionInformacion>
    );
};

export default EditorComentarios;
