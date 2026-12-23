import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import CatalogSelect from "../../../../../../components/Select/CatalogSelect";
import { modalButton } from "../../../../../../components/Modal/modalStyles";
import { ACTIVE_SERVER } from "../../../../../../config/backend";
import { useUserStore } from "../../../../../../contextGlobal/userStore";
import { getAccountStatementsGespa, markAccountStatementGespa } from "../../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../../utils/avisarError";
import { exportDataToXLSX } from "../../../../../../utils/ExcelExporter";
import {
    CamposPeriodo, EstadoInformacion, FormularioInformacion, ResultadosInformacion, SeccionInformacion,
} from "../../../consultations/information/FormularioInformacion";
import { accionAmpliar, usePeriodo } from "../../../consultations/information/useFiltrosInformacion";
import { filasLegibles } from "./filasLegibles";

const COLUMNAS_INICIALES = ["cuenta", "fecha", "hora", "nombreEjecutivo", "fechaInicial", "fechaFinal", "enviado"];
const SIN_SELECCION = new Set();

const asRows = (response) => {
    const datos = [response, response?.data, response?.datos, response?.Tabla1].find(Array.isArray);
    return datos ?? Object.values(response || {}).find(Array.isArray) ?? [];
};
const valueOf = (row, keys) => keys.map((key) => row?.[key]).find((value) => value !== undefined && value !== null);
const isSent = (row) => ["si", "sí", "true", "1"].includes(String(valueOf(row, ["Enviado", "enviado"]) ?? "").trim().toLowerCase());
const fechaDe = (row) => String(valueOf(row, ["Fecha", "fecha"]) ?? "");
const ordenarColumnas = (row) => {
    const claves = Object.keys(row);
    const primeras = COLUMNAS_INICIALES.map((nombre) => claves.find((clave) => clave.toLowerCase() === nombre.toLowerCase())).filter(Boolean);
    return Object.fromEntries([...new Set([...primeras, ...claves])].map((clave) => [clave, row[clave]]));
};

const AccountStatements = () => {
    const user = useUserStore((state) => state.user);
    const carteraFija = valueOf(user, ["idCartera", "IdCartera"]);
    const jerarquia = Number(valueOf(user, ["Jerarquía", "jerarquia", "Jerarquia"]));
    const [cartera, setCartera] = useState(carteraFija ? String(carteraFija) : "");
    const periodo = usePeriodo(cartera);
    const [filas, setFilas] = useState(null);
    const [seleccion, setSeleccion] = useState(SIN_SELECCION);
    const [ocupado, setOcupado] = useState("");

    const rows = useMemo(() => filasLegibles(filas ?? []), [filas]);
    const pendientes = useMemo(() => (filas ?? []).flatMap((row, index) => (isSent(row) ? [] : [index])), [filas]);
    const todas = pendientes.length > 0 && seleccion.size === pendientes.length;

    const reiniciar = () => {
        setFilas(null);
        setSeleccion(SIN_SELECCION);
    };

    const consultar = async (rango = periodo) => {
        if (jerarquia && jerarquia < 2) return notificarError("Carece de permisos para realizar un reporte.");
        if (!cartera) return notificarError("Selecciona una cartera.");
        const falta = periodo.validar(rango);
        if (falta) return notificarError(falta);
        reiniciar();
        setOcupado("buscar");
        try {
            const response = await getAccountStatementsGespa({ idCartera: Number(cartera), fechaDesde: rango.desde, fechaHasta: rango.hasta, servidor: ACTIVE_SERVER });
            setFilas(asRows(response).map(ordenarColumnas).sort((a, b) => fechaDe(b).localeCompare(fechaDe(a))));
        } catch (error) {
            notificarError("Falló al consultar estados de cuenta.", error);
        } finally {
            setOcupado("");
        }
    };

    const alternar = (index) => setSeleccion((actual) => {
        const nueva = new Set(actual);
        if (!nueva.delete(index)) nueva.add(index);
        return nueva;
    });

    const marcar = async () => {
        setOcupado("marcar");
        const marcadas = new Set();
        try {
            for (const index of seleccion) {
                const row = filas[index];
                await markAccountStatementGespa({
                    idCuenta: valueOf(row, ["idCuenta", "IdCuenta", "Cuenta", "cuenta"]),
                    fechaInsert: valueOf(row, ["FechaInsert", "fechaInsert", "Fecha", "fecha"]),
                    hora: valueOf(row, ["Hora", "hora"]),
                    servidor: ACTIVE_SERVER,
                });
                marcadas.add(index);
            }
            toast.success(marcadas.size === 1 ? "Solicitud marcada como enviada." : `${marcadas.size.toLocaleString("es-MX")} solicitudes marcadas como enviadas.`);
        } catch (error) {
            notificarError(`Se marcaron ${marcadas.size} de ${seleccion.size} solicitudes; las demás siguen seleccionadas.`, error);
        } finally {
            // Si falla a la mitad, lo ya marcado se refleja y no se repite.
            setFilas((actual) => actual?.map((row, index) => (marcadas.has(index) ? { ...row, ["Enviado" in row ? "Enviado" : "enviado"]: "Si" } : row)) ?? null);
            setSeleccion((actual) => new Set([...actual].filter((index) => !marcadas.has(index))));
            setOcupado("");
        }
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion titulo="Estados de cuenta" onSubmit={consultar} ocupado={ocupado === "buscar"} deshabilitado={Boolean(ocupado)} accion="Consultar" accionOcupado="Consultando…" atajos={{ periodo: { ...periodo, elegir: (rango) => { periodo.elegir(rango); reiniciar(); } } }}>
                <CatalogSelect id="estados-cuenta-cartera" label="Cartera" value={cartera} onChange={(event) => { setCartera(event.target.value); reiniciar(); }} disabled={Boolean(carteraFija)} required />
                <CamposPeriodo
                    id="estados-cuenta"
                    periodo={{
                        ...periodo,
                        setDesde: (valor) => { periodo.setDesde(valor); reiniciar(); },
                        setHasta: (valor) => { periodo.setHasta(valor); reiniciar(); },
                    }}
                />
            </FormularioInformacion>

            {rows.length > 0 ? (
                <ResultadosInformacion
                    titulo={`Solicitudes: ${pendientes.length.toLocaleString("es-MX")} pendientes de envío`}
                    rows={rows}
                    onDescargar={() => exportDataToXLSX(filas, "estados-de-cuenta")}
                    seleccionada={seleccion}
                    onSeleccionar={ocupado ? undefined : alternar}
                    puedeElegir={(index) => !isSent(filas[index])}
                    acciones={(
                        <>
                            {pendientes.length > 0 && !seleccion.size && !ocupado && <span role="status" className="self-center text-xs font-medium text-foreground">Selecciona las solicitudes que quieras marcar.</span>}
                            <button type="button" className={modalButton.secondary} disabled={Boolean(ocupado) || !pendientes.length} onClick={() => setSeleccion(todas ? SIN_SELECCION : new Set(pendientes))}>
                                {todas ? "Quitar selección" : "Seleccionar pendientes"}
                            </button>
                            <button type="button" className={modalButton.primary} disabled={Boolean(ocupado) || !seleccion.size} onClick={marcar}>
                                {ocupado === "marcar" ? "Marcando…" : `Marcar como enviadas${seleccion.size ? ` (${seleccion.size.toLocaleString("es-MX")})` : ""}`}
                            </button>
                        </>
                    )}
                />
            ) : ocupado === "buscar" ? (
                <EstadoInformacion titulo="Consultando estados de cuenta…" />
            ) : filas ? (
                <EstadoInformacion titulo="Sin resultados" detalle="No existen solicitudes para el período seleccionado." accion={accionAmpliar(periodo, consultar)} />
            ) : (
                <EstadoInformacion titulo="Consulta las solicitudes de estados de cuenta" detalle="Después podrás marcar las pendientes como enviadas." />
            )}
        </SeccionInformacion>
    );
};

export default AccountStatements;
