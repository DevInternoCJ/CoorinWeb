import React from "react";
import AtajosFiltros from "../../../../../components/Filtros/AtajosFiltros";
import DatePicker from "../../../../../components/Select/DatePicker";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import { modalButton } from "../../../../../components/Modal/modalStyles";
import TablaResultados from "../../../board/consultations/Counts/TablaResultados";

/** Contenedor de cada sección de Información: filtros arriba y resultado debajo. */
export const SeccionInformacion = ({ children }) => (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3">{children}</div>
);

/**
 * Tarjeta de filtros. Las columnas miden lo mismo en todas las secciones, así los campos
 * comunes quedan en el mismo lugar al cambiar de pestaña.
 * @param {object} [atajos] - Propiedades de `AtajosFiltros`: períodos rápidos y filtros guardados
 * @param {string} [motivo] - Qué falta para habilitar el botón; se muestra mientras está deshabilitado
 */
export const FormularioInformacion = ({ titulo, onSubmit, ocupado = false, deshabilitado = false, accionDeshabilitada = false, accion, accionOcupado, ayuda, atajos, motivo, children }) => (
    <form
        onSubmit={(event) => { event.preventDefault(); if (!ocupado && !deshabilitado && !accionDeshabilitada) onSubmit(); }}
        noValidate
        aria-label={titulo}
        className="shrink-0 rounded-lg border border-border bg-surface-secondary p-3"
    >
        <fieldset disabled={ocupado || deshabilitado} className="min-w-0">
            <legend className="sr-only">Filtros de {titulo}</legend>
            <div className="campos-parejos grid grid-cols-[repeat(auto-fill,minmax(min(14rem,100%),1fr))] items-end gap-3 has-[[data-formato]]:items-start">
                {children}
                {accion && <button type="submit" disabled={accionDeshabilitada} className={`${modalButton.primary} min-h-11 w-full`}>
                    {ocupado && <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />}
                    {ocupado ? accionOcupado : accion}
                </button>}
            </div>
            {atajos && <div className="mt-3"><AtajosFiltros {...atajos} /></div>}
            {accionDeshabilitada && motivo && !ocupado && <p role="status" className="mt-3 text-xs font-medium text-foreground">{motivo}</p>}
            {ayuda && <p className="mt-3 text-xs text-muted-foreground">{ayuda}</p>}
        </fieldset>
    </form>
);

export const CampoCartera = ({ id, filtros, onCambio }) => (
    <FloatingSelect
        id={`${id}-cartera`}
        label="Cartera"
        value={String(filtros.cartera || "")}
        onChange={(event) => { filtros.cambiarCartera(event.target.value); onCambio?.(); }}
        options={filtros.carterasOptions}
        disabled={filtros.carteraFija}
        required
    />
);

export const CampoConsulta = ({ id, filtros }) => (
    <FloatingSelect
        id={`${id}-consulta`}
        label={filtros.cargandoConsultas ? "Consulta (cargando…)" : "Consulta"}
        value={filtros.consulta || "0"}
        onChange={(event) => filtros.setConsulta(event.target.value === "0" ? "" : event.target.value)}
        options={[
            { value: "0", label: "Todas" },
            ...filtros.consultas.map((item) => ({ value: String(item.idConsulta), label: item.nombreConsulta })),
        ]}
        disabled={filtros.cargandoConsultas}
    />
);

export const CamposPeriodo = ({ id, periodo }) => (
    <>
        <DatePicker id={`${id}-desde`} label="Desde" value={periodo.desde} min={periodo.minima} max={periodo.maxima} onChange={periodo.setDesde} />
        <DatePicker id={`${id}-hasta`} label="Hasta" value={periodo.hasta} min={periodo.minima} max={periodo.maxima} onChange={periodo.setHasta} />
    </>
);

/**
 * Espacio de resultados cuando no hay una tabla que mostrar.
 * @param {{ texto: string, onClick: () => void } | null} [accion] - Siguiente paso que se ofrece
 */
export const EstadoInformacion = ({ titulo, detalle, tono = "normal", accion }) => (
    <div role="status" className="flex min-h-40 flex-1 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border p-6 text-center">
        <p className={`break-words text-sm font-medium ${tono === "alerta" ? "text-destructive" : "text-foreground"}`}>{titulo}</p>
        {detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}
        {accion && <button type="button" onClick={accion.onClick} className={`${modalButton.secondary} mt-2`}>{accion.texto}</button>}
    </div>
);

export const ResultadosInformacion = ({ titulo, rows, onDescargar, acciones, ...tabla }) => (
    <section aria-label={`Resultados de ${titulo}`} className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">{titulo}</h3>
            {(onDescargar || acciones) && (
                <div className="flex flex-wrap gap-2">
                    {onDescargar && <button type="button" onClick={onDescargar} className={modalButton.secondary}>Descargar Excel</button>}
                    {acciones}
                </div>
            )}
        </div>
        <TablaResultados rows={rows} hasTotals={false} {...tabla} />
    </section>
);
