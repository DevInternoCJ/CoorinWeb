import React, { useState, useCallback, useEffect, useRef } from "react";
import ModalConsultaCuentasHeader from "./ModalConsultaCuentasHeader";
import ModalConsultaCuentasFiltros from "./ModalConsultaCuentasFiltros";
import ModalConsultaCuentasColumnas from "./ModalConsultaCuentasColumnas";
import ModalConsultaCuentasFooter from "./ModalConsultaCuentasFooter";
import ExcelDownloader from "../Historical/ExcelDownloader";
import { toast } from "sonner";
import ConsultationService from "../../../../../services/consultations/ConsultationService";
import * as XLSX from "xlsx";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { ACTIVE_SERVER } from "../../../../../config/backend";
import { buildSearchCriteria } from "../../../../../forms/queryAdapters";
import { realizarBusquedaRequestSchema } from "../../../../../schemas/formSchemas";
import { useConsultationStore } from "../../../../../contextGlobal/consultationStore";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { normalizeSavedQuery, toAgruparDto, toParametroDto } from "../../../../../forms/queryAdapters";
const ModalConsultaCuentas = ({ onClose }) => {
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
  const [excelBlob, setExcelBlob] = useState(null);
  const [consultaSeleccionada, setConsultaSeleccionada] = useState("");
  const [nombreConsulta, setNombreConsulta] = useState("");
  const [initialFilters, setInitialFilters] = useState([]);
  const [initialColumns, setInitialColumns] = useState([]);
  const [initialTipoConsulta, setInitialTipoConsulta] = useState("contar");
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
      && (!headerData.idProducto || !queryProduct || queryProduct === Number(headerData.idProducto));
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
      setNombreConsulta(config.nombreConsulta);
      setInitialFilters(config.parametros);
      setInitialColumns(config.agrupaciones);
      setFiltros(config.parametros);
      setColumnas(config.agrupaciones);
      setFechaDesde(config.desde ? String(config.desde).slice(0, 10) : "");
      setTipoConsulta("contar");
      setInitialTipoConsulta("contar");
    } catch (error) {
      setConsultaSeleccionada("");
      toast.error(error?.response?.data?.error ?? "No se pudo cargar la consulta guardada");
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
      else toast.error(message);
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
      } else toast.error(message);
    } finally {
      setQuerySaving(false);
    }
  };

  const handleExportResults = useCallback(() => {
    if (!resultData.data?.length) {
      toast.warning("No hay resultados para exportar");
      return;
    }
    const blob = generateExcelFromData(resultData.data);
    if (blob) setExcelBlob(blob);
    else toast.error("No fue posible generar el archivo Excel");
  }, [resultData.data]);

  const generateExcelFromData = (data) => {
    try {
      // Crear un nuevo libro de trabajo
      const wb = XLSX.utils.book_new();

      // Convertir los datos a una hoja de trabajo
      const ws = XLSX.utils.json_to_sheet(data);

      // Agregar la hoja al libro
      XLSX.utils.book_append_sheet(wb, ws, "Reporte");

      // Generar el archivo Excel
      const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });

      // Convertir el buffer a Blob
      const blob = new Blob([excelBuffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      return blob;
    } catch (error) {
      console.error("Error al generar Excel:", error);
      return null;
    }
  };

  const handleConsultar = async () => {
    if (!headerData.idCartera) {
      toast.warning("Debe seleccionar una cartera");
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

    console.log("  JSON de consulta:", JSON.stringify(consultaJSON, null, 2));

    try {
      setIsLoading(true);
      toast.info("Realizando consulta...");

      const response = await ConsultationService.realizarBusqueda(validation.data);

      console.log("  Respuesta de la consulta:", response);

      if (response && !response.esError) {
        setResultData({
          data: response.datos || [],
          totalRows: response.totalFilasEncontradas || 0,
          excelUrl: response.rutaDescargaExcel || "",
        });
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
        throw new Error(response.mensaje || "Error al realizar la consulta");
      }
    } catch (resultError) {
      console.error("  Error al realizar la consulta:", resultError);
      toast.error("Error al realizar la consulta");
    } finally {
      setIsLoading(false);
    }
  };

  const filtersEnabled = Boolean(headerData.idCartera && headerData.tipoConsulta);
  const queueCriteria = buildRequest();

  return (
    <div className="modal-xl-container flex h-[min(80dvh,700px)] max-h-[calc(100dvh-1rem)] w-full flex-col gap-3 overflow-hidden p-3 sm:gap-4 sm:p-4 md:p-5 sm:max-w-[95vw] max-w-[90vw]">
      {/* Header fijo */}
      <div className="flex-shrink-0 px-2 sm:px-0">
          <ModalConsultaCuentasHeader
            onClose={onClose}
            onHeaderDataChange={handleHeaderDataChange}
            jerarquia={jerarquia}
        />
      </div>

      <section className="grid shrink-0 grid-cols-1 gap-2 rounded-lg border border-border bg-surface p-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Consultas guardadas">
        <FloatingSelect id="cuentas-consulta-guardada" label="Consulta guardada" value={consultaSeleccionada} onChange={handleSavedQueryChange} disabled={!headerData.idCartera || querySaving || consultasStatus === "loading"} options={[
          { value: "", label: consultasStatus === "loading" ? "Cargando consultas…" : "Nueva consulta" },
          ...savedQueries.map((query) => ({ value: String(query.idConsulta), label: query.nombreConsulta })),
        ]} />
        <FloatingInput id="cuentas-nombre-consulta" label="Nombre de consulta" value={nombreConsulta} onChange={(event) => setNombreConsulta(event.target.value)} disabled={!headerData.idCartera || querySaving} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleSaveQuery} disabled={querySaving || !headerData.idCartera} className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">{querySaving ? "Guardando…" : consultaSeleccionada ? "Actualizar" : "Guardar"}</button>
          {consultaSeleccionada && <button type="button" onClick={handleDeleteQuery} disabled={querySaving} className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">Eliminar</button>}
        </div>
        <p className="self-center text-xs text-muted-foreground">Guarda filtros, agrupaciones y fecha para reutilizar la consulta.</p>
      </section>

      {/* Contenido con scroll */}
      <div
        className="modal-scroll-body flex min-h-0 flex-1 flex-col scrollbar-gray py-1"
        style={{ minHeight: 0 }}
      >
        <div className="grid min-w-0 min-h-0 flex-none grid-cols-1 gap-3 sm:gap-4 w-full lg:flex-1 lg:grid-cols-12">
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
              onExport={handleExportResults}
              canExport={resultData.data.length > 0}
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
              initialTipoConsulta={initialTipoConsulta}
              onTipoChange={setTipoConsulta}
              enabled={filtersEnabled}
            />
          </div>
        </div>

      </div>

      {/* Footer fijo fuera del área desplazable */}
      <div className="w-full shrink-0 px-2 sm:px-0">
        <ModalConsultaCuentasFooter
          onConsultar={handleConsultar}
          isLoading={isLoading}
          resultData={resultData}
          isDetail={tipoConsulta === "detalle"}
        />
      </div>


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
