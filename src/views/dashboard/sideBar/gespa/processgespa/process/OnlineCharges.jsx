import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import ModoCaptura from "../../../../../../components/CargaArchivo/ModoCaptura";
import CatalogSelect from "../../../../../../components/Select/CatalogSelect";
import FloatingInput from "../../../../../../components/Select/FloatingInput";
import FloatingSelect from "../../../../../../components/Select/FloatingSelect";
import { useCatalogStore } from "../../../../../../contextGlobal/catalogStore";
import { useUserStore } from "../../../../../../contextGlobal/userStore";
import { ACTIVE_SERVER } from "../../../../../../config/backend";
import { searchCargoAutorizarGespa, executeCargoAutorizarGespa, searchCargoCorregirGespa, executeCargoCorregirGespa } from "../../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../../utils/avisarError";
import { EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion } from "../../../consultations/information/FormularioInformacion";
import { filasLegibles } from "./filasLegibles";

const rowsOf = (response) => Array.isArray(response) ? response : Array.isArray(response?.data) ? response.data : Array.isArray(response?.datos) ? response.datos : Array.isArray(response?.Tabla1) ? response.Tabla1 : Object.values(response || {}).find(Array.isArray) || [];
const val = (row, keys) => keys.map((key) => row?.[key]).find((value) => value !== undefined && value !== null);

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
const ETIQUETAS_CORRECCION = {
  tarjeta: "Tarjeta",
  vencimiento: "Vencimiento",
  autorizacion: "Autorización",
  monto: "Monto",
  recurrente: "Recurrente",
  fechaInsert: "Fecha",
};
const ACCIONES = [
  { value: "autorizar", label: "Autorizar" },
  { value: "noAutorizar", label: "No autorizar" },
  { value: "corregir", label: "Corregir" },
];
const BOTONES = { autorizar: "Autorizar cargo", noAutorizar: "No autorizar cargo", corregir: "Guardar corrección" };
// Legacy (frmAutorizacionCargos): solo estas carteras guardan el motivo, y solo al no autorizar.
const CARTERAS_CON_MOTIVO = [8, 9, 13];
const esVerdadero = (value) => value === true || value === 1 || ["1", "true", "sí", "si"].includes(String(value).trim().toLowerCase());

export default function OnlineCharges() {
  const user = useUserStore((state) => state.user);
  const fixedCartera = val(user, ["idCartera", "IdCartera"]);
  const executiveId = val(user, ["idEjecutivo", "IdEjecutivo", "id"]);
  const [cartera, setCartera] = useState(fixedCartera ? String(fixedCartera) : "");
  const [action, setAction] = useState("autorizar");
  const [rows, setRows] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [correction, setCorrection] = useState({});

  const rechazos = useCatalogStore((state) => state.rechazos);
  const motivoOptions = useMemo(() => rechazos.map((item) => String(item?.tipo ?? item?.Tipo ?? "").trim()).filter(Boolean), [rechazos]);
  const pideMotivo = action === "noAutorizar" && CARTERAS_CON_MOTIVO.includes(Number(cartera));

  const tabla = useMemo(() => filasLegibles(rows ?? []), [rows]);
  // La captura pertenece al cargo elegido: no debe pasar a otro.
  const elegir = (index) => { setSelected(index); setCorrection({}); };
  const reset = () => { setRows(null); elegir(null); };
  const runSearch = async () => {
    if (!cartera) return notificarError("Selecciona una cartera.");
    reset();
    setLoading(true);
    try {
      // Legacy (frmAutorizacionCargos): "Consulta" para autorizar y "ConsultaCorregir" para corregir.
      const payload = { selector: action === "corregir" ? "ConsultaCorregir" : "Consulta", idCartera: Number(cartera), servidor: ACTIVE_SERVER };
      const response = action === "corregir" ? await searchCargoCorregirGespa(payload) : await searchCargoAutorizarGespa(payload);
      const result = rowsOf(response);
      setRows(result);
      if (result.length === 1) elegir(0);
    } catch (requestError) {
      notificarError("No fue posible consultar los cargos.", requestError);
    } finally { setLoading(false); }
  };
  const updateCorrection = (field, value) => setCorrection((current) => ({ ...current, [field]: value }));
  const processSelected = async () => {
    if (selected === null) return notificarError("Selecciona un cargo de la tabla.");
    const row = rows[selected];
    const autorizacion = String(correction.autorizacion ?? val(row, AUTORIZACION) ?? "").trim();
    if (action === "autorizar" && !/^[A-Za-z0-9]{3,9}$/.test(autorizacion)) {
      return notificarError("Capture el número de autorización (3 a 9 letras o dígitos).");
    }
    if (pideMotivo && motivoOptions.length && !correction.motivo) return notificarError("Selecciona el motivo de rechazo.");
    setProcessing(true);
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
          motivo: pideMotivo ? correction.motivo || "" : "",
          servidor: ACTIVE_SERVER,
        });
      }
      setRows((current) => current.filter((_, index) => index !== selected));
      elegir(null);
      toast.success("Cargo procesado correctamente.");
    } catch (requestError) {
      notificarError("No fue posible procesar el cargo.", requestError);
    } finally { setProcessing(false); }
  };

  const cargo = selected === null ? null : rows[selected];

  return (
    <SeccionInformacion>
      <ModoCaptura name="cargo-accion" etiqueta="Acción sobre el cargo" opciones={ACCIONES} value={action} onChange={(value) => { setAction(value); reset(); }} disabled={loading || processing} />
      <FormularioInformacion titulo="Cargos en línea" onSubmit={runSearch} ocupado={loading} deshabilitado={processing} accion="Consultar cargos" accionOcupado="Consultando…">
        <CatalogSelect id="cargos-cartera" label="Cartera" value={cartera} onChange={(event) => { setCartera(event.target.value); reset(); }} required disabled={Boolean(fixedCartera)} />
      </FormularioInformacion>

      {tabla.length > 0 ? (
        <>
          <ResultadosInformacion titulo={cargo ? "Cargo elegido" : "Elige un cargo de la lista"} rows={tabla} seleccionada={selected} onSeleccionar={processing ? undefined : elegir} />
          {cargo && (
            <FormularioInformacion titulo={BOTONES[action]} onSubmit={processSelected} ocupado={processing} accion={BOTONES[action]} accionOcupado="Procesando…">
              {action === "autorizar" && (
                <FloatingInput id="cargo-autorizacion" label="Número de autorización" value={correction.autorizacion ?? val(cargo, AUTORIZACION) ?? ""} onChange={(event) => updateCorrection("autorizacion", event.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 9))} autoComplete="off" required />
              )}
              {pideMotivo && (
                <FloatingSelect id="cargo-motivo" label="Motivo de rechazo" value={correction.motivo || ""} onChange={(event) => updateCorrection("motivo", event.target.value)} options={motivoOptions} required />
              )}
              {action === "corregir" && Object.entries(ETIQUETAS_CORRECCION).map(([field, label]) => (field === "recurrente" ? (
                <FloatingSelect key={field} id="cargo-recurrente" label={label} value={esVerdadero(correction.recurrente ?? val(cargo, CAMPOS_CORRECCION.recurrente)) ? "1" : "0"} onChange={(event) => updateCorrection("recurrente", event.target.value)} options={[{ value: "1", label: "Sí" }, { value: "0", label: "No" }]} />
              ) : (
                <FloatingInput key={field} id={`cargo-${field}`} label={label} type={field === "monto" ? "number" : "text"} value={String(correction[field] ?? val(cargo, CAMPOS_CORRECCION[field]) ?? "")} onChange={(event) => updateCorrection(field, event.target.value)} autoComplete="off" />
              )))}
            </FormularioInformacion>
          )}
        </>
      ) : loading ? (
        <EstadoInformacion titulo="Consultando cargos…" />
      ) : rows ? (
        <EstadoInformacion titulo="No hay cargos pendientes" detalle="Puedes elegir otra cartera u otra acción." />
      ) : (
        <EstadoInformacion titulo="Consulta los cargos de la cartera" detalle="Después elige uno para autorizarlo, rechazarlo o corregirlo." />
      )}
    </SeccionInformacion>
  );
}
