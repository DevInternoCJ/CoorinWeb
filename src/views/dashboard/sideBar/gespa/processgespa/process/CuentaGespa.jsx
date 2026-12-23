import React from "react";
import CatalogSelect from "../../../../../../components/Select/CatalogSelect";
import FloatingInput from "../../../../../../components/Select/FloatingInput";
import { esMonto } from "../../../../../../utils/columnasResultado";
import { EstadoInformacion, FormularioInformacion } from "../../../consultations/information/FormularioInformacion";
import { etiquetaColumna } from "./filasLegibles";

const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const mostrar = (campo, valor) => {
    if (valor === null || valor === undefined || valor === "") return "—";
    return esMonto(campo) && !Number.isNaN(Number(valor)) ? pesos.format(Number(valor)) : String(valor);
};

export const CampoComentario = ({ id, value, onChange, disabled }) => (
    <div>
        <label htmlFor={id} className="mb-1 block text-sm font-medium">Comentario (opcional)</label>
        <textarea
            id={id}
            rows={3}
            maxLength={8000}
            value={value}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            className="block min-h-20 w-full resize-y rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground scrollbar-gray focus:border-jerarquia2 focus:outline-none focus:ring-1 focus:ring-jerarquia2 disabled:opacity-50"
        />
    </div>
);

/**
 * Busca una cuenta y muestra sus datos; `children` son las acciones disponibles sobre ella.
 * @param {object} gespa - Resultado de useCuentaGespa
 * @param {string[]} [omitir] - Campos que la acción ya muestra por su cuenta
 */
const CuentaGespa = ({ id, titulo, gespa, omitir = [], ayudaInicial, children }) => (
    <>
        <FormularioInformacion titulo={titulo} onSubmit={gespa.buscar} ocupado={gespa.ocupado === "buscar"} deshabilitado={Boolean(gespa.ocupado)} accion="Buscar" accionOcupado="Buscando…">
            <CatalogSelect id={`${id}-cartera`} label="Cartera" value={gespa.cartera} onChange={(event) => gespa.cambiarCartera(event.target.value)} disabled={gespa.carteraFija} required />
            <FloatingInput id={`${id}-cuenta`} label="Cuenta" value={gespa.cuenta} onChange={(event) => gespa.cambiarCuenta(event.target.value)} autoComplete="off" required />
        </FormularioInformacion>

        {gespa.ficha ? (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto scrollbar-gray">
                <section aria-label="Datos de la cuenta" className="rounded-lg border border-border bg-surface p-3">
                    <dl className="grid grid-cols-[repeat(auto-fill,minmax(min(11rem,100%),1fr))] gap-x-4 gap-y-3">
                        {Object.entries(gespa.ficha).filter(([campo]) => !omitir.includes(campo)).map(([campo, valor]) => (
                            <div key={campo} className="min-w-0">
                                <dt className="text-xs text-muted-foreground">{etiquetaColumna(campo)}</dt>
                                <dd className="break-words text-sm font-medium text-foreground">{mostrar(campo, valor)}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
                <section aria-label={titulo} className="space-y-3 rounded-lg border border-border bg-surface-secondary p-3">{children}</section>
            </div>
        ) : gespa.ocupado === "buscar" ? (
            <EstadoInformacion titulo="Buscando la cuenta…" />
        ) : (
            <EstadoInformacion {...(gespa.aviso ?? { titulo: "Busca la cuenta", detalle: ayudaInicial })} />
        )}
    </>
);

export default CuentaGespa;
