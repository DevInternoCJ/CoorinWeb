import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useState, useEffect, useMemo } from "react";
import JerarquiaConR from "../../branchs/JerarquiaConR";
import { obetenerJerarquiaEncargados } from "../../../../../services/mark/orochi/LokiServices";
import ModalEmptyState from "../../../../../components/Modal/ModalEmptyState";
import { buildKeyLookup, formatProductivityValue, getProductivityColumns, readColumn } from "./productivityColumns";

const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });
const SORT_ICON = { asc: "▲", desc: "▼" };

const collectSubtreeIds = (node) => {
  const ids = [];
  const walk = (current) => {
    const id = Number(current?.idEjecutivo);
    if (Number.isInteger(id) && id > 0) ids.push(id);
    (current?.subordinados ?? []).forEach(walk);
  };
  walk(node);
  return ids;
};

const ModalProductividadContent = ({
  timeFilter,
  selectedIndicator,
  selectedExecutiveNode,
  setSelectedExecutiveNode,
  selectedExecutiveInfo,
  setSelectedExecutiveInfo,
  productivityData,
  loadingProductivity,
  errorProductivity,
  setSelectedUserFromTree,
  toolbar = null,
  summaryRow = null,
  summaryLabel = null,
  totalRegistros = null,
}) => {
  // Estados mínimos para la jerarquía
  const [executiveTree, setExecutiveTree] = useState([]);
  const [loadingJerarquia, setLoadingJerarquia] = useState(false);
  const [errorJerarquia, setErrorJerarquia] = useErrorToast();
  const [allHierarchyIds, setAllHierarchyIds] = useState([]);

  // Estados requeridos por JerarquiaConR (aunque no se usen directamente aquí)
  const [_selectedExecutives, setSelectedExecutives] = useState([]);
  const [_selectedRows, setSelectedRows] = useState([]);
  const [_editValues, setEditValues] = useState({});

  // Obtener la jerarquía de ejecutivos (idéntico a otros modales)
  useEffect(() => {
    const fetchExecutiveTree = async () => {
      setLoadingJerarquia(true);
      setErrorJerarquia(null);
      try {
        const userData = JSON.parse(sessionStorage.getItem("userData"));
        const idEjecutivo = userData?.idEjecutivo || null;
        const usuario = userData?.usuario || "";
        // El campo del nombre puede estar en diferentes propiedades según el login
        const nombreEjecutivo = userData?.nombre;
        if (!idEjecutivo)
          throw new Error("No se encontró el idEjecutivo del usuario logueado");
        const data = await obetenerJerarquiaEncargados(idEjecutivo);
        let tree = [];
        if (Array.isArray(data)) {
          const found = data.find((n) => n.idEjecutivo === idEjecutivo);
          if (found) {
            tree = data;
          } else {
            tree = [
              {
                idEjecutivo,
                usuario,
                nombreEjecutivo,
                subordinados: data,
              },
            ];
          }
        }
        setExecutiveTree(tree);
      } catch (e) {
        setErrorJerarquia("Error al obtener la jerarquía de ejecutivos", e);
        setExecutiveTree([]);
      } finally {
        setLoadingJerarquia(false);
      }
    };
    fetchExecutiveTree();
  }, [setErrorJerarquia]);

  // Calcular todos los ids de la jerarquía al cargar
  useEffect(() => {
    const userData = JSON.parse(sessionStorage.getItem("userData") || localStorage.getItem("userData") || "{}");
    const idEjecutivo =
      userData?.idEjecutivo || userData?.idejecutivo || userData?.id || null;
    if (!idEjecutivo || !executiveTree.length) return;
    const rootNode = executiveTree.find((n) => n.idEjecutivo === idEjecutivo);
    const getAllHierarchyIds = (node) => {
      let ids = [];
      if (!node) return ids;
      if (node.idEjecutivo) ids.push(node.idEjecutivo);
      if (Array.isArray(node.subordinados) && node.subordinados.length > 0) {
        for (const sub of node.subordinados) {
          ids = ids.concat(getAllHierarchyIds(sub));
        }
      }
      return ids;
    };
    if (rootNode) {
      const allIds = getAllHierarchyIds(rootNode)
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0);
      setAllHierarchyIds(allIds);
      if (!selectedExecutiveNode && allIds.length > 0) {
        setSelectedExecutiveNode(allIds[0]);
      }
    } else {
      setAllHierarchyIds([]);
    }
  }, [executiveTree, selectedExecutiveNode, setSelectedExecutiveNode]);

  // Callback para manejar la selección de un nodo del árbol
  const handleNodeSelect = (node) => {
    // Guardar información completa del nodo seleccionado
    if (setSelectedExecutiveInfo) {
      setSelectedExecutiveInfo({
        idEjecutivo: node.idEjecutivo,
        usuario: node.usuario,
        nombreEjecutivo: node.nombreEjecutivo,
        // Nodo hoja = sin dependientes: el legacy deshabilita "Hora" y reduce los indicadores.
        esHoja: !(Array.isArray(node.subordinados) && node.subordinados.length > 0),
        // Solo se usan si la API exige IDs explícitos en vez de IdsEjecutivos [].
        subtreeIds: collectSubtreeIds(node),
      });
    }

    // Actualizar el ID seleccionado
    setSelectedExecutiveNode(node.idEjecutivo);

    const userData = JSON.parse(sessionStorage.getItem("userData") || localStorage.getItem("userData") || "{}");
    const idEjecutivoSesion =
      userData?.idEjecutivo || userData?.idejecutivo || userData?.id || null;
    const isSessionUser = node.idEjecutivo === idEjecutivoSesion;

    // Si es el usuario de sesión, mostrar todos los datos (null = sin filtro)
    // Si es otro usuario, filtrar por su nombre de usuario
    if (isSessionUser) {
      if (setSelectedUserFromTree) setSelectedUserFromTree(null);
    } else {
      if (setSelectedUserFromTree) setSelectedUserFromTree(node.usuario);
    }
  };

  // Renderizado recursivo para la jerarquía (usado internamente si es necesario)
  const renderExecutiveTree = (tree, level = 0) => {
    if (!Array.isArray(tree)) return null;
    return tree.map((node, idx) => {
      const isSelected = node.idEjecutivo === selectedExecutiveNode;

      return (
        <React.Fragment key={node.usuario || node.id || idx}>
          <div
            className={`executive-hierarchy-item${
              isSelected ? " selected" : ""
            }`}
            style={{
              paddingLeft: level * 18,
              marginBottom: 2,
              fontWeight: 500,
              fontSize: 13,
              color: isSelected ? "#2b463c" : undefined,
              userSelect: "none",
            }}
            onClick={() => {
              setSelectedExecutiveNode(node.idEjecutivo);
              handleNodeSelect(node);
            }}
            title={
              Array.isArray(node.subordinados) && node.subordinados.length > 0
                ? "Mostrar solo subordinados"
                : "Mostrar solo este ejecutivo"
            }
          >
            {node.usuario || ""} - {node.nombreEjecutivo || ""}
          </div>
          {Array.isArray(node.subordinados) &&
            node.subordinados.length > 0 &&
            renderExecutiveTree(node.subordinados, level + 1)}
        </React.Fragment>
      );
    });
  };

  // Una sola definición por indicador: encabezado visible + posibles claves del backend.
  // Antes había tres funciones (títulos, <th> y conteo) que se desfasaban entre sí.
  const columns = getProductivityColumns(selectedIndicator, timeFilter, productivityData);

  // Como el DataGridView del legacy: se ordena por columna y la fila de sumas queda abajo (SortTotalRow).
  const [sort, setSort] = useState(null);
  const sortedRows = useMemo(() => {
    if (!sort) return productivityData;
    const column = columns.find((item) => item.label === sort.label);
    if (!column) return productivityData;
    const valueOf = (row) => readColumn(row, buildKeyLookup(row), column);
    const factor = sort.dir === "asc" ? 1 : -1;
    return [...productivityData].sort((a, b) => {
      const left = valueOf(a);
      const right = valueOf(b);
      if (left === undefined || right === undefined) return left === right ? 0 : left === undefined ? 1 : -1;
      return (typeof left === "number" && typeof right === "number"
        ? left - right
        : collator.compare(String(left), String(right))) * factor;
    });
  }, [productivityData, sort, columns]);
  const toggleSort = (label) => setSort((current) => (
    current?.label !== label ? { label, dir: "asc" } : current.dir === "asc" ? { label, dir: "desc" } : null
  ));

  const renderRow = (item, key, className = "", label = null) => {
    const lookup = buildKeyLookup(item);
    return (
      <tr key={key} className={className}>
        {columns.map((column, idx) => {
          const raw = readColumn(item, lookup, column);
          // En la fila de sumas la primera columna muestra "Total"/"Promedio" (en Hora el backend manda 0).
          const display = label && idx === 0 ? label : label && column.format === "text" ? "" : formatProductivityValue(column, raw);
          const numeric = column.format !== "text" && column.format !== "hour";
          return (
            <td key={column.label} title={display} className={`${idx === 0 ? "font-semibold" : ""} ${numeric ? "text-right tabular-nums" : ""}`}>
              {display}
            </td>
          );
        })}
      </tr>
    );
  };
  const renderTableRows = () => sortedRows.map((item, index) => renderRow(item, index));

  // TotalRegistros cuenta ejecutivos como el legacy (hoja = 1), no filas visibles.
  const ejecutivos = totalRegistros ?? productivityData.length;
  const nombreNodo = selectedExecutiveInfo?.nombreEjecutivo && selectedExecutiveInfo.nombreEjecutivo !== "--"
    ? selectedExecutiveInfo.nombreEjecutivo
    : selectedExecutiveInfo?.usuario;
  const statusText = loadingProductivity
    ? "Cargando datos..."
    : errorProductivity
      ? "Error al cargar datos"
      : !selectedExecutiveNode
        ? "Seleccione un indicador y ejecutivo"
        : productivityData.length > 0
          ? `${nombreNodo ? `${nombreNodo} · ` : ""}${ejecutivos.toLocaleString("es-MX")} ${ejecutivos === 1 ? "ejecutivo" : "ejecutivos"}`
          : "Sin datos para el ejecutivo seleccionado";

  return (
    <>
      <div className="productividad-modal-layout flex min-w-0 flex-1 flex-col gap-3 lg:min-h-0 lg:flex-row lg:gap-4">
        {/* Columna izquierda - Jerarquía de Ejecutivos */}
        <JerarquiaConR
          executiveTree={executiveTree}
          loadingJerarquia={loadingJerarquia}
          errorJerarquia={errorJerarquia}
          selectedExecutiveNode={selectedExecutiveNode}
          allHierarchyIds={allHierarchyIds}
          setSelectedExecutives={setSelectedExecutives}
          setSelectedRows={setSelectedRows}
          setEditValues={setEditValues}
          setSelectedExecutiveNode={setSelectedExecutiveNode}
          className="modal-fill-pane shrink-0 lg:basis-[30%]"
          style={{ height: "auto", maxHeight: undefined }}
          renderExecutiveTree={renderExecutiveTree}
          onNodeSelect={handleNodeSelect}
        />

        {/* Columna derecha - Tabla de datos con scroll interno */}
        <div
          className="flex min-h-0 w-full min-w-0 flex-1 flex-col rounded-lg border border-[var(--color-jerarquia1)] bg-[var(--color-surface)] px-3 pb-3 pt-3 shadow transition-colors duration-300"
        >
          <div className="mb-2 flex w-full flex-shrink-0 flex-wrap items-center justify-between gap-2">
            <span className="modal-span-1 pl-1" role="status">{statusText}</span>
            {toolbar}
          </div>

          {errorProductivity ? (
            <ModalEmptyState>No se pudo cargar la productividad. Se intentará de nuevo al actualizar la vista.</ModalEmptyState>
          ) : !loadingProductivity && productivityData.length === 0 ? (
            <ModalEmptyState>
              {selectedExecutiveNode
                ? "No hay productividad registrada hoy para este ejecutivo y su equipo. La vista se actualiza sola."
                : "Selecciona un ejecutivo en el árbol para ver su productividad."}
            </ModalEmptyState>
          ) : (
            <div
              className="scrollbar-gray modal-fill-pane relative min-w-0 flex-1 overflow-auto"
              style={{ WebkitOverflowScrolling: "touch" }}
              aria-busy={loadingProductivity}
            >
              <table className="modal-table mb-2" style={{ minWidth: "400px", width: "max-content" }}>
                <thead className="sticky top-0 z-10">
                  <tr>
                    {columns.map((column) => {
                      const dir = sort?.label === column.label ? sort.dir : null;
                      const numeric = column.format !== "text" && column.format !== "hour";
                      return (
                        <th key={column.label} scope="col" aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"} className="!p-0">
                          <button
                            type="button"
                            onClick={() => toggleSort(column.label)}
                            title={`Ordenar por ${column.label}`}
                            className={`flex w-full items-center gap-1 px-3 py-2 font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-jerarquia2 ${numeric ? "justify-end" : ""}`}
                          >
                            <span>{column.label}</span>
                            <span aria-hidden="true" className="w-2.5 text-[9px]">{dir ? SORT_ICON[dir] : ""}</span>
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {loadingProductivity && productivityData.length === 0 ? (
                    <tr><td colSpan={columns.length} className="py-4 text-center">Cargando datos...</td></tr>
                  ) : renderTableRows()}
                </tbody>
                {summaryRow && productivityData.length > 0 && (
                  <tfoot className="sticky bottom-0 z-10 bg-surface-secondary font-semibold">
                    {renderRow(summaryRow, "total", "border-t border-border", summaryLabel ?? "Total")}
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default ModalProductividadContent;
