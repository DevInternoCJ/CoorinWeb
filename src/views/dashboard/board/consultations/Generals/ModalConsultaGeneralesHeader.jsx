import React from "react";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";

const ModalConsultaGeneralesHeader = ({
  jerarquia = 0,
  tipoResultado,
  onTipoResultadoChange,
  idCartera,
  onCarteraChange,
  idProducto,
  onProductoChange,
}) => (
  <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
    <FloatingSelect
      id="generales-tipo-resultado"
      label="Tipo de resultado"
      value={tipoResultado}
      onChange={(event) => onTipoResultadoChange(event.target.value)}
      required
      options={[
        { value: "1", label: "Contar registros" },
        { value: "3", label: "Contar cuentas distintas" },
        ...(Number(jerarquia) > 1 ? [{ value: "2", label: "Detalle" }] : []),
      ]}
    />
    <CatalogSelect id="generales-cartera" label="Cartera" value={idCartera} onChange={(event) => onCarteraChange(event.target.value)} required />
    <CatalogSelect type="producto" id="generales-producto" label="Producto (opcional)" idCartera={idCartera} value={idProducto} onChange={(event) => onProductoChange(event.target.value)} />
  </div>
);

export default ModalConsultaGeneralesHeader;
