import React from "react";
import { getCommentsInformation } from "../../../../../services/mark/orochi/LokiServices";
import DescargaInformacion from "./DescargaInformacion";

const CommentsContent = () => (
    <DescargaInformacion titulo="Comentarios" archivo="comentarios" consultar={getCommentsInformation} />
);

export default CommentsContent;
