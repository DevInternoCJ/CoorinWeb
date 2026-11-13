import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import ConsultationService from "../../../../../services/consultations/ConsultationService";
import { campainghInCharge } from "../../../../../services/mark/orochi/LokiServices";

const asRows = (value) => Array.isArray(value)
  ? value
  : value?.campanias ?? value?.Campanias ?? value?.campañas ?? value?.Campañas ?? value?.datos ?? value?.Datos ?? [];

const campaignOption = (campaign) => ({
  value: String(campaign?.idCampania ?? campaign?.IdCampania ?? campaign?.idCampaña ?? campaign?.IdCampaña ?? campaign?.id ?? campaign?.Id ?? ""),
  label: String(campaign?.nombreCampania ?? campaign?.NombreCampania ?? campaign?.campania ?? campaign?.Campania ?? campaign?.campaña ?? campaign?.Campaña ?? campaign?.nombre ?? campaign?.Nombre ?? "").trim(),
});

const ModalSeleccionCampania = ({ open, onClose, onCargar, criterios = {} }) => {
  const user = useUserStore((state) => state.user);
  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaign, setSelectedCampaign] = useState("");
  const [includeAccount, setIncludeAccount] = useState(true);
  const [includeUser, setIncludeUser] = useState(false);
  const [includePhone, setIncludePhone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const campaignOptions = useMemo(() => campaigns.map(campaignOption).filter((option) => option.value && option.label), [campaigns]);
  const criteriaIdCartera = Number(criterios.idCartera ?? criterios.IdCartera ?? 0);
  const criteriaIdProducto = Number(criterios.idProducto ?? criterios.IdProducto ?? 0);

  useEffect(() => {
    if (!open) return undefined;
    const idCartera = criteriaIdCartera;
    const idProducto = criteriaIdProducto;
    const idEncargado = Number(user?.idEjecutivo ?? user?.IdEjecutivo ?? user?.id ?? 0);
    if (!idCartera || !idEncargado) {
      setCampaigns([]);
      toast.warning("Selecciona una cartera e inicia sesión para cargar campañas");
      return undefined;
    }

    let active = true;
    setLoading(true);
    campainghInCharge({ idEncargado, idCartera, idProducto })
      .then((response) => {
        if (!active) return;
        const rows = asRows(response);
        setCampaigns(rows);
        const first = rows.map(campaignOption).find((option) => option.value)?.value ?? "";
        setSelectedCampaign(first);
      })
      .catch((error) => {
        if (active) {
          setCampaigns([]);
          setSelectedCampaign("");
          toast.error(error?.response?.data?.error ?? "No se pudieron cargar las campañas disponibles");
        }
      })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [open, criteriaIdCartera, criteriaIdProducto, user?.idEjecutivo, user?.IdEjecutivo, user?.id]);

  const handleLoad = async () => {
    if (!selectedCampaign) return toast.warning("Selecciona la campaña de destino");
    setSubmitting(true);
    try {
      const payload = {
        IdCampania: Number(selectedCampaign),
        IdConsulta: Number(criterios.idConsulta ?? criterios.IdConsulta) > 0 ? Number(criterios.idConsulta ?? criterios.IdConsulta) : null,
        IdCartera: Number(criterios.idCartera ?? criterios.IdCartera),
        IdProducto: Number(criterios.idProducto ?? criterios.IdProducto ?? 0),
        DesdeFecha: criterios.desdeFecha ?? criterios.DesdeFecha ?? null,
        IncluirCuenta: includeAccount,
        IncluirUsuario: includeUser,
        IncluirTelefono: includePhone,
        Parametros: criterios.parametros ?? criterios.parametrosExtra ?? criterios.Parametros ?? [],
        Agrupar: criterios.agrupar ?? criterios.agruparExtra ?? criterios.Agrupar ?? [],
      };
      const response = await ConsultationService.cargarFilasTrabajo(payload);
      toast.success(typeof response === "string" ? response : response?.mensaje ?? response?.Mensaje ?? "Las filas se agregaron a la campaña");
      onCargar?.(response);
      onClose?.();
    } catch (error) {
      toast.error(error?.response?.data?.error ?? error?.response?.data ?? error?.message ?? "No fue posible cargar la fila de trabajo");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <GlobalModal isOpen={open} onClose={onClose} title="Carga filas a campaña" mode="content" showHeader={false} showCloseButton={false}>
      <div className="modal-container modal-stable-size flex h-[min(72dvh,36rem)] w-[min(92vw,42rem)] flex-col gap-4 overflow-hidden rounded-xl border border-border bg-layer p-4 text-foreground shadow-2xl sm:p-5">
        <header className="flex shrink-0 items-center justify-between border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-jerarquia3">Carga filas de trabajo a campaña</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="inline-flex size-8 items-center justify-center rounded-lg text-xl text-muted-foreground transition hover:bg-surface-secondary hover:text-destructive focus:outline-none focus:ring-2 focus:ring-jerarquia2">×</button>
        </header>

        <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <FloatingSelect id="consulta-campania-destino" label="Campaña" value={selectedCampaign} onChange={(event) => setSelectedCampaign(event.target.value)} disabled={loading || submitting} options={campaignOptions} />
          <p className="self-center text-xs text-muted-foreground">Las campañas disponibles corresponden a la cartera y producto seleccionados.</p>
        </div>

        <fieldset className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-surface p-3">
          <legend className="px-1 text-sm font-medium text-foreground">Campos a incluir</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[["cuenta", "Cuenta", includeAccount, setIncludeAccount], ["usuario", "Usuario", includeUser, setIncludeUser], ["telefono", "Teléfono", includePhone, setIncludePhone]].map(([id, label, checked, setChecked]) => (
              <label key={id} className="flex items-center gap-2 rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm">
                <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} className="size-4 accent-[var(--color-primary)]" />
                <span>{label}</span>
              </label>
            ))}
          </div>
          {loading && <p className="mt-4 text-sm text-muted-foreground" role="status">Cargando campañas…</p>}
          {!loading && campaignOptions.length === 0 && <p className="mt-4 text-sm text-muted-foreground">No hay campañas disponibles para esta cartera.</p>}
        </fieldset>

        <footer className="flex shrink-0 flex-col-reverse items-center justify-between gap-3 border-t border-border pt-3 sm:flex-row">
          <p className="text-xs text-muted-foreground">Selecciona el destino y los campos que deseas agregar.</p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} disabled={submitting} className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">Cancelar</button>
            <button type="button" onClick={handleLoad} disabled={loading || submitting || !campaignOptions.length || !selectedCampaign} className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50">{submitting ? "Cargando…" : "Cargar"}</button>
          </div>
        </footer>
      </div>
    </GlobalModal>
  );
};

export default ModalSeleccionCampania;
