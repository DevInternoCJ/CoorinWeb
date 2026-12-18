import React from "react";
import FloatingSelect from "./FloatingSelect";
import FieldError from "../Formulario/FieldError";
import useCatalogOptions from "../../hooks/useCatalogOptions";
import { useCatalogStore } from "../../contextGlobal/catalogStore";

const CatalogSelect = ({
  id,
  label = "Cartera",
  value,
  onChange,
  type = "cartera",
  required = false,
  error,
  disabled = false,
  className = "",
  idCartera = "",
  catalogId,
  filter,
}) => {
  const catalogs = useCatalogOptions({ loadProducts: type === "producto", idCartera });
  const catalogStore = useCatalogStore();
  const catalogOptions = catalogId ? catalogStore.valoresFor(catalogId, filter || {}) : [];
  const options = catalogId
    ? catalogOptions.map((item) => ({
        value: item.idValor,
        label: item.valor,
      }))
    : type === "producto"
      ? catalogs.productoOptions
      : catalogs.carteraOptions;
  const loading = catalogs.loading;

  return (
    <div className={className}>
      <FloatingSelect
        id={id}
        label={label}
        value={String(value ?? "")}
        onChange={onChange}
        options={options}
        required={required}
        disabled={disabled || loading}
        placeholder={loading ? "Cargando catálogos…" : options.length ? "Seleccionar…" : "Sin opciones"}
      />
      {/* Las fallas de carga se avisan por toast desde catalogStore. */}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
};

export default CatalogSelect;
