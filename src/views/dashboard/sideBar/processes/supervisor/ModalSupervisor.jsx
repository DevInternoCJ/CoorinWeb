import React, { useState } from "react";
import { UserGroupIcon } from "@heroicons/react/24/outline";
import ModoCaptura from "../../../../../components/CargaArchivo/ModoCaptura";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import { SeccionInformacion } from "../../consultations/information/FormularioInformacion";
import { useCarteraConConsultas } from "../../consultations/information/useFiltrosInformacion";
import AsignarCuentas from "./AsignarCuentas";
import ConsultarRevisiones from "./ConsultarRevisiones";

const MODOS = [
    { value: "asignar", label: "Asignar" },
    { value: "consultar", label: "Consultar" },
];

export default function ModalSupervisor({ onClose }) {
    const [modo, setModo] = useState("asignar");
    const filtros = useCarteraConConsultas(modo === "asignar");
    const Contenido = modo === "asignar" ? AsignarCuentas : ConsultarRevisiones;

    return (
        <GlobalModal isOpen onClose={onClose} title="Supervisor" icon={UserGroupIcon} size="xl" bodyLayout="fill" modalClassName="modal-compacto" closeOnBackdropClick={false} enableShakeOnBackdropClick>
            <SeccionInformacion>
                <ModoCaptura name="modo-supervisor" value={modo} onChange={setModo} opciones={MODOS} etiqueta="Modo" />
                {/* Al cambiar de cartera se descartan la selección y los resultados de la anterior. */}
                <Contenido key={filtros.cartera} filtros={filtros} />
            </SeccionInformacion>
        </GlobalModal>
    );
}
