import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useState, useEffect, useCallback, useRef } from "react";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import ModalProductividadContent from "./ModalProductividadContent";
import { IconProductividad } from "../IconesConsultations";
import { getProductivity } from "../../../../../services/mark/orochi/LokiServices";
import { crearExcelConTabla } from "../../../../../utils/excelConTabla";
import { buildKeyLookup, exportLabel, exportValue, getProductivityColumns, ordenarPorHora, readColumn, summaryLabelOf } from "./productivityColumns";

// Como tmrConsulta del legacy: la productividad "en línea" se vuelve a pedir sola.
const REFRESH_MS = 60_000;
const INDICADOR_LABELS = {
  TiempoPromedio: "Tiempo promedio",
  SinContacto: "Sin contacto",
  MontoNegociaciones: "Monto negociaciones",
  SaldoSolucionado: "Saldo solucionado",
};
// Un nodo sin dependientes solo tiene estos indicadores en modo Día (contrato §14).
const INDICADORES_HOJA = ["Sesiones", "Contactos", "Negociaciones"];
const horaLocal = (date) => date.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
// Logo eliminado: controles movidos al contenido del modal

// Nota: el dropdown usará el estilo tipo 'peer' con label flotante (ver abajo)

const ProductivityModal = ({
  isOpen,
  onClose,
  // Props opcionales para personalizar
  size = "xl",
  enableBounce = false,
  enableShakeOnBackdropClick = true,
  enableBounceOnBackdropOrEscape = true,
  closeOnBackdropClick = false,
  ...props
}) => {
  // Estados para productividad
  const [timeFilter, setTimeFilter] = useState("Dia"); // 'Dia' o 'Hora'
  const [selectedIndicator, setSelectedIndicator] = useState("Sesiones"); // Seleccionar "Sesiones" por defecto
  const [allProductivityData, setAllProductivityData] = useState([]); // Todos los datos sin filtrar
  const [loadingProductivity, setLoadingProductivity] = useState(false);
  const [errorProductivity, setErrorProductivity] = useErrorToast();
  const [selectedExecutiveNode, setSelectedExecutiveNode] = useState(null);
  const [selectedExecutiveInfo, setSelectedExecutiveInfo] = useState(null);
  // Evita que una respuesta lenta de un indicador anterior pise la del indicador actual.
  const requestSeq = useRef(0);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  // TotalRegistros replica el contador de ejecutivos del legacy (hoja = 1), no el número de filas.
  const [totalRegistros, setTotalRegistros] = useState(null);
  const esHoja = Boolean(selectedExecutiveInfo?.esHoja);
  const selectedInfoRef = useRef(selectedExecutiveInfo);
  selectedInfoRef.current = selectedExecutiveInfo;

  // Obtener el idEjecutivo del usuario logueado al abrir el modal
 useEffect(() => {
    if (isOpen) {
      try {
        // ✅ Usar sessionStorage primero (consistente con otros componentes)
        const userData = JSON.parse(
          sessionStorage.getItem("userData") || 
          localStorage.getItem("userData") || 
          "{}"
        );

        let idEjecutivo =
          userData?.idEjecutivo ||
          userData?.idejecutivo ||
          userData?.id ||
          null;

        if (idEjecutivo && typeof idEjecutivo === "string") {
          idEjecutivo = parseInt(idEjecutivo, 10);
        }

        if (idEjecutivo && Number.isInteger(idEjecutivo) && idEjecutivo > 0) {
          setSelectedExecutiveNode(idEjecutivo);
          setSelectedExecutiveInfo({
            idEjecutivo: idEjecutivo,
            usuario: userData?.usuario || userData?.Usuario || "--",
            nombreEjecutivo: userData?.nombre || userData?.nombreEjecutivo || userData?.NombreEjecutivo || "--",
          });
        } else {
          console.warn("No se encontró idEjecutivo válido en userData. Valor:", idEjecutivo);
        }
      } catch (error) {
        console.error(" Error al obtener idEjecutivo:", error);
      }
    } else {
      // Limpiar estados cuando se cierra el modal
      setSelectedExecutiveNode(null);
      setSelectedExecutiveInfo(null);
      setAllProductivityData([]);
    }
  }, [isOpen]);

  // Definir indicadores según el filtro de tiempo
  const indicadoresDia = [
    "Sesiones",
    "Contactos",
    "Negociaciones",
    "Porcentajes",
    "Tiempos",
    "TiempoPromedio",
  ];

  const indicadoresHora = [
    "Cuentas",
    "Titulares",
    "Conocidos",
    "Desconocidos",
    "SinContacto",
    "Negociaciones",
    "MontoNegociaciones",
    "SaldoSolucionado",
  ];

  // El backend ya responde solo con el nodo elegido y sus dependientes (ver fetch): no se filtra aquí.
  // En indicadores jerárquicos agrega al final una fila "Total" que se muestra como resumen, no como ejecutivo.
  // Como FilaTotales del legacy: la última fila trae sumas ("Total") o promedios ("Promedio"); en los
  // resultados por hora de un ejecutivo individual se marca con Hora = 0. Siempre va al pie de la tabla.
  const { productivityData, summaryRow, summaryLabel } = React.useMemo(() => {
    const rows = allProductivityData ?? [];
    const label = summaryLabelOf(rows.at(-1));
    return label
      ? { productivityData: ordenarPorHora(rows.slice(0, -1)), summaryRow: rows.at(-1), summaryLabel: label }
      : { productivityData: ordenarPorHora(rows), summaryRow: null, summaryLabel: null };
  }, [allProductivityData]);


  // JSX para pasar como selector al header del modal (centrado junto al título)
  const indicadoresSelector = (
      <div className="flex w-full min-w-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-6 lg:justify-end">
      <div className="relative w-full min-w-0 sm:max-w-[260px]">
          <FloatingSelect
            id="indicador-select"
            label="Indicadores"
            value={selectedIndicator}
            onChange={(e) => setSelectedIndicator(e.target.value)}
            options={(timeFilter === "Dia" ? (esHoja ? INDICADORES_HOJA : indicadoresDia) : indicadoresHora)
              .map((value) => ({ value, label: INDICADOR_LABELS[value] ?? value }))}
          />
        </div>

        <div className="flex items-center justify-center gap-4">
          <label className="flex items-center gap-1 text-[var(--color-text-secondary)] text-sm font-medium">
            <input
              type="radio"
              name="timeFilter"
              value="Dia"
              checked={timeFilter === "Dia"}
              onChange={(e) => {
                setTimeFilter(e.target.value);
                setSelectedIndicator("Sesiones");
              }}
              className="modal-radio"
            />
            Día
          </label>
          <label className="flex items-center gap-1 text-[var(--color-text-secondary)] text-sm font-medium">
            <input
              type="radio"
              name="timeFilter"
              value="Hora"
              disabled={esHoja}
              title={esHoja ? "El modo Hora requiere un ejecutivo con dependientes" : undefined}
              checked={timeFilter === "Hora"}
              onChange={(e) => {
                setTimeFilter(e.target.value);
                setSelectedIndicator("Cuentas");
              }}
              className="modal-radio"
            />
            Hora
          </label>
        </div>
      </div>
  );


  // Normaliza el modo Hora (hora6…hora22 → "6"…"22") y rellena ejecutivo/encargado vacíos.
  // Las horas sin dato quedan vacías, como el pivot del legacy (no se convierten a 0).
  const normalizeRows = (rows, esModoHora) => rows.map((item) => {
    const normalizedItem = { ...item };
    if (item.encargado !== undefined && !item.idEncargado) normalizedItem.idEncargado = item.encargado;
    if (esModoHora && item.hora6 !== undefined) {
      for (let hora = 6; hora <= 22; hora++) normalizedItem[String(hora)] = item[`hora${hora}`] ?? null;
    }
    const info = selectedInfoRef.current;
    if (info && (normalizedItem.ejecutivo === null || normalizedItem.idEncargado === null)) {
      normalizedItem.ejecutivo = normalizedItem.ejecutivo || info.usuario || "--";
      normalizedItem.idEncargado = normalizedItem.idEncargado || info.idEjecutivo || "--";
    }
    return normalizedItem;
  });

  /**
   * Como SolicitaProductividad del legacy: consulta el nodo elegido del árbol.
   * Contrato §14: IdEjecutivoPrincipal = nodo; IdsEjecutivos [] = todos sus dependientes.
   * Si la API activa aún exige al menos un ID, se reintenta con los IDs del subárbol del nodo.
   */
  const fetchProductivityData = useCallback(async (indicador, nodeId, subtreeIds = []) => {
    const principal = Number(nodeId);
    if (!indicador || !Number.isInteger(principal) || principal <= 0) return;

    const requestId = ++requestSeq.current;
    setLoadingProductivity(true);
    setErrorProductivity(null);
    const esModoHora = timeFilter === "Hora";
    const request = (idsEjecutivos) => getProductivity({
      indicador,
      idsEjecutivos,
      idEjecutivoPrincipal: principal,
      esModoHora,
    });

    try {
      let data;
      try {
        data = await request([]);
      } catch (error) {
        const message = String(error?.response?.data?.error ?? error?.response?.data?.mensaje ?? "");
        if (error?.response?.status !== 400 || !/al menos un id/i.test(message)) throw error;
        const ids = [...new Set([principal, ...subtreeIds.map(Number)])].filter((id) => Number.isInteger(id) && id > 0);
        data = await request(ids);
      }
      if (requestId !== requestSeq.current) return;

      const rows = Array.isArray(data?.datos) ? data.datos
        : Array.isArray(data?.Datos) ? data.Datos
          : Array.isArray(data) ? data
            : [];
      setAllProductivityData(normalizeRows(rows, esModoHora));
      setTotalRegistros(data?.totalRegistros ?? data?.TotalRegistros ?? null);
      setLastUpdated(new Date());
    } catch (error) {
      if (requestId !== requestSeq.current) return;
      setAllProductivityData([]);
      setTotalRegistros(null);
      // Sin filas el backend responde 404: es un resultado vacío, no un error.
      if (error?.response?.status !== 404) {
        console.error("Error al obtener datos de productividad:", error?.message);
        setErrorProductivity("Error al obtener los datos de productividad", error);
      }
    } finally {
      if (requestId === requestSeq.current) setLoadingProductivity(false);
    }
    // normalizeRows lee el nodo por ref: no debe disparar consultas nuevas.
  }, [timeFilter, setErrorProductivity]);

  const subtreeIds = selectedExecutiveInfo?.subtreeIds;
  const refresh = useCallback(() => {
    fetchProductivityData(selectedIndicator, selectedExecutiveNode, subtreeIds ?? []);
  }, [fetchProductivityData, selectedIndicator, selectedExecutiveNode, subtreeIds]);

  // Igual que cmbOpción / rdoDía / tvDependientes del legacy: indicador, modo o nodo nuevos vuelven a consultar.
  useEffect(() => {
    if (isOpen && selectedIndicator && selectedExecutiveNode) refresh();
  }, [isOpen, selectedIndicator, selectedExecutiveNode, refresh]);

  // Al cerrar se descartan respuestas en vuelo (FormClosed del legacy).
  useEffect(() => {
    if (!isOpen) {
      requestSeq.current += 1;
      setLoadingProductivity(false);
      setTotalRegistros(null);
      setLastUpdated(null);
    }
  }, [isOpen]);

  // Hoja seleccionada: "Hora" no aplica y solo quedan Sesiones/Contactos/Negociaciones (como el legacy).
  useEffect(() => {
    if (!esHoja) return;
    if (timeFilter === "Hora") setTimeFilter("Dia");
    if (!INDICADORES_HOJA.includes(selectedIndicator)) setSelectedIndicator("Sesiones");
  }, [esHoja, timeFilter, selectedIndicator]);

  // tmrConsulta_Tick + frmProductividad_Activated: refresca cada minuto y al volver a la ventana.
  useEffect(() => {
    if (!isOpen || !autoRefresh || !selectedExecutiveNode || !selectedIndicator) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isOpen, autoRefresh, selectedExecutiveNode, selectedIndicator, refresh]);

  const handleExport = () => {
    const columns = getProductivityColumns(selectedIndicator, timeFilter, productivityData);
    const toRow = (item) => {
      const lookup = buildKeyLookup(item);
      return Object.fromEntries(columns.map((column) => [exportLabel(column), exportValue(column, readColumn(item, lookup, column))]));
    };
    if (!productivityData.length) return;
    // La fila de resumen del backend va al pie como fila de totales de la tabla de Excel:
    // SUBTOTAL suma o promedia (igual que FilaTotales) y se recalcula al filtrar.
    // En la fila final la primera columna lleva la etiqueta (Hora = 0 no debe sumarse como número).
    const summaryOut = summaryRow ? { ...toRow(summaryRow), [exportLabel(columns[0])]: summaryLabel } : null;
    const rows = [...productivityData.map(toRow), ...(summaryOut ? [summaryOut] : [])];
    const sheetName = (INDICADOR_LABELS[selectedIndicator] ?? selectedIndicator).slice(0, 31);
    const url = URL.createObjectURL(crearExcelConTabla(rows, {
      sheetName,
      hasTotals: Boolean(summaryRow),
      totalLabel: summaryLabel ?? "Total",
      totalFunction: summaryLabel === "Promedio" ? "average" : "sum",
    }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `productividad_${selectedIndicator}_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const toolbarButton = "rounded-lg border border-border bg-surface px-2 py-1 font-medium text-foreground hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50";
  const toolbar = (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span aria-live="polite">{lastUpdated ? `Actualizado ${horaLocal(lastUpdated)}` : ""}</span>
      <button type="button" onClick={() => setAutoRefresh((value) => !value)} aria-pressed={autoRefresh} className={toolbarButton}>
        {autoRefresh ? "Pausar actualización" : "Reanudar actualización"}
      </button>
      <button
        type="button"
        onClick={refresh}
        disabled={loadingProductivity || !selectedExecutiveNode}
        className={toolbarButton}
      >
        Actualizar ahora
      </button>
      <button type="button" onClick={handleExport} disabled={!productivityData.length} className="btn-info rounded-lg px-2 py-1 font-medium disabled:pointer-events-none disabled:opacity-50">
        Exportar Excel
      </button>
    </div>
  );


  return (
    <ReusableModal
      isOpen={isOpen}
      onClose={onClose}
      size={size}
      title="Productividad en Línea"
      icon={IconProductividad}
      headerControls={indicadoresSelector}
      bodyLayout="fill"
      enableBounce={enableBounce}
      enableShakeOnBackdropClick={enableShakeOnBackdropClick}
      enableBounceOnBackdropOrEscape={enableBounceOnBackdropOrEscape}
      closeOnBackdropClick={closeOnBackdropClick}
      {...props}
    >
      <div className="flex min-w-0 flex-col">
          <ModalProductividadContent
            timeFilter={timeFilter}
            selectedIndicator={selectedIndicator}
            selectedExecutiveNode={selectedExecutiveNode}
            setSelectedExecutiveNode={setSelectedExecutiveNode}
            selectedExecutiveInfo={selectedExecutiveInfo}
            setSelectedExecutiveInfo={setSelectedExecutiveInfo}
            productivityData={productivityData}
            summaryRow={summaryRow}
            summaryLabel={summaryLabel}
            totalRegistros={totalRegistros}
            loadingProductivity={loadingProductivity}
            errorProductivity={errorProductivity}
            setTimeFilter={setTimeFilter}
            setSelectedIndicator={setSelectedIndicator}
            indicadoresDia={indicadoresDia}
            indicadoresHora={indicadoresHora}
            toolbar={toolbar}
          />
      </div>
    </ReusableModal>
  );
};

export default ProductivityModal;
