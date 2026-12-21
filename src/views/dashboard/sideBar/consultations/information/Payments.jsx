import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useState, useEffect } from "react";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import {
  infoEjecutivo,
  getPaymentsInformation,
} from "../../../../../services/mark/orochi/LokiServices";
import { Toaster, toast } from "sonner";
import { exportFromAPIResponse } from "../../../../../utils/ExcelExporter";
import useCatalogOptions from "../../../../../hooks/useCatalogOptions";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { filterExecutiveConsultations } from "../../../../../utils/consultationInfo";

const localDateIso = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const minimumDateForWallet = (walletId) => {
  if (Number(walletId) === 1) return "2016-01-01";
  const date = new Date();
  date.setFullYear(date.getFullYear() - 1);
  date.setDate(1);
  return localDateIso(date);
};

const PaymentsContent = ({
  headerControlsActive = false,
  queryService = getPaymentsInformation,
  reportName = "Pagos",
  exportPrefix = "pagos",
  requiresHierarchy = false,
}) => {
  const userData = useUserStore((state) => state.user);
  const idCartera = userData?.idCartera || 0;
  const idProducto = userData?.idProducto ?? 0;
  const jerarquia = userData?.Jerarquía ?? 0;
  const idEjecutivo = userData?.idEjecutivo ?? null;
  const accessDenied = requiresHierarchy && Number(jerarquia) < 2;

  // El valor mostrado en el dropdown es idCartera
  const [cartera, setCartera] = useState(() => {
    const saved = localStorage.getItem("selectedCartera");
    // Legacy: si el ejecutivo tiene cartera asignada se usa esa y no se puede cambiar.
    if (idCartera) return idCartera;
    return saved ? parseInt(saved, 10) : idCartera;
  });
  const { carteraOptions: carterasOptions } = useCatalogOptions();
  const [consulta, setConsulta] = useState("");
  const [desde, setDesde] = useState(localDateIso());
  const [hasta, setHasta] = useState(localDateIso());
  const [consultasOptions, setConsultasOptions] = useState([]);
  const [loadingConsultas, setLoadingConsultas] = useState(false);
  const [errorConsultas, setErrorConsultas] = useErrorToast();
  const [loadingExcel, setLoadingExcel] = useState(false);
  const [, setErrorExcel] = useState(null);
  const [, setConsultaSinRegistros] = useState(false);
  const [abortController, setAbortController] = useState(null);

  const minDate = minimumDateForWallet(cartera);
  const maxDate = localDateIso();

  useEffect(() => {
    if (desde < minDate) setDesde(minDate);
    if (hasta < minDate) setHasta(minDate);
  }, [desde, hasta, minDate]);

  useEffect(() => {
    localStorage.setItem("selectedCartera", cartera);
  }, [cartera]);

  useEffect(() => {
    if (!idEjecutivo) return;
    setLoadingConsultas(true);
    setErrorConsultas(null);
    infoEjecutivo(idEjecutivo)
      .then((data) => {
        console.log("Respuesta infoEjecutivo:", data);
        const filtered = filterExecutiveConsultations(data, {
          walletId: cartera,
          productId: idProducto,
        });
        console.log("Consultas filtradas:", filtered);
        setConsultasOptions(filtered);
      })
      .catch((cause) => {
        // NORI responde 404 cuando el ejecutivo no tiene consultas guardadas: no es un error.
        if (cause?.response?.status === 404) {
          setConsultasOptions([]);
          return;
        }
        setErrorConsultas("No se pudieron cargar las consultas.", cause);
        setConsultasOptions([]);
        console.error("Error en infoEjecutivo:", cause);
      })
      .finally(() => setLoadingConsultas(false));
  }, [cartera, idProducto, idEjecutivo, setErrorConsultas]);

  // Función para consumir el endpoint y descargar el Excel usando ExcelExporter
  const handleDownloadExcel = async () => {
    if (accessDenied) {
      toast.warning(`${reportName} requiere jerarquía 2 o superior.`);
      return;
    }
    setLoadingExcel(true);
    setErrorExcel(null);
    const toastId = toast.loading(`Exportando ${reportName.toLowerCase()}...`);
    const controller = new AbortController();
    setAbortController(controller);
    try {
      const idConsultaFinal = consulta === "" ? "0" : consulta;
      const params = {
        idCartera: cartera,
        idConsulta: idConsultaFinal,
        idProducto,
        desde,
        hasta,
        jerarquia,
      };
      const response = await queryService(params, {
        signal: controller.signal,
      });

      const result = await exportFromAPIResponse(
        response,
        `${exportPrefix}_${desde}_a_${hasta}`,
        {
          consultaName: reportName,
          accountFields: ["cuenta"],
          dateFields: ["fechapago", "fechaPago"],
          currencyFields: ["montopago", "montoPago"],
          showToast: true,
          successMessage:
            `Archivo de ${reportName.toLowerCase()} descargado correctamente. Ábrelo en Excel para visualizarlo.`,
        },
      );

      if (result) {
        toast.success(
          `Archivo de ${reportName.toLowerCase()} descargado correctamente. Ábrelo en Excel para visualizarlo.`,
        );
      } else {
        setConsultaSinRegistros(true);
        toast.warning("Consulta terminada sin registros");
      }
    } catch (err) {
      if (err.name === "AbortError") {
        console.log("Petición cancelada");
        return;
      }
      const status = err?.response?.status;
      if (status === 404) {
        setConsultaSinRegistros(true);
        setErrorExcel(null);
        toast.warning("Consulta terminada sin registros");
        toast.warning(
          "Su consulta no cuenta con registros en la fecha especificada",
          {
            duration: 4000,
          },
        );
      } else {
        setConsultaSinRegistros(false);
        setErrorExcel(`Error al obtener ${reportName.toLowerCase()}.`);
        toast.error(`No se pudo descargar el archivo de ${reportName.toLowerCase()}.`);
      }
    } finally {
      setLoadingExcel(false);
      setAbortController(null);
      toast.dismiss(toastId);
    }
  };

  // Cancelar petición al desmontar el componente
  useEffect(() => {
    return () => {
      if (abortController) {
        toast.warning("Petición cancelada al cerrar el modal.");
        abortController.abort();
      }
    };
  }, [abortController]);

  return (
    <div
      className="w-full flex flex-col items-center"
      style={{ minHeight: 0, height: "auto" }}
    >
      {accessDenied && <p className="mx-3 mb-3 w-full rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm text-muted-foreground" role="alert">{reportName} requiere jerarquía 2 o superior.</p>}
      {headerControlsActive ? (
        /* Contenido cuando los controles están en el header */
        <div className="w-full p-4 text-center">
          {/* Espacio vacío - controles en header */}
        </div>
      ) : (
        <div className="w-full relative">
          {/* xl y 2xl: 1 fila, 5 columnas, visible desde xl en adelante */}
          <div className="hidden xl:grid grid-cols-5 gap-3 w-full mb-3">
            <div className="w-full">
              <FloatingSelect
                id="cartera-select-payments-xl"
                label="Cartera"
                value={String(cartera)}
                onChange={(e) => {
                setCartera(e.target.value);
                setConsulta("");
              }}
              disabled={Boolean(idCartera) || loadingConsultas}
                options={
                  carterasOptions.length === 0
                    ? [{ value: String(cartera), label: `Cartera ${cartera}` }]
                    : carterasOptions.map((item) => ({ value: String(item.value), label: item.label }))
                }
              />
            </div>
            <div className="w-full">
              <FloatingSelect
                id="consulta-select-payments-xl"
                label="Consulta"
                value={consulta}
                onChange={(e) => setConsulta(e.target.value)}
                options={[
                  { value: "", label: "- Todas -" },
                  ...consultasOptions.map((item) => ({ value: String(item.idConsulta), label: item.nombreConsulta }))
                ]}
                disabled={!!(loadingConsultas || errorConsultas)}
              />
              {loadingConsultas && <span className="text-xs text-[var(--color-text-muted)] block mt-0.5">Cargando...</span>}
            </div>
            <div className="w-full">
              <FloatingInput
                type="date"
                id="fecha-desde-payments-xl"
                label="Desde"
                value={desde}
                min={minDate}
                max={maxDate}
                onChange={(e) => setDesde(e.target.value)}
              />
            </div>
            <div className="w-full">
              <FloatingInput
                type="date"
                id="fecha-hasta-payments-xl"
                label="Hasta"
                value={hasta}
                min={minDate}
                max={maxDate}
                onChange={(e) => setHasta(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-center">
              <button
                type="button"
                className="btn-success inline-flex w-auto items-center justify-center gap-x-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm"
                onClick={handleDownloadExcel}
                disabled={loadingExcel || accessDenied}
              >
                {loadingExcel ? "Exportando..." : "Guardar Excel"}
              </button>
            </div>
          </div>
          {/* md: 3 filas, 2 col + 2 col + 1 col */}
          <div className="hidden md:grid xl:hidden w-full gap-3 mb-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="w-full">
                <FloatingSelect
                  id="cartera-select-payments-md"
                  label="Cartera"
                  value={String(cartera)}
                  onChange={(e) => {
                setCartera(e.target.value);
                setConsulta("");
              }}
              disabled={Boolean(idCartera) || loadingConsultas}
                  options={
                    carterasOptions.length === 0
                      ? [{ value: String(cartera), label: `Cartera ${cartera}` }]
                      : carterasOptions.map((item) => ({ value: String(item.value), label: item.label }))
                  }
                />
              </div>
              <div className="w-full">
                <FloatingSelect
                  id="consulta-select-payments-md"
                  label="Consulta"
                  value={consulta}
                  onChange={(e) => setConsulta(e.target.value)}
                  options={[
                    { value: "", label: "- Todas -" },
                    ...consultasOptions.map((item) => ({ value: String(item.idConsulta), label: item.nombreConsulta }))
                  ]}
                  disabled={!!(loadingConsultas || errorConsultas)}
                />
                {loadingConsultas && <span className="text-xs text-[var(--color-text-muted)] block mt-0.5">Cargando...</span>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="w-full">
                <FloatingInput
                  type="date"
                  id="fecha-desde-payments-md"
                  label="Desde"
                  value={desde}
                  min={minDate}
                  max={maxDate}
                  onChange={(e) => setDesde(e.target.value)}
                />
              </div>
              <div className="w-full">
                <FloatingInput
                  type="date"
                  id="fecha-hasta-payments-md"
                  label="Hasta"
                  value={hasta}
                  min={minDate}
                  max={maxDate}
                  onChange={(e) => setHasta(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                className="btn-success inline-flex w-auto items-center justify-center gap-x-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm"
                onClick={handleDownloadExcel}
                disabled={loadingExcel || accessDenied}
              >
                {loadingExcel ? "Exportando..." : "Guardar Excel"}
              </button>
            </div>
          </div>
          {/* sm: 5 filas, 1 columna cada una */}
          <div className="grid md:hidden w-full grid-cols-1 gap-3 mb-3">
            <div className="w-full">
              <FloatingSelect
                id="cartera-select-payments-sm"
                label="Cartera"
                value={String(cartera)}
                onChange={(e) => {
                setCartera(e.target.value);
                setConsulta("");
              }}
              disabled={Boolean(idCartera) || loadingConsultas}
                options={
                  carterasOptions.length === 0
                    ? [{ value: String(cartera), label: `Cartera ${cartera}` }]
                    : carterasOptions.map((item) => ({ value: String(item.value), label: item.label }))
                }
              />
            </div>
            <div className="w-full">
              <FloatingSelect
                id="consulta-select-payments-sm"
                label="Consulta"
                value={consulta}
                onChange={(e) => setConsulta(e.target.value)}
                options={[
                  { value: "", label: "- Todas -" },
                  ...consultasOptions.map((item) => ({ value: String(item.idConsulta), label: item.nombreConsulta }))
                ]}
                disabled={!!(loadingConsultas || errorConsultas)}
              />
              {loadingConsultas && <span className="text-xs text-[var(--color-text-muted)] block mt-0.5">Cargando...</span>}
            </div>
            <div className="w-full">
              <FloatingInput
                type="date"
                id="fecha-desde-payments-sm"
                label="Desde"
                value={desde}
                min={minDate}
                max={maxDate}
                onChange={(e) => setDesde(e.target.value)}
              />
            </div>
            <div className="w-full">
              <FloatingInput
                type="date"
                id="fecha-hasta-payments-sm"
                label="Hasta"
                value={hasta}
                min={minDate}
                max={maxDate}
                onChange={(e) => setHasta(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn-success inline-flex w-auto items-center justify-center gap-x-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm"
              onClick={handleDownloadExcel}
                disabled={loadingExcel || accessDenied}
            >
              {loadingExcel ? "Exportando..." : "Guardar Excel"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentsContent;
