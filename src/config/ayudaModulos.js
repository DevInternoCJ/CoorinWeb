/**
 * Textos del botón de ayuda de los modales. La llave es el título del modal o la que se pase en `ayuda`.
 * - paraQue: qué resuelve el módulo, en una o dos frases
 * - pasos: cómo se usa
 * - requisitos: qué debe tener listo el usuario
 * - efecto: { tipo, texto }; tipo "consulta" (no cambia datos), "modifica" o "elimina"
 */
const SOLO_CONSULTA = { tipo: "consulta", texto: "Solo consulta información: no cambia ningún dato." };

const descarga = (que, conPeriodo = true) => ({
    paraQue: `Descarga en Excel ${que} de las cuentas de una cartera.`,
    pasos: ["Elige la cartera y los demás filtros.", ...(conPeriodo ? ["Indica el período."] : []), "Genera el Excel y no cierres la ventana hasta que termine."],
    efecto: SOLO_CONSULTA,
});

const PASOS_ARCHIVO = ["Abre «Ver formato» y descarga la plantilla.", "Llénala sin cambiar los encabezados ni el orden de las columnas.", "Elige el archivo y revisa la vista previa."];

export const AYUDA_MODULOS = {
    // Consultas del tablero
    "Consulta de cuentas": {
        paraQue: "Arma consultas de cuentas con tus propios filtros, guárdalas para reutilizarlas y descarga el resultado.",
        pasos: ["Elige cartera y producto.", "Agrega los filtros y, si lo necesitas, los campos para agrupar.", "Ejecuta la consulta y revisa el resultado."],
        efecto: { tipo: "modifica", texto: "Consultar no cambia datos. Guardar o eliminar una consulta, o cargar filas a una campaña, sí se aplica." },
    },
    "Consulta generales": {
        paraQue: "Consulta teléfonos, gestiones, negociaciones, seguimientos y chats de una cartera.",
        pasos: ["Elige la cartera y el concepto.", "Agrega los filtros y los campos para agrupar.", "Ejecuta la consulta y revisa el resultado."],
        efecto: { tipo: "modifica", texto: "Consultar no cambia datos. Guardar o eliminar una consulta, o cargar filas a una campaña, sí se aplica." },
    },
    "Carga filas a campaña": {
        paraQue: "Agrega el resultado de tu consulta a las filas de trabajo de una campaña.",
        pasos: ["Elige la campaña de destino.", "Marca los campos que quieres incluir.", "Presiona Cargar."],
        requisitos: ["Una campaña de la misma cartera y producto que la consulta."],
        efecto: { tipo: "modifica", texto: "Agrega filas a la campaña elegida." },
    },
    "Históricos": {
        paraQue: "Consulta la información histórica de una cuenta, o de varias con un archivo.",
        pasos: ["Elige la cartera y si buscarás una cuenta o un archivo.", "Marca los conceptos que necesitas.", "Si lo necesitas, activa el período y presiona Buscar."],
        requisitos: ["El período puede llegar hasta ayer."],
        efecto: SOLO_CONSULTA,
    },
    "Reporte Ejecutivos": {
        paraQue: "Muestra los resultados de los ejecutivos en un período.",
        pasos: ["Elige la cartera y los demás filtros.", "Indica el período y presiona Buscar.", "Descarga el Excel con las columnas visibles."],
        requisitos: ["La fecha final debe ser anterior a hoy."],
        efecto: SOLO_CONSULTA,
    },
    "Día del ejecutivo": {
        paraQue: "Muestra las entradas de un ejecutivo en un día, ordenadas por hora de inicio.",
        pasos: ["Elige el ejecutivo.", "Elige la fecha; el reporte se actualiza solo."],
        requisitos: ["La fecha debe ser anterior a hoy."],
        efecto: SOLO_CONSULTA,
    },
    "Productividad en Línea": {
        paraQue: "Muestra la productividad de los ejecutivos.",
        pasos: ["Elige los filtros.", "Revisa los resultados en la tabla."],
        requisitos: ["El modo Hora necesita un ejecutivo con dependientes."],
        efecto: SOLO_CONSULTA,
    },

    // Ejecutivos
    metas: {
        paraQue: "Consulta y captura las metas diarias de los ejecutivos.",
        pasos: ["Elige al ejecutivo.", "Captura sus metas y su horario.", "Corrige los campos marcados y guarda."],
        requisitos: ["Entre la entrada y la salida debe haber menos de 10 horas."],
        efecto: { tipo: "modifica", texto: "Al guardar se actualizan las metas del ejecutivo." },
    },
    "Validadores": {
        paraQue: "Define qué ejecutivos son validadores de un producto.",
        pasos: ["Elige la cartera y el producto.", "Marca o desmarca a los ejecutivos."],
        requisitos: ["Primero debes elegir un producto."],
        efecto: { tipo: "modifica", texto: "Cambia los validadores del producto elegido." },
    },
    "Encargado": {
        paraQue: "Cambia de encargado a uno o varios ejecutivos.",
        pasos: ["Marca los ejecutivos que quieres mover.", "Elige al nuevo encargado.", "Presiona Cambiar."],
        requisitos: ["Un ejecutivo no puede ser su propio encargado."],
        efecto: { tipo: "modifica", texto: "Cambia la asignación de los ejecutivos marcados." },
    },
    "Catálogos": {
        paraQue: "Consulta los catálogos del sistema y sus valores.",
        pasos: ["Elige un catálogo.", "Revisa sus valores; haz clic en un encabezado para ordenarlos."],
    },
    "Scripts": {
        paraQue: "Crea y edita los guiones de un producto, con campos que se llenan con los datos de la cuenta.",
        pasos: ["Elige la cartera y el producto.", "Elige un script o crea uno nuevo.", "Escribe el texto, inserta los campos y guarda."],
        requisitos: ["Desactiva la vista previa para insertar campos."],
        efecto: { tipo: "modifica", texto: "Guardar o eliminar un script cambia los guiones del producto." },
    },
    "Campos Pantalla": {
        paraQue: "Define qué campos se muestran en pantalla para un producto y con qué nombre.",
        pasos: ["Elige la cartera y el producto.", "Arrastra un campo hasta Alias o Campos.", "Revisa el resultado y guarda."],
        efecto: { tipo: "modifica", texto: "Al guardar se actualizan los campos de pantalla del producto." },
    },

    // Administración
    "Campañas": {
        paraQue: "Crea campañas de trabajo, cárgales cuentas y asígnalas a los ejecutivos.",
        pasos: ["Elige la cartera y el producto.", "Crea una campaña o selecciona una existente.", "Carga sus filas de trabajo y asigna a los ejecutivos."],
        requisitos: ["El nombre de la campaña debe tener entre 6 y 40 caracteres."],
        efecto: { tipo: "elimina", texto: "«Limpiar» quita todas las cuentas de la campaña y «Eliminar» borra la campaña." },
    },
    "Filas de trabajo": {
        paraQue: "Agrega cuentas a una campaña desde un archivo o desde una consulta guardada.",
        pasos: ["Elige si las filas vienen de un archivo o de una consulta.", "Si usas archivo, descarga la plantilla y llénala.", "Revisa las filas y presiona Cargar."],
        efecto: { tipo: "modifica", texto: "Agrega filas a la campaña." },
    },
    "Plantillas de Correo": {
        paraQue: "Crea y edita los correos predefinidos de un producto.",
        pasos: ["Elige la cartera y el producto.", "Elige una plantilla o crea una nueva.", "Escribe el asunto y el mensaje, agrega los campos y guarda."],
        efecto: { tipo: "elimina", texto: "Borrar una plantilla no se puede deshacer." },
    },
    "Frases": {
        paraQue: "Administra las frases guardadas de un producto.",
        pasos: ["Elige la cartera y el producto.", "Elige si vas a agregar una frase o a ver la lista.", "Escribe o edita la frase y guarda."],
        efecto: { tipo: "modifica", texto: "Los cambios se aplican a las frases del producto." },
    },

    // Consulta > Información
    "Ofrecimientos": descarga("los ofrecimientos"),
    "Pagos": descarga("los pagos"),
    "Pagos Reportados": descarga("los pagos reportados"),
    "Búsquedas": descarga("las búsquedas"),
    "Domicilios": descarga("los domicilios", false),
    "Correos": descarga("los correos", false),
    "Comentarios": descarga("los comentarios"),
    "VGP": { ...descarga("la información de VGP"), requisitos: ["Se requiere jerarquía 2 o superior."] },
    "Datos Erróneos": {
        paraQue: "Consulta los datos marcados como erróneos en una cartera.",
        pasos: ["Elige la cartera y el tipo de dato.", "Indica el período y consulta.", "Descarga el resultado en Excel si lo necesitas."],
        efecto: SOLO_CONSULTA,
    },
    "Lista Negra": {
        paraQue: "Verifica si un dato de contacto está en la lista negra.",
        pasos: ["Elige la cartera y el tipo de dato.", "Escribe el dato completo y consulta."],
        requisitos: ["Los teléfonos llevan de 10 a 15 dígitos."],
        efecto: SOLO_CONSULTA,
    },
    "Arrepentimientos": {
        paraQue: "Consulta los arrepentimientos registrados en una cuenta.",
        pasos: ["Elige la cartera.", "Escribe el número de cuenta y consulta."],
        efecto: SOLO_CONSULTA,
    },

    // Procesos > Gespa
    "gespa:comentarios": {
        paraQue: "Agrega comentarios a una cuenta, o a muchas con un archivo.",
        pasos: ["Elige si lo harás por cuenta o por archivo.", "Elige la cartera y captura los datos, o carga la plantilla llena.", "Revisa y guarda."],
        efecto: { tipo: "modifica", texto: "Inserta comentarios en las cuentas. Si el archivo tiene rechazados, se descargan en Excel." },
    },
    "gespa:definicion": {
        paraQue: "Asigna una situación a una cuenta, o a muchas con un archivo.",
        pasos: ["Elige si lo harás por cuenta o por archivo.", "Busca la cuenta o carga la plantilla llena.", "Elige la situación y confirma."],
        efecto: { tipo: "modifica", texto: "Cambia la situación de las cuentas." },
    },
    "gespa:arrepentimientos": {
        paraQue: "Revierte un registro de la cuenta, como un teléfono, un correo o una negociación.",
        pasos: ["Elige si lo harás por cuenta o por archivo.", "Elige el concepto y busca la cuenta, o carga la plantilla llena.", "Elige el registro y confirma."],
        requisitos: ["Por archivo solo se admiten teléfonos y correos."],
        efecto: { tipo: "elimina", texto: "Según el concepto, puede cancelar una negociación o eliminar un cargo en línea." },
    },
    "gespa:bloqueo-cuentas": {
        paraQue: "Marca cuentas como no gestionables, o las vuelve a habilitar.",
        pasos: ["Elige si lo harás por cuenta o por archivo.", "Busca la cuenta o carga la plantilla llena.", "Elige bloquear o desbloquear y confirma."],
        efecto: { tipo: "modifica", texto: "Una cuenta bloqueada queda como No Gestionable. Puedes desbloquearla desde aquí." },
    },
    "gespa:cargos-en-linea": {
        paraQue: "Autoriza, rechaza o corrige los cargos en línea de una cartera.",
        pasos: ["Elige la cartera y la acción.", "Elige un cargo de la lista.", "Captura la autorización o el motivo de rechazo y confirma."],
        requisitos: ["El número de autorización lleva de 3 a 9 letras o dígitos."],
        efecto: { tipo: "modifica", texto: "Cambia el estado del cargo elegido." },
    },
    "gespa:estados-cuenta": {
        paraQue: "Consulta las solicitudes de estados de cuenta y marca las que ya se enviaron.",
        pasos: ["Elige la cartera y el período.", "Selecciona las solicitudes pendientes.", "Márcalas como enviadas."],
        efecto: { tipo: "modifica", texto: "Solo cambia el estado de la solicitud: no envía el estado de cuenta." },
    },
    "gespa:sucursales": {
        paraQue: "El cambio de sucursal todavía no está disponible en la web.",
        pasos: ["Por ahora, realiza este proceso desde Coorin de escritorio."],
    },

    // Procesos > Visitas
    "Consulta Visitas": {
        paraQue: "Descarga las visitas registradas de una cartera.",
        pasos: ["Elige la cartera y la consulta.", "Indica el período y genera el resultado."],
        efecto: SOLO_CONSULTA,
    },
    "Captura Visitas": {
        paraQue: "Registra una visita domiciliaria de una cuenta.",
        pasos: ["Busca la cuenta y elige el domicilio visitado.", "Captura los datos de la visita en cada sección.", "Guarda la visita."],
        requisitos: ["La fecha no puede ser posterior a hoy y la hora debe estar entre las 7 y las 22 horas."],
        efecto: { tipo: "modifica", texto: "Agrega una visita a la cuenta." },
    },
    "Carga de Visitas": {
        paraQue: "Registra muchas visitas a la vez desde un archivo de Excel.",
        pasos: ["Elige la cartera: de ella dependen las columnas.", ...PASOS_ARCHIVO, "Presiona Cargar."],
        requisitos: ["Todas las filas deben llevar fecha y hora de visita."],
        efecto: { tipo: "modifica", texto: "Agrega las visitas a las cuentas. Las rechazadas se descargan en Excel." },
    },
    "Corrección de Visitas": {
        paraQue: "Corrige un dato de una visita ya registrada.",
        pasos: ["Busca la cuenta.", "Elige la visita y el dato que quieres corregir.", "Captura el cambio y confirma."],
        efecto: { tipo: "modifica", texto: "Cambia la visita elegida." },
    },
    "Eliminación de Visitas": {
        paraQue: "Borra las visitas indicadas en un archivo de Excel.",
        pasos: ["Elige la cartera.", ...PASOS_ARCHIVO, "Confirma la cartera y el total de registros."],
        requisitos: ["El archivo debe iniciar con las columnas Cuenta, FechaVisita y HoraVisita."],
        efecto: { tipo: "elimina", texto: "Se procesa todo el archivo, aunque la vista previa muestre solo una parte. Desde esta pantalla no se puede deshacer." },
    },

    // Procesos > Accionamientos
    "accionamientos:Informe": {
        paraQue: "Consulta los accionamientos realizados en un período.",
        pasos: ["Elige los filtros y el tipo de informe.", "Presiona Generar informe."],
        requisitos: ["El detalle lista cada accionamiento; los otros tipos muestran totales."],
        efecto: SOLO_CONSULTA,
    },
    "accionamientos:Carga": {
        paraQue: "Registra desde un archivo los accionamientos realizados, como SMS, correos o WhatsApp.",
        pasos: ["Elige la cartera y el acercamiento: de ellos dependen las columnas.", ...PASOS_ARCHIVO, "Completa la fecha y los datos del paquete, y carga."],
        efecto: { tipo: "modifica", texto: "Registra los accionamientos en las cuentas. Los rechazados se muestran para que los corrijas." },
    },
    "accionamientos:Captura Carteo": {
        paraQue: "Registra las cartas devueltas, una por una o por archivo.",
        pasos: ["Elige si capturarás una cuenta o un archivo.", "Busca la cuenta o elige el archivo.", "Completa los datos y guarda."],
        requisitos: ["El archivo lleva encabezados y 9 columnas, en el orden del formato de carteo."],
        efecto: { tipo: "modifica", texto: "Registra el carteo devuelto en las cuentas." },
    },
    "accionamientos:Consulta Carteo": {
        paraQue: "Consulta las cartas devueltas en un período.",
        pasos: ["Elige la cartera y el período.", "Presiona Consultar.", "Descarga el resultado en Excel si lo necesitas."],
        efecto: SOLO_CONSULTA,
    },

    // Procesos > Gestiones
    "gestiones:Carga Complemento": {
        paraQue: "Agrega gestiones a complemento desde un archivo.",
        pasos: ["Elige la cartera.", ...PASOS_ARCHIVO, "Corrige los errores que se indiquen y carga."],
        efecto: { tipo: "modifica", texto: "Inserta las gestiones válidas. Las rechazadas se descargan en Excel: corrige y vuelve a subir solo esas." },
    },
    "gestiones:Consulta Complemento": descarga("las gestiones de complemento"),
    "gestiones:Editar Gestión": {
        paraQue: "Corrige el comentario de una gestión.",
        pasos: ["Busca la cuenta.", "Elige la gestión de la lista.", "Corrige el comentario y guarda."],
        efecto: { tipo: "modifica", texto: "Reemplaza el comentario de la gestión elegida." },
    },
    "gestiones:Editar Comentarios": {
        paraQue: "Corrige un comentario de una cuenta.",
        pasos: ["Busca la cuenta.", "Elige el comentario de la lista.", "Corrígelo y guarda."],
        efecto: { tipo: "modifica", texto: "Reemplaza el comentario elegido." },
    },
    "gestiones:Carga Intentos Vicidial": {
        paraQue: "Carga los intentos de llamada exportados de Vicidial.",
        pasos: ["Elige la cartera.", ...PASOS_ARCHIVO, "Presiona Cargar intentos."],
        efecto: { tipo: "modifica", texto: "Registra los intentos de llamada en la cartera." },
    },

    "Supervisor": {
        paraQue: "Reparte cuentas entre los supervisores para que las revisen y consulta el resultado.",
        pasos: ["Para asignar, elige la cartera, la consulta y los supervisores.", "Indica cuántas cuentas recibirá cada uno.", "Para ver el avance, cambia a Consultar y elige el período."],
        requisitos: ["Las cuentas se eligen al azar. Se omiten las revisadas en los últimos 30 días y las asignadas hoy."],
        efecto: { tipo: "modifica", texto: "Si un supervisor ya tiene cuentas asignadas hoy, se reemplazan." },
    },
    "Carga de metas": {
        paraQue: "Carga las metas del personal desde un archivo de Excel.",
        pasos: ["Elige la fecha de las metas.", ...PASOS_ARCHIVO, "Confirma la carga."],
        requisitos: ["Archivo .xlsx de 10 MB como máximo."],
        efecto: { tipo: "modifica", texto: "Si ya hay metas de ese mes, se reemplazan por las del archivo. Si una fila tiene errores, no se carga ninguna." },
    },

    // Reportes
    "Productividad": {
        paraQue: "Genera un Excel con el detalle de productividad de un período.",
        pasos: ["Elige la cartera y el período.", "Genera el Excel."],
        efecto: SOLO_CONSULTA,
    },
    "Reportes al Cliente": {
        paraQue: "Genera los reportes definidos para cada cliente.",
        pasos: ["Elige el reporte.", "Completa los filtros que pide.", "Descarga el Excel."],
        efecto: SOLO_CONSULTA,
    },
    // "Calidad": {
    //     paraQue: "Consulta los monitoreos de calidad y descárgalos en Excel.",
    //     pasos: ["Revisa los monitoreos.", "Descarga el reporte."],
    //     efecto: SOLO_CONSULTA,
    // },
    // "Auditoría": {
    //     paraQue: "Consulta los movimientos y las gestiones de las cuentas.",
    //     pasos: ["Elige cartera, producto y período.", "Ejecuta la consulta y recorre las páginas.", "Exporta el resultado si lo necesitas."],
    //     efecto: SOLO_CONSULTA,
    // },
};

// Mismo módulo con otro título.
AYUDA_MODULOS["Definir cuenta"] = AYUDA_MODULOS["gespa:definicion"];

export const ayudaDe = (clave) => (typeof clave === "string" && Object.hasOwn(AYUDA_MODULOS, clave) ? AYUDA_MODULOS[clave] : null);
