import React, { useState } from "react";
import ModoCaptura from "../../../../../components/CargaArchivo/ModoCaptura";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { SeccionInformacion } from "../../consultations/information/FormularioInformacion";
import CargarPaquete from "./CargarPaquete";
import CatalogoSms from "./CatalogoSms";

// Legacy y NORI: solo este ejecutivo administra el catálogo SMS de Amex.
const EJECUTIVO_CATALOGO = 21340;
const MODOS = [
    { value: "carga", label: "Cargar accionamientos" },
    { value: "catalogo", label: "Catálogo SMS de Amex" },
];

export default function CargaContent() {
    const administraCatalogo = useUserStore((state) => Number(state.user?.idEjecutivo) === EJECUTIVO_CATALOGO);
    const [modo, setModo] = useState("carga");

    return (
        <SeccionInformacion>
            {administraCatalogo && <ModoCaptura name="modo-accionamientos" value={modo} onChange={setModo} opciones={MODOS} etiqueta="Operación" />}
            {administraCatalogo && modo === "catalogo" ? <CatalogoSms /> : <CargarPaquete />}
        </SeccionInformacion>
    );
}
