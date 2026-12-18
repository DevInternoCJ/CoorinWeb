import React, { useMemo, useRef, useState } from "react";

const nombreDe = (node) =>
  String(node?.nombreEjecutivo || node?.NombreEjecutivo || node?.ejecutivo || node?.nombre || "");

// Sin acentos ni mayúsculas: "jimenez" encuentra "Jiménez".
const normalizar = (texto) => String(texto).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase();

// Conserva los nodos que coinciden y la ruta de jefes hasta ellos (igual que la Ramificación del tablero).
const filtrarArbol = (nodes, query) => (Array.isArray(nodes) ? nodes.reduce((result, node) => {
  const children = filtrarArbol(node?.subordinados, query);
  const texto = normalizar(`${node?.usuario || node?.Usuario || ""} ${nombreDe(node)}`);
  if (texto.includes(query) || children.length) result.push({ ...node, subordinados: children });
  return result;
}, []) : []);

const JerarquiaConR = ({
  executiveTree,
  loadingJerarquia,
  errorJerarquia,
  selectedExecutiveNode,
  setSelectedExecutives,
  setSelectedRows,
  setSelectedExecutiveNode,
  useCheckbox = false,
  usuariosValidadores = [],
  handleSeleccionarUsuario = () => {},
  producto = null,
  omitSessionExecutive = false,
  onNodeSelect = null, // Callback para notificar cuando se selecciona un nodo
  className = "",
  style = {},
}) => {
  // Logo y datos de sesión
  const userData = JSON.parse(sessionStorage.getItem("userData"));
  const idEjecutivoSesion =
    userData?.idEjecutivo || userData?.idejecutivo || userData?.id || null;
  const nombreSesion =
    userData?.nombre || userData?.nombreEjecutivo || userData?.ejecutivo || "";
  const usuarioSesion = userData?.usuario || "";

  // Ref para el contenedor de la ramificación
  const ramificacionRef = useRef(null);
  // Estado local para colapsar/expandir nodos
  const [collapsedNodes, setCollapsedNodes] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const query = normalizar(searchTerm.trim());
  const visibleTree = useMemo(
    () => (query ? filtrarArbol(executiveTree, query) : executiveTree),
    [executiveTree, query],
  );

  const toggleCollapse = (id) => {
    setCollapsedNodes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Recolectar todos los ids de un nodo (incluye el propio nodo y todos sus subordinados recursivamente)
  const collectAllIds = (node) => {
    const ids = [];
    if (!node) return ids;
    if (node.idEjecutivo) ids.push(Number(node.idEjecutivo));
    if (Array.isArray(node.subordinados)) {
      for (const s of node.subordinados) {
        ids.push(...collectAllIds(s));
      }
    }
    return ids;
  };

  // Render normal (sin checkbox)
  const renderNode = (node, level = 0, keyPath = "") => {
    if (!node) return null;
    const nodeKey = `${keyPath || "node"}-${node.idEjecutivo || node.usuario || Math.random()}`;
    const hasSub =
      Array.isArray(node.subordinados) && node.subordinados.length > 0;
    // Al buscar se despliegan las ramas para que se vean las coincidencias.
    const isCollapsed = query ? false : !!collapsedNodes[node.idEjecutivo];
    const isSelected = Number(selectedExecutiveNode) === Number(node.idEjecutivo);
    return (
      <div
        key={nodeKey}
        className={`hs-accordion hs-dragged:bg-primary/10 hs-dragged:rounded nested-2-${level + 1}${isSelected ? " hs-tree-view-selected:bg-surface-secondary" : ""}`}
        role="treeitem"
        aria-expanded={hasSub ? !isCollapsed : undefined}
        id={`hs-cco-${nodeKey}-heading`}
        data-hs-tree-view-item={JSON.stringify({
          value: node.usuario || node.nombreEjecutivo || node.idEjecutivo,
          isDir: hasSub,
        })}
        style={{ minWidth: "max-content" }}
      >
        {/* Heading */}
        <div
          className={`hs-accordion-heading tree-node-heading py-px flex items-center gap-x-0.5 w-full${isSelected ? " is-selected" : ""}`}
          aria-selected={isSelected}
        >
          {hasSub && (
            <button
              className="hs-accordion-toggle size-5 flex justify-center items-center rounded-md focus:outline-hidden disabled:opacity-50 disabled:pointer-events-none"
              aria-expanded={!isCollapsed}
              aria-controls={`hs-cco-${nodeKey}-collapse`}
              type="button"
              style={{ background: "var(--color-jerarquia1)" }}
              onMouseOver={(e) =>
                (e.currentTarget.style.background = "var(--color-jerarquia2)")
              }
              onMouseOut={(e) =>
                (e.currentTarget.style.background = "var(--color-jerarquia1)")
              }
              onFocus={(e) =>
                (e.currentTarget.style.background = "var(--color-jerarquia2)")
              }
              onBlur={(e) =>
                (e.currentTarget.style.background = "var(--color-jerarquia1)")
              }
              onClick={(e) => {
                e.stopPropagation();
                toggleCollapse(node.idEjecutivo);
              }}
            >
              <svg
                className="size-4 text-foreground"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14"></path>
                <path
                  className={isCollapsed ? "block" : "hidden"}
                  d="M12 5v14"
                ></path>
              </svg>
            </button>
          )}
          <div
            className={`grow rounded-md cursor-pointer flex items-center`}
            onClick={() => {
              setSelectedExecutiveNode(node.idEjecutivo);
              setSelectedRows([]);
              // Seleccionar todo el subárbol del nodo (excluyendo el id de sesión si aplica)
              const allIds = collectAllIds(node).filter(
                (id) => id !== Number(idEjecutivoSesion),
              );
              if (allIds.length > 0) setSelectedExecutives(allIds);
              else if (node.idEjecutivo)
                setSelectedExecutives([Number(node.idEjecutivo)]);
              // Notificar al componente padre sobre la selección del nodo.
              // No se mueve el scroll: el usuario conserva su lugar en el árbol.
              if (onNodeSelect) onNodeSelect(node);
            }}
            onDoubleClick={() => {
              if (hasSub) toggleCollapse(node.idEjecutivo);
            }}
            title={`${node.usuario} - ${nombreDe(node)}`}
          >
            <span
              className="tree-node-label text-xs font-medium w-full px-1"
              style={{
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                display: "inline-block",
              }}
            >
              {node.usuario} - {nombreDe(node)}
            </span>
          </div>
        </div>
        {/* Collapse */}
        {hasSub && !isCollapsed && (
          <div
            id={`hs-cco-${nodeKey}-collapse`}
            className="hs-accordion-content overflow-hidden transition-[height] duration-300"
            role="group"
            aria-labelledby={`hs-cco-${nodeKey}-heading`}
          >
            <div
              className="ps-5 border-l border-gray-100 dark:border-neutral-700 pl-2"
              style={{ minWidth: "max-content" }}
            >
              {node.subordinados.map((child, cidx) =>
                renderNode(child, level + 1, `${nodeKey}-${cidx}`),
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Render versión 2 con checkbox
  const renderNodeCheckbox = (node, level = 0, keyPath = "") => {
    if (!node) return null;
    const nodeKey = `${keyPath || "node"}-${node.idEjecutivo || node.usuario || Math.random()}`;
    const hasSub =
      Array.isArray(node.subordinados) && node.subordinados.length > 0;
    const isCollapsed = query ? false : !!collapsedNodes[node.idEjecutivo];
    const indexUV = usuariosValidadores.findIndex(
      (u) => u.idEjecutivo === node.idEjecutivo,
    );
    const isChecked =
      indexUV !== -1 ? usuariosValidadores[indexUV].seleccionado : false;
    const isDisabled = !producto;
    return (
      <div
        key={nodeKey}
        className={`hs-accordion hs-dragged:bg-primary/10 hs-dragged:rounded nested-2-${level + 1}${isChecked ? " hs-tree-view-selected:bg-surface-secondary" : ""}`}
        role="treeitem"
        aria-expanded={hasSub ? !isCollapsed : undefined}
        id={`hs-cco-${nodeKey}-heading`}
        data-hs-tree-view-item={JSON.stringify({
          value: node.usuario || node.nombreEjecutivo || node.idEjecutivo,
          isDir: hasSub,
        })}
        style={{
          minWidth: "max-content",
          opacity: isDisabled ? 0.5 : 1,
          pointerEvents: isDisabled ? "none" : "auto",
        }}
      >
        {/* Heading */}
        <div
          className={`hs-accordion-heading tree-node-heading py-0.5 flex items-center gap-x-0.5 w-full${isChecked ? " is-selected" : ""}`}
        >
          {hasSub && (
            <button
              className="hs-accordion-toggle size-6 flex justify-center items-center rounded-md focus:outline-hidden disabled:opacity-50 disabled:pointer-events-none"
              aria-expanded={!isCollapsed}
              aria-controls={`hs-cco-${nodeKey}-collapse`}
              type="button"
              style={{ background: "var(--color-jerarquia1)" }}
              onMouseOver={(e) =>
                (e.currentTarget.style.background = "var(--color-jerarquia2)")
              }
              onMouseOut={(e) =>
                (e.currentTarget.style.background = "var(--color-jerarquia1)")
              }
              onFocus={(e) =>
                (e.currentTarget.style.background = "var(--color-jerarquia2)")
              }
              onBlur={(e) =>
                (e.currentTarget.style.background = "var(--color-jerarquia1)")
              }
              onClick={(e) => {
                e.stopPropagation();
                if (!isDisabled) toggleCollapse(node.idEjecutivo);
              }}
              disabled={isDisabled}
            >
              <svg
                className="size-4 text-jerarquia4"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14"></path>
                <path
                  className={isCollapsed ? "block" : "hidden"}
                  d="M12 5v14"
                ></path>
              </svg>
            </button>
          )}
          <input
            type="checkbox"
            checked={isChecked}
            disabled={isDisabled}
            className="modal-checkbox-small mr-2"
            style={{
              accentColor: isChecked
                ? "var(--color-jerarquia3)"
                : "var(--color-jerarquia1)",
            }}
            onChange={(e) => {
              e.stopPropagation();
              if (!isDisabled && indexUV !== -1)
                handleSeleccionarUsuario(node.usuario, indexUV);
            }}
          />
          <span
            className="tree-node-label text-xs font-medium"
            style={{
              cursor: isDisabled ? "not-allowed" : "pointer",
              userSelect: "none",
            }}
            onClick={() => {
              if (!isDisabled && indexUV !== -1)
                handleSeleccionarUsuario(node.usuario, indexUV);
            }}
          >
            {node.usuario} - {nombreDe(node)}
          </span>
        </div>
        {/* Collapse */}
        {hasSub && !isCollapsed && (
          <div
            id={`hs-cco-${nodeKey}-collapse`}
            className="hs-accordion-content overflow-hidden transition-[height] duration-300"
            role="group"
            aria-labelledby={`hs-cco-${nodeKey}-heading`}
          >
            <div
              className="ps-7 border-l border-gray-100 dark:border-neutral-700 pl-3"
              style={{ minWidth: "max-content" }}
            >
              {node.subordinados.map((child, cidx) =>
                renderNodeCheckbox(child, level + 1, `${nodeKey}-${cidx}`),
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      ref={ramificacionRef}
      className={`productividad-branch scrollbar-gray ${className}`}
      style={{
        height: "55vh",
        maxHeight: "55vh",
        overflowY: "auto",
        width: "100%",
        minWidth: 0,
        boxSizing: "border-box",

        background: "var(--color-surface)",
        borderRadius: 8,
        border: "1px solid var(--color-border)",
        padding: "1vh 0.8vw",
        ...style,
      }}
    >
      {/* Encabezado fijo: ejecutivo de la sesión + buscador, visibles aunque se desplace el árbol */}
      <div
        className="sticky z-[4] bg-[var(--color-surface)] pb-2"
        style={{ top: "-1vh", marginTop: "-1vh", paddingTop: "1vh" }}
      >
      {/* Usuario y Ejecutivo principal (solo si no se omite) */}
      {!omitSessionExecutive && idEjecutivoSesion && (
        <div
          className={`sticky-session-executive !static !mb-2${
            useCheckbox
              ? ""
              : selectedExecutiveNode === Number(idEjecutivoSesion)
                ? " selected"
                : ""
          }`}
          title={
            useCheckbox
              ? "Ejecutivo de la sesión actual"
              : "Mostrar metas de todos los subordinados del ejecutivo de la sesión"
          }
          onClick={() => {
            // ✅ Solo ejecutar la lógica de selección si NO está en modo checkbox
            if (!useCheckbox) {
              const rootNode = Array.isArray(executiveTree)
                ? executiveTree.find(
                    (n) => Number(n.idEjecutivo) === Number(idEjecutivoSesion),
                  )
                : null;

              if (rootNode) {
                const allIds = collectAllIds(rootNode).filter(
                  (id) => id !== Number(idEjecutivoSesion),
                );
                if (allIds.length > 0) setSelectedExecutives?.(allIds);
                else setSelectedExecutives?.([Number(idEjecutivoSesion)]);
                if (onNodeSelect) onNodeSelect(rootNode);
              } else {
                setSelectedExecutives?.([Number(idEjecutivoSesion)]);
                if (onNodeSelect)
                  onNodeSelect({
                    idEjecutivo: idEjecutivoSesion,
                    usuario: usuarioSesion,
                    nombreEjecutivo: nombreSesion,
                  });
              }
              setSelectedRows?.([]);
              setSelectedExecutiveNode?.(Number(idEjecutivoSesion));
            }
            // En modo checkbox, el sticky executive es solo informativo
          }}
          style={{
            cursor: useCheckbox ? "default" : "pointer",
            opacity: useCheckbox ? 0.8 : 1,
          }}
        >
          {usuarioSesion} - {nombreSesion}
        </div>
      )}
        <div className="relative">
          <svg className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--color-text-muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Buscar por nombre o usuario…"
            aria-label="Buscar ejecutivo por nombre o usuario en la jerarquía"
            className="block w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] py-1.5 ps-8 pe-7 [&::-webkit-search-cancel-button]:appearance-none text-xs font-medium text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]/70 focus:border-[var(--color-jerarquia2)] focus:outline-none focus:ring-2 focus:ring-[var(--color-jerarquia2)]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              aria-label="Limpiar búsqueda"
              className="absolute inset-y-0 end-0 flex items-center pe-2.5 text-[var(--color-text-muted)] hover:text-[var(--color-jerarquia3)]"
            >
              <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>
      {loadingJerarquia ? (
        <div
          style={{
            color: "var(--color-jerarquia4)",
            fontWeight: 500,
            fontSize: "clamp(12px,1.2vw,18px)",
            textAlign: "center",
            marginTop: "2vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "1vh",
          }}
        >
          <div className="spinner-sonner" style={{ marginBottom: 8 }}>
            <svg
              width="38"
              height="38"
              viewBox="0 0 38 38"
              xmlns="http://www.w3.org/2000/svg"
              stroke="var(--color-jerarquia4)"
            >
              <g fill="none" fillRule="evenodd">
                <g transform="translate(1 1)" strokeWidth="3">
                  <circle strokeOpacity=".3" cx="18" cy="18" r="18" />
                  <path d="M36 18c0-9.94-8.06-18-18-18">
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      from="0 18 18"
                      to="360 18 18"
                      dur="1s"
                      repeatCount="indefinite"
                    />
                  </path>
                </g>
              </g>
            </svg>
          </div>
          <span>Cargando jerarquía...</span>
        </div>
      ) : errorJerarquia ? (
        <div
          style={{
            color: "var(--color-text-muted)",
            fontWeight: 500,
            fontSize: 14,
            textAlign: "center",
            marginTop: 30,
          }}
        >
          No se pudo cargar la jerarquía.
        </div>
      ) : (
        <div role="tree" aria-orientation="vertical" data-hs-tree-view>
          {Array.isArray(visibleTree) &&
            visibleTree.map((rootNode, i) =>
              useCheckbox
                ? renderNodeCheckbox(rootNode, 0, `root-${i}`)
                : renderNode(rootNode, 0, `root-${i}`),
            )}
          {query && !visibleTree.length && (
            <p className="px-2 py-4 text-center text-xs text-[var(--color-text-muted)]" role="status">
              Ningún ejecutivo coincide con «{searchTerm.trim()}».
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default JerarquiaConR;
