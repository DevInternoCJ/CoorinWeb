import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { uploadVicidialAttempts } from "../../../../../services/processes/GestionesService";

const EXPECTED_COLUMNS = [
  "last_local_call_time",
  "last_local_call_time2",
  "phone_number",
  "status",
  "user",
  "vendor_lead_code",
];

const responseValue = (result, ...keys) =>
  keys.map((key) => result?.[key]).find((value) => value !== undefined && value !== null);

const TabVicidialLoad = () => {
  const user = useUserStore((state) => state.user);
  const executiveId = user?.idEjecutivo ?? user?.IdEjecutivo ?? user?.id;
  const [idCartera, setIdCartera] = useState(() => {
    const wallet = user?.idCartera ?? user?.IdCartera;
    return wallet == null ? "" : String(wallet);
  });
  const [file, setFile] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [preview, setPreview] = useState([]);
  const [recordCount, setRecordCount] = useState(0);
  const [validationError, setValidationError] = useState("");
  const [resultMessage, setResultMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const canSubmit = useMemo(
    () => Boolean(idCartera && executiveId && file && !validationError && recordCount && !isLoading),
    [idCartera, executiveId, file, validationError, recordCount, isLoading],
  );

  const handleFileChange = async (event) => {
    const selectedFile = event.target.files?.[0] ?? null;
    setFile(selectedFile);
    setHeaders([]);
    setPreview([]);
    setRecordCount(0);
    setValidationError("");
    setResultMessage("");
    if (!selectedFile) return;

    const extension = selectedFile.name.split(".").pop()?.toLowerCase();
    if (!["csv", "xlsx"].includes(extension)) {
      setValidationError("Selecciona un archivo CSV o Excel .xlsx.");
      return;
    }

    try {
      const buffer = await selectedFile.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array", raw: false });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", blankrows: false });
      if (rows.length < 2) {
        setValidationError("El archivo debe incluir encabezados y al menos un registro.");
        return;
      }

      const fileHeaders = rows[0].map((value) => String(value ?? "").trim());
      const dataRows = rows.slice(1).filter((row) => row.some((value) => String(value ?? "").trim() !== ""));
      const invalidRow = dataRows.findIndex((row) => row.length !== 5 && row.length !== 6);
      if (invalidRow >= 0) {
        setValidationError(`La fila ${invalidRow + 2} contiene ${dataRows[invalidRow].length} columnas; se esperan 5 o 6.`);
        return;
      }

      setHeaders(fileHeaders);
      setPreview(dataRows.slice(0, 8).map((row) => row.length === 5 ? [row[0], row[0], ...row.slice(1)] : row));
      setRecordCount(dataRows.length);
    } catch {
      setValidationError("No se pudo leer el archivo. Revisa que sea un CSV o Excel válido.");
    }
  };

  const handleUpload = async () => {
    if (!canSubmit) {
      toast.warning("Selecciona la cartera y un archivo válido antes de cargar.");
      return;
    }

    setIsLoading(true);
    setResultMessage("");
    try {
      const result = await uploadVicidialAttempts({
        idCartera: Number(idCartera),
        idEjecutivo: Number(executiveId),
        archivo: file,
      });
      const success = Boolean(responseValue(result, "success", "Success"));
      const message = responseValue(result, "message", "Message") || (success ? "La carga de intentos finalizó." : "El backend no confirmó la carga.");
      const inserted = responseValue(result, "insertadas", "Insertadas");
      setResultMessage(inserted == null ? message : `${message} (${inserted} registros).`);
      if (success) {
        toast.success(message);
      } else {
        toast.error(message);
      }
    } catch (error) {
      const message = error?.message || "No fue posible cargar los intentos de Vicidial.";
      setResultMessage(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-3 sm:p-5">
      <section className="rounded-xl border border-border bg-surface p-4 shadow-sm">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-primary">Carga de intentos Vicidial</h3>
          <p className="mt-1 text-sm text-secondary">Carga registros CSV o Excel para la cartera seleccionada.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <CatalogSelect
            id="vicidial-cartera"
            label="Cartera"
            value={idCartera}
            onChange={(event) => setIdCartera(event.target.value)}
            required
          />
          <label className="block min-w-0">
            <span className="mb-1.5 block text-sm font-medium text-primary">Archivo CSV o Excel</span>
            <input
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={handleFileChange}
              disabled={isLoading}
              className="block w-full cursor-pointer rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm text-primary file:me-3 file:rounded-md file:border-0 file:bg-surface file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary"
            />
          </label>
        </div>

        {file && <p className="mt-3 truncate text-xs text-secondary">{file.name} · {recordCount} registros</p>}
        <p className="mt-3 text-xs text-secondary">El archivo debe incluir una fila de encabezados y 5 o 6 columnas por registro. Para archivos con comas dentro de un campo, usa Excel .xlsx.</p>
        <p className="mt-1 break-words text-xs text-secondary">Columnas esperadas: {EXPECTED_COLUMNS.join(", " )}</p>
        {validationError && <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">{validationError}</p>}
        {resultMessage && <p className="mt-3 rounded-lg border border-border bg-layer px-3 py-2 text-sm text-primary" role="status">{resultMessage}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          {!executiveId && <span className="text-xs text-danger" role="alert">No se encontró el ejecutivo de la sesión.</span>}
          <button type="button" onClick={handleUpload} disabled={!canSubmit} className="inline-flex items-center justify-center gap-x-2 rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 disabled:pointer-events-none disabled:opacity-50">
            {isLoading ? "Cargando…" : "Cargar intentos"}
          </button>
        </div>
      </section>

      {preview.length > 0 && (
        <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-surface">
          <div className="border-b border-border px-4 py-3 text-sm font-medium text-primary">Vista previa · {Math.min(preview.length, 8)} de {recordCount}</div>
          <div className="max-h-72 overflow-auto">
            <table className="min-w-full text-left text-xs">
              <thead className="sticky top-0 bg-layer text-secondary"><tr>{EXPECTED_COLUMNS.map((column, index) => <th key={column} className="whitespace-nowrap px-3 py-2 font-semibold">{headers[index] || column}</th>)}</tr></thead>
              <tbody className="divide-y divide-border">{preview.map((row, rowIndex) => <tr key={rowIndex} className="text-primary">{EXPECTED_COLUMNS.map((column, index) => <td key={column} className="max-w-64 whitespace-nowrap px-3 py-2">{String(row[index] ?? "—")}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

export default TabVicidialLoad;
