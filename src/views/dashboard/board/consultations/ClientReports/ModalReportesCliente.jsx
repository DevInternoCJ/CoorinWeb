import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useEffect, useMemo, useState } from "react";
import { DocumentChartBarIcon } from "@heroicons/react/24/outline";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import PeriodosRapidos from "../../../../../components/Filtros/PeriodosRapidos";
import DatePicker from "../../../../../components/Select/DatePicker";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { generateClientReport, getClientReportDefinitions } from "../../../../../services/mark/orochi/LokiServices";
import { exportSheetsToXLSX } from "../../../../../utils/ExcelExporter";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { minimumInformationDate } from "../../../../../utils/consultationInfo";
import { toast } from "sonner";

const isoLocal = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
// Legacy (frmReportesAlCliente): Desde = día 1 del mes, Hasta = ayer, máximo hoy.
const fechasIniciales = () => {
  const ayer = new Date();
  ayer.setDate(ayer.getDate() - 1);
  return { desde: isoLocal(new Date(ayer.getFullYear(), ayer.getMonth(), 1)), hasta: isoLocal(ayer) };
};

const definitionsFrom = (response) => Array.isArray(response) ? response : response?.data || response?.datos || [];
// NORI devuelve { nombreTabla: filas }; cada tabla es una hoja, como en el libro de Legacy.
const reportSheetsFrom = (response) => (Array.isArray(response) ? [["Datos", response]] : Object.entries(response || {}))
  .filter(([, rows]) => Array.isArray(rows) && rows.length)
  .map(([name, rows]) => ({ name, rows }));

// La definición de NORI no indica el segmento: Legacy lo pide solo en este reporte, en lugar del producto.
const SEGMENT_REPORT = { idCartera: 5, idReporte: 21 };
const SEGMENT_OPTIONS = ["Castigo", "Vencida"].map((value) => ({ value, label: value }));
const get = (item, ...keys) => keys.map((key) => item?.[key]).find((value) => value !== undefined && value !== null);
const asBool = (value) => value === true || value === 1 || String(value).toLowerCase() === "true";

export default function ModalReportesCliente({ isOpen, onClose, size = "xl" }) {
  const user = useUserStore((state) => state.user);
  // Legacy: la cartera y el producto del ejecutivo se fijan y se ocultan.
  const carteraFija = user?.idCartera ? String(user.idCartera) : "";
  const productoFijo = user?.idProducto ? String(user.idProducto) : "";
  const [definitions, setDefinitions] = useState([]);
  const [definitionId, setDefinitionId] = useState("");
  const [cartera, setCartera] = useState(carteraFija);
  const [producto, setProducto] = useState(productoFijo);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [segmento, setSegmento] = useState("");
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [, setError] = useErrorToast();

  useEffect(() => {
    if (!isOpen) return undefined;
    const controller = new AbortController();
    setLoading(true); setError(""); setDefinitionId("");
    getClientReportDefinitions({ signal: controller.signal })
      .then((response) => setDefinitions(definitionsFrom(response)))
      .catch((requestError) => {
        if (requestError?.name !== "CanceledError" && requestError?.name !== "AbortError") {
          setError("No fue posible cargar las definiciones de reportes para cliente.", requestError);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [isOpen, setError]);

  const selected = useMemo(() => definitions.find((item) => String(get(item, "id", "Id", "idReporte", "IdReporte")) === definitionId), [definitions, definitionId]);
  const usesSegment = Number(get(selected, "idCartera", "IdCartera")) === SEGMENT_REPORT.idCartera && Number(definitionId) === SEGMENT_REPORT.idReporte;
  const visible = {
    desde: asBool(get(selected, "requiereDesde", "RequiereDesde", "paramDesde", "ParamDesde")),
    hasta: asBool(get(selected, "requiereHasta", "RequiereHasta", "paramHasta", "ParamHasta")),
    producto: !usesSegment && asBool(get(selected, "requiereProducto", "RequiereProducto", "paramProducto", "ParamProducto")),
    segmento: usesSegment,
  };
  // Legacy: _Reportes.DefaultView.RowFilter = "idCartera = " + cartera.
  const reportOptions = definitions.filter((item) => String(get(item, "idCartera", "IdCartera")) === String(cartera)).map((item) => ({
    value: String(get(item, "id", "Id", "idReporte", "IdReporte") ?? ""),
    label: String(get(item, "reporte", "Reporte", "nombre", "Nombre") ?? "Reporte sin nombre"),
  })).filter((item) => item.value);
  const selectedDescription = String(get(selected, "descripcion", "Descripcion") ?? "").trim();

  const selectDefinition = (event) => {
    const nextId = event.target.value;
    setDefinitionId(nextId);
    const fechas = fechasIniciales();
    setProducto(productoFijo); setDesde(fechas.desde); setHasta(fechas.hasta); setSegmento("");
  };

  const downloadReport = async () => {
    if (!definitionId || !cartera || (visible.producto && !producto) || (visible.desde && !desde) || (visible.hasta && !hasta) || (visible.segmento && !segmento)) {
      setError("Completa los filtros requeridos para descargar el reporte.");
      return;
    }
    setGenerating(true); setError("");
    try {
      const response = await generateClientReport({
        idReporte: Number(definitionId),
        idProducto: producto ? Number(producto) : null,
        fechaDesde: visible.desde ? desde : null,
        fechaHasta: visible.hasta ? hasta : null,
        segmento: visible.segmento ? segmento || null : null,
      });
      const sheets = reportSheetsFrom(response);
      if (!sheets.length || !exportSheetsToXLSX(sheets, `reporte-cliente-${definitionId}`)) {
        setError("La consulta no devolvió registros para generar el Excel.");
      }
    } catch (requestError) {
      if (requestError?.response?.status === 404) {
        toast.info("Reporte sin registros.");
        return;
      }
      setError("No fue posible generar el archivo del reporte seleccionado.", requestError);
    } finally {
      setGenerating(false);
    }
  };

  return <ReusableModal isOpen={isOpen} onClose={onClose} size={size} title="Reportes al Cliente" icon={DocumentChartBarIcon} closeOnBackdropClick={false}>
    <div className="space-y-4">
      <section className="rounded-xl border border-border bg-surface p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Reportería externa</p>
        <h3 className="mt-1 text-lg font-semibold text-foreground">Generación de reportes al cliente</h3>
        <p className="mt-1 text-sm text-muted-foreground">Los filtros se adaptan a la definición del reporte seleccionada.</p>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <CatalogSelect id="reporte-cliente-cartera" label="Cartera" value={cartera} onChange={(event) => { setCartera(event.target.value); setDefinitionId(""); setProducto(""); }} disabled={Boolean(carteraFija)} required />
          <FloatingSelect id="reporte-cliente-definicion" label="Reporte" value={definitionId} onChange={selectDefinition} options={reportOptions} disabled={loading || !cartera} required placeholder={loading ? "Cargando reportes…" : cartera ? "Seleccionar…" : "Elige una cartera"} />
          {!usesSegment && <CatalogSelect id="reporte-cliente-producto" label={visible.producto ? "Producto" : "Producto (opcional)"} type="producto" idCartera={cartera} value={producto} onChange={(event) => setProducto(event.target.value)} disabled={!cartera || Boolean(productoFijo)} required={visible.producto} />}
          {visible.desde && <DatePicker id="reporte-cliente-desde" label="Fecha desde" value={desde} onChange={setDesde} min={minimumInformationDate(cartera)} max={isoLocal(new Date())} className="w-full" />}
          {visible.hasta && <DatePicker id="reporte-cliente-hasta" label={visible.desde ? "Fecha hasta" : "Fecha"} value={hasta} onChange={setHasta} min={desde || minimumInformationDate(cartera)} max={isoLocal(new Date())} className="w-full" />}
          {visible.segmento && <FloatingSelect id="reporte-cliente-segmento" label="Segmento" value={segmento} onChange={(event) => setSegmento(event.target.value)} options={SEGMENT_OPTIONS} required />}
        </div>
        {visible.desde && visible.hasta && <PeriodosRapidos className="mt-3" desde={desde} hasta={hasta} minima={minimumInformationDate(cartera)} maxima={isoLocal(new Date())} onElegir={(rango) => { setDesde(rango.desde); setHasta(rango.hasta); }} />}
        {selectedDescription && <div className="mt-3 rounded-lg border border-border bg-layer px-3 py-2.5 text-sm text-muted-foreground"><span className="font-semibold text-foreground">Descripción: </span>{selectedDescription}</div>}
        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">{!definitionId && !loading && <p role="status" className="text-xs font-medium text-foreground">{cartera ? "Elige un reporte para continuar." : "Selecciona una cartera para continuar."}</p>}<button type="button" onClick={downloadReport} disabled={loading || generating || !definitionId || !cartera} className="inline-flex items-center gap-x-2 rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-primary disabled:pointer-events-none disabled:opacity-50">{generating ? "Generando archivo…" : "Descargar Excel"}</button></div>
      </section>
    </div>
  </ReusableModal>;
}
