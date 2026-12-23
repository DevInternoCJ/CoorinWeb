import React, { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import AtajosFiltros from "../../../../../components/Filtros/AtajosFiltros";
import SelectorArchivo from "../../../../../components/CargaArchivo/SelectorArchivo";
import DatePicker from "../../../../../components/Select/DatePicker";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import { modalButton } from "../../../../../components/Modal/modalStyles";
import ConsultationService from "../../../../../services/consultations/ConsultationService";
import { TIPOS_ERROR } from "../../../../../services/logs/LogErrorService";
import { avisarError, notificarError } from "../../../../../utils/avisarError";
import { enmascararCuenta, enmascararCuentas } from "../../../../../utils/enmascararCuenta";
import { exportSheetsToXLSX } from "../../../../../utils/ExcelExporter";
import { hoyLocalIso } from "../../../../../utils/fechaLocal";
import TablaResultados from "../Counts/TablaResultados";
import { selectCarteraOptions, useCatalogStore } from "../../../../../contextGlobal/catalogStore";

// Tabla de NORI -> parámetro que la incluye.
const CONCEPTOS = [
    ["Cuenta", "incluirCuenta"],
    ["Gestiones", "incluirGestiones"],
    ["Visitas", "incluirVisitas"],
    ["Negociaciones", "incluirNegociaciones"],
    ["Accionamientos", "incluirAccionamientos"],
    ["Pagos", "incluirPagos"],
];
const MODOS = [["individual", "Individual"], ["archivo", "Archivo"]];
const COLUMNAS_ARCHIVO = ["Cuenta"];
const EXTENSIONES = /\.(xlsx|csv|txt)$/i;
const MIN_DIGITOS = 6;
const MAX_DIGITOS = 16;

const numero = (valor) => valor.toLocaleString("es-MX");
const fechaCorta = (iso) => iso.split("-").reverse().join("/");

const ayer = () => {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - 1);
    return hoyLocalIso(fecha);
};
const haceUnMes = () => {
    const fecha = new Date();
    fecha.setMonth(fecha.getMonth() - 1);
    return hoyLocalIso(fecha);
};
// Mismo mínimo que valida NORI (HistoricoService.ValidarRequest).
const fechaMinima = (cartera) => {
    if (!cartera || [1, 31].includes(Number(cartera))) return "2016-01-01";
    const hoy = new Date();
    return hoyLocalIso(new Date(hoy.getFullYear() - 1, hoy.getMonth(), 1));
};

// NORI envía los valores nulos de la base como un objeto vacío.
const sinNulos = (filas) => filas.map((fila) => Object.fromEntries(
    Object.entries(fila).map(([campo, valor]) => [campo, valor !== null && typeof valor === "object" ? null : valor]),
));

const ModalConsultaHistoricosFiltros = () => {
    const [cartera, setCartera] = useState("");
    const [modo, setModo] = useState("individual");
    const [cuenta, setCuenta] = useState("");
    const [archivo, setArchivo] = useState(null);
    const [conceptos, setConceptos] = useState(["Cuenta"]);
    const [periodo, setPeriodo] = useState(true);
    const [desde, setDesde] = useState(haceUnMes);
    const [hasta, setHasta] = useState(ayer);
    const [consultando, setConsultando] = useState(false);
    const [resultado, setResultado] = useState(null);
    const [pestana, setPestana] = useState("");
    const montado = useRef(true);

    // Si se cierra el modal durante la consulta, no se descarga nada.
    useEffect(() => {
        montado.current = true;
        return () => { montado.current = false; };
    }, []);

    const esIndividual = modo === "individual";
    const minima = fechaMinima(cartera);
    const maxima = ayer();

    const elegirPeriodo = (rango) => { setDesde(rango.desde); setHasta(rango.hasta); };

    const aplicar = (valores) => {
        if (valores.cartera && !selectCarteraOptions(useCatalogStore.getState()).some((opcion) => String(opcion.value) === valores.cartera)) {
            notificarError("Este filtro usa una cartera que ya no tienes disponible.");
            return false;
        }
        setCartera(valores.cartera);
        setConceptos(valores.conceptos);
        setPeriodo(valores.periodo);
        setResultado(null);
        return true;
    };

    const cambiarModo = (nuevo) => {
        if (nuevo === modo) return;
        setModo(nuevo);
        setResultado(null);
    };

    const alternarConcepto = (nombre) => setConceptos((actuales) => (
        actuales.includes(nombre) ? actuales.filter((item) => item !== nombre) : [...actuales, nombre]
    ));

    const elegirArchivo = (file) => {
        if (!file) return;
        if (!EXTENSIONES.test(file.name)) {
            notificarError("El archivo debe ser .xlsx, .csv o .txt.");
            return;
        }
        setArchivo(file);
        setResultado(null);
    };

    const validar = () => {
        if (!Number(cartera)) return "Selecciona una cartera.";
        if (esIndividual && cuenta.length < MIN_DIGITOS) return `Ingresa un número de cuenta de al menos ${MIN_DIGITOS} dígitos.`;
        if (!esIndividual && !archivo) return "Selecciona el archivo con las cuentas.";
        if (!conceptos.length) return "Selecciona al menos un concepto.";
        if (periodo) {
            if (!desde || !hasta) return "Completa las fechas del período.";
            if (desde > hasta) return "La fecha Desde no puede ser posterior a Hasta.";
            if (desde < minima) return `Para esta cartera el período inicia el ${fechaCorta(minima)}.`;
            if (hasta > maxima) return "La fecha Hasta no puede ser posterior a ayer.";
        }
        return "";
    };

    const descargar = ({ hojas, nombreArchivo }) => {
        try {
            exportSheetsToXLSX(hojas, nombreArchivo);
        } catch (error) {
            avisarError("No se pudo generar el Excel.", error, { modulo: "Consulta de históricos: Excel", tipo: TIPOS_ERROR.CONSULTA });
        }
    };

    const buscar = async (event) => {
        event.preventDefault();
        if (consultando) return;
        const falta = validar();
        if (falta) {
            notificarError(falta);
            return;
        }

        const filtros = {
            idCartera: Number(cartera),
            ...Object.fromEntries(CONCEPTOS.map(([nombre, parametro]) => [parametro, conceptos.includes(nombre)])),
            usarPeriodo: periodo,
            fechaDesde: periodo ? desde : null,
            fechaHasta: periodo ? hasta : null,
        };
        setConsultando(true);
        setResultado(null);
        try {
            const respuesta = esIndividual
                ? await ConsultationService.consultarHistorico({ ...filtros, cuenta })
                : await ConsultationService.consultarHistoricoArchivo({ ...filtros, archivo });
            if (!montado.current) return;

            // Se enmascara aquí para que la vista y el Excel muestren lo mismo.
            const orden = ([nombre]) => CONCEPTOS.findIndex(([concepto]) => concepto === nombre);
            const hojas = Object.entries(respuesta ?? {})
                .filter(([, filas]) => Array.isArray(filas))
                .sort((a, b) => orden(a) - orden(b))
                .map(([name, filas]) => ({ name, rows: enmascararCuentas(sinNulos(filas), esIndividual ? [cuenta] : []) }));
            const nuevo = {
                hojas,
                total: hojas.reduce((suma, { rows }) => suma + rows.length, 0),
                titulo: esIndividual ? `Cuenta ${enmascararCuenta(cuenta)}` : archivo.name,
                nombreArchivo: esIndividual ? `historico_${enmascararCuenta(cuenta)}` : "HistoricoPorArchivo",
            };
            setResultado(nuevo);
            setPestana((hojas.find(({ rows }) => rows.length) ?? hojas[0])?.name ?? "");
            if (nuevo.total) descargar(nuevo);
            else toast.warning("No se encontró información para los conceptos seleccionados.");
        } catch (error) {
            if (montado.current) {
                notificarError("No fue posible consultar el histórico.", error, { modulo: "Consulta de históricos", tipo: TIPOS_ERROR.CONSULTA });
            }
        } finally {
            if (montado.current) setConsultando(false);
        }
    };

    const hojaActiva = resultado?.hojas.find(({ name }) => name === pestana);

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
            <form onSubmit={buscar} noValidate className="shrink-0 rounded-lg border border-border bg-surface-secondary p-3">
                <fieldset disabled={consultando} className="flex min-w-0 flex-col gap-3">
                    <legend className="sr-only">Filtros del histórico</legend>
                    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-12">
                        <CatalogSelect
                            id="historicos-cartera-select"
                            label="Cartera"
                            value={cartera}
                            onChange={(event) => { setCartera(event.target.value); setResultado(null); }}
                            disabled={consultando}
                            required
                            className="lg:col-span-3"
                        />

                        <div role="radiogroup" aria-label="Tipo de consulta" className="flex rounded-lg border border-border bg-surface p-1 lg:col-span-2">
                            {MODOS.map(([valor, texto]) => (
                                <label
                                    key={valor}
                                    className={`flex flex-1 cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-jerarquia2 ${modo === valor ? "bg-primary" : "hover:bg-surface-secondary"}`}
                                >
                                    <input type="radio" name="historicos-modo" value={valor} checked={modo === valor} onChange={() => cambiarModo(valor)} className="sr-only" />
                                    {/* El color va en el texto: los modales fijan el de las etiquetas. */}
                                    <span className={modo === valor ? "!text-primary-foreground" : "!text-foreground"}>{texto}</span>
                                </label>
                            ))}
                        </div>

                        {esIndividual ? (
                            <FloatingInput
                                id="historicos-cuenta"
                                label="Número de cuenta"
                                value={cuenta}
                                onChange={(event) => setCuenta(event.target.value.replace(/\D/g, "").slice(0, MAX_DIGITOS))}
                                inputMode="numeric"
                                autoComplete="off"
                                required
                                className="sm:col-span-2 lg:col-span-5"
                            />
                        ) : (
                            <SelectorArchivo id="historicos-archivo" archivo={archivo} onElegir={elegirArchivo} accept=".xlsx,.csv,.txt" etiqueta="Archivo de cuentas" formato="historico" columnas={COLUMNAS_ARCHIVO} className="sm:col-span-2 lg:col-span-5" />
                        )}

                        <button type="submit" disabled={consultando} className={`${modalButton.primary} min-h-10 sm:col-span-2`}>
                            {consultando && <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />}
                            {consultando ? "Buscando…" : "Buscar"}
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                        <div role="group" aria-label="Conceptos a consultar" className="flex flex-wrap gap-2">
                            {CONCEPTOS.map(([nombre]) => {
                                const activo = conceptos.includes(nombre);
                                return (
                                    <label
                                        key={nombre}
                                        className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm text-foreground transition-colors hover:border-jerarquia2 ${activo ? "border-jerarquia2 bg-surface font-medium" : "border-border"}`}
                                    >
                                        <input type="checkbox" checked={activo} onChange={() => alternarConcepto(nombre)} className="modal-checkbox" />
                                        {nombre}
                                    </label>
                                );
                            })}
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
                                <input type="checkbox" checked={periodo} onChange={(event) => setPeriodo(event.target.checked)} className="modal-checkbox" />
                                Período
                            </label>
                            <DatePicker id="historicos-desde" label="Desde" value={desde} min={minima} max={maxima} disabled={!periodo} onChange={setDesde} className="w-40" />
                            <DatePicker id="historicos-hasta" label="Hasta" value={hasta} min={minima} max={maxima} disabled={!periodo} onChange={setHasta} className="w-40" />
                        </div>
                    </div>
                    {/* La cuenta y el archivo nunca se guardan en el filtro. */}
                    <AtajosFiltros
                        pantalla="historicos"
                        periodo={{ desde, hasta, minima, maxima, elegir: elegirPeriodo }}
                        periodoDeshabilitado={!periodo}
                        valores={{ cartera: String(cartera), conceptos, periodo }}
                        onAplicar={aplicar}
                    />
                    <p className="text-xs text-muted-foreground">
                        {!esIndividual && "El archivo debe tener una sola columna con las cuentas. "}
                        El período no se aplica al concepto Cuenta. En los resultados y en el Excel solo se ven los primeros 4 dígitos de la cuenta.
                    </p>
                </fieldset>
            </form>

            {resultado?.total ? (
                <section aria-label="Resultados" className="flex min-h-0 flex-1 flex-col gap-2">
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                        <div role="group" aria-label="Concepto mostrado" className="flex flex-wrap gap-1">
                            {resultado.hojas.map(({ name, rows }) => (
                                <button
                                    key={name}
                                    type="button"
                                    aria-pressed={name === pestana}
                                    disabled={!rows.length}
                                    onClick={() => setPestana(name)}
                                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2 disabled:opacity-50 ${name === pestana ? "bg-primary text-primary-foreground" : "text-foreground enabled:hover:bg-surface-secondary"}`}
                                >
                                    {name}
                                    <span className="text-xs tabular-nums">{numero(rows.length)}</span>
                                </button>
                            ))}
                        </div>
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="truncate text-xs text-muted-foreground" title={resultado.titulo}>{resultado.titulo}</span>
                            <button type="button" onClick={() => descargar(resultado)} className={modalButton.secondary}>Descargar Excel</button>
                        </div>
                    </div>
                    {hojaActiva?.rows.length > 0 && <TablaResultados key={pestana} rows={hojaActiva.rows} hasTotals={false} />}
                </section>
            ) : (
                <div role="status" className="flex min-h-40 flex-1 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border p-6 text-center">
                    <p className="text-sm font-medium text-foreground">
                        {consultando ? "Consultando el histórico…" : resultado ? "Sin resultados" : "Consulta el histórico de tus cuentas"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {consultando
                            ? "Puede tardar unos segundos."
                            : resultado
                                ? "Prueba con otros conceptos o amplía el período."
                                : "Al terminar se descarga el Excel, con una hoja por concepto, y aquí puedes revisar los datos."}
                    </p>
                </div>
            )}
        </div>
    );
};

export default ModalConsultaHistoricosFiltros;
