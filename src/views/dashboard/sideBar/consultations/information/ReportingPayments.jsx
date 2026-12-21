import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import { Toaster, toast } from "sonner";
import {
  infoEjecutivo,
  getExportReportPayments,
} from "../../../../../services/mark/orochi/LokiServices";
import { exportFromAPIResponse } from "../../../../../utils/ExcelExporter";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { filterExecutiveConsultations } from "../../../../../utils/consultationInfo";
import { hoyLocalIso } from "../../../../../utils/fechaLocal";

const ReportingPaymentsContent = ({
  mostrarTabla,
  setMostrarTabla,
  activeTab,
}) => {
  // Obtener datos de usuario
  const userData = useUserStore((state) => state.user);
  const idCartera = userData?.idCartera || 0;
  const idEjecutivo = userData?.idEjecutivo ?? null;
  const idProductoDefault = userData?.idProducto ?? 0;
  const jerarquiaDefault = userData?.Jerarquía ?? 0;
  const accessDenied = Number(jerarquiaDefault) < 2;

  // Estados para filtros y datos
  // Bandera para controlar el toast de error
  const [errorToastShown, setErrorToastShown] = useState(false);
  // Bandera para saber si la búsqueda fue manual
  const [cartera, setCartera] = useState(() => {
    const saved = localStorage.getItem("selectedCartera");
    // Legacy: si el ejecutivo tiene cartera asignada se usa esa y no se puede cambiar.
    if (idCartera) return idCartera;
    return saved ? parseInt(saved, 10) : idCartera;
  });
  const [consulta, setConsulta] = useState("0");
  const [desde, setDesde] = useState(hoyLocalIso());
  const [hasta, setHasta] = useState(hoyLocalIso());
  const [idProducto, setIdProducto] = useState(idProductoDefault);
  const [jerarquia, setJerarquia] = useState(jerarquiaDefault);
  const [consultasOptions, setConsultasOptions] = useState([]);
  const [loadingConsultas, setLoadingConsultas] = useState(false);
  const [errorConsultas, setErrorConsultas] = useErrorToast();
  const [loadingTabla, setLoadingTabla] = useState(false);
  const [errorTabla, setErrorTabla] = useState(null);
  const [tablaData, setTablaData] = useState([]);

  // Persistir la cartera seleccionada
  useEffect(() => {
    localStorage.setItem("selectedCartera", cartera);
  }, [cartera]);

  // Efecto para reiniciar estados al cambiar de tab
  useEffect(() => {
    // Reinicia solo si el tab cambia
    setMostrarTabla(false);
    setDesde(hoyLocalIso());
    setHasta(hoyLocalIso());
    setConsulta("0");
    setTablaData([]);
    setErrorTabla(null);
    setParamsGuardados(null);
    localStorage.removeItem("reportingPaymentsParams");
  }, [activeTab]);

  // Toast informativo al montar el componente (solo si no está mostrando tabla)
  useEffect(() => {
    // Solo mostrar al montar, no al cambiar mostrarTabla
    const initialMostrarTabla = mostrarTabla;
    if (!initialMostrarTabla) {
      toast.info(
        "Seleccione un intervalo y la consulta para mostrar los pagos reportados y dé click en 'Buscar'.",
        { duration: 5000 },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cargar opciones de consulta igual que Payments.jsx
  useEffect(() => {
    if (!idEjecutivo) return;
    setLoadingConsultas(true);
    setErrorConsultas(null);
    infoEjecutivo(idEjecutivo)
      .then((data) => {
        const filtered = filterExecutiveConsultations(data, {
          walletId: cartera,
          productId: idProducto,
        });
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
      })
      .finally(() => setLoadingConsultas(false));
  }, [cartera, idProducto, idEjecutivo, setErrorConsultas]);

  // Efecto para reiniciar estados al cambiar de tab
  useEffect(() => {
    // Reinicia solo si el tab cambia
    setMostrarTabla(false);
    setDesde(hoyLocalIso());
    setHasta(hoyLocalIso());
    setConsulta("0");
    setTablaData([]);
    setErrorTabla(null);
    setParamsGuardados(null);
    localStorage.removeItem("reportingPaymentsParams");
  }, [activeTab]);

  // Estado para guardar los parámetros usados en la primera solicitud (persistente)
  const [paramsGuardados, setParamsGuardados] = useState(() => {
    const saved = localStorage.getItem("reportingPaymentsParams");
    return saved ? JSON.parse(saved) : null;
  });

  // Memorizar los parámetros actuales
  const searchParams = useMemo(
    () => ({
      idCartera: cartera,
      idConsulta: consulta === "0" ? "0" : consulta,
      idProducto,
      desde,
      hasta,
      jerarquia,
    }),
    [cartera, consulta, idProducto, desde, hasta, jerarquia],
  );

  // Callback para solicitar los datos usando los parámetros guardados si existen
  // Recibe los filtros explícitos para no buscar con los de un clic anterior.
  const fetchPagosReportados = useCallback(async (params) => {
    if (accessDenied) {
      toast.warning("Pagos Reportados requiere jerarquía 2 o superior.");
      return;
    }
    setLoadingTabla(true);
    setErrorTabla(null);
    setTablaData([]);
    setErrorToastShown(false);
    try {
      console.log("Enviando a getExportReportPayments:", params);
      const response = await getExportReportPayments(params);
      let data = response?.data ?? response;
      if (Array.isArray(data)) {
        setTablaData(data);
        toast.info(
          "Búsqueda realizada exitosamente, oprima 'Exportar' si desea exportar a Excel.",
          { duration: 5000 },
        );
      } else if (Array.isArray(data?.data)) {
        setTablaData(data.data);
        toast.info(
          "Búsqueda realizada exitosamente, oprima 'Exportar' si desea exportar a Excel.",
          { duration: 5000 },
        );
      } else {
        setTablaData([]);
        setErrorTabla("No se encontraron resultados.");
        toast.warning(
          "Su consulta no cuenta con registros en la fecha especificada.",
          { duration: 4000 },
        );
      }
    } catch (err) {
      // Manejo especial para el mensaje del backend
      const mensajeBackend = err?.response?.data?.mensaje;
      if (
        mensajeBackend ===
        "No se encontraron registros para los pagos reportados."
      ) {
        setTablaData([]);
        setErrorTabla("No se encontraron resultados.");
        toast.warning(
          "Su consulta no cuenta con registros en la fecha especificada.",
          { duration: 4000 },
        );
      } else if (!errorToastShown) {
        toast.error("Error al obtener los pagos reportados.", err);
        setErrorToastShown(true);
      }
    } finally {
      setLoadingTabla(false);
    }
  }, [errorToastShown, accessDenied]);

  // El primer click expande el modal y guarda los parámetros, el segundo hace la búsqueda con esos parámetros
  const handleBuscar = useCallback(() => {
    if (accessDenied) {
      toast.warning("Pagos Reportados requiere jerarquía 2 o superior.");
      return;
    }
    console.log(
      "🔎 searchParams (useMemo) al hacer clic en Buscar:",
      searchParams,
    );
    if (!mostrarTabla) {
      setParamsGuardados(searchParams); // Guardar los parámetros actuales
      localStorage.setItem(
        "reportingPaymentsParams",
        JSON.stringify(searchParams),
      );
      setMostrarTabla(true);
    } else {
      setParamsGuardados(null);
      fetchPagosReportados(searchParams);
      localStorage.removeItem("reportingPaymentsParams");
    }
  }, [mostrarTabla, fetchPagosReportados, setMostrarTabla, searchParams, accessDenied]);

  // Cuando se expande el modal, restaurar los parámetros guardados y hacer la búsqueda
  useEffect(() => {
    if (mostrarTabla && paramsGuardados) {
      // Restaurar los valores visuales de los campos controlados
      if (paramsGuardados.desde !== undefined) setDesde(paramsGuardados.desde);
      if (paramsGuardados.hasta !== undefined) setHasta(paramsGuardados.hasta);
      if (paramsGuardados.idConsulta !== undefined)
        setConsulta(paramsGuardados.idConsulta);
      if (paramsGuardados.idCartera !== undefined)
        setCartera(paramsGuardados.idCartera);
      if (paramsGuardados.idProducto !== undefined)
        setIdProducto(paramsGuardados.idProducto);
      if (paramsGuardados.jerarquia !== undefined)
        setJerarquia(paramsGuardados.jerarquia);
      fetchPagosReportados(paramsGuardados);
      setParamsGuardados(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostrarTabla, paramsGuardados]);

  // Exportar a Excel (CSV) usando ExcelExporter
  const handleExportar = () => {
    if (!tablaData.length) return;
    const toastId = toast.loading(`Exportando pagos reportados...`);
    exportFromAPIResponse(tablaData, `pagos_reportados_${desde}_a_${hasta}`, {
      consultaName: "Pagos Reportados",
      headers: [
        "Cartera",
        "Cuenta",
        "NombreEjecutivo",
        "FechaPago",
        "Hora",
        "MontoPago",
        "Referencia",
        "Sucursal",
      ],
      dateFields: ["FechaPago"],
      currencyFields: ["MontoPago"],
      accountFields: ["Cuenta"],
      showToast: true,
      successMessage:
        "Archivo exportado correctamente. Ábrelo en Excel para visualizar los pagos.",
      errorMessage: "Error al exportar los pagos reportados.",
    }).finally(() => {
      toast.dismiss(toastId);
    });
  };

  return (
    <>
      <div
        style={{ width: "100%", height: "100%" }}
        className="flex flex-col items-center min-h-0 h-full flex-1"
      >
        {/* Layout dinámico según mostrarTabla (modo pagos-xl) */}
        {!mostrarTabla && (
          <>
            {/* Contenedor horizontal tipo grid igual al expansivo */}
            <div className="w-full">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4 items-center">
                {/* Desde */}
                <div className="w-full">
                  <FloatingInput
                    type="date"
                    id="fecha-desde-reporting"
                    label="Desde"
                    value={desde}
                    min="2016-01-01"
                    max={hoyLocalIso()}
                    onChange={(e) => setDesde(e.target.value)}
                  />
                </div>
                {/* Hasta */}
                <div className="w-full">
                  <FloatingInput
                    type="date"
                    id="fecha-hasta-reporting"
                    label="Hasta"
                    value={hasta}
                    min="2016-01-01"
                    max={hoyLocalIso()}
                    onChange={(e) => setHasta(e.target.value)}
                  />
                </div>
                {/* Consulta */}
                <div className="w-full">
                  <FloatingSelect
                    id="consulta-select-reporting"
                    label="Consulta"
                    value={consulta}
                    onChange={(e) => setConsulta(e.target.value)}
                    options={[
                      { value: "0", label: "- Todas -" },
                      ...consultasOptions.map((item) => ({ value: String(item.idConsulta), label: item.nombreConsulta }))
                    ]}
                    disabled={!!(loadingConsultas || errorConsultas)}
                  />
                  {loadingConsultas && <span className="text-xs text-[var(--color-text-muted)] block mt-0.5">Cargando...</span>}
                </div>
                {/* Botón Buscar */}
                <div className="flex justify-center">
                  <button
                    type="button"
                    className="btn-success inline-flex w-auto items-center justify-center gap-x-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm"
                    onClick={handleBuscar}
                    disabled={loadingTabla}
                  >
                    {loadingTabla ? "Buscando..." : "Buscar"}
                  </button>
                </div>
                {/* Botón Exportar */}
                <div className="flex justify-center">
                  <button
                    type="button"
                    className="btn-info inline-flex w-auto items-center justify-center gap-x-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm"
                    onClick={handleExportar}
                    disabled={!tablaData.length}
                  >
                    Exportar
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
        {mostrarTabla && (
          <div className="flex flex-col w-full items-center flex-1 min-h-0 h-full">
            <div className="w-full max-w-4xl mb-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4 items-center">
                {/* Desde */}
                <div className="w-full">
                  <FloatingInput
                    type="date"
                    id="fecha-desde-reporting-ext"
                    label="Desde"
                    value={desde}
                    min="2016-01-01"
                    max={hoyLocalIso()}
                    onChange={(e) => setDesde(e.target.value)}
                  />
                </div>
                {/* Hasta */}
                <div className="w-full">
                  <FloatingInput
                    type="date"
                    id="fecha-hasta-reporting-ext"
                    label="Hasta"
                    value={hasta}
                    min="2016-01-01"
                    max={hoyLocalIso()}
                    onChange={(e) => setHasta(e.target.value)}
                  />
                </div>
                {/* Consulta */}
                <div className="w-full">
                  <FloatingSelect
                    id="consulta-select-reporting-ext"
                    label="Consulta"
                    value={consulta}
                    onChange={(e) => setConsulta(e.target.value)}
                    options={[
                      { value: "0", label: "- Todas -" },
                      ...consultasOptions.map((item) => ({ value: String(item.idConsulta), label: item.nombreConsulta }))
                    ]}
                    disabled={!!(loadingConsultas || errorConsultas)}
                  />
                </div>
                {/* Botones: visibles en lg dentro del grid de 5 cols */}
                <div className="hidden lg:flex justify-center">
                  <button
                    type="button"
                    className="btn-success inline-flex w-auto items-center justify-center gap-x-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm"
                    onClick={handleBuscar}
                    disabled={loadingTabla}
                  >
                    {loadingTabla ? "Buscando..." : "Buscar"}
                  </button>
                </div>
                <div className="hidden lg:flex justify-center">
                  <button
                    type="button"
                    className="btn-info inline-flex w-auto items-center justify-center gap-x-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm"
                    onClick={handleExportar}
                    disabled={!tablaData.length}
                  >
                    Exportar
                  </button>
                </div>
              </div>
              {/* Botones: visibles solo en md y sm (debajo de los campos) */}
              <div className="flex lg:hidden gap-4 mt-4 justify-center">
                <button
                  type="button"
                  className="btn-success inline-flex w-auto items-center justify-center gap-x-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm"
                  onClick={handleBuscar}
                  disabled={loadingTabla}
                >
                  {loadingTabla ? "Buscando..." : "Buscar"}
                </button>
                <button
                  type="button"
                  className="btn-info inline-flex w-auto items-center justify-center gap-x-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm"
                  onClick={handleExportar}
                  disabled={!tablaData.length}
                >
                  Exportar
                </button>
              </div>
            </div>
            <div
              className="flex-1 w-full overflow-auto border border-[var(--color-border)] bg-[var(--color-surface)]"
              style={{
                maxWidth: 1100,
                marginTop: 0,
                marginBottom: 0,
                borderRadius: 8,
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-start",
              }}
            >
              <div
                className="flex-1 w-full overflow-auto"
                style={{ height: "100%" }}
              >
                <div className="max-h-[68vh] overflow-y-auto">
                  <table
                    className="modal-table"
                    style={{
                      minWidth: 900,
                      width: "100%",
                      tableLayout: "auto",
                      borderCollapse: "separate",
                    }}
                  >
                    <thead
                      style={{ position: "sticky", top: 0, background: "var(--color-surface-secondary)" }}
                    >
                      <tr>
                        <th
                          style={{
                            whiteSpace: "nowrap",
                            textOverflow: "ellipsis",
                            overflow: "hidden",
                          }}
                        >
                          Cartera
                        </th>
                        <th
                          style={{
                            whiteSpace: "nowrap",
                            textOverflow: "ellipsis",
                            overflow: "hidden",
                          }}
                        >
                          Cuenta
                        </th>
                        <th
                          style={{
                            whiteSpace: "nowrap",
                            textOverflow: "ellipsis",
                            overflow: "hidden",
                          }}
                        >
                          Nombre Ejecutivo
                        </th>
                        <th
                          style={{
                            whiteSpace: "nowrap",
                            textOverflow: "ellipsis",
                            overflow: "hidden",
                          }}
                        >
                          Fecha Pago
                        </th>
                        <th
                          style={{
                            whiteSpace: "nowrap",
                            textOverflow: "ellipsis",
                            overflow: "hidden",
                          }}
                        >
                          Hora
                        </th>
                        <th
                          style={{
                            whiteSpace: "nowrap",
                            textOverflow: "ellipsis",
                            overflow: "hidden",
                          }}
                        >
                          Monto Pago
                        </th>
                        <th
                          style={{
                            whiteSpace: "nowrap",
                            textOverflow: "ellipsis",
                            overflow: "hidden",
                          }}
                        >
                          Referencia
                        </th>
                        <th
                          style={{
                            whiteSpace: "nowrap",
                            textOverflow: "ellipsis",
                            overflow: "hidden",
                          }}
                        >
                          Sucursal
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-[var(--color-surface)] text-[var(--color-text-primary)]">
                      {loadingTabla && (
                        <tr>
                          <td
                            colSpan={8}
                            style={{
                              textAlign: "center",
                              height: 200,
                              verticalAlign: "middle",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                height: "100%",
                              }}
                            >
                              <div
                                className="animate-spin"
                                style={{
                                  border: "4px solid var(--color-border)",
                                  borderTop: "4px solid var(--color-jerarquia2)",
                                  borderRadius: "50%",
                                  width: 48,
                                  height: 48,
                                  marginBottom: 12,
                                }}
                              ></div>
                              <span className="text-[var(--color-text-muted)]">Cargando...</span>
                            </div>
                          </td>
                        </tr>
                      )}
                      {!loadingTabla && tablaData.length === 0 && (
                        <tr>
                          <td
                            colSpan={8}
                            style={{
                              textAlign: "center",
                              height: 200,
                              verticalAlign: "middle",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                height: "100%",
                              }}
                            >
                              <span
                                className="text-[var(--color-text-muted)]"
                                style={{ fontSize: 18 }}
                              >
                                Aún no hay registros
                              </span>
                            </div>
                          </td>
                        </tr>
                      )}
                      {!loadingTabla &&
                        tablaData.map((row, idx) => (
                          <tr key={idx}>
                            <td
                              style={{
                                whiteSpace: "nowrap",
                                textOverflow: "ellipsis",
                                overflow: "hidden",
                              }}
                            >
                              {row.Cartera}
                            </td>
                            <td
                              style={{
                                whiteSpace: "nowrap",
                                textOverflow: "ellipsis",
                                overflow: "hidden",
                              }}
                            >
                              {row.Cuenta}
                            </td>
                            <td
                              style={{
                                whiteSpace: "nowrap",
                                textOverflow: "ellipsis",
                                overflow: "hidden",
                              }}
                            >
                              {row.NombreEjecutivo}
                            </td>
                            <td
                              style={{
                                whiteSpace: "nowrap",
                                textOverflow: "ellipsis",
                                overflow: "hidden",
                              }}
                            >
                              {row.FechaPago
                                ? row.FechaPago.replace(/T00:00:00$/, "")
                                : ""}
                            </td>
                            <td
                              style={{
                                whiteSpace: "nowrap",
                                textOverflow: "ellipsis",
                                overflow: "hidden",
                              }}
                            >
                              {row.Hora}
                            </td>
                            <td
                              style={{
                                whiteSpace: "nowrap",
                                textOverflow: "ellipsis",
                                overflow: "hidden",
                              }}
                            >
                              {row.MontoPago !== undefined &&
                              row.MontoPago !== null
                                ? `$${row.MontoPago}`
                                : ""}
                            </td>
                            <td
                              style={{
                                whiteSpace: "nowrap",
                                textOverflow: "ellipsis",
                                overflow: "hidden",
                              }}
                            >
                              {row.Referencia}
                            </td>
                            <td
                              style={{
                                whiteSpace: "nowrap",
                                textOverflow: "ellipsis",
                                overflow: "hidden",
                              }}
                            >
                              {row.Sucursal}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            {errorTabla && (
              <div className="text-red-500 text-xs text-center mt-1">
                {errorTabla}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default ReportingPaymentsContent;
