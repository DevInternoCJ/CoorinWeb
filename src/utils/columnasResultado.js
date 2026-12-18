// Reconocen el formato de una columna de resultados por el nombre que devuelve NORI.
export const esPorcentaje = (columna) => columna.trim().endsWith("%");
export const esMonto = (columna) => /^(saldo|monto|sumapagos|pagos_plazo)/i.test(columna) && !esPorcentaje(columna);
