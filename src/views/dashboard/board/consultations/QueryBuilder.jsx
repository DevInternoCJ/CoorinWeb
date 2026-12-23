import React, { useEffect, useMemo, useState } from "react";
import DatePicker from "../../../../components/Select/DatePicker";
import FloatingInput from "../../../../components/Select/FloatingInput";
import FloatingSelect from "../../../../components/Select/FloatingSelect";
import CatalogSelect from "../../../../components/Select/CatalogSelect";
import ConsultationService from "../../../../services/consultations/ConsultationService";
import ModalSeleccionCampania from "./ModalCamapañas/ModalSeleccionCampania";
import ConfirmModal from "../../../../components/Modal/ConfirmModal";
import ConsultaVistas from "./Counts/ConsultaVistas";
import ModalConsultaCuentasColumnas from "./Counts/ModalConsultaCuentasColumnas";
import ModalConsultaGeneralesFiltros from "./Generals/ModalConsultaGeneralesFiltros";
import ModalConsultaGeneralesFooter from "./Generals/ModalConsultaGeneralesFooter";
import { descargarExcelServidor, exportarExcel } from "../../../../utils/exportarExcel";
import { hoyLocalIso } from "../../../../utils/fechaLocal";
import { avisarError } from "../../../../utils/avisarError";
import { TIPOS_ERROR } from "../../../../services/logs/LogErrorService";
import { useConsultationStore } from "../../../../contextGlobal/consultationStore";
import { useUserStore } from "../../../../contextGlobal/userStore";
import { useCatalogStore } from "../../../../contextGlobal/catalogStore";
import { toast } from "sonner";
import { CONFIRMED_CATALOG_IDS, confirmedCatalogFilters, realizarBusquedaGeneralRequestSchema } from "../../../../schemas/formSchemas";
import { ACTIVE_SERVER } from "../../../../config/backend";
import { buildGeneralSearchCriteria, normalizeSavedQuery, toAgruparDto, toParametroDto } from "../../../../forms/queryAdapters";

const CONCEPT_FIELDS = {
  Teléfonos: ["Telefonía", "Clase", "Origen", "Confirmado", "EntidadFederativa", "HusoHorario", "Teléfono", "# SinContacto", "# Desconocidos", "# Conocidos", "# Titulares", "Municipio", "ÚltimaMarcación", "Calificacion", "EstatusNegociación"],
  Gestiones: ["Contacto", "Situación", "Sucursal", "Modo", "Acercamiento", "Parentesco", "CausaNoPago", "Fecha", "Hora", "Duración", "TiempoEnCuenta", "NombreContacto", "Usuario", "Teléfono", "Extensión", "Comentario"],
  Negociaciones: ["Estado", "Herramienta", "FechaCreación", "Hora", "Usuario", "Validador", "MontoNegociado", "Plazos", "Fecha_Plazo", "FechaAcordada", "FechaFinNegociación", "CartaConvenio", "Correo", "Pagos", "MontoPagado", "SaldoNegociación", "TipoNegociación", "Modo", "NúmeroTelefónico", "Folio"],
  Seguimientos: ["FechaCreación", "HoraCreación", "Usuario", "FechaSeguimiento", "HoraSeguimiento", "Teléfono", "Recordatorio", "Realizado"],
  Chats: ["Salida", "Contacto", "Etapa", "Situación", "Parentesco", "CausaNoPago", "Sucursal", "Fecha", "Hora", "Duración", "Usuario", "Teléfono", "Comentario"],
};

const catalogByField = {
  Clase: { id: 12 },
  Telefonía: { id: 23 },
  Origen: { id: 24 },
  Contacto: { id: 5, filter: confirmedCatalogFilters.contactoGenerales },
  Situación: { id: CONFIRMED_CATALOG_IDS.SITUACIONES },
  Sucursal: { id: CONFIRMED_CATALOG_IDS.SUCURSALES },
  Modo: { id: 21 },
  Acercamiento: { id: 8 },
  Parentesco: { id: 11 },
  CausaNoPago: { id: CONFIRMED_CATALOG_IDS.CAUSAS_NO_PAGO },
  Etapa: { id: 13, filter: confirmedCatalogFilters.etapaRedSocial },
  Estado: { id: 9 },
  TipoNegociación: { id: 8 },
};

const bitFields = new Set(["Confirmado", "CartaConvenio", "Recordatorio", "Realizado", "Salida"]);
const bitOptions = [{ value: "1", label: "Sí" }, { value: "0", label: "No" }];
const numberFields = new Set(["HusoHorario", "# SinContacto", "# Desconocidos", "# Conocidos", "# Titulares", "# Descolgaron_ViciDial", "# Intentos_ViciDial", "Ranking", "Calificacion", "EstatusNegociación", "MontoNegociado", "Plazos", "Pagos", "MontoPagado", "SaldoNegociación"]);
const dateFields = new Set(["ÚltimaMarcación", "Fecha", "FechaCreación", "Fecha_Plazo", "FechaAcordada", "FechaFinNegociación", "FechaSeguimiento"]);
const timeFields = new Set(["Hora", "HoraCreación", "Duración", "TiempoEnCuenta", "HoraSeguimiento"]);
const uppercaseFields = new Set(["EntidadFederativa", "Usuario", "Validador", "Correo"]);
const partialTextFields = new Set(["NombreContacto", "Comentario"]);
const phoneFields = new Set(["Teléfono", "NúmeroTelefónico"]);
const userFields = new Set(["Usuario", "Validador"]);
const signValue = (value) => ({ "≤": "<=", "≥": ">=", "≠": "<>" })[value] ?? value;
const fieldsForCartera = (concepto, idCartera, savedQueries = []) => {
  const savedFields = savedQueries.flatMap((query) => [
    ...(query.parametros ?? []),
    ...(query.agrupaciones ?? []),
  ].filter((item) => item.concepto === concepto).map((item) => item.campo));
  const fields = [...new Set([...(CONCEPT_FIELDS[concepto] ?? []), ...savedFields])];
  if (concepto !== "Teléfonos" && concepto !== "Negociaciones") return fields;
  const cartera = Number(idCartera);
  const phoneStatsCarteras = [5, 24, 17, 6, 21, 10, 28, 33, 38, 39, 31, 44, 43];
  if (concepto === "Teléfonos" && phoneStatsCarteras.includes(cartera)) return [...fields, "# Descolgaron_ViciDial", "# Intentos_ViciDial"];
  if (concepto === "Teléfonos" && cartera === 4) return [...fields, "Extensión", "Ranking"];
  return fields;
};

const operators = ["=", "≠", ">", "<", "≤", "≥"];
const operatorLabels = { "=": "= Igual", "≠": "≠ Diferente", ">": "> Mayor", "<": "< Menor", "≤": "≤ Menor o igual", "≥": "≥ Mayor o igual" };
const NO_SAVED_QUERIES = [];
const rowsFrom = (value) => Array.isArray(value) ? value : value?.datos ?? value?.Datos ?? value?.rows ?? value?.Rows ?? [];
const idValue = (row) => row?.idValor ?? row?.IdValor ?? row?.idHerramienta ?? row?.IdHerramienta ?? row?.id ?? row?.Id ?? row?.municipio ?? row?.Municipio ?? row;
const labelValue = (row) => row?.valor ?? row?.Valor ?? row?.herramienta ?? row?.Herramienta ?? row?.municipio ?? row?.Municipio ?? row?.nombre ?? row?.Nombre ?? row;
const splitExpressions = (expression) => String(expression ?? "").split(/,(?=(?:<=|>=|<>|=|<|>))/).map((item) => item.trim()).filter(Boolean);
const expressionSign = (expression) => String(expression).match(/^(<=|>=|<>|=|<|>)/)?.[0] ?? "=";
const isLowBound = (sign) => ["<", "<="].includes(signValue(sign));
const isHighBound = (sign) => [">", ">="].includes(signValue(sign));

export default function QueryBuilder({ idCartera, idProducto, tipoResultado }) {
  const user = useUserStore((state) => state.user);
  const valoresFor = useCatalogStore((state) => state.valoresFor);
  const ejecutivoId = user?.idEjecutivo ?? user?.IdEjecutivo;
  const consultasEjecutivoKey = String(Number(ejecutivoId ?? 0));
  // Zustand 5 exige un snapshot estable: un `[]` nuevo por render provoca un ciclo infinito.
  const consultasGuardadas = useConsultationStore((state) => state.consultasEjecutivo[consultasEjecutivoKey] ?? NO_SAVED_QUERIES);
  const consultasStatus = useConsultationStore((state) => state.consultasEjecutivoStatus[consultasEjecutivoKey] ?? "idle");
  const loadConsultasEjecutivo = useConsultationStore((state) => state.loadConsultasEjecutivo);
  const loadConsultaEjecutivo = useConsultationStore((state) => state.loadConsultaEjecutivo);
  const saveConsulta = useConsultationStore((state) => state.saveConsultaEjecutivo);
  const deleteConsulta = useConsultationStore((state) => state.deleteConsultaEjecutivo);
  const [concepto, setConcepto] = useState("Teléfonos");
  const [campo, setCampo] = useState(CONCEPT_FIELDS.Teléfonos[0]);
  const [signo, setSigno] = useState("=");
  const [valor, setValor] = useState("");
  const [parametros, setParametros] = useState([]);
  const [agrupaciones, setAgrupaciones] = useState([]);
  // El panel de columnas administra su lista; este valor solo la reemplaza (limpiar o cargar guardada).
  const [initialColumns, setInitialColumns] = useState([]);
  // Legacy (frmGenerales): dtpDesde = hoy y la consulta base 0 ("- Ejecutivos -"), que limita a los ejecutivos propios.
  const [desdeFecha, setDesdeFecha] = useState(() => hoyLocalIso());
  const [idConsulta, setIdConsulta] = useState("0");
  const [dynamicOptions, setDynamicOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [vistaElegida, setVistaElegida] = useState("filtros");
  const [exportando, setExportando] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [nombreConsulta, setNombreConsulta] = useState("");
  const [querySaving, setQuerySaving] = useState(false);

  // Legacy (CambiaCartera): consultas de la cartera o de cualquiera de sus productos.
  const productosCatalogo = useCatalogStore((state) => state.productos);
  const savedQueriesForCartera = useMemo(() => {
    const productosCartera = new Set(productosCatalogo
      .filter((item) => String(item.idCartera) === String(idCartera))
      .map((item) => String(item.idProducto)));
    return consultasGuardadas.filter((item) => Number(item.idConsulta) > 0 && (
      Number(item.idCartera) === Number(idCartera) || productosCartera.has(String(item.idProducto))
    ));
  }, [consultasGuardadas, idCartera, productosCatalogo]);
  // Solo los conceptos de Generales; los de Cuentas de una consulta guardada viajan como consulta base.
  const availableConceptOptions = useMemo(
    () => Object.keys(CONCEPT_FIELDS).map((value) => ({ value, label: value })),
    [],
  );
  const fieldOptions = useMemo(
    () => fieldsForCartera(concepto, idCartera, savedQueriesForCartera).map((item) => ({ value: item, label: item })),
    [concepto, idCartera, savedQueriesForCartera],
  );
  // Legacy (frmGenerales): Contacto de Chats usa el catálogo 5 completo; solo Gestiones filtra el nivel 1601.
  const catalogConfig =
    campo === "Contacto" && concepto === "Chats" ? { id: 5 } : catalogByField[campo];
  const isCatalog = Boolean(catalogConfig);
  // La tabla de filtros muestra la etiqueta del catálogo (p. ej. "Móvil"); el request sigue enviando el ID.
  const catalogLabel = (raw) => {
    if (!catalogConfig) return raw;
    const match = valoresFor(catalogConfig.id, catalogConfig.filter || {}).find((item) => String(item.idValor) === String(raw));
    return match?.valor ?? raw;
  };
  const isBit = bitFields.has(campo);
  const isDynamic = ["Herramienta", "Municipio"].includes(campo);
  const fieldType = dateFields.has(campo) ? "date" : timeFields.has(campo) ? "time" : numberFields.has(campo) ? "number" : phoneFields.has(campo) ? "tel" : "text";
  const restrictedNumericFields = new Set(["Calificacion"]);
  const allowedOperators = dateFields.has(campo) || timeFields.has(campo) || (numberFields.has(campo) && !restrictedNumericFields.has(campo))
    ? operators
    : campo === "Recordatorio" || campo === "Realizado"
      ? ["="]
      : ["=", "≠"];
  const currentConsultas = savedQueriesForCartera;
  const selectedFieldOption = useMemo(() => (campo ? [{ value: campo, label: campo, concepto }] : []), [campo, concepto]);
  const allFieldOptions = useMemo(() => fieldOptions.map((option) => ({ ...option, concepto })), [fieldOptions, concepto]);
  const replaceAgrupaciones = (rows) => {
    setAgrupaciones(rows);
    setInitialColumns(rows);
  };

  useEffect(() => {
    setParametros([]);
    setAgrupaciones([]);
    setInitialColumns([]);
    setIdConsulta("0");
    setNombreConsulta("");
    setDesdeFecha(hoyLocalIso());
    setResult(null);
    if (ejecutivoId) loadConsultasEjecutivo(ejecutivoId).catch((error) => {
      toast.error(error?.response?.data?.error ?? "No se pudieron cargar las consultas del ejecutivo");
    });
  }, [idCartera, ejecutivoId, loadConsultasEjecutivo]);

  useEffect(() => {
    if (!idCartera || !isDynamic) {
      setDynamicOptions([]);
      return;
    }
    let active = true;
    const loadOptions = campo === "Herramienta"
      ? ConsultationService.cargarHerramientas(idCartera)
      : ConsultationService.cargarMunicipios(idCartera);
    loadOptions.then((data) => {
      if (active) setDynamicOptions(rowsFrom(data).map((row) => ({ value: String(idValue(row)), label: String(labelValue(row)) })));
    }).catch((error) => {
      if (active) {
        setDynamicOptions([]);
        toast.error(error?.response?.data?.error ?? `No se pudieron cargar las opciones de ${campo.toLowerCase()}`);
      }
    });
    return () => { active = false; };
  }, [campo, idCartera, isDynamic]);

  useEffect(() => {
    setResult(null);
  }, [tipoResultado, idProducto]);

  const selectSavedQuery = async (event) => {
    const nextId = event.target.value;
    setIdConsulta(nextId || "-1");
    setResult(null);
    if (!nextId || Number(nextId) <= 0) {
      setParametros([]);
      replaceAgrupaciones([]);
      setNombreConsulta("");
      return;
    }
    try {
      const config = normalizeSavedQuery(loadConsultaEjecutivo(nextId, ejecutivoId));
      if (!config.idConsulta) throw new Error("La consulta seleccionada ya no está disponible para este ejecutivo.");
      setParametros(config.parametros);
      replaceAgrupaciones(config.agrupaciones);
      const firstCriterion = [...config.parametros, ...config.agrupaciones].find((item) => CONCEPT_FIELDS[item.concepto]);
      if (firstCriterion) {
        setConcepto(firstCriterion.concepto);
        setCampo(firstCriterion.campo);
      }
      setDesdeFecha(config.desde ? String(config.desde).slice(0, 10) : "");
      setNombreConsulta(config.nombreConsulta ?? "");
      if (config.idProducto) toast.info("Se cargó la configuración guardada para este producto");
    } catch (error) {
      setIdConsulta("0");
      toast.error(error?.response?.data?.error ?? "No se pudo cargar la consulta guardada");
    }
  };

  const guardarConsulta = async () => {
    if (!idCartera) return toast.warning("Selecciona una cartera");
    if (!nombreConsulta.trim()) return toast.warning("Escribe el nombre de la consulta");
    setQuerySaving(true);
    try {
      await saveConsulta({
        idConsulta: Number(idConsulta) > 0 ? Number(idConsulta) : 0,
        nombreConsulta: nombreConsulta.trim(),
        idProducto: Number(idProducto) || 0,
        idCartera: Number(idCartera),
        desde: desdeFecha ? new Date(`${desdeFecha}T00:00:00`).toISOString() : new Date().toISOString(),
        idEjecutivo: Number(user?.idEjecutivo ?? user?.IdEjecutivo ?? 0),
        parametros: parametros.map(toParametroDto),
        agrupar: agrupaciones.map(toAgruparDto),
      });
      const saved = useConsultationStore.getState().consultasEjecutivo[consultasEjecutivoKey]?.find((item) => item.nombreConsulta === nombreConsulta.trim());
      if (saved) setIdConsulta(String(saved.idConsulta));
      toast.success("Consulta guardada");
    } catch (error) {
      const message = error?.response?.data?.error ?? error?.message ?? "No se pudo guardar la consulta";
      if (error?.persisted) toast.warning(`La consulta se guardó, pero no se actualizó la lista. ${message}`);
      else avisarError(message, error, { modulo: "Consultas guardadas", tipo: TIPOS_ERROR.CONSULTA });
    } finally {
      setQuerySaving(false);
    }
  };

  const eliminarConsulta = async () => {
    if (Number(idConsulta) <= 0) return;
    setQuerySaving(true);
    try {
      await deleteConsulta({
        idConsulta: Number(idConsulta),
        idCartera: Number(idCartera),
        idProducto: Number(idProducto) || 0,
        idEjecutivo: Number(user?.idEjecutivo ?? user?.IdEjecutivo ?? 0),
        nombreConsulta: "",
        parametros: [],
        agrupar: [],
      });
      setIdConsulta("0");
      setNombreConsulta("");
      setParametros([]);
      replaceAgrupaciones([]);
      toast.success("Consulta eliminada");
    } catch (error) {
      const message = error?.response?.data?.error ?? error?.message ?? "No se pudo eliminar la consulta";
      if (error?.persisted) {
        setIdConsulta("0");
        setNombreConsulta("");
        setParametros([]);
        replaceAgrupaciones([]);
        toast.warning(`La consulta se eliminó, pero no se actualizó la lista. ${message}`);
      } else avisarError(message, error, { modulo: "Consultas guardadas", tipo: TIPOS_ERROR.CONSULTA });
    } finally {
      setQuerySaving(false);
    }
  };

  const addParameter = () => {
    if (!idCartera) return toast.warning("Selecciona una cartera");
    if (!campo || !String(valor).trim()) return toast.warning("Selecciona un campo y captura un valor");
    let raw = String(valor).trim();
    if (numberFields.has(campo) && !/^\d+$/.test(raw)) return toast.warning("Captura un número entero no negativo");
    if (dateFields.has(campo) && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return toast.warning("Selecciona una fecha válida");
    if (timeFields.has(campo) && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(raw)) return toast.warning("Captura una hora válida");
    if (timeFields.has(campo) && raw.length === 5) raw = `${raw}:00`;
    if (phoneFields.has(campo) && !/^\d{10}$/.test(raw)) return toast.warning("El teléfono debe tener 10 dígitos");
    if (campo === "Extensión" && !/^\d{3,5}$/.test(raw)) return toast.warning("La extensión debe tener entre 3 y 5 dígitos");
    if (userFields.has(campo) && !/^[a-zA-Z]{4,5}$/.test(raw)) return toast.warning("Captura entre 4 y 5 letras");
    if (uppercaseFields.has(campo)) raw = raw.toLocaleUpperCase("es-MX");
    if (partialTextFields.has(campo)) raw = `%${raw}%`;
    const tipoValor = isBit ? "bit" : isCatalog || (isDynamic && campo === "Herramienta") ? "catalogo" : numberFields.has(campo) ? "numero" : dateFields.has(campo) ? "fecha" : timeFields.has(campo) ? "tiempo" : "texto";
    const rawParameters = parametros.filter((item) => item.concepto === concepto && item.campo === campo);
    const expressions = rawParameters.flatMap((item) => splitExpressions(item.apiValores ?? `${normalizeSavedQuery({ parametros: [item] }).parametros[0]?.operador ?? item.signo ?? "="}${item.idValor ?? item.valorTexto ?? ""}`));
    const normalizedSign = signValue(signo);
    if (expressions.some((expression) => expression === `${normalizedSign}${raw}`)) return toast.warning("El filtro ya fue agregado");
    if (expressions.length) {
      const existingSigns = expressions.map(expressionSign);
      const comparisonSigns = [...existingSigns, normalizedSign];
      const equalitySigns = comparisonSigns.filter((item) => ["=", "<>"].includes(item));
      const boundSigns = comparisonSigns.filter((item) => !["=", "<>"].includes(item));
      if (equalitySigns.length && boundSigns.length) return toast.warning("No se pueden combinar igualdad y rangos para el mismo campo");
      if (equalitySigns.some((item) => item !== normalizedSign)) return toast.warning("Usa el mismo operador para alternativas del campo");
      if (boundSigns.length && (boundSigns.filter(isLowBound).length > 1 || boundSigns.filter(isHighBound).length > 1)) return toast.warning("Solo se permite un límite inferior y uno superior");
    }
    const storedValue = isBit ? raw : isCatalog || (isDynamic && campo === "Herramienta") ? raw : raw;
    const expression = `${normalizedSign}${storedValue}`;
    const mergedExpressions = [...expressions, expression];
    const row = {
      id: rawParameters[0]?.id ?? crypto.randomUUID(), concepto, campo, signo,
      tipoValor,
      ...(isBit || isCatalog || (isDynamic && campo === "Herramienta") ? { idValor: raw, valorTexto: isBit ? (raw === "1" ? "Sí" : "No") : isDynamic ? dynamicOptions.find((option) => option.value === raw)?.label ?? raw : catalogLabel(raw) } : { valorTexto: raw }),
      apiValores: mergedExpressions.join(","),
    };
    const previousValues = rawParameters.map((item) => item.valores).filter(Boolean);
    row.valores = [...previousValues, `${signo}${row.valorTexto}`].join(", ");
    setParametros((rows) => [...rows.filter((item) => !(item.concepto === concepto && item.campo === campo)), row]);
    setValor("");
    setResult(null);
  };

  const buildPayload = (resultType = tipoResultado) => buildGeneralSearchCriteria({
    servidor: ACTIVE_SERVER,
    idCartera,
    idProducto,
    idConsulta: Number(idConsulta),
    desdeFecha,
    tipoResultado: resultType,
    parametros,
    agrupar: agrupaciones,
    jerarquia: user?.Jerarquía ?? user?.jerarquia ?? 0,
  });

  // Detalle (2) no lleva fila de totales.
  const exportar = async (respuesta, conTotales) => {
    const archivo = { nombreArchivo: `consulta_generales_${hoyLocalIso()}.xlsx`, modulo: "Consulta de generales" };
    // Con demasiadas filas NORI genera el Excel por pestañas y la respuesta solo trae una parte.
    const ruta = respuesta.rutaDescargaExcel ?? respuesta.RutaDescargaExcel;
    setExportando(true);
    if (ruta) await descargarExcelServidor(() => ConsultationService.descargarExcelBusqueda(ruta), archivo);
    else {
      await exportarExcel(rowsFrom(respuesta.datos ?? respuesta.Datos), {
        ...archivo,
        sheetName: conTotales ? "Resultado" : "Detalle",
        hasTotals: conTotales,
      });
    }
    setExportando(false);
  };

  const consultar = async () => {
    if (!idCartera) return toast.warning("Selecciona una cartera");
    const validation = realizarBusquedaGeneralRequestSchema.safeParse(buildPayload());
    if (!validation.success) return toast.error(validation.error.issues[0]?.message ?? "La consulta no es válida");
    setLoading(true);
    try {
      const response = await ConsultationService.realizarBusquedaGeneral(validation.data);
      if (response?.esError ?? response?.EsError) throw new Error(response?.mensaje ?? response?.Mensaje ?? "No fue posible realizar la consulta", { cause: response });
      setResult({ ...response, conTotales: Number(tipoResultado) !== 2 });
      setVistaElegida("resultados");
      const rows = rowsFrom(response?.datos ?? response?.Datos);
      // Como frmGenerales: solo el Detalle se descarga solo; los conteos se revisan en pantalla y se exportan con "Exportar".
      // No se espera: el archivo se genera aparte y los resultados quedan disponibles de inmediato.
      if (rows.length && Number(tipoResultado) === 2) void exportar(response, false);
      toast.success(response?.mensaje ?? response?.Mensaje ?? "Consulta realizada");
    } catch (error) {
      // busqueda-general responde 400 con { mensaje, esError }, no con { error }.
      const apiError = error?.response?.data;
      avisarError(
        apiError?.error ?? apiError?.mensaje ?? apiError?.Mensaje ?? error?.message ?? "No fue posible realizar la consulta",
        error,
        { modulo: "Consulta de generales", tipo: TIPOS_ERROR.CONSULTA, query: validation.data },
      );
    } finally {
      setLoading(false);
    }
  };

  const groupResults = (response) => response?.agrupaciones ?? response?.Agrupaciones ?? response?.agrupar ?? response?.Agrupar ?? [];
  const queueCriteria = buildPayload(4);

  const resultRows = rowsFrom(result?.datos ?? result?.Datos);
  const totalRows = Number(result?.totalFilasEncontradas ?? result?.TotalFilasEncontradas ?? resultRows.length);
  const groupCount = groupResults(result).length;
  const resultSummary = result
    ? `${result.mensaje ?? result.Mensaje ?? "Consulta realizada"} · ${totalRows.toLocaleString()} registros${groupCount ? ` · ${groupCount} columnas o agrupaciones` : ""}`
    : "";

  const vista = result ? vistaElegida : "filtros";

  return (
    <>
      <ConsultaVistas
        idBase="generales"
        vista={vista}
        onVistaChange={setVistaElegida}
        hayResultado={Boolean(result)}
        totalResultados={totalRows}
        onConsultar={consultar}
        isLoading={loading}
        onExport={() => exportar(result, result.conTotales)}
        isExporting={exportando}
        canExport={resultRows.length > 0}
      />

      <div role="tabpanel" id="generales-panel-filtros" aria-labelledby="generales-tab-filtros" className={vista === "filtros" ? "flex min-h-0 flex-1 flex-col gap-3 lg:overflow-y-auto scrollbar-gray" : "hidden"}>
      <section className="grid shrink-0 grid-cols-1 gap-2 rounded-lg border border-border bg-surface p-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Consultas guardadas">
        <FloatingSelect id="qb-consulta-guardada" label="Consulta guardada" value={idConsulta} onChange={selectSavedQuery} disabled={!idCartera || querySaving || consultasStatus === "loading"} options={[
          // Igual que cmbConsultas + chkTodos: 0 limita a mis ejecutivos (Teléfonos y Correos no se limitan) y -1 no aplica consulta.
          { value: "0", label: consultasStatus === "loading" ? "Cargando consultas…" : ["Teléfonos", "Correos"].includes(concepto) ? "- Todas -" : "- Ejecutivos -" },
          { value: "-1", label: "Sin consulta base" },
          ...currentConsultas.map((item) => ({ value: String(item.idConsulta), label: item.nombreConsulta })),
        ]} />
        <FloatingInput id="qb-nombre-consulta" label="Nombre de consulta" value={nombreConsulta} onChange={(event) => setNombreConsulta(event.target.value)} disabled={!idCartera || querySaving} maxLength={100} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={guardarConsulta} disabled={!idCartera || querySaving} className="inline-flex items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50 border-transparent bg-primary text-primary-foreground">{querySaving ? "Guardando…" : Number(idConsulta) > 0 ? "Actualizar" : "Guardar"}</button>
          {Number(idConsulta) > 0 && <button type="button" onClick={() => setConfirmDelete(true)} disabled={querySaving} className="inline-flex items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50 border-border bg-surface text-destructive hover:bg-destructive/10">Eliminar</button>}
        </div>
        <p className="self-center text-xs text-muted-foreground">Guarda filtros, agrupaciones y fecha para reutilizar la consulta.</p>
      </section>

      <div className="flex min-w-0 flex-none flex-col lg:flex-1">
        <div className="grid w-full min-w-0 flex-none grid-cols-1 gap-3 sm:gap-4 lg:flex-1 lg:grid-cols-12 lg:grid-rows-[minmax(18rem,1fr)]">
          <div className="lg:col-span-8 w-full min-w-0 min-h-0 flex flex-col">
            <ModalConsultaGeneralesFiltros
              enabled={Boolean(idCartera)}
              filtros={parametros}
              onAgregar={addParameter}
              onEliminar={(id) => setParametros((items) => items.filter((item) => item.id !== id))}
              fechaDesde={desdeFecha}
              onFechaDesdeChange={setDesdeFecha}
              onOpenQueue={() => setQueueOpen(true)}
              canQueue={!loading && Boolean(idCartera)}
            >
              <FloatingSelect id="qb-concepto" label="Concepto" required value={concepto} onChange={(event) => {
                const next = event.target.value;
                setConcepto(next);
                setCampo(fieldsForCartera(next, idCartera, savedQueriesForCartera)[0] ?? "");
                setParametros([]);
                replaceAgrupaciones([]);
                setValor("");
              }} options={availableConceptOptions} />
              <FloatingSelect id="qb-campo" label="Campo" required value={campo} onChange={(event) => { setCampo(event.target.value); setValor(""); }} options={fieldOptions} />
              <FloatingSelect id="qb-signo" label="Operador" required value={signo} onChange={(event) => setSigno(event.target.value)} options={allowedOperators.map((value) => ({ value, label: operatorLabels[value] }))} />
              {isCatalog ? (
                <CatalogSelect id="qb-valor" label="Valor" required catalogId={catalogConfig.id} filter={catalogConfig.filter} value={valor} onChange={(event) => setValor(event.target.value)} />
              ) : isBit ? (
                <FloatingSelect id="qb-valor-bit" label="Valor" required value={valor} onChange={(event) => setValor(event.target.value)} options={bitOptions} />
              ) : isDynamic ? (
                <FloatingSelect id="qb-valor-dinamico" label={campo === "Municipio" ? "Municipio" : "Valor"} required value={valor} onChange={(event) => setValor(event.target.value)} options={dynamicOptions} />
              ) : fieldType === "date" ? (
                <DatePicker id="qb-valor" className="[&_input]:h-[2.9rem]" label="Valor" required value={valor} onChange={setValor} />
              ) : (
                <FloatingInput id="qb-valor" label="Valor" required type={fieldType} step={fieldType === "time" ? 1 : undefined} maxLength={phoneFields.has(campo) ? 10 : campo === "Extensión" ? 5 : undefined} value={valor} onChange={(event) => setValor(event.target.value)} />
              )}
            </ModalConsultaGeneralesFiltros>
          </div>
          <div className="lg:col-span-4 w-full min-w-0 min-h-0 flex flex-col">
            <ModalConsultaCuentasColumnas
              situacionOptions={selectedFieldOption}
              allAvailableOptions={allFieldOptions}
              onColumnasChange={setAgrupaciones}
              initialColumns={initialColumns}
              showConcept
              enabled={Boolean(idCartera)}
            />
          </div>
        </div>
      </div>

      </div>

      {vista === "resultados" && (
        <div role="tabpanel" id="generales-panel-resultados" aria-labelledby="generales-tab-resultados" className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ModalConsultaGeneralesFooter rows={resultRows} totalRows={totalRows} summary={resultSummary} hasTotals={result.conTotales} />
        </div>
      )}

      <ModalSeleccionCampania
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        criterios={queueCriteria}
        onCargar={() => setQueueOpen(false)}
      />
      <ConfirmModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          eliminarConsulta();
        }}
        title="Eliminar consulta guardada"
        confirmText="Eliminar"
        tone="danger"
      >
        <p>¿Eliminar la consulta <strong>{nombreConsulta || "seleccionada"}</strong>? Esta acción no se puede deshacer.</p>
      </ConfirmModal>
    </>
  );
}
