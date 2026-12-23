import React from "react";

/**
 * Barra compartida por Consulta de cuentas y Consultas generales: alterna entre armar la consulta
 * y ver sus resultados, para que la tabla use todo el alto del modal.
 */
const ConsultaVistas = ({
  idBase,
  vista,
  onVistaChange,
  hayResultado = false,
  totalResultados = 0,
  onConsultar,
  isLoading = false,
  onExport,
  canExport = false,
  isExporting = false,
}) => {
  const vistas = [
    { id: "filtros", label: "Filtros" },
    { id: "resultados", label: hayResultado ? `Resultados (${totalResultados.toLocaleString("es-MX")})` : "Resultados", disabled: !hayResultado },
  ];

  const handleKeyDown = (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key) || !hayResultado) return;
    event.preventDefault();
    const siguiente = vista === "filtros" ? "resultados" : "filtros";
    onVistaChange(siguiente);
    document.getElementById(`${idBase}-tab-${siguiente}`)?.focus();
  };

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
      <div role="tablist" aria-label="Vistas de la consulta" onKeyDown={handleKeyDown} className="inline-flex gap-1 rounded-lg border border-border bg-surface p-1">
        {vistas.map(({ id, label, disabled }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${idBase}-tab-${id}`}
            aria-selected={vista === id}
            aria-controls={`${idBase}-panel-${id}`}
            tabIndex={vista === id ? 0 : -1}
            disabled={disabled}
            title={disabled ? "Realiza una consulta para ver los resultados" : undefined}
            onClick={() => onVistaChange(id)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2 disabled:cursor-not-allowed disabled:opacity-50 ${vista === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-surface-secondary hover:text-foreground"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        {hayResultado && (
          <button
            type="button"
            onClick={onExport}
            disabled={!canExport || isExporting}
            aria-busy={isExporting}
            className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isExporting ? "Exportando…" : "Exportar"}
          </button>
        )}
        <button
          type="button"
          onClick={onConsultar}
          disabled={isLoading}
          aria-busy={isLoading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-transparent bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-jerarquia3 focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading && <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
          {isLoading ? "Consultando…" : "Consultar"}
        </button>
      </div>
    </div>
  );
};

export default ConsultaVistas;
