import React from "react";
import { getEmailsInfo } from "../../../../../services/mark/orochi/LokiServices";
import DescargaInformacion from "./DescargaInformacion";

const consultar = ({ idCartera, idConsulta }) => getEmailsInfo(Number(idCartera), Number(idConsulta));

const EmailsContent = () => (
    <DescargaInformacion titulo="Correos" archivo="correos" consultar={consultar} conPeriodo={false} />
);

export default EmailsContent;
