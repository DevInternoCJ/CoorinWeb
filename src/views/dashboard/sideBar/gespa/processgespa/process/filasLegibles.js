// NORI devuelve los nombres de columna sin espacios y a veces sin acentos.
const ACENTOS = {
    autorizacion: "autorización", creacion: "creación", electronico: "electrónico", numero: "número",
    situacion: "situación", telefonico: "telefónico", telfonico: "telefónico", rfc: "RFC", wlp: "WLP",
};

export const etiquetaColumna = (columna) => {
    const palabras = String(columna)
        .replace(/_/g, " ")
        .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
        .trim()
        .split(/\s+/)
        .map((palabra) => ACENTOS[palabra.toLowerCase()] ?? palabra.toLowerCase());
    const texto = palabras.join(" ");
    return texto.charAt(0).toUpperCase() + texto.slice(1);
};

/** Filas con títulos legibles, en el mismo orden que las originales. Solo se usa para mostrarlas. */
export const filasLegibles = (filas) => {
    const columnas = [...new Set(filas.flatMap((fila) => Object.keys(fila ?? {})))];
    const etiquetas = columnas.map(etiquetaColumna);
    return filas.map((fila) => Object.fromEntries(columnas.map((columna, i) => [
        etiquetas.indexOf(etiquetas[i]) === i ? etiquetas[i] : columna,
        typeof fila?.[columna] === "boolean" ? (fila[columna] ? "Sí" : "No") : fila?.[columna],
    ])));
};
