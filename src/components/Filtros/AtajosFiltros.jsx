import React from "react";
import FiltrosGuardados from "./FiltrosGuardados";
import PeriodosRapidos from "./PeriodosRapidos";

/**
 * Períodos rápidos y filtros guardados de una consulta, en una sola línea.
 * Sin `pantalla` solo se ofrecen los períodos; sin `periodo`, solo los filtros.
 */
const AtajosFiltros = ({ pantalla, valores, onAplicar, periodo, periodoDeshabilitado = false }) => (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {periodo && <PeriodosRapidos {...periodo} onElegir={periodo.elegir} disabled={periodoDeshabilitado} />}
        {pantalla && <FiltrosGuardados pantalla={pantalla} valores={valores} onAplicar={onAplicar} periodo={periodo} />}
    </div>
);

export default AtajosFiltros;
