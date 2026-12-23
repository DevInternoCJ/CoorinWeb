import React from "react";
import { getQueryComplement } from "../../../../../services/mark/orochi/LokiServices";
import { normalizeDateRange } from "../../../../../schemas/formSchemas";
import DescargaInformacion from "../../consultations/information/DescargaInformacion";

const texto = (valor) => String(valor ?? "").toUpperCase();
const fecha = (valor) => String(valor ?? "").split("T")[0];

// Mismo orden del reporte: usuario, fecha, contacto y hora.
const porUsuario = (a, b) => texto(a.Usuario).localeCompare(texto(b.Usuario))
    || fecha(a.Fecha).localeCompare(fecha(b.Fecha))
    || texto(a.Contacto).localeCompare(texto(b.Contacto))
    || String(a.Hora ?? "").localeCompare(String(b.Hora ?? ""));

const consultar = async ({ idCartera, idProducto, desde, hasta, jerarquia }, opciones) => {
    const respuesta = await getQueryComplement({
        idCartera,
        ...normalizeDateRange({ fechaInicio: desde, fechaFin: hasta }),
        jerarquia,
        idProducto: idProducto || null,
    }, opciones);
    // El servicio pide la respuesta como binario.
    const datos = respuesta.data instanceof Blob ? JSON.parse(await respuesta.data.text()) : respuesta.data;
    return Array.isArray(datos) ? datos.sort(porUsuario) : { data: datos };
};

const TabQueryComplement = () => (
    <DescargaInformacion titulo="Consulta complemento" archivo="ConsultaComplemento" consultar={consultar} conConsulta={false} />
);

export default TabQueryComplement;
