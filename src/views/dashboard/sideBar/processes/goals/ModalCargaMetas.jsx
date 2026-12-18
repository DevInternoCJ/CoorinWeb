import { notificarError } from "../../../../../utils/avisarError";
import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { ArrowUpTrayIcon } from "@heroicons/react/24/outline";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { useGoalsUploadStore } from "../../../../../contextGlobal/goalsUploadStore";

const requiredColumns = [
  "Tipo_Personal", "No_Empleado", "Login", "Status", "Nombre_Del_Personal",
  "Num_Telefonico_Celular", "Puesto", "Fecha_De_Ingreso_A_La_Cartera", "Cartera",
  "Segmento_Producto", "Promesas_por_dia", "Gestiones_por_dia", "Direccion",
  "SubDirector", "Gerente", "Coordinador", "Supervisor", "Turno", "Horario",
  "Sucursal", "Comentarios", "Sucursal_", "Calidad", "Promesas", "Cumplimiento",
  "Semana_1_del_1_al_7", "Semana_2_del_8_al_14", "Semana_3_del_15_al_21",
  "Semana_4_del_22_al_31", "Meta_Total",
];

const isoDate = (value) => value ? String(value).slice(0, 10) : "";
const toErrorRows = (result) => result?.Errores ?? result?.errores ?? [];

const avisarPeriodo = (cause) => notificarError("No se pudo consultar el periodo permitido.", cause);
const avisarSinUsuario = (policy) => {
  if (!policy) notificarError("No se encontró el usuario de la sesión.");
};

export default function ModalCargaMetas({ isOpen, onClose, size = "xl" }) {
  const user = useUserStore((state) => state.user);
  const policy = useGoalsUploadStore((state) => state.policy);
  const policyStatus = useGoalsUploadStore((state) => state.policyStatus);
  const uploadStatus = useGoalsUploadStore((state) => state.uploadStatus);
  const uploadResult = useGoalsUploadStore((state) => state.uploadResult);
  const loadPolicy = useGoalsUploadStore((state) => state.loadPolicy);
  const upload = useGoalsUploadStore((state) => state.upload);
  const clear = useGoalsUploadStore((state) => state.clear);
  const [file, setFile] = useState(null);
  const [fechaMeta, setFechaMeta] = useState("");
  const [preview, setPreview] = useState([]);
  const [rowCount, setRowCount] = useState(0);
  const [, setFileError] = useErrorToast();
  const [missingColumns, setMissingColumns] = useState([]);

  const minDate = isoDate(policy?.MinDate ?? policy?.minDate);
  const maxDate = isoDate(policy?.MaxDate ?? policy?.maxDate);
  const resultErrors = useMemo(() => toErrorRows(uploadResult), [uploadResult]);
  const errorColumns = useMemo(() => [...new Set(resultErrors.flatMap((row) => Object.keys(row || {})))], [resultErrors]);

  useEffect(() => {
    if (!isOpen) return;
    const usuario = user?.usuario ?? user?.Usuario ?? user?.username ?? "";
    loadPolicy(usuario, true).then(avisarSinUsuario).catch(avisarPeriodo);
  }, [isOpen, loadPolicy, user]);

  const handleFile = async (selectedFile) => {
    clear();
    setFileError("");
    setMissingColumns([]);
    setPreview([]);
    setRowCount(0);
    if (!selectedFile) {
      setFile(null);
      clear();
      return;
    }
    if (!/\.xlsx$/i.test(selectedFile.name)) {
      setFile(null);
      setFileError("Selecciona un archivo con formato .xlsx.");
      return;
    }
    if (selectedFile.size > 10 * 1024 * 1024) {
      setFile(null);
      setFileError("El archivo no puede superar 10 MB.");
      return;
    }
    try {
      const workbook = XLSX.read(await selectedFile.arrayBuffer(), { type: "array", cellDates: false });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const matrix = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "", blankrows: false });
      const headers = (matrix[0] ?? []).map((value) => String(value).trim());
      const missing = requiredColumns.filter((column) => !headers.includes(column));
      setFile(selectedFile);
      setMissingColumns(missing);
      const records = XLSX.utils.sheet_to_json(worksheet, { defval: "", raw: false, blankrows: false });
      setRowCount(records.length);
      setPreview(records.slice(0, 4));
      if (!records.length) setFileError("El archivo solo contiene encabezados y no tiene filas para cargar.");
    } catch {
      setFile(null);
      setFileError("No se pudo leer el Excel. Revisa que sea un archivo .xlsx válido.");
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!file) return setFileError("Selecciona un archivo .xlsx para cargar.");
    if (missingColumns.length) return setFileError("Completa los encabezados requeridos antes de enviar el archivo.");
    if (!fechaMeta || (minDate && fechaMeta < minDate) || (maxDate && fechaMeta > maxDate)) {
      return setFileError("Selecciona una fecha dentro del periodo permitido.");
    }
    setFileError("");
    try {
      await upload({ archivo: file, fechaMeta });
    } catch (cause) {
      setFileError("No se pudo cargar el archivo de metas.", cause);
    }
  };

  const close = () => {
    clear();
    setFile(null);
    setPreview([]);
    setRowCount(0);
    setMissingColumns([]);
    setFileError("");
    onClose?.();
  };

  return (
    <ReusableModal isOpen={isOpen} onClose={close} size={size} title="Carga de metas" icon={ArrowUpTrayIcon} bodyLayout="fill" closeOnBackdropClick={false}>
      <form onSubmit={submit} className="flex min-w-0 flex-col gap-4">
        <section className="shrink-0 rounded-xl border border-border bg-surface p-4">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Procesos · Metas</p><h3 className="mt-1 text-lg font-semibold text-foreground">Validar y cargar metas</h3><p className="mt-1 text-sm text-muted-foreground">El archivo se valida en el servidor antes de aplicarse.</p></div>
            <button type="button" onClick={() => loadPolicy(user?.usuario ?? user?.Usuario ?? "", true).then(avisarSinUsuario).catch(avisarPeriodo)} disabled={policyStatus === "loading"} className="inline-flex items-center rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">{policyStatus === "loading" ? "Actualizando…" : "Actualizar periodo"}</button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FloatingInput id="carga-metas-fecha" label="Fecha de metas" type="date" value={fechaMeta} min={minDate || undefined} max={maxDate || undefined} disabled={policyStatus !== "ready"} onChange={(event) => setFechaMeta(event.target.value)} />
            <label htmlFor="carga-metas-archivo" className="flex min-w-0 flex-col gap-1 text-sm text-muted-foreground">Archivo Excel (.xlsx)
              <input id="carga-metas-archivo" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => handleFile(event.target.files?.[0])} className="block w-full cursor-pointer rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground file:me-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-jerarquia2" />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {policyStatus === "loading" && <span>Consultando bloqueo y fechas…</span>}
            {policyStatus === "ready" && <span>Periodo permitido: {minDate} a {maxDate}. {policy?.Message ?? policy?.message}</span>}
            {policyStatus === "error" && <span>No se pudo consultar el periodo permitido. Presiona Actualizar periodo.</span>}
            {file && <span>{file.name} · {rowCount.toLocaleString()} filas</span>}
          </div>
          {missingColumns.length > 0 && <p className="mt-2 text-xs text-destructive">Faltan encabezados: {missingColumns.join(", ")}</p>}
          <div className="mt-4 flex justify-end"><button type="submit" disabled={uploadStatus === "loading" || policyStatus !== "ready" || !file || missingColumns.length > 0 || rowCount === 0} className="inline-flex items-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">{uploadStatus === "loading" ? "Validando y cargando…" : "Validar y cargar"}</button></div>
        </section>

        <section className="flex min-w-0 flex-1 flex-col overflow-hidden lg:min-h-0 rounded-xl border border-border bg-layer">
          <div className="shrink-0 border-b border-border px-4 py-3"><h4 className="text-sm font-semibold text-foreground">Vista previa</h4><p className="text-xs text-muted-foreground">Se muestran hasta 4 filas; el servidor procesa el archivo completo.</p></div>
          <div className="modal-fill-pane min-w-0 flex-1 overflow-auto">
            {preview.length > 0 ? <table className="min-w-full divide-y divide-border text-left text-xs"><thead className="sticky top-0 bg-surface text-muted-foreground"><tr>{Object.keys(preview[0]).map((column) => <th key={column} className="whitespace-nowrap px-3 py-2 font-semibold">{column.replaceAll("_", " ")}</th>)}</tr></thead><tbody className="divide-y divide-border">{preview.map((row, index) => <tr key={`${row.Login ?? row.login ?? "fila"}-${index}`} className="hover:bg-muted/40">{Object.keys(preview[0]).map((column) => <td key={column} className="max-w-64 whitespace-nowrap px-3 py-2 text-foreground">{String(row[column] ?? "—")}</td>)}</tr>)}</tbody></table> : <p className="p-6 text-center text-sm text-muted-foreground">Selecciona un Excel para revisar sus encabezados y contenido.</p>}
          </div>
          {uploadStatus === "success" && <div role="status" className="shrink-0 border-t border-border px-4 py-3 text-sm text-primary">{uploadResult?.Message ?? uploadResult?.message ?? "La carga de metas terminó correctamente."}</div>}
          {uploadStatus === "rejected" && <div role="alert" className="shrink-0 border-t border-border px-4 py-3 text-sm text-destructive">{uploadResult?.Message ?? uploadResult?.message ?? "El servidor encontró inconsistencias en el archivo."}</div>}
          {resultErrors.length > 0 && <div className="max-h-36 shrink-0 overflow-auto border-t border-border"><table className="min-w-full divide-y divide-border text-left text-xs"><thead className="sticky top-0 bg-surface"><tr>{errorColumns.map((column) => <th key={column} className="whitespace-nowrap px-3 py-2 font-semibold text-muted-foreground">{column}</th>)}</tr></thead><tbody className="divide-y divide-border">{resultErrors.map((row, index) => <tr key={index}>{errorColumns.map((column) => <td key={column} className="whitespace-nowrap px-3 py-2 text-foreground">{String(row[column] ?? "—")}</td>)}</tr>)}</tbody></table></div>}
        </section>
      </form>
    </ReusableModal>
  );
}
