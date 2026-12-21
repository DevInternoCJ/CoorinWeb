/**
 * Fecha local en formato YYYY-MM-DD.
 * `toISOString()` usa UTC: en México, después de las 18:00 ya devuelve el día siguiente,
 * y NORI rechaza o deja vacías las consultas con fechas "posteriores al día de hoy".
 */
export const hoyLocalIso = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default hoyLocalIso;
