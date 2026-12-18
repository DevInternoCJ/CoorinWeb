/**
 * Columnas de Productividad en línea por indicador (legacy frmProductividad); las comparten la tabla y la exportación.
 * Formatos del legacy (LlenaProductividad): Single → P0, Double/Decimal → C0, TimeSpan → h:mm:ss,
 * y en Porcentajes "Gestión" se titula "Gestiones x Cuenta" con F1.
 */
const col = (label, format = "int", ...keys) => ({ label, format, keys: keys.length ? keys : [label] });
const text = (label, ...keys) => col(label, "text", ...keys);
const HORAS = Array.from({ length: 17 }, (_, index) => String(index + 6));

// Pivot jerárquico por hora: Encargado, Ejecutivo y 6–22. El legacy no tiene columna "Total" por fila:
// las sumas van en la fila final (FilaTotales).
const horaColumns = (format) => [
  text("Encargado", "encargado", "idEncargado"),
  text("Ejecutivo", "ejecutivo"),
  ...HORAS.map((hora) => col(hora, format, hora, `hora${hora}`)),
];

// Un ejecutivo sin dependientes en Contactos/Negociaciones devuelve una fila por hora (6–22).
const INDIVIDUAL_POR_HORA = {
  Contactos: [
    col("Hora", "hour"), col("Cuentas"), col("Gestiones"), col("Entrada"), col("Titulares"),
    col("Conocidos"), col("Desconocidos"), col("Sin contacto", "int", "SinContacto"),
  ],
  Negociaciones: [
    col("Hora", "hour"), col("Negociaciones"),
    col("Monto negociaciones", "money", "MontoNegociaciones"), col("Saldo solucionado", "money", "SaldoSolucionado"),
    col("Monto promedio", "money", "MontoPromedio"), col("Saldo promedio", "money", "SaldoPromedio"),
  ],
};

const DIA_COLUMNS = {
  Sesiones: [
    text("Ejecutivo", "ejecutivo"),
    text("Extensión", "extension", "extensión"),
    // En Sesiones el backend manda el nombre del encargado en idEncargado (contrato §14).
    text("Encargado", "idEncargado", "encargado"),
    text("Ingreso", "ingreso"),
    text("Modo", "modo"),
    text("Primera gestión", "primerGestion", "primeraGestion", "primeraGestión"),
    text("Salida", "salida"),
    col("Tiempo en modo", "time", "tiempoEnModo"),
  ],
  Contactos: [
    text("Encargado"), text("Ejecutivo"), col("Cuentas"), col("Gestiones"), col("Entrada"),
    col("Titulares"), col("Conocidos"), col("Desconocidos"), col("Sin contacto", "int", "SinContacto"),
  ],
  Negociaciones: [
    text("Encargado"), text("Ejecutivo"), col("Negociaciones"),
    col("Monto negociaciones", "money", "MontoNegociaciones"), col("Saldo solucionado", "money", "SaldoSolucionado"),
    col("Monto promedio", "money", "MontoPromedio"), col("Saldo promedio", "money", "SaldoPromedio"),
  ],
  Porcentajes: [
    text("Encargado"), text("Ejecutivo"), col("Negociación", "percent"),
    col("Gestiones x Cuenta", "ratio", "Gestión"), col("Entrada", "percent"),
    col("Titulares", "percent"), col("Conocidos", "percent"), col("Desconocidos", "percent"),
    col("Sin contacto", "percent", "SinContacto"),
  ],
  Tiempos: [
    text("Encargado"), text("Ejecutivo"),
    ...["Sesión", "Cuentas", "Pausas", "Muerto", "Consulta", "Gestión", "Permiso", "Curso", "Comida", "Baño"]
      .map((label) => col(label, "time")),
  ],
  TiempoPromedio: [
    text("Encargado"), text("Ejecutivo"),
    ...["Negociaciones", "Cuentas", "Titulares", "Conocidos", "Desconocidos"].map((label) => col(label, "time")),
    col("Sin contacto", "time", "SinContacto"),
  ],
};

const MONEY_HORA = new Set(["MontoNegociaciones", "SaldoSolucionado"]);
const tieneHora = (rows) => rows.some((row) => Object.keys(row ?? {}).some((key) => key.toLowerCase() === "hora"));

export const getProductivityColumns = (indicador, timeFilter, rows = []) => {
  if (timeFilter === "Hora") return horaColumns(MONEY_HORA.has(indicador) ? "money" : "int");
  if (INDIVIDUAL_POR_HORA[indicador] && tieneHora(rows)) return INDIVIDUAL_POR_HORA[indicador];
  return DIA_COLUMNS[indicador] ?? horaColumns("int");
};

// Compara claves sin mayúsculas ni acentos: el backend alterna camelCase/PascalCase según el indicador.
const keyOf = (value) => String(value).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
export const buildKeyLookup = (item) => new Map(Object.keys(item ?? {}).map((key) => [keyOf(key), key]));
export const readColumn = (item, lookup, column) => {
  for (const candidate of column.keys) {
    const key = lookup.get(keyOf(candidate));
    if (key !== undefined && item[key] !== null && item[key] !== undefined && item[key] !== "") return item[key];
  }
  return undefined;
};

/**
 * Resultados por hora (ejecutivo individual): siempre de 6 a 22. El backend puede mezclar tipos numéricos
 * en "Hora" (fila real del SP vs. horas rellenadas) y terminar ordenando como texto (…, 22, 9).
 */
export const ordenarPorHora = (rows) => {
  if (!rows.length) return rows;
  const lookup = buildKeyLookup(rows[0]);
  const horaKey = lookup.get("hora");
  if (!horaKey) return rows;
  return [...rows].sort((a, b) => (Number(a[horaKey]) || 0) - (Number(b[horaKey]) || 0));
};

/**
 * Fila de sumas/promedios que el backend agrega al final (FilaTotales): Ejecutivo = "Total"/"Promedio",
 * o Hora = 0 en los resultados por hora de un ejecutivo individual.
 */
export const summaryLabelOf = (row) => {
  if (!row) return null;
  const lookup = buildKeyLookup(row);
  const ejecutivo = row[lookup.get("ejecutivo")];
  if (typeof ejecutivo === "string" && /^(total|promedio)$/i.test(ejecutivo.trim())) return ejecutivo.trim();
  const hora = row[lookup.get("hora")];
  if (hora !== undefined && Number(hora) === 0) return "Total";
  return null;
};

const moneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const entero = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 });
const unDecimal = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// TimeSpan de .NET llega como "d.hh:mm:ss.fffffff"; el legacy lo muestra como h:mm:ss.
const formatTime = (value) => {
  const match = /^(?:(\d+)\.)?(\d{1,2}):(\d{2}):(\d{2})/.exec(String(value));
  if (!match) return String(value);
  const horas = Number(match[1] ?? 0) * 24 + Number(match[2]);
  return `${horas}:${match[3]}:${match[4]}`;
};

export const formatProductivityValue = (column, value) => {
  if (value === undefined || value === null) return "--";
  const numero = typeof value === "number" ? value : Number.NaN;
  switch (column.format) {
    case "money": return Number.isNaN(numero) ? String(value) : moneda.format(numero);
    case "percent": return Number.isNaN(numero) ? String(value) : `${entero.format(numero * 100)} %`;
    case "ratio": return Number.isNaN(numero) ? String(value) : unDecimal.format(numero);
    case "time": return formatTime(value);
    case "int": return Number.isNaN(numero) ? String(value) : entero.format(numero);
    default: return String(value);
  }
};

/** Valor para Excel: los porcentajes se exportan en escala 0–100 con el formato 0.00"%" del libro. */
export const exportValue = (column, value) => {
  if (value === undefined || value === null) return null;
  if (column.format === "percent" && typeof value === "number") return Math.round(value * 10000) / 100;
  if (column.format === "time") return formatTime(value);
  return value;
};
export const exportLabel = (column) => (column.format === "percent" ? `${column.label} %` : column.label);
