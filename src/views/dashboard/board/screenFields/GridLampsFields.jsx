import ModalEmptyState from "../../../../components/Modal/ModalEmptyState";
import { useErrorToast } from "../../../../hooks/useErrorToast";
import React, { useState, useEffect } from "react";
import { GetGridFields } from "../../../../services/mark/orochi/LokiServices";
import useSelectedRowStore from "./selectedRowStore";
import { useWalletProducts } from "../../../login/WalletProduct";
import { IconDrag } from "../../../../components/Iconos/IconDrag";
import { useProductoActivo } from "../../../../hooks/useProductoActivo";

const GridLampsFields = ({ idProducto: idProductoElegido }) => {
  const [tableData, setTableData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useErrorToast();
  const [draggedHeader, setDraggedHeader] = useState(""); // Estado para el header que se arrastra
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

  // Cuando comienza el arrastre del header
  const handleDragStart = (e, headerName) => {
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData("text/plain", `[${headerName}]`);
    setDraggedHeader(headerName);
    console.log(`Arrastrando header: [${headerName}]`);
  };

  // Cuando termina el arrastre
  const handleDragEnd = () => {
    setDraggedHeader("");
  };

  // Manejar click en fila usando el store
  const handleRowClick = (row, index) => {
    console.log("GridLampsFields - Click en fila:", index, row);
    setSelectedRow(row, index);
  };

  if (loading) {
    return (
      <div className="bg-[var(--color-background-secondary)] p-4 rounded-lg shadow-sm">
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

  return (
    <div className="bg-[var(--color-border)] rounded-lg shadow-sm h-106">
      <div className="overflow-x-auto rounded-lg h-106">
        <table className="min-w-full bg-surface">
          <thead>
            <tr className="bg-background-secondary border-b">
              {Object.keys(tableData[0] || {}).map((key) => (
                <th
                  key={key}
                  draggable="true"
                  onDragStart={(e) => handleDragStart(e, key)}
                  onDragEnd={handleDragEnd}
                  className={`
                    py-2 px-3 text-left text-xs font-bold text-[var(--color-text-inverse)] whitespace-nowrap
                    cursor-grabb ing select-none
                    hover:bg-green-950 hover:text-[var(--color-text-black)] bg-jerarquia4
                    transition-[background-color,color,opacity,transform] duration-150 ease-out
                    cursor-grabbing
                    ${
                      draggedHeader === key
                        ? "opacity-50 scale-95 bg-green-950"
                        : ""
                    }
                  `}
                  title="Arrastra este encabezado a Alias o Campos"
                >
                  <div className="flex text-sm items-center gap-1">
                    <IconDrag className=" text-bgsuccess" />
                    <span className="inline-flex items-center">{key}</span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableData.map((row, index) => (
              <tr
                key={index}
                className={`
                  ${index % 2 === 0 ? "bg-[var(--color-jerarquia2)]" : "bg-[var(--color-jerarquia3)]"} 
                  border-b-jerarquia4 
                  cursor-pointer 
                  transition-colors 
                  duration-200
                  ${
                    selectedRowIndex === index
                      ? "bg-blue-100 border-jerarquia2 border-2"
                      : "hover:bg-surface-secondary"
                  }
                `}
                onClick={() => handleRowClick(row, index)}
              >
                {Object.values(row).map((value, i) => (
                  <td
                    key={i}
                    className={`py-2 px-3 text-sm border-b-jerarquia4 whitespace-nowrap ${
                      typeof value === "number"
                        ? "text-right font-medium"
                        : "text-left"
                    } ${
                      Object.keys(row)[i] === "currentbalance" ||
                      Object.keys(row)[i] === "initialbalance"
                        ? "text-green-700"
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
                        : value.toString().trim()}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default GridLampsFields;
