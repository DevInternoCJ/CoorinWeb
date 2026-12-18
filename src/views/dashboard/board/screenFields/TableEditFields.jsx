import { obtenerMensajeError } from "../../../../utils/mensajeError";
import ModalEmptyState from "../../../../components/Modal/ModalEmptyState";
import { useErrorToast } from "../../../../hooks/useErrorToast";
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { toast } from "sonner";
import OptionFields from "./OptionFields";
import {
  GetScreenFields,
  SaveScreenFields,
} from "../../../../services/mark/orochi/LokiServices";
import { useUserStore } from "../../../../contextGlobal/userStore";
import SaveButton from "../../sideBar/Administration/gespa/ButtonSave";

const TableEditFields = ({
  idProducto,
  selectedRowData,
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

  const extractBracketFields = useCallback((text) => {
    if (!text) return [];
    const regex = /\[(.*?)\]/g;
    const matches = [];
    let match;
    while ((match = regex.exec(text)) !== null) {
      matches.push(match[1]);
    }
    return matches;
  }, []);

  const getFieldValueFromRow = useCallback(
    (fieldName) => {
      if (!selectedRowData || !fieldName) return "";
      const key = Object.keys(selectedRowData).find(
        (k) => k.toLowerCase() === fieldName.toLowerCase(),
      );
      return key ? selectedRowData[key] : "";
    },
    [selectedRowData],
  );

  // Legacy (frmCamposPantalla): la fila de muestra solo pinta una vista previa;
  // la definición con [Campo] es lo que se guarda y nunca se sobrescribe.
  const vistaPrevia = useMemo(() => {
    if (!selectedRowData) return [];
    return editData.map((item) => {
      let texto = item.campos ?? "";
      extractBracketFields(texto).forEach((field) => {
        const value = getFieldValueFromRow(field);
        if (value !== "" && value !== "NULL" && value != null) {
          texto = texto.replace(`[${field}]`, value);
        }
      });
      return { id: item.id, alias: item.alias, texto };
    });
  }, [selectedRowData, editData, extractBracketFields, getFieldValueFromRow]);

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
        formatoCampo: item.formato,
        resaltado: typeof item.resaltado === "number" ? item.resaltado : 1,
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
        <div className="bg-[var(--color-surface-modal)] text-amber-700 px-4 py-3 rounded-lg shadow-lg flex flex-col gap-3 w-80">
          <span className="font-medium text-sm">
            ¿Está seguro de guardar los cambios?
          </span>
          <div className="flex justify-end gap-2">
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
          </div>
        </div>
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
    <div className="bg-[var(--color-border)] rounded-lg shadow-sm max-h-75 overflow-auto">
      <div className="bg-[var(--color-surface-sidebar)] sticky top-0  rounded-t-lg grid grid-cols-12 gap-3 mb-4 py-2 px-3 font-semibold text-white text-sm">
        <div className="col-span-1 w-full">Position</div>
        <div className="col-span-3 w-full">Alias</div>
        <div className="col-span-4 w-full">Campos</div>
        <div className="col-span-2 w-full">Formato Campo</div>
        <div className="col-span-2 w-full">Resaltado</div>
      </div>

      {selectedRowData && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-md">
          <p className="text-sm text-green-800">
            <strong>Vista previa con la fila seleccionada</strong>
          </p>
          <ul className="mt-2 space-y-1 text-sm text-green-900">
            {vistaPrevia.map((linea) => (
              <li key={linea.id} className="[overflow-wrap:anywhere]">{linea.texto}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        {editData.map((item, idx) => (
          <OptionFields
            key={item.id}
            data={item}
            onEdit={(field, value) => handleEditField(idx, field, value)}
          />
        ))}
      </div>

      {editData.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No hay campos de pantalla disponibles para los parámetros
          especificados
        </div>
      )}

      <div className="flex justify-end my-3 mr-3 sticky bottom-0 py-2">
        <SaveButton
          onClick={handleSaveClick}
          loading={saving}
          disabled={editData.length === 0 || saving || confirming} // 👈 agregado
          size="medium"
          variant="primary"
          className="btn-success"
        />
        {saveResult && (
          <span
            className={`ml-3 text-sm font-medium ${
              saveResult === "Guardado correctamente"
                ? "text-green-600"
                : "text-red-600"
            }`}
          >
            {saveResult}
          </span>
        )}
      </div>
    </div>
  );
};

export default TableEditFields;
