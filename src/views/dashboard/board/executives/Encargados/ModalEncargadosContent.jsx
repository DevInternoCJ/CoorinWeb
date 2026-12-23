import { notificarError } from "../../../../../utils/avisarError";
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  obetenerJerarquiaEncargados,
  obetenerDropdownsEncargados,
  AsignaEncargados,
} from "../../../../../services/mark/orochi/LokiServices";
import CatalogService from "../../../../../services/catalogs/CatalogService";
import ConsorcioLogo from "../../../../../assets/logo_coorin_5.svg";
import { toast } from "sonner";
import JerarquiaConR from "../../branchs/JerarquiaConR";
// Flecha tipo chevron moderna
const ModalEncargadosContent = (props) => {
  // Estados para dropdowns y logo
  const [cartera, setCartera] = React.useState("");
  const [producto, setProducto] = React.useState("");
  const [, setCarteras] = React.useState([]);
  const [, setProductos] = React.useState([]);
  const [carterasProductosData, setCarterasProductosData] = React.useState([]); // Estado para guardar datos completos
  const [encargados, setEncargados] = React.useState([]);
  const [encargadosFiltrados, setEncargadosFiltrados] = React.useState([]); // Encargados filtrados por cartera/producto
  const [selectedEncargado, setSelectedEncargado] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [error] = React.useState(null);
  const [, setIsChangingAssignment] = React.useState(false);

  // Estados para la jerarquía de encargados (igual que en ModalValidadoresContent)
  const [executiveTree, setExecutiveTree] = useState([]);
  const [usuariosEncargados, setUsuariosEncargados] = useState([]);
  // Memo para obtener el nombre del ejecutivo de sesión (nodo raíz)

  // Fetch carteras, productos y encargados desde endpoints específicos
  useEffect(() => {
    setLoading(true);

    // Cargar carteras, productos y encargados en paralelo
    Promise.all([
      CatalogService.getCarteras(),
      CatalogService.getCarterasProductos(),
      obetenerDropdownsEncargados(),
    ])
      .then(([carterasData, carterasProductosData, encargadosData]) => {
        // Establecer encargados
        setEncargados(encargadosData);

        // Guardar datos completos de carteras-productos para filtrado posterior
        setCarterasProductosData(carterasProductosData);

        // Usar las carteras del endpoint específico (solo el valor "cartera") y ordenar alfabéticamente
        const carterasFromEndpoint = carterasData
          .map((item) => item.cartera)
          .sort((a, b) => a.localeCompare(b)); // Ordenar alfabéticamente
        setCarteras(carterasFromEndpoint);
        setCartera(carterasFromEndpoint[0] || "");

        // Usar los productos del endpoint carteras-productos filtrados por la primera cartera
        const productosDelEndpoint = carterasProductosData
          .filter((item) => item.cartera === (carterasFromEndpoint[0] || ""))
          .map((item) => item.producto);

        // Agregar "-Sin Producto-" como primera opción por defecto
        const productosConDefault = ["-Sin Producto-", ...productosDelEndpoint];
        setProductos(productosConDefault);
        setProducto("-Sin Producto-"); // Seleccionar por defecto "-Sin Producto-"

        // Inicializar encargados filtrados con todos los encargados disponibles
        setEncargadosFiltrados(encargadosData);
        // Establecer el primer encargado disponible o VACIO si no hay ninguno
        if (encargadosData && encargadosData.length > 0) {
          setSelectedEncargado(encargadosData[0].idEjecutivo);
        } else {
          setSelectedEncargado("VACIO");
        }
      })
      .catch((err) => {
        console.error("Error al cargar datos:", err);
        toast.error("Error al cargar los datos. Inténtalo de nuevo.");
      })
      .finally(() => setLoading(false));
  }, []);

  // Función para filtrar encargados según cartera y producto (basada en el código C# original)
  const filtrarEncargados = useCallback(
    (carteraSeleccionada, productoSeleccionado) => {
      if (!encargados.length) return;

      let encargadosFiltrados = [];

      if (carteraSeleccionada && productoSeleccionado === "-Sin Producto-") {
        // Si hay cartera y producto es "-Sin Producto-": filtrar por cartera

        // Obtener todos los IDs de cartera que corresponden a la cartera seleccionada
        const idsCarteraRelacionados = carterasProductosData
          .filter((item) => item.cartera === carteraSeleccionada)
          .map((item) => item.idCartera)
          .filter((id, index, self) => self.indexOf(id) === index); // únicos

        encargadosFiltrados = encargados.filter((item) => {
          const matchCartera = idsCarteraRelacionados.includes(item.idCartera);
          const sinProducto = item.idProducto === null || item.idProducto === 0;
          return matchCartera && sinProducto;
        });
      } else if (
        productoSeleccionado &&
        productoSeleccionado !== "-Sin Producto-"
      ) {
        // Si hay producto seleccionado: filtrar por producto

        // Obtener todos los IDs de producto que corresponden al producto seleccionado
        const idsProductoRelacionados = carterasProductosData
          .filter((item) => item.producto === productoSeleccionado)
          .map((item) => item.idProducto)
          .filter((id, index, self) => self.indexOf(id) === index); // únicos

        encargadosFiltrados = encargados.filter((item) => {
          const matchProducto = idsProductoRelacionados.includes(
            item.idProducto,
          );
          return matchProducto;
        });
      } else {
        // Si no hay filtros específicos: mostrar todos los encargados
        encargadosFiltrados = encargados;
      }

      setEncargadosFiltrados(encargadosFiltrados);

      // Auto-seleccionar el primer encargado si hay encargados disponibles
      if (encargadosFiltrados.length > 0) {
        const primerEncargado = encargadosFiltrados[0];
        setSelectedEncargado(primerEncargado.idEjecutivo);
      } else {
        // Si no hay encargados disponibles, establecer como VACIO
        setSelectedEncargado("VACIO");
        console.log(
          "No hay encargados disponibles para los filtros actuales - establecido como VACIO",
        );
      }
    },
    [encargados, carterasProductosData],
  );

  // Efectuar el filtrado cuando cambien cartera o producto
  useEffect(() => {
    filtrarEncargados(cartera, producto);
  }, [cartera, producto, encargados, filtrarEncargados]);

  // Cargar ejecutivos jerarquía (igual que en ModalValidadoresContent)
 // Línea ~163 - Cargar ejecutivos jerarquía
useEffect(() => {
    const fetchExecutives = async () => {
        try {
            // ✅ CORRECTO: Usar sessionStorage primero
            const userData = JSON.parse(
                sessionStorage.getItem("userData") || 
                localStorage.getItem("userData") || 
                "{}"
            );
            
            const idEjecutivo = userData?.idEjecutivo || userData?.idejecutivo || userData?.id;
            const usuarioSesion = userData?.usuario || userData?.Usuario || "";
            const nombreSesion = userData?.nombreEjecutivo || userData?.nombre || userData?.NombreEjecutivo || "";
            
            console.log("📊 Datos de sesión (Encargados):", { idEjecutivo, usuarioSesion, nombreSesion });
            
            if (!idEjecutivo) {
                console.warn("⚠️ No se encontró idEjecutivo en userData (Encargados)");
                return;
            }
            
            const data = await obetenerJerarquiaEncargados(idEjecutivo);
            console.log("📊 Jerarquía obtenida (Encargados):", data);
            
            // Filtrar solo ejecutivos propios de nivel 1
            const hijos = Array.isArray(data)
                ? data
                    .filter((e) => e.jerarquia === undefined || e.jerarquia > 0)
                    .map((e) => ({
                        usuario: e.usuario,
                        nombreEjecutivo: e.nombreEjecutivo || "",
                        subordinados: Array.isArray(e.subordinados)
                            ? e.subordinados.filter(
                                (s) => s.jerarquia === undefined || s.jerarquia > 0,
                            )
                            : [],
                        idEjecutivo: e.idEjecutivo,
                        idEncargado: e.idEncargado || null,
                        seleccionado: false,
                        jerarquia: e.jerarquia || 1,
                    }))
                : [];

            console.log("📊 Hijos procesados (Encargados):", hijos);

            // Nodo raíz del usuario de sesión
            const nodoSesion = {
                usuario: usuarioSesion,
                nombreEjecutivo: nombreSesion,
                subordinados: hijos,
                idEjecutivo: idEjecutivo,
                idEncargado: null,
                seleccionado: false,
                jerarquia: 1,
            };

            console.log("📊 Nodo de sesión creado (Encargados):", nodoSesion);
            setExecutiveTree([nodoSesion]);
            console.log("✅ ExecutiveTree seteado exitosamente (Encargados)");
        } catch (error) {
            console.error("❌ Error al cargar ejecutivos para encargados:", error);
            toast.error("Error al cargar ejecutivos para encargados");
            setExecutiveTree([]);
        }
    };
    fetchExecutives();
}, []);

  // Filtrar ejecutivos: Mostrar toda la jerarquía para encargados
  // Recursivo: agrega todos los nodos del árbol a usuariosEncargados
  const usuariosFiltrados = useMemo(() => {
    if (!executiveTree.length) return [];
    const usuariosEncargados = [];
    const recorrer = (nodo, nivel = 1, padre = null) => {
      usuariosEncargados.push({
        ...nodo,
        usuario: nodo.usuario || nodo.Usuario || "",
        nombreEjecutivo: nodo.nombreEjecutivo || "",
        displayName: `${nodo.usuario || nodo.Usuario || ""} - ${
          nodo.nombreEjecutivo || ""
        }`,
        idEjecutivo: nodo.idEjecutivo || nodo.idejecutivo || nodo.id || "",
        idEncargado: nodo.idEncargado || (padre && padre.idEjecutivo),
        nivelJerarquia: nivel,
        esSubordinado: nivel > 1,
        encargadoPadre: padre ? padre.usuario || padre.Usuario || "" : null,
        seleccionado: false,
      });
      if (Array.isArray(nodo.subordinados) && nodo.subordinados.length > 0) {
        nodo.subordinados.forEach((sub) => recorrer(sub, nivel + 1, nodo));
      }
    };
    executiveTree.forEach((root) => recorrer(root, 1, null));
    return usuariosEncargados;
  }, [executiveTree]);

  // Actualizar usuariosEncargados cuando cambie usuariosFiltrados
  useEffect(() => {
    setUsuariosEncargados(usuariosFiltrados);
  }, [usuariosFiltrados]);

  // Función para recargar todos los datos después de una asignación exitosa
  const recargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      // Cargar carteras, productos y encargados en paralelo
      const [carterasData, carterasProductosData, encargadosData] =
        await Promise.all([
          CatalogService.getCarteras(),
          CatalogService.getCarterasProductos(),
          obetenerDropdownsEncargados(),
        ]);

      // Establecer encargados
      setEncargados(encargadosData);

      // Guardar datos completos de carteras-productos para filtrado posterior
      setCarterasProductosData(carterasProductosData);

      // Usar las carteras del endpoint específico (solo el valor "cartera") y ordenar alfabéticamente
      const carterasFromEndpoint = carterasData
        .map((item) => item.cartera)
        .sort((a, b) => a.localeCompare(b));
      setCarteras(carterasFromEndpoint);

      // Mantener la cartera actual si existe, sino seleccionar la primera
      const carteraActual = cartera || carterasFromEndpoint[0] || "";
      if (!cartera) setCartera(carteraActual);

      // Usar los productos del endpoint carteras-productos filtrados por la cartera actual
      const productosDelEndpoint = carterasProductosData
        .filter((item) => item.cartera === carteraActual)
        .map((item) => item.producto);

      // Agregar "-Sin Producto-" como primera opción por defecto
      const productosConDefault = ["-Sin Producto-", ...productosDelEndpoint];
      setProductos(productosConDefault);

      // Mantener el producto actual si existe
      if (!producto || !productosConDefault.includes(producto)) {
        setProducto("-Sin Producto-");
      }

      // Recargar la jerarquía de ejecutivos
      const userData = JSON.parse(sessionStorage.getItem("userData"));
      const idEjecutivo =
        userData?.idEjecutivo || userData?.idejecutivo || userData?.id;
      if (idEjecutivo) {
        const jerarquiaData = await obetenerJerarquiaEncargados(idEjecutivo);
        // El nodo raíz será el ejecutivo de la sesión, y todos los demás serán sus subordinados directos
        const rootNode = {
          usuario: userData.usuario || "",
          nombreEjecutivo: userData.nombreEjecutivo || "",
          subordinados: Array.isArray(jerarquiaData) ? jerarquiaData : [],
          idEjecutivo: idEjecutivo,
          idEncargado: null,
          seleccionado: false,
        };
        setExecutiveTree([rootNode]);
      }
    } catch (err) {
      console.error("Error al recargar datos:", err);
      toast.error("Error al recargar los datos después de la asignación.");
    } finally {
      setLoading(false);
    }
  }, [cartera, producto]);

  // Calcular contador de encargados asignados vs total
  const contadorEncargados = useMemo(() => {
    const totalEncargados = usuariosEncargados.length;
    const encargadosAsignados = usuariosEncargados.filter(
      (u) => u.seleccionado,
    ).length;
    return { asignados: encargadosAsignados, total: totalEncargados };
  }, [usuariosEncargados]);

  // Enviar el contador filtrado al padre cada vez que cambie
  useEffect(() => {
    if (typeof props.onContadorChange === "function") {
      props.onContadorChange(contadorEncargados);
    }
  }, [contadorEncargados]);

  // Enviar la función de cambiar asignación al padre
  const { onCambiarAsignacionCallback } = props;
  useEffect(() => {
    if (typeof onCambiarAsignacionCallback === "function") {
      onCambiarAsignacionCallback(() => cambiarRef.current?.());
    }
  }, [onCambiarAsignacionCallback]);

  // Handler para seleccionar/deseleccionar usuarios
  const handleSeleccionarUsuario = (usuario, index) => {
    const usuarioActual = usuariosEncargados[index];
    const nuevoEstado = !usuarioActual.seleccionado;

    // Actualizar el estado local inmediatamente para mejor UX
    setUsuariosEncargados((prev) => {
      const updated = prev.map((u, i) =>
        i === index ? { ...u, seleccionado: nuevoEstado } : u,
      );

      // Log para debug
      const selectedUsers = updated
        .filter((u) => u.seleccionado)
        .map((u) => u.displayName);
      console.log("Usuarios seleccionados para encargados:", selectedUsers);

      return updated;
    });
  };

  // Handler para manejar el cambio de asignación
  // Cartera, producto y encargado se eligen en el encabezado del modal (como los combos del legacy).
  const carteraActiva = props.cartera ?? cartera;
  const productoActivo = props.producto ?? producto;
  const encargadoActivo = props.selectedEncargado ?? selectedEncargado;

  const handleCambiarAsignacion = async () => {
    try {
      // Validar que hay usuarios seleccionados
      const usuariosSeleccionados = usuariosEncargados.filter(
        (u) => u.seleccionado,
      );
      if (usuariosSeleccionados.length === 0) {
        toast.warning("Selecciona al menos un ejecutivo para asignar.");
        return;
      }
      // Legacy (frmCambioEncargado): un ejecutivo no puede quedar como su propio encargado.
      if (usuariosSeleccionados.some((u) => String(u.idEjecutivo) === String(encargadoActivo))) {
        toast.warning("Un ejecutivo no puede ser su propio encargado.");
        return;
      }

      // Si no hay encargado seleccionado, se enviará 0 como idEncargado
      // (El servidor manejará este caso según la lógica de negocio)

      // Obtener IDs de cartera y producto
      const idCartera = carterasProductosData.find(
        (item) => item.cartera === carteraActiva,
      )?.idCartera;
      const idProducto =
        productoActivo === "-Sin Producto-"
          ? 0 // Cuando se selecciona "--Sin Producto--", el valor enviado es 0 para idProducto
          : carterasProductosData.find((item) => item.producto === productoActivo && item.cartera === carteraActiva)
              ?.idProducto;

      if (!idCartera) {
        toast.error("No se pudo obtener el ID de la cartera seleccionada.");
        return;
      }

      setIsChangingAssignment(true);

      // Crear el cuerpo de la petición - array de objetos CambiaEncargadoDto
      const requestBody = usuariosSeleccionados.map((usuario) => ({
        idEncargado:
          !encargadoActivo ||
          encargadoActivo === "VACIO" ||
          encargadoActivo === "Null" ||
          encargadoActivo === "" ||
          encargadoActivo === " "
            ? 0
            : parseInt(encargadoActivo),
        idEjecutivo: parseInt(usuario.idEjecutivo),
        idCartera: parseInt(idCartera),
        idProducto:
          idProducto !== null && idProducto !== undefined
            ? parseInt(idProducto)
            : 0,
      }));

      console.log("Enviando asignación de encargados:", requestBody);
      console.log(
        "👥 Usuarios seleccionados:",
        usuariosSeleccionados.map((u) => u.displayName),
      );
      console.log(
        "Array de asignaciones:",
        `${requestBody.length} asignación(es) a procesar`,
      );

      try {
        const respuesta = await AsignaEncargados(requestBody);

        // NORI responde 200 aunque algunas asignaciones se hayan rechazado.
        const rechazadas = (Array.isArray(respuesta) ? respuesta : []).filter((item) => item.exito === false);
        if (rechazadas.length) {
          const detalle = rechazadas.slice(0, 3).map((item) => {
            const usuario = usuariosSeleccionados.find((u) => Number(u.idEjecutivo) === Number(item.idEjecutivo));
            return `${usuario?.displayName ?? item.idEjecutivo}: ${item.mensaje}`;
          }).join("\n");
          toast.error(`${rechazadas.length} de ${requestBody.length} asignación(es) no se aplicaron.\n${detalle}`, { duration: 10000 });
        }
        const asignados = usuariosSeleccionados.length - rechazadas.length;
        const encargadoSeleccionadoNombre =
          !encargadoActivo ||
          encargadoActivo === "VACIO" ||
          encargadoActivo === "Null" ||
          encargadoActivo === "" ||
          encargadoActivo === " "
            ? "Sin Encargado"
            : (props.encargados ?? encargadosFiltrados).find(
                (e) =>
                  e.idEjecutivo.toString() === encargadoActivo.toString(),
              )?.nombreEjecutivo || "Encargado";

        // Formato ordenado del mensaje del toast
        let mensaje = `${asignados} asignado(s) exitosamente`;
        mensaje += `\nNueva Cartera: ${carteraActiva}`;

        if (productoActivo && productoActivo !== "-Sin Producto-") {
          mensaje += `\nNuevo Producto: ${productoActivo}`;
        } else {
          mensaje += `\nNuevo Producto: Sin Producto`;
        }

        mensaje += `\nNuevo Encargado: ${encargadoSeleccionadoNombre}`;

        if (!rechazadas.length && usuariosSeleccionados.length <= 3) {
          mensaje += `\n\nEjecutivo(s): ${usuariosSeleccionados
            .map((u) => u.displayName)
            .join(", ")}`;
        }

        if (asignados > 0) toast.success(mensaje, { duration: 6000 });

        // Recargar datos después de la asignación exitosa
        await recargarDatos();

        // Limpiar selecciones
        setUsuariosEncargados((prev) =>
          prev.map((u) => ({ ...u, seleccionado: false })),
        );
      } catch (error) {
        console.error("Error al asignar ejecutivos:", error);

        notificarError("No se pudieron procesar las asignaciones.", error);
      }
    } catch (error) {
      console.error("Error general al cambiar asignación:", error);
      toast.error("Error inesperado al procesar las asignaciones.");
    } finally {
      setIsChangingAssignment(false);
    }
  };

  // El botón del encabezado siempre ejecuta la versión vigente del handler.
  const cambiarRef = useRef(null);
  cambiarRef.current = handleCambiarAsignacion;

  return (
    <div className="flex min-w-0 flex-col">
      {/* Bloque de controles eliminado: los dropdowns y botón ahora están en el header */}
      {/* Bloque árbol y contador extendido a todo el ancho */}
      <JerarquiaConR
        executiveTree={executiveTree}
        loadingJerarquia={loading}
        errorJerarquia={error}
        selectedExecutiveNode={null}
        setSelectedExecutives={() => {}}
        setSelectedRows={() => {}}
        setSelectedExecutiveNode={() => {}}
        useCheckbox={true}
        usuariosValidadores={usuariosEncargados}
        handleSeleccionarUsuario={handleSeleccionarUsuario}
        producto={producto}
        omitSessionExecutive={true}
        className="modal-fill-pane flex-1"
        style={{ height: "auto", maxHeight: undefined, maxWidth: "none" }}
      />
    </div>
  );
};

export default ModalEncargadosContent;
