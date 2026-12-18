import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useState, useEffect } from "react";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import {
  infoEjecutivo,
} from "../../../../../services/mark/orochi/LokiServices";
import { VisitService } from "../../../../../services/visits/VisitService";
import FieldError from "../../../../../components/Formulario/FieldError";
import useZodValidation from "../../../../../hooks/useZodValidation";
import { consultaVisitasSchema } from "../../../../../schemas/formSchemas";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { useCatalogOptions } from "../../../../../hooks/useCatalogOptions";
import { filterExecutiveConsultations, getConsultationWalletOptions, minimumInformationDate } from "../../../../../utils/consultationInfo";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";
import { toast } from "sonner";

const ConsultVisitContent = () => {
  const userData = useUserStore((state) => state.user);
  const idCartera = userData?.idCartera || 1;
  const idProducto =
    userData?.idProducto ?? userData?.idproducto ?? userData?.producto ?? 1;
  const idEjecutivo =
    userData?.idEjecutivo ??
    userData?.idejecutivo ??
    userData?.ejecutivo ??
    null;

  // Estados para selects y fechas
  const [cartera, setCartera] = useState(idCartera);
  const { carteraOptions: catalogWalletOptions } = useCatalogOptions({ loadProducts: false });
  const [consultationWalletOptions, setConsultationWalletOptions] = useState([]);
  const [consulta, setConsulta] = useState("");
  const [consultasOptions, setConsultasOptions] = useState([]);
  const [desde, setDesde] = useState(new Date().toISOString().slice(0, 10));
  const [hasta, setHasta] = useState(new Date().toISOString().slice(0, 10));
  const [loadingConsultas, setLoadingConsultas] = useState(false);
  const [errorConsultas, setErrorConsultas] = useErrorToast();
  const [loadingExcel, setLoadingExcel] = useState(false);
  const [, setErrorExcel] = useErrorToast();
  const { errors, validate, clearError } = useZodValidation(consultaVisitasSchema);

  useEffect(() => {
    if (!idEjecutivo) return;
    setLoadingConsultas(true);
    setErrorConsultas(null);
    infoEjecutivo(idEjecutivo)
      .then((data) => {
        setConsultationWalletOptions(getConsultationWalletOptions(data));
        const filtered = filterExecutiveConsultations(data, {
          walletId: cartera,
          productId: idProducto,
        });
        setConsultasOptions(filtered);
      })
      .catch((cause) => {
        setErrorConsultas("No se pudieron cargar las consultas.", cause);
        setConsultasOptions([]);
        setConsultationWalletOptions([]);
      })
      .finally(() => setLoadingConsultas(false));
  }, [idEjecutivo, cartera, idProducto, setErrorConsultas]);

  const carterasOptions = catalogWalletOptions.length
    ? catalogWalletOptions.map((item) => ({ id: item.value, nombre: item.label }))
    : consultationWalletOptions;
  const minDate = minimumInformationDate(cartera);
  const maxDate = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (desde < minDate) setDesde(minDate);
    if (hasta < minDate) setHasta(minDate);
  }, [desde, hasta, minDate]);

  // Handler para exportar búsquedas a Excel/CSV
  const handleDownloadExcel = async () => {
    const parsed = validate({
      idCartera: cartera,
      idConsulta: consulta === "" ? 0 : consulta,
      fechaInicio: desde,
      fechaFin: hasta,
      complemento: false,
    });
    if (!parsed) {
      setErrorExcel("Revise los filtros marcados.");
      return;
    }
    setLoadingExcel(true);
    setErrorExcel(null);
    try {
      const response = await VisitService.consultar({
        idCartera: parsed.idCartera,
        idConsulta: parsed.idConsulta,
        fechaInicio: parsed.fechaInicio,
        fechaFin: parsed.fechaFin,
        complemento: false,
      });
      // NORI responde JSON; se exporta a .xlsx como el legacy (ExportToExcelSAX), sin alterar los textos.
      const data = response?.data instanceof Blob ? JSON.parse(await response.data.text()) : response?.data;
      if (Array.isArray(data) && data.length) {
        exportDataToXLSX(data, `consulta_visitas_${desde}_a_${hasta}`);
      } else {
        toast.info("Consulta terminada sin registros.");
      }
    } catch (err) {
      setErrorExcel("Error al obtener las búsquedas.", err);
    } finally {
      setLoadingExcel(false);
    }
  };

  return (
    <>
      <div
        className="flex flex-col items-center w-full"
      >
        {/* Row 1: Select Cartera, Select Consulta */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-4 mb-4 items-start">
          {/* Select Cartera */}
          <div className="col-span-1 sm:col-span-6">
            <FloatingSelect
              id="cartera-select-consults-visits"
              label="Cartera"
              value={String(cartera)}
              onChange={(e) => {
                setCartera(e.target.value);
                setConsulta("");
                clearError("idCartera");
              }}
              options={carterasOptions.map((item) => ({ value: String(item.id), label: item.nombre }))}
              placeholder={carterasOptions.length === 0 ? "Cargando..." : "Cartera"}
              disabled={carterasOptions.length === 0}
            />
            <FieldError id="idCartera-error" message={errors.idCartera} />
          </div>

          {/* Select Consulta */}
          <div className="col-span-1 sm:col-span-6">
            <FloatingSelect
              id="consulta-select-consult-visits"
              label="Consulta"
              value={String(consulta)}
              onChange={(e) => {
                setConsulta(e.target.value);
                clearError("idConsulta");
              }}
              options={[
                { value: "", label: "- Todas -" },
                ...consultasOptions.map((item) => ({
                  value: String(item.idConsulta),
                  label: item.NombreConsulta,
                })),
              ]}
              disabled={loadingConsultas || !!errorConsultas}
              placeholder={loadingConsultas ? "Cargando..." : errorConsultas ? "No disponible" : "Consulta"}
            />
            <FieldError id="idConsulta-error" message={errors.idConsulta} />
            {loadingConsultas && (
              <span className="text-xs text-[var(--color-text-muted)] mt-0.5 block">Cargando...</span>
            )}
          </div>
        </div>

        {/* Row 2: Desde, Hasta, Botón Guardar Excel */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          {/* Desde */}
          <div className="col-span-1 sm:col-span-4">
            <div className="relative w-full min-w-0">
              <input
                type="date"
                id="fecha-desde-consults-visits"
                className="peer p-4 block w-full bg-surface-secondary border-transparent rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-jerarquia1 focus:border-jerarquia1 focus:pt-6 focus:pb-2 not-placeholder-shown:pt-6 not-placeholder-shown:pb-2 autofill:pt-6 autofill:pb-2"
                value={desde}
                min={minDate}
                max={maxDate}
                onChange={(e) => {
                  setDesde(e.target.value);
                  clearError("fechaInicio");
                  if (e.target.value > hasta) {
                    setHasta(e.target.value);
                  }
                }}
                placeholder=" "
              />
              <label
                htmlFor="fecha-desde-consults-visits"
                className="absolute top-0 start-0 p-4 h-full truncate pointer-events-none transition ease-in-out duration-100 border border-transparent text-xs peer-focus:-translate-y-3 peer-focus:text-muted-foreground peer-[:not(:placeholder-shown)]:-translate-y-3 peer-[:not(:placeholder-shown)]:text-muted-foreground"
              >
                Desde
              </label>
              <FieldError id="fechaInicio-error" message={errors.fechaInicio} />
            </div>
          </div>

          {/* Hasta */}
          <div className="col-span-1 sm:col-span-4">
            <div className="relative w-full min-w-0">
              <input
                type="date"
                id="fecha-hasta-consults-visits"
                className="peer p-4 block w-full bg-surface-secondary border-transparent rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-jerarquia1 focus:border-jerarquia1 focus:pt-6 focus:pb-2 not-placeholder-shown:pt-6 not-placeholder-shown:pb-2 autofill:pt-6 autofill:pb-2"
                value={hasta}
                min={desde || minDate}
                max={maxDate}
                onChange={(e) => {
                  setHasta(e.target.value);
                  clearError("fechaFin");
                }}
                placeholder=" "
              />
              <label
                htmlFor="fecha-hasta-consults-visits"
                className="absolute top-0 start-0 p-4 h-full truncate pointer-events-none transition ease-in-out duration-100 border border-transparent text-xs peer-focus:-translate-y-3 peer-focus:text-muted-foreground peer-[:not(:placeholder-shown)]:-translate-y-3 peer-[:not(:placeholder-shown)]:text-muted-foreground"
              >
                Hasta
              </label>
              <FieldError id="fechaFin-error" message={errors.fechaFin} />
            </div>
          </div>

          {/* Botón Guardar Excel */}
          <div className="col-span-1 sm:col-span-4 flex items-end justify-center">
            <button
              type="button"
              className="btn-success"
              onClick={handleDownloadExcel}
              disabled={loadingExcel || !cartera}
            >
              {loadingExcel ? "Exportando..." : "Guardar Excel"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default ConsultVisitContent;
