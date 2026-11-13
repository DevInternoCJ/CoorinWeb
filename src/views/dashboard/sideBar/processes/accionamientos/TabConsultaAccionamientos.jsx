import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import DatePicker from "../../../../../components/Select/DatePicker";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { useConsultationStore } from "../../../../../contextGlobal/consultationStore";
import CarteoService from "../../../../../services/processes/CarteoService";

const rowsFrom = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.datos)) return response.datos;
  if (Array.isArray(response?.Datos)) return response.Datos;
  if (Array.isArray(response?.data)) return response.data;
  return Object.values(response || {}).find(Array.isArray) || [];
};
const todayIso = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};
const minimumDateForWallet = (walletId) => {
  if (Number(walletId) === 1) return "2016-01-01";
  const date = new Date();
  date.setFullYear(date.getFullYear() - 1);
  date.setDate(1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
};
const errorMessage = (error) => {
  const body = error?.response?.data;
  return typeof body === "string" ? body : body?.error ?? body?.message ?? body?.mensaje ?? error?.message;
};

export default function ConsultaContent() {
  const savedQueries = useConsultationStore((state) => state.consultasGuardadas);
  const queriesStatus = useConsultationStore((state) => state.consultasStatus);
  const loadConsultas = useConsultationStore((state) => state.loadConsultas);
  const [cartera, setCartera] = useState("");
  const [consulta, setConsulta] = useState("0");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState([]);

  useEffect(() => {
    setConsulta("0");
    setResults([]);
    setError("");
    if (!cartera) return;
    loadConsultas(cartera, true).catch((requestError) => {
      setError(requestError?.response?.data?.error ?? "No fue posible cargar las consultas guardadas.");
    });
  }, [cartera, loadConsultas]);

  const walletQueries = useMemo(() => savedQueries.filter((query) => Number(query.idCartera) === Number(cartera)), [savedQueries, cartera]);
  const queryOptions = useMemo(() => [
    { value: "0", label: "Todas las cuentas" },
    ...walletQueries.map((query) => ({ value: String(query.idConsulta), label: query.nombreConsulta })),
  ], [walletQueries]);
  const columns = useMemo(() => [...new Set(results.flatMap((row) => Object.keys(row || {})))], [results]);
  const minDate = minimumDateForWallet(cartera);
  const maxDate = todayIso();

  const handleConsult = async () => {
    if (!cartera || !fechaDesde || !fechaHasta) {
      setError("Selecciona una cartera y el rango de fechas.");
      return;
    }
    if (fechaDesde > fechaHasta) {
      setError("La fecha inicial no puede ser posterior a la fecha final.");
      return;
    }
    setLoading(true);
    setError("");
    setResults([]);
    try {
      const response = await CarteoService.consultar({
        idCartera: Number(cartera),
        idConsulta: Number(consulta) || 0,
        fechaDesde: `${fechaDesde}T00:00:00`,
        fechaHasta: `${fechaHasta}T00:00:00`,
      });
      setResults(rowsFrom(response));
    } catch (requestError) {
      setError(errorMessage(requestError) ?? "No fue posible consultar los carteos.");
    } finally {
      setLoading(false);
    }
  };

  const downloadExcel = () => {
    if (!results.length) return;
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(results), "Carteo devuelto");
    XLSX.writeFile(workbook, `carteo_devuelto_${fechaDesde}_${fechaHasta}.xlsx`);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-3 sm:p-5">
      <section className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-3 md:grid-cols-2 xl:grid-cols-4">
        <CatalogSelect id="consulta-carteo-cartera" label="Cartera" value={cartera} onChange={(event) => setCartera(event.target.value)} required />
        <FloatingSelect id="consulta-carteo-consulta" label="Consulta guardada" value={consulta} onChange={(event) => setConsulta(event.target.value)} options={queryOptions} disabled={!cartera || queriesStatus === "loading"} />
        <DatePicker id="consulta-carteo-desde" label="Fecha desde" value={fechaDesde} onChange={setFechaDesde} min={minDate} max={maxDate} />
        <DatePicker id="consulta-carteo-hasta" label="Fecha hasta" value={fechaHasta} onChange={setFechaHasta} min={fechaDesde || minDate} max={maxDate} />
        <p className="text-xs text-muted-foreground md:col-span-2 xl:col-span-3" aria-live="polite">{queriesStatus === "loading" ? "Cargando consultas guardadas…" : `${walletQueries.length} consultas disponibles para esta cartera.`}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={handleConsult} disabled={loading || !cartera} className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-primary disabled:pointer-events-none disabled:opacity-50">{loading ? "Consultando…" : "Consultar"}</button>
          <button type="button" onClick={downloadExcel} disabled={!results.length} className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-primary disabled:pointer-events-none disabled:opacity-50">Exportar</button>
        </div>
      </section>

      {error && <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
      <section className="min-h-28 min-w-0 flex-1 overflow-auto rounded-xl border border-border bg-surface" aria-label="Resultados de consulta de carteo">
        <table className="modal-table w-full text-sm">
          <thead className="sticky top-0"><tr>{columns.length ? columns.map((column) => <th key={column}>{column}</th>) : <th>Resultados de carteo</th>}</tr></thead>
          <tbody>{results.length ? results.map((row, index) => <tr key={index}>{columns.map((column) => <td key={column}>{row?.[column] == null ? "—" : String(row[column])}</td>)}</tr>) : <tr><td colSpan={Math.max(columns.length, 1)} className="py-8 text-center text-xs italic text-muted-foreground">{loading ? "Consultando carteos…" : "No hay resultados para mostrar"}</td></tr>}</tbody>
        </table>
      </section>
    </div>
  );
}
