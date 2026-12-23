import React, { useEffect, useRef, useState } from "react";
import CatalogSelect from "../../../../components/Select/CatalogSelect";
import FloatingInput from "../../../../components/Select/FloatingInput";
import { getRegrest } from "../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../utils/avisarError";
import {
    EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion,
} from "./information/FormularioInformacion";

const TITULO = "Arrepentimientos";
const MAX_DIGITOS = 16;

const fechaHora = (valor) => String(valor ?? "").split(".")[0].replace("T", " ");

const columnas = (fila) => ({
    "Fecha/Hora": fechaHora(fila.fecha_Hora),
    Arrepintió: fila.arrepintio,
    Concepto: fila.concepto,
    Dato: fila.dato,
});

const RegrestContent = ({ growModal }) => {
    const [cartera, setCartera] = useState("");
    const [cuenta, setCuenta] = useState("");
    const [buscando, setBuscando] = useState(false);
    const [rows, setRows] = useState(null);
    const montado = useRef(true);

    useEffect(() => {
        montado.current = true;
        return () => { montado.current = false; };
    }, []);

    const buscar = async () => {
        if (!cartera || !cuenta) {
            notificarError(cartera ? "Ingresa el número de cuenta." : "Selecciona una cartera.");
            return;
        }
        setBuscando(true);
        setRows(null);
        try {
            const datos = await getRegrest({ idCartera: Number(cartera), cuenta });
            if (!montado.current) return;
            // Primero los más recientes.
            const ordenados = (Array.isArray(datos) ? [...datos] : []).sort((a, b) => new Date(b.fecha_Hora) - new Date(a.fecha_Hora));
            setRows(ordenados.map(columnas));
            if (ordenados.length) growModal?.();
        } catch (error) {
            if (!montado.current) return;
            // NORI responde 404 cuando la cuenta no tiene arrepentimientos: es un resultado vacío.
            if (error?.response?.status === 404) setRows([]);
            else notificarError("No se pudieron consultar los arrepentimientos. Verifica la cuenta.", error);
        } finally {
            if (montado.current) setBuscando(false);
        }
    };

    const estado = () => {
        if (buscando) return { titulo: "Consultando arrepentimientos…" };
        if (rows) return { titulo: "Sin resultados", detalle: "La cuenta no tiene arrepentimientos en esa cartera." };
        return { titulo: "Consulta los arrepentimientos de una cuenta", detalle: "Elige la cartera y escribe el número de cuenta." };
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion titulo={TITULO} onSubmit={buscar} ocupado={buscando} accion="Buscar" accionOcupado="Buscando…">
                <CatalogSelect id="arrepentimientos-cartera" label="Cartera" value={cartera} onChange={(event) => { setCartera(event.target.value); setRows(null); }} required />
                <FloatingInput
                    id="arrepentimientos-cuenta"
                    label="Número de cuenta"
                    value={cuenta}
                    onChange={(event) => setCuenta(event.target.value.replace(/\D/g, "").slice(0, MAX_DIGITOS))}
                    inputMode="numeric"
                    autoComplete="off"
                    required
                />
            </FormularioInformacion>
            {rows?.length ? <ResultadosInformacion titulo={TITULO} rows={rows} /> : <EstadoInformacion {...estado()} />}
        </SeccionInformacion>
    );
};

export default RegrestContent;
