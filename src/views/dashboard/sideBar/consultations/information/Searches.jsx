import React from "react";
import { getSearchesInformation } from "../../../../../services/mark/orochi/LokiServices";
import DescargaInformacion from "./DescargaInformacion";

const SearchesContent = () => (
    <DescargaInformacion titulo="Búsquedas" archivo="busquedas" consultar={getSearchesInformation} />
);

export default SearchesContent;
