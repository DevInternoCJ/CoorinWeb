// useCommentsLogic.js
import { notificarError } from "../../../../../utils/avisarError";
import { useErrorToast } from "../../../../../hooks/useErrorToast";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { UpdateComments } from "../../../../../services/mark/orochi/LokiServices";
import CatalogService from "../../../../../services/catalogs/CatalogService";
import { confirmedCatalogFilters } from "../../../../../schemas/formSchemas";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { ACTIVE_SERVER } from "../../../../../config/backend";
import { VisitService } from "../../../../../services/visits/VisitService";

// Igual que validaComentario del legacy: un tramo con 10 o más dígitos se guarda como " XXXX-<últimos 4> ".
const TRAMO_TELEFONO = /[\d\s+!/\\$*#%&()=?¡_<>{}-]+/g;
export const ocultarTelefonos = (texto) =>
  String(texto ?? "").replace(TRAMO_TELEFONO, (tramo) => {
    const digitos = tramo.replace(/\D/g, "");
    return digitos.length >= 10 ? ` XXXX-${digitos.slice(-4)} ` : tramo;
  });

const VIEW_TYPES = Object.freeze({ ADD: "add", LIST: "list", FILE: "file" });

export { VIEW_TYPES };

export const useViewManager = (initial = null) => {
  const [activeView, setActiveView] = useState(initial);
  const toggleView = useCallback((view) => {
    setActiveView((prev) => (prev === view ? null : view));
  }, []);
  return { activeView, toggleView };
};

export const useCommentForm = (initial = {}) => {
  const [selectedWallet, setSelectedWallet] = useState(initial.wallet ?? "");
  const [searchValue, setSearchValue] = useState(initial.search ?? "");
  const [commentText, setCommentText] = useState(initial.comment ?? "");
  const [selectedSituation, setSelectedSituation] = useState(initial.situation ?? "");

  const resetForm = useCallback(() => {
    setSelectedWallet("");
    setSearchValue("");
    setCommentText("");
    setSelectedSituation("");
  }, []);

  const getFormData = useCallback(
    () => ({
      wallet: selectedWallet,
      search: searchValue,
      comment: commentText,
      situation: selectedSituation,
    }),
    [selectedWallet, searchValue, commentText, selectedSituation]
  );

  return {
    selectedWallet,
    setSelectedWallet,
    searchValue,
    setSearchValue,
    commentText,
    setCommentText,
    selectedSituation,
    setSelectedSituation,
    resetForm,
    getFormData,
  };
};

export const useSituationCatalog = () => {
  const [situationOptions, setSituationOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useErrorToast();

  useEffect(() => {
    let mounted = true;
    const fetchCatalog = async () => {
      try {
        setLoading(true);
        // Legacy: ValoresDelCatálogo(2, 3101) sin 1031 (Reactivada) ni 1032 (Nueva).
        const { idCatalogo, nivel, excludeValues } = confirmedCatalogFilters.situacionesComentarios;
        const valores = await CatalogService.getValoresRelacionados(idCatalogo, nivel);
        const formatted = valores
          .filter((item) => !excludeValues.includes(Number(item.idValor)))
          .map((item) => ({ value: String(item.idValor), label: item.valor }));

        if (mounted) {
          setSituationOptions(formatted);
          setError(null);
        }
      } catch (err) {
        console.error("Error al cargar catálogo:", err);
        if (mounted) {
          setError("No se pudieron cargar las situaciones.", err);
          setSituationOptions([]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchCatalog();

    return () => {
      mounted = false;
    };
  }, [setError]);

  return { situationOptions, loading, error };
};

/**
 * Hook para guardar comentarios normales (sin archivo)
 */
export const useSaveComment = ({ 
  form,
  idCartera: carteraElegida,
  situationOptions, 
  onSaveComment, 
  changeSituationActive = false,
} = {}) => {
  const user = useUserStore((state) => state.user);
  const idEjecutivo = user?.idEjecutivo;
  const idCartera = Number(user?.idCartera || carteraElegida || 0);

  const handleSave = useCallback(async (opts = {}) => {
    const text = String(form.commentText || "").trim();

    console.log("handleSave invoked - commentText (trimmed):", text, {
      raw: form.commentText,
      length: text.length,
      selectedSituation: form.selectedSituation,
      searchValue: form.searchValue,
    });

    // Legacy: el comentario no puede ir vacío; los 10 caracteres solo se piden al cambiar situación.
    if (!opts.allowEmpty && !text) {
      toast.error("Escriba un comentario.");
      const ta = document.getElementById("comment-textarea");
      if (ta) ta.focus();
      return false;
    }
    if (!opts.allowEmpty && changeSituationActive && text.length < 10) {
      toast.error(`El comentario debe tener al menos 10 caracteres (actual: ${text.length}).`);
      const ta = document.getElementById("comment-textarea");
      if (ta) ta.focus();
      return false;
    }

    if (idCartera <= 0) {
      toast.error("Seleccione la cartera.");
      return false;
    }

    const selectedId = form.selectedSituation || null;

    // Validar la situación solo si el checkbox "Cambiar situacion" está activo
    if (changeSituationActive) {
      const isValidSituation = situationOptions.some(
        (opt) => String(opt.value) === String(selectedId),
      );

      if (!selectedId) {
        toast.error("Seleccione la nueva situación.");
        return false;
      }
      if (!isValidSituation) {
        toast.error("La situación seleccionada no es válida.");
        return false;
      }
    }

    const payload = {
      situacion: changeSituationActive ? 1 : 0,
      idSituacion: changeSituationActive
        ? (selectedId ? (isNaN(Number(selectedId)) ? selectedId : Number(selectedId)) : null)
        : 0,
      idCartera: idCartera || null,
      idCuenta: String(form.searchValue || "").trim() || null,
      comentario: ocultarTelefonos(form.commentText) || null,
      idEjecutivo: idEjecutivo || null,
      // /Comentarios/modificar rechaza con 400 si falta "servidor" antes de tomarlo del JWT;
      // el backend lo reemplaza por el claim, así que no se puede suplantar.
      servidor: ACTIVE_SERVER,
    };

    try {
      let resp;
      if (String(form.selectedWallet).toLowerCase() === "expediente") {
        const accountResponse = await VisitService.buscarCuenta({
          idCartera,
          cuentaOrExpediente: String(form.searchValue || "").trim(),
          esExpediente: true,
        });
        const account = accountResponse?.Cuenta ?? accountResponse?.cuenta ?? accountResponse;
        const resolvedAccountId = account?.IdCuenta ?? account?.idCuenta;
        if (!resolvedAccountId) throw new Error("No se encontró una cuenta asociada al expediente.");
        resp = await UpdateComments({ ...payload, idCuenta: String(resolvedAccountId) });
        toast.success("Comentario insertado correctamente (expediente)");
      } else {
        resp = await UpdateComments(payload);
        toast.success("Comentario actualizado correctamente");
      }

      if (onSaveComment) onSaveComment(form, resp);
      form.resetForm();
      return resp ?? true;
    } catch (err) {
      console.error(" Error guardando comentario:", err, err?.response?.data);
      
      notificarError("No se pudo guardar el comentario.", err);
      return false;
    }
  }, [
    form,
    situationOptions,
    onSaveComment,
    idCartera,
    idEjecutivo,
    changeSituationActive,
  ]);

  return { handleSave };
};

