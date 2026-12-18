import React from "react";
import { IconCustomTable } from "../IconesConsultations";
import IconCircular from "../../../../../components/Iconos/IconCircular";
import DatePicker from "../../../../../components/Select/DatePicker";

const ModalConsultaGeneralesFiltros = ({
  enabled = false,
  children,
  filtros = [],
  onAgregar,
  onEliminar,
  fechaDesde = "",
  onFechaDesdeChange,
  onOpenQueue,
  canQueue = false,
}) => (
  <fieldset className={`flex min-h-0 min-w-0 flex-1 flex-col ${!enabled ? "opacity-60" : ""}`}>
    <div className="bg-surface rounded-lg p-3 min-h-[18rem] lg:min-h-0 flex flex-1 flex-col">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3 flex-shrink-0">
        <IconCircular
          bgColor="bg-iconCircular dark:bg-iconCircularDark"
          textColor="text-jerarquia3"
          borderColor="border-surface"
          size="size-8"
          borderWidth="border-4"
          tooltip="Filtros de búsqueda"
          tooltipPlacement="right"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 512 512" aria-hidden="true">
            <path
              fill="currentColor"
              d="M32 64C19.1 64 7.4 71.8 2.4 83.8s-2.2 25.7 7 34.8L192 301.3V416c0 8.5 3.4 16.6 9.4 22.6l64 64c9.2 9.2 22.9 11.9 34.9 6.9S320 492.9 320 480V301.3l182.6-182.6c9.2-9.2 11.9-22.9 6.9-34.9S492.9 64 480 64z"
            />
          </svg>
        </IconCircular>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <DatePicker
            id="qb-desde"
            label="Desde fecha"
            value={fechaDesde}
            onChange={onFechaDesdeChange}
            className="w-full sm:w-44"
          />
          <div className="flex flex-row items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              className="btn-info flex-1 sm:flex-none h-[38px] px-3.5 text-xs font-medium rounded-lg flex items-center justify-center"
              onClick={onAgregar}
              disabled={!enabled}
            >
              Agregar
            </button>
            <button
              type="button"
              aria-label="Agregar a fila de trabajo"
              title={canQueue ? "Agregar a fila de trabajo" : "Agregue filtros o seleccione una consulta guardada"}
              onClick={onOpenQueue}
              disabled={!canQueue}
              className="inline-flex justify-center items-center size-[38px] rounded-lg bg-surface-secondary border border-border flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IconCustomTable className="size-5 text-jerarquia3" />
            </button>
          </div>
        </div>
      </div>

      {/* Concepto, campo, operador y valor */}
      <div className="flex flex-col sm:flex-row items-stretch gap-2 mb-2 w-full [&>*]:min-w-0 [&>*]:flex-1">
        {children}
      </div>

      <div className="flex-1 overflow-auto scrollbar-gray" style={{ minHeight: 0 }}>
        <table className="modal-table">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="py-2 px-3 text-xs uppercase tracking-wider">Concepto</th>
              <th className="py-2 px-3 text-xs uppercase tracking-wider">Campo</th>
              <th className="py-2 px-3 text-xs uppercase tracking-wider">Valores</th>
              <th className="py-2 px-3 text-xs uppercase tracking-wider text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtros.length === 0 ? (
              <tr>
                <td colSpan="4" className="py-8 text-center text-muted-foreground italic text-xs">
                  No hay filtros agregados
                </td>
              </tr>
            ) : filtros.map((filtro) => (
              <tr key={filtro.id} className="hover:bg-surface-secondary/50 transition-colors">
                <td className="py-1 px-3 text-sm text-foreground">{filtro.concepto}</td>
                <td className="py-1 px-3 text-sm text-foreground">{filtro.campo}</td>
                <td className="py-1 px-3 text-sm text-foreground font-medium">{filtro.valores}</td>
                <td className="py-1 px-3 text-right">
                  <IconCircular
                    bgColor="bg-btn-danger-bg"
                    textColor="text-btn-danger-text"
                    borderColor="border-transparent"
                    size="size-7"
                    borderWidth="border-0"
                    tooltip="Eliminar"
                    tooltipPlacement="left"
                    onClick={() => onEliminar(filtro.id)}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 448 512" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M136.7 5.9C141.1-7.2 153.3-16 167.1-16H281c13.8 0 26 8.8 30.4 21.9L320 32h96c17.7 0 32 14.3 32 32s-14.3 32-32 32H32C14.3 96 0 81.7 0 64s14.3-32 32-32h96zM32 144h384v304c0 35.3-28.7 64-64 64H96c-35.3 0-64-28.7-64-64zm88 64c-13.3 0-24 10.7-24 24v192c0 13.3 10.7 24 24 24s24-10.7 24-24V232c0-13.3-10.7-24-24-24m104 0c-13.3 0-24 10.7-24 24v192c0 13.3 10.7 24 24 24s24-10.7 24-24V232c0-13.3-10.7-24-24-24m104 0c-13.3 0-24 10.7-24 24v192c0 13.3 10.7 24 24 24s24-10.7 24-24V232c0-13.3-10.7-24-24-24"
                      />
                    </svg>
                  </IconCircular>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </fieldset>
);

export default ModalConsultaGeneralesFiltros;
