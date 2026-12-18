const API_SIGN = {
  "≤": "<=",
  "≥": ">=",
  "≠": "<>",
};

export const normalizeQuerySign = (sign = "=") => API_SIGN[sign] ?? sign;

export const getQueryDataType = (type) => ({
  catalogo: "list",
  texto: "char",
  numero: "int",
  fecha: "date",
  tiempo: "time",
  time: "time",
  bit: "char",
  list: "list",
  char: "char",
  int: "int",
  date: "date",
}[type] ?? "char");

export const getQueryRawValue = (row) => {
  if (["catalogo", "bit", "list"].includes(row.tipoValor)) {
    return String(row.idValor ?? row.valorTexto ?? "").trim();
  }
  return String(row.valorTexto ?? "").trim();
};

export const toParametroDto = (row) => {
  const expression = String(row.apiValores ?? "").trim()
    || `${normalizeQuerySign(row.signo ?? row.operador)}${getQueryRawValue(row)}`;

  return {
    concepto: String(row.concepto ?? "").trim(),
    campo: String(row.campo ?? "").trim(),
    valores: expression,
    parámetros: expression,
    dato: getQueryDataType(row.tipoValor),
  };
};

export const toAgruparDto = (row) => ({
  campo: String(row.campo ?? row.nombre ?? "").trim(),
  concepto: String(row.concepto ?? "").trim(),
});

export const buildSearchCriteria = ({
  servidor,
  idCartera,
  idProducto,
  idConsulta = null,
  desdeFecha,
  esDetalleResultado,
  parametros = [],
  agrupar = [],
  jerarquiaEjecutivo = 0,
}) => ({
  servidor: servidor == null ? null : String(servidor).trim(),
  idCartera: Number(idCartera),
  // NORI usa 0 para representar la vista general de una cartera.
  idProducto: idProducto == null || idProducto === "" ? 0 : Number(idProducto),
  desdeFecha: desdeFecha ? new Date(`${desdeFecha}T00:00:00Z`).toISOString() : null,
  esDetalleResultado: Boolean(esDetalleResultado),
  idConsulta: idConsulta ? Number(idConsulta) : null,
  parametros: parametros.map(toParametroDto),
  agrupar: agrupar.map(toAgruparDto),
  jerarquiaEjecutivo: Number(jerarquiaEjecutivo) || 0,
});

export const buildGeneralSearchCriteria = ({
  servidor,
  idCartera,
  idProducto,
  idConsulta = null,
  desdeFecha,
  tipoResultado = 1,
  parametros = [],
  agrupar = [],
  jerarquia = 0,
}) => ({
  servidor: servidor == null ? null : String(servidor).trim(),
  idCartera: Number(idCartera),
  idProducto: idProducto == null || idProducto === "" ? 0 : Number(idProducto),
  desdeFecha: desdeFecha ? new Date(`${desdeFecha}T00:00:00Z`).toISOString() : null,
  tipoResultado: Number(tipoResultado),
  idConsulta: idConsulta == null || idConsulta === "" ? null : Number(idConsulta),
  jerarquia: Number(jerarquia) || 0,
  parametrosExtra: parametros.map(toParametroDto),
  agruparExtra: agrupar.map(toAgruparDto),
});

const SIGN_PREFIX = /^(<=|>=|<>|=|<|>)/;
const toApiSigns = (text) => String(text ?? "").trim()
  .replace(/(^|,)\s*([≤≥≠])\s*/g, (_, separator, sign) => `${separator}${API_SIGN[sign]}`);

// El legacy guarda la etiqueta en Valores y lo que se ejecuta en Parámetros (IDs sin signo, con el ≠ solo
// en Valores). La web guarda la misma expresión en ambos. "AND" es el relleno de guardados sin Parámetros.
const savedExpression = (parameters, values) => {
  const display = toApiSigns(values);
  const stored = toApiSigns(parameters);
  const expression = !stored || /^(and|or)$/i.test(stored) ? display : stored;
  if (!expression || SIGN_PREFIX.test(expression)) return expression;
  const sign = display.match(SIGN_PREFIX)?.[0] ?? "=";
  return /^\d+(\s*,\s*\d+)*$/.test(expression)
    ? expression.split(",").map((id) => `${sign}${id.trim()}`).join(",")
    : `${sign}${expression}`;
};

const ID_EXPRESSION = /^(=|<>)?\s*\d+$/;
const sameLabel = (a, b) => String(a ?? "").trim().toLocaleLowerCase("es-MX") === String(b ?? "").trim().toLocaleLowerCase("es-MX");

/**
 * Recupera los IDs de filtros de catálogo que se guardaron solo con la etiqueta.
 * @param {Array} parameters - Filtros normalizados
 * @param {(campo: string) => Array<{idValor, valor}>|null} optionsFor - Valores del campo; null si no es catálogo
 * @returns {{ parametros: Array, sinResolver: string[] }} Los campos sin resolver conservan su etiqueta
 */
export const resolveCatalogLabels = (parameters, optionsFor) => {
  const sinResolver = [];
  const parametros = parameters.map((row) => {
    const options = row.concepto === "Cuenta" ? optionsFor(row.campo) : null;
    const parts = String(row.apiValores ?? "").split(",").map((part) => part.trim()).filter(Boolean);
    if (!options || (parts.length && parts.every((part) => ID_EXPRESSION.test(part)))) return row;

    const baseSign = row.apiValores.match(SIGN_PREFIX)?.[0] ?? "=";
    const ids = parts.map((part) => {
      const sign = part.match(SIGN_PREFIX)?.[0] ?? baseSign;
      const label = part.replace(SIGN_PREFIX, "").trim();
      if (/^\d+$/.test(label)) return `${sign}${label}`;
      const matches = options.filter((option) => sameLabel(option.valor, label));
      return matches.length === 1 ? `${sign}${matches[0].idValor}` : null;
    });
    if (!ids.length || ids.includes(null)) {
      sinResolver.push(row.campo);
      return row;
    }
    return { ...row, apiValores: ids.join(",") };
  });
  return { parametros, sinResolver };
};

export const normalizeSavedQuery = (query = {}) => {
  const rawParameters = query.parametros ?? query.Parametros ?? [];
  const rawGroups = query.agrupaciones ?? query.Agrupaciones ?? query.agrupar ?? query.Agrupar ?? [];

  return {
    idConsulta: Number(query.idConsulta ?? query.IdConsulta) || 0,
    idCartera: Number(query.idCartera ?? query.IdCartera) || 0,
    idProducto: Number(query.idProducto ?? query.IdProducto) || 0,
    nombreConsulta: query.nombreConsulta ?? query.NombreConsulta ?? "",
    desde: query.desde ?? query.Desde ?? null,
    parametros: rawParameters.map((row, index) => {
      const expression = String(row.apiValores ?? savedExpression(
        row["parámetros"] ?? row["Parámetros"] ?? row.parametros ?? row.Parametros,
        row.valores ?? row.Valores,
      ));
      const displayValue = String(row.valorTexto ?? row.valores ?? row.Valores ?? expression);
      return {
        ...row,
        id: row.id ?? row.Id ?? row["idParámetro"] ?? row["IdParámetro"] ?? `${query.idConsulta ?? query.IdConsulta ?? "saved"}-${index}`,
        concepto: row.concepto ?? row.Concepto ?? "",
        campo: row.campo ?? row.Campo ?? "",
        apiValores: expression,
        valorTexto: displayValue,
        valores: displayValue,
        tipoValor: ({ list: "catalogo", char: "texto", int: "numero", date: "fecha", time: "tiempo" })[
          String(row.dato ?? row.Dato ?? "char").toLowerCase()
        ] ?? "texto",
        operador: expression.match(/^(<=|>=|<>|=|<|>)/)?.[0] ?? "=",
      };
    }),
    agrupaciones: rawGroups.map((row, index) => ({
      ...row,
      id: row.id ?? row.Id ?? row.idAgrupar ?? row.IdAgrupar ?? `${query.idConsulta ?? query.IdConsulta ?? "saved"}-group-${index}`,
      concepto: row.concepto ?? row.Concepto ?? "",
      campo: row.campo ?? row.Campo ?? "",
      nombre: row.nombre ?? row.Nombre ?? row.campo ?? row.Campo ?? "",
    })),
  };
};
