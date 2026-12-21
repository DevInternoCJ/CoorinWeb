import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useState, useEffect, useMemo } from "react";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { toast } from "sonner";
import {
  infoEjecutivo,
  getAddress,
} from "../../../../../services/mark/orochi/LokiServices";
import { exportFromAPIResponse } from "../../../../../utils/ExcelExporter";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { selectCarteraOptions, useCatalogStore } from "../../../../../contextGlobal/catalogStore";
import { filterExecutiveConsultations, getConsultationWalletOptions } from "../../../../../utils/consultationInfo";

const AddressesContent = ({ mostrarTabla }) => {
  // Mensaje de footer dinámico
  const [loadingExcel, setLoadingExcel] = useState(false);

  const userData = useUserStore((state) => state.user);
  const idCartera = userData?.idCartera || 0;
  const idEjecutivo = userData?.idEjecutivo ?? null;
  const idProducto = userData?.idProducto ?? 0;

  const [cartera, setCartera] = useState(() => {
    const saved = localStorage.getItem("selectedCartera");
    // Legacy: si el ejecutivo tiene cartera asignada se usa esa y no se puede cambiar.
    if (idCartera) return idCartera;
    return saved ? parseInt(saved, 10) : idCartera;
  });
  // Opciones de cartera dinámicas
  const [carterasOptions, setCarterasOptions] = useState([]);
  // Sin consultas guardadas (404) se ofrecen las carteras del catálogo de sesión.
  // Se selecciona el arreglo estable del store: un selector que crea opciones nuevas en cada render
  // hace que Zustand 5 entre en un ciclo infinito ("getSnapshot should be cached").
  const carterasCatalogo = useCatalogStore((state) => state.carteras);
  const catalogCarteras = useMemo(() => selectCarteraOptions({ carteras: carterasCatalogo }), [carterasCatalogo]);
  const carterasDelCatalogo = () => catalogCarteras.map((option) => ({ id: Number(option.value), nombre: option.label }));
  const [consulta, setConsulta] = useState("");
  const [consultasOptions, setConsultasOptions] = useState([]);
  const [loadingConsultas, setLoadingConsultas] = useState(false);
  const [errorConsultas, setErrorConsultas] = useErrorToast();
  const [abortController, setAbortController] = useState(null);

  // Al abrir el modal (cuando se monta el componente o cambia mostrarTabla a true), mostrar mensaje inicial
  useEffect(() => {
    toast.info("Elija la consulta de las cuentas que desee los domicilios.");
  }, [mostrarTabla]);

  // Persistir la cartera seleccionada
  useEffect(() => {
    localStorage.setItem("selectedCartera", cartera);
  }, [cartera]);

  // Cargar opciones de consulta
  useEffect(() => {
    if (!idEjecutivo) return;
    setLoadingConsultas(true);
    setErrorConsultas(null);
    infoEjecutivo(idEjecutivo)
      .then((data) => {
        // Extraer carteras únicas
        setCarterasOptions(getConsultationWalletOptions(data));
        const filtered = filterExecutiveConsultations(data, { walletId: cartera, productId: idProducto });
        setConsultasOptions(filtered);
      })
      .catch((cause) => {
        // NORI responde 404 cuando el ejecutivo no tiene consultas guardadas: no es un error.
        if (cause?.response?.status === 404) {
          setConsultasOptions([]);
          setCarterasOptions(carterasDelCatalogo());
          return;
        }
        setErrorConsultas("No se pudieron cargar las consultas.", cause);
        setConsultasOptions([]);
        setCarterasOptions([]);
      })
      .finally(() => setLoadingConsultas(false));
  }, [idEjecutivo, cartera, idProducto, setErrorConsultas]);

  // Handler para exportar domicilios a Excel/CSV usando ExcelExporter
  const handleDownloadExcel = async () => {
    setLoadingExcel(true);
    const toastId = toast.loading(`Exportando domicilios...`);
    const controller = new AbortController();
    setAbortController(controller);
    try {
      const idCarteraInt = cartera ? parseInt(cartera, 10) : undefined;
      const idConsultaInt = consulta === "" ? 0 : parseInt(consulta, 10);
      const response = await getAddress(idCarteraInt, idConsultaInt, {
        signal: controller.signal,
      });

      let nombreConsulta = "Domicilios";
      if (consulta !== "" && consulta !== 0) {
        const consultaObj = consultasOptions.find(
          (opt) => String(opt.idConsulta) === String(consulta),
        );
        if (consultaObj?.nombreConsulta)
          nombreConsulta = consultaObj.nombreConsulta;
      }

      const result = await exportFromAPIResponse(
        response,
        `domicilios_${idCarteraInt}_${idConsultaInt || "todas"}`,
        {
          consultaName: nombreConsulta,
          accountFields: ["cuenta"],
          showToast: true,
          successMessage: "Libro de Excel Guardado.",
          errorMessage: "Error al exportar los domicilios.",
        },
      );

      if (result) {
        toast.success("Libro de Excel Guardado.");
      } else {
        toast.warning("Consulta terminada sin registros.");
      }
    } catch (err) {
      if (err.name === "AbortError") {
        console.log("Petición cancelada");
        return;
      }
      const status = err?.response?.status;
      const mensajeBackend = err?.response?.data?.mensaje;
      if (
        status === 404 &&
        mensajeBackend === "No se encontraron registros para los Domicilios."
      ) {
        let nombreConsulta = "Domicilios";
        if (consulta !== "" && consulta !== 0) {
          const consultaObj = consultasOptions.find(
            (opt) => String(opt.idConsulta) === String(consulta),
          );
          if (consultaObj?.nombreConsulta)
            nombreConsulta = consultaObj.nombreConsulta;
        }
        toast.warning(
          `Su consulta ${nombreConsulta} no cuenta con registros.`,
          { duration: 4000 },
        );
        toast.warning("Consulta terminada sin registros.");
      } else {
        toast.error("Ocurrió un error al guardar el libro de Excel.");
      }
      console.error("Error al exportar los domicilios:", err);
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
    <div style={{ width: "100%" }} className="flex flex-col items-center">
      {/* Grid responsivo con 3 columnas */}
      <div className="w-full mb-4 max-w-4xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-center">
          {/* Dropdown cartera */}
          <div className="w-full">
            <FloatingSelect
              id="cartera-select-addresses"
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
                  : carterasOptions.map((item) => ({ value: String(item.id), label: item.nombre }))
              }
            />
          </div>
          {/* Dropdown consulta */}
          <div className="w-full">
            <FloatingSelect
              id="consulta-select-addresses"
              label="Consulta"
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
              options={[
                { value: "", label: "- Todas -" },
                ...consultasOptions.map((item) => ({ value: String(item.idConsulta), label: item.nombreConsulta }))
              ]}
              disabled={!!(loadingConsultas || errorConsultas)}
            />
            {loadingConsultas && (
              <span className="text-xs text-[var(--color-text-muted)] block mt-0.5">
                Cargando...
              </span>
            )}
          </div>
          {/* Botón Guardar Excel */}
          <div className="flex justify-center min-w-0">
            <button
              type="button"
              className="btn-success inline-flex w-auto items-center justify-center gap-x-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm"
              onClick={handleDownloadExcel}
              disabled={loadingExcel}
            >
              {loadingExcel ? "Exportando..." : "Guardar Excel"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddressesContent;
