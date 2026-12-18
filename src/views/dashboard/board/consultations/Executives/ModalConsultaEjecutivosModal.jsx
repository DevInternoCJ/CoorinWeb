import { useErrorToast } from "../../../../../hooks/useErrorToast";
import React, { useState, useEffect, useMemo } from "react";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import ModalEmptyState from "../../../../../components/Modal/ModalEmptyState";
import TablaResultados from "../Counts/TablaResultados";
import { crearExcelConTabla } from "../../../../../utils/excelConTabla";
import { minimumInformationDate } from "../../../../../utils/consultationInfo";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { IconEjecutivos } from "../../../board/consultations/IconesConsultations";
import ConsorcioLogo from "../../../../../assets/logo_coorin_7.svg";
import {
  ReportEjecutives,
  obetenerJerarquiaEncargados,
  obetenerDropdownsEncargados,
} from "../../../../../services/mark/orochi/LokiServices";

// Puedes importar íconos si lo deseas, por ejemplo:
// import { UserGroupIcon } from '@heroicons/react/24/outline';

const ModalConsultaEjecutivosModal = ({ isOpen, onClose }) => {
  // Fechas por defecto: desde = primer día del mes (o ayer si el primer día es posterior a ayer), hasta = ayer
  // Helper para formatear fecha local YYYY-MM-DD sin usar toISOString (evita problemas de zona horaria)
  const toLocalISO = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const yesterdayISO = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toLocalISO(d);
  })();
  const firstDayISO = (() => {
    const d = new Date();
    d.setDate(1);
    const fd = toLocalISO(d);
    // Si el primer día del mes es posterior a ayer (p. ej. hoy es 1ro), usar ayer como fallback
    return fd > yesterdayISO ? yesterdayISO : fd;
  })();

  const user = useUserStore((state) => state.user);
  const [cartera, setCartera] = useState("");
  const [producto, setProducto] = useState("");
  const [encargado, setEncargado] = useState("");
  const [desde, setDesde] = useState(firstDayISO);
  const [hasta, setHasta] = useState(yesterdayISO);
  const [indicador, setIndicador] = useState("Todos");
  const [porcentajes, setPorcentajes] = useState(false);
  const [resultados, setResultados] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useErrorToast();
  const [visibleColumns, setVisibleColumns] = useState(null); // null = todas
  const [encargadosOptions, setEncargadosOptions] = useState([]);
  const [rawJerarquia, setRawJerarquia] = useState([]);
  const [dropdownsEncargados, setDropdownsEncargados] = useState([]);
  // Criterios de la última búsqueda: distingue "aún no se consulta" de "consulta sin registros".
  const [lastSearch, setLastSearch] = useState(null);
  const minDesde = minimumInformationDate(cartera);

  // Igual que los handlers de cambio del legacy: un filtro distinto invalida el resultado mostrado.
  const resetResults = () => {
    setResultados([]);
    setLastSearch(null);
    setError(null);
  };

  useEffect(() => {
    if (!isOpen) return;
    setCartera(String(user?.idCartera ?? user?.IdCartera ?? user?.idcartera ?? ""));
    setProducto(String(user?.idProducto ?? user?.IdProducto ?? user?.idproducto ?? ""));
  }, [isOpen, user]);

  // Funciones placeholder para los botones
  const handleBuscar = async () => {
    setError(null);
    setLoading(true);
    try {
      // Validaciones de fechas: desde <= hasta y hasta <= ayer
      if (!desde || !hasta) {
        setError("Seleccione rango de fechas válido");
        setLoading(false);
        return;
      }
      if (desde > hasta) {
        setError("La fecha inicial no puede ser mayor que la fecha final");
        setLoading(false);
        return;
      }
      if (hasta > yesterdayISO) {
        setError("La fecha final no puede ser hoy ni en el futuro");
        setLoading(false);
        return;
      }
      if (desde < minDesde) {
        setError(`Esta cartera tiene información a partir del ${minDesde.split("-").reverse().join("/")}`);
        setLoading(false);
        return;
      }
      const idCartera = Number(cartera);
      const idProducto = Number(producto) || null;
      if (!idCartera || idCartera <= 0) {
        setError("Selecciona una cartera válida.");
        setLoading(false);
        return;
      }
      let encargadoToSend = null;
      if (encargado) {
        const val = String(encargado).trim();
        let match = (encargadosOptions || []).find(
          (e) =>
            e.Usuario && String(e.Usuario).toUpperCase() === val.toUpperCase(),
        );
        if (!match) {
          match = (encargadosOptions || []).find(
            (e) =>
              String(e.NombreEjecutivo ?? e.nombreEjecutivo ?? e.nombre) ===
              val,
          );
        }
        const usuarioEncargado = match?.Usuario ?? (!match && !/^\d+$/.test(val) ? val : null);
        if (!usuarioEncargado) {
          setError("El encargado seleccionado no tiene un usuario válido para consultar el reporte.");
          setLoading(false);
          return;
        }
        encargadoToSend = String(usuarioEncargado).toUpperCase();
      } else {
        encargadoToSend = null;
      }

      const body = {
        idCartera,
        idProducto,
        encargado: encargadoToSend,
        fechaInicial: desde,
        fechaFinal: hasta,
      };
      setLastSearch({ desde, hasta, encargado: encargadoToSend });
      const resp = await ReportEjecutives(body);
      const data = resp?.data ?? [];
      if (Array.isArray(data)) setResultados(data);
      else setResultados([]);

      // --- Construir opciones del dropdown "Encargados" basadas en matchesInDropdowns === 1 ---
      try {
        const getVal = (obj, ...keys) => {
          for (const k of keys) {
            if (obj && Object.prototype.hasOwnProperty.call(obj, k))
              return obj[k];
          }
          return undefined;
        };

        // Agrupar dropdowns por idEjecutivo para detectar matches
        const ddByEjecutivo = (dropdownsEncargados || []).reduce((acc, d) => {
          const didRaw = getVal(
            d,
            "idEjecutivo",
            "idEj",
            "idEje",
            "id_ejecutivo",
          );
          const did =
            didRaw === undefined || didRaw === null ? null : Number(didRaw);
          if (!did) return acc;
          if (!acc[did]) acc[did] = [];
          acc[did].push(d);
          return acc;
        }, {});

        // Encontrar nombres candidatos: los NombreEjecutivo de rawJerarquia que tengan al menos 1 match en dropdownsEncargados
        const candidates = (rawJerarquia || [])
          .map((item) => {
            const idEje =
              Number(
                getVal(item, "idEjecutivo", "idejecutivo", "idEj", "id") ?? 0,
              ) || 0;
            const nombre =
              getVal(item, "NombreEjecutivo", "nombreEjecutivo", "nombre") ??
              null;
            const usuario = getVal(item, "usuario", "Usuario", "user") ?? null;
            const matches = ddByEjecutivo[idEje] || [];
            return { idEje, nombre, usuario, matchesCount: matches.length };
          })
          .filter((x) => x.matchesCount && x.matchesCount > 0);
        // Normalizador de nombres: quita acentos, trim, collapse spaces y lowercase
        const normalize = (s) => {
          if (!s && s !== "") return "";
          try {
            return String(s)
              .normalize("NFD")
              .replace(/\p{Diacritic}/gu, "")
              .replace(/\s+/g, " ")
              .trim()
              .toLowerCase();
          } catch {
            // Fallback para entornos que no soporten \p{Diacritic}
            return String(s)
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/\s+/g, " ")
              .trim()
              .toLowerCase();
          }
        };

        // Ahora cruzar con los resultados de ReportEjecutives por NombreEjecutivo (usando normalización)
        const reportNames = new Set(
          (data || [])
            .map((r) =>
              normalize(
                getVal(r, "NombreEjecutivo", "nombreEjecutivo", "nombre") ?? "",
              ),
            )
            .filter(Boolean),
        );

        const candidatesWithNorm = candidates.map((c) => ({
          ...c,
          nombreNorm: normalize(c.nombre),
        }));

        const finalOptions = candidatesWithNorm
          .filter((c) => c.nombre && reportNames.has(c.nombreNorm))
          .map((c) => ({ NombreEjecutivo: c.nombre, Usuario: c.usuario }));

        // Construir entrada del ejecutivo de sesión (mostrar NombreEjecutivo pero cuando se envíe, se usará Usuario)
        const sessionNombre =
          (user?.NombreEjecutivo ??
            user?.nombreEjecutivo ??
            user?.nombre ??
            user?.usuario) ||
          "";
        const sessionUsuario = user?.usuario
          ? String(user.usuario).toUpperCase()
          : null;
        const sessionIdEj = user?.idEjecutivo ?? user?.IdEjecutivo
          ? Number(user.idEjecutivo ?? user.IdEjecutivo)
          : null;
        const sessionEntry = {
          NombreEjecutivo:
            sessionNombre ||
            sessionUsuario ||
            (sessionIdEj ? String(sessionIdEj) : ""),
          Usuario: sessionUsuario,
          idEjecutivo: sessionIdEj,
        };

        // Helper para comprobar si la lista ya contiene al sesión (por Usuario o por nombre normalizado)
        const includesSession = (arr) => {
          if (!arr || !Array.isArray(arr)) return false;
          const sUsuario = sessionEntry.Usuario
            ? String(sessionEntry.Usuario).toUpperCase()
            : null;
          const sNombreNorm = sessionEntry.NombreEjecutivo
            ? normalize(sessionEntry.NombreEjecutivo)
            : null;
          return arr.some((a) => {
            const aUsuario = a.Usuario ? String(a.Usuario).toUpperCase() : null;
            const aNombreNorm = a.NombreEjecutivo
              ? normalize(a.NombreEjecutivo)
              : null;
            if (sUsuario && aUsuario && sUsuario === aUsuario) return true;
            if (sNombreNorm && aNombreNorm && sNombreNorm === aNombreNorm)
              return true;
            return false;
          });
        };

        // Si no hay coincidencias en el cruce, hacer fallback: mostrar los candidatos que tienen matchesInDropdowns
        if (finalOptions.length === 0 && candidatesWithNorm.length > 0) {
          // console.warn('No se encontraron coincidencias entre ReportEjecutives y candidatos; aplicando fallback y mostrando candidatos con matchesInDropdowns.');
          const fallback = candidatesWithNorm.map((c) => ({
            NombreEjecutivo: c.nombre,
            Usuario: c.usuario,
          }));
          // Normalizar Usuario a mayúsculas
          let normalizedFallback = fallback.map((a) => ({
            ...a,
            Usuario: a.Usuario ? String(a.Usuario).toUpperCase() : null,
          }));
          // Asegurar que el ejecutivo de sesión esté como primera opción
          if (
            !includesSession(normalizedFallback) &&
            (sessionEntry.NombreEjecutivo || sessionEntry.Usuario)
          ) {
            normalizedFallback.unshift({
              NombreEjecutivo: sessionEntry.NombreEjecutivo,
              Usuario: sessionEntry.Usuario
                ? String(sessionEntry.Usuario).toUpperCase()
                : null,
            });
          }
          setEncargadosOptions(normalizedFallback);
        } else if (finalOptions.length > 0) {
          // Normalizar Usuario a mayúsculas
          let normalizedFinal = finalOptions.map((a) => ({
            ...a,
            Usuario: a.Usuario ? String(a.Usuario).toUpperCase() : null,
          }));
          // Asegurar que el ejecutivo de sesión esté como primera opción
          if (
            !includesSession(normalizedFinal) &&
            (sessionEntry.NombreEjecutivo || sessionEntry.Usuario)
          ) {
            normalizedFinal.unshift({
              NombreEjecutivo: sessionEntry.NombreEjecutivo,
              Usuario: sessionEntry.Usuario
                ? String(sessionEntry.Usuario).toUpperCase()
                : null,
            });
          }
          setEncargadosOptions(normalizedFinal);
        }
      } catch (crossErr) {
        console.warn(
          "Error construyendo opciones de encargados desde ReportEjecutives:",
          crossErr,
        );
      }
    } catch (err) {
      setResultados([]);
      const apiMessage = err?.response?.data?.error ?? err?.response?.data?.message ?? err?.response?.data?.mensaje;
      // Sin filas el backend responde 404 ("No se encontraron registros…"): es un resultado vacío, no un error.
      const sinRegistros = err?.response?.status === 404 || /no se encontraron registros/i.test(String(apiMessage ?? ""));
      if (!sinRegistros) setError("No se pudo consultar el reporte de ejecutivos.", err);
    } finally {
      setLoading(false);
    }
  };

  const handleExportar = () => {
    if (!displayRows.length) return;
    // Excel con tabla y filtros. En la fila "Promedio" el backend suma los números y promedia los tiempos:
    // Excel recalcula las sumas al filtrar (SUBTOTAL) y conserva los tiempos tal como llegan.
    const blob = crearExcelConTabla(displayRows, {
      sheetName: "Ejecutivos",
      hasTotals: hasPromedio,
      totalLabel: "Promedio",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reporte_ejecutivos_${desde}_a_${hasta}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Calcula qué columnas mostrar según el valor de `indicador`.
  const applyIndicadorFilter = (indicadorValue, allColumns) => {
    if (!allColumns || allColumns.length === 0) return null;
    // Normalizamos nombres comunes usados en el backend (si existen)
    const cols = allColumns.slice();

    // NORI serializa en camelCase: se compara sin distinguir mayúsculas y se devuelve el nombre real.
    const byNames = (names) =>
      names.flatMap((n) => cols.find((c) => c.toLowerCase() === n.toLowerCase()) ?? []);

    switch (indicadorValue) {
      case "Todos":
        return null; // todas

      case "Gestiones":
        // Legacy: desde la columna 4 oculta las mayores a 15; las 0-3 (datos del ejecutivo) siguen visibles.
        if (cols.length >= 16) return cols.slice(0, 16);
        return null;

      case "Negociaciones":
        // C#: muestra cols que no estén en (i < 16 && i > 3) || i > 22 => visible else false
        // Simplificamos: si hay >=23 columnas, permitimos 0..3,16..22
        if (cols.length >= 23)
          return cols.filter((c, i) => i <= 3 || (i >= 16 && i <= 22));
        return null;

      case "Búsquedas":
        // C#: ocultaba i>3 && i<23 || i>24 -> muestra resto
        if (cols.length >= 25)
          return cols.filter((c, i) => !(i > 3 && i < 23) && !(i > 24));
        return null;

      case "Metas": {
        // Mostrar un conjunto específico por nombre cuando exista, si no, intentar por índices
        const metasNames = [
          "CuentasGestionadas",
          "MetaCuentas",
          "%Cuentas",
          "Titulares",
          "MetaTitulares",
          "%Titulares",
          "Negociaciones",
          "MetaNegociaciones",
          "%Negociaciones",
          "Cumplidas",
          "MetaCumplimientos",
          "%Cumplimientos",
          "MontosCumplidos",
          "MetaMontoCumplido",
          "%MontoCumplido",
          "SaldoSolucionado",
          "MetaSaldoSolucionado",
          "%SaldoSolucionado",
        ];
        const found = byNames(metasNames);
        if (found.length > 0) return found;
        // fallback: ocultar todo desde index 4
        if (cols.length > 4) return cols.slice(0, 4); // muestra solo primeras 4
        return null;
      }

      case "Tiempos":
        // Según C#: ocultar i>3 && i<43 -> mostrar 0..3 y >=43
        if (cols.length >= 44) return cols.filter((c, i) => !(i > 3 && i < 43));
        return null;

      default:
        return null;
    }
  };

  // Aplicar filtro cada vez que cambie indicador o resultados
  useEffect(() => {
    if (!resultados || resultados.length === 0) {
      setVisibleColumns(null);
      return;
    }
    const allCols = Object.keys(resultados[0]);
    const cols = applyIndicadorFilter(indicador, allCols);
    // Asegurar que los primeros 4 campos siempre estén presentes en ese orden al inicio
    const primaryOrder = [
      "nombreEjecutivo",
      "ejecutivo",
      "nombreEncargado",
      "encargado",
    ];
    // Construir lista inicial con los primarios que existan en allCols
    const primariesPresent = primaryOrder.filter((p) => allCols.includes(p));

    if (!cols || cols === null) {
      // Si cols es null significa "todas", construimos con primarios al inicio y luego el resto
      const rest = allCols.filter((c) => !primariesPresent.includes(c));
      setVisibleColumns([...primariesPresent, ...rest]);
    } else {
      // cols es un subconjunto; asegurar orden y eliminar duplicados
      const colsList = Array.isArray(cols) ? cols : [];
      const restFiltered = colsList.filter(
        (c) => !primariesPresent.includes(c),
      );
      setVisibleColumns([...primariesPresent, ...restFiltered]);
    }
  }, [indicador, resultados]);

  // El backend agrega al final una fila sintética "Promedio" (contrato ReporteEjecutivos): se muestra como resumen.
  const hasPromedio = resultados.length > 1
    && Object.values(resultados.at(-1) ?? {}).some((value) => String(value).trim().toLowerCase() === "promedio");

  // Filas que se ven y se exportan: solo las columnas del Indicador (no vuelve a consultar).
  // "%Cuentas" llega como fracción; se muestra como "Cuentas %" en escala 0-100, igual que el legacy.
  const displayRows = useMemo(() => {
    if (!resultados.length) return [];
    const allColumns = Object.keys(resultados[0]);
    const columns = visibleColumns ?? allColumns;
    // Legacy (chkPorcentajes): columnas 6-10 como % de GestionesTelefónicas y 13-15 como % de GestionesChat.
    const conPorcentajes = indicador === "Gestiones" && porcentajes;
    const buscar = (nombre) => allColumns.find((c) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() === nombre);
    const colTelefonicas = buscar("gestionestelefonicas");
    const colChat = buscar("gestioneschat");
    const porcentaje = (row, column) => {
      const indice = allColumns.indexOf(column);
      const base = indice > 5 && indice < 11 ? colTelefonicas : indice > 12 && indice < 16 ? colChat : null;
      const valor = Number(row[column]);
      const total = Number(row[base]);
      if (!base || !valor || !total) return row[column];
      return `${Math.round((valor / total) * 100)}%`;
    };
    return resultados.map((row) => Object.fromEntries(columns.map((column) => {
      const value = conPorcentajes ? porcentaje(row, column) : row[column];
      // Los tiempos promediados llegan como "00:04:31.2222222": se muestran al segundo.
      if (typeof value === "string" && /^\d{2}:\d{2}:\d{2}\.\d+$/.test(value)) return [column, value.slice(0, 8)];
      if (!column.startsWith("%")) return [column, value];
      const numeric = typeof value === "number" ? value : Number(value);
      return [`${column.slice(1)} %`, value === null || value === "" || Number.isNaN(numeric) ? value : Math.round(numeric * 10000) / 100];
    })));
  }, [resultados, visibleColumns, indicador, porcentajes]);

  // Cargar lista de encargados según jerarquía y dropdowns (combinado)
  useEffect(() => {
    if (!isOpen) return;
    const loadEncargados = async () => {
      try {
        const idEj = user?.idEjecutivo ?? user?.IdEjecutivo;
        if (!idEj) return;
        // Obtener jerarquía
        const resp = await obetenerJerarquiaEncargados(idEj);
        const lista = Array.isArray(resp) ? resp : (resp?.data ?? []);

        // Obtener dropdowns (productos por ejecutivo)
        let dd = [];
        try {
          const respDd = await obetenerDropdownsEncargados();
          dd = Array.isArray(respDd) ? respDd : (respDd?.data ?? []);
        } catch (e) {
          console.warn(
            "No se pudo obtener obetenerDropdownsEncargados, proceder sin product-filter:",
            e,
          );
          dd = [];
        }

        setRawJerarquia(lista);
        setDropdownsEncargados(dd);

        // El encargado inicia en "Todos los encargados": prefijar al usuario de sesión ocultaba a los demás equipos.
        setEncargado("");
      } catch (err) {
        console.error(
          "Error cargando jerarquía de encargados o dropdowns:",
          err,
        );
      }
    };
    loadEncargados();
  }, [isOpen, user]);

  // Recalcular la lista visible de encargados cuando cambien los datos crudos o el producto seleccionado
  useEffect(() => {
    if (!rawJerarquia || rawJerarquia.length === 0) {
      setEncargadosOptions([]);
      return;
    }
    const idNum = Number(user?.idEjecutivo ?? user?.IdEjecutivo ?? 0);
    const productoSelected = Number(producto) || 0;

    // función auxiliar para normalizar claves
    const getVal = (obj, ...keys) => {
      for (const k of keys) {
        if (obj && Object.prototype.hasOwnProperty.call(obj, k)) return obj[k];
      }
      return undefined;
    };

    const filtered = (rawJerarquia || []).filter((item) => {
      const jer =
        Number(getVal(item, "Jerarquía", "Jerarquia", "jerarquia", "jer")) || 0;
      const idAreaRaw = getVal(item, "idÁrea", "idArea", "idarea");
      const idArea =
        idAreaRaw === undefined || idAreaRaw === null
          ? null
          : Number(idAreaRaw) || 0;
      const idEnc =
        Number(
          getVal(item, "idEncargado", "idencargado", "idEnc", "id_encargado"),
        ) || 0;
      const idEjeRaw = getVal(item, "idEjecutivo", "idejecutivo", "idEj", "id");
      const idEje = Number(idEjeRaw ?? 0) || 0;

      // filtros estáticos
      if (!(jer > 0)) return false;
      // Aplicar la regla de idArea===1204 solo si la propiedad existe en la fila
      if (idArea !== null && !(idArea === 1204)) return false;
      if (idEnc === 1) return false;

      // limitar a equipo: mostrar si es el propio ejecutivo o si es gestionado por él
      if (!(idEnc === idNum || idEje === idNum)) return false;

      // Si disponemos de dropdowns para productos por ejecutivo, aplicar filtrado por producto
      if (dropdownsEncargados && dropdownsEncargados.length > 0) {
        // encontrar entradas en dropdowns donde coincida idEjecutivo (comparación tolerante)
        const matches = dropdownsEncargados.filter((d) => {
          const did = getVal(d, "idEjecutivo", "idEj", "idEje", "id_ejecutivo");
          if (did === undefined || did === null) return false;
          return (
            String(did).trim() === String(idEje).trim() || Number(did) === idEje
          );
        });
        if (matches.length === 0) {
          // Si no hay matches en dropdowns para este ejecutivo, excluir
          return false;
        }
        if (productoSelected > 0) {
          const prodMatch = matches.some((d) => {
            const pid = getVal(d, "idProducto", "idProd", "id_producto");
            if (pid === null || pid === undefined) return true;
            return (
              Number(pid) === productoSelected ||
              String(pid).trim() === String(productoSelected).trim()
            );
          });
          if (!prodMatch) return false;
        }
      }

      return true;
    });

    // Normalizar claves para que el select siempre encuentre 'Usuario' y 'NombreEjecutivo'
    let normalized = (filtered || []).map((it) => ({
      ...it,
      Usuario: it.Usuario ?? it.usuario ?? it.user ?? null,
      NombreEjecutivo:
        it.NombreEjecutivo ?? it.nombreEjecutivo ?? it.nombre ?? "",
    }));

    // Asegurar que la entrada del ejecutivo de sesión esté presente como primera opción
    const sessionUsuario = user?.usuario
      ? String(user.usuario).toUpperCase()
      : null;
    const sessionNombre =
      user?.NombreEjecutivo ??
      user?.nombreEjecutivo ??
      user?.nombre ??
      user?.usuario ??
      "";
    const sessionOption = {
      NombreEjecutivo: sessionNombre || sessionUsuario || "",
      Usuario: sessionUsuario,
    };
    const existsSession = normalized.some((n) => {
      const nUser = n.Usuario ? String(n.Usuario).toUpperCase() : null;
      const nName = n.NombreEjecutivo ? String(n.NombreEjecutivo).trim() : null;
      if (sessionUsuario && nUser && sessionUsuario === nUser) return true;
      if (!sessionUsuario && sessionNombre && nName && sessionNombre === nName)
        return true;
      return false;
    });
    if (
      !existsSession &&
      (sessionOption.NombreEjecutivo || sessionOption.Usuario)
    ) {
      normalized.unshift(sessionOption);
    }

    setEncargadosOptions(normalized);
  }, [rawJerarquia, dropdownsEncargados, producto, isOpen, user]);

  return (
    <ReusableModal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      height="tall"
      title="Reporte Ejecutivos"
      icon={IconEjecutivos}
      enableBounce={false}
      enableBounceOnBackdropOrEscape={true}
      closeOnBackdropClick={false}
      closeOnEscape={false}
    >
      <div
        className="min-w-0"
      >
        {/* Header y formulario */}
        <div className="mb-4 flex items-center gap-6">
          {/* Logo */}
          <div className="hidden size-32 shrink-0 lg:flex flex-col items-center justify-center bg-surface-secondary border border-border rounded-full overflow-hidden">
            <img
              src={ConsorcioLogo}
              alt="Consorcio Jurídico"
              style={{ height: "90px", width: "90px", objectFit: "cover" }}
            />
          </div>
          {/* Enter en cualquier campo ejecuta la búsqueda */}
          <form
            className="min-w-0 flex-1 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!loading) handleBuscar();
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 w-full min-w-0 justify-center">
              <CatalogSelect
                id="ejecutivos-cartera-select"
                label="Cartera"
                value={cartera}
                onChange={(event) => {
                  setCartera(event.target.value);
                  setProducto("");
                  resetResults();
                }}
                required
              />
              <CatalogSelect
                id="ejecutivos-producto-select"
                label="Producto (opcional)"
                type="producto"
                idCartera={cartera}
                value={producto}
                onChange={(event) => {
                  setProducto(event.target.value);
                  resetResults();
                }}
                disabled={!cartera}
              />
              <FloatingSelect
                id="encargado-select-row2"
                label="Encargado"
                value={encargado}
                onChange={(e) => {
                  setEncargado(e.target.value);
                  resetResults();
                }}
                placeholder="Todos los encargados"
                options={[
                  { value: "", label: "Todos los encargados" },
                  ...(encargadosOptions ?? []).map((item) => ({
                    value: String(item.Usuario ?? item.NombreEjecutivo ?? item.nombre ?? item.idEjecutivo ?? ""),
                    label: item.NombreEjecutivo ?? item.nombreEjecutivo ?? item.nombre,
                  })),
                ]}
              />
              {/* Indicador solo cambia las columnas visibles: no vuelve a consultar */}
              <FloatingSelect
                id="indicador-select-row1"
                label="Indicador (columnas)"
                value={indicador}
                onChange={(e) => setIndicador(e.target.value)}
                options={["Todos", "Gestiones", "Negociaciones", "Búsquedas", "Metas", "Tiempos"]}
              />
              {indicador === "Gestiones" && (
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={porcentajes}
                    onChange={(e) => setPorcentajes(e.target.checked)}
                    className="size-4 accent-[var(--color-jerarquia1)]"
                  />
                  Porcentajes
                </label>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 w-full min-w-0 mt-2 justify-center items-end">
              <div className="flex justify-center">
                <div className="hs-input-group w-full max-w-full sm:max-w-[260px] md:max-w-[180px]">
                  <label htmlFor="ejecutivos-desde" className="hs-input-group-text min-w-[70px]">
                    Desde
                  </label>
                  <input
                    id="ejecutivos-desde"
                    type="date"
                    min={minDesde}
                    max={hasta || yesterdayISO}
                    className="bg-surface-secondary text-foreground py-2 px-3 block w-full border border-border rounded-lg text-sm focus:border-jerarquia2 focus:ring-jerarquia2 disabled:opacity-50 disabled:pointer-events-none"
                    value={desde}
                    onChange={(e) => {
                      setDesde(e.target.value);
                      resetResults();
                    }}
                  />
                </div>
              </div>
              <div className="flex justify-center">
                <div className="hs-input-group w-full max-w-full sm:max-w-[260px] md:max-w-[180px]">
                  <label htmlFor="ejecutivos-hasta" className="hs-input-group-text min-w-[70px]">
                    Hasta
                  </label>
                  <input
                    id="ejecutivos-hasta"
                    type="date"
                    min={desde || minDesde}
                    max={yesterdayISO}
                    className="bg-surface-secondary text-foreground py-2 px-3 block w-full border border-border rounded-lg text-sm focus:border-jerarquia2 focus:ring-jerarquia2 disabled:opacity-50 disabled:pointer-events-none"
                    value={hasta}
                    onChange={(e) => {
                      setHasta(e.target.value);
                      resetResults();
                    }}
                  />
                </div>
              </div>
              <div className="flex justify-center">
                <button
                  type="submit"
                  disabled={loading || !cartera}
                  aria-busy={loading}
                  className="btn-success inline-flex w-full sm:w-auto items-center justify-center gap-x-2 rounded-lg border border-transparent px-3 py-2 text-sm font-medium shadow-sm transition focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50"
                >
                  {loading ? "Buscando…" : "Buscar"}
                </button>
              </div>
              <div className="flex justify-center">
                {/* Legacy: Jerarquía 1 no exporta. */}
                {String(user?.Jerarquía ?? user?.jerarquia) !== "1" && (
                <button
                  type="button"
                  disabled={loading || !displayRows.length}
                  title={displayRows.length ? "Descargar Excel con las columnas visibles" : "Realice una búsqueda para exportar"}
                  className="btn-info inline-flex w-full sm:w-auto items-center justify-center gap-x-2 rounded-lg border border-transparent px-3 py-2 text-sm font-medium shadow-sm transition focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50"
                  onClick={handleExportar}
                >
                  Exportar Excel
                </button>
                )}
              </div>
            </div>
          </form>
        </div>

        <div className="relative flex h-[min(60dvh,560px)] min-h-72 flex-col" aria-busy={loading}>
          {loading && (
            <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg bg-surface/70" role="status">
              <div className="flex flex-col items-center gap-2">
                <div className="size-12 animate-spin rounded-full border-4 border-jerarquia1 border-r-transparent" aria-hidden="true" />
                <span className="text-sm text-foreground">Consultando reporte…</span>
              </div>
            </div>
          )}
          {error ? (
            <ModalEmptyState>No hay información para mostrar. Revisa los filtros y presiona Buscar.</ModalEmptyState>
          ) : displayRows.length ? (
            <TablaResultados
              key={Object.keys(displayRows[0]).join("|")}
              rows={displayRows}
              hasTotals={hasPromedio}
              totalLabel="Promedio"
            />
          ) : lastSearch && !loading ? (
            <ModalEmptyState>
              No hay registros del {lastSearch.desde.split("-").reverse().join("/")} al {lastSearch.hasta.split("-").reverse().join("/")}
              {lastSearch.encargado ? " para el encargado seleccionado. Prueba con «Todos los encargados» u otro periodo." : ". Prueba con otro periodo o producto."}
            </ModalEmptyState>
          ) : (
            <ModalEmptyState>
              Selecciona cartera y periodo, y presiona Buscar. El Indicador solo cambia las columnas que se muestran.
            </ModalEmptyState>
          )}
        </div>
      </div>
    </ReusableModal>
  );
};

export default ModalConsultaEjecutivosModal;
