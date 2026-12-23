import React from "react";
import { getAddress } from "../../../../../services/mark/orochi/LokiServices";
import DescargaInformacion from "./DescargaInformacion";

const consultar = ({ idCartera, idConsulta }) => getAddress(Number(idCartera), Number(idConsulta));

const AddressesContent = () => (
    <DescargaInformacion titulo="Domicilios" archivo="domicilios" consultar={consultar} conPeriodo={false} />
);

export default AddressesContent;
