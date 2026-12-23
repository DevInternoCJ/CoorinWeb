import React from "react";
import { GetInfoEditComments, PutEditComments } from "../../../../../services/mark/orochi/LokiServices";
import EditorComentarios from "./EditorComentarios";

const columnas = (comentario) => ({
    Fecha: comentario.Fecha,
    Hora: comentario.Hora,
    Ejecutivo: comentario.NombreEjecutivo,
    Clave: comentario.ClaveEjecutivo,
    Cuenta: comentario.Cuenta,
    Cartera: comentario.Cartera,
    Comentario: comentario.Comentario,
});

const buscar = ({ idCartera, idCuenta }) => GetInfoEditComments({ idCartera, cuenta: idCuenta });

// Legacy (EditarComentario): solo cambia el texto; la fecha del comentario se conserva.
const guardar = ({ idCartera, idCuenta, registro, fecha, comentario }) => PutEditComments({
    comentario,
    idCuenta,
    idCartera,
    fechaOriginal: fecha,
    segundoInsert: registro.Hora || "",
    fechaNueva: fecha,
});

const TabEditComment = () => (
    <EditorComentarios id="editar-comentario" titulo="Editar comentarios" nombre="los comentarios" buscarRegistros={buscar} guardar={guardar} columnas={columnas} conFecha />
);

export default TabEditComment;
