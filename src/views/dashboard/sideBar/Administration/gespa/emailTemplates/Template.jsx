import React, { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import ConfirmModal from "../../../../../../components/Modal/ConfirmModal";
import { modalButton } from "../../../../../../components/Modal/modalStyles";
import { useUserStore } from "../../../../../../contextGlobal/userStore";
import {
  DeleteTemplate,
  SaveCreateTemplate,
  UpdateTemplate,
} from "../../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../../utils/avisarError";
import { useCampoActivoStore } from "../../../../board/screenFields/campoActivoStore";
import SelectWallet from "../../../../board/screenFields/SelectWallet";
import EditorMensaje from "./EditorMensaje";
import { separarMensaje } from "./camposPlantilla";

const NUEVA = "0";
const VACIA = { nombre: "", asunto: "", mensaje: "" };
const CLASE_INPUT = "w-full rounded-md border border-border bg-surface-secondary px-2 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-jerarquia2";

// Los campos solo van en el mensaje, como en el legacy.
const rechazarCampo = (event) => {
  if (!useCampoActivoStore.getState().campo) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "none";
};

const Template = ({ plantillas = [], valores = {}, idProducto, onActualizarPlantillas }) => {
  const [seleccion, setSeleccion] = useState(NUEVA);
  const [datos, setDatos] = useState(VACIA);
  const [vistaPrevia, setVistaPrevia] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const soltarCampo = useCampoActivoStore((state) => state.soltar);
  const idEjecutivo = useUserStore((state) => state.user?.idEjecutivo);
  // Plantilla que debe quedar a la vista al recargar la lista después de guardar.
  const porMostrar = useRef(null);

  const mostrar = (plantilla) => {
    setSeleccion(String(plantilla?.idCorreoScript ?? NUEVA));
    setDatos(plantilla
      ? { nombre: plantilla.nombre ?? "", asunto: plantilla.asunto ?? "", mensaje: plantilla.mensaje ?? "" }
      : VACIA);
    setVistaPrevia(false);
  };

  useEffect(() => {
    const id = porMostrar.current;
    porMostrar.current = null;
    mostrar(plantillas.find((plantilla) => String(plantilla.idCorreoScript) === String(id)) ?? (id === null ? plantillas[0] : null));
  }, [plantillas]);

  const cambiar = (campo, valor) => setDatos((actuales) => ({ ...actuales, [campo]: valor }));

  const cambiarVistaPrevia = (activa) => {
    soltarCampo();
    setVistaPrevia(activa);
  };

  const guardar = async () => {
    const nombre = datos.nombre.trim();
    if (!nombre) return toast.warning("Escriba el nombre de la plantilla.");
    if (datos.asunto.trim().length < 6) return toast.warning("Asunto demasiado corto.");
    if (!datos.mensaje.trim()) return toast.warning("Escriba el mensaje de la plantilla.");
    const repetida = plantillas.some((plantilla) => String(plantilla.idCorreoScript) !== seleccion
      && plantilla.nombre.trim().toLowerCase() === nombre.toLowerCase());
    if (repetida) return toast.warning("Ya existe una plantilla con ese nombre. Elige otro nombre.");

    setOcupado(true);
    try {
      const payload = { ...datos, idProducto, idEjecutivo };
      if (seleccion === NUEVA) {
        const respuesta = await SaveCreateTemplate(payload);
        porMostrar.current = respuesta?.idCorreoScript ?? null;
        toast.success("Plantilla creada correctamente.");
      } else {
        await UpdateTemplate({ ...payload, idCorreoScript: Number(seleccion) });
        porMostrar.current = seleccion;
        toast.success("Plantilla actualizada correctamente.");
      }
      await onActualizarPlantillas();
    } catch (error) {
      notificarError("No se pudo guardar la plantilla.", error);
    } finally {
      setOcupado(false);
    }
  };

  const borrar = async () => {
    setConfirmarBorrado(false);
    setOcupado(true);
    try {
      await DeleteTemplate({ data: { idCorreoScript: Number(seleccion) } });
      toast.success("Plantilla eliminada correctamente.");
      await onActualizarPlantillas();
    } catch (error) {
      notificarError("Error al eliminar la plantilla.", error);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section aria-label="Edición de la plantilla" className="flex min-h-0 min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-2 shadow-sm">
      <SelectWallet
        id="plantillas-correo-plantilla"
        label="Plantilla"
        options={[
          { label: "-- Nuevo --", value: NUEVA },
          ...plantillas.map(({ idCorreoScript, nombre }) => ({ label: nombre, value: String(idCorreoScript) })),
        ]}
        value={seleccion}
        disabled={ocupado}
        onChange={(id) => mostrar(plantillas.find((plantilla) => String(plantilla.idCorreoScript) === id))}
      />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {[["nombre", "Nombre"], ["asunto", "Asunto"]].map(([campo, etiqueta]) => (
          <input
            key={campo}
            type="text"
            aria-label={etiqueta}
            placeholder={etiqueta}
            value={datos[campo]}
            onChange={(event) => cambiar(campo, event.target.value)}
            onDragOver={rechazarCampo}
            className={CLASE_INPUT}
          />
        ))}
      </div>

      {vistaPrevia ? (
        <div
          role="region"
          aria-label="Vista previa del mensaje"
          tabIndex={0}
          className="scrollbar-gray min-h-60 flex-1 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm leading-6 text-foreground [overflow-wrap:anywhere] lg:min-h-0"
        >
          {datos.mensaje
            ? separarMensaje(datos.mensaje, valores).map(({ texto, esCampo }, indice) => (
              esCampo ? <span key={indice} className="script-resaltado font-semibold">{texto}</span> : texto
            ))
            : <span className="text-muted-foreground">El mensaje está vacío.</span>}
        </div>
      ) : (
        <EditorMensaje mensaje={datos.mensaje} onChange={(valor) => cambiar("mensaje", valor)} />
      )}

      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={vistaPrevia} onChange={(event) => cambiarVistaPrevia(event.target.checked)} className="modal-checkbox" />
          Vista previa
          {!vistaPrevia && <span className="text-xs text-muted-foreground">Actívala para guardar</span>}
        </label>
        <div className="flex gap-2">
          {seleccion !== NUEVA && (
            <button type="button" onClick={() => setConfirmarBorrado(true)} disabled={ocupado} className={modalButton.danger}>Borrar</button>
          )}
          {vistaPrevia && (
            <button type="button" onClick={guardar} disabled={ocupado} className={modalButton.primary}>{ocupado ? "Guardando…" : "Guardar"}</button>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmarBorrado}
        onClose={() => setConfirmarBorrado(false)}
        onConfirm={borrar}
        title="Borrar plantilla"
        confirmText="Borrar"
        tone="danger"
      >
        <p>¿Borrar la plantilla <strong>{datos.nombre}</strong>? No se puede deshacer.</p>
      </ConfirmModal>
    </section>
  );
};

export default Template;
