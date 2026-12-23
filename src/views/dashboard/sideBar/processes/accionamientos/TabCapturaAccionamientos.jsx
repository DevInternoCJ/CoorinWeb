import React, { useState } from "react";
import ModoCaptura from "../../../../../components/CargaArchivo/ModoCaptura";
import { SeccionInformacion } from "../../consultations/information/FormularioInformacion";
import { useCarteraConConsultas } from "../../consultations/information/useFiltrosInformacion";
import CarteoIndividual from "./CarteoIndividual";
import CarteoPorArchivo from "./CarteoPorArchivo";

export default function CapturaContent() {
    const [modo, setModo] = useState("individual");
    const filtros = useCarteraConConsultas(false);
    const Contenido = modo === "individual" ? CarteoIndividual : CarteoPorArchivo;

    return (
        <SeccionInformacion>
            <ModoCaptura name="modo-carteo" value={modo} onChange={setModo} />
            {/* Al cambiar de cartera se descarta la cuenta o el archivo de la anterior. */}
            <Contenido key={filtros.cartera} filtros={filtros} />
        </SeccionInformacion>
    );
}
