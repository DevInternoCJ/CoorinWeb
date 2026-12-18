import { notificarError } from "../../../../../utils/avisarError";
import React, { useState } from "react";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import ConsorcioLogo from "../../../../../assets/logo_coorin_7.svg";
import { VisitService } from "../../../../../services/visits/VisitService";
import FieldError from "../../../../../components/Formulario/FieldError";
import useZodValidation from "../../../../../hooks/useZodValidation";
import { visitFileSchema } from "../../../../../schemas/formSchemas";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";

const LoadVisitsContent = () => {
  const userData = useUserStore((state) => state.user);
  const [selectedFile, setSelectedFile] = useState(null);
  const [cartera, setCartera] = useState("");
  const [rutaArchivo, setRutaArchivo] = useState("");
  const [archivo, setArchivo] = useState(null);
  const [fileData, setFileData] = useState([]);
  const [, setFileHeaders] = useState([]);
  const [numColumnas, setNumColumnas] = useState(0);
  const [numFilas, setNumFilas] = useState(0);
  const [isValidFormat, setIsValidFormat] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const { errors, validate, clearError, setErrors } = useZodValidation(visitFileSchema);

  // Campos esperados en el archivo Excel (tal cual vienen)
  const camposEsperadosExcel = [
    "Cuenta",
    "MapeoVivienda",
    "ColorFachada",
    "ColorPuerta",
    "ColorHerreria",
    "NivelesPisos",
    "TipoVivienda",
    "NivelEconomico",
    "PropietarioVivienda",
    "AutoMapeo",
    "AutoMarca",
    "AutoModelo",
    "AutoAño",
    "AutoPlacas",
    "PersonaAtendio",
    "Contacto",
    "Parentesco",
    "Situacion",
    "CausaNoPago",
    "FechaVisita",
    "HoraVisita",
    "ClaveVisitador",
    "Observación",
    "Teléfono1Visita",
    "Teléfono2Visita",
    "Teléfono3Visita",
    "Correo",
    "CalleHorizontalNorte",
    "CalleHorizontalSur",
    "CalleVerticalEste",
    "CalleVerticalOeste",
    "Sucursal",
    "PaqueteVisitas",
    "MontoNegociación",
    "FechaPagoNegociación",
    "Herramienta",
    "NúmeroMedidor",
    "EnergíaElectrica",
    "AcuseRequerimiento",
    "FotografíaPredio",
    "Latitud",
    "Longitud",
  ];

  // Legacy (frmCargaVisitas): 36 columnas obligatorias, 42 para la cartera 24; se permiten columnas extra.
  const layoutRequerido = () =>
    String(cartera) === "24" ? camposEsperadosExcel : camposEsperadosExcel.slice(0, 36);

  const validateHeaders = (headers) => {
    const headersNormalized = headers.map((h) => String(h).trim());
    const missingFields = layoutRequerido().filter((campo) => !headersNormalized.includes(campo));
    if (missingFields.length > 0) {
      return { valid: false, message: `Faltan las columnas: ${missingFields.join(", ")}.` };
    }
    return { valid: true, message: "" };
  };

  const processFileData = (data, headers) => {
    setFileHeaders(headers);
    setFileData(data);
    setNumColumnas(headers.length);
    setNumFilas(data.length);

    const validation = validateHeaders(headers);

    if (!validation.valid) {
      setIsValidFormat(false);
      toast.warning(validation.message);
      return;
    }

    // Las fechas y demás datos los valida el backend, como validaFechas del legacy.
    setIsValidFormat(true);
    toast.success(`Archivo válido: ${data.length} filas con ${headers.length} columnas.`);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const fileResult = visitFileSchema.shape.archivo.safeParse(file);
      if (!fileResult.success) {
        setErrors({ archivo: fileResult.error.issues[0]?.message });
        setSelectedFile(null);
        setArchivo(null);
        setRutaArchivo("");
        setFileData([]);
        return;
      }
      clearError("archivo");
      setSelectedFile(file);
      setRutaArchivo(file.name);
      setArchivo(file);

      // Procesar archivo Excel con XLSX
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: "array" });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

          if (jsonData.length > 0) {
            const headers = jsonData[0].map((h) => String(h).trim());
            const rows = jsonData
              .slice(1)
              .filter((row) =>
                row.some((cell) => cell !== undefined && cell !== ""),
              );

            const dataObjects = rows.map((row) => {
              const obj = {};
              headers.forEach((header, index) => {
                obj[header] = row[index] !== undefined ? row[index] : "";
              });
              return obj;
            });

            processFileData(dataObjects, headers);
          } else {
            toast.warning("El archivo está vacío o no contiene datos válidos.");
          }
        } catch {
          toast.warning("No se pudo leer el archivo. Revisa que no esté dañado o abierto en Excel.");
        }
      };
      reader.readAsArrayBuffer(file);
    }
  };

  const handleFileSelect = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,.xlsx";
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        handleFileChange({ target: { files: [file] } });
      }
    };
    input.click();
  };

  const handleUpload = async () => {
    const upload = validate({ idCartera: cartera, archivo: selectedFile, complemento: false });
    if (!upload) {
      toast.warning("Revise la cartera y el archivo seleccionado.");
      return;
    }
    if (!isValidFormat) {
      toast.warning(
        "No se puede cargar el archivo. Los campos no coinciden con el formato esperado.",
      );
      return;
    }
    if (fileData.length === 0) {
      toast.warning("No hay datos para cargar.");
      return;
    }

    setIsLoading(true);

    try {
      // Obtener datos del usuario
      const idEjecutivo = userData?.idEjecutivo ?? userData?.IdEjecutivo;

      if (!idEjecutivo) {
        toast.error("No se pudo obtener el ID del ejecutivo");
        setIsLoading(false);
        return;
      }

      // Construir el body con idCartera, idEjecutivo y el archivo
      const body = {
        idCartera: upload.idCartera,
        idEjecutivo: idEjecutivo,
        archivo: upload.archivo,
      };

      console.log("📤 Enviando carga de visitas:", {
        idCartera: body.idCartera,
        idEjecutivo: body.idEjecutivo,
        archivo: archivo?.name,
        archivoType: archivo?.type,
        archivoSize: archivo?.size,
      });

      // Llamar al servicio
      const response = await VisitService.cargar(body);

      console.log("📥 Respuesta recibida:", response);

      // Procesar respuesta JSON
      if (response.status === 200) {
        console.log("📄 Respuesta JSON del servidor:", response.data);

        // Legacy: "Visitas cargadas: X de N" y las rechazadas en una hoja xIncorrectas_*.
        const resultado = response.data ?? {};
        const leidas = resultado.totalRegistrosLeidos ?? resultado.TotalRegistrosLeidos ?? 0;
        const cargadas = resultado.totalRegistrosCargados ?? resultado.TotalRegistrosCargados ?? 0;
        const errores = resultado.errores ?? resultado.Errores ?? [];
        if (Array.isArray(errores) && errores.length) {
          const marca = new Date().toISOString().slice(2, 19).replace(/[-T:]/g, "");
          exportDataToXLSX(
            errores.map((e) => (typeof e === "object" ? e : { Error: e })),
            `xIncorrectas_${marca}`,
          );
        }
        toast.success(`Visitas cargadas: ${cargadas} de ${leidas}.`);

        // Limpiar el formulario
        setSelectedFile(null);
        setRutaArchivo("");
        setArchivo(null);
        setFileData([]);
        setFileHeaders([]);
        setNumColumnas(0);
        setNumFilas(0);
        setCartera("");
      } else {
        toast.error("Error al cargar el archivo de visitas");
      }
    } catch (error) {
      console.error("❌ Error al cargar visitas:", error);

      notificarError("No se pudo cargar el archivo de visitas.", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <div
        className="flex flex-col items-center w-full"
      >
        {/* Fila con Título, Select Cartera e Input Archivo */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-4 mb-4 items-start">
          {/* Select Cartera */}
          <div className="col-span-1 sm:col-span-5 lg:col-span-4">
            <CatalogSelect
              id="cartera-select"
              label="Cartera"
              value={cartera}
              onChange={(e) => {
                setCartera(e.target.value);
                clearError("idCartera");
              }}
              required
            />
            <FieldError id="idCartera-error" message={errors.idCartera} />
          </div>

          {/* Input con botón anidado */}
          <div className="relative col-span-1 sm:col-span-7 lg:col-span-8">
            <input
              type="text"
              value={rutaArchivo}
              readOnly
              className="peer p-4 pr-24 block w-full bg-surface-secondary border-transparent rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-jerarquia1 focus:border-jerarquia1 focus:pt-6 focus:pb-2 not-placeholder-shown:pt-6 not-placeholder-shown:pb-2 autofill:pt-6 autofill:pb-2"
              id="archivo-input"
              placeholder=" "
            />
            <label
              htmlFor="archivo-input"
              className="absolute top-0 start-0 p-4 h-full truncate pointer-events-none transition ease-in-out duration-100 border border-transparent text-sm peer-focus:text-xs peer-focus:-translate-y-1.5 peer-focus:text-muted-foreground peer-not-placeholder-shown:text-xs peer-not-placeholder-shown:-translate-y-1.5 peer-not-placeholder-shown:text-muted-foreground"
            >
              Archivo
            </label>
            <button
              type="button"
              onClick={handleFileSelect}
              className="btn-info absolute right-2 top-1/2 -translate-y-1/2 px-4 py-1.5 text-sm font-medium rounded"
            >
              Archivo
            </button>
            <FieldError id="archivo-error" message={errors.archivo} className="absolute -bottom-5 start-0" />
          </div>
        </div>

        {/* Tabla de datos */}
        <div className="w-full mt-4 metas-block metas-block-3 bg-surface rounded-lg shadow border border-[var(--color-jerarquia1)] flex flex-col min-w-0 min-h-0 overflow-hidden">
          <div
            className="scrollbar-gray w-full flex-1"
            style={{
              overflowY: "auto",
              overflowX: "auto",
              maxHeight: "60vh",
              minHeight: "0",
            }}
          >
            <table
              className="modal-table"
              style={{ width: "100%", borderCollapse: "collapse" }}
            >
              <thead>
                <tr>
                  {camposEsperadosExcel.map((campo, index) => (
                    <th
                      key={index}
                      style={{
                        whiteSpace: "nowrap",
                        position: "sticky",
                        top: 0,
                        zIndex: 10,
                      }}
                    >
                      {campo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fileData.length === 0 ? (
                  <tr style={{ height: "210px" }}>
                    <td
                      colSpan={camposEsperadosExcel.length}
                      style={{
                        textAlign: "center",
                        verticalAlign: "middle",
                        padding: "8px",
                      }}
                    >
                      <span className="text-muted-foreground text-sm">
                        Seleccione un archivo para subir visitas.
                      </span>
                    </td>
                  </tr>
                ) : (
                  fileData.map((row, index) => (
                    <tr
                      key={index}
                      style={{ borderBottom: "1px solid #e5e7eb" }}
                    >
                      {camposEsperadosExcel.map((campo, idx) => (
                        <td
                          key={idx}
                          style={{
                            padding: "8px",
                            textAlign: "center",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {row[campo] || ""}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Barra inferior con contadores y botón */}
          {fileData.length > 0 && (
            <div className="flex items-center justify-between p-4 border-t border-border bg-surface-secondary">
              {/* Columnas (izquierda) */}
              <div className="flex-1 text-left">
                <span className="text-sm font-medium text-foreground">
                  {numColumnas} Columnas
                </span>
              </div>

              {/* Botón Cargar (centro) */}
              <div className="flex-1 flex justify-center">
                <button
                  type="button"
                  onClick={handleUpload}
                  className="btn-success inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium"
                  disabled={!isValidFormat || isLoading}
                  style={{
                    opacity: !isValidFormat || isLoading ? 0.5 : 1,
                    cursor:
                      !isValidFormat || isLoading ? "not-allowed" : "pointer",
                  }}
                >
                  {isLoading ? (
                    <>
                      <span
                        className="animate-spin motion-reduce:animate-none"
                        style={{
                          display: "inline-block",
                          width: "16px",
                          height: "16px",
                          border: "2px solid #ffffff",
                          borderTop: "2px solid transparent",
                          borderRadius: "50%",
                          marginRight: "8px",
                        }}
                      ></span>
                      Cargando...
                    </>
                  ) : (
                    "Cargar"
                  )}
                </button>
              </div>

              {/* Filas (derecha) */}
              <div className="flex-1 text-right">
                <span className="text-sm font-medium text-foreground">
                  {numFilas} Filas
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default LoadVisitsContent;
