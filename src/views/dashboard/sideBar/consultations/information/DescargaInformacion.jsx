import React, { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { notificarError } from "../../../../../utils/avisarError";
import { exportFromAPIResponse, processAPIResponse } from "../../../../../utils/ExcelExporter";
import {
    CampoCartera, CampoConsulta, CamposPeriodo, EstadoInformacion, FormularioInformacion, SeccionInformacion,
} from "./FormularioInformacion";
import { accionAmpliar, aplicarCartera, useCarteraConConsultas, usePeriodo } from "./useFiltrosInformacion";

const numero = (valor) => valor.toLocaleString("es-MX");

/**
 * Sección que consulta por cartera y descarga el resultado en Excel.
 * @param {string} titulo - Nombre de la sección ("Pagos")
 * @param {string} archivo - Inicio del nombre del archivo
 * @param {Function} consultar - Recibe los filtros y devuelve la respuesta de NORI; su segundo argumento trae `signal`
 * @param {boolean} conConsulta - Si se puede filtrar por una consulta guardada
 * @param {boolean} conPeriodo - Si la consulta usa Desde y Hasta
 * @param {number} jerarquiaMinima - Jerarquía necesaria para consultar
 */
const DescargaInformacion = ({ titulo, archivo, consultar, conConsulta = true, conPeriodo = true, jerarquiaMinima = 0 }) => {
    const user = useUserStore((state) => state.user);
    const jerarquia = user?.Jerarquía ?? 0;
    const sinPermiso = Number(jerarquia) < jerarquiaMinima;
    const filtros = useCarteraConConsultas(conConsulta);
    const periodo = usePeriodo(filtros.cartera);
    const [ocupado, setOcupado] = useState(false);
    const [resultado, setResultado] = useState(null);
    const montado = useRef(true);
    const enCurso = useRef(null);

    // Al salir de la sección durante la consulta no se descarga nada.
    useEffect(() => {
        montado.current = true;
        return () => {
            montado.current = false;
            if (!enCurso.current) return;
            enCurso.current.abort();
            toast.warning(`Se canceló la descarga de ${titulo}.`);
        };
    }, [titulo]);

    const descargar = async (rango = periodo) => {
        const falta = !filtros.cartera ? "Selecciona una cartera." : conPeriodo ? periodo.validar(rango) : "";
        if (falta) {
            notificarError(falta);
            return;
        }
        const { cartera, consulta } = filtros;
        const { desde, hasta } = rango;
        setOcupado(true);
        setResultado(null);
        enCurso.current = new AbortController();
        try {
            const respuesta = await consultar({
                idCartera: cartera,
                idConsulta: consulta || "0",
                idProducto: user?.idProducto ?? 0,
                desde,
                hasta,
                jerarquia,
            }, { signal: enCurso.current.signal });
            if (!montado.current) return;
            const datos = await processAPIResponse(respuesta, { consultaName: titulo });
            if (!montado.current) return;
            if (!datos) {
                setResultado({ vacio: true });
                return;
            }
            const nombre = `${archivo}_${conPeriodo ? `${desde}_a_${hasta}` : `${cartera}_${consulta || "todas"}`}`;
            const descargado = await exportFromAPIResponse(Array.isArray(datos) ? datos : respuesta, nombre, { consultaName: titulo, showToast: false });
            if (!montado.current) return;
            if (!descargado) throw new Error("No se pudo generar el Excel.");
            setResultado({ archivo: `${nombre}.xlsx`, filas: Array.isArray(datos) ? datos.length : null });
        } catch (error) {
            if (!montado.current) return;
            if (error?.response?.status === 404) {
                setResultado({ vacio: true });
                toast.warning(`${titulo}: no hay registros con esos filtros.`);
            } else {
                notificarError(`No se pudo descargar la información de ${titulo}.`, error);
            }
        } finally {
            enCurso.current = null;
            if (montado.current) setOcupado(false);
        }
    };

    const estado = () => {
        if (sinPermiso) return { titulo: `${titulo} requiere jerarquía ${jerarquiaMinima} o superior`, detalle: "Solicita el acceso a tu supervisor." };
        if (ocupado) return { titulo: `Consultando ${titulo}…`, detalle: "Puede tardar unos segundos. No cierres esta ventana." };
        if (resultado?.vacio) return { titulo: "Sin resultados", detalle: conPeriodo ? `No hay registros del período elegido. ${conConsulta ? "Prueba con otra consulta o amplía" : "Prueba con otra cartera o amplía"} las fechas.` : "Prueba con otra consulta u otra cartera.", accion: conPeriodo ? accionAmpliar(periodo, descargar) : null };
        if (resultado) return { titulo: "Excel descargado", detalle: `${resultado.archivo}${resultado.filas ? ` · ${numero(resultado.filas)} registros` : ""}` };
        return {
            titulo: `Descarga la información de ${titulo}`,
            detalle: conPeriodo ? `Elige la ${conConsulta ? "consulta" : "cartera"} y el período. El resultado se guarda en un Excel.` : "Elige la consulta de las cuentas. El resultado se guarda en un Excel.",
        };
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion titulo={titulo} onSubmit={descargar} ocupado={ocupado} deshabilitado={sinPermiso} accion="Descargar Excel" accionOcupado="Descargando…" atajos={{
                pantalla: archivo,
                periodo: conPeriodo ? periodo : undefined,
                valores: { cartera: filtros.cartera, consulta: filtros.consulta },
                onAplicar: (valores) => { setResultado(null); return aplicarCartera(filtros, valores); },
            }}>
                <CampoCartera id={archivo} filtros={filtros} onCambio={() => setResultado(null)} />
                {conConsulta && <CampoConsulta id={archivo} filtros={filtros} />}
                {conPeriodo && <CamposPeriodo id={archivo} periodo={periodo} />}
            </FormularioInformacion>
            <EstadoInformacion {...estado()} />
        </SeccionInformacion>
    );
};

export default DescargaInformacion;
