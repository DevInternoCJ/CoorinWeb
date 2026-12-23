import React, { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import ResumenCarga from "../../../../../components/CargaArchivo/ResumenCarga";
import SelectorArchivo from "../../../../../components/CargaArchivo/SelectorArchivo";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import { useCargaPendiente } from "../../../../../components/Modal/cierreProtegido";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { gestionUploadSchema } from "../../../../../schemas/formSchemas";
import { ManagmentLoadFile } from "../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../utils/avisarError";
import { motivoCarga } from "../../../../../utils/motivoCarga";
import { comoXlsx } from "../../../../../utils/comoXlsx";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";
import {
    EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion,
} from "../../consultations/information/FormularioInformacion";
import ErroresArchivo from "./ErroresArchivo";
import { filasNumeradas } from "../accionamientos/leerExcel";
import { camposEsperadosExcel, textoDeExcel, validateAllData, validateHeaders } from "./validarGestiones";

const TITULO = "Carga complemento";
const numero = (valor) => valor.toLocaleString("es-MX");

const leerArchivo = async (file) => {
    const libro = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: "array", raw: true });
    const [primera, ...registros] = filasNumeradas(libro.Sheets[libro.SheetNames[0]]);
    const encabezados = Array.from(primera?.fila ?? [], (valor) => String(valor ?? "").trim());
    const numeros = registros.map((registro) => registro.numero);
    const rows = registros
        .map(({ fila }) => Object.fromEntries(encabezados.map((campo, i) => [campo, textoDeExcel(campo, fila[i] ?? "")])));
    if (!rows.length) return { rows, errores: ["El archivo está vacío o no contiene registros."] };
    if (encabezados.length !== camposEsperadosExcel.length) {
        return { rows, errores: [`El archivo tiene ${encabezados.length} columnas y se esperan ${camposEsperadosExcel.length}.`, validateHeaders(encabezados).message].filter(Boolean) };
    }
    const validacion = validateHeaders(encabezados);
    return { rows, errores: validacion.valid ? validateAllData(rows, numeros) : [validacion.message] };
};

const TabComplementLoad = () => {
    const idEjecutivo = useUserStore((state) => state.user?.idEjecutivo ?? 0);
    const [cartera, setCartera] = useState("");
    const [archivo, setArchivo] = useState(null);
    const [contenido, setContenido] = useState(null);
    const [resumen, setResumen] = useState(null);
    const [confirmar, setConfirmar] = useState(false);
    const [ocupado, setOcupado] = useState("");
    // Si se elige otro archivo o se cierra, la lectura anterior se descarta.
    const turno = useRef(0);

    useEffect(() => () => { turno.current += 1; }, []);

    const elegir = async (file) => {
        const valido = gestionUploadSchema.shape.archivo.safeParse(file);
        if (!valido.success) {
            notificarError(valido.error.issues[0].message);
            return;
        }
        const actual = ++turno.current;
        setArchivo(file);
        setContenido(null);
        setResumen(null);
        setOcupado("leer");
        try {
            const leido = await leerArchivo(file);
            if (actual === turno.current) setContenido(leido);
        } catch {
            if (actual !== turno.current) return;
            setArchivo(null);
            notificarError("No se pudo leer el archivo. Revisa que no esté dañado o abierto en Excel.");
        } finally {
            if (actual === turno.current) setOcupado("");
        }
    };

    const cargar = async () => {
        setConfirmar(false);
        const datos = gestionUploadSchema.safeParse({ idCartera: cartera, archivo });
        if (!datos.success) {
            notificarError(datos.error.issues[0].message);
            return;
        }
        setOcupado("cargar");
        try {
            const result = await ManagmentLoadFile({
                Archivo: await comoXlsx(datos.data.archivo),
                IdCartera: datos.data.idCartera,
                IdEjecutivo: idEjecutivo,
            });
            const respuesta = result.data instanceof ArrayBuffer ? JSON.parse(new TextDecoder("utf-8").decode(result.data)) : result.data;
            if (!respuesta) throw new Error("El servidor no confirmó la carga. Consulta las gestiones antes de repetirla.");

            const insertados = respuesta.insertados ?? 0;
            const rechazadas = Array.isArray(respuesta.errores) ? respuesta.errores : [];
            // Legacy: las gestiones rechazadas se guardan en una hoja xIncorrectas.
            const filas = rechazadas.map((fila) => (fila && typeof fila === "object" ? fila : { Error: fila }));
            const nombreExcel = `xIncorrectas_${new Date().toISOString().slice(2, 19).replace(/[-T:]/g, "")}`;
            if (filas.length) exportDataToXLSX(filas, nombreExcel);
            const resultado = { archivo: archivo.name, leidos: respuesta.total ?? contenido.rows.length, cargados: insertados, rechazados: filas.length, filas, nombreExcel };
            // NORI marca success=false aunque solo se rechace una parte del archivo.
            if (!respuesta.success && insertados <= 0) {
                toast.error(respuesta.message || "No se cargó ninguna gestión.", { duration: 8000 });
                setResumen({ ...resultado, mensaje: respuesta.message || "No se cargó ninguna gestión." });
                return;
            }
            const texto = `Gestiones cargadas: ${numero(insertados)} de ${numero(respuesta.total ?? insertados)}.`;
            if (rechazadas.length) toast.warning(`${texto} Las ${numero(rechazadas.length)} rechazadas están en el Excel descargado; corrige y vuelve a subir solo esas.`, { duration: 10000 });
            else toast.success(texto, { duration: 5000 });
            // Se limpia también con carga parcial, para no subir dos veces lo ya insertado.
            setArchivo(null);
            setContenido(null);
            setResumen(resultado);
        } catch (error) {
            notificarError("No se pudieron cargar las gestiones complemento.", error);
        } finally {
            setOcupado("");
        }
    };

    const listo = Boolean(contenido) && !contenido.errores.length;
    useCargaPendiente(listo && archivo, ocupado === "cargar");

    const estado = () => {
        if (ocupado === "leer") return { titulo: "Revisando el archivo…" };
        if (resumen) return { titulo: "Puedes elegir otro archivo", detalle: "Aquí verás los registros y los errores antes de cargarlos." };
        return { titulo: "Elige el archivo con las gestiones", detalle: "Aquí verás los registros y los errores antes de cargarlos." };
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion
                titulo={TITULO}
                onSubmit={() => setConfirmar(true)}
                ocupado={ocupado === "cargar"}
                accionDeshabilitada={!listo || !cartera || Boolean(ocupado)}
                motivo={motivoCarga({ cartera, archivo, leyendo: ocupado === "leer", listo })}
                accion="Cargar gestiones"
                accionOcupado="Cargando…"
                ayuda="Puede ser Excel o CSV."
            >
                <CatalogSelect id="carga-complemento-cartera" label="Cartera" value={cartera} onChange={(event) => setCartera(event.target.value)} required />
                <SelectorArchivo id="carga-complemento-archivo" archivo={archivo} onElegir={elegir} accept=".csv,.xlsx,.xls" etiqueta="Archivo de gestiones" formato="gestiones" columnas={camposEsperadosExcel} ocupado={Boolean(ocupado)} className="sm:col-span-2" />
            </FormularioInformacion>
            {contenido && <ErroresArchivo errores={contenido.errores} />}
            <ResumenCarga resumen={resumen} />
            {contenido?.rows.length
                ? <ResultadosInformacion key={turno.current} titulo={listo ? "Archivo listo para cargar" : "Contenido del archivo"} rows={contenido.rows} />
                : <EstadoInformacion {...estado()} />}
            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={cargar} title="Confirmar carga" confirmText="Cargar gestiones">
                <p>¿Cargar {numero(contenido?.rows.length ?? 0)} gestiones en la cartera elegida?</p>
            </ConfirmModal>
        </SeccionInformacion>
    );
};

export default TabComplementLoad;
