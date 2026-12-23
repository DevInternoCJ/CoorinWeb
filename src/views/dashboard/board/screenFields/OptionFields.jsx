import React from "react";
import CampoDestino from "./CampoDestino";

const formatOptions = [
  { label: "Texto", value: 1 },
  { label: "Numero", value: 2 },
  { label: "Moneda", value: 3 },
  { label: "Fecha", value: 4 },
  { label: "Porcentaje", value: 5 }
];

const highlightOptions = [
  { label: "Normal", value: 0 },
  { label: "Resaltado", value: 1 },
  { label: "Sobre Resaltado", value: 2 }
];

// Mismas columnas para el encabezado y las filas.
export const COLUMNAS_CAMPOS = "grid-cols-[1.25rem_minmax(0,3fr)_minmax(0,4fr)_5.5rem_8rem] items-center gap-1.5";

const SelectCompacto = ({ label, value, options, onChange }) => (
  <select
    aria-label={label}
    value={value}
    onChange={(event) => onChange(Number(event.target.value))}
    className="w-full min-w-0 rounded-md border border-transparent bg-surface-secondary px-1.5 py-0.5 text-xs leading-5 text-foreground focus:outline-none focus:ring-2 focus:ring-jerarquia2"
  >
    {options.map((option) => (
      <option key={option.value} value={option.value}>{option.label}</option>
    ))}
  </select>
);

const OptionFields = ({ data, onEdit }) => (
  <div className={`grid ${COLUMNAS_CAMPOS}`}>
    <span className="text-sm font-bold text-foreground">{data.position}</span>
    <CampoDestino
      label={`Alias ${data.position}`}
      value={data.alias}
      onChange={(value) => onEdit?.("alias", value)}
      placeholder="Alias..."
    />
    <CampoDestino
      label={`Campos ${data.position}`}
      value={data.campos}
      onChange={(value) => onEdit?.("campos", value)}
      placeholder="Campo..."
    />
    <SelectCompacto
      label={`Formato ${data.position}`}
      options={formatOptions}
      value={data.formato ?? 1}
      onChange={(value) => onEdit?.("formato", value)}
    />
    <SelectCompacto
      label={`Resaltado ${data.position}`}
      options={highlightOptions}
      value={data.resaltado ?? 0}
      onChange={(value) => onEdit?.("resaltado", value)}
    />
  </div>
);

export default OptionFields;
