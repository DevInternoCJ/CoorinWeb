import { useErrorToast } from "../../../../../../hooks/useErrorToast";
import React, { useMemo, useState } from "react";
import CatalogSelect from "../../../../../../components/Select/CatalogSelect";
import FloatingInput from "../../../../../../components/Select/FloatingInput";
import { useUserStore } from "../../../../../../contextGlobal/userStore";
import { ACTIVE_SERVER } from "../../../../../../config/backend";
import { searchCargoAutorizarGespa, executeCargoAutorizarGespa, searchCargoCorregirGespa, executeCargoCorregirGespa } from "../../../../../../services/mark/orochi/LokiServices";

const rowsOf = (response) => Array.isArray(response) ? response : Array.isArray(response?.data) ? response.data : Array.isArray(response?.datos) ? response.datos : Array.isArray(response?.Tabla1) ? response.Tabla1 : Object.values(response || {}).find(Array.isArray) || [];
const val = (row, keys) => keys.map((key) => row?.[key]).find((value) => value !== undefined && value !== null);
const keyOf = (row, index) => [val(row, ["idCuenta", "IdCuenta", "Cuenta", "cuenta"]), val(row, ["fechaInsert", "FechaInsert", "Fecha", "fecha"]), val(row, ["segundoInsert", "SegundoInsert", "Hora", "hora"]), index].join("|");

// Nombres de columna que devuelve [4.6.CargosEnLínea].
const AUTORIZACION = ["Autorización", "autorización", "autorizacion", "Autorizacion"];
const MONTO = ["MontoCargo", "montoCargo", "monto", "Monto"];
const CAMPOS_CORRECCION = {
  tarjeta: ["tarjeta", "Tarjeta"],
  vencimiento: ["vencimiento", "Vencimiento"],
  autorizacion: AUTORIZACION,
  monto: MONTO,
  recurrente: ["recurrente", "Recurrente"],
  fechaInsert: ["fechaInsert", "FechaInsert", "Fecha", "fecha"],
};
const esVerdadero = (value) => value === true || value === 1 || ["1", "true", "sí", "si"].includes(String(value).trim().toLowerCase());

export default function OnlineCharges() {
  const user = useUserStore((state) => state.user);
  const fixedCartera = val(user, ["idCartera", "IdCartera"]);
  const executiveId = val(user, ["idEjecutivo", "IdEjecutivo", "id"]);
  const [cartera, setCartera] = useState(fixedCartera ? String(fixedCartera) : "");
  const [action, setAction] = useState("autorizar");
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useErrorToast();
  const [correction, setCorrection] = useState({});

  const columns = useMemo(() => [...new Set(rows.flatMap((row) => Object.keys(row || {})))], [rows]);
  const reset = () => { setRows([]); setSelected(null); setMessage(""); setError(""); };
  const runSearch = async () => {
    if (!cartera) return setError("Selecciona una cartera.");
    setLoading(true); setError(""); setMessage(""); setSelected(null);
    try {
      // Legacy (frmAutorizacionCargos): "Consulta" para autorizar y "ConsultaCorregir" para corregir.
      const payload = { selector: action === "corregir" ? "ConsultaCorregir" : "Consulta", idCartera: Number(cartera), servidor: ACTIVE_SERVER };
      const response = action === "corregir" ? await searchCargoCorregirGespa(payload) : await searchCargoAutorizarGespa(payload);
      const result = rowsOf(response);
      setRows(result);
      setMessage(result.length ? result.length + " cargo(s) encontrado(s)." : "No se encontraron cargos.");
    } catch (requestError) {
      setError("No fue posible consultar los cargos.", requestError);
    } finally { setLoading(false); }
  };
  const updateCorrection = (field, value) => setCorrection((current) => ({ ...current, [field]: value }));
  const processSelected = async () => {
    if (!selected) return setError("Selecciona un cargo de la tabla.");
    const row = rows[selected.index];
    const autorizacion = String(correction.autorizacion ?? val(row, AUTORIZACION) ?? "").trim();
    if (action === "autorizar" && !/^[A-Za-z0-9]{3,9}$/.test(autorizacion)) {
      return setError("Capture el número de autorización (3 a 9 letras o dígitos).");
    }
    setProcessing(true); setError(""); setMessage("");
    try {
      if (action === "corregir") {
        await executeCargoCorregirGespa({
          idCartera: Number(cartera),
          idCuenta: val(row, ["idCuenta", "IdCuenta", "Cuenta", "cuenta"]),
          segundoInsert: val(row, ["segundoInsert", "SegundoInsert", "Hora", "hora"]),
          tarjeta: correction.tarjeta ?? val(row, ["tarjeta", "Tarjeta"]),
          vencimiento: correction.vencimiento ?? val(row, ["vencimiento", "Vencimiento"]),
          autorizacion,
          monto: Number(correction.monto ?? val(row, MONTO) ?? 0),
          recurrente: esVerdadero(correction.recurrente ?? val(row, ["recurrente", "Recurrente"])) ? "1" : "0",
          fechaInsert: correction.fechaInsert ?? val(row, ["fechaInsert", "FechaInsert", "Fecha", "fecha"]),
          servidor: ACTIVE_SERVER,
        });
      } else {
        await executeCargoAutorizarGespa({
          // Legacy: siempre "Autorizar"; "No autorizar" manda autorización 0 y las fechas van nulas.
          selector: "Autorizar",
          idCartera: String(cartera),
          fechaInicial: null,
          fechaFinal: null,
          autorizacion: action === "autorizar" ? autorizacion : "0",
          idEjecutivo: String(executiveId ?? ""),
          idCuenta: val(row, ["idCuenta", "IdCuenta", "Cuenta", "cuenta"]),
          fechaInsert: val(row, ["fechaInsert", "FechaInsert", "Fecha", "fecha"]),
          segundoInsert: val(row, ["segundoInsert", "SegundoInsert", "Hora", "hora"]),
          motivo: correction.motivo || "",
          servidor: ACTIVE_SERVER,
        });
      }
      setRows((current) => current.filter((_, index) => index !== selected.index));
      setSelected(null); setCorrection({}); setMessage("Cargo procesado correctamente.");
    } catch (requestError) {
      setError("No fue posible procesar el cargo.", requestError);
    } finally { setProcessing(false); }
  };

  return (
    <div className="w-full max-w-none space-y-4 pb-5">
      <section className="rounded-xl border border-border bg-surface p-4 shadow-sm">
        <div className="mb-4"><h3 className="text-base font-semibold text-foreground">Cargos en línea</h3><p className="mt-1 text-sm text-muted-foreground">Consulta cargos pendientes para autorizar o corregir la información.</p></div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <CatalogSelect id="cargos-cartera" label="Cartera" value={cartera} onChange={(event) => { setCartera(event.target.value); reset(); }} required disabled={Boolean(fixedCartera)} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-5 rounded-lg border border-border bg-layer px-4 py-3">
          {[
            ["autorizar", "Autorizar"],
            ["noAutorizar", "No autorizar"],
            ["corregir", "Corregir"],
          ].map(([value, label]) => <label key={value} className="flex cursor-pointer items-center gap-2 text-sm text-foreground"><input type="radio" name="cargo-action" checked={action === value} onChange={() => { setAction(value); reset(); }} className="size-4 border-border text-primary focus:ring-jerarquia2" />{label}</label>)}
        </div>
        {message && !error && <p className="mt-3 text-sm text-muted-foreground">{message}</p>}
        <div className="mt-5 flex justify-end"><button type="button" onClick={runSearch} disabled={loading || processing} className="inline-flex items-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-semibold text-white transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">{loading ? "Consultando…" : "Consultar cargos"}</button></div>
      </section>

      {selected && action !== "corregir" && <section className="rounded-xl border border-border bg-surface p-4">{action === "autorizar" && <div className="mb-3"><FloatingInput id="cargo-autorizacion" label="Número de autorización" value={correction.autorizacion ?? val(rows[selected.index], AUTORIZACION) ?? ""} onChange={(event) => updateCorrection("autorizacion", event.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 9))} required /></div>}<FloatingInput id="cargo-motivo" label="Motivo (opcional)" value={correction.motivo || ""} onChange={(event) => updateCorrection("motivo", event.target.value)} /><div className="mt-3 flex justify-end"><button type="button" onClick={processSelected} disabled={processing} className="btn-success disabled:opacity-50">{processing ? "Procesando…" : action === "autorizar" ? "Autorizar cargo" : "No autorizar cargo"}</button></div></section>}
      {selected && action === "corregir" && <section className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4">
        {["tarjeta", "vencimiento", "autorizacion", "monto", "recurrente", "fechaInsert"].map((field) => <FloatingInput key={field} id={"cargo-" + field} label={field} type={field === "monto" ? "number" : "text"} value={correction[field] ?? val(rows[selected.index], CAMPOS_CORRECCION[field]) ?? ""} onChange={(event) => updateCorrection(field, event.target.value)} />)}
        <div className="flex items-end"><button type="button" onClick={processSelected} disabled={processing} className="btn-success w-full disabled:opacity-50">{processing ? "Procesando…" : "Guardar corrección"}</button></div>
      </section>}

      <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm"><div className="border-b border-border px-4 py-3"><h4 className="font-semibold text-foreground">Resultados</h4></div>{rows.length === 0 ? <p className="px-4 py-10 text-center text-sm text-muted-foreground">Realiza una consulta para ver cargos.</p> : <div className="max-h-[45vh] overflow-auto"><table className="min-w-full text-left text-sm"><thead className="sticky top-0 bg-layer text-xs uppercase text-muted-foreground"><tr>{columns.map((column) => <th key={column} className="whitespace-nowrap px-4 py-3">{column}</th>)}</tr></thead><tbody className="divide-y divide-border">{rows.map((row, index) => <tr key={keyOf(row, index)} onClick={() => setSelected({ row, index })} className={"cursor-pointer text-foreground transition hover:bg-overlay " + (selected?.index === index ? "bg-overlay ring-1 ring-inset ring-primary" : "")}>{columns.map((column) => <td key={column} className="whitespace-nowrap px-4 py-3">{String(row?.[column] ?? "—")}</td>)}</tr>)}</tbody></table></div>}</section>
    </div>
  );
}
