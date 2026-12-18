import { notificarError } from "../../../../../../utils/avisarError";
import React, { useState, useEffect } from "react";
import SelectWallet from "../../../../board/screenFields/SelectWallet";
import ButtonSave from "../ButtonSave";
import {
  SaveCreateTemplate,
  UpdateTemplate,
} from "../../../../../../services/mark/orochi/LokiServices";
import { DeleteTemplate } from "../../../../../../services/mark/orochi/LokiServices";
import { useUserStore } from "../../../../../../contextGlobal/userStore";
import { toast } from "sonner";
import { useProductoActivo } from "../../../../../../hooks/useProductoActivo";

const NUEVA_PLANTILLA = "__nueva__";

const Template = ({
  plantillas = [],
  onActualizarPlantillas,
  datosDeudor,
  datosProductoCompleto = {},
  idProducto: idProductoElegido,
}) => {
  const [idCorreoScript, setIdCorreoScript] = useState(
    plantillas[0]?.idCorreoScript ?? null
  );
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState("");
  const [asunto, setAsunto] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [vistaPrevia, setVistaPrevia] = useState(false);
  const [selectedPlantilla, setSelectedPlantilla] = useState(
    plantillas[0]?.nombre ?? ""
  );
  // Estados para el drag and drop
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const { idProducto } = useProductoActivo(idProductoElegido);
  // Al (re)cargar la lista se muestra la primera plantilla con sus datos, o "-- Nuevo --" si no hay.
  useEffect(() => {
    const primera = plantillas[0];
    setSelectedPlantilla(primera?.nombre ?? NUEVA_PLANTILLA);
    setIdCorreoScript(primera?.idCorreoScript ?? null);
    setNombre(primera?.nombre ?? "");
    setAsunto(primera?.asunto ?? "");
    setMensaje(primera?.mensaje ?? "");
  }, [plantillas]);

  // ========== FUNCIONES DE DRAG AND DROP ==========

  // Cuando se arrastra sobre el input de mensaje
  const handleDragOver = (e) => {
    // bloque input mensaje cuando es vista previa
    if (vistaPrevia) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.dropEffect = "copy";
    setIsDraggingOver(true);
  };

  // Cuando sale del área del input
  const handleDragLeave = (e) => {
    // Evitar que se dispare cuando se arrastra sobre elementos hijos
    if (e.currentTarget === e.target) {
      setIsDraggingOver(false);
    }
  };

  // Cuando se suelta el campo en el input
  const handleDrop = (e) => {
    // bloquea drop en vista previa
    if (vistaPrevia) {
      e.preventDefault();
      toast.warning(
        "No puedes agregar campos en modo Vista Previa. Desactiva la vista previa para editar."
      );
      return;
    }
    e.preventDefault();
    const droppedText = e.dataTransfer.getData("text/plain");
    // Insertar el texto en la posición del cursor o al final
    const inputElement = e.target;
    const cursorPosition = inputElement.selectionStart;
    const textBefore = mensaje.substring(0, cursorPosition);
    const textAfter = mensaje.substring(cursorPosition);

    setMensaje(textBefore + droppedText + textAfter);
    setIsDraggingOver(false);

    // Mostrar notificación de éxito
    toast.success(`Campo ${droppedText} agregado al mensaje`);
  };

  // ===============================================

  const generarVistaPrevia = (texto) => {
    if (!vistaPrevia) return texto;

    console.log("datosDeudor:", datosDeudor);
    console.log("datosProductoCompleto:", datosProductoCompleto);

    // Crear objeto con todos los reemplazos posibles
    const reemplazos = {
      // Datos del deudor (ya existentes)
      "\\[Saldo\\]": datosDeudor?.Saldo || "[Saldo]",
      "\\[NombreDeudor\\]": datosDeudor?.NombreDeudor || "[NombreDeudor]",
      "\\[RFC\\]": datosDeudor?.RFC || "[RFC]",
      "\\[NúmeroCliente\\]": datosDeudor?.NúmeroCliente || "[NúmeroCliente]",
      // ¡NUEVO: Agregar todos los campos de datosProductoCompleto!
      ...Object.keys(datosProductoCompleto).reduce((acc, key) => {
        // Crear regex para el placeholder [NombreCampo]
        const placeholder = `\\[${key}\\]`;
        const valor = datosProductoCompleto[key];

        // Formatear el valor similar a como lo hace LoadDates
        acc[placeholder] = formatValueForPreview(valor, key);
        return acc;
      }, {}),
    };

    let textoConReemplazos = texto;

    // Aplicar todos los reemplazos
    Object.entries(reemplazos).forEach(([placeholder, valor]) => {
      const regex = new RegExp(placeholder, "gi");
      textoConReemplazos = textoConReemplazos.replace(regex, valor);
    });

    return textoConReemplazos;
  };

  // Función auxiliar para formatear valores en la vista previa
  const formatValueForPreview = (value, key) => {
    // Si no hay valor, retornar cadena vacía en lugar del placeholder
    if (value === null || value === undefined || value === "") {
      return ""; // Cambiado: ahora retorna cadena vacía
    }

    if (typeof value === "object" && Object.keys(value).length === 0) {
      return ""; // Cambiado: ahora retorna cadena vacía
    }

    // Formatear números como moneda (similar a LoadDates)
    if (
      (typeof value === "number" ||
        (!isNaN(parseFloat(value)) && isFinite(value))) &&
      key !== "idCuenta"
    ) {
      return `$${parseFloat(value).toLocaleString()}`;
    }

    // Para fechas u otros formatos específicos
    if (typeof value === "string" && value.match(/\d{2}\/\d{2}\/\d{4}/)) {
      return value;
    }

    return String(value);
  };

  // Esta función te permite obtener el idCorreoScript de la plantilla seleccionada
  const handleSelectChange = (nombreSeleccionado) => {
    setSelectedPlantilla(nombreSeleccionado);
    // Legacy (frmPlantillasCorreos): "-- Nuevo --" limpia los campos y el guardado crea una plantilla.
    if (nombreSeleccionado === NUEVA_PLANTILLA) {
      setNombre("");
      setAsunto("");
      setMensaje("");
      setIdCorreoScript(null);
      return;
    }
    const plantillaObj = plantillas.find(
      (p) => p.nombre === nombreSeleccionado
    );
    if (plantillaObj) {
      setNombre(plantillaObj.nombre || "");
      setAsunto(plantillaObj.asunto || "");
      setMensaje(plantillaObj.mensaje || "");
      setIdCorreoScript(plantillaObj.idCorreoScript || null);
    }
  };

  // Función para borrar plantilla
  const handleDelete = async () => {
    if (!idCorreoScript) {
      toast.error("No se ha seleccionado una plantilla válida para borrar.");
      return;
    }
    try {
      const data = { idCorreoScript };
      await DeleteTemplate({ data });
      toast.success("Plantilla eliminada correctamente.");
      // Limpiar los inputs después de borrar
      setNombre("");
      setAsunto("");
      setMensaje("");
      setSelectedPlantilla("");
      setIdCorreoScript(null);
      if (onActualizarPlantillas) {
        await onActualizarPlantillas();
      }
    } catch {
      toast.error("Error al eliminar la plantilla.");
    }
  };

  const user = useUserStore((state) => state.user);
  console.log("Datos de usuario en el store:", user);
  const idEjecutivo = user?.idEjecutivo;
  console.log("idEjecutivo del usuario:", idEjecutivo);

  const handleSave = async () => {
    if (!nombre.trim()) return toast.warning("Escriba el nombre de la plantilla.");
    if (asunto.trim().length < 6) return toast.warning("Asunto demasiado corto.");
    if (!mensaje.trim()) return toast.warning("Escriba el mensaje de la plantilla.");
    setLoading(true);
    try {
      // Si existe idCorreoScript, actualiza la plantilla existente
      if (idCorreoScript) {
        const payload = {
          idCorreoScript,
          idProducto,
          nombre: nombre,
          asunto: asunto,
          mensaje: mensaje,
          idEjecutivo,
        };
        console.log("datos al guardar plantilla: ", payload);
        await UpdateTemplate(payload);
        toast.success("Plantilla actualizada correctamente.");
      } else {
        // Validar que no exista una plantilla con el mismo nombre
        const existeNombre = plantillas.some(
          (p) => p.nombre.trim().toLowerCase() === nombre.trim().toLowerCase()
        );
        if (existeNombre) {
          toast.warning(
            "Ya existe una plantilla con ese nombre. Elige otro nombre."
          );
          setLoading(false);
          return;
        }
        const payload = {
          idProducto,
          nombre: nombre,
          asunto: asunto,
          mensaje: mensaje,
          idEjecutivo,
        };
        console.log("datos al guardar plantilla: ", payload);
        await SaveCreateTemplate(payload);
        toast.success("Plantilla creada correctamente.");
      }
      // Puedes mostrar un toast o limpiar los campos aquí
      if (plantillas.length > 0) {
        setSelectedPlantilla(plantillas[0].nombre);
        setNombre(plantillas[0].nombre || "");
        setAsunto(plantillas[0].asunto || "");
        setMensaje(plantillas[0].mensaje || "");
      }
      if (onActualizarPlantillas) {
        await onActualizarPlantillas();
      }
    } catch (error) {
      notificarError("No se pudo guardar la plantilla.", error);
    } finally {
      setLoading(false);
    }
  };

  //  Función para manejar el cambio del checkbox de vista previa
  const handleVistaPreviaChange = (e) => {
    const isChecked = e.target.checked;
    setVistaPrevia(isChecked);

    // Mostrar mensaje informativo cuando se activa la vista previa
    if (isChecked) {
      toast.info(
        "Modo Vista Previa activado. El mensaje está bloqueado para edición."
      );
    }
  };

  return (
    <div className=" rounded-lg">
      <div className="py-2 px-4 rounded-lg bg-background-tertiary justify-between flex items-center">
        <div className="flex justify-start items-end gap-2">
          <label className="block text-sm font-medium text-foreground mb-1">
            Plantilla
          </label>
          <SelectWallet
            options={[
              { label: "-- Nuevo --", value: NUEVA_PLANTILLA, idCorreoScript: null },
              ...plantillas.map((p) => ({
                label: p.nombre,
                value: p.nombre,
                idCorreoScript: p.idCorreoScript,
              })),
            ]}
            value={selectedPlantilla}
            onChange={handleSelectChange}
            className=" bg-surface-secondary"
          />
        </div>
        <div className="flex justify-between items-center mb-1">
          <span className="text-jerarquia3 font-bold text-lg">Info</span>
        </div>
      </div>
      <div className=" bg-surface rounded-lg p-4">
        <div className="border-1 p-3 border-jerarquia1 rounded-lg min-h-[200px] leading-relaxed">
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className=" w-full bg-transparent border-b border-border focus:border-jerarquia3 focus:outline-none py-1 text-foreground"
            placeholder="Nombre"
          />
          <input
            type="text"
            value={asunto}
            onChange={(e) => setAsunto(e.target.value)}
            className="mt-4 w-full bg-transparent border-b border-border focus:border-jerarquia3 focus:outline-none py-1 text-foreground"
            placeholder="Asunto"
          />
          <div
            className="mt-4 flex items-center relative"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <textarea
              rows={6}
              maxLength={8000}
              value={vistaPrevia ? generarVistaPrevia(mensaje) : mensaje}
              onChange={(e) => {
                // BLOQUEAR edición directa en vista previa
                if (!vistaPrevia) {
                  setMensaje(e.target.value);
                }
              }}
              readOnly={vistaPrevia} // Input de solo lectura en vista previa
              className={`
                w-full bg-transparent border-b focus:outline-none py-1 text-foreground
                transition-[color,background-color,border-color,box-shadow] duration-200
                ${
                  isDraggingOver && !vistaPrevia
                    ? "border-jerarquia2 border-b-2 bg-primary/10"
                    : "border-border focus:border-jerarquia3"
                }
                ${
                  vistaPrevia
                    ? "cursor-not-allowed opacity-80 bg-surface-secondary"
                    : "cursor-text"
                } //  Estilos para indicar que está bloqueado
              `}
              placeholder={
                vistaPrevia
                  ? "Vista previa activada (solo lectura)"
                  : "Mensaje (arrastra campos aquí)"
              }
            />

            {isDraggingOver && !vistaPrevia && (
              <div className="absolute right-2 top-1/2 transform -translate-y-1/2 pointer-events-none">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width={24}
                  height={512}
                  viewBox="0 0 640 512"
                >
                  <path
                    fill="currentColor"
                    d="M320 0c17.7 0 32 14.3 32 32v208c0 8.8 7.2 16 16 16s16-7.2 16-16V64c0-17.7 14.3-32 32-32s32 14.3 32 32v176c0 8.8 7.2 16 16 16s16-7.2 16-16V128c0-17.7 14.3-32 32-32s32 14.3 32 32v178.2c-19.2 5.4-34.7 20.4-40.4 40.3l-6.5 22.7l-22.7 6.5c-25.2 7.2-42.5 30.2-42.5 56.4c0 22.1 12.4 42 31.4 51.9c-27.5 17.8-60.2 28.1-95.4 28.1h-19.2c-59.6 0-116.9-22.9-160-64L76.4 341c-16-15.2-16.6-40.6-1.4-56.6s40.6-16.6 56.6-1.4l60.5 57.6c0-1.5-.1-3.1-.1-4.6V64c0-17.7 14.3-32 32-32s32 14.3 32 32v176c0 8.8 7.2 16 16 16s16-7.2 16-16V32c0-17.7 14.3-32 32-32m-7.3 326.6c-1.1-3.9-4.7-6.6-8.7-6.6s-7.6 2.7-8.7 6.6L288 352l-25.4 7.3c-3.9 1.1-6.6 4.7-6.6 8.7s2.7 7.6 6.6 8.7L288 384l7.3 25.4c1.1 3.9 4.7 6.6 8.7 6.6s7.6-2.7 8.7-6.6L320 384l25.4-7.3c3.9-1.1 6.6-4.7 6.6-8.7s-2.7-7.6-6.6-8.7L320 352zM104 120l48.3 13.8c4.6 1.3 7.7 5.5 7.7 10.2s-3.1 8.9-7.7 10.2L104 168l-13.8 48.3c-1.3 4.6-5.5 7.7-10.2 7.7s-8.9-3.1-10.2-7.7L56 168L7.7 154.2C3.1 152.9 0 148.7 0 144s3.1-8.9 7.7-10.2L56 120l13.8-48.3C71.1 67.1 75.3 64 80 64s8.9 3.1 10.2 7.7zm480 288l48.3 13.8c4.6 1.3 7.7 5.5 7.7 10.2s-3.1 8.9-7.7 10.2L584 456l-13.8 48.3c-1.3 4.6-5.5 7.7-10.2 7.7s-8.9-3.1-10.2-7.7L536 456l-48.3-13.8c-4.6-1.3-7.7-5.5-7.7-10.2s3.1-8.9 7.7-10.2L536 408l13.8-48.3c1.3-4.6 5.5-7.7 10.2-7.7s8.9 3.1 10.2 7.7z"
                  ></path>
                </svg>
                {/* //<Icon icon="mdi:home" /> */}
              </div>
            )}

            {/*  Indicador de solo lectura en vista previa */}
            {vistaPrevia && (
              <div className="absolute right-2 top-1/2 transform -translate-y-1/2 pointer-events-none">
                <svg
                  className="w-5 h-5 text-yellow-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-jerarquia1 mt-4">
            <div className="flex items-center gap-5 text-jerarquia2">
              <button
                className="btn-danger"
                onClick={handleDelete}
                type="button"
                disabled={!idCorreoScript}
              >
                Borrar
              </button>
              <div className="">
                <input
                  type="checkbox"
                  id="vista-previa"
                  className="form-checkbox h-4 w-4 bg-blue-600 text-jerarquia1 rounded cursor-pointer"
                  checked={vistaPrevia}
                  onChange={handleVistaPreviaChange}
                />
                <label
                  htmlFor="vista-previa"
                  className="ml-1 text-sm text-jerarquia1"
                >
                  Vista Previa
                </label>
              </div>
            </div>
            {vistaPrevia && (
              <div className="">
                <ButtonSave
                  loading={loading}
                  onClick={handleSave}
                  disabled={!nombre.trim() || !asunto.trim() || !mensaje.trim()}
                  className="btn-success"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Template;
