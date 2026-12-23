import GlobalModal from "../../../../components/Modal/GlobalModal";
import ModalEmptyState from "../../../../components/Modal/ModalEmptyState";
import { useErrorToast } from "../../../../hooks/useErrorToast";
import React, { useState, useEffect } from "react";
import { GetGridFields } from "../../../../services/mark/orochi/LokiServices";
import useSelectedRowStore from "./selectedRowStore";
import { useCampoActivoStore, useCancelarCampo } from "./campoActivoStore";
import CampoArrastrable from "./CampoArrastrable";
import { useWalletProducts } from "../../../login/WalletProduct";
import { IconDrag } from "../../../../components/Iconos/IconDrag";
import { useProductoActivo } from "../../../../hooks/useProductoActivo";

// Los textos más largos (por ejemplo Notas) se recortan para no estirar la tabla.
const MAX_CARACTERES = 40;

// Notas junta sus registros en un solo texto: "2019-10-09 ..., 2019-10-05 ...".
const separarNotas = (texto = "") => texto.split(/,\s+(?=\d{4}-\d{2}-\d{2}\s)/);

const TextoCelda = ({ texto, columna, onVer }) => {
  if (texto.length <= MAX_CARACTERES) return texto;
  return (
    <span className="flex items-center gap-2">
      <span className="max-w-56 truncate">{texto.slice(0, 120)}</span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onVer({ columna, texto });
        }}
        aria-label={`Ver el texto completo de ${columna}`}
        className="shrink-0 rounded-md border border-jerarquia2 px-2 py-0.5 text-xs font-medium text-foreground transition-colors duration-150 hover:bg-jerarquia2/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2"
      >
        Ver todo
      </button>
    </span>
  );
};

const GridLampsFields = ({ idProducto: idProductoElegido }) => {
  const [tableData, setTableData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useErrorToast();
  const [filtro, setFiltro] = useState("");
  const [detalle, setDetalle] = useState(null);
  const { campo, arrastrando, soltar } = useCampoActivoStore();
  useCancelarCampo();
  const { setSelectedRow, selectedRowIndex } = useSelectedRowStore();
  const { error: errorProductos } = useWalletProducts();
  const { idProducto } = useProductoActivo(idProductoElegido);

  useEffect(() => {
    if (!idProducto || idProducto === 0) return;
    const fetchGridData = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await GetGridFields(idProducto);
        setTableData(data);
      } catch (err) {
        console.error("Error fetching grid data:", err);
        setError("No se pudieron cargar los datos de ejemplo.", err);
      } finally {
        setLoading(false);
      }
    };
    fetchGridData();
  }, [idProducto, setError]);

  // Sin producto no hay consulta que esperar: se evita dejar la vista cargando.
  useEffect(() => {
    if (!errorProductos) return;
    setError("No se pudieron cargar los productos.", errorProductos);
    setLoading(false);
  }, [errorProductos, setError]);

  // Manejar click en fila usando el store
  const handleRowClick = (row, index) => {
    console.log("GridLampsFields - Click en fila:", index, row);
    setSelectedRow(row, index);
  };

  if (loading) {
    return (
      <div className="bg-surface p-4 rounded-lg border border-border shadow-sm">
        <div className="flex justify-center items-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-jerarquia2"></div>
          <span className="ml-3 text-muted-foreground">Cargando datos...</span>
        </div>
      </div>
    );
  }
  if (error) return <ModalEmptyState>No se pudo cargar la información. Intenta de nuevo.</ModalEmptyState>;

  if (tableData.length === 0) {
    return (
      <div className="bg-surface p-4 rounded-lg border border-border shadow-sm">
        <div className="text-center py-8 text-muted-foreground">
          No hay datos disponibles
        </div>
      </div>
    );
  }

  const texto = filtro.trim().toLowerCase();
  const columnas = Object.keys(tableData[0]).filter((key) => key.toLowerCase().includes(texto));

  return (
    <div className="flex h-80 shrink-0 flex-col rounded-lg lg:h-auto lg:min-h-32 lg:flex-1 border border-border bg-surface shadow-sm">
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-t-lg border-b border-border px-3 py-1 transition-colors duration-150 ${campo ? "bg-jerarquia2/20" : ""}`}>
        <p role="status" className="flex min-w-0 items-center gap-2 text-sm text-foreground">
          <IconDrag className="shrink-0 text-jerarquia2" />
          {!campo && <span><strong>Arrastra</strong> un encabezado hasta Alias o Campos, o haz <strong>clic</strong> en él y luego en el destino.</span>}
          {campo && arrastrando && <span>Suelta <strong>[{campo}]</strong> en un recuadro punteado de Alias o Campos.</span>}
          {campo && !arrastrando && <span>Haz clic en el Alias o Campo donde quieras insertar <strong>[{campo}]</strong>.</span>}
        </p>
        <div className="flex items-center gap-2">
          {campo && !arrastrando && (
            <button type="button" onClick={soltar} className="rounded-md border border-border bg-surface px-3 py-1 text-sm text-foreground hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2">
              Cancelar
            </button>
          )}
          <input
            type="search"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            aria-label="Buscar campo"
            placeholder="Buscar campo..."
            className="w-48 rounded-md border border-border bg-surface-secondary px-2 py-1 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-jerarquia2"
          />
        </div>
      </div>
      {columnas.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">Ningún campo coincide con la búsqueda.</p>}
      <div className="scrollbar-gray min-h-0 flex-1 overflow-auto rounded-b-lg">
        <table className="min-w-full bg-surface">
          <thead className="sticky top-0 z-10">
            <tr className="bg-[var(--color-surface-sidebar)]">
              {columnas.map((key) => (
                <th key={key} scope="col" className="border-b border-border px-1 py-1 text-left">
                  <CampoArrastrable nombre={key} destino="Alias o Campos" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableData.map((row, index) => (
              <tr
                key={index}
                aria-selected={selectedRowIndex === index}
                className={`cursor-pointer transition-colors duration-200 ${
                  selectedRowIndex === index
                    ? "bg-jerarquia2/25 font-medium shadow-[inset_3px_0_0_var(--color-jerarquia2)]"
                    : `hover:bg-jerarquia2/10 ${index % 2 === 0 ? "bg-surface" : "bg-surface-secondary"}`
                }`}
                onClick={() => handleRowClick(row, index)}
              >
                {columnas.map((key) => [key, row[key]]).map(([key, value]) => (
                  <td
                    key={key}
                    className={`px-2.5 py-1 text-sm border-b border-border whitespace-nowrap ${
                      typeof value === "number"
                        ? "text-right font-medium"
                        : "text-left"
                    } ${
                      key === "currentbalance" ||
                      key === "initialbalance"
                        ? "text-jerarquia3"
                        : "text-foreground"
                    }`}
                  >
                    {value === null || value === "NULL"
                      ? "N/A"
                      : typeof value === "number"
                        ? value.toLocaleString("es-MX", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })
                        : <TextoCelda texto={value.toString().trim()} columna={key} onVer={setDetalle} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <GlobalModal isOpen={Boolean(detalle)} onClose={() => setDetalle(null)} title={detalle?.columna} size="md" height="auto" showSave={false} cancelText="Cerrar">
        <ul className="divide-y divide-border text-sm leading-relaxed text-foreground">
          {separarNotas(detalle?.texto).map((nota, i) => (
            <li key={i} className="whitespace-pre-line py-2 [overflow-wrap:anywhere]">{nota}</li>
          ))}
        </ul>
      </GlobalModal>
    </div>
  );
};

export default GridLampsFields;
