import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { esMonto, esPorcentaje } from "../../../../../utils/columnasResultado";

const ROW_HEIGHT = 30;
const ANCHO_CASILLA = 36;
// Filas que se miden para calcular el ancho de cada columna.
const WIDTH_SAMPLE = 500;
// Con más filas, ordenar y buscar congelan el navegador; el Excel sí lleva todas.
const MAX_FILAS = 50000;

const decimales = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });


// Solo cambia lo que se muestra: la exportación usa los valores originales.
const formatearCelda = (columna, valor) => {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "object") return JSON.stringify(valor);
  if (typeof valor === "number" && esPorcentaje(columna)) return `${decimales.format(valor)}%`;
  if (typeof valor === "number" && esMonto(columna)) return decimales.format(valor);
  return String(valor).replace(/T00:00:00$/, "");
};

const normalizar = (texto) => String(texto).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// Busca sin acentos ni mayúsculas, en el valor original y en el que se ve en pantalla.
const contieneTexto = (row, columnId, busqueda) => {
  const valor = row.getValue(columnId);
  if (valor === undefined) return false;
  return normalizar(valor).includes(busqueda)
    || (typeof valor === "number" && normalizar(formatearCelda(columnId, valor)).includes(busqueda));
};

const compararValores = (rowA, rowB, columnId) => {
  const a = rowA.getValue(columnId);
  const b = rowB.getValue(columnId);
  return typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a), String(b));
};

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
});

const SIN_ORDEN = [];
const ARIA_SORT = { asc: "ascending", desc: "descending" };
const SORT_ICON = { asc: "▲", desc: "▼" };

/**
 * Tabla de resultados para consultas con muchos registros: ordena, busca y solo dibuja las filas visibles.
 * @param {Array<object>} rows - Registros devueltos por NORI
 * @param {boolean} hasTotals - Si la última fila contiene los totales
 * @param {number} [totalEncontradas] - Filas de la consulta, si NORI solo envió una parte
 * @param {string} totalLabel - Texto de la fila final (p. ej. "Promedio" en Reporte de ejecutivos)
 * @param {number | Set<number>} [seleccionada] - Posición en `rows` de la fila elegida; con un Set se muestran casillas
 * @param {(indice: number) => void} [onSeleccionar] - Permite elegir una fila con clic, Enter o espacio
 * @param {(indice: number) => boolean} [puedeElegir] - Filas que admiten selección; por defecto, todas
 * @param {(indices: number[], elegir: boolean) => void} [onSeleccionarTodas] - Casilla del encabezado: elige o quita las filas que coinciden con la búsqueda
 */
const TablaResultados = ({ rows, hasTotals = true, totalLabel = "Total", totalEncontradas, seleccionada, onSeleccionar, puedeElegir, onSeleccionarTodas }) => {
  const scrollRef = useRef(null);
  const [busqueda, setBusqueda] = useState("");
  const [sorting, setSorting] = useState(SIN_ORDEN);
  const globalFilter = normalizar(useDeferredValue(busqueda).trim());

  const totales = hasTotals && rows.length > 1 ? rows.at(-1) : null;
  const filasRecibidas = totales ? rows.length - 1 : rows.length;
  const recortada = filasRecibidas > MAX_FILAS;
  const data = useMemo(
    () => (totales || recortada ? rows.slice(0, Math.min(filasRecibidas, MAX_FILAS)) : rows),
    [rows, totales, recortada, filasRecibidas],
  );
  const totalFilas = Math.max(filasRecibidas, totales ? 0 : totalEncontradas ?? 0);

  const columns = useMemo(() => Object.keys(rows[0]).map((nombre) => {
    const muestra = data.slice(0, WIDTH_SAMPLE);
    const largo = muestra.reduce((max, fila) => Math.max(max, formatearCelda(nombre, fila[nombre]).length), nombre.length + 2);
    return {
      id: nombre,
      header: nombre,
      // Los vacíos van como undefined para que queden al final en cualquier orden.
      accessorFn: (fila) => fila[nombre] ?? undefined,
      sortFn: compararValores,
      sortUndefined: "last",
      meta: {
        esNumero: data.some((fila) => typeof fila[nombre] === "number"),
        ancho: Math.min(Math.max(largo, 6), 42) * 8 + 24,
      },
    };
  }), [rows, data]);

  const table = useTable({
    features,
    columns,
    data,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    globalFilterFn: contieneTexto,
    getColumnCanGlobalFilter: () => true,
  });

  const filas = table.getRowModel().rows;
  const virtualizer = useVirtualizer({
    count: filas.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
  });
  const visibles = virtualizer.getVirtualItems();
  const espacioArriba = visibles[0]?.start ?? 0;
  const espacioAbajo = virtualizer.getTotalSize() - (visibles.at(-1)?.end ?? 0);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [sorting, globalFilter]);

  const conCasillas = seleccionada instanceof Set;
  const elegibles = conCasillas && onSeleccionarTodas
    ? filas.map((fila) => fila.index).filter((indice) => puedeElegir?.(indice) ?? true)
    : [];
  const todasElegidas = elegibles.length > 0 && elegibles.every((indice) => seleccionada.has(indice));
  const totalColumnas = columns.length + (conCasillas ? 1 : 0);
  const anchoTotal = columns.reduce((suma, { meta }) => suma + meta.ancho, conCasillas ? ANCHO_CASILLA : 0);
  const columnaTotal = columns.find(({ meta }) => !meta.esNumero)?.id;
  const claseCelda = (meta) => `truncate px-3 text-sm text-foreground ${meta.esNumero ? "!text-right tabular-nums" : ""}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <input
          type="search"
          value={busqueda}
          onChange={(event) => setBusqueda(event.target.value)}
          placeholder="Buscar en los resultados…"
          aria-label="Buscar en los resultados"
          className="block w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-jerarquia2 focus:outline-none focus:ring-1 focus:ring-jerarquia2 sm:w-72"
        />
        <p className="text-xs text-muted-foreground" role="status">
          {globalFilter
            ? `${filas.length.toLocaleString("es-MX")} de ${data.length.toLocaleString("es-MX")} filas`
            : `${data.length.toLocaleString("es-MX")} filas`}
          {totalFilas > data.length && <strong className="text-foreground"> · Solo las primeras {data.length.toLocaleString("es-MX")} de {totalFilas.toLocaleString("es-MX")}. El Excel las incluye todas.</strong>}
        </p>
      </div>

      <div ref={scrollRef} className="modal-fill-pane flex-1 overflow-auto overscroll-contain rounded-lg border border-border bg-surface scrollbar-gray" tabIndex={0} role="region" aria-label="Tabla de resultados">
        <table className="modal-table table-fixed" style={{ minWidth: anchoTotal }} aria-rowcount={filas.length + 1}>
          <colgroup>
            {conCasillas && <col style={{ width: ANCHO_CASILLA }} />}
            {columns.map(({ id, meta }) => <col key={id} style={{ width: meta.ancho }} />)}
          </colgroup>
          <thead className="sticky top-0 z-10">
            {table.getHeaderGroups().map((grupo) => (
              <tr key={grupo.id} aria-rowindex={1}>
                {conCasillas && (
                  <th scope="col" aria-label="Selección" className="!text-center">
                    {onSeleccionarTodas && (
                      <input
                        type="checkbox"
                        checked={todasElegidas}
                        disabled={!elegibles.length}
                        onChange={() => onSeleccionarTodas(elegibles, !todasElegidas)}
                        aria-label={globalFilter ? "Elegir todas las filas encontradas" : "Elegir todas las filas"}
                        className="modal-checkbox align-middle"
                      />
                    )}
                  </th>
                )}
                {grupo.headers.map((header) => {
                  const orden = header.column.getIsSorted();
                  const { esNumero } = header.column.columnDef.meta;
                  return (
                    <th key={header.id} scope="col" aria-sort={ARIA_SORT[orden] ?? "none"} className="!p-0 text-xs">
                      <button
                        type="button"
                        onClick={(event) => header.column.toggleSorting(undefined, event.shiftKey)}
                        title={`Ordenar por ${header.column.id}`}
                        className={`flex w-full items-center gap-1 px-3 py-2 font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-jerarquia2 ${esNumero ? "justify-end" : ""}`}
                      >
                        <span className="truncate"><table.FlexRender header={header} /></span>
                        <span aria-hidden="true" className="w-2.5 shrink-0 text-[9px]">{SORT_ICON[orden] ?? ""}</span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {espacioArriba > 0 && <tr aria-hidden="true"><td colSpan={totalColumnas} className="!border-0 !p-0" style={{ height: espacioArriba }} /></tr>}
            {visibles.map(({ index }) => {
              const fila = filas[index];
              const elegida = conCasillas ? seleccionada.has(fila.index) : onSeleccionar && fila.index === seleccionada;
              const elegible = onSeleccionar && (puedeElegir?.(fila.index) ?? true);
              const seleccion = elegible && {
                tabIndex: 0,
                "aria-current": elegida || undefined,
                onClick: () => onSeleccionar(fila.index),
                onKeyDown: (event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  onSeleccionar(fila.index);
                },
                className: `cursor-pointer focus:outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-jerarquia2 ${elegida ? "fila-elegida" : ""}`,
              };
              return (
                <tr key={fila.id} aria-rowindex={index + 2} style={{ height: ROW_HEIGHT }} {...seleccion}>
                  {conCasillas && (
                    <td className="!text-center">
                      {/* La fila completa responde al clic y al teclado; la casilla solo muestra el estado. */}
                      <input type="checkbox" checked={elegida} disabled={!elegible} readOnly tabIndex={-1} aria-label={elegida ? "Seleccionada" : "Sin seleccionar"} className="modal-checkbox pointer-events-none align-middle" />
                    </td>
                  )}
                  {fila.getAllCells().map((cell) => {
                    const texto = formatearCelda(cell.column.id, cell.getValue());
                    return <td key={cell.id} title={texto} className={claseCelda(cell.column.columnDef.meta)}>{texto}</td>;
                  })}
                </tr>
              );
            })}
            {espacioAbajo > 0 && <tr aria-hidden="true"><td colSpan={totalColumnas} className="!border-0 !p-0" style={{ height: espacioAbajo }} /></tr>}
            {!filas.length && (
              <tr><td colSpan={totalColumnas} className="!py-8 !text-center text-sm text-muted-foreground">Ninguna fila coincide con la búsqueda.</td></tr>
            )}
          </tbody>
          {totales && (
            <tfoot className="sticky bottom-0 z-10">
              <tr style={{ height: ROW_HEIGHT }}>
                {conCasillas && <td className="border-t border-border bg-surface-secondary" />}
                {columns.map(({ id, meta }) => {
                  const texto = id === columnaTotal ? (globalFilter ? `${totalLabel} general` : totalLabel) : formatearCelda(id, totales[id]);
                  return <td key={id} title={texto} className={`${claseCelda(meta)} border-t border-border bg-surface-secondary font-semibold`}>{texto}</td>;
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};

export default TablaResultados;
