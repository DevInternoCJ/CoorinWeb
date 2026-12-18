import React, { useState } from "react";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import useCatalogOptions from "../../../../../hooks/useCatalogOptions";
import CatalogService from "../../../../../services/catalogs/CatalogService";

// Legacy (frmCuentas.CambiaCartera): si existe la vista Cartera_X se consulta toda la cartera sin producto;
// en las carteras 4 y 31 la casilla "General" permite elegir entre la vista general y un producto.
const GENERAL = "0";
const CARTERAS_CON_ELECCION = ["4", "31"];

// ModalHeader Component
const ModalConsultaCuentasHeader = ({ onHeaderDataChange, jerarquia = 0 }) => {
  const [cartera, setCartera] = useState("");
  const [producto, setProducto] = useState("");
  // "Contar" es el modo inicial del legacy (rdoContar): los filtros quedan habilitados desde el inicio.
  const [consulta, setConsulta] = useState("general");
  const { productoOptions } = useCatalogOptions({ loadProducts: true, idCartera: cartera });
  const [tieneGeneral, setTieneGeneral] = useState(null);

  React.useEffect(() => {
    if (!cartera) {
      setTieneGeneral(null);
      return undefined;
    }
    let activo = true;
    setTieneGeneral(null);
    CatalogService.getColumnasProducto(0, Number(cartera))
      .then((columnas) => { if (activo) setTieneGeneral(columnas.length > 0); })
      .catch(() => { if (activo) setTieneGeneral(false); });
    return () => { activo = false; };
  }, [cartera]);

  const conEleccion = CARTERAS_CON_ELECCION.includes(String(cartera));
  const opcionesProducto = React.useMemo(() => {
    const general = { value: GENERAL, label: "General (toda la cartera)" };
    if (conEleccion) return [general, ...productoOptions];
    if (tieneGeneral) return [general];
    return productoOptions;
  }, [conEleccion, tieneGeneral, productoOptions]);

  // Como frmCuentas: con vista general se usa esa; si no, el primer producto de la cartera.
  React.useEffect(() => {
    if (!cartera || producto || tieneGeneral === null) return;
    const inicial = tieneGeneral && !conEleccion ? GENERAL : productoOptions[0]?.value;
    if (inicial !== undefined && inicial !== "") setProducto(String(inicial));
  }, [cartera, producto, tieneGeneral, conEleccion, productoOptions]);

  // Notificar cambios en los datos del header
  React.useEffect(() => {
    if (onHeaderDataChange) {
      onHeaderDataChange({
        idCartera: Number(cartera) || null,
        idProducto: producto === GENERAL ? 0 : Number(producto) || null,
        tipoConsulta: consulta,
        esDetalleResultado: consulta === "detalle",
      });
    }
  }, [cartera, producto, consulta, onHeaderDataChange]);

  return (
      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
        {/* Consulta */}
        <div className="relative w-full lg:flex-1">
          <FloatingSelect
            id="consulta-select"
            value={consulta}
            label="Resultado"
            onChange={(e) => setConsulta(e.target.value)}
            required
            options={[
              { value: "general", label: "Contar (resumen)" },
              ...(Number(jerarquia) > 1 ? [{ value: "detalle", label: "Detalle de cuentas" }] : []),
            ]}
          />
        </div>

        {/* Cartera */}
        <div className="relative w-full lg:flex-1"><CatalogSelect id="cartera-select" label="Cartera" value={cartera} onChange={(e) => { setCartera(e.target.value); setProducto(""); }} required /></div>

        {/* Producto */}
        <div className="relative w-full lg:flex-1"><FloatingSelect id="producto-select" label="Producto" value={producto} onChange={(e) => setProducto(e.target.value)} options={opcionesProducto} disabled={!cartera || (tieneGeneral && !conEleccion)} required /></div>
      </div>
  );
};

export default ModalConsultaCuentasHeader;
