import * as XLSX from "xlsx";
import { FORMATOS } from "../../../../../config/formatosCarga";

// Sin estos campos no se puede ubicar la llamada; el resto puede ir vacío, como en legacy.
const CAMPOS_OBLIGATORIOS = ["Cuenta", "FechaGestion", "HoraGestion"];

const dosDigitos = (numero) => String(numero).padStart(2, "0");
// Excel guarda fechas y horas como número: se pasan a texto para validarlas y mostrarlas.
export const textoDeExcel = (campo, valor) => {
  if (typeof valor !== "number") return valor;
  if (campo === "FechaGestion") {
    const fecha = XLSX.SSF.parse_date_code(valor);
    return fecha ? `${dosDigitos(fecha.d)}/${dosDigitos(fecha.m)}/${fecha.y}` : valor;
  }
  if (campo === "HoraGestion" || campo === "Duracion") {
    const segundos = Math.round((valor % 1) * 86400) % 86400;
    return [Math.floor(segundos / 3600), Math.floor(segundos / 60) % 60, segundos % 60].map(dosDigitos).join(":");
  }
  return valor;
};

// Campos esperados en el archivo Excel (tal cual vienen)
export const camposEsperadosExcel = FORMATOS.gestiones.columnas;

export const validateHeaders = (headers) => {
  const headersNormalized = headers.map((h) => String(h).trim());
  const camposNormalized = camposEsperadosExcel.map((c) => c.trim());

  const missingFields = camposNormalized.filter(
    (campo) => !headersNormalized.includes(campo),
  );
  const extraFields = headersNormalized.filter(
    (header) => !camposNormalized.includes(header),
  );

  if (missingFields.length > 0 || extraFields.length > 0) {
    let message = "Los campos esperados no coinciden.\n";
    if (missingFields.length > 0) {
      message += `Campos faltantes: ${missingFields.join(", ")}.\n`;
    }
    if (extraFields.length > 0) {
      message += `Campos extras: ${extraFields.join(", ")}.`;
    }
    return { valid: false, message };
  }

  return { valid: true, message: "" };
};

const validateFieldValue = (campo, valor, fila) => {
  const errors = [];
  const agregar = (motivo) => errors.push({ fila, columna: campo, motivo, dato: valor });
  const val = String(valor ?? "").trim();

  if (!val) {
    if (CAMPOS_OBLIGATORIOS.includes(campo)) agregar("Es obligatorio");
    return errors;
  }

  switch (campo) {
    case "Cuenta":
      // Verificar que no contenga espacios
      if (/\s/.test(val)) {
        agregar("No puede contener espacios");
      }
      // Verificar longitud máxima de 16 caracteres
      if (val.length > 16) {
        agregar("No puede exceder 16 caracteres");
      }
      // Verificar que solo contenga números
      if (!/^\d+$/.test(val)) {
        agregar("Debe contener solo números");
      }
      break;

    case "FechaGestion":
      // Formato dd/mm/aaaa
      if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(val)) {
        agregar("Debe tener formato dd/mm/aaaa");
      }
      break;

    case "HoraGestion": {
      // Formato 12h (hh:mm am/pm) o 24h (hh:mm)
      const is12Hour = /^(0?[1-9]|1[0-2]):[0-5][0-9](:[0-5][0-9])?\s?(am|pm|AM|PM)$/.test(
        val,
      );
      const is24Hour = /^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/.test(val);
      if (!is12Hour && !is24Hour) {
        agregar("Debe tener formato hh:mm am/pm o hh:mm (24h)");
      }
      break;
    }

    case "ClaveEjecutivo":
      // Exactamente 4 caracteres
      if (val.length !== 4) {
        agregar("Debe tener exactamente 4 caracteres");
      }
      break;

    case "Contacto":
      // Solo catálogo (validación básica, se puede extender)
      if (val.length > 100) {
        agregar("No debe exceder 100 caracteres");
      }
      break;

    case "Comentario":
      // Longitud máxima 8000 caracteres
      if (val.length > 8000) {
        agregar("No debe exceder 8000 caracteres");
      }
      break;

    case "Telefono":
      // 10 dígitos, solo números
      if (!/^\d{10}$/.test(val)) {
        agregar("Debe tener exactamente 10 dígitos");
      }
      break;

    case "Sucursal":
      // Solo catálogo (validación básica)
      if (val.length > 50) {
        agregar("No debe exceder 50 caracteres");
      }
      break;

    case "Extension": {
      // 4 dígitos, solo números (acepta 0000)
      // Convertir a string y rellenar con ceros si es necesario
      let extension = String(valor).trim();
      // Si es un número, asegurarse de que tenga 4 dígitos
      if (/^\d+$/.test(extension)) {
        extension = extension.padStart(4, "0");
      }
      if (!/^\d{4}$/.test(extension)) {
        agregar("Debe tener exactamente 4 dígitos (ejemplo: 0000, 1234)");
      }
      break;
    }

    case "Duracion":
      // Formato hh:mm:ss (00:05:15)
      if (!/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(val)) {
        agregar("Debe tener formato hh:mm:ss (ejemplo: 00:05:15)");
      }
      break;

    default:
      break;
  }

  return errors;
};

/** Errores de cada registro; `numeros` es la fila de Excel de cada uno. */
export const validateAllData = (data, numeros) =>
  data.flatMap((row, index) => camposEsperadosExcel.flatMap((campo) => validateFieldValue(campo, row[campo], numeros[index])));
