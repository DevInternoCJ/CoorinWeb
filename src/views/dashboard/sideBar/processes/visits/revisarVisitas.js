import { leerExcel } from "../accionamientos/leerExcel";

export const leerVisitas = (file) => leerExcel(file, { dateNF: "dd/mm/yyyy" });

/** NORI rechaza todo el archivo si a una visita le falta la fecha o la hora. */
export const revisarFechas = ({ encabezados, filas, numeros }) => ["FechaVisita", "HoraVisita"].flatMap((columna) => {
    const indice = encabezados.indexOf(columna);
    return filas.flatMap((fila, i) => (
        String(fila[indice] ?? "").trim() ? [] : [{ fila: numeros[i], columna, motivo: "Es obligatorio", dato: "" }]
    ));
});
