import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import DatePicker from "../../../../../components/Select/DatePicker";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import CarteoService from "../../../../../services/processes/CarteoService";

const field = (value, ...keys) => keys.map((key) => value?.[key]).find((item) => item !== undefined && item !== null);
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

export default function CapturaContent() {
  const [mode, setMode] = useState("manual");
  const [cartera, setCartera] = useState("");
  const [lookup, setLookup] = useState("");
  const [isExpediente, setIsExpediente] = useState(false);
  const [account, setAccount] = useState(null);
  const [domicilios, setDomicilios] = useState([]);
  const [domicilioIndex, setDomicilioIndex] = useState("");
  const [fechaEnvio, setFechaEnvio] = useState("");
  const [fechaRechazo, setFechaRechazo] = useState("");
  const [idRechazo, setIdRechazo] = useState("");
  const [archivo, setArchivo] = useState(null);
  const [selectorCarga, setSelectorCarga] = useState("cuenta");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [uploadResult, setUploadResult] = useState(null);

  const addressOptions = useMemo(() => domicilios.map((row, index) => ({
    value: String(index),
    label: `${field(row, "domicilio", "Domicilio") ?? "Domicilio"} · C.P. ${field(row, "codigoPostal", "CodigoPostal", "CódigoPostal") ?? "—"}`,
  })), [domicilios]);

  const resetLookup = () => {
    setAccount(null);
    setDomicilios([]);
    setDomicilioIndex("");
  };

  const searchAccount = async () => {
    if (!cartera || !lookup.trim()) {
      setError("Selecciona una cartera e ingresa una cuenta o expediente.");
      return;
    }
    setLoading(true);
    setError("");
    resetLookup();
    try {
      const result = await CarteoService.buscarCuenta({
        idCartera: Number(cartera),
        cuentaOrExpediente: lookup.trim(),
        esExpediente: isExpediente,
      });
      const foundAccount = field(result, "cuenta", "Cuenta") ?? result;
      const addresses = field(result, "domicilios", "Domicilios") ?? [];
      setAccount(foundAccount);
      setDomicilios(Array.isArray(addresses) ? addresses : []);
      if (!addresses.length) setError("La cuenta no tiene domicilios disponibles para registrar el carteo.");
    } catch (requestError) {
      setError(requestError?.response?.data?.message ?? requestError?.response?.data?.error ?? "No se encontró la cuenta o sus domicilios.");
    } finally {
      setLoading(false);
    }
  };

  const saveManual = async () => {
    const selectedAddress = domicilios[Number(domicilioIndex)];
    if (!account || !selectedAddress || !fechaEnvio || !fechaRechazo || !idRechazo) {
      setError("Completa la cuenta, domicilio, fechas de envío y rechazo, y causa de devolución.");
      return;
    }
    if (fechaEnvio > fechaRechazo) {
      setError("La fecha de envío no puede ser posterior a la fecha de rechazo.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await CarteoService.guardarManual({
        idCartera: Number(cartera),
        idCuenta: String(field(account, "idCuenta", "IdCuenta", "cuenta", "Cuenta") ?? lookup.trim()),
        fechaEnvio: `${fechaEnvio}T00:00:00`,
        fechaRechazo: `${fechaRechazo}T00:00:00`,
        domicilio: String(field(selectedAddress, "domicilio", "Domicilio") ?? ""),
        codigoPostal: String(field(selectedAddress, "codigoPostal", "CodigoPostal", "CódigoPostal") ?? ""),
        idRechazo: Number(idRechazo),
      });
      toast.success("Carteo registrado correctamente.");
      setFechaEnvio("");
      setFechaRechazo("");
      setIdRechazo("");
      setError("");
    } catch (requestError) {
      setError(requestError?.response?.data?.error ?? requestError?.response?.data?.message ?? "No se pudo guardar el carteo.");
    } finally {
      setLoading(false);
    }
  };

  const uploadFile = async () => {
    if (!cartera || !archivo) {
      setError("Selecciona una cartera y un archivo Excel para la carga masiva.");
      return;
    }
    setLoading(true);
    setError("");
    setUploadResult(null);
    try {
      const result = await CarteoService.cargarMasivo({
        idCartera: Number(cartera),
        selector: selectorCarga,
        archivoExcel: archivo,
      });
      setUploadResult(result);
      setArchivo(null);
      toast.success(field(result, "mensaje", "Mensaje") ?? "Carga de carteo procesada.");
    } catch (requestError) {
      setError(requestError?.response?.data?.error ?? requestError?.response?.data?.message ?? "No se pudo procesar el archivo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-3 sm:p-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <CatalogSelect id="carteo-cartera" label="Cartera" value={cartera} onChange={(event) => { setCartera(event.target.value); resetLookup(); setUploadResult(null); }} required />
        <FloatingSelect id="carteo-modalidad" label="Modalidad" value={mode} onChange={(event) => { setMode(event.target.value); setError(""); setUploadResult(null); }} options={[
          { value: "manual", label: "Captura manual" },
          { value: "archivo", label: "Carga masiva" },
        ]} />
      </div>

      {mode === "manual" ? (
        <>
          <section className="grid grid-cols-1 items-end gap-3 rounded-xl border border-border bg-surface p-3 md:grid-cols-[minmax(0,1fr)_auto_auto]">
            <FloatingInput id="carteo-cuenta" label={isExpediente ? "Expediente" : "Cuenta"} value={lookup} onChange={(event) => { setLookup(event.target.value); resetLookup(); }} onKeyDown={(event) => { if (event.key === "Enter") searchAccount(); }} disabled={loading} />
            <label className="inline-flex min-h-10 items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={isExpediente} onChange={(event) => { setIsExpediente(event.target.checked); resetLookup(); }} className="size-4 rounded border-border text-primary focus:ring-primary" />
              Buscar por expediente
            </label>
            <button type="button" onClick={searchAccount} disabled={loading || !cartera} className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-primary disabled:pointer-events-none disabled:opacity-50">{loading ? "Buscando…" : "Buscar cuenta"}</button>
          </section>

          {account && <section className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-3 sm:grid-cols-2">
            <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Cuenta:</span> {field(account, "idCuenta", "IdCuenta") ?? "—"}</p>
            <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Expediente:</span> {field(account, "expediente", "Expediente") ?? "—"}</p>
            <p className="text-sm text-muted-foreground sm:col-span-2"><span className="font-medium text-foreground">Deudor:</span> {field(account, "nombreDeudor", "NombreDeudor") ?? "—"}</p>
            <FloatingSelect id="carteo-domicilio" label="Domicilio" value={domicilioIndex} onChange={(event) => setDomicilioIndex(event.target.value)} options={addressOptions} disabled={!addressOptions.length} required />
            <CatalogSelect id="carteo-causa" label="Causa de devolución" catalogId={30} value={idRechazo} onChange={(event) => setIdRechazo(event.target.value)} required />
            <DatePicker id="carteo-fecha-envio" label="Fecha de envío" value={fechaEnvio} onChange={setFechaEnvio} min={minimumDateForWallet(cartera)} max={todayIso()} />
            <DatePicker id="carteo-fecha-rechazo" label="Fecha de rechazo" value={fechaRechazo} onChange={setFechaRechazo} min={fechaEnvio || minimumDateForWallet(cartera)} max={todayIso()} />
          </section>}

          {account && <div className="flex justify-end"><button type="button" onClick={saveManual} disabled={loading || !domicilios.length} className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-primary disabled:pointer-events-none disabled:opacity-50">{loading ? "Guardando…" : "Guardar carteo"}</button></div>}
        </>
      ) : (
        <section className="space-y-3 rounded-xl border border-border bg-surface p-3 sm:p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FloatingSelect id="carteo-selector-archivo" label="El archivo contiene" value={selectorCarga} onChange={(event) => setSelectorCarga(event.target.value)} options={[
              { value: "cuenta", label: "Números de cuenta" },
              { value: "expediente", label: "Números de expediente" },
            ]} />
            <label className="flex flex-col gap-1 text-sm text-muted-foreground">
              Archivo Excel
              <input type="file" accept=".xlsx,.xls" onChange={(event) => setArchivo(event.target.files?.[0] ?? null)} className="block w-full rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm text-foreground file:me-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary" />
            </label>
          </div>
          <div className="flex justify-end"><button type="button" onClick={uploadFile} disabled={loading || !cartera || !archivo} className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-primary disabled:pointer-events-none disabled:opacity-50">{loading ? "Procesando…" : "Procesar archivo"}</button></div>
        </section>
      )}

      {error && <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
      {uploadResult && <section className="rounded-xl border border-border bg-surface-secondary p-3 text-sm" role="status">
        <p className="font-medium text-foreground">{field(uploadResult, "mensaje", "Mensaje") ?? "Carga procesada."}</p>
        <p className="mt-1 text-muted-foreground">Leídos: {field(uploadResult, "totalRegistrosLeidos", "TotalRegistrosLeidos") ?? 0} · Insertados: {field(uploadResult, "totalRegistrosInsertados", "TotalRegistrosInsertados") ?? 0}</p>
        {Array.isArray(field(uploadResult, "errores", "Errores")) && field(uploadResult, "errores", "Errores").length > 0 && <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap text-xs text-destructive">{JSON.stringify(field(uploadResult, "errores", "Errores"), null, 2)}</pre>}
      </section>}
    </div>
  );
}
