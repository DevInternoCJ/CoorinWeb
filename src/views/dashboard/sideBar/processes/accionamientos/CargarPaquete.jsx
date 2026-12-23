import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import ResumenCarga from "../../../../../components/CargaArchivo/ResumenCarga";
import SelectorArchivo from "../../../../../components/CargaArchivo/SelectorArchivo";
import ConfirmModal from "../../../../../components/Modal/ConfirmModal";
import { useCargaPendiente } from "../../../../../components/Modal/cierreProtegido";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import DatePicker from "../../../../../components/Select/DatePicker";
import FloatingInput from "../../../../../components/Select/FloatingInput";
import { useCatalogStore } from "../../../../../contextGlobal/catalogStore";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { postAccionamientosCarga } from "../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../utils/avisarError";
import { motivoCarga } from "../../../../../utils/motivoCarga";
import { hoyLocalIso } from "../../../../../utils/fechaLocal";
import { CampoCartera, EstadoInformacion, FormularioInformacion, ResultadosInformacion } from "../../consultations/information/FormularioInformacion";
import { useCarteraConConsultas } from "../../consultations/information/useFiltrosInformacion";
import ErroresArchivo from "../managements/ErroresArchivo";
import Casilla from "./Casilla";
import { filasParaTabla } from "./leerExcel";
import { ACERCAMIENTOS_CARGA, admiteTipoMensaje, columnasCarga, fechaMinimaCarga, requierePaquete, revisarColumnas } from "./reglasCarga";
import { useArchivoExcel } from "./useArchivoExcel";

const fechaCorta = (iso) => iso.split("-").reverse().join("/");
const numero = (valor) => Number(valor ?? 0).toLocaleString("es-MX");

export default function CargarPaquete() {
    const usuario = useUserStore((state) => state.user?.usuario ?? state.user?.Usuario ?? "");
    const valoresFor = useCatalogStore((state) => state.valoresFor);
    const filtros = useCarteraConConsultas(false);
    const { cartera, carterasOptions } = filtros;
    const [acercamiento, setAcercamiento] = useState("");
    const [fecha, setFecha] = useState(() => hoyLocalIso());
    const [nombre, setNombre] = useState("");
    const [descripcion, setDescripcion] = useState("");
    const [usarComplemento, setUsarComplemento] = useState(false);
    const [conTipoMensaje, setConTipoMensaje] = useState(false);
    const [resultado, setResultado] = useState(null);
    const [cargando, setCargando] = useState(false);
    const [confirmar, setConfirmar] = useState(false);
    const { archivo, contenido, leyendo, elegir, limpiar } = useArchivoExcel(() => setResultado(null));

    const minima = fechaMinimaCarga(cartera, usuario);
    const hoy = hoyLocalIso();
    const pidePaquete = requierePaquete(cartera);
    const tieneTipoMensaje = conTipoMensaje && admiteTipoMensaje(cartera, acercamiento);

    // Las columnas dependen de la cartera y del acercamiento: el archivo se vuelve a revisar si cambian.
    const columnas = useMemo(() => (acercamiento ? columnasCarga(cartera, acercamiento, tieneTipoMensaje) : null), [cartera, acercamiento, tieneTipoMensaje]);
    const errores = useMemo(() => (contenido && columnas ? revisarColumnas(contenido, columnas) : []), [contenido, columnas]);
    const listo = Boolean(contenido && columnas) && !errores.length;
    const rows = useMemo(() => (contenido ? filasParaTabla(contenido, listo ? columnas : undefined) : []), [contenido, columnas, listo]);
    const rechazadas = resultado?.filas ?? [];
    useCargaPendiente(listo && archivo, cargando);

    const pedirConfirmacion = () => {
        if (pidePaquete && (!nombre.trim() || !descripcion.trim())) return notificarError("Escribe el nombre y la descripción del paquete.");
        if (!fecha || fecha < minima || fecha > hoy) {
            return notificarError(minima === hoy ? "Esta cartera solo permite la fecha de hoy." : `Elige una fecha entre el ${fechaCorta(minima)} y el ${fechaCorta(hoy)}.`);
        }
        setConfirmar(true);
    };

    const cargar = async () => {
        setConfirmar(false);
        setCargando(true);
        try {
            const data = await postAccionamientosCarga({
                idCartera: cartera,
                idAcercamiento: acercamiento,
                nombrePaquete: nombre.trim(),
                descripcion: descripcion.trim(),
                usarComplemento,
                tieneTipoMensaje,
                fechaAccionamiento: fecha,
                archivo,
            });
            const texto = `Accionamientos cargados: ${numero(data?.totalRegistrosCargados)} de ${numero(data?.totalRegistrosLeidos)}.`;
            const noCargados = data?.registrosConError ?? [];
            if (noCargados.length || !data?.totalRegistrosCargados) toast.warning(texto);
            else toast.success(texto);
            setResultado({
                archivo: archivo.name,
                leidos: data?.totalRegistrosLeidos,
                cargados: data?.totalRegistrosCargados,
                rechazados: noCargados.length,
                filas: noCargados,
                nombreExcel: `accionamientos_no_cargados_${hoyLocalIso()}`,
            });
            // Se limpia para no cargar dos veces el mismo paquete.
            limpiar();
            setNombre("");
            setDescripcion("");
        } catch (causa) {
            notificarError("No se pudo cargar el archivo de accionamientos.", causa);
        } finally {
            setCargando(false);
        }
    };

    const estado = () => {
        if (leyendo) return { titulo: "Revisando el archivo…" };
        if (resultado) return { titulo: "Puedes elegir otro archivo", detalle: "Aquí verás los registros antes de cargarlos." };
        return { titulo: "Elige el Excel con los accionamientos", detalle: "Aquí verás los registros antes de cargarlos." };
    };

    const nombreCartera = carterasOptions.find((opcion) => opcion.value === String(cartera))?.label;
    const nombreAcercamiento = valoresFor(8, ACERCAMIENTOS_CARGA).find((item) => String(item.idValor) === String(acercamiento))?.valor;

    return (
        <>
            <FormularioInformacion
                titulo="Carga de accionamientos"
                onSubmit={pedirConfirmacion}
                ocupado={cargando}
                accionDeshabilitada={!listo || !cartera || leyendo}
                motivo={cartera && !columnas ? "Elige el acercamiento para continuar." : motivoCarga({ cartera, archivo, leyendo, listo })}
                accion="Cargar accionamientos"
                accionOcupado="Cargando…"
                ayuda={columnas ? undefined : "La plantilla y el formato dependen del acercamiento."}
            >
                <CampoCartera id="carga-accionamientos" filtros={filtros} />
                <CatalogSelect id="carga-accionamientos-acercamiento" label="Acercamiento" catalogId={8} filter={ACERCAMIENTOS_CARGA} value={acercamiento} onChange={(event) => setAcercamiento(event.target.value)} required />
                <DatePicker id="carga-accionamientos-fecha" label="Fecha de accionamiento" value={fecha} onChange={setFecha} min={minima} max={hoy} required />
                <FloatingInput id="carga-accionamientos-nombre" label={pidePaquete ? "Nombre del paquete" : "Nombre (opcional)"} value={nombre} onChange={(event) => setNombre(event.target.value)} maxLength={50} autoComplete="off" required={pidePaquete} />
                <FloatingInput id="carga-accionamientos-descripcion" label={pidePaquete ? "Descripción" : "Descripción (opcional)"} value={descripcion} onChange={(event) => setDescripcion(event.target.value)} maxLength={100} autoComplete="off" required={pidePaquete} />
                <SelectorArchivo id="carga-accionamientos-archivo" archivo={archivo} onElegir={elegir} accept=".xlsx,.xls" etiqueta="Archivo de accionamientos" formato="accionamientos" columnas={columnas} ocupado={leyendo} className="sm:col-span-2" />
                <Casilla checked={usarComplemento} onChange={setUsarComplemento}>Guardar en complemento</Casilla>
                {admiteTipoMensaje(cartera, acercamiento) && <Casilla checked={conTipoMensaje} onChange={setConTipoMensaje}>Incluye tipo de mensaje</Casilla>}
            </FormularioInformacion>
            <ErroresArchivo errores={errores} />
            <ResumenCarga resumen={resultado} />
            {rechazadas.length > 0 ? (
                <ResultadosInformacion key="rechazadas" titulo={`Registros no cargados: ${numero(rechazadas.length)}`} rows={rechazadas} />
            ) : rows.length > 0 ? (
                <ResultadosInformacion key={`${archivo?.lastModified}-${listo}`} titulo={listo ? "Archivo listo para cargar" : "Contenido del archivo"} rows={rows} />
            ) : <EstadoInformacion {...estado()} />}
            <ConfirmModal isOpen={confirmar} onClose={() => setConfirmar(false)} onConfirm={cargar} title="Confirmar carga" confirmText="Cargar">
                <p>¿Cargar {numero(rows.length)} accionamientos de {nombreAcercamiento} en {nombreCartera}?</p>
                <p className="text-muted-foreground">
                    Fecha: {fecha && fechaCorta(fecha)}{fecha < hoy ? " (anterior a hoy)" : ""}.{usarComplemento ? " Se guardarán en complemento." : ""}
                </p>
            </ConfirmModal>
        </>
    );
}
