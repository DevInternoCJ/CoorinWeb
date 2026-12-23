import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { modalButton } from "../../../../../components/Modal/modalStyles";
import { getCatalogoAccionamientos, putCatalogoAccionamientos } from "../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../utils/avisarError";
import { EstadoInformacion } from "../../consultations/information/FormularioInformacion";

const CAMPOS = ["descuento", "pagos", "activo"];
const cambio = (fila, original) => CAMPOS.some((campo) => fila[campo] !== original[campo]);
const normalizar = (fila) => ({
    tipoMensaje: String(fila.tipoMensaje ?? "").trim(),
    mensaje: String(fila.mensaje ?? "").trim(),
    descuento: fila.descuento ?? null,
    pagos: fila.pagos ?? null,
    activo: Number(fila.activo ?? 0),
});

export default function CatalogoSms() {
    const [originales, setOriginales] = useState([]);
    const [filas, setFilas] = useState([]);
    const [estado, setEstado] = useState("cargando");

    const consultar = useCallback(async () => {
        setEstado("cargando");
        try {
            const data = await getCatalogoAccionamientos();
            const lista = (Array.isArray(data) ? data : []).map(normalizar);
            setOriginales(lista);
            setFilas(lista);
            setEstado("listo");
        } catch (causa) {
            setEstado("error");
            notificarError("No se pudo consultar el catálogo SMS.", causa);
        }
    }, []);

    useEffect(() => { consultar(); }, [consultar]);

    const modificadas = filas.filter((fila, indice) => cambio(fila, originales[indice]));
    const cambiar = (indice, campo, valor) => setFilas((actuales) => actuales.map((fila, i) => (i === indice ? { ...fila, [campo]: valor } : fila)));

    const guardar = async () => {
        if (modificadas.some((fila) => Number.isNaN(fila.descuento) || Number.isNaN(fila.pagos))) {
            return notificarError("Completa los descuentos y pagos que dejaste vacíos.");
        }
        setEstado("guardando");
        try {
            await putCatalogoAccionamientos(modificadas);
            setOriginales(filas);
            toast.success(modificadas.length === 1 ? "Mensaje actualizado." : `${modificadas.length} mensajes actualizados.`);
        } catch (causa) {
            notificarError("No se pudo guardar el catálogo SMS.", causa);
        } finally {
            setEstado("listo");
        }
    };

    if (!filas.length) {
        if (estado === "cargando") return <EstadoInformacion titulo="Consultando catálogo SMS…" />;
        if (estado === "error") {
            return (
                <>
                    <EstadoInformacion titulo="No se pudo consultar el catálogo SMS" tono="alerta" />
                    <button type="button" onClick={consultar} className={`${modalButton.primary} self-center`}>Volver a consultar</button>
                </>
            );
        }
        return <EstadoInformacion titulo="El catálogo SMS no tiene mensajes" />;
    }

    // NORI solo cambia el descuento y los pagos de los mensajes que ya tienen ese dato.
    const celdaNumero = (fila, indice, campo, etiqueta) => (originales[indice][campo] === null
        ? <span className="text-muted-foreground" title="Este mensaje no maneja este dato">—</span>
        : (
            <input
                type="number"
                step="1"
                aria-label={`${etiqueta} de ${fila.tipoMensaje}`}
                value={Number.isNaN(fila[campo]) ? "" : fila[campo]}
                onChange={(event) => cambiar(indice, campo, event.target.valueAsNumber)}
                className="w-20 rounded-md border border-border bg-surface px-2 py-1 text-foreground focus:outline-none focus:ring-2 focus:ring-jerarquia2"
            />
        ));

    return (
        <section aria-label="Catálogo SMS de Amex" className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground" role="status">
                    {modificadas.length ? `Mensajes con cambios sin guardar: ${modificadas.length}` : `${filas.length} mensajes. Puedes cambiar el descuento, los pagos y si están activos.`}
                </p>
                <button type="button" onClick={guardar} disabled={!modificadas.length || estado === "guardando"} className={modalButton.primary}>
                    {estado === "guardando" ? "Guardando…" : "Guardar cambios"}
                </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-surface scrollbar-gray">
                <table className="modal-table w-full text-sm">
                    <thead className="sticky top-0 z-10"><tr>{["Tipo de mensaje", "Mensaje", "Descuento", "Pagos", "Activo"].map((titulo) => <th key={titulo}>{titulo}</th>)}</tr></thead>
                    <tbody>
                        {filas.map((fila, indice) => (
                            <tr key={`${fila.tipoMensaje}-${indice}`}>
                                <td>{fila.tipoMensaje}</td>
                                <td><span className="block min-w-60 whitespace-normal break-words">{fila.mensaje}</span></td>
                                <td>{celdaNumero(fila, indice, "descuento", "Descuento")}</td>
                                <td>{celdaNumero(fila, indice, "pagos", "Pagos")}</td>
                                <td><input type="checkbox" aria-label={`${fila.tipoMensaje} activo`} checked={fila.activo === 1} onChange={(event) => cambiar(indice, "activo", event.target.checked ? 1 : 0)} className="size-4 accent-primary" /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
