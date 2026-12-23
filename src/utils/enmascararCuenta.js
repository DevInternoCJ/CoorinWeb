const VISIBLES = 4;
// Con menos dígitos no es un número de cuenta (p. ej. "Tipo cuenta" = 12).
const MIN_DIGITOS = 5;

/** Deja los primeros 4 dígitos y sustituye el resto por X. */
export const enmascararCuenta = (cuenta) => {
  const texto = String(cuenta ?? "").trim();
  return texto.slice(0, VISIBLES) + "X".repeat(Math.max(texto.length - VISIBLES, 0));
};

const esColumnaCuenta = (columna) => /cuenta/i.test(columna);
const pareceCuenta = (valor) => (typeof valor === "string" || typeof valor === "number")
  && String(valor).replace(/\D/g, "").length >= MIN_DIGITOS;

/**
 * Enmascara las columnas de cuenta y la propia cuenta cuando aparece en otro campo, como las notas.
 * @param {Array<object>} filas
 * @param {string[]} [cuentas] - Cuentas consultadas, por si la fila no trae su columna
 */
export const enmascararCuentas = (filas, cuentas = []) => {
  const patrones = new Map();
  const patronDe = (cuenta) => {
    if (!patrones.has(cuenta)) {
      // También la encuentra escrita con espacios o guiones. Se deja intacto un número más largo que la contenga.
      patrones.set(cuenta, new RegExp(`(?<!\\d)${[...cuenta].join("[\\s-]?")}(?!\\d)`, "g"));
    }
    return patrones.get(cuenta);
  };

  return filas.map((fila) => {
    const entradas = Object.entries(fila);
    const deLaFila = entradas
      .filter(([columna, valor]) => esColumnaCuenta(columna) && pareceCuenta(valor))
      .map(([, valor]) => String(valor).trim());
    const buscadas = [...new Set([...deLaFila, ...cuentas])].filter((cuenta) => /^\d{8,}$/.test(cuenta));

    return Object.fromEntries(entradas.map(([columna, valor]) => {
      if (esColumnaCuenta(columna) && pareceCuenta(valor)) return [columna, enmascararCuenta(valor)];
      if (typeof valor !== "string" && typeof valor !== "number") return [columna, valor];
      const texto = String(valor);
      const oculto = buscadas.reduce((actual, cuenta) => actual.replace(patronDe(cuenta), enmascararCuenta(cuenta)), texto);
      return [columna, oculto === texto ? valor : oculto];
    }));
  });
};
