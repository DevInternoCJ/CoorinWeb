import { notificarError } from "../../../../../utils/avisarError";
import React, { useState, useEffect } from "react";
import { QueueListIcon } from "@heroicons/react/24/outline";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import { modalButton } from "../../../../../components/Modal/modalStyles";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import {
  infoEjecutivo,
  CargarFilasConsulta,
  sendArchiveCampanias,
} from "../../../../../services/mark/orochi/LokiServices";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { useConsultationStore } from "../../../../../contextGlobal/consultationStore";

const ModalFilasCampañas = ({
  open,
  onClose,
  idCartera: campaignWallet,
  idProducto: campaignProduct,
  idCampaña,
  onSuccess, // Callback para ejecutar después del éxito
}) => {
  // Estado para loading del botón cargar
  const [loading, setLoading] = useState(false);
  const [tipoFilas, setTipoFilas] = useState("archivo");
  const [fileName, setFileName] = useState("");
  const [fileRows, setFileRows] = useState([]);
  const [fileCols, setFileCols] = useState(0);
  const [fileHeaders, setFileHeaders] = useState([]);
  const [sortConfig, setSortConfig] = useState({ col: null, direction: null });
  const [originalRows, setOriginalRows] = useState([]);

  // Estados para las consultas
  const [consultas, setConsultas] = useState([]);
  const [loadingConsultas, setLoadingConsultas] = useState(false);
  const [selectedConsulta, setSelectedConsulta] = useState("");
  const user = useUserStore((state) => state.user);
  const cacheConsultasCampania = useConsultationStore((state) => state.cacheConsultasCampania);

  // Estados para el resultado de carga de consulta
  const [consultaCargada, setConsultaCargada] = useState(false);
  const [filasCargadas, setFilasCargadas] = useState(0);
  const [mensajeCarga, setMensajeCarga] = useState("");

  // Estado para controlar si el formato de headers es válido
  const [formatoValido, setFormatoValido] = useState(true);
  const [mensajeValidacion, setMensajeValidacion] = useState("");

  const safeToString = (value) => {
    if (value === undefined || value === null) {
      return "";
    }
    return value.toString();
  };

  // Función para verificar si un campo está vacío
  const isFieldEmpty = (value) => {
    if (value === undefined || value === null) {
      return true;
    }
    return safeToString(value).trim() === "";
  };

  // Limpiar estados al cerrar el modal
  React.useEffect(() => {
    if (!open) {
      setTipoFilas("archivo");
      setFileName("");
      setFileRows([]);
      setFileCols(0);
      setFileHeaders([]);
      setSortConfig({ col: null, direction: null });
      setOriginalRows([]);
      setConsultas([]);
      setSelectedConsulta("");
      setConsultaCargada(false);
      setFilasCargadas(0);
      setMensajeCarga("");
      setFormatoValido(true);
      setMensajeValidacion("");
    }
  }, [open]);

  // Cargar consultas cuando se abre el modal
  useEffect(() => {
    let cancelled = false;
    const cargarConsultas = async () => {
      if (!open) return;

      const idEjecutivo = user?.idEjecutivo ?? user?.IdEjecutivo ?? user?.id;
      const walletId = Number(campaignWallet);
      const productId = Number(campaignProduct);
      if (!idEjecutivo || !Number.isFinite(walletId) || !walletId || !Number.isFinite(productId) || !productId) {
        setConsultas([]);
        setSelectedConsulta("");
        setLoadingConsultas(false);
        return;
      }

      try {
        setLoadingConsultas(true);
        const cacheKey = `${idEjecutivo}:${walletId}:${productId}`;
        const cachedConsultas = useConsultationStore.getState().consultasCampania?.[cacheKey];
        if (Array.isArray(cachedConsultas)) {
          if (!cancelled) {
            setConsultas(cachedConsultas);
            setSelectedConsulta(safeToString(cachedConsultas[0]?.idConsulta ?? cachedConsultas[0]?.IdConsulta));
          }
          return;
        }

        const response = await infoEjecutivo(idEjecutivo);
        const consultasArray = Array.isArray(response)
          ? response
          : response?.consultas ?? response?.Consultas ?? [];
        const filteredConsultas = consultasArray.filter((consulta) =>
          Number(consulta.idCartera ?? consulta.IdCartera) === walletId &&
          Number(consulta.idProducto ?? consulta.IdProducto) === productId,
        );

        cacheConsultasCampania(cacheKey, filteredConsultas);
        if (!cancelled) {
          setConsultas(filteredConsultas);
          setSelectedConsulta(safeToString(filteredConsultas[0]?.idConsulta ?? filteredConsultas[0]?.IdConsulta));
        }
      } catch (error) {
        console.error("Error al cargar consultas:", error);
        if (!cancelled) toast.error("Error al cargar las consultas disponibles");
      } finally {
        if (!cancelled) setLoadingConsultas(false);
      }
    };

    cargarConsultas();
    return () => { cancelled = true; };
  }, [open, campaignWallet, campaignProduct, user, cacheConsultasCampania]);

  // Función para determinar si mostrar "F2" en lugar de "Expr1001"
  const shouldShowF2ForColumn2 = () => {
    // Solo si tenemos exactamente 3 columnas
    if (fileHeaders.length !== 3) return false;

    // Limpiar headers
    const cleanHeaders = fileHeaders.map((header) =>
      header
        ? safeToString(header)
            .trim()
            .replace(/[\r\n]/g, "")
        : "",
    );

    // Función local para normalizar
    const normalize = (text) => {
      if (!text) return "";
      return safeToString(text)
        .toLowerCase()
        .replace(/[áàäâ]/g, "a")
        .replace(/[éèëê]/g, "e")
        .replace(/[íìïî]/g, "i")
        .replace(/[óòöô]/g, "o")
        .replace(/[úùüû]/g, "u")
        .replace(/ñ/g, "n");
    };

    // Verificar si posición 1 es "Cuenta" y posición 3 es "Teléfono"/"Telefono"
    const pos1Valid = normalize(cleanHeaders[0]) === "cuenta";
    const pos3Valid = ["telefono"].includes(normalize(cleanHeaders[2]));
    const pos2Empty = !cleanHeaders[1] || cleanHeaders[1].trim() === "";

    console.log("🔍 Evaluando F2:", {
      pos1Valid,
      pos2Empty,
      pos3Valid,
      headers: cleanHeaders,
    });

    return pos1Valid && pos2Empty && pos3Valid;
  };

  // Validar formato de headers
  const validateHeaders = (headers) => {
    // Verificar que tengamos exactamente 3 columnas
    if (headers.length !== 3) {
      return {
        valid: false,
        message: "El archivo debe tener exactamente 3 columnas",
      };
    }

    // Limpiar los headers de espacios en blanco y caracteres especiales
    const cleanHeaders = headers.map((header) =>
      header
        ? safeToString(header) 
            .replace(/[\r\n]/g, "")
        : "",
    );

    // Debug: mostrar los headers recibidos
    console.log("Headers recibidos:", cleanHeaders);
    console.log("Headers originales:", headers);
    console.log(
      "Headers detallados:",
      cleanHeaders.map(
        (h, i) => `[${i}]: "${h}" ${h === "" ? "(VACÍO)" : "(OK)"}`,
      ),
    );

    // Función para normalizar texto (quitar tildes y convertir a minúsculas para comparación)
    const normalizeText = (text) => {
      // Manejar casos donde text es null, undefined o vacío
      if (!text || text === null || text === undefined) {
        return "";
      }

      return safeToString(text)
        .toLowerCase()
        .replace(/[áàäâ]/g, "a")
        .replace(/[éèëê]/g, "e")
        .replace(/[íìïî]/g, "i")
        .replace(/[óòöô]/g, "o")
        .replace(/[úùüû]/g, "u")
        .replace(/ñ/g, "n");
    };

    // Definir variaciones aceptables para cada posición
    const validHeaders = [
      // Posición 1: Cuenta
      ["cuenta"],
      // Posición 2: Usuario
      ["usuario"],
      // Posición 3: Teléfono (con y sin tilde)
      ["telefono", "teléfono"],
    ];

    let errores = [];
    let hasValidFormat = true;

    // Verificar si tenemos exactamente 3 columnas
    if (headers.length !== 3) {
      hasValidFormat = false;
      if (headers.length < 3) {
        errores.push(
          `Faltan ${
            3 - headers.length
          } columna(s). Se requieren 3 columnas: Cuenta, Usuario, Teléfono`,
        );
      } else {
        errores.push(
          `Hay ${
            headers.length - 3
          } columna(s) de más. Se requieren exactamente 3 columnas: Cuenta, Usuario, Teléfono`,
        );
      }
    }

    // Verificar cada posición disponible (máximo 3)
    const maxCheck = Math.min(cleanHeaders.length, 3);
    for (let i = 0; i < maxCheck; i++) {
      const headerNormalizado = normalizeText(cleanHeaders[i]);
      const validOptions = validHeaders[i];

      // Si el header está vacío
      if (!cleanHeaders[i] || cleanHeaders[i].trim() === "") {
        hasValidFormat = false;
        const expectedOptions = validHeaders[i]
          .map((option) => `"${option}"`)
          .join(" o ");
        errores.push(
          `Posición ${i + 1}: Header vacío. Se esperaba ${expectedOptions}`,
        );
        continue;
      }

      // Verificar si el header actual coincide con alguna opción válida
      const isValid = validOptions.some(
        (option) => normalizeText(option) === headerNormalizado,
      );

      if (!isValid) {
        hasValidFormat = false;
        const expectedOptions = validHeaders[i]
          .map((option) => `"${option}"`)
          .join(" o ");
        errores.push(
          `Posición ${
            i + 1
          }: Se esperaba ${expectedOptions}, pero se recibió "${
            cleanHeaders[i]
          }"`,
        );
      }
    }

    if (hasValidFormat) {
      console.log("  Headers válidos - formato correcto");
      return { valid: true };
    } else {
      const mensajeError = `El formato del documento es incorrecto. ${errores.join(
        ". ",
      )}`;
      console.log("Headers inválidos:", errores);
      return {
        valid: false,
        message: mensajeError,
      };
    }
  };

  // Procesar archivo CSV
  // Ordenamiento
  const handleSort = (colIdx, type) => {
    if (sortConfig.col === colIdx) {
      // Si ya está ordenando esta columna, revertir al original
      setSortConfig({ col: null, direction: null });
      setFileRows([...originalRows]);
    } else {
      let sorted = [...fileRows];
      if (type === "number") {
        // Si el header es Teléfono, ordenar por longitud descendente
        if (fileHeaders[colIdx] === "Teléfono") {
  sorted.sort(
    (a, b) =>
      safeToString(b[colIdx] || "").length -
      safeToString(a[colIdx] || "").length,
  );
}else {
          sorted.sort((a, b) => {
            const numA = parseFloat(a[colIdx]) || 0;
            const numB = parseFloat(b[colIdx]) || 0;
            return numA - numB;
          });
        }
      } else {
        sorted.sort((a, b) => {
          const valA = safeToString(a[colIdx] || "").toLowerCase();
const valB = safeToString(b[colIdx] || "").toLowerCase();
          return valA.localeCompare(valB);
        });
      }
      setSortConfig({ col: colIdx, direction: "asc" });
      setFileRows(sorted);
    }
  };

  // Procesar archivo CSV
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    const ext = file.name.split(".").pop().toLowerCase();
    if (ext === "csv") {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target.result;
        const lines = text.split(/\r?\n/).filter(Boolean);
        let headers = [];
        let rows = [];
        if (lines.length > 0) {
          headers = lines[0].split(",");

          // Debug: mostrar información del archivo

          // Validar formato de headers
          const validation = validateHeaders(headers);
          if (!validation.valid) {
            toast.error(validation.message);
            setFormatoValido(false);
            setMensajeValidacion(validation.message);
          } else {
            setFormatoValido(true);
            setMensajeValidacion("");
          }

          rows = lines.slice(1).map((line) => {
            const cols = line.split(",");
            return cols;
          });

        }
        setFileHeaders(headers);
        setFileCols(headers.length);
        setFileRows(rows);
        setOriginalRows(rows);

      };
      reader.readAsText(file);
    } else if (ext === "xlsx" || ext === "xls") {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        let headers = [];
        let rows = [];
        if (json.length > 0) {
          headers = json[0];

          // Debug: mostrar información del archivo

          // Validar formato de headers
          const validation = validateHeaders(headers);
          if (!validation.valid) {
            toast.error(validation.message);
            setFormatoValido(false);
            setMensajeValidacion(validation.message);
          } else {
            setFormatoValido(true);
            setMensajeValidacion("");
          }

          rows = json.slice(1);

        }
        setFileHeaders(headers);
        setFileCols(headers.length);
        setFileRows(rows);
        setOriginalRows(rows);

      };
      reader.readAsArrayBuffer(file);
    }
  };

  // Acción al presionar Cargar (solo modo archivo)
  const handleCargarArchivo = async () => {
    if (!idCampaña) {
      toast.error("No se encontró el id de la campaña.");
      return;
    }

    // Validar formato antes de cargar
    if (!formatoValido) {
      toast.error(
        "El formato del documento es incorrecto. No se puede procesar la carga.",
      );
      return;
    }

    // Validar que haya datos cargados
    if (fileRows.length === 0) {
      toast.error(
        "No hay datos para cargar. Por favor seleccione un archivo válido.",
      );
      return;
    }

    // Validar que los campos requeridos no estén vacíos (Cuenta y Teléfono)
    // Usuario puede estar vacío
    const filasConErrores = fileRows.filter(
  (row) => isFieldEmpty(row[0]) || isFieldEmpty(row[2])
);

    if (filasConErrores.length > 0) {
      toast.error(
        `Hay ${filasConErrores.length} fila(s) con datos requeridos vacíos. Los campos Cuenta y Teléfono son obligatorios.`,
      );
      return;
    }

    // Obtener idCartera
    const idCartera = getIdCartera();
    if (!idCartera) {
      toast.error("No se pudo identificar la cartera seleccionada.");
      return;
    }

    // Obtener el archivo original del input
    const fileInput = document.querySelector(
      'input[type="file"][accept=".xls,.xlsx"]',
    );
    const archivo =
      fileInput && fileInput.files && fileInput.files[0]
        ? fileInput.files[0]
        : null;
    if (!archivo) {
      toast.error("No se encontró el archivo seleccionado.");
      return;
    }
    if (!/\.(xlsx|xls)$/i.test(archivo.name)) {
      toast.error("Solo se permiten archivos Excel (.xlsx, .xls).");
      return;
    }

    setLoading(true);
    try {
      // Construir FormData explícitamente en el componente
      const formData = new FormData();
      formData.append("Archivo", archivo, archivo.name || "archivo");
      formData.append("IdCampania", idCampaña);
      formData.append("IdCartera", idCartera);

      const response = await sendArchiveCampanias(formData);
      // Esperamos respuesta tipo { mensaje, totalRegistros }
      if (response && response.data) {
        // Si la respuesta es un arraybuffer, intentar parsear a JSON
        let data = response.data;
        if (response.config && response.config.responseType === "arraybuffer") {
          try {
            const decoder = new TextDecoder("utf-8");
            const text = decoder.decode(new Uint8Array(data));
            data = JSON.parse(text);
          } catch (e) {
            // Si falla el parseo, mostrar error genérico
            toast.error("No se pudo procesar la respuesta del servidor.", e);
            setMensajeCarga("");
            setFilasCargadas(0);
            return;
          }
        }
        // Construir mensaje de éxito y, si corresponde, agregar el conteo de filas
        const total = data.totalRegistros || 0;
        let serverMsg = safeToString(data.mensaje || "Carga exitosa");
        // Si el servidor reporta el mensaje de procesamiento estándar, mostrar sólo el conteo de filas
        if (/carga filas procesadas correctamente/i.test(serverMsg)) {
          serverMsg = `Se cargaron ${total} filas.`;
        }
        toast.success(serverMsg);
        setMensajeCarga(serverMsg);
        setFilasCargadas(total);
        // Si hay callback de éxito, ejecutarlo para actualizar campañas
        if (typeof onSuccess === "function") {
          setTimeout(async () => {
            try {
              await onSuccess();
            } catch (refreshError) {
              console.error(
                "Error al actualizar campañas tras carga de archivo:",
                refreshError,
              );
            }
          }, 0); // pequeño delay para UX
        }
      } else {
        toast.error("No se recibió respuesta válida del servidor.");
        setMensajeCarga("");
        setFilasCargadas(0);
      }
    } catch (err) {
      notificarError("No se pudieron cargar las filas.", err);
      setMensajeCarga("");
      setFilasCargadas(0);
    } finally {
      setLoading(false);
    }
  };

  // Función para obtener idCartera desde localStorage
  const getIdCartera = () => {
    if (campaignWallet) return Number(campaignWallet);
    return user?.idCartera ?? user?.IdCartera ?? user?.idcartera ?? null;
  };

  // Acción al presionar Cargar (modo consulta)
  const handleCargarConsulta = async () => {
    if (!selectedConsulta) {
      toast.error("Por favor selecciona una consulta.");
      return;
    }

    if (!idCampaña) {
      toast.error("No se encontró el id de la campaña.");
      return;
    }

    setLoading(true);
    try {
      const idCartera = getIdCartera();
      if (!idCartera) {
        toast.error("Selecciona una cartera para cargar la consulta.");
        return;
      }

      // Preparar el payload para el endpoint
      const payload = {
        idCampania: idCampaña,
        idConsulta: parseInt(selectedConsulta),
        idCartera: idCartera,
      };

      // Llamar al endpoint
      const response = await CargarFilasConsulta(payload);

      // Validar que la respuesta tenga la estructura esperada
      if (!response) {
        throw new Error("No se recibió respuesta del servidor");
      }
      // Manejar la respuesta exitosa
      const { mensaje } = response;
      const totalFilas = response.totalRegistros ?? response.TotalRegistros ?? null;
      const mensajeResultado = totalFilas == null
        ? (mensaje || "Consulta procesada correctamente.")
        : `${mensaje || "Consulta procesada correctamente."} · ${totalFilas} filas`;
      toast.success(mensajeResultado);

      // Actualizar los estados para mostrar en el footer
      setConsultaCargada(true);
      setFilasCargadas(totalFilas ?? 0);
      setMensajeCarga(mensajeResultado);

      if (typeof onSuccess === "function") {
        Promise.resolve().then(onSuccess).catch((refreshError) =>
          console.error("No se pudo actualizar la lista de campañas:", refreshError),
        );
      }
    } catch (err) {
      console.error("  Error al cargar la consulta:", err);

      notificarError("No se pudo realizar la carga de filas.", err);
    } finally {
      setLoading(false);
    }
  };
  return open ? (
    <GlobalModal isOpen={open} onClose={onClose} title="Filas de trabajo" icon={QueueListIcon} size="xl" footer={(
      <div className="flex flex-col gap-3">
        {tipoFilas === "archivo" && fileRows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 font-semibold text-jerarquia3">
            <span>{fileCols} / 3 columnas</span>
            <span>{fileRows.length} {fileRows.length === 1 ? "registro" : "registros"}</span>
            <button type="button" className={`${modalButton.primary} w-full sm:w-auto`} onClick={handleCargarArchivo} disabled={loading || !formatoValido}>
              {loading ? "Cargando..." : "Cargar"}
            </button>
          </div>
        )}
        <p role="status" className={!formatoValido && fileRows.length > 0 ? "font-semibold text-destructive" : "text-muted-foreground"}>
          {(tipoFilas === "consulta" && consultaCargada && mensajeCarga) ||
          (fileRows.length > 0 && filasCargadas > 0 && mensajeCarga)
            ? mensajeCarga
            : fileRows.length > 0
              ? !formatoValido
                ? mensajeValidacion || "El formato del documento es incorrecto. Los headers deben ser: Cuenta, Usuario, Teléfono"
                : "Verifique la equivalencia de columnas, si es correcta presione Cargar."
              : "Resultado"}
        </p>
      </div>
    )}>
      <div className="flex w-full min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-foreground">
          {fileRows.length === 0 && (
            <div className="flex items-center gap-5" role="radiogroup" aria-label="Origen de las filas">
              {[["archivo", "Archivo"], ["consulta", "Consulta"]].map(([value, label]) => (
                <label key={value} className="flex cursor-pointer items-center gap-2">
                  <input type="radio" name="tipo" className="modal-radio" checked={tipoFilas === value} onChange={() => setTipoFilas(value)} />
                  {label}
                </label>
              ))}
            </div>
          )}
          {tipoFilas === "archivo" && (
            <p><span className="font-semibold">Cartera:</span> {user?.cartera ?? user?.Cartera ?? campaignWallet ?? "—"}</p>
          )}
        </div>
          {tipoFilas === "archivo" ? (
            <>
              <div className="flex w-full min-w-0 items-center gap-2">
                <input
                  type="text"
                  value={fileName}
                  readOnly
                  aria-label="Archivo seleccionado"
                  placeholder="Ningún archivo seleccionado"
                  className="block w-full min-w-0 flex-1 truncate rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-jerarquia2"
                />
                <label className={`${modalButton.primary} shrink-0 cursor-pointer focus-within:ring-2 focus-within:ring-jerarquia2`}>
                  Archivo
                  <input
                    type="file"
                    accept=".xls,.xlsx"
                    className="sr-only"
                    onChange={handleFileChange}
                  />
                </label>
              </div>
              {fileRows.length === 0 && (
                <div className="overflow-x-auto">
                  <table className="modal-table">
                    <thead>
                      <tr>
                        <th>Cuenta</th>
                        <th>Usuario</th>
                        <th>Teléfono</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td colSpan={3} className="!py-10 !text-center text-muted-foreground">Seleccione un archivo para revisar sus filas.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
              {/* Tabla cargada desde archivo */}
              {fileRows.length > 0 && (
                <div
                  className="scrollbar-gray max-h-[min(50dvh,24rem)] w-full overflow-auto"
                >
                  <table className="modal-table">
                    <thead>
                      <tr>
                        {/* Columna 1 */}
                        <th
                          style={{
                            background: "var(--color-jerarquia3)",
                            color: "#fff",
                            textAlign: "center",
                            cursor:
                              typeof fileHeaders[0] === "string" &&
                              !fileHeaders[0].includes("Expr")
                                ? "pointer"
                                : "default",
                          }}
                          onClick={() => {
                            if (typeof fileHeaders[0] === "string") {
                              if (!fileHeaders[0].includes("Expr")) {
                                handleSort(
                                  0,
                                  fileHeaders[0] === "Cuenta" ||
                                    fileHeaders[0] === "Teléfono"
                                    ? "number"
                                    : "string",
                                );
                              }
                            } else {
                              toast.error(
                                "El encabezado de la columna 1 no es válido.",
                              );
                            }
                          }}
                        >
                          {fileCols >= 1
                            ? fileHeaders[0] || "Expr1000"
                            : "Expr1000"}
                          {/* Indicador de error si el header no es correcto */}
                          {!formatoValido &&
                            fileCols >= 1 &&
                            fileHeaders[0] &&
                            !fileHeaders[0]
                              .toLowerCase()
                              .includes("cuenta") && (
                              <span
                                style={{
                                  marginLeft: 4,
                                  color: "#ff4444",
                                  fontSize: 12,
                                }}
                                title="Se esperaba 'Cuenta'"
                              ></span>
                            )}
                          {typeof fileHeaders[0] === "string" &&
                            !fileHeaders[0].includes("Expr") && (
                              <span style={{ marginLeft: 6, fontSize: 14 }}>
                                {sortConfig.col === 0
                                  ? sortConfig.direction === "asc"
                                    ? "▲"
                                    : "▼"
                                  : "⇅"}
                              </span>
                            )}
                        </th>
                        {/* Columna 2 */}
                        <th
                          style={{
                            background: "var(--color-jerarquia3)",
                            color: "#fff",
                            textAlign: "center",
                            cursor:
                              typeof fileHeaders[1] === "string" &&
                              !fileHeaders[1].includes("Expr")
                                ? "pointer"
                                : "default",
                          }}
                          onClick={() => {
                            if (typeof fileHeaders[1] === "string") {
                              if (!fileHeaders[1].includes("Expr")) {
                                handleSort(
                                  1,
                                  fileHeaders[1] === "Cuenta" ||
                                    fileHeaders[1] === "Teléfono"
                                    ? "number"
                                    : "string",
                                );
                              }
                            } else {
                              toast.error(
                                "El encabezado de la columna 2 no es válido.",
                              );
                            }
                          }}
                        >
                          {fileCols >= 2
                            ? fileHeaders[1] ||
                              (shouldShowF2ForColumn2() ? "F2" : "Expr1001")
                            : "Expr1001"}
                          {typeof fileHeaders[1] === "string" &&
                            !fileHeaders[1].includes("Expr") && (
                              <span style={{ marginLeft: 6, fontSize: 14 }}>
                                {sortConfig.col === 1
                                  ? sortConfig.direction === "asc"
                                    ? "▲"
                                    : "▼"
                                  : "⇅"}
                              </span>
                            )}
                        </th>
                        {/* Columna 3 */}
                        <th
                          style={{
                            background: "var(--color-jerarquia3)",
                            color: "#fff",
                            textAlign: "center",
                            cursor:
                              typeof fileHeaders[2] === "string" &&
                              !fileHeaders[2].includes("Expr")
                                ? "pointer"
                                : "default",
                          }}
                          onClick={() => {
                            if (typeof fileHeaders[2] === "string") {
                              if (!fileHeaders[2].includes("Expr")) {
                                handleSort(
                                  2,
                                  fileHeaders[2] === "Cuenta" ||
                                    fileHeaders[2] === "Teléfono"
                                    ? "number"
                                    : "string",
                                );
                              }
                            } else {
                              toast.error(
                                "El encabezado de la columna 3 no es válido.",
                              );
                            }
                          }}
                        >
                          {fileCols >= 3
                            ? fileHeaders[2] || "Expr1002"
                            : "Expr1002"}
                          {typeof fileHeaders[2] === "string" &&
                            !fileHeaders[2].includes("Expr") && (
                              <span style={{ marginLeft: 6, fontSize: 14 }}>
                                {sortConfig.col === 2
                                  ? sortConfig.direction === "asc"
                                    ? "▲"
                                    : "▼"
                                  : "⇅"}
                              </span>
                            )}
                        </th>
                      </tr>
                    </thead>
  <tbody>
        {fileRows.map((row, idx) => {
          if (!Array.isArray(row)) {
            console.warn(`Fila ${idx} no es un array:`, row);
            return null;
          }

          return (
            <tr key={idx}>
              {/* Columna 1 - Cuenta */}
              <td style={{ textAlign: "center" }}>
                {safeToString(row[0])}
                {formatoValido && isFieldEmpty(row[0]) && (  // ✅ USAR isFieldEmpty
                  <span
                    style={{
                      border: "1px solid red",
                      background: "#fff",
                      color: "red",
                      fontWeight: "bold",
                      borderRadius: 2,
                      padding: "0 2px",
                      fontSize: 16,
                      marginLeft: 4,
                    }}
                    title="Campo requerido"
                  >
                    &#10006;
                  </span>
                )}
              </td>
              
              {/* Columna 2 - Usuario */}
              <td style={{ textAlign: "center" }}>
                {safeToString(row[1])}
              </td>
              
              {/* Columna 3 - Teléfono */}
              <td style={{ textAlign: "center" }}>
                {safeToString(row[2])}
                {formatoValido && isFieldEmpty(row[2]) && (  // ✅ USAR isFieldEmpty
                  <span
                    style={{
                      border: "1px solid red",
                      background: "#fff",
                      color: "red",
                      fontWeight: "bold",
                      borderRadius: 2,
                      padding: "0 2px",
                      fontSize: 16,
                      marginLeft: 4,
                    }}
                    title="Campo requerido"
                  >
                    &#10006;
                  </span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
      
                  </table>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex min-h-44 w-full flex-col items-center justify-center">
                <div className="mb-4 mt-0 flex w-full max-w-lg items-end justify-center gap-3">
                  <FloatingSelect
                    id="campanias-consulta-select"
                    label="Consulta"
                    size="sm"
                    className="min-w-0 flex-1"
                    value={selectedConsulta}
                    onChange={(e) => {
                      setSelectedConsulta(e.target.value);
                    }}
                    disabled={loadingConsultas}
                    placeholder={loadingConsultas ? "Cargando consultas…" : consultas.length ? "Seleccionar…" : "No hay consultas disponibles"}
                    options={consultas.map((consulta) => ({
                      value: safeToString(consulta.idConsulta ?? consulta.IdConsulta),
                      label: consulta.NombreConsulta ?? consulta.nombreConsulta ?? consulta.nombre,
                    }))}
                  />
                </div>

                {!consultaCargada && (
                  <button
                    type="button"
                    className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50"
                    onClick={handleCargarConsulta}
                    disabled={loading || !selectedConsulta}
                  >
                    {loading ? "Cargando..." : "Cargar"}
                  </button>
                )}
              </div>
            </>
          )}
      </div>
    </GlobalModal>
  ) : null;
};

export default ModalFilasCampañas;
