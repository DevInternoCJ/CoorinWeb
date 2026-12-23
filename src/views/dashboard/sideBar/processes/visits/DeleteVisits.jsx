import React, { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import ResumenCarga from "../../../../../components/CargaArchivo/ResumenCarga";
import SelectorArchivo from "../../../../../components/CargaArchivo/SelectorArchivo";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import { useCargaPendiente } from "../../../../../components/Modal/cierreProtegido";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import FieldError from "../../../../../components/Formulario/FieldError";
import useZodValidation from "../../../../../hooks/useZodValidation";
import { visitFileSchema } from "../../../../../schemas/formSchemas";
import VisitService from "../../../../../services/visits/VisitService";
import { FORMATOS } from "../../../../../config/formatosCarga";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import useCatalogOptions from "../../../../../hooks/useCatalogOptions";
import { filasParaTabla } from "../accionamientos/leerExcel";
import ErroresArchivo from "../managements/ErroresArchivo";
import { motivoCarga } from "../../../../../utils/motivoCarga";
import { leerVisitas, revisarFechas } from "./revisarVisitas";

// NORI exige que estas sean las tres primeras columnas, con el mismo nombre y orden.
const COLUMNAS = FORMATOS.eliminarVisitas.columnas;
const FILAS_VISTA_PREVIA = 100;
const numero = (valor) => valor.toLocaleString("es-MX");

const DeleteVisits = () => {
  const user = useUserStore((state) => state.user);
  // Si se elige otro archivo, la lectura anterior se descarta.
  const turno = useRef(0);
  const [idCartera, setIdCartera] = useState(() => user?.idCartera ? String(user.idCartera) : "");
  const [archivo, setArchivo] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [porConfirmar, setPorConfirmar] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [erroresFilas, setErroresFilas] = useState([]);
  const [resumen, setResumen] = useState(null);
  useCargaPendiente(rows.length > 0 && !erroresFilas.length && archivo, processing);
  const schema = useMemo(() => visitFileSchema, []);
  const { errors, validate, clearError, setErrors } = useZodValidation(schema);

  const { carteraOptions } = useCatalogOptions({ idCartera });
  const nombreCartera = carteraOptions.find((opcion) => String(opcion.value) === String(idCartera))?.label ?? "la cartera elegida";

  const limpiarVista = () => {
    setRows([]);
    setHeaders([]);
    setTotal(0);
    setErroresFilas([]);
    setConfirmed(false);
  };

  const readPreview = async (file) => {
    const actual = ++turno.current;
    try {
      const contenido = await leerVisitas(file);
      if (actual !== turno.current) return;
      if (COLUMNAS.some((columna, index) => contenido.encabezados[index] !== columna)) {
        setErrors({ archivo: `El archivo debe iniciar con las columnas ${COLUMNAS.join(", ")}, en ese orden.` });
        return;
      }
      const data = filasParaTabla(contenido);
      setErroresFilas(revisarFechas(contenido));
      setRows(data.slice(0, FILAS_VISTA_PREVIA));
      setHeaders(data[0] ? Object.keys(data[0]) : []);
      setTotal(data.length);
      if (!data.length) setErrors({ archivo: "El archivo no contiene registros." });
    } catch {
      if (actual === turno.current) setErrors({ archivo: "No fue posible leer el archivo seleccionado." });
    }
  };

  const handleFile = (file) => {
    const parsed = schema.shape.archivo.safeParse(file);
    turno.current += 1;
    setArchivo(file);
    limpiarVista();
    setResumen(null);
    if (!parsed.success) {
      setErrors({ archivo: parsed.error.issues[0]?.message });
      return;
    }
    clearError("archivo");
    readPreview(file);
  };

  const handlePrepare = (event) => {
    event.preventDefault();
    const payload = validate({ idCartera, archivo });
    if (!payload || !rows.length) {
      toast.error("Seleccione un archivo válido con registros.");
      return;
    }
    if (!confirmed) {
      setErrors((current) => ({ ...current, confirmacion: "Confirme que revisó los registros." }));
      return;
    }
    setPorConfirmar(payload);
  };

  const eliminar = async () => {
    const payload = porConfirmar;
    setPorConfirmar(null);
    setProcessing(true);
    try {
      await VisitService.eliminar({ idCartera: payload.idCartera, archivo: payload.archivo });
      toast.success(`Eliminación terminada: ${numero(total)} registros procesados.`);
      setResumen({ archivo: archivo.name, mensaje: "Eliminación terminada", leidos: total });
      limpiarVista();
      setArchivo(null);
    } catch (error) {
      // EliminarVisitas responde { error } (no { message }).
      toast.error(error.response?.data?.error || error.response?.data?.message || "No se pudieron eliminar las visitas.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handlePrepare} className="flex flex-col gap-4" noValidate>
      <div className="rounded-xl border border-amber-400/40 bg-amber-100/60 px-4 py-3 text-sm text-amber-900">
        <span className="font-semibold">Acción destructiva.</span>{" "}
        Se eliminan las visitas de todos los registros del archivo, no solo los que se muestran. No se puede deshacer desde aquí.
      </div>

      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(180px,0.7fr)_minmax(280px,1.3fr)]">
        <div>
          <CatalogSelect
            id="idCartera"
            label="Cartera"
            value={idCartera}
            onChange={(event) => {
              setIdCartera(event.target.value);
              clearError("idCartera");
            }}
            required
          />
          <FieldError id="idCartera-error" message={errors.idCartera} />
        </div>

        <div>
          <SelectorArchivo
            id="eliminar-visitas-archivo"
            archivo={archivo}
            onElegir={handleFile}
            accept=".xlsx,.xls"
            etiqueta="Archivo de visitas"
            ocupado={processing}
            formato="eliminarVisitas"
            columnas={COLUMNAS}
          />
          <FieldError id="archivo-error" message={errors.archivo} />
        </div>
      </div>

      <ErroresArchivo errores={erroresFilas} />
      <ResumenCarga resumen={resumen} />

      {total > 0 && (
        <p role="status" className="text-sm font-semibold text-foreground">
          {total > rows.length ? `Viendo ${numero(rows.length)} de ${numero(total)} registros` : `Registros en el archivo: ${numero(total)}`}
        </p>
      )}

      <div className="min-h-44 flex-1 overflow-auto rounded-xl border border-border bg-layer">
        {!rows.length ? (
          <div className="grid h-full min-h-44 place-items-center px-6 text-center text-sm text-muted-foreground">
            Seleccione un archivo para revisar sus registros antes de eliminar.
          </div>
        ) : (
          <table className="min-w-full divide-y divide-border text-sm">
            <thead className="sticky top-0 bg-surface-secondary text-foreground">
              <tr>{headers.map((header) => <th key={header} className="px-3 py-2 text-left font-semibold">{header}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row, index) => (
                <tr key={index} className="hover:bg-surface-secondary/60">
                  {headers.map((header) => <td key={header} className="max-w-60 truncate px-3 py-2 text-foreground">{String(row[header] ?? "")}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex flex-col justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
        <div>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => {
                setConfirmed(event.target.checked);
                clearError("confirmacion");
              }}
              className="size-4 rounded border-border text-destructive focus:ring-destructive"
            />
            Revisé el archivo y quiero eliminar sus {numero(total)} registros
          </label>
          <FieldError id="confirmacion-error" message={errors.confirmacion} />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
        {(!rows.length || erroresFilas.length > 0) && !processing && (
          <p role="status" className="text-xs font-medium text-foreground">{motivoCarga({ cartera: idCartera, archivo, listo: false })}</p>
        )}
        <button
          type="submit"
          disabled={!rows.length || erroresFilas.length > 0 || processing}
          className="inline-flex items-center justify-center rounded-lg border border-transparent bg-destructive px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-destructive disabled:pointer-events-none disabled:opacity-50"
        >
          {processing ? "Eliminando…" : "Eliminar visitas"}
        </button>
        </div>
      </div>

      <ConfirmModal isOpen={Boolean(porConfirmar)} onClose={() => setPorConfirmar(null)} onConfirm={eliminar} title="Eliminar visitas" confirmText="Eliminar" tone="danger">
        <p>¿Eliminar las visitas de {numero(total)} registros en {nombreCartera}?</p>
        <p className="text-muted-foreground">Archivo: {archivo?.name}. No se puede deshacer desde aquí.</p>
      </ConfirmModal>
    </form>
  );
};

export default DeleteVisits;
