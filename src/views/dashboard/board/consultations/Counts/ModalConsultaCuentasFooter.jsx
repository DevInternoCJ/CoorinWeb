import React from "react";
import TablaResultados from "./TablaResultados";

/** Panel de resultados compartido por Consulta de cuentas y Consultas generales. */
const ModalConsultaCuentasFooter = ({
  resultData = { data: [] },
  isDetail = false,
  hasTotals = true,
}) => {
  const detailRows = resultData.data ?? [];
  // El legacy solo mostraba el detalle si eran ≤ 1,000 filas; la tabla virtualizada muestra todas
  // y permite buscar/ordenar antes de abrir el Excel que ya se descargó.
  if (isDetail && detailRows.length) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <p role="status" className="shrink-0 rounded-lg border border-jerarquia2/40 bg-jerarquia2/10 px-3 py-2 text-xs text-foreground">
          Se descargó el Excel con {detailRows.length.toLocaleString("es-MX")} cuentas. También puedes revisarlas aquí.
        </p>
        <TablaResultados key={Object.keys(detailRows[0]).join("|")} rows={detailRows} hasTotals={false} />
      </div>
    );
  }
  if (isDetail) {
    return (
      <div className="w-full rounded-lg bg-surface-secondary border border-border p-4 text-center">
        <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-jerarquia2/15 text-jerarquia3">
          <svg
            className="size-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-8m0 0-3 3m3-3 3 3M5 20h14a2 2 0 0 0 2-2V8.8a2 2 0 0 0-.6-1.4l-3.8-3.8a2 2 0 0 0-1.4-.6H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
          </svg>
        </div>
        <p className="text-sm font-semibold text-foreground">
          {resultData.data.length > 0
            ? "El detalle fue generado y descargado"
            : "La consulta detallada se descargará en Excel"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {resultData.data.length > 0
            ? `${resultData.data.length.toLocaleString()} registros exportados. Revisa tu carpeta de descargas.`
            : "Al ejecutar la consulta no se mostrará una tabla en este modal."}
        </p>
      </div>
    );
  }

  const rows = resultData.data ?? [];
  if (!rows.length) {
    return (
      <div className="flex min-h-[14rem] flex-1 items-center justify-center rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">
        La consulta no encontró registros.
      </div>
    );
  }

  // Con otras columnas se reinician el orden y la búsqueda.
  return <TablaResultados key={Object.keys(rows[0]).join("|")} rows={rows} hasTotals={hasTotals} totalEncontradas={resultData.totalRows} />;
};

export default ModalConsultaCuentasFooter;
