import React, { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import CatalogSelect from "../Select/CatalogSelect";
import ConfirmModal from "../Modal/ConfirmModal";
import { modalButton } from "../Modal/modalStyles";
import { useUserStore } from "../../contextGlobal/userStore";
import GespaUploadService from "../../services/gespa/GespaUploadService";
import { notificarError } from "../../utils/avisarError";
import { exportDataToXLSX } from "../../utils/ExcelExporter";
import { EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion } from "../../views/dashboard/sideBar/consultations/information/FormularioInformacion";
import { useCargaPendiente } from "../Modal/cierreProtegido";
import ResumenCarga from "./ResumenCarga";
import SelectorArchivo from "./SelectorArchivo";

const SIN_DATOS = {};
const numero = (valor) => valor.toLocaleString("es-MX");

// Un archivo sin encabezados puede traer títulos vacíos o repetidos.
const filasDeVista = ({ columnas, vistaPrevia }) => {
    const titulos = columnas.map((columna, i) => (columna && columnas.indexOf(columna) === i ? columna : `${columna || "Columna"} ${i + 1}`));
    return vistaPrevia.map((fila) => Object.fromEntries(titulos.map((titulo, i) => [titulo, fila[i]])));
};

/**
 * Carga por archivo de Gespa: NORI valida el libro al elegirlo y, tras confirmar, lo procesa.
 * @param {string} ruta - definicion, bloqueo, arrepentimientos o comentarios
 * @param {string[]} columnas - columnas del archivo, en orden
 * @param {object} [datos] - campos adicionales; si cambian se conserva el archivo
 * @param {Array<{label, tone, datos, pregunta}>} acciones - pregunta recibe el total de registros
 * @param {() => string} [validarDatos] - mensaje si falta algo antes de confirmar
 * @param {string} [nombreResultado] - nombre del Excel con las filas que devuelve NORI
 * @param {boolean} [resultadoRechazado] - si esas filas son las que no se cargaron
 * @param {React.ReactNode} [children] - Campos adicionales, junto a la cartera
 */
const CargaGespa = ({ ruta, columnas, datos = SIN_DATOS, acciones, validarDatos, conEncabezado = false, nombreResultado = "resultado", resultadoRechazado = false, children }) => {
    const carteraFija = useUserStore((state) => state.user?.idCartera);
    const revision = useRef(0);
    const [cartera, setCartera] = useState(carteraFija ? String(carteraFija) : "");
    const [encabezado, setEncabezado] = useState(true);
    const [archivo, setArchivo] = useState(null);
    const [vista, setVista] = useState(null);
    const [ocupado, setOcupado] = useState("");
    const [pendiente, setPendiente] = useState(null);
    const [resumen, setResumen] = useState(null);
    useCargaPendiente(vista?.total > 0 && archivo, ocupado === "cargar");

    const comunes = (conTitulos = encabezado) => ({
        ...datos,
        idCartera: cartera,
        ...(conEncabezado && { tieneEncabezado: conTitulos }),
    });

    const limpiar = () => {
        revision.current += 1;
        setArchivo(null);
        setVista(null);
    };

    // Al desmontar se ignora la revisión en curso.
    useEffect(() => () => { revision.current += 1; }, []);

    const revisar = async (file, conTitulos) => {
        const turno = ++revision.current;
        setArchivo(file);
        setVista(null);
        setResumen(null);
        setOcupado("revisar");
        try {
            const respuesta = await GespaUploadService.validar(ruta, file, comunes(conTitulos));
            if (turno === revision.current) setVista(respuesta);
        } catch (error) {
            if (turno !== revision.current) return;
            limpiar();
            notificarError("No fue posible leer el archivo.", error);
        } finally {
            setOcupado((actual) => (actual === "revisar" ? "" : actual));
        }
    };

    const elegir = (file) => {
        if (!cartera) return notificarError("Selecciona una cartera antes de elegir el archivo.");
        if (!/\.xlsx?$/i.test(file.name)) return notificarError("Selecciona un libro de Excel (.xlsx o .xls).");
        revisar(file, encabezado);
    };

    const filas = useMemo(() => (vista ? filasDeVista(vista) : []), [vista]);

    const pedirConfirmacion = (accion) => {
        const falta = validarDatos?.();
        if (falta) return notificarError(falta);
        setPendiente(accion);
    };

    const cargar = async () => {
        const accion = pendiente;
        setPendiente(null);
        setOcupado("cargar");
        try {
            const respuesta = await GespaUploadService.cargar(ruta, archivo, { ...comunes(), ...accion.datos });
            const filas = respuesta?.resultado ?? [];
            const nombreExcel = `${nombreResultado}_${new Date().toISOString().slice(2, 19).replace(/[-T:]/g, "")}`;
            if (filas.length) exportDataToXLSX(filas, nombreExcel);
            const leidos = respuesta?.total ?? vista.total;
            setResumen({
                archivo: archivo.name,
                mensaje: respuesta?.mensaje || "Archivo procesado.",
                leidos,
                ...(resultadoRechazado && { cargados: leidos - filas.length, rechazados: filas.length }),
                filas,
                nombreExcel,
                textoExcel: resultadoRechazado ? undefined : "Descargar resultado",
            });
            toast.success(respuesta?.mensaje || "Archivo procesado.", {
                duration: 10000,
                description: filas.length ? `Se descargó un Excel con ${filas.length} registros.` : undefined,
            });
            // Se limpia para no procesar dos veces el mismo archivo.
            limpiar();
        } catch (error) {
            notificarError("No fue posible procesar el archivo.", error);
        } finally {
            setOcupado("");
        }
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion titulo="Carga por archivo" onSubmit={() => {}} deshabilitado={Boolean(ocupado)}>
                <CatalogSelect
                    id={`carga-${ruta}-cartera`}
                    label="Cartera"
                    value={cartera}
                    onChange={(event) => setCartera(event.target.value)}
                    disabled={Boolean(carteraFija)}
                    required
                />
                {children}
                <SelectorArchivo id={`carga-${ruta}-archivo`} archivo={archivo} onElegir={elegir} accept=".xlsx,.xls" etiqueta="Libro de Excel" formato={ruta} columnas={columnas} className="sm:col-span-2" />
                {conEncabezado && (
                    <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-foreground">
                        <input
                            type="checkbox"
                            checked={encabezado}
                            onChange={(event) => {
                                setEncabezado(event.target.checked);
                                if (archivo) revisar(archivo, event.target.checked);
                            }}
                            className="modal-checkbox"
                        />
                        La primera fila tiene encabezados
                    </label>
                )}
            </FormularioInformacion>

            <ResumenCarga resumen={resumen} />

            {filas.length > 0 ? (
                <ResultadosInformacion
                    titulo={filas.length < vista.total ? `Vista previa: ${numero(filas.length)} de ${numero(vista.total)} registros` : `${numero(vista.total)} registros listos`}
                    rows={filas}
                    acciones={acciones.map((accion) => (
                        <button key={accion.label} type="button" className={modalButton[accion.tone ?? "primary"]} disabled={Boolean(ocupado)} onClick={() => pedirConfirmacion(accion)}>
                            {ocupado === "cargar" ? "Procesando…" : accion.label}
                        </button>
                    ))}
                />
            ) : ocupado === "revisar" ? (
                <EstadoInformacion titulo="Revisando el archivo…" />
            ) : vista ? (
                <EstadoInformacion titulo="El archivo no tiene registros" detalle="Elige otro libro de Excel." />
            ) : (
                <EstadoInformacion titulo={resumen ? "Puedes elegir otro archivo" : "Elige la cartera y el libro de Excel"} detalle="Aquí verás los registros antes de procesarlos." />
            )}

            <ConfirmModal
                isOpen={Boolean(pendiente)}
                onClose={() => setPendiente(null)}
                onConfirm={cargar}
                title="Confirmar carga"
                confirmText={pendiente?.label}
                tone={pendiente?.tone}
            >
                <p>{pendiente?.pregunta(numero(vista?.total ?? 0))}</p>
            </ConfirmModal>
        </SeccionInformacion>
    );
};

export default CargaGespa;
