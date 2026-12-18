import React, { useState, useCallback, useEffect, useRef } from "react";
import ModalConsultaCuentasHeader from "./ModalConsultaCuentasHeader";
import ModalConsultaCuentasFiltros from "./ModalConsultaCuentasFiltros";
import ModalConsultaCuentasColumnas from "./ModalConsultaCuentasColumnas";
import ModalConsultaCuentasFooter from "./ModalConsultaCuentasFooter";
import ConsultaVistas from "./ConsultaVistas";
import ExcelDownloader from "../Historical/ExcelDownloader";
import { toast } from "sonner";
import ConsultationService from "../../../../../services/consultations/ConsultationService";
import { crearExcelConTabla } from "../../../../../utils/excelConTabla";
import { avisarError } from "../../../../../utils/avisarError";
import { TIPOS_ERROR, registrarError } from "../../../../../services/logs/LogErrorService";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { ACTIVE_SERVER } from "../../../../../config/backend";
import { buildSearchCriteria } from "../../../../../forms/queryAdapters";
import { CONFIRMED_CATALOG_IDS, realizarBusquedaRequestSchema } from "../../../../../schemas/formSchemas";
import { useConsultationStore } from "../../../../../contextGlobal/consultationStore";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import { normalizeSavedQuery, resolveCatalogLabels, toAgruparDto, toParametroDto } from "../../../../../forms/queryAdapters";
import { useCatalogStore } from "../../../../../contextGlobal/catalogStore";

const CATALOG_BY_FIELD = {
  Situación: CONFIRMED_CATALOG_IDS.SITUACIONES,
  Nivel: CONFIRMED_CATALOG_IDS.NIVELES,
  Sucursal: CONFIRMED_CATALOG_IDS.SUCURSALES,
  CausaNoPago: CONFIRMED_CATALOG_IDS.CAUSAS_NO_PAGO,
};
const BIT_VALUES = [{ idValor: 1, valor: "Sí" }, { idValor: 0, valor: "No" }];
const catalogOptionsFor = (campo) => campo === "Bloqueo"
  ? BIT_VALUES
  : CATALOG_BY_FIELD[campo] ? useCatalogStore.getState().valoresFor(CATALOG_BY_FIELD[campo]) : null;

const ModalConsultaCuentas = () => {
  const user = useUserStore((state) => state.user);
  const consultasGuardadas = useConsultationStore((state) => state.consultasGuardadas);
  const consultasStatus = useConsultationStore((state) => state.consultasStatus);
  const loadConsultas = useConsultationStore((state) => state.loadConsultas);
  const loadConsulta = useConsultationStore((state) => state.loadConsulta);
  const saveConsulta = useConsultationStore((state) => state.saveConsulta);
  const deleteConsulta = useConsultationStore((state) => state.deleteConsulta);
  const jerarquia = user?.Jerarquía;
  const [situacionOptions, setSituacionOptions] = useState([]);
  const [allAvailableOptions, setAllAvailableOptions] = useState([]);
  const [filtros, setFiltros] = useState([]);
  const [columnas, setColumnas] = useState([]);
  const [headerData, setHeaderData] = useState({});
  const [fechaDesde, setFechaDesde] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [tipoConsulta, setTipoConsulta] = useState("contar");
  const [resultData, setResultData] = useState({
    data: [],
    totalRows: 0,
    excelUrl: "",
  });
  const [vistaElegida, setVistaElegida] = useState("filtros");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [excelBlob, setExcelBlob] = useState(null);
  const [consultaSeleccionada, setConsultaSeleccionada] = useState("");
  const [nombreConsulta, setNombreConsulta] = useState("");
  const [initialFilters, setInitialFilters] = useState([]);
  const [initialColumns, setInitialColumns] = useState([]);
  const [querySaving, setQuerySaving] = useState(false);
  const previousContext = useRef({ idCartera: null, idProducto: null });

  const handleGetSituacionOptions = useCallback((options) => {
    setSituacionOptions(options);
  }, []);

  const handleGetAllAvailableOptions = useCallback((options) => {
    setAllAvailableOptions(options);
  }, []);

  const handleFiltrosChange = useCallback((filtrosData) => {
    setFiltros(filtrosData);
  }, []);

  const handleColumnasChange = useCallback((columnasData) => {
    setColumnas(columnasData);
  }, []);

  const handleHeaderDataChange = useCallback((data) => {
    const contextChanged = previousContext.current.idCartera !== data.idCartera
      || previousContext.current.idProducto !== data.idProducto;
    previousContext.current = { idCartera: data.idCartera, idProducto: data.idProducto };
    if (contextChanged) {
      setConsultaSeleccionada("");
      setNombreConsulta("");
      setInitialFilters([]);
      setInitialColumns([]);
    }
    // El "Tipo de consulta" del encabezado decide Contar/Detalle (rdoContar/rdoDetalle del legacy).
    setTipoConsulta(data.esDetalleResultado ? "detalle" : "contar");
    setHeaderData(data);
    setResultData({ data: [], totalRows: 0, excelUrl: "" });
    setExcelBlob(null);
  }, []);

  useEffect(() => {
    if (!headerData.idCartera) return;
    loadConsultas(headerData.idCartera, true).catch((error) => {
      toast.error(error?.response?.data?.error ?? "No se pudieron cargar las consultas guardadas");
    });
  }, [headerData.idCartera, loadConsultas]);

  const savedQueries = consultasGuardadas.filter((query) => {
    const queryWallet = Number(query.idCartera ?? 0);
    const queryProduct = Number(query.idProducto ?? 0);
    return queryWallet === Number(headerData.idCartera)
      // Legacy: en modo general solo las consultas sin producto; con producto, las de ese producto.
      && (Number(headerData.idProducto) === 0 ? !queryProduct : queryProduct === Number(headerData.idProducto));
  });

  const handleSavedQueryChange = async (event) => {
    const idConsulta = event.target.value;
    setConsultaSeleccionada(idConsulta);
    setResultData({ data: [], totalRows: 0, excelUrl: "" });
    setExcelBlob(null);
    if (!idConsulta) {
      setNombreConsulta("");
      setInitialFilters([]);
      setInitialColumns([]);
      setFiltros([]);
      setColumnas([]);
      return;
    }
    try {
      const config = normalizeSavedQuery(await loadConsulta(idConsulta, headerData.idCartera));
      const { parametros, sinResolver } = resolveCatalogLabels(config.parametros, catalogOptionsFor);
      if (sinResolver.length) toast.warning(`Vuelve a elegir el valor de: ${sinResolver.join(", ")}. La consulta se guardó sin su ID de catálogo.`);
      setNombreConsulta(config.nombreConsulta);
      setInitialFilters(parametros);
      setInitialColumns(config.agrupaciones);
      setFiltros(parametros);
      setColumnas(config.agrupaciones);
      setFechaDesde(config.desde ? String(config.desde).slice(0, 10) : "");
    } catch (error) {
      setConsultaSeleccionada("");
      avisarError(error?.response?.data?.error ?? "No se pudo cargar la consulta guardada", error, { modulo: "Consultas guardadas", tipo: TIPOS_ERROR.CONSULTA });
    }
  };

  const buildRequest = () => buildSearchCriteria({
    servidor: ACTIVE_SERVER,
    idCartera: headerData.idCartera,
    idProducto: headerData.idProducto,
    idConsulta: consultaSeleccionada || null,
    desdeFecha: fechaDesde || undefined,
    esDetalleResultado: tipoConsulta === "detalle",
    parametros: filtros,
    agrupar: columnas,
    jerarquiaEjecutivo: jerarquia ?? 0,
  });

  const handleSaveQuery = async () => {
    if (!headerData.idCartera) return toast.warning("Selecciona una cartera");
    if (!nombreConsulta.trim()) return toast.warning("Escribe el nombre de la consulta");
    setQuerySaving(true);
    try {
      await saveConsulta({
        idConsulta: Number(consultaSeleccionada) || 0,
        nombreConsulta: nombreConsulta.trim(),
        idProducto: Number(headerData.idProducto) || 0,
        idCartera: Number(headerData.idCartera),
        desde: fechaDesde ? new Date(`${fechaDesde}T00:00:00`).toISOString() : new Date().toISOString(),
        idEjecutivo: Number(user?.idEjecutivo ?? user?.IdEjecutivo ?? 0),
        parametros: filtros.map(toParametroDto),
        agrupar: columnas.map(toAgruparDto),
      });
      const saved = useConsultationStore.getState().consultasGuardadas.find((item) => item.nombreConsulta === nombreConsulta.trim());
      if (saved) setConsultaSeleccionada(String(saved.idConsulta));
      toast.success("Consulta guardada");
    } catch (error) {
      const message = error?.response?.data?.error ?? error?.message ?? "No se pudo guardar la consulta";
      if (error?.persisted) toast.warning(`La consulta se guardó, pero no se actualizó la lista. ${message}`);
      else avisarError(message, error, { modulo: "Consultas guardadas", tipo: TIPOS_ERROR.CONSULTA });
    } finally {
      setQuerySaving(false);
    }
  };

  const handleDeleteQuery = async () => {
    if (!consultaSeleccionada) return;
    setQuerySaving(true);
    try {
      await deleteConsulta({
        idConsulta: Number(consultaSeleccionada),
        idCartera: Number(headerData.idCartera),
        nombreConsulta: "",
        idProducto: Number(headerData.idProducto) || 0,
        idEjecutivo: Number(user?.idEjecutivo ?? user?.IdEjecutivo ?? 0),
        parametros: [],
        agrupar: [],
        desde: fechaDesde ? new Date(`${fechaDesde}T00:00:00`).toISOString() : new Date().toISOString(),
      });
      setConsultaSeleccionada("");
      setNombreConsulta("");
      setInitialFilters([]);
      setInitialColumns([]);
      setFiltros([]);
      setColumnas([]);
      toast.success("Consulta eliminada");
    } catch (error) {
      const message = error?.response?.data?.error ?? error?.message ?? "No se pudo eliminar la consulta";
      if (error?.persisted) {
        setConsultaSeleccionada("");
        setNombreConsulta("");
        setInitialFilters([]);
        setInitialColumns([]);
        setFiltros([]);
        setColumnas([]);
        toast.warning(`La consulta se eliminó, pero no se actualizó la lista. ${message}`);
      } else avisarError(message, error, { modulo: "Consultas guardadas", tipo: TIPOS_ERROR.CONSULTA });
    } finally {
      setQuerySaving(false);
    }
  };

  const handleExportResults = () => {
    if (!resultData.data?.length) {
      toast.warning("No hay resultados para exportar");
      return;
    }
    const blob = generateExcelFromData(resultData.data);
    if (blob) setExcelBlob(blob);
    else toast.error("No fue posible generar el archivo Excel");
  };

  const generateExcelFromData = (data) => {
    try {
      return crearExcelConTabla(data, { sheetName: "Reporte", hasTotals: tipoConsulta !== "detalle" });
    } catch (error) {
      console.error("Error al generar Excel:", error);
      registrarError(error, { modulo: "Consulta de cuentas: Excel", tipo: TIPOS_ERROR.CONSULTA });
      return null;
    }
  };

  const handleConsultar = async () => {
    if (!headerData.idCartera) {
      toast.warning("Debe seleccionar una cartera");
      return;
    }

    if (headerData.idProducto == null) {
      toast.warning("La cartera seleccionada no tiene productos disponibles para consultar");
      return;
    }

    if (!headerData.tipoConsulta) {
      toast.warning("Debe seleccionar un tipo de consulta");
      return;
    }

    if (filtros.length === 0 && columnas.length === 0 && !consultaSeleccionada) {
      toast.warning("Agrega filtros, agrupaciones o selecciona una consulta guardada");
      return;
    }

    const consultaJSON = buildRequest();

    const validation = realizarBusquedaRequestSchema.safeParse(consultaJSON);
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message || "La consulta no es válida");
      return;
    }

    try {
      setIsLoading(true);
      toast.info("Realizando consulta...");

      const response = await ConsultationService.realizarBusqueda(validation.data);

      if (response && !response.esError) {
        setResultData({
          data: response.datos || [],
          totalRows: response.totalFilasEncontradas || 0,
          excelUrl: response.rutaDescargaExcel || "",
          consultado: true,
        });
        setVistaElegida("resultados");
        toast.success(response.mensaje || "Consulta realizada exitosamente");

        // Generamos el Excel solo si es tipo detalle y hay datos
        if (
          tipoConsulta === "detalle" &&
          response.datos &&
          response.datos.length > 0
        ) {
          let blob = null;
          if (response.rutaDescargaExcel) {
            try {
              blob = await ConsultationService.descargarExcelBusqueda(response.rutaDescargaExcel);
            } catch (downloadError) {
              console.error("No se pudo descargar el Excel seguro del servidor:", downloadError);
            }
          }
          blob ||= generateExcelFromData(response.datos);
          if (blob) {
            setExcelBlob(blob); // Esto activará la descarga una sola vez
          } else {
            toast.error("Error al generar el Excel");
          }
        } else {
          setExcelBlob(null); // Limpiar el blob si no es detalle
        }
      } else {
        throw new Error(response?.mensaje || "Error al realizar la consulta", { cause: response });
      }
    } catch (resultError) {
      console.error("Error al realizar la consulta:", resultError?.message);
      const apiError = resultError?.response?.data;
      avisarError(
        (typeof apiError === "string" ? apiError : apiError?.error ?? apiError?.mensaje ?? apiError?.title)
          || resultError?.message
          || "Error al realizar la consulta",
        resultError,
        { modulo: "Consulta de cuentas", tipo: TIPOS_ERROR.CONSULTA, query: validation.data },
      );
    } finally {
      setIsLoading(false);
    }
  };

  const filtersEnabled = Boolean(headerData.idCartera && headerData.tipoConsulta);
  const queueCriteria = buildRequest();
  const hayResultado = Boolean(resultData.consultado);
  const vista = hayResultado ? vistaElegida : "filtros";

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <div className="shrink-0">
          <ModalConsultaCuentasHeader
            onHeaderDataChange={handleHeaderDataChange}
            jerarquia={jerarquia}
        />
      </div>

      <ConsultaVistas
        idBase="cuentas"
        vista={vista}
        onVistaChange={setVistaElegida}
        hayResultado={hayResultado}
        totalResultados={resultData.totalRows}
        onConsultar={handleConsultar}
        isLoading={isLoading}
        onExport={handleExportResults}
        canExport={resultData.data.length > 0}
      />

      <div role="tabpanel" id="cuentas-panel-filtros" aria-labelledby="cuentas-tab-filtros" className={vista === "filtros" ? "flex min-h-0 flex-1 flex-col gap-3 lg:overflow-y-auto scrollbar-gray" : "hidden"}>
      <section className="grid shrink-0 grid-cols-1 gap-2 rounded-lg border border-border bg-surface p-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Consultas guardadas">
        <FloatingSelect id="cuentas-consulta-guardada" label="Consulta guardada" value={consultaSeleccionada} onChange={handleSavedQueryChange} disabled={!headerData.idCartera || querySaving || consultasStatus === "loading"} options={[
          { value: "", label: consultasStatus === "loading" ? "Cargando consultas…" : "Nueva consulta" },
          ...savedQueries.map((query) => ({ value: String(query.idConsulta), label: query.nombreConsulta })),
        ]} />
        <FloatingInput id="cuentas-nombre-consulta" label="Nombre de consulta" value={nombreConsulta} onChange={(event) => setNombreConsulta(event.target.value)} disabled={!headerData.idCartera || querySaving} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleSaveQuery} disabled={querySaving || !headerData.idCartera} className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">{querySaving ? "Guardando…" : consultaSeleccionada ? "Actualizar" : "Guardar"}</button>
          {consultaSeleccionada && <button type="button" onClick={() => setConfirmDelete(true)} disabled={querySaving} className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">Eliminar</button>}
        </div>
        <p className="self-center text-xs text-muted-foreground">Guarda filtros, agrupaciones y fecha para reutilizar la consulta.</p>
      </section>

      {/* Contenido con scroll */}
      <div className="flex min-w-0 flex-none flex-col lg:flex-1">
        <div className="grid w-full min-w-0 flex-none grid-cols-1 gap-3 sm:gap-4 lg:flex-1 lg:grid-cols-12 lg:grid-rows-[minmax(18rem,1fr)]">
          {/* Sección de Filtros - Toma todo el ancho en móvil, 8/12 columnas en desktop */}
          <div className="lg:col-span-8 w-full min-w-0 min-h-0 flex flex-col">
            <ModalConsultaCuentasFiltros
              onGetSituacionOptions={handleGetSituacionOptions}
              onGetAllAvailableOptions={handleGetAllAvailableOptions}
              idProducto={headerData.idProducto}
              idCartera={headerData.idCartera}
              onFiltrosChange={handleFiltrosChange}
              initialFilters={initialFilters}
              queueCriteria={queueCriteria}
              fechaDesde={fechaDesde}
              onFechaDesdeChange={setFechaDesde}
              enabled={filtersEnabled}
            />
          </div>

          {/* Sección de Columnas - Toma todo el ancho en móvil, 4/12 columnas en desktop */}
          <div className="lg:col-span-4 w-full min-w-0 min-h-0 flex flex-col">
            <ModalConsultaCuentasColumnas
              situacionOptions={situacionOptions}
              allAvailableOptions={allAvailableOptions}
              onColumnasChange={handleColumnasChange}
              initialColumns={initialColumns}
              enabled={filtersEnabled}
            />
          </div>
        </div>

      </div>

      </div>

      {vista === "resultados" && (
        <div role="tabpanel" id="cuentas-panel-resultados" aria-labelledby="cuentas-tab-resultados" className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ModalConsultaCuentasFooter resultData={resultData} isDetail={tipoConsulta === "detalle"} />
        </div>
      )}


      {/* El legacy borraba al instante; aquí se confirma porque la consulta no se puede recuperar. */}
      <ConfirmModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          handleDeleteQuery();
        }}
        title="Eliminar consulta guardada"
        confirmText="Eliminar"
        tone="danger"
      >
        <p>¿Eliminar la consulta <strong>{nombreConsulta || "seleccionada"}</strong>? Esta acción no se puede deshacer.</p>
      </ConfirmModal>

      {/* Componente para descargar Excel */}
      {excelBlob && (
        <ExcelDownloader
          blob={excelBlob}
          fileName={`reporte_consulta_${new Date()
            .toISOString()
            .slice(0, 10)}.xlsx`}
          onDownloadComplete={() => setExcelBlob(null)}
        />
      )}
    </div>
  );
};

export default ModalConsultaCuentas;
