import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useState, useEffect, useRef } from "react";
import DatePicker from "../../../../../components/Select/DatePicker";
import AtajosFiltros from "../../../../../components/Filtros/AtajosFiltros";
import { FALTA_CARTERA } from "../../../../../utils/motivoCarga";
import { hoyLocalIso } from "../../../../../utils/fechaLocal";
import { aplicarCartera, CONSULTA_ELIMINADA } from "../../consultations/information/useFiltrosInformacion";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import {
  infoEjecutivo,
} from "../../../../../services/mark/orochi/LokiServices";
import { VisitService } from "../../../../../services/visits/VisitService";
import FieldError from "../../../../../components/Formulario/FieldError";
import useZodValidation from "../../../../../hooks/useZodValidation";
import { consultaVisitasSchema } from "../../../../../schemas/formSchemas";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { useCarteraConsulta } from "../../../../../hooks/useCarteraConsulta";
import { filterExecutiveConsultations, minimumInformationDate } from "../../../../../utils/consultationInfo";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";
import { toast } from "sonner";

const ConsultVisitContent = () => {
  const userData = useUserStore((state) => state.user);
  const idEjecutivo =
    userData?.idEjecutivo ??
    userData?.idejecutivo ??
    userData?.ejecutivo ??
    null;

  // Estados para selects y fechas
  const { cartera, setCartera, carteraFija, carterasOptions } = useCarteraConsulta();
  const [consulta, setConsulta] = useState("");
  const consultaActual = useRef("");
  useEffect(() => { consultaActual.current = String(consulta); }, [consulta]);
  const [consultasOptions, setConsultasOptions] = useState([]);
  const [desde, setDesde] = useState(() => hoyLocalIso());
  const [hasta, setHasta] = useState(() => hoyLocalIso());
  const [complemento, setComplemento] = useState(false);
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
        const filtered = filterExecutiveConsultations(data, {
          walletId: cartera,
        });
        setConsultasOptions(filtered);
        // Un filtro guardado puede traer una consulta que ya se eliminó.
        if (consultaActual.current && !filtered.some((item) => String(item.idConsulta) === consultaActual.current)) {
          setConsulta("");
          setErrorExcel(CONSULTA_ELIMINADA);
        }
      })
      .catch((cause) => {
        // NORI responde 404 cuando el ejecutivo no tiene consultas guardadas: no es un error.
        if (cause?.response?.status === 404) {
          setConsultasOptions([]);
          return;
        }
        setErrorConsultas("No se pudieron cargar las consultas.", cause);
        setConsultasOptions([]);
      })
      .finally(() => setLoadingConsultas(false));
  }, [idEjecutivo, cartera, setErrorConsultas, setErrorExcel]);

  const minDate = minimumInformationDate(cartera);
  const maxDate = hoyLocalIso();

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
      complemento,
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
        complemento,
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

  const periodo = { desde, hasta, minima: minDate, maxima: maxDate, elegir: (rango) => { setDesde(rango.desde); setHasta(rango.hasta); clearError("fechaInicio"); clearError("fechaFin"); } };
  const aplicar = (valores) => {
    const filtros = {
      cartera, carteraFija, carterasOptions, setConsulta,
      consultas: consultasOptions,
      cargandoConsultas: loadingConsultas,
      cambiarCartera: setCartera,
    };
    if (!aplicarCartera(filtros, valores)) return false;
    setComplemento(valores.complemento);
    return true;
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
              value={String(cartera || "")}
              onChange={(e) => {
                setCartera(e.target.value);
                setConsulta("");
                clearError("idCartera");
              }}
              options={carterasOptions}
              placeholder={carterasOptions.length === 0 ? "Cargando..." : "Cartera"}
              disabled={carteraFija || carterasOptions.length === 0}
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
                  label: item.nombreConsulta,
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

        <div className="mb-4 w-full">
          <label htmlFor="complemento-consults-visits" className="inline-flex w-fit cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                id="complemento-consults-visits"
                type="checkbox"
                checked={complemento}
                onChange={(event) => setComplemento(event.target.checked)}
                className="size-4 rounded border-border text-primary focus:ring-jerarquia2"
              />
              Incluir visitas de Complemento
            </label>
        </div>

        {/* Row 2: Desde, Hasta, Botón Guardar Excel */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          {/* Desde */}
          <div className="col-span-1 sm:col-span-4">
            <div className="relative w-full min-w-0">
              <DatePicker
                id="fecha-desde-consults-visits"
                className="[&_input]:h-[2.9rem]"
                label="Desde"
                value={desde}
                min={minDate}
                max={maxDate}
                onChange={(valor) => {
                  setDesde(valor);
                  clearError("fechaInicio");
                  if (valor > hasta) {
                    setHasta(valor);
                  }
                }}
              />
              <FieldError id="fechaInicio-error" message={errors.fechaInicio} />
            </div>
          </div>

          {/* Hasta */}
          <div className="col-span-1 sm:col-span-4">
            <div className="relative w-full min-w-0">
              <DatePicker
                id="fecha-hasta-consults-visits"
                className="[&_input]:h-[2.9rem]"
                label="Hasta"
                value={hasta}
                min={desde || minDate}
                max={maxDate}
                onChange={(valor) => {
                  setHasta(valor);
                  clearError("fechaFin");
                }}
              />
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
        <div className="mt-4 w-full space-y-2">
          <AtajosFiltros pantalla="consulta-visitas" periodo={periodo} valores={{ cartera, consulta: String(consulta), complemento }} onAplicar={aplicar} />
          {!cartera && <p role="status" className="text-xs font-medium text-foreground">{FALTA_CARTERA}</p>}
        </div>
      </div>
    </>
  );
};

export default ConsultVisitContent;
