import React from "react";
import { getVgpInformation } from "../../../../../services/mark/orochi/LokiServices";
import DescargaInformacion from "./DescargaInformacion";

const VGPContent = () => (
    <DescargaInformacion titulo="VGP" archivo="vgp" consultar={getVgpInformation} jerarquiaMinima={2} />
);

export default VGPContent;
