import React from "react";
import { gestionEditSchema } from "../../../../../schemas/formSchemas";
import { GetInfoEditManagments, PutEditManagments } from "../../../../../services/mark/orochi/LokiServices";
import EditorComentarios from "./EditorComentarios";

const columnas = (gestion) => ({
    Fecha: gestion.Fecha,
    Hora: gestion.Hora,
    Contacto: gestion.Contacto,
    Situación: gestion.Situación,
    Ejecutivo: gestion.Ejecutivo,
    Comentario: gestion.Comentario,
});

const guardar = async ({ idCartera, idCuenta, registro, fecha, comentario }) => {
    const datos = gestionEditSchema.safeParse({ idCartera, idCuenta, fecha, hora: registro.Hora || "", comentario });
    if (!datos.success) throw new Error(datos.error.issues[0].message);
    const respuesta = await PutEditManagments(datos.data);
    if (respuesta?.registrosAfectados === 0) throw new Error("No se encontró la gestión para guardar el comentario.");
};

const TabEditManagement = () => (
    <EditorComentarios id="editar-gestion" titulo="Editar gestión" nombre="las gestiones" buscarRegistros={GetInfoEditManagments} guardar={guardar} columnas={columnas} />
);

export default TabEditManagement;
