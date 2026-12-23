import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { DocumentMagnifyingGlassIcon } from "@heroicons/react/24/outline";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import PeriodosRapidos from "../../../../../components/Filtros/PeriodosRapidos";
import DatePicker from "../../../../../components/Select/DatePicker";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { useAuditReportStore } from "../../../../../contextGlobal/auditReportStore";
import { getAuditReport } from "../../../../../services/reports/auditService";
import { notificarError } from "../../../../../utils/avisarError";

// Legacy (frmAuditoría_Detalle): MinDate 2023-01-01 y Jerarquía 2 o más para consultar.
const FECHA_MINIMA = "2023-01-01";
const PAGINA_EXPORTACION = 1000;

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
};
const displayValue = (value) => {
  if (value == null || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};
const field = (row, key) => row?.[key] ?? row?.[key[0].toLowerCase() + key.slice(1)];

export default function ModalReporteAuditoria({ isOpen, onClose, size = "xl" }) {
  const user = useUserStore((state) => state.user);
  const rows = useAuditReportStore((state) => state.rows);
  const total = useAuditReportStore((state) => state.total);
  const status = useAuditReportStore((state) => state.status);
  const filters = useAuditReportStore((state) => state.filters);
  const loadPage = useAuditReportStore((state) => state.loadPage);
  const clearReport = useAuditReportStore((state) => state.clearReport);
  const [cartera, setCartera] = useState("");
  const [producto, setProducto] = useState("");
  const [desde, setDesde] = useState(today);
  const [hasta, setHasta] = useState(today);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [, setFormError] = useErrorToast();
  const [exportando, setExportando] = useState(false);
  const carteraFija = Boolean(user?.idCartera);
  const sinPermiso = Number(user?.Jerarquía ?? user?.jerarquia ?? 0) < 2;

  useEffect(() => {
    if (!isOpen) return;
    const wallet = user?.idCartera ?? user?.idcartera ?? user?.cartera ?? "";
    const product = user?.idProducto ?? user?.idproducto ?? user?.producto ?? "";
    setCartera(wallet ? String(wallet) : "");
    setProducto(product ? String(product) : "");
    setDesde(today());
    setHasta(today());
    setPageNumber(1);
    setFormError("");
  }, [isOpen, user, setFormError]);

  const columns = useMemo(() => {
    const all = [...new Set(rows.flatMap((row) => Object.keys(row || {})))];
    return all;
  }, [rows]);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const query = async (requestedPage = 1) => {
    if (sinPermiso) return setFormError("Carece de permisos para consultar el detalle de las cuentas.");
    if (!cartera || !producto || !desde || !hasta) return setFormError("Selecciona la cartera, el producto y el rango de fechas.");
    if (desde > hasta) return setFormError("La fecha inicial no puede ser posterior a la fecha final.");
    setFormError("");
    setPageNumber(requestedPage);
    try {
      // AuditoriaFilterDto se lee en camelCase exacto: con PascalCase NORI dejaba cartera 0 y fechas vacías.
      await loadPage({
        idCartera: Number(cartera),
        idProducto: Number(producto),
        desde: `${desde}T00:00:00`,
        hasta: `${hasta}T23:59:59`,
        pageNumber: requestedPage,
        pageSize: pageSize,
      });
    } catch (cause) {
      setFormError("No fue posible consultar la auditoría.", cause);
    }
  };

  // Legacy exporta el resultado completo, no solo la página visible.
  const exportAll = async () => {
    if (!rows.length || !filters) return;
    setExportando(true);
    try {
      const todas = [];
      for (let pagina = 1; ; pagina += 1) {
        const response = await getAuditReport({ ...filters, pageNumber: pagina, pageSize: PAGINA_EXPORTACION });
        const lote = response?.Registros ?? response?.registros ?? response?.Records ?? response?.records ?? [];
        todas.push(...lote);
        if (lote.length < PAGINA_EXPORTACION || todas.length >= total) break;
      }
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(todas), "Auditoría");
      XLSX.writeFile(workbook, `auditoria_${desde}_a_${hasta}.xlsx`);
    } catch (error) {
      notificarError("No se pudo exportar la auditoría.", error);
    } finally {
      setExportando(false);
    }
  };

  const handleClose = () => {
    clearReport();
    onClose?.();
  };

  return (
    <ReusableModal isOpen={isOpen} onClose={handleClose} size={size} title="Auditoría" icon={DocumentMagnifyingGlassIcon} bodyLayout="fill" closeOnBackdropClick={false}>
      <div className="flex min-w-0 flex-col gap-4">
        <section className="shrink-0 rounded-xl border border-border bg-surface p-4">
          <div className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Reporte operativo</p>
            <h3 className="mt-1 text-lg font-semibold text-foreground">Movimientos y gestiones de cuentas</h3>
            <p className="mt-1 text-sm text-muted-foreground">Consulta el historial por cartera, producto y periodo. Los resultados se cargan por páginas.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <CatalogSelect id="auditoria-cartera" label="Cartera" value={cartera} onChange={(event) => { setCartera(event.target.value); setProducto(""); }} required disabled={carteraFija} />
            <CatalogSelect id="auditoria-producto" label="Producto" type="producto" idCartera={cartera} value={producto} onChange={(event) => setProducto(event.target.value)} disabled={!cartera} required />
            <DatePicker id="auditoria-desde" label="Desde" value={desde} onChange={setDesde} min={FECHA_MINIMA} max={today()} className="w-full" />
            <DatePicker id="auditoria-hasta" label="Hasta" value={hasta} onChange={setHasta} min={desde || FECHA_MINIMA} max={today()} className="w-full" />
            <label className="flex flex-col gap-1 text-sm text-muted-foreground" htmlFor="auditoria-page-size">Registros por página
              <select id="auditoria-page-size" className="h-10 rounded-lg border border-border bg-background px-3 text-foreground" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPageNumber(1); }}>
                {[25, 50, 100].map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
          </div>
          <PeriodosRapidos className="mt-3" desde={desde} hasta={hasta} minima={FECHA_MINIMA} maxima={today()} onElegir={(rango) => { setDesde(rango.desde); setHasta(rango.hasta); }} />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={exportAll} disabled={!rows.length || exportando} className="inline-flex items-center rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-50">{exportando ? "Exportando…" : "Exportar"}</button>
            <button type="button" onClick={() => query(1)} disabled={status === "loading" || sinPermiso} className="inline-flex items-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-jerarquia3 disabled:pointer-events-none disabled:opacity-50">{status === "loading" ? "Consultando…" : "Consultar"}</button>
          </div>
        </section>

        <section className="flex min-w-0 flex-1 flex-col overflow-hidden lg:min-h-0 rounded-xl border border-border bg-layer">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <p className="text-sm text-muted-foreground">{status === "ready" || status === "empty" ? `${total.toLocaleString()} registros` : "Resultados de auditoría"}</p>
            {(status === "ready" || status === "empty") && <div className="flex items-center gap-2 text-sm"><button type="button" className="rounded-md border border-border px-2 py-1 disabled:opacity-40" onClick={() => query(pageNumber - 1)} disabled={pageNumber <= 1 || status === "loading"}>Anterior</button><span>Página {pageNumber} de {pageCount}</span><button type="button" className="rounded-md border border-border px-2 py-1 disabled:opacity-40" onClick={() => query(pageNumber + 1)} disabled={pageNumber >= pageCount || status === "loading"}>Siguiente</button></div>}
          </div>
          <div className="modal-fill-pane min-w-0 flex-1 overflow-auto">
            {status === "idle" && <p className="p-6 text-center text-sm text-muted-foreground">Selecciona los filtros y ejecuta la consulta.</p>}
            {status === "loading" && <p className="p-6 text-center text-sm text-muted-foreground">Cargando registros de auditoría…</p>}
            {status === "error" && <p className="p-6 text-center text-sm text-muted-foreground">No se pudo consultar la auditoría. Intenta de nuevo.</p>}
            {status === "empty" && <p className="p-6 text-center text-sm text-muted-foreground">No se encontraron registros para estos filtros.</p>}
            {status === "ready" && <table className="min-w-full divide-y divide-border text-left text-xs"><thead className="sticky top-0 bg-surface text-muted-foreground"><tr>{columns.map((column) => <th key={column} className="whitespace-nowrap px-3 py-2 font-semibold">{column.replaceAll("_", " ")}</th>)}</tr></thead><tbody className="divide-y divide-border">{rows.map((row, index) => <tr key={`${field(row, "Cuenta") ?? "registro"}-${index}`} className="hover:bg-muted/40">{columns.map((column) => <td key={column} className="max-w-72 whitespace-nowrap px-3 py-2 text-foreground">{displayValue(row[column])}</td>)}</tr>)}</tbody></table>}
          </div>
          {filters && <div className="shrink-0 border-t border-border px-4 py-2 text-xs text-muted-foreground">Cartera {filters.idCartera} · Producto {filters.idProducto} · {desde} a {hasta}</div>}
        </section>
      </div>
    </ReusableModal>
  );
}
