import React from "react";
import { getOffersInformation } from "../../../../../services/mark/orochi/LokiServices";
import DescargaInformacion from "./DescargaInformacion";

const OffersContent = () => (
    <DescargaInformacion titulo="Ofrecimientos" archivo="ofrecimientos" consultar={getOffersInformation} />
);

export default OffersContent;
