import React from "react";
import ModalConsultaCuentasFooter from "../Counts/ModalConsultaCuentasFooter";

// Comparte la tabla de resultados con Consulta de cuentas; añade el resumen de la respuesta.
const ModalConsultaGeneralesFooter = ({ rows, totalRows, summary, hasTotals }) => (
  <>
    <ModalConsultaCuentasFooter resultData={{ data: rows, totalRows: hasTotals ? undefined : totalRows }} hasTotals={hasTotals} />
    <p className="mt-2 shrink-0 text-xs text-muted-foreground empty:hidden" role="status">{summary}</p>
  </>
);

export default ModalConsultaGeneralesFooter;
