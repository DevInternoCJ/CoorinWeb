// Índice del buscador de la barra lateral: menús visibles y secciones que el tablero abre directo.

/** Minúsculas y sin acentos, conservando la longitud para poder resaltar la coincidencia. */
export const normalizarTexto = (valor) =>
    String(valor ?? "").normalize("NFC").replace(/[\s\S]/g, (letra) => letra.normalize("NFD")[0]).toLowerCase();

// Secciones que viven dentro de otra ventana. `id` y `opcion` son los que entiende handleSidebarMenuClick:
// los "1BB:…" no están en su mapa de ids, así que se abren por `opcion`.
const SECCIONES_DIRECTAS = {
    "1BB": [
        { id: "1BB:pagos", titulo: "Pagos", opcion: "Pagos" },
        { id: "1BB:reportados", titulo: "Pagos reportados", opcion: "Pagos Reportados" },
        { id: "1BB:erroneos", titulo: "Datos erróneos", opcion: "Datos Erroneos" },
        { id: "1BB:domicilios", titulo: "Domicilios", opcion: "Domicilios" },
        { id: "1BB:correos", titulo: "Correos", opcion: "Correos" },
        { id: "1BB:busquedas", titulo: "Búsquedas", opcion: "Búsquedas" },
        { id: "1BB:ofrecimientos", titulo: "Ofrecimientos", opcion: "Ofrecimientos" },
        { id: "1BB:comentarios", titulo: "Comentarios", opcion: "Comentarios" },
    ],
    "1CC_2CCC": [
        { id: "1CC_2CC2", titulo: "Definición" },
        { id: "1CC_4CCC", titulo: "Bloqueo de cuentas" },
        { id: "1CC_6CCC", titulo: "Cargos en línea", permiso: "cargosEnLinea" },
        { id: "1CC_7CCC", titulo: "Estados de cuenta" },
        { id: "1CC_5CCC", titulo: "Sucursales" },
    ],
    "4CC": [
        { id: "4CC_1CCC", titulo: "Informe de accionamientos" },
        { id: "4CC_2CCC", titulo: "Carga de accionamientos" },
        { id: "4CC_3CCC_1CCCC", titulo: "Captura carteo" },
        { id: "4CC_3CCC_2CCCC", titulo: "Consulta carteo" },
    ],
};

// Pestañas que no se abren solas: al buscarlas aparece el menú que las contiene.
const CONTIENE = {
    "1BB": [{ titulo: "VGP" }],
    "1CC_2CCC": [{ titulo: "Arrepentimientos" }],
    "5CC": [
        { titulo: "Carga complemento" },
        { titulo: "Consulta complemento" },
        { titulo: "Editar gestión", permiso: "editarGestion" },
        { titulo: "Editar comentarios", permiso: "editarComentarios" },
        { titulo: "Intentos Vicidial" },
    ],
};

const permitido = (permisos) => (item) => !item.permiso || permisos[item.permiso];
const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** `secciones`: [{ titulo, subMenus }] ya filtradas por permisos. */
export const crearIndiceMenus = (secciones, permisos) =>
    secciones.flatMap(({ titulo: seccion, subMenus }) => {
        const recorrer = (items, idPadre, ruta) =>
            items.flatMap((item) => {
                const id = idPadre ? `${idPadre}_${item.id}` : item.id;
                const titulo = capitalizar(item.title);
                if (item.subMenus2) return recorrer(item.subMenus2, item.id, [...ruta, titulo]);
                return [
                    {
                        id,
                        titulo,
                        opcion: item.title,
                        icono: item.icon,
                        ruta,
                        contiene: (CONTIENE[id] ?? []).filter(permitido(permisos)).map((parte) => parte.titulo),
                    },
                    ...(SECCIONES_DIRECTAS[id] ?? []).filter(permitido(permisos)).map((parte) => ({
                        id: parte.id,
                        titulo: parte.titulo,
                        opcion: parte.opcion ?? parte.titulo,
                        icono: item.icon,
                        ruta: [...ruta, titulo],
                        contiene: [],
                    })),
                ];
            });
        return recorrer(subMenus, "", [seccion]);
    });

/** Cada palabra debe aparecer en el título, la ruta o el contenido. Primero lo que coincide por título. */
export const buscarMenus = (indice, consulta) => {
    const palabras = normalizarTexto(consulta).split(/\s+/).filter(Boolean);
    if (!palabras.length) return [];
    const frase = palabras.join(" ");

    return indice
        .flatMap((menu, orden) => {
            const titulo = normalizarTexto(menu.titulo);
            const ruta = normalizarTexto(menu.ruta.join(" "));
            const parte = menu.contiene.find((texto) => palabras.every((p) => normalizarTexto(texto).includes(p)));
            if (!parte && !palabras.every((p) => titulo.includes(p) || ruta.includes(p))) return [];

            let peso = 4;
            if (titulo.startsWith(frase)) peso = 0;
            else if (titulo.includes(` ${frase}`)) peso = 1;
            else if (palabras.some((p) => titulo.includes(p))) peso = 2;
            else if (parte) peso = 3;
            return [{ ...menu, parte: peso >= 3 ? parte : undefined, peso, orden }];
        })
        .sort((a, b) => a.peso - b.peso || a.orden - b.orden);
};
