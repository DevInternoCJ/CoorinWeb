import { obtenerMensajeError } from "../../../../utils/mensajeError";
import ModalEmptyState from "../../../../components/Modal/ModalEmptyState";
import { useErrorToast } from "../../../../hooks/useErrorToast";
import React, { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import OptionFields, { COLUMNAS_CAMPOS } from "./OptionFields";
import {
  GetScreenFields,
  SaveScreenFields,
} from "../../../../services/mark/orochi/LokiServices";
import { useUserStore } from "../../../../contextGlobal/userStore";
import SaveButton from "../../sideBar/Administration/gespa/ButtonSave";
import ToastConfirmacion from "../../../../components/Toast/ToastConfirmacion";

const EncabezadoCampos = ({ className = "grid" }) => (
  <div className={`${className} ${COLUMNAS_CAMPOS} text-xs font-semibold text-foreground`}>
    <span>#</span>
    <span>Alias</span>
    <span>Campos</span>
    <span>Formato</span>
    <span>Resaltado</span>
  </div>
);

const TableEditFields = ({
  idProducto,
  onFieldNamesChange,
}) => {
  const [editData, setEditData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useErrorToast();
  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState(null);
  const initialLoadRef = useRef(false);
  const user = useUserStore((state) => state.user);
  const idEjecutivo = user?.idEjecutivo;
  const jerarquia = user?.Jerarquía;
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!idProducto || idProducto === 0 || initialLoadRef.current) return;

    const fetchScreenFields = async () => {
      try {
        setLoading(true);
        setError(null);
        initialLoadRef.current = true;

        console.log("TableEditFields - Cargando datos por primera vez...");
        const data = await GetScreenFields(idProducto);
        // Legacy (frmCamposPantalla): siempre 18 posiciones; las que no existen se dan de alta al llenarlas.
        const porPosicion = new Map(data.map((item) => [Number(item.posición), item]));
        const transformedData = Array.from({ length: 18 }, (_, index) => {
          const item = porPosicion.get(index + 1);
          return {
            id: index + 1,
            position: index + 1,
            alias: item?.aliasCampo ?? "",
            campos: item?.nombreCampo ?? "",
            formato: item?.idFormatoCampo,
            resaltado: item?.resaltado,
            existe: Boolean(item),
          };
        });
        setEditData(transformedData);
      } catch (err) {
        console.error("Error fetching screen fields:", err);
        setError("Error al cargar los campos de pantalla", err);
        initialLoadRef.current = false;
      } finally {
        setLoading(false);
      }
    };
    fetchScreenFields();
  }, [idProducto, setError]);

  useEffect(() => {
    if (editData.length === 0 || !onFieldNamesChange) return;

    const currentFieldNames = editData
      .map((item) => item.campos)
      .filter(Boolean);

    const currentAliasNames = editData
      .map((item) => item.alias)
      .filter(Boolean);

    if (currentFieldNames.length > 0) {
      console.log(
        "TableEditFields - Enviando data estructurada (alias/campos):",
        currentAliasNames.length,
      );
      onFieldNamesChange({
        fieldNames: currentFieldNames,
        aliasNames: currentAliasNames,
      });
    }
  }, [editData, onFieldNamesChange]);

  const handleEditField = (index, field, value) => {
    const newEditData = editData.map((item, i) =>
      i === index ? { ...item, [field]: value } : item,
    );

    if (field === "alias") {
      setEditData(newEditData);
    } else {
      setEditData(newEditData);
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setSaveResult(null);
    setConfirming(false);
    // Existentes → UPDATE (editar: true); nuevas con contenido → INSERT (editar: false); vacías se omiten.
    const campos = editData
      .filter((item) => item.existe || String(item.campos ?? "").trim() || String(item.alias ?? "").trim())
      .map((item) => ({
        posicion: item.position,
        alias: item.alias,
        nombreCampo: item.campos,
        formatoCampo: Number(item.formato) || 1,
        resaltado: Number(item.resaltado) || 0,
        editar: Boolean(item.existe),
      }));

    const payload = {
      idProducto,
      idEjecutivo,
      jerarquia,
      campos,
    };

    console.log("TableEditFields - Payload para guardar:", payload);

    try {
      await SaveScreenFields(payload);
      setEditData((rows) => rows.map((row) => (
        campos.some((campo) => campo.posicion === row.position) ? { ...row, existe: true } : row
      )));
      setSaveResult("Guardado correctamente");
      toast.success("Cambios guardados correctamente", {
        description: "Los campos de pantalla se han actualizado",
        duration: 3000,
      });
    } catch (error) {
      console.error("Error al guardar:", error);
      setSaveResult("Error al guardar");
      toast.error("Error al guardar", {
        description: obtenerMensajeError(error, "No se pudieron guardar los cambios"),
        duration: 4000,
      });
    } finally {
      setSaving(false);
    }
  };
  const handleSaveClick = () => {
    setConfirming(true);

    toast.custom(
      (t) => (
        <ToastConfirmacion mensaje="¿Está seguro de guardar los cambios?">
          <SaveButton
            onClick={() => {
              toast.dismiss(t);
              setConfirming(false);
              toast.info("Guardado cancelado");
            }}
            className="btn-danger hover:bg-red-600"
          >
            Cancelar
          </SaveButton>
          <SaveButton
            onClick={() => {
              toast.dismiss(t);
              toast.promise(
                new Promise((resolve, reject) => {
                  handleSaveAll().then(resolve).catch(reject);
                }),
                {
                  loading: "Guardando cambios...",
                  success: "Cambios guardados correctamente",
                  error: "Error al guardar los cambios",
                },
              );
            }}
            className="btn-success hover:bg-green-600"
          >
            Confirmar
          </SaveButton>
        </ToastConfirmacion>
      ),
      {
        duration: Infinity,
        position: "top-center",
        onDismiss: () => setConfirming(false),
        onAutoClose: () => setConfirming(false),
      },
    );
  };

  if (loading) {
    return (
      <div className="bg-surface p-6 rounded-lg border border-border shadow-sm">
        <div className="flex justify-center items-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <span className="ml-3 text-muted-foreground">Cargando campos...</span>
        </div>
      </div>
    );
  }

  if (error) return <ModalEmptyState>No se pudo cargar la información. Intenta de nuevo.</ModalEmptyState>;

  return (
    <div className="flex max-h-96 shrink-0 flex-col rounded-lg bg-[var(--color-border)] shadow-sm lg:max-h-none lg:min-h-24 lg:shrink">
      <div className="flex shrink-0 items-center justify-between gap-3 px-3 py-1">
        <h3 className="text-sm font-bold text-jerarquia3">Posiciones</h3>
        <div className="flex items-center gap-3">
          {saveResult && (
            <span
              className={`text-sm font-medium ${
                saveResult === "Guardado correctamente"
                  ? "text-green-600"
                  : "text-red-600"
              }`}
            >
              {saveResult}
            </span>
          )}
          <SaveButton
            onClick={handleSaveClick}
            loading={saving}
            disabled={editData.length === 0 || saving || confirming}
            size="small"
            variant="primary"
            className="btn-success !px-3 !py-1"
          />
        </div>
      </div>

      <div className="scrollbar-gray min-h-0 flex-1 overflow-auto rounded-b-lg pb-1.5">
        {/* En escritorio, dos columnas de nueve: las 18 posiciones quedan a la vista para soltar campos. */}
        <div className="sticky top-0 z-10 grid grid-cols-1 gap-x-4 bg-[var(--color-surface-sidebar)] px-3 py-0.5 lg:grid-cols-2">
          <EncabezadoCampos />
          <EncabezadoCampos className="hidden lg:grid" />
        </div>
        <div className="grid grid-cols-1 gap-x-4 gap-y-1 px-3 pt-1 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-9">
          {editData.map((item, idx) => (
            <OptionFields
              key={item.id}
              data={item}
              onEdit={(field, value) => handleEditField(idx, field, value)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default TableEditFields;
