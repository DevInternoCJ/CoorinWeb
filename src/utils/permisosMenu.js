// Reglas de visibilidad del menú legacy (frmMenu.cs, frmMenú_Shown).
// Solo ocultan opciones en pantalla: la autorización real le toca al backend.

const AREAS_AUDITORIA = ["1201", "1202", "1206", "1207", "1210"];
const EJECUTIVOS_EDICION_AMEX = ["11106", "13896", "11326", "19987", "13757", "28916", "18364"];

const texto = (valor) => (valor === null || valor === undefined ? "" : String(valor).trim());

export const obtenerPermisosMenu = (user, { carteraConComplemento = false, complementoHabilitado = false } = {}) => {
    const esJerarquia1 = texto(user?.Jerarquía ?? user?.jerarquia) === "1";
    const idCartera = texto(user?.idCartera);
    const idEjecutivo = texto(user?.idEjecutivo);

    // Amex: solo ciertos ejecutivos corrigen. Cartera 5: el legacy lo oculta a todos.
    const edicionBloqueada =
        idCartera === "5" || (idCartera === "1" && !EJECUTIVOS_EDICION_AMEX.includes(idEjecutivo));

    // MuestraComplemento: las carteras con Complemento ocultan estas opciones hasta habilitarlo.
    const ocultoPorComplemento = carteraConComplemento && !complementoHabilitado;

    return {
        informacion: !esJerarquia1,
        visitas: !esJerarquia1,
        gestiones: !esJerarquia1 && !ocultoPorComplemento,
        cargosEnLinea: !esJerarquia1,
        accionamientos: !esJerarquia1,
        reportesCliente: !esJerarquia1,
        reporteProductividad: !esJerarquia1,
        corregirVisitas: !edicionBloqueada && !ocultoPorComplemento,
        editarGestion: !edicionBloqueada,
        editarComentarios: !edicionBloqueada,
        carteraConComplemento,
        complementoHabilitado,
        auditoria: AREAS_AUDITORIA.includes(texto(user?.idArea ?? user?.idÁrea)),
    };
};

// Llave: id compuesto del menú lateral (padre_hijo), el mismo que recibe onMenuClick.
const PERMISO_POR_MENU = {
    "1BB": "informacion",
    "2CC": "visitas",
    "2CC_4CCC": "corregirVisitas",
    "4CC": "accionamientos",
    "5CC": "gestiones",
    "1DD": "reporteProductividad",
    "2DD": "reportesCliente",
    "4DD": "auditoria",
};

export const filtrarSubMenus = (subMenus = [], permisos, idPadre = "") =>
    subMenus.flatMap((item) => {
        const permiso = PERMISO_POR_MENU[idPadre ? `${idPadre}_${item.id}` : item.id];
        if (permiso && !permisos[permiso]) return [];
        return [item.subMenus2 ? { ...item, subMenus2: filtrarSubMenus(item.subMenus2, permisos, item.id) } : item];
    });
