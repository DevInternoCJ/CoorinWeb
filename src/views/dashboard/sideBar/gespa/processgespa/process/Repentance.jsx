import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import CatalogSelect from "../../../../../../components/Select/CatalogSelect";
import FloatingInput from "../../../../../../components/Select/FloatingInput";
import FloatingSelect from "../../../../../../components/Select/FloatingSelect";
import ConfirmModal from "../../../../../../components/Modal/ConfirmModal";
import { useUserStore } from "../../../../../../contextGlobal/userStore";
import { ACTIVE_SERVER } from "../../../../../../config/backend";
import { notificarError } from "../../../../../../utils/avisarError";
import { buscarArrepentimientoGespa, ejecutarArrepentimientoGespa } from "../../../../../../services/mark/orochi/LokiServices";

// Réplica de frmArrepentimientos: se busca por concepto, se elige una fila y se revierte con [4.2.Arrepentimientos].
// "Reestructura" y "Elimina Negociación" no se ofrecen: NORI no tiene la búsqueda de la primera y mapea mal la segunda.
const CONCEPTOS_BASE = ["Cuenta", "Negociación", "Teléfono", "Correo", "Domicilio", "Datos Erróneos", "Cargo en línea", "Reporte de pago", "Titular"];
// Legacy (llenaComboDatos): en cartera 5 solo estos ejecutivos cancelan negociaciones.
const NEGOCIACION_CARTERA_5 = ["16341", "17429", "28916", "18905", "27761", "19332", "35143", "15867", "7168"];
const CORREO_WLP = ["28916", "25268", "26063"];
const DICTAMINADAS = ["28916", "13896", "13745", "11106", "13757"];

const v = (row, ...keys) => keys.map((key) => row?.[key]).find((item) => item !== undefined && item !== null);
const fecha = (valor) => String(valor ?? "").slice(0, 10);
// NORI recibe Segundo_Insert como DateTime: se manda la fecha del registro con su hora.
const fechaConHora = (dia, hora) => (dia && hora ? `${fecha(dia)}T${String(hora).slice(0, 8)}` : null);

// Por concepto: dato, fechas que identifican el registro y pregunta de confirmación (iguales al legacy).
const ACCIONES = {
    Cuenta: { boton: "Redefinir", armar: (row, cuenta) => ({ pregunta: `¿Está seguro de redefinir la cuenta ${cuenta}?` }) },
    "Cargo en línea": {
        boton: "Eliminar",
        armar: (row, cuenta) => ({
            dato: `Cargo en línea ${v(row, "cuenta")} ${v(row, "monto")}`,
            fechaInsert: v(row, "fecha"),
            segundoInsert: fechaConHora(v(row, "fecha"), v(row, "hora")),
            pregunta: `¿Está seguro de eliminar el cargo en línea de la cuenta ${cuenta}?`,
        }),
    },
    "Reporte de pago": {
        boton: "Eliminar",
        armar: (row, cuenta) => ({
            dato: `Pago reportado ${v(row, "cuenta")} ${v(row, "monto")}`,
            fechaInsert: v(row, "fecha"),
            segundoInsert: fechaConHora(v(row, "fecha"), v(row, "hora")),
            pregunta: `¿Está seguro de eliminar el reporte de pago de la cuenta ${cuenta}?`,
        }),
    },
    Negociación: {
        boton: "Cancelar",
        armar: (row, cuenta) => ({
            fechaInsert: v(row, "fechaCreacion"),
            segundoInsert: fechaConHora(v(row, "fechaCreacion"), v(row, "horaCreacion")),
            pregunta: `¿Está seguro de cancelar la negociación de la cuenta ${cuenta}?`,
        }),
    },
    Teléfono: {
        boton: "Arrepentir",
        armar: (row, cuenta) => {
            const dato = v(row, "númeroTelefonico", "númeroTelefónico");
            return { dato, pregunta: `¿Está seguro de clasificar como 'Nuevo' el teléfono ${dato} de la cuenta ${cuenta}?` };
        },
    },
    Titular: {
        boton: "Arrepentir",
        armar: (row, cuenta) => {
            const dato = v(row, "númeroTelfonico", "númeroTelefonico", "númeroTelefónico");
            return { dato, pregunta: `¿Está seguro de clasificar como origen 'Gestión' y quitar confirmación al teléfono ${dato} de la cuenta ${cuenta}?` };
        },
    },
    Correo: {
        boton: "Arrepentir",
        armar: (row, cuenta) => {
            const dato = v(row, "correoElectronico", "correoElectrónico");
            return { dato, pregunta: `¿Está seguro de clasificar como 'Sin Verificar' el correo ${dato} de la cuenta ${cuenta}?` };
        },
    },
    "Correo WLP": {
        boton: "Arrepentir",
        armar: (row, cuenta) => {
            const dato = v(row, "correoElectronico", "correoElectrónico");
            return { dato, pregunta: `¿Está seguro de clasificar como Origen 'Titular' el correo ${dato} de la cuenta ${cuenta}?` };
        },
    },
    Dictaminadas: {
        boton: "Eliminar",
        armar: (row, cuenta) => ({ dato: v(row, "idCuenta"), pregunta: `¿Está seguro de eliminar la cuenta ${cuenta} de dictaminadas?` }),
    },
    Domicilio: {
        boton: "Arrepentir",
        armar: (row, cuenta) => {
            const dato = v(row, "calle");
            return { dato, pregunta: `¿Está seguro de clasificar como 'Sin Verificar' el domicilio ${dato} de la cuenta ${cuenta}?` };
        },
    },
    "Datos Erróneos": {
        boton: "Eliminar",
        armar: (row, cuenta) => ({
            dato: v(row, "datoErróneo", "datoErroneo"),
            fechaHoraInsert: v(row, "fecha"),
            pregunta: `¿Está seguro de eliminar el reporte de dato erróneo de la cuenta ${cuenta}?`,
        }),
    },
};

const filasDe = (response) => {
    const data = response?.data ?? response;
    if (Array.isArray(data)) return data;
    return data && typeof data === "object" ? [data] : [];
};
const mostrar = (valor) => {
    if (valor === null || valor === undefined || valor === "") return "—";
    return /^\d{4}-\d{2}-\d{2}T/.test(String(valor)) ? fecha(valor) : String(valor);
};

const Repentance = () => {
    const user = useUserStore((state) => state.user);
    const idEjecutivo = String(user?.idEjecutivo ?? user?.IdEjecutivo ?? "");
    const carteraFija = user?.idCartera ? String(user.idCartera) : "";
    const [cartera, setCartera] = useState(carteraFija);
    const [concepto, setConcepto] = useState("Cuenta");
    const [cuenta, setCuenta] = useState("");
    const [filas, setFilas] = useState([]);
    const [busquedaHecha, setBusquedaHecha] = useState(false);
    const [loading, setLoading] = useState(false);
    const [pendiente, setPendiente] = useState(null);

    const conceptos = useMemo(() => {
        let lista = [...CONCEPTOS_BASE];
        if (String(user?.idCartera) === "5" && !NEGOCIACION_CARTERA_5.includes(idEjecutivo)) {
            lista = lista.filter((item) => item !== "Negociación");
        }
        if (CORREO_WLP.includes(idEjecutivo)) lista.push("Correo WLP");
        if (DICTAMINADAS.includes(idEjecutivo)) lista.push("Dictaminadas");
        return lista.map((value) => ({ value, label: value }));
    }, [user?.idCartera, idEjecutivo]);

    const columnas = useMemo(() => [...new Set(filas.flatMap((row) => Object.keys(row || {})))], [filas]);

    const reiniciar = () => {
        setFilas([]);
        setBusquedaHecha(false);
    };

    const buscar = async (event) => {
        event?.preventDefault();
        if (!cartera) return toast.warning("Seleccione la cartera.");
        if (!cuenta.trim()) return toast.warning("Escriba la cuenta.");
        setLoading(true);
        try {
            const response = await buscarArrepentimientoGespa({
                idCuenta: cuenta.trim(),
                idCartera: Number(cartera),
                criterioBusqueda: concepto,
                servidor: ACTIVE_SERVER,
            });
            const resultado = filasDe(response);
            setFilas(resultado);
            setBusquedaHecha(true);
            if (!resultado.length) toast.info("No se encontró información para el concepto seleccionado.");
        } catch (error) {
            reiniciar();
            notificarError("No fue posible buscar la cuenta.", error);
        } finally {
            setLoading(false);
        }
    };

    const ejecutar = async () => {
        const { payload } = pendiente;
        setPendiente(null);
        setLoading(true);
        try {
            await ejecutarArrepentimientoGespa(payload);
            toast.success("Arrepentimiento aplicado correctamente.");
            await buscar();
        } catch (error) {
            notificarError("No fue posible aplicar el arrepentimiento.", error);
        } finally {
            setLoading(false);
        }
    };

    const prepararFila = (row) => {
        const accion = ACCIONES[concepto];
        if (!accion) return;
        const datos = accion.armar(row, cuenta.trim());
        setPendiente({
            pregunta: datos.pregunta,
            payload: {
                idCartera: Number(cartera),
                idCuenta: cuenta.trim(),
                // Legacy: @idEjecutivo siempre es el ejecutivo de la sesión.
                idEjecutivo: Number(idEjecutivo) || null,
                concepto,
                dato: datos.dato ?? "",
                fechaInsert: datos.fechaInsert ?? null,
                segundoInsert: datos.segundoInsert ?? null,
                fechaHoraInsert: datos.fechaHoraInsert ?? null,
                servidor: ACTIVE_SERVER,
            },
        });
    };

    return (
        <form onSubmit={buscar} className="w-full space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <CatalogSelect
                    id="arrepentimiento-cartera"
                    label="Cartera"
                    value={cartera}
                    onChange={(event) => { setCartera(event.target.value); reiniciar(); }}
                    disabled={Boolean(carteraFija)}
                    required
                />
                <FloatingSelect
                    id="arrepentimiento-concepto"
                    label="Concepto"
                    value={concepto}
                    onChange={(event) => { setConcepto(event.target.value); reiniciar(); }}
                    options={conceptos}
                    required
                />
                <FloatingInput
                    id="arrepentimiento-cuenta"
                    label="Cuenta"
                    value={cuenta}
                    onChange={(event) => { setCuenta(event.target.value); reiniciar(); }}
                    required
                />
            </div>
            <div className="flex justify-end">
                <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center rounded-lg border border-transparent bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50"
                >
                    {loading ? "Procesando…" : "Buscar"}
                </button>
            </div>

            {busquedaHecha && filas.length > 0 && (
                <div className="max-h-[45vh] overflow-auto rounded-lg border border-border">
                    <table className="min-w-full text-left text-xs">
                        <thead className="sticky top-0 bg-surface text-muted-foreground">
                            <tr>
                                <th className="px-3 py-2" aria-label="Acción" />
                                {columnas.map((columna) => (
                                    <th key={columna} className="whitespace-nowrap px-3 py-2 font-semibold">{columna}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {filas.map((row, index) => (
                                <tr key={index} className="text-foreground">
                                    <td className="px-3 py-2">
                                        <button
                                            type="button"
                                            onClick={() => prepararFila(row)}
                                            disabled={loading}
                                            className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-overlay disabled:opacity-50"
                                        >
                                            {ACCIONES[concepto]?.boton ?? "Aplicar"}
                                        </button>
                                    </td>
                                    {columnas.map((columna) => (
                                        <td key={columna} className="whitespace-nowrap px-3 py-2">{mostrar(row?.[columna])}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <ConfirmModal
                isOpen={Boolean(pendiente)}
                onClose={() => setPendiente(null)}
                onConfirm={ejecutar}
                title="Confirmar acción"
                confirmText="Aceptar"
            >
                <p>{pendiente?.pregunta}</p>
            </ConfirmModal>
        </form>
    );
};

export default Repentance;
