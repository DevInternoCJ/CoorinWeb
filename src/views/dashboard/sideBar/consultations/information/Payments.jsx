import React from "react";
import { getPaymentsInformation } from "../../../../../services/mark/orochi/LokiServices";
import DescargaInformacion from "./DescargaInformacion";

const PaymentsContent = () => (
    <DescargaInformacion titulo="Pagos" archivo="pagos" consultar={getPaymentsInformation} />
);

export default PaymentsContent;
