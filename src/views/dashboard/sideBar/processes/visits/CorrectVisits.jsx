import React, { useState } from "react";
import { toast } from "sonner";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import DatePicker from "../../../../../components/Select/DatePicker";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import VisitService from "../../../../../services/visits/VisitService";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { CONFIRMED_CATALOG_IDS } from "../../../../../schemas/formSchemas";
import { notificarError } from "../../../../../utils/avisarError";

// Réplica de frmEditarVisitas contra NORI:
// GET  /procesos/visitas/corregir/buscar  { idCartera, idCuenta }
// PUT  /procesos/visitas/corregir/editar  { idCartera, idCuenta, fechaVisitaKey, horaVisitaKey, campo, nuevoValor }
// `campo` es el enum CampoEdicionVisita (NORI no usa JsonStringEnumConverter, por eso va como número).
const CAMPOS = [
    { value: "0", label: "Fecha Visita" },
    { value: "1", label: "Ejecutivo" },
    { value: "2", label: "Sucursal" },
    { value: "3", label: "Comentario" },
];

const isoLocal = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const hoy = () => isoLocal(new Date());
// Legacy: dtpFecha.MinDate = hoy - 30 días y MaxDate = hoy.
const hace30Dias = () => {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - 30);
    return isoLocal(fecha);
};
const valor = (row, ...keys) => keys.map((key) => row?.[key]).find((item) => item !== undefined && item !== null);
const soloFecha = (texto) => String(texto ?? "").slice(0, 10);
const soloHora = (texto) => String(texto ?? "").slice(0, 8);

const CorrectVisits = () => {
    const user = useUserStore((state) => state.user);
    const carteraFija = user?.idCartera ? String(user.idCartera) : "";
    const [cartera, setCartera] = useState(carteraFija);
    const [cuenta, setCuenta] = useState("");
    const [visitas, setVisitas] = useState([]);
    const [seleccion, setSeleccion] = useState(null);
    const [campo, setCampo] = useState("");
    const [nuevoValor, setNuevoValor] = useState("");
    const [processing, setProcessing] = useState(false);
    const [confirmar, setConfirmar] = useState(false);

    const limpiarEdicion = () => {
        setSeleccion(null);
        setCampo("");
        setNuevoValor("");
    };

    const buscar = async (event) => {
        event.preventDefault();
        if (!cartera) return toast.warning("Seleccione la cartera");
        if (!cuenta.trim()) return toast.warning("Favor de escribir una cuenta");
        setProcessing(true);
        limpiarEdicion();
        try {
            const result = await VisitService.buscarCorreccion({ idCartera: Number(cartera), idCuenta: cuenta.trim() });
            const rows = Array.isArray(result) ? result : result?.data ?? [];
            setVisitas(rows);
            if (rows.length) toast.info("Seleccione el registro a editar.");
            else toast.info("No existen visitas para esta cuenta.");
        } catch (error) {
            setVisitas([]);
            notificarError("Error obteniendo la cuenta.", error);
        } finally {
            setProcessing(false);
        }
    };

    const cambiarCampo = (event) => {
        const siguiente = event.target.value;
        setCampo(siguiente);
        setNuevoValor(siguiente === "0" ? hoy() : "");
    };

    const validar = () => {
        if (!seleccion) return "Seleccione el registro a editar.";
        if (campo === "") return "Seleccione el dato a corregir.";
        const texto = String(nuevoValor).trim();
        if (campo === "0" && (texto < hace30Dias() || texto > hoy())) return "Seleccione una fecha de los últimos 30 días.";
        if (campo === "1" && !/^[A-Z]{4}$/.test(texto)) return "Escriba la clave de visitador, consta de 4 letras mayúsculas.";
        if (campo === "2" && !texto) return "Seleccione la sucursal para la visita.";
        if (campo === "3" && !texto) return "Escriba el comentario de la visita.";
        return "";
    };

    const pedirConfirmacion = () => {
        const mensaje = validar();
        if (mensaje) return toast.warning(mensaje);
        setConfirmar(true);
    };

    const guardar = async () => {
        setConfirmar(false);
        setProcessing(true);
        try {
            await VisitService.editarCorreccion({
                idCartera: Number(cartera),
                idCuenta: cuenta.trim(),
                fechaVisitaKey: valor(seleccion, "fechaVisita", "FechaVisita"),
                horaVisitaKey: soloHora(valor(seleccion, "horaVisita", "HoraVisita")),
                campo: Number(campo),
                nuevoValor: String(nuevoValor).trim(),
            });
            toast.success(`Se editó la visita de la cuenta ${cuenta.trim()}.`);
            const result = await VisitService.buscarCorreccion({ idCartera: Number(cartera), idCuenta: cuenta.trim() });
            setVisitas(Array.isArray(result) ? result : result?.data ?? []);
            limpiarEdicion();
        } catch (error) {
            notificarError(`Falló la edición de la cuenta ${cuenta.trim()}.`, error);
        } finally {
            setProcessing(false);
        }
    };

    const filaClave = (row) => `${valor(row, "fechaVisita", "FechaVisita")}|${valor(row, "horaVisita", "HoraVisita")}`;

    return (
        <form onSubmit={buscar} className="flex flex-col gap-5" noValidate>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <CatalogSelect
                    id="corregir-cartera"
                    label="Cartera"
                    value={cartera}
                    onChange={(event) => { setCartera(event.target.value); setVisitas([]); limpiarEdicion(); }}
                    disabled={Boolean(carteraFija)}
                    required
                />
                <FloatingInput
                    id="corregir-cuenta"
                    label="Cuenta"
                    value={cuenta}
                    onChange={(event) => { setCuenta(event.target.value); setVisitas([]); limpiarEdicion(); }}
                    required
                />
                <div className="flex items-end">
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex w-full items-center justify-center rounded-lg border border-transparent bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50"
                    >
                        {processing ? "Procesando…" : "Buscar visitas"}
                    </button>
                </div>
            </div>

            {visitas.length > 0 && (
                <div className="max-h-64 overflow-auto rounded-lg border border-border">
                    <table className="min-w-full text-left text-xs">
                        <thead className="sticky top-0 bg-surface text-muted-foreground">
                            <tr>
                                {["Fecha visita", "Hora", "Ejecutivo", "Sucursal", "Contacto", "Situación", "Comentario"].map((titulo) => (
                                    <th key={titulo} className="whitespace-nowrap px-3 py-2 font-semibold">{titulo}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {visitas.map((row) => {
                                const activa = seleccion && filaClave(seleccion) === filaClave(row);
                                return (
                                    <tr
                                        key={filaClave(row)}
                                        onClick={() => setSeleccion(row)}
                                        aria-selected={Boolean(activa)}
                                        className={`cursor-pointer text-foreground hover:bg-overlay ${activa ? "bg-overlay ring-1 ring-inset ring-primary" : ""}`}
                                    >
                                        <td className="whitespace-nowrap px-3 py-2">{soloFecha(valor(row, "fechaVisita", "FechaVisita"))}</td>
                                        <td className="whitespace-nowrap px-3 py-2">{soloHora(valor(row, "horaVisita", "HoraVisita"))}</td>
                                        <td className="whitespace-nowrap px-3 py-2">{valor(row, "usuario", "Usuario")} {valor(row, "nombreEjecutivo", "NombreEjecutivo")}</td>
                                        <td className="whitespace-nowrap px-3 py-2">{valor(row, "sucursal", "Sucursal") ?? "—"}</td>
                                        <td className="whitespace-nowrap px-3 py-2">{valor(row, "contacto", "Contacto") ?? "—"}</td>
                                        <td className="whitespace-nowrap px-3 py-2">{valor(row, "situacion", "Situacion") ?? "—"}</td>
                                        <td className="max-w-72 truncate px-3 py-2" title={valor(row, "comentario", "Comentario") ?? ""}>{valor(row, "comentario", "Comentario") ?? "—"}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {seleccion && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <FloatingSelect id="corregir-campo" label="Dato a corregir" value={campo} onChange={cambiarCampo} options={CAMPOS} required />
                    {campo === "0" && (
                        <DatePicker id="corregir-fecha" label="Nueva fecha de visita" value={nuevoValor} onChange={setNuevoValor} min={hace30Dias()} max={hoy()} className="w-full" />
                    )}
                    {campo === "1" && (
                        <FloatingInput
                            id="corregir-ejecutivo"
                            label="Clave del ejecutivo"
                            value={nuevoValor}
                            onChange={(event) => setNuevoValor(event.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 4))}
                            maxLength={4}
                            required
                        />
                    )}
                    {campo === "2" && (
                        <CatalogSelect
                            id="corregir-sucursal"
                            label="Sucursal"
                            catalogId={CONFIRMED_CATALOG_IDS.SUCURSALES}
                            value={nuevoValor}
                            onChange={(event) => setNuevoValor(event.target.value)}
                            required
                        />
                    )}
                    {campo === "3" && (
                        <div className="md:col-span-2">
                            <label htmlFor="corregir-comentario" className="mb-1.5 block text-sm font-medium text-foreground">Nuevo comentario</label>
                            <textarea
                                id="corregir-comentario"
                                value={nuevoValor}
                                onChange={(event) => setNuevoValor(event.target.value)}
                                maxLength={8000}
                                className="min-h-28 w-full resize-y rounded-lg border border-border bg-surface-secondary px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-jerarquia2 focus:ring-2 focus:ring-jerarquia2/30"
                            />
                        </div>
                    )}
                    <div className="flex items-end justify-end md:col-span-2">
                        <button
                            type="button"
                            onClick={pedirConfirmacion}
                            disabled={processing || campo === ""}
                            className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50"
                        >
                            Guardar corrección
                        </button>
                    </div>
                </div>
            )}

            <ConfirmModal
                isOpen={confirmar}
                onClose={() => setConfirmar(false)}
                onConfirm={guardar}
                title="Edición de visita"
                confirmText="Editar"
            >
                <p>¿Desea editar la información de la visita?</p>
            </ConfirmModal>
        </form>
    );
};

export default CorrectVisits;
