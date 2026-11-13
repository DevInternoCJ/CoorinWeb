import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import { useQualityReportStore } from "../../../../../contextGlobal/qualityReportStore";
import { downloadQualityReport } from "../../../../../services/reports/qualityService";

const hiddenColumns = new Set([
  "idejecutivo_insert",
  "ejecutivo_retroalimentación",
  "usuario",
]);

const displayValue = (value) => {
  if (value == null || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const responseMessage = async (error) => {
  const body = error?.response?.data;
  if (body instanceof Blob) {
    try {
      const parsed = JSON.parse(await body.text());
      return parsed?.error ?? parsed?.message ?? parsed?.mensaje;
    } catch {
      return null;
    }
  }
  return body?.error ?? body?.message ?? body?.mensaje ?? error?.message;
};

export default function ModalReporteCalidad({ isOpen, onClose, size = "productivity" }) {
  const [downloading, setDownloading] = useState(false);
  const rows = useQualityReportStore((state) => state.rows);
  const status = useQualityReportStore((state) => state.status);
  const error = useQualityReportStore((state) => state.error);
  const loadReport = useQualityReportStore((state) => state.loadReport);

  useEffect(() => {
    if (isOpen && status === "idle") loadReport().catch(() => {});
  }, [isOpen, loadReport, status]);

  const columns = useMemo(() => [
    ...new Set(rows.flatMap((row) => Object.keys(row || {})))
  ].filter((column) => !hiddenColumns.has(column.toLocaleLowerCase())), [rows]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const { blob, fileName } = await downloadQualityReport();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      toast.success("Reporte de calidad descargado.");
    } catch (downloadError) {
      const message = await responseMessage(downloadError);
      if (downloadError?.response?.status === 404) {
        toast.warning(message ?? "No hay monitoreos de calidad para exportar.");
      } else {
        toast.error(message ?? "No se pudo descargar el reporte de calidad.");
      }
    } finally {
      setDownloading(false);
    }
  };

  const handleRefresh = () => loadReport(true).catch(() => {});

  return (
    <ReusableModal
      isOpen={isOpen}
      onClose={onClose}
      size={size}
      title="Calidad"
      contentClassName="quality-report-body p-0"
      modalClassName="modal-stable-size"
      closeOnBackdropClick={false}
    >
      <div className="flex h-full min-h-0 flex-col gap-3 p-3 sm:p-4">
        <section className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 sm:p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Monitoreos</p>
            <h2 className="mt-1 text-lg font-semibold text-foreground">Reporte de calidad</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Los datos se consultan según el usuario de tu sesión.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={!isOpen || status === "loading"}
              className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-primary disabled:pointer-events-none disabled:opacity-50"
            >
              {status === "loading" ? "Consultando…" : "Actualizar"}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!isOpen || downloading}
              className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-primary disabled:pointer-events-none disabled:opacity-50"
            >
              {downloading ? "Descargando…" : "Descargar Excel"}
            </button>
          </div>
        </section>

        {error && (
          <p className="shrink-0 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <section className="min-h-32 min-w-0 flex-1 overflow-auto rounded-xl border border-border bg-surface" aria-label="Monitoreos de calidad">
          <table className="modal-table w-full text-sm">
            <thead className="sticky top-0 z-10">
              <tr>{columns.length ? columns.map((column) => <th key={column}>{column}</th>) : <th>Monitoreos</th>}</tr>
            </thead>
            <tbody>
              {rows.length > 0 && columns.length > 0 ? rows.map((row, index) => (
                <tr key={row?.Id ?? row?.id ?? index}>
                  {columns.map((column) => <td key={column}>{displayValue(row?.[column])}</td>)}
                </tr>
              )) : (
                <tr>
                  <td colSpan={Math.max(columns.length, 1)} className="py-8 text-center text-xs italic text-muted-foreground">
                    {status === "loading" ? "Cargando monitoreos…" : status === "error" ? "No se pudieron cargar los monitoreos." : "No hay monitoreos para mostrar."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
        <p className="shrink-0 text-right text-xs text-muted-foreground" aria-live="polite">
          {rows.length} {rows.length === 1 ? "registro" : "registros"}
        </p>
      </div>
    </ReusableModal>
  );
}
