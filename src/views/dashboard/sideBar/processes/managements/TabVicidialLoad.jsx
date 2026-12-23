import React, { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import ResumenCarga from "../../../../../components/CargaArchivo/ResumenCarga";
import SelectorArchivo from "../../../../../components/CargaArchivo/SelectorArchivo";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import { useCargaPendiente } from "../../../../../components/Modal/cierreProtegido";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import { FORMATOS } from "../../../../../config/formatosCarga";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { uploadVicidialAttempts } from "../../../../../services/processes/GestionesService";
import { notificarError } from "../../../../../utils/avisarError";
import { motivoCarga } from "../../../../../utils/motivoCarga";
import {
    EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion,
} from "../../consultations/information/FormularioInformacion";
import { filasNumeradas } from "../accionamientos/leerExcel";
import ErroresArchivo from "./ErroresArchivo";

const TITULO = "Carga de intentos Vicidial";
const COLUMNAS = FORMATOS.vicidial.columnas;

const valorDe = (respuesta, ...claves) => claves.map((clave) => respuesta?.[clave]).find((valor) => valor !== undefined && valor !== null);

const leerArchivo = async (file) => {
    const libro = XLSX.read(await file.arrayBuffer(), { type: "array", raw: false });
    const datos = filasNumeradas(libro.Sheets[libro.SheetNames[0]], { defval: "" }).slice(1);
    if (!datos.length) return { rows: [], errores: ["El archivo debe incluir encabezados y al menos un registro."] };
    const errores = datos.flatMap(({ fila, numero: numeroFila }) => (
        fila.length === 5 || fila.length === 6 ? [] : [{ fila: numeroFila, columna: "Columnas", motivo: `Tiene ${fila.length}; se esperan 5 o 6`, dato: "" }]
    ));
    if (errores.length) return { rows: [], errores };
    // Con 5 columnas, la fecha de la llamada se usa también como la segunda.
    const rows = datos.map(({ fila }) => {
        const valores = fila.length === 5 ? [fila[0], ...fila] : fila;
        return Object.fromEntries(COLUMNAS.map((columna, i) => [columna, valores[i]]));
    });
    return { rows, errores: [] };
};

const TabVicidialLoad = () => {
    const user = useUserStore((state) => state.user);
    const idEjecutivo = user?.idEjecutivo ?? user?.IdEjecutivo ?? user?.id;
    const [cartera, setCartera] = useState(() => String((user?.idCartera ?? user?.IdCartera) || ""));
    const [archivo, setArchivo] = useState(null);
    const [contenido, setContenido] = useState(null);
    const [resumen, setResumen] = useState(null);
    const [confirmar, setConfirmar] = useState(false);
    const [ocupado, setOcupado] = useState("");
    // Si se elige otro archivo o se cierra, la lectura anterior se descarta.
    const turno = useRef(0);

    useEffect(() => () => { turno.current += 1; }, []);

    const elegir = async (file) => {
        if (!/\.(csv|xlsx)$/i.test(file.name)) {
            notificarError("Selecciona un archivo CSV o Excel .xlsx.");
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
            notificarError("No se pudo leer el archivo. Revisa que sea un CSV o Excel válido.");
        } finally {
            if (actual === turno.current) setOcupado("");
        }
    };

    const cargar = async () => {
        setConfirmar(false);
        setOcupado("cargar");
        try {
            const respuesta = await uploadVicidialAttempts({ idCartera: Number(cartera), idEjecutivo: Number(idEjecutivo), archivo });
            const correcto = Boolean(valorDe(respuesta, "success", "Success"));
            const mensaje = valorDe(respuesta, "message", "Message") || (correcto ? "La carga de intentos finalizó." : "El servidor no confirmó la carga.");
            if (!correcto) {
                toast.error(mensaje, { duration: 8000 });
                return;
            }
            const insertadas = valorDe(respuesta, "insertadas", "Insertadas");
            toast.success(mensaje);
            // Se limpia para no cargar dos veces el mismo archivo.
            setArchivo(null);
            setContenido(null);
            setResumen({ archivo: archivo.name, mensaje, leidos: contenido.rows.length, cargados: insertadas });
        } catch (error) {
            notificarError("No fue posible cargar los intentos de Vicidial.", error);
        } finally {
            setOcupado("");
        }
    };

    const listo = Boolean(contenido) && !contenido.errores.length;
    useCargaPendiente(listo && archivo, ocupado === "cargar");

    const estado = () => {
        if (!idEjecutivo) return { titulo: "No se encontró el ejecutivo de la sesión", detalle: "Vuelve a iniciar sesión para cargar archivos.", tono: "alerta" };
        if (ocupado === "leer") return { titulo: "Revisando el archivo…" };
        if (resumen) return { titulo: "Puedes elegir otro archivo", detalle: "Aquí verás los registros antes de cargarlos." };
        return { titulo: "Elige el archivo con los intentos", detalle: "Aquí verás los registros antes de cargarlos." };
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion
                titulo={TITULO}
                onSubmit={() => setConfirmar(true)}
                ocupado={ocupado === "cargar"}
                accionDeshabilitada={!listo || !cartera || !idEjecutivo || Boolean(ocupado)}
                motivo={motivoCarga({ cartera, archivo, leyendo: ocupado === "leer", listo })}
                accion="Cargar intentos"
                accionOcupado="Cargando…"
                ayuda="Puede ser Excel (.xlsx) o CSV, con encabezados y 5 o 6 columnas."
            >
                <CatalogSelect id="vicidial-cartera" label="Cartera" value={cartera} onChange={(event) => setCartera(event.target.value)} required />
                <SelectorArchivo id="vicidial-archivo" archivo={archivo} onElegir={elegir} accept=".csv,.xlsx" etiqueta="Archivo de intentos" formato="vicidial" columnas={COLUMNAS} ocupado={Boolean(ocupado)} className="sm:col-span-2" />
            </FormularioInformacion>
            {contenido && <ErroresArchivo errores={contenido.errores} />}
            <ResumenCarga resumen={resumen} />
            {contenido?.rows.length
                ? <ResultadosInformacion key={turno.current} titulo="Archivo listo para cargar" rows={contenido.rows} />
                : <EstadoInformacion {...estado()} />}
            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={cargar} title="Confirmar carga" confirmText="Cargar intentos">
                <p>¿Cargar {(contenido?.rows.length ?? 0).toLocaleString("es-MX")} intentos en la cartera elegida?</p>
            </ConfirmModal>
        </SeccionInformacion>
    );
};

export default TabVicidialLoad;
