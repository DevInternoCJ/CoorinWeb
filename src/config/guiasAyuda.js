/**
 * Módulos del centro de ayuda, en el orden en que se muestran.
 * - clave: llave de `ayudaModulos.js`
 * - menu: id de la barra lateral (`indiceMenus.js`); sin él, el módulo se abre desde el tablero
 * - parte: pestaña que no se abre directo; debe coincidir con `CONTIENE` de `indiceMenus.js`
 */
export const TABLERO = "Tablero";

export const GUIAS = [
    { clave: "Consulta de cuentas", titulo: "Consulta de cuentas" },
    { clave: "Consulta generales", titulo: "Consulta generales" },
    { clave: "Carga filas a campaña", titulo: "Cargar una consulta a una campaña" },
    { clave: "Históricos", titulo: "Históricos" },
    { clave: "Reporte Ejecutivos", titulo: "Reporte de ejecutivos" },
    { clave: "Día del ejecutivo", titulo: "Día del ejecutivo" },
    { clave: "Productividad en Línea", titulo: "Productividad en línea" },
    { clave: "Validadores", titulo: "Validadores" },
    { clave: "Encargado", titulo: "Encargado" },
    { clave: "Catálogos", titulo: "Catálogos" },
    { clave: "Scripts", titulo: "Scripts" },
    { clave: "Campos Pantalla", titulo: "Campos de pantalla" },

    { clave: "Campañas", titulo: "Campañas", menu: "1AA" },
    { clave: "Filas de trabajo", titulo: "Filas de trabajo", menu: "1AA" },
    { clave: "Plantillas de Correo", titulo: "Plantillas de correo", menu: "2AA_2AAA" },
    { clave: "Frases", titulo: "Frases", menu: "2AA_3AAA" },

    { clave: "Pagos", titulo: "Pagos", menu: "1BB:pagos" },
    { clave: "Pagos Reportados", titulo: "Pagos reportados", menu: "1BB:reportados" },
    { clave: "Datos Erróneos", titulo: "Datos erróneos", menu: "1BB:erroneos" },
    { clave: "Domicilios", titulo: "Domicilios", menu: "1BB:domicilios" },
    { clave: "Correos", titulo: "Correos", menu: "1BB:correos" },
    { clave: "Búsquedas", titulo: "Búsquedas", menu: "1BB:busquedas" },
    { clave: "Ofrecimientos", titulo: "Ofrecimientos", menu: "1BB:ofrecimientos" },
    { clave: "Comentarios", titulo: "Consulta de comentarios", menu: "1BB:comentarios" },
    { clave: "VGP", titulo: "VGP", menu: "1BB", parte: "VGP" },
    { clave: "Lista Negra", titulo: "Lista negra", menu: "2BB" },
    { clave: "Arrepentimientos", titulo: "Consulta de arrepentimientos", menu: "3BB" },

    { clave: "gespa:comentarios", titulo: "Agregar comentarios", menu: "1CC_1CCC" },
    { clave: "gespa:definicion", titulo: "Definir cuentas", menu: "1CC_2CC2" },
    { clave: "gespa:arrepentimientos", titulo: "Registrar arrepentimientos", menu: "1CC_2CCC", parte: "Arrepentimientos" },
    { clave: "gespa:bloqueo-cuentas", titulo: "Bloqueo de cuentas", menu: "1CC_4CCC" },
    { clave: "gespa:cargos-en-linea", titulo: "Cargos en línea", menu: "1CC_6CCC" },
    { clave: "gespa:estados-cuenta", titulo: "Estados de cuenta", menu: "1CC_7CCC" },
    { clave: "gespa:sucursales", titulo: "Sucursales", menu: "1CC_5CCC" },
    { clave: "Consulta Visitas", titulo: "Consulta de visitas", menu: "2CC_1CCC" },
    { clave: "Captura Visitas", titulo: "Captura de visitas", menu: "2CC_2CCC" },
    { clave: "Carga de Visitas", titulo: "Carga de visitas", menu: "2CC_3CCC" },
    { clave: "Corrección de Visitas", titulo: "Corregir visitas", menu: "2CC_4CCC" },
    { clave: "Eliminación de Visitas", titulo: "Eliminar visitas", menu: "2CC_5CCC" },
    { clave: "accionamientos:Informe", titulo: "Informe de accionamientos", menu: "4CC_1CCC" },
    { clave: "accionamientos:Carga", titulo: "Carga de accionamientos", menu: "4CC_2CCC" },
    { clave: "accionamientos:Captura Carteo", titulo: "Captura de carteo", menu: "4CC_3CCC_1CCCC" },
    { clave: "accionamientos:Consulta Carteo", titulo: "Consulta de carteo", menu: "4CC_3CCC_2CCCC" },
    { clave: "gestiones:Carga Complemento", titulo: "Carga de complemento", menu: "5CC", parte: "Carga complemento" },
    { clave: "gestiones:Consulta Complemento", titulo: "Consulta de complemento", menu: "5CC", parte: "Consulta complemento" },
    { clave: "gestiones:Editar Gestión", titulo: "Editar gestión", menu: "5CC", parte: "Editar gestión" },
    { clave: "gestiones:Editar Comentarios", titulo: "Editar comentarios", menu: "5CC", parte: "Editar comentarios" },
    { clave: "gestiones:Carga Intentos Vicidial", titulo: "Carga de intentos Vicidial", menu: "5CC", parte: "Intentos Vicidial" },
    { clave: "Supervisor", titulo: "Supervisor", menu: "6CC" },
    { clave: "metas", titulo: "Metas", menu: "13CC" },
    { clave: "Carga de metas", titulo: "Carga de metas", menu: "14CC" },

    { clave: "Productividad", titulo: "Reporte de productividad", menu: "1DD" },
    { clave: "Reportes al Cliente", titulo: "Reportes al cliente", menu: "2DD" },
];

/**
 * Archivos de carga. Las columnas viven en `formatosCarga.js`.
 * - columnas: solo si el formato tiene más de una versión
 * - depende: qué elegir en el módulo antes de descargar, si las columnas no son fijas
 */
export const PLANTILLAS = [
    { formato: "gestiones", titulo: "Gestiones de complemento", guia: "gestiones:Carga Complemento" },
    { formato: "vicidial", titulo: "Intentos Vicidial", guia: "gestiones:Carga Intentos Vicidial" },
    { formato: "visitas", titulo: "Visitas", guia: "Carga de Visitas", depende: "Las columnas dependen de la cartera. Elígela en el módulo y descarga ahí la plantilla." },
    { formato: "eliminarVisitas", titulo: "Eliminar visitas", guia: "Eliminación de Visitas" },
    { formato: "accionamientos", titulo: "Accionamientos", guia: "accionamientos:Carga", depende: "Las columnas dependen de la cartera y del acercamiento. Elígelos en el módulo y descarga ahí la plantilla." },
    { formato: "metas", titulo: "Metas", guia: "Carga de metas" },
    { formato: "campanias", titulo: "Filas de campaña", guia: "Filas de trabajo" },
    { formato: "definicion", titulo: "Definición de cuentas", guia: "gespa:definicion" },
    { formato: "bloqueo", titulo: "Bloqueo de cuentas", guia: "gespa:bloqueo-cuentas" },
    { formato: "arrepentimientos", titulo: "Arrepentimientos de teléfonos", guia: "gespa:arrepentimientos", columnas: ["Cuenta", "Teléfono"] },
    { formato: "arrepentimientos", titulo: "Arrepentimientos de correos", guia: "gespa:arrepentimientos", columnas: ["Cuenta", "Correo"] },
    { formato: "comentarios", titulo: "Comentarios", guia: "gespa:comentarios" },
];
