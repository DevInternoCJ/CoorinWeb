import React, { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import ResumenCarga from "../../../../../components/CargaArchivo/ResumenCarga";
import SelectorArchivo from "../../../../../components/CargaArchivo/SelectorArchivo";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import { useCargaPendiente } from "../../../../../components/Modal/cierreProtegido";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import { selectCarteraOptions, useCatalogStore } from "../../../../../contextGlobal/catalogStore";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { visitFileSchema } from "../../../../../schemas/formSchemas";
import { VisitService } from "../../../../../services/visits/VisitService";
import { notificarError } from "../../../../../utils/avisarError";
import { motivoCarga } from "../../../../../utils/motivoCarga";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";
import { EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion } from "../../consultations/information/FormularioInformacion";
import Casilla from "../accionamientos/Casilla";
import { filasParaTabla } from "../accionamientos/leerExcel";
import ErroresArchivo from "../managements/ErroresArchivo";
import { leerVisitas, revisarFechas } from "./revisarVisitas";

const COLUMNAS = [
    "Cuenta", "MapeoVivienda", "ColorFachada", "ColorPuerta", "ColorHerreria", "NivelesPisos", "TipoVivienda",
    "NivelEconomico", "PropietarioVivienda", "AutoMapeo", "AutoMarca", "AutoModelo", "AutoAño", "AutoPlacas",
    "PersonaAtendio", "Contacto", "Parentesco", "Situacion", "CausaNoPago", "FechaVisita", "HoraVisita",
    "ClaveVisitador", "Observación", "Teléfono1Visita", "Teléfono2Visita", "Teléfono3Visita", "Correo",
    "CalleHorizontalNorte", "CalleHorizontalSur", "CalleVerticalEste", "CalleVerticalOeste", "Sucursal",
    "PaqueteVisitas", "MontoNegociación", "FechaPagoNegociación", "Herramienta",
];
const COLUMNAS_CARTERA_24 = [...COLUMNAS, "NúmeroMedidor", "EnergíaElectrica", "AcuseRequerimiento", "FotografíaPredio", "Latitud", "Longitud"];
const numero = (valor) => valor.toLocaleString("es-MX");

const LoadVisits = () => {
    const idEjecutivo = useUserStore((state) => state.user?.idEjecutivo ?? state.user?.IdEjecutivo);
    const [cartera, setCartera] = useState("");
    const [complemento, setComplemento] = useState(false);
    const [archivo, setArchivo] = useState(null);
    const [contenido, setContenido] = useState(null);
    const [resumen, setResumen] = useState(null);
    const [ocupado, setOcupado] = useState("");
    const [confirmar, setConfirmar] = useState(false);
    // Si se elige otro archivo o se cierra, la lectura anterior se descarta.
    const turno = useRef(0);

    useEffect(() => () => { turno.current += 1; }, []);

    // Legacy (frmCargaVisitas): la cartera 24 lleva 42 columnas; se permiten columnas adicionales.
    const columnas = cartera === "24" ? COLUMNAS_CARTERA_24 : COLUMNAS;
    const errores = useMemo(() => {
        if (!contenido) return [];
        const faltantes = columnas.filter((columna) => !contenido.encabezados.includes(columna));
        if (faltantes.length) return [`Faltan las columnas: ${faltantes.join(", ")}.`];
        if (!contenido.filas.length) return ["El archivo no tiene filas para cargar."];
        return revisarFechas(contenido);
    }, [contenido, columnas]);
    const rows = useMemo(() => (contenido ? filasParaTabla(contenido) : []), [contenido]);
    const listo = Boolean(contenido) && !errores.length;
    const nombreCartera = useCatalogStore((state) => selectCarteraOptions(state).find((opcion) => String(opcion.value) === cartera)?.label);
    useCargaPendiente(listo && archivo, ocupado === "cargar");

    const elegir = async (file) => {
        const valido = visitFileSchema.shape.archivo.safeParse(file);
        if (!valido.success) return notificarError(valido.error.issues[0].message);
        const actual = ++turno.current;
        setArchivo(file);
        setContenido(null);
        setResumen(null);
        setOcupado("leer");
        try {
            const leido = await leerVisitas(file);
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
        if (!idEjecutivo) return notificarError("No se encontró el ejecutivo de la sesión. Vuelve a iniciar sesión.");
        setOcupado("cargar");
        try {
            const { data } = await VisitService.cargar({ idCartera: Number(cartera), archivo, complemento });
            const leidos = data?.totalRegistrosLeidos ?? data?.TotalRegistrosLeidos ?? 0;
            const cargados = data?.totalRegistrosCargados ?? data?.TotalRegistrosCargados ?? 0;
            // Legacy: las visitas rechazadas se guardan en una hoja xIncorrectas.
            const filas = (data?.errores ?? data?.Errores ?? []).map((fila) => (fila && typeof fila === "object" ? fila : { Error: fila }));
            const nombreExcel = `xIncorrectas_${new Date().toISOString().slice(2, 19).replace(/[-T:]/g, "")}`;
            if (filas.length) exportDataToXLSX(filas, nombreExcel);
            const texto = `Visitas cargadas: ${numero(cargados)} de ${numero(leidos)}.`;
            if (filas.length || !cargados) toast.warning(texto);
            else toast.success(texto);
            setResumen({ archivo: archivo.name, leidos, cargados, rechazados: filas.length, filas, nombreExcel });
            // Se limpia para no cargar dos veces el mismo archivo.
            setArchivo(null);
            setContenido(null);
        } catch (error) {
            notificarError("No se pudo cargar el archivo de visitas.", error);
        } finally {
            setOcupado("");
        }
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion
                titulo="Carga de visitas"
                onSubmit={() => setConfirmar(true)}
                ocupado={ocupado === "cargar"}
                accionDeshabilitada={!listo || !cartera || Boolean(ocupado)}
                motivo={motivoCarga({ cartera, archivo, leyendo: ocupado === "leer", listo })}
                accion="Cargar visitas"
                accionOcupado="Cargando…"
                ayuda={cartera ? undefined : "De la cartera dependen las columnas del archivo."}
            >
                <CatalogSelect id="cartera-select" label="Cartera" value={cartera} onChange={(event) => setCartera(event.target.value)} required />
                <SelectorArchivo id="archivo-input" archivo={archivo} onElegir={elegir} accept=".xlsx,.xls" etiqueta="Archivo de visitas" ocupado={Boolean(ocupado)} formato="visitas" columnas={columnas} className="sm:col-span-2" />
                <Casilla checked={complemento} onChange={setComplemento}>Cargar en complemento</Casilla>
            </FormularioInformacion>
            <ErroresArchivo errores={errores} />
            <ResumenCarga resumen={resumen} />
            {rows.length > 0
                ? <ResultadosInformacion key={turno.current} titulo={listo ? `Archivo listo para cargar: ${numero(rows.length)} registros` : "Contenido del archivo"} rows={rows} />
                : ocupado === "leer"
                    ? <EstadoInformacion titulo="Revisando el archivo…" />
                    : <EstadoInformacion titulo={resumen ? "Puedes elegir otro archivo" : "Elige el Excel con las visitas"} detalle="Aquí verás los registros antes de cargarlos." />}
            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={cargar} title="Confirmar carga" confirmText="Cargar visitas">
                <p>¿Cargar {numero(rows.length)} visitas en {nombreCartera ?? "la cartera elegida"}?</p>
                {complemento && <p className="text-muted-foreground">Se guardarán en complemento.</p>}
            </ConfirmModal>
        </SeccionInformacion>
    );
};

export default LoadVisits;
