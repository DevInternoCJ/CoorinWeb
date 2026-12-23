import React, { useState } from "react";
import { toast } from "sonner";
import { useCampoActivoStore } from "../../screenFields/campoActivoStore";
import { CLASE_COLOR } from "./ScriptsUtils";
import ToastConfirmacion from "../../../../../components/Toast/ToastConfirmacion";

export const ScriptHeader = ({ scriptOptions, selectedScript, onWalletChange, SelectWallet }) => {
  const WalletComponent = SelectWallet;
  return (
    <div className="sm:col-span-2">
      <WalletComponent
        id="scripts-script"
        options={scriptOptions}
        label="Selecciona un script"
        onChange={onWalletChange}
        value={selectedScript?.idScript.toString() || ""}
      />
    </div>
  );
};

const CLASE_INPUT = "w-full rounded-md border border-border bg-surface-secondary px-2 py-1 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-jerarquia2";

export const ScriptInputs = ({ editedData, onInputChange }) => (
  <>
    <input
      type="text"
      value={editedData.nombre}
      onChange={(e) => onInputChange("nombre", e.target.value)}
      className={CLASE_INPUT}
      aria-label="Nombre del script"
      placeholder="Nombre del script"
    />
    <input
      type="text"
      value={editedData.descripcion}
      onChange={(e) => onInputChange("descripcion", e.target.value)}
      className={CLASE_INPUT}
      aria-label="Descripción del script"
      placeholder="Descripción del script"
    />
  </>
);

const CLASE_FORMATO = "inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-border bg-surface-secondary px-1.5 text-sm font-bold text-foreground transition-colors duration-150 hover:border-jerarquia2 hover:bg-jerarquia2/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2";

export const FormatToolbar = ({ onInsertFormat, onCleanFormat, IconClean }) => {
  const CleanIcon = IconClean;
  return (
    <div className="flex gap-1.5">
      <button type="button" className={CLASE_FORMATO} title="Agregar / Quitar resaltado" aria-label="Agregar o quitar resaltado" onClick={() => onInsertFormat("*")}>
        N
      </button>
      <button type="button" className={CLASE_FORMATO} title="Agregar / Quitar color" aria-label="Agregar o quitar color" onClick={() => onInsertFormat("&")}>
        <span className={CLASE_COLOR}>C</span>
      </button>
      <button type="button" className={CLASE_FORMATO} title="Deshacer cambios" aria-label="Deshacer cambios" onClick={onCleanFormat}>
        <CleanIcon />
      </button>
    </div>
  );
};

export const PreviewControls = ({ 
  showPreview, 
  onTogglePreview, 
  onSave, 
  onClearScript, 
  ButtonSave,
  isConfirming,
  toast
}) => {
  const SaveButton = ButtonSave;
  const handleSaveClick = () => {
    toast.custom((t) => (
      <ToastConfirmacion mensaje="¿Está seguro de guardar los cambios?">
        <SaveButton
          onClick={() => {
            toast.dismiss(t);
            toast.info("Guardado cancelado");
          }}
          className="btn-danger hover:bg-red-600"
        >
          Cancelar
        </SaveButton>
        <ButtonSave
          onClick={() => {
            toast.dismiss(t);
            toast.promise(
              onSave(),
              {
                loading: "Guardando script...",
                success: "Script guardado correctamente",
                error: "Error al guardar el script",
              }
            );
          }}
          className="btn-success hover:bg-green-600"
        >
          Confirmar
        </ButtonSave>
      </ToastConfirmacion>
    ), {
      duration: Infinity,
      position: "top-center",
    });
  };

  const handleClearClick = () => {
    toast.custom((t) => (
      <ToastConfirmacion tono="error" mensaje="¿Está seguro de borrar el script?">
        <ButtonSave
          onClick={() => {
            toast.dismiss(t);
            toast.info("Operación cancelada");
          }}
          className="btn-secondary hover:bg-surface-secondary"
        >
          Cancelar
        </ButtonSave>
        <ButtonSave
          onClick={() => {
            toast.dismiss(t);
            toast.promise(
              new Promise((resolve) => {
                onClearScript();
                resolve();
              }),
              {
                loading: "Borrando script...",
                success: "Script borrado correctamente",
                error: "Error al borrar el script",
              }
            );
          }}
          className="btn-danger hover:bg-red-600"
        >
          Confirmar
        </ButtonSave>
      </ToastConfirmacion>
    ), {
      duration: Infinity,
      position: "top-center",
    });
  };

  return (
    <div className={`ml-auto flex items-center gap-3`}>
      <div className="flex items-center">
        <input 
          type="checkbox" 
          id="vista-previa" 
          className="size-4 cursor-pointer accent-[var(--color-jerarquia2)]" 
          checked={showPreview} 
          onChange={(e) => onTogglePreview(e.target.checked)} 
          disabled={isConfirming}
        />
        <label 
          htmlFor="vista-previa" 
          className={`ml-1 cursor-pointer text-sm text-foreground ${isConfirming ? 'opacity-50' : ''}`}
        >
          Vista Previa
        </label>
      </div>
      {showPreview ? (
        <div className="flex gap-2">
          <ButtonSave 
            onClick={handleSaveClick} 
            className="btn-success"
            disabled={isConfirming}
          />
        </div>
      ) : (
        <button 
          onClick={handleClearClick} 
          className="flex btn-danger"
          disabled={isConfirming}
        >
          Borrar
        </button>
      )}
    </div>
  );
};

export const ScriptEditorToolbar = ({ 
  showPreview, 
  onInsertFormat, 
  onCleanFormat, 
  onTogglePreview, 
  onSave, 
  onClearScript,
  IconClean,
  ButtonSave,
  isConfirming,
}) => (
  <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
    {!showPreview && (
      <FormatToolbar 
        onInsertFormat={onInsertFormat} 
        onCleanFormat={onCleanFormat}
        IconClean={IconClean}
      />
    )}
    <PreviewControls 
      showPreview={showPreview}
      onTogglePreview={onTogglePreview}
      onSave={onSave}
      onClearScript={onClearScript}
      ButtonSave={ButtonSave}
      isConfirming={isConfirming}
      toast={toast}
    />
  </div>
);

// Punto del texto que queda bajo el puntero al soltar un campo.
const puntoBajoPuntero = ({ clientX, clientY }) => {
  if (document.caretRangeFromPoint) return document.caretRangeFromPoint(clientX, clientY);
  const posicion = document.caretPositionFromPoint?.(clientX, clientY);
  if (!posicion) return null;
  const range = document.createRange();
  range.setStart(posicion.offsetNode, posicion.offset);
  return range;
};

export const ScriptTextEditor = ({
  editableRef,
  showPreview,
  onEditorChange,
  onFocus,
  onBlur,
  onInsertarCampo,
}) => {
  const { campo, arrastrando, soltar } = useCampoActivoStore();
  const [encima, setEncima] = useState(false);

  let estado = "border-border bg-surface-secondary";
  if (campo && encima) estado = "border-solid border-jerarquia2 bg-jerarquia2/20 ring-2 ring-jerarquia2";
  else if (campo && !showPreview) estado = "border-dashed border-jerarquia2 bg-jerarquia2/10";

  return (
    <div
      ref={editableRef}
      role="textbox"
      aria-multiline="true"
      aria-label="Texto del script"
      aria-readonly={showPreview}
      // Solo texto: conserva los saltos de línea y evita pegar estilos de otras aplicaciones.
      contentEditable={showPreview ? false : "plaintext-only"}
      suppressContentEditableWarning
      onInput={onEditorChange}
      onFocus={onFocus}
      onBlur={onBlur}
      onClick={() => {
        if (!campo || arrastrando) return;
        const seleccion = window.getSelection();
        onInsertarCampo(campo, seleccion.rangeCount ? seleccion.getRangeAt(0) : null);
        soltar();
      }}
      onDragOver={(e) => {
        if (!campo) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = showPreview ? "none" : "copy";
        if (!showPreview) setEncima(true);
      }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => {
        setEncima(false);
        if (!campo) return;
        e.preventDefault();
        onInsertarCampo(campo, puntoBajoPuntero(e));
        soltar();
      }}
      className={`scrollbar-gray min-h-60 w-full flex-1 overflow-auto rounded-lg border px-3 py-2 text-sm leading-6 text-foreground outline-none transition-[background-color,border-color,box-shadow] duration-150 lg:min-h-0 ${estado} ${
        showPreview ? "cursor-default" : "focus:ring-2 focus:ring-jerarquia2"
      } ${campo && !showPreview ? "cursor-copy" : ""}`}
      style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
    />
  );
};

export const EmptyState = ({ scriptOptions }) => (
  scriptOptions.length === 0 && (
    <div className="text-center py-8 text-muted-foreground text-sm bg-surface-secondary rounded-lg mt-4">
      <p>No hay scripts disponibles.</p>
    </div>
  )
  );
