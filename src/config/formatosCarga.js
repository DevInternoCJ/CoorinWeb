/**
 * Formatos de las cargas por archivo y reglas que se muestran en «Ver formato».
 * - columnas: nombres y orden; es la lista con la que valida la carga. Si dependen de la cartera o de otro
 *   dato no aparecen aquí: las da la propia carga
 * - obligatoria: true, false o sin definir si solo la revisa NORI
 * - texto: la plantilla la marca como texto para que Excel no altere ceros ni números largos
 * Los ejemplos son ficticios.
 */
const CUENTA = { obligatoria: true, texto: true, regla: "Número de cuenta, como texto.", ejemplo: "0000123456789012" };
const TELEFONO = { regla: "Solo números.", ejemplo: "5500000000" };

export const FORMATOS = {
    gestiones: {
        nombre: "gestiones_complemento",
        columnas: ["Cuenta", "FechaGestion", "HoraGestion", "ClaveEjecutivo", "Contacto", "Comentario", "Telefono", "Sucursal", "Extension", "Duracion"],
        reglas: {
            Cuenta: { ...CUENTA, regla: "Solo números, sin espacios, 16 dígitos como máximo." },
            FechaGestion: { obligatoria: true, regla: "dd/mm/aaaa", ejemplo: "15/01/2026" },
            HoraGestion: { obligatoria: true, regla: "hh:mm, en 24 horas o con am/pm.", ejemplo: "14:30" },
            ClaveEjecutivo: { obligatoria: false, texto: true, regla: "Exactamente 4 caracteres.", ejemplo: "ABCD" },
            Contacto: { obligatoria: false, regla: "Hasta 100 caracteres.", ejemplo: "Titular" },
            Comentario: { obligatoria: false, regla: "Hasta 8,000 caracteres.", ejemplo: "Solicita que le llamen mañana" },
            Telefono: { obligatoria: false, regla: "Exactamente 10 dígitos.", ejemplo: "5500000000" },
            Sucursal: { obligatoria: false, regla: "Hasta 50 caracteres.", ejemplo: "Centro" },
            Extension: { obligatoria: false, texto: true, regla: "4 dígitos.", ejemplo: "0123" },
            Duracion: { obligatoria: false, regla: "hh:mm:ss", ejemplo: "00:05:15" },
        },
        notas: ["Los encabezados deben ser exactamente estos, sin columnas adicionales."],
    },
    vicidial: {
        nombre: "intentos_vicidial",
        columnas: ["last_local_call_time", "last_local_call_time2", "phone_number", "status", "user", "vendor_lead_code"],
        reglas: {
            last_local_call_time: { regla: "Fecha y hora de la llamada." },
            last_local_call_time2: { regla: "Segunda fecha de la llamada. Si el archivo trae 5 columnas, se repite la primera." },
            phone_number: { regla: "Teléfono marcado.", ejemplo: "5500000000" },
            status: { regla: "Estatus de la llamada en Vicidial." },
            user: { regla: "Usuario de Vicidial." },
            vendor_lead_code: { texto: true, regla: "Valor de vendor_lead_code en Vicidial, como texto." },
        },
        notas: ["Las columnas se leen por posición: respeta el orden.", "Si un campo lleva comas, usa Excel en lugar de CSV."],
    },
    metas: {
        nombre: "metas",
        columnas: [
            "Tipo_Personal", "No_Empleado", "Login", "Status", "Nombre_Del_Personal",
            "Num_Telefonico_Celular", "Puesto", "Fecha_De_Ingreso_A_La_Cartera", "Cartera",
            "Segmento_Producto", "Promesas_por_dia", "Gestiones_por_dia", "Direccion",
            "SubDirector", "Gerente", "Coordinador", "Supervisor", "Turno", "Horario",
            "Sucursal", "Comentarios", "Sucursal_", "Calidad", "Promesas", "Cumplimiento",
            "Semana_1_del_1_al_7", "Semana_2_del_8_al_14", "Semana_3_del_15_al_21",
            "Semana_4_del_22_al_31", "Meta_Total",
        ],
        reglas: { Sucursal_: { regla: "Segunda columna de sucursal: conserva el guion bajo." } },
        notas: ["Deben estar los 30 encabezados. El contenido se revisa al cargar.", "Si una fila tiene errores, no se carga ninguna."],
    },
    visitas: {
        nombre: "visitas",
        reglas: {
            Cuenta: CUENTA,
            FechaVisita: { obligatoria: true, regla: "Fecha válida.", ejemplo: "15/01/2026" },
            HoraVisita: { obligatoria: true, regla: "Hora válida.", ejemplo: "14:30" },
            FechaPagoNegociación: { obligatoria: false, regla: "Si la llenas, debe ser una fecha válida.", ejemplo: "20/01/2026" },
        },
        notas: ["La cartera 24 lleva 6 columnas más. Elige la cartera antes de descargar la plantilla.", "Usa Excel (.xlsx o .xls)."],
    },
    eliminarVisitas: {
        nombre: "eliminar_visitas",
        columnas: ["Cuenta", "FechaVisita", "HoraVisita"],
        reglas: {
            Cuenta: CUENTA,
            FechaVisita: { obligatoria: true, regla: "Fecha de la visita que se eliminará.", ejemplo: "15/01/2026" },
            HoraVisita: { obligatoria: true, regla: "Hora de la visita que se eliminará.", ejemplo: "14:30" },
        },
        notas: ["Estas deben ser las tres primeras columnas, con el mismo nombre y orden.", "Usa Excel (.xlsx o .xls)."],
    },
    accionamientos: {
        nombre: "accionamientos",
        reglas: {
            Expediente: { texto: true, regla: "Número de expediente." },
            Mensaje: { regla: "Texto del mensaje enviado." },
            Telefono: TELEFONO,
            CorreoElectrónico: { regla: "Correo al que se envió.", ejemplo: "usuario@ejemplo.com" },
            Asunto: { regla: "Asunto del correo." },
            Hora: { regla: "Hora del accionamiento.", ejemplo: "14:30" },
            TipoMensaje: { regla: "Tipo de mensaje enviado." },
            Resultados: { regla: "Conserva la columna." },
        },
        notas: ["Las columnas cambian según la cartera y el acercamiento. Descarga la plantilla después de elegirlos.", "Las columnas se leen por posición: respeta el orden."],
    },
    campanias: {
        nombre: "filas_campania",
        columnas: ["Cuenta", "Usuario", "Teléfono"],
        reglas: {
            Cuenta: CUENTA,
            Usuario: { obligatoria: false, regla: "Puede ir vacío, pero conserva la columna." },
            Teléfono: { ...TELEFONO, obligatoria: true, regla: "Exactamente 10 dígitos." },
        },
        notas: ["Deben ser exactamente 3 columnas, en este orden."],
    },
    historico: {
        nombre: "historico",
        sinPlantilla: true,
        reglas: { Cuenta: { ...CUENTA, regla: "Una cuenta por fila, en la primera columna." } },
        notas: ["No lleva encabezado: escribe la primera cuenta en la primera fila.", "Puede ser .xlsx, .csv o .txt. En Excel, da formato de texto a la columna antes de capturar las cuentas."],
    },
    // Cargas de Gespa, por ruta.
    definicion: {
        nombre: "definicion_cuentas",
        columnas: ["Cuenta", "Comentario"],
        reglas: { Cuenta: { ...CUENTA, regla: "Como texto. Si tiene más de 16 caracteres, se usan los últimos 16." }, Comentario: { obligatoria: false, regla: "Puede ir vacío.", ejemplo: "Acuerdo con el titular" } },
        notas: ["La plantilla lleva encabezados: deja marcada «La primera fila tiene encabezados»."],
    },
    bloqueo: {
        nombre: "bloqueo_cuentas",
        columnas: ["Cuenta", "Comentario"],
        reglas: { Cuenta: { ...CUENTA, regla: "Como texto, sin repetir y de 19 caracteres como máximo." }, Comentario: { obligatoria: false, regla: "Puede ir vacío.", ejemplo: "Aclaración en proceso" } },
        notas: ["La plantilla lleva encabezados: deja marcada «La primera fila tiene encabezados»."],
    },
    arrepentimientos: {
        nombre: "arrepentimientos",
        reglas: {
            Cuenta: { ...CUENTA, regla: "Como texto. Si tiene más de 16 caracteres, se usan los últimos 16." },
            Teléfono: { ...TELEFONO, obligatoria: true },
            Correo: { obligatoria: true, regla: "De 1 a 50 caracteres.", ejemplo: "usuario@ejemplo.com" },
        },
        notas: ["La primera fila siempre se toma como encabezado."],
    },
    comentarios: {
        nombre: "comentarios",
        columnas: ["Cuenta", "Fecha", "Segundo_insert", "idEjecutivo", "Comentario"],
        reglas: {
            Cuenta: { ...CUENTA, obligatoria: undefined },
            Fecha: { regla: "Fecha del comentario." },
            Segundo_insert: { regla: "Hora del comentario." },
            idEjecutivo: { regla: "Número de ejecutivo.", ejemplo: "12345" },
            Comentario: { regla: "Texto del comentario." },
        },
        notas: ["La primera fila siempre se toma como encabezado.", "Las columnas se leen por posición: respeta el orden."],
    },
};
