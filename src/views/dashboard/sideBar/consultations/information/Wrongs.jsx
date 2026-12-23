import React, { useEffect, useMemo, useRef, useState } from "react";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { useCatalogStore } from "../../../../../contextGlobal/catalogStore";
import { useCarteraConsulta } from "../../../../../hooks/useCarteraConsulta";
import { getWrongsInformation } from "../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../utils/avisarError";
import { exportDataToXLSX } from "../../../../../utils/ExcelExporter";
import { hoyLocalIso } from "../../../../../utils/fechaLocal";
import {
    CampoCartera, CamposPeriodo, EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion,
} from "./FormularioInformacion";
import { accionAmpliar, aplicarCartera, usePeriodo } from "./useFiltrosInformacion";

const TITULO = "Datos erróneos";
// Legacy: Catálogo.ValoresDelCatálogo(18).
const CATALOGO_DATOS = 18;

// Legacy (frmDatosErroneos): Desde = ayer, Hasta = hoy.
const ayer = () => {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - 1);
    return hoyLocalIso(fecha);
};

const columnas = (fila) => ({
    Producto: fila.producto,
    Cuenta: fila.cuenta,
    "Nombre deudor": fila.nombreDeudor,
    RFC: fila.rfc,
    "Número cliente": fila.numeroCliente,
    Saldo: fila.saldo,
    Reportó: fila.reporto,
    "Dato erróneo": fila["DatoErróneo"],
});

const WrongsContent = ({ setMostrarTabla }) => {
    const { setCartera, ...carteras } = useCarteraConsulta();
    const filtros = { ...carteras, cambiarCartera: setCartera };
    const periodo = usePeriodo(filtros.cartera, ayer);
    const [dato, setDato] = useState("0");
    const [buscando, setBuscando] = useState(false);
    const [resultado, setResultado] = useState(null);
    const montado = useRef(true);
    const valores = useCatalogStore((state) => state.valores);
    const opcionesDato = useMemo(() => [
        { value: "0", label: "Todos" },
        ...valores
            .filter((item) => Number(item.idCatálogo) === CATALOGO_DATOS)
            .map((item) => ({ value: String(item.idValor), label: item.valor })),
    ], [valores]);

    useEffect(() => {
        montado.current = true;
        return () => { montado.current = false; };
    }, []);

    const buscar = async (rango = periodo) => {
        const falta = filtros.cartera ? periodo.validar(rango) : "Selecciona una cartera.";
        if (falta) {
            notificarError(falta);
            return;
        }
        const { desde, hasta } = rango;
        setBuscando(true);
        setResultado(null);
        try {
            const respuesta = await getWrongsInformation({ idCartera: filtros.cartera, idDatoErroneo: Number(dato), desde, hasta });
            // El servicio pide la respuesta como binario.
            const texto = respuesta?.data instanceof Blob ? await respuesta.data.text() : null;
            const json = texto === null ? respuesta?.data : JSON.parse(texto);
            if (!montado.current) return;
            const datos = Array.isArray(json) ? json : [];
            setResultado({ datos, rows: datos.map(columnas), archivo: `datos_erroneos_${desde}_a_${hasta}` });
            if (datos.length) setMostrarTabla?.(true);
        } catch (error) {
            if (!montado.current) return;
            if (error?.response?.status === 404) setResultado({ rows: [] });
            else notificarError("No se pudieron consultar los datos erróneos.", error);
        } finally {
            if (montado.current) setBuscando(false);
        }
    };

    const estado = () => {
        if (buscando) return { titulo: "Consultando datos erróneos…", detalle: "Puede tardar unos segundos." };
        if (resultado) return { titulo: "Sin resultados", detalle: "No hay datos erróneos en el período elegido. Prueba con otro dato o amplía las fechas.", accion: accionAmpliar(periodo, buscar) };
        return { titulo: "Consulta los datos erróneos", detalle: "Elige el dato y el período. Después puedes descargar el resultado en Excel." };
    };

    const aplicar = (valores) => {
        setResultado(null);
        if (!aplicarCartera(filtros, valores)) return false;
        setDato(valores.dato);
        return true;
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion titulo={TITULO} onSubmit={buscar} ocupado={buscando} accion="Buscar" accionOcupado="Buscando…" atajos={{ pantalla: "datos-erroneos", periodo, valores: { cartera: filtros.cartera, dato }, onAplicar: aplicar }}>
                <CampoCartera id="datos-erroneos" filtros={filtros} onCambio={() => setResultado(null)} />
                <FloatingSelect id="datos-erroneos-dato" label="Dato erróneo" value={dato} onChange={(event) => setDato(event.target.value)} options={opcionesDato} />
                <CamposPeriodo id="datos-erroneos" periodo={periodo} />
            </FormularioInformacion>
            {resultado?.rows.length
                ? <ResultadosInformacion titulo={TITULO} rows={resultado.rows} onDescargar={() => exportDataToXLSX(resultado.datos, resultado.archivo)} />
                : <EstadoInformacion {...estado()} />}
        </SeccionInformacion>
    );
};

export default WrongsContent;
