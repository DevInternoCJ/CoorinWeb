import { hoyLocalIso } from "./fechaLocal";

export const PERIODOS = [
    { id: "hoy", texto: "Hoy" },
    { id: "ayer", texto: "Ayer" },
    { id: "semana", texto: "Esta semana" },
    { id: "mes", texto: "Mes actual" },
];

const AMPLIACIONES = [7, 30, 90, 365];

const moverDias = (fecha, dias) => {
    const nueva = new Date(fecha);
    nueva.setDate(nueva.getDate() + dias);
    return nueva;
};

/** Fechas de un período rápido dentro de los límites, o `null` si queda fuera de ellos. La semana inicia en lunes. */
export const rangoDe = (id, { minima, maxima } = {}, hoy = new Date()) => {
    let desde = hoy;
    let hasta = hoy;
    if (id === "ayer") desde = hasta = moverDias(hoy, -1);
    if (id === "semana") desde = moverDias(hoy, -((hoy.getDay() + 6) % 7));
    if (id === "mes") desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    desde = hoyLocalIso(desde);
    hasta = hoyLocalIso(hasta);
    if (minima && desde < minima) desde = minima;
    if (maxima && hasta > maxima) hasta = maxima;
    return desde > hasta ? null : { desde, hasta };
};

/** Período rápido que coincide con las fechas elegidas. */
export const periodoDe = ({ desde, hasta, minima, maxima }) => PERIODOS.find(({ id }) => {
    const rango = rangoDe(id, { minima, maxima });
    return rango && rango.desde === desde && rango.hasta === hasta;
})?.id;

/** El mismo período con un inicio anterior, o `null` si ya no se puede ampliar. */
export const ampliarRango = ({ desde, hasta, minima }) => {
    if (!desde || !hasta) return null;
    for (const dias of AMPLIACIONES) {
        const inicio = hoyLocalIso(moverDias(new Date(`${hasta}T00:00:00`), -dias));
        const permitido = minima && inicio < minima ? minima : inicio;
        if (permitido < desde) return { desde: permitido, hasta };
    }
    return null;
};
