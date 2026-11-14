import React, { useEffect, useMemo, useState } from "react";
import FloatingInput from "../../../../components/Select/FloatingInput";
import FloatingSelect from "../../../../components/Select/FloatingSelect";
import CatalogSelect from "../../../../components/Select/CatalogSelect";
import ConsultationService from "../../../../services/consultations/ConsultationService";
import ModalSeleccionCampania from "./ModalCamapañas/ModalSeleccionCampania";
import ExcelDownloader from "./Historical/ExcelDownloader";
import * as XLSX from "xlsx";
import { useConsultationStore } from "../../../../contextGlobal/consultationStore";
import { useUserStore } from "../../../../contextGlobal/userStore";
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
const rowsFrom = (value) => Array.isArray(value) ? value : value?.datos ?? value?.Datos ?? value?.rows ?? value?.Rows ?? [];
const idValue = (row) => row?.idValor ?? row?.IdValor ?? row?.idHerramienta ?? row?.IdHerramienta ?? row?.id ?? row?.Id ?? row?.municipio ?? row?.Municipio ?? row;
const labelValue = (row) => row?.valor ?? row?.Valor ?? row?.herramienta ?? row?.Herramienta ?? row?.municipio ?? row?.Municipio ?? row?.nombre ?? row?.Nombre ?? row;
const splitExpressions = (expression) => String(expression ?? "").split(/,(?=(?:<=|>=|<>|=|<|>))/).map((item) => item.trim()).filter(Boolean);
const expressionSign = (expression) => String(expression).match(/^(<=|>=|<>|=|<|>)/)?.[0] ?? "=";
const isLowBound = (sign) => ["<", "<="].includes(signValue(sign));
const isHighBound = (sign) => [">", ">="].includes(signValue(sign));

export default function QueryBuilder({ idCartera, idProducto, onResult }) {
  const user = useUserStore((state) => state.user);
  const ejecutivoId = user?.idEjecutivo ?? user?.IdEjecutivo;
  const consultasEjecutivoKey = String(Number(ejecutivoId ?? 0));
  const consultasGuardadas = useConsultationStore((state) => state.consultasEjecutivo[consultasEjecutivoKey] ?? []);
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
  const [desdeFecha, setDesdeFecha] = useState("");
  const [tipoResultado, setTipoResultado] = useState("1");
  const [idConsulta, setIdConsulta] = useState("-1");
  const [dynamicOptions, setDynamicOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [excelBlob, setExcelBlob] = useState(null);
  const [nombreConsulta, setNombreConsulta] = useState("");
  const [querySaving, setQuerySaving] = useState(false);

  const savedQueriesForCartera = useMemo(() => consultasGuardadas.filter((item) => {
    if (Number(item.idCartera) !== Number(idCartera)) return false;
    return !idProducto || !Number(item.idProducto) || Number(item.idProducto) === Number(idProducto);
  }), [consultasGuardadas, idCartera, idProducto]);
  const availableConceptOptions = useMemo(() => {
    const concepts = new Set(Object.keys(CONCEPT_FIELDS));
    savedQueriesForCartera.forEach((query) => [...(query.parametros ?? []), ...(query.agrupaciones ?? [])].forEach((item) => {
      if (item.concepto) concepts.add(item.concepto);
    }));
    return [...concepts].map((value) => ({ value, label: value }));
  }, [savedQueriesForCartera]);
  const fieldOptions = useMemo(
    () => fieldsForCartera(concepto, idCartera, savedQueriesForCartera).map((item) => ({ value: item, label: item })),
    [concepto, idCartera, savedQueriesForCartera],
  );
  const catalogConfig = catalogByField[campo];
  const isCatalog = Boolean(catalogConfig);
  const isBit = bitFields.has(campo);
  const isDynamic = ["Herramienta", "Municipio"].includes(campo);
  const fieldType = dateFields.has(campo) ? "date" : timeFields.has(campo) ? "time" : numberFields.has(campo) ? "number" : phoneFields.has(campo) ? "tel" : "text";
  const restrictedNumericFields = new Set(["Calificacion"]);
  const allowedOperators = (dateFields.has(campo) && campo !== "ÚltimaMarcación") || timeFields.has(campo) || (numberFields.has(campo) && !restrictedNumericFields.has(campo))
    ? operators
    : campo === "Recordatorio" || campo === "Realizado"
      ? ["="]
      : ["=", "≠"];
  const currentConsultas = savedQueriesForCartera;

  useEffect(() => {
    setParametros([]);
    setAgrupaciones([]);
    setIdConsulta("-1");
    setDesdeFecha("");
    setResult(null);
    setExcelBlob(null);
    onResult?.(null);
    if (ejecutivoId) loadConsultasEjecutivo(ejecutivoId).catch((error) => {
      toast.error(error?.response?.data?.error ?? "No se pudieron cargar las consultas del ejecutivo");
    });
  }, [idCartera, ejecutivoId, loadConsultasEjecutivo, onResult]);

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

  const selectSavedQuery = async (event) => {
    const nextId = event.target.value;
    setIdConsulta(nextId || "-1");
    setResult(null);
    setExcelBlob(null);
    onResult?.(null);
    if (!nextId || nextId === "-1") {
      setParametros([]);
      setAgrupaciones([]);
      setDesdeFecha("");
      setNombreConsulta("");
      return;
    }
    try {
      const config = normalizeSavedQuery(loadConsultaEjecutivo(nextId, ejecutivoId));
      if (!config.idConsulta) throw new Error("La consulta seleccionada ya no está disponible para este ejecutivo.");
      setParametros(config.parametros);
      setAgrupaciones(config.agrupaciones);
      const firstCriterion = config.parametros[0] ?? config.agrupaciones[0];
      if (firstCriterion?.concepto) setConcepto(firstCriterion.concepto);
      if (firstCriterion?.campo) setCampo(firstCriterion.campo);
      setDesdeFecha(config.desde ? String(config.desde).slice(0, 10) : "");
      setNombreConsulta(config.nombreConsulta ?? "");
      if (config.idProducto) toast.info("Se cargó la configuración guardada para este producto");
    } catch (error) {
      setIdConsulta("-1");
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
      else toast.error(message);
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
      setIdConsulta("-1");
      setNombreConsulta("");
      setParametros([]);
      setAgrupaciones([]);
      toast.success("Consulta eliminada");
    } catch (error) {
      const message = error?.response?.data?.error ?? error?.message ?? "No se pudo eliminar la consulta";
      if (error?.persisted) {
        setIdConsulta("-1");
        setNombreConsulta("");
        setParametros([]);
        setAgrupaciones([]);
        toast.warning(`La consulta se eliminó, pero no se actualizó la lista. ${message}`);
      } else toast.error(message);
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
      ...(isBit || isCatalog || (isDynamic && campo === "Herramienta") ? { idValor: raw, valorTexto: isBit ? (raw === "1" ? "Sí" : "No") : isDynamic ? dynamicOptions.find((option) => option.value === raw)?.label ?? raw : raw } : { valorTexto: raw }),
      apiValores: mergedExpressions.join(","),
    };
    setParametros((rows) => [...rows.filter((item) => !(item.concepto === concepto && item.campo === campo)), row]);
    setValor("");
    setResult(null);
    onResult?.(null);
  };

  const addGrouping = () => {
    if (!campo) return toast.warning("Selecciona un campo para agrupar");
    if (agrupaciones.some((item) => item.concepto === concepto && item.campo === campo)) return toast.warning("El campo ya está agregado a Agrupar");
    setAgrupaciones((rows) => [...rows, { id: crypto.randomUUID(), concepto, campo, nombre: campo }]);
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

  const consultar = async () => {
    if (!idCartera) return toast.warning("Selecciona una cartera");
    if (!parametros.length && !agrupaciones.length && Number(idConsulta) <= 0) return toast.warning("Agrega filtros o selecciona una consulta guardada");
    const validation = realizarBusquedaGeneralRequestSchema.safeParse(buildPayload());
    if (!validation.success) return toast.error(validation.error.issues[0]?.message ?? "La consulta no es válida");
    setLoading(true);
    try {
      const response = await ConsultationService.realizarBusquedaGeneral(validation.data);
      if (response?.esError ?? response?.EsError) throw new Error(response?.mensaje ?? response?.Mensaje ?? "No fue posible realizar la consulta");
      setResult(response);
      onResult?.(response);
      const rows = rowsFrom(response?.datos ?? response?.Datos);
      if (rows.length) {
        const workbook = XLSX.utils.book_new();
        const sheet = XLSX.utils.json_to_sheet(rows);
        XLSX.utils.book_append_sheet(workbook, sheet, Number(tipoResultado) === 2 ? "Detalle" : "Resultado");
        const bytes = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
        setExcelBlob(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      } else {
        setExcelBlob(null);
      }
      toast.success(response?.mensaje ?? response?.Mensaje ?? "Consulta realizada");
    } catch (error) {
      toast.error(error?.response?.data?.error ?? error?.message ?? "No fue posible realizar la consulta");
    } finally {
      setLoading(false);
    }
  };

  const groupResults = (response) => response?.agrupaciones ?? response?.Agrupaciones ?? response?.agrupar ?? response?.Agrupar ?? [];
  const queueCriteria = buildPayload(4);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto rounded-xl border border-border bg-layer p-3">
      <div className="grid min-w-0 shrink-0 grid-cols-1 items-end gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <FloatingSelect id="qb-concepto" label="Concepto" value={concepto} onChange={(event) => {
          const next = event.target.value;
          setConcepto(next);
          setCampo(fieldsForCartera(next, idCartera, savedQueriesForCartera)[0] ?? "");
          setParametros([]);
          setAgrupaciones([]);
          setValor("");
        }} options={availableConceptOptions} />
        <FloatingSelect id="qb-campo" label="Campo" value={campo} onChange={(event) => { setCampo(event.target.value); setValor(""); }} options={fieldOptions} />
        <FloatingSelect id="qb-signo" label="Operador" value={signo} onChange={(event) => setSigno(event.target.value)} options={allowedOperators} />
        {isCatalog ? (
          <CatalogSelect id="qb-valor" label="Valor" catalogId={catalogConfig.id} filter={catalogConfig.filter} value={valor} onChange={(event) => setValor(event.target.value)} />
        ) : isBit ? (
          <FloatingSelect id="qb-valor-bit" label="Valor" value={valor} onChange={(event) => setValor(event.target.value)} options={bitOptions} />
        ) : isDynamic ? (
          <FloatingSelect id="qb-valor-dinamico" label={campo === "Municipio" ? "Municipio" : "Valor"} value={valor} onChange={(event) => setValor(event.target.value)} options={dynamicOptions} />
        ) : (
          <FloatingInput id="qb-valor" label="Valor" type={fieldType} step={fieldType === "time" ? 1 : undefined} maxLength={phoneFields.has(campo) ? 10 : campo === "Extensión" ? 5 : undefined} value={valor} onChange={(event) => setValor(event.target.value)} />
        )}
      </div>

      <div className="grid shrink-0 grid-cols-1 gap-2 rounded-lg border border-border bg-surface p-3 md:grid-cols-2 xl:grid-cols-4">
        <FloatingSelect id="qb-consulta-guardada" label="Consulta guardada" value={idConsulta} onChange={selectSavedQuery} disabled={!idCartera || consultasStatus === "loading"} options={[
          { value: "-1", label: "Todas las consultas" },
          ...currentConsultas.map((item) => ({ value: String(item.idConsulta), label: item.nombreConsulta })),
        ]} />
        <FloatingInput id="qb-desde" label="Desde" type="date" value={desdeFecha} onChange={(event) => setDesdeFecha(event.target.value)} />
        <FloatingInput id="qb-nombre-consulta" label="Nombre de consulta" value={nombreConsulta} onChange={(event) => setNombreConsulta(event.target.value)} disabled={!idCartera || querySaving} maxLength={100} />
        <FloatingSelect id="qb-tipo-resultado" label="Resultado" value={tipoResultado} onChange={(event) => setTipoResultado(event.target.value)} options={[
          { value: "1", label: "Contar registros" },
          { value: "3", label: "Contar cuentas distintas" },
          ...(Number(user?.Jerarquía ?? user?.jerarquia ?? 0) > 1 ? [{ value: "2", label: "Detalle" }] : []),
        ]} />
      </div>

      <div className="flex shrink-0 flex-wrap gap-2">
        <button type="button" onClick={addParameter} disabled={!idCartera} className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">Agregar filtro</button>
        <button type="button" onClick={addGrouping} disabled={!idCartera} className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">Agregar a Agrupar</button>
        <button type="button" onClick={guardarConsulta} disabled={!idCartera || querySaving} className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">{querySaving ? "Guardando…" : "Guardar consulta"}</button>
        {Number(idConsulta) > 0 && <button type="button" onClick={eliminarConsulta} disabled={querySaving} className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-destructive transition hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">Eliminar consulta</button>}
      </div>

      <section className="min-h-28 min-w-0 flex-1 overflow-auto rounded-lg border border-border bg-surface" aria-label="Filtros de la consulta">
        <table className="modal-table w-full text-sm">
          <thead className="sticky top-0"><tr><th>Concepto</th><th>Campo</th><th>Operador</th><th>Valor</th><th>Acción</th></tr></thead>
          <tbody>{parametros.length ? parametros.map((row) => <tr key={row.id}>
            <td>{row.concepto}</td><td>{row.campo}</td><td>{row.signo ?? row.operador ?? "="}</td><td>{row.valorTexto ?? row.idValor ?? row.apiValores ?? row.valores}</td>
            <td><button type="button" onClick={() => setParametros((items) => items.filter((item) => item.id !== row.id))} aria-label={`Eliminar filtro ${row.campo}`} className="text-sm text-destructive hover:underline">Eliminar</button></td>
          </tr>) : <tr><td colSpan="5" className="py-6 text-center text-xs italic text-muted-foreground">No hay filtros agregados</td></tr>}</tbody>
        </table>
      </section>

      <section className="max-h-32 shrink-0 overflow-auto rounded-lg border border-border bg-surface" aria-label="Campos agrupados">
        <table className="modal-table w-full text-sm"><thead className="sticky top-0"><tr><th>Concepto</th><th>Campo agrupado</th><th>Acción</th></tr></thead>
          <tbody>{agrupaciones.length ? agrupaciones.map((row) => <tr key={row.id}><td>{row.concepto}</td><td>{row.nombre ?? row.campo}</td><td><button type="button" onClick={() => setAgrupaciones((items) => items.filter((item) => item.id !== row.id))} aria-label={`Quitar agrupación ${row.campo}`} className="text-sm text-destructive hover:underline">Eliminar</button></td></tr>) : <tr><td colSpan="3" className="py-4 text-center text-xs italic text-muted-foreground">No hay campos agrupados</td></tr>}</tbody>
        </table>
      </section>

      <div className="flex shrink-0 flex-wrap justify-end gap-2">
        <button type="button" disabled={loading || !idCartera || (!parametros.length && Number(idConsulta) <= 0)} onClick={() => setQueueOpen(true)} className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">Agregar a fila de trabajo</button>
        <button type="button" disabled={loading || !idCartera} onClick={consultar} className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">{loading ? "Consultando…" : "Consultar"}</button>
      </div>

      {result && <div className="shrink-0 rounded-lg border border-border bg-surface-secondary p-3 text-sm text-foreground" role="status">
        <div>{result.mensaje ?? result.Mensaje ?? "Consulta realizada"} · {Number(result.totalFilasEncontradas ?? result.TotalFilasEncontradas ?? rowsFrom(result.datos ?? result.Datos).length).toLocaleString()} registros</div>
        {rowsFrom(result.datos ?? result.Datos).length > 0 && <div className="mt-2 max-h-48 overflow-auto"><table className="modal-table w-full text-xs"><thead><tr>{Object.keys(rowsFrom(result.datos ?? result.Datos)[0]).map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{rowsFrom(result.datos ?? result.Datos).map((row, index) => <tr key={index}>{Object.values(row).map((cell, cellIndex) => <td key={cellIndex}>{cell == null ? "" : String(cell)}</td>)}</tr>)}</tbody></table></div>}
        {groupResults(result).length > 0 && <p className="mt-2 text-xs text-muted-foreground">La respuesta incluye {groupResults(result).length} columnas o agrupaciones.</p>}
      </div>}

      <ModalSeleccionCampania
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        criterios={queueCriteria}
        onCargar={() => setQueueOpen(false)}
      />
      {excelBlob && <ExcelDownloader blob={excelBlob} fileName={`consulta_generales_${new Date().toISOString().slice(0, 10)}.xlsx`} onDownloadComplete={() => setExcelBlob(null)} />}
    </div>
  );
}
