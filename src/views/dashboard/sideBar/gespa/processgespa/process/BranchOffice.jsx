import React from "react";
import { EstadoInformacion, SeccionInformacion } from "../../../consultations/information/FormularioInformacion";

// Legacy (frmSucursales): asigna una sucursal a las cuentas de un Excel. NORI aún no tiene ese servicio.
const BranchOffice = () => (
    <SeccionInformacion>
        <EstadoInformacion titulo="El cambio de sucursal todavía no está disponible" detalle="Por ahora, este proceso se realiza desde Coorin de escritorio." />
    </SeccionInformacion>
);

export default BranchOffice;
