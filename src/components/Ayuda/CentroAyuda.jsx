import React, { useEffect, useMemo, useState } from "react";
import { BookOpenIcon, ChevronDownIcon, MagnifyingGlassIcon, MapIcon, QuestionMarkCircleIcon, SparklesIcon, TableCellsIcon } from "@heroicons/react/24/outline";
import { AYUDA_MODULOS } from "../../config/ayudaModulos";
import { FORMATOS } from "../../config/formatosCarga";
import { GLOSARIO } from "../../config/glosario";
import { GUIAS, PLANTILLAS, TABLERO } from "../../config/guiasAyuda";
import { NOVEDADES } from "../../config/novedades";
import { usePreferenciasStore } from "../../contextGlobal/preferenciasStore";
import useIndiceMenus from "../../hooks/useIndiceMenus";
import { normalizarTexto } from "../../views/dashboard/sideBar/indiceMenus";
import FormatoArchivo from "../CargaArchivo/FormatoArchivo";
import GlobalModal from "../Modal/GlobalModal";
import ModalTabs from "../Modal/ModalTabs";
import { modalButton } from "../Modal/modalStyles";
import ContenidoAyuda from "./ContenidoAyuda";

const TABS = [
    { key: "Guías", icon: <BookOpenIcon /> },
    { key: "Plantillas", icon: <TableCellsIcon /> },
    { key: "Glosario", icon: <MagnifyingGlassIcon /> },
    { key: "Novedades", icon: <SparklesIcon /> },
];
const tarjeta = "rounded-lg border border-border bg-surface";

/** Las guías que el usuario puede abrir, con su menú y su ruta. */
const guiasDisponibles = (indice) => GUIAS.flatMap((guia) => {
    const ayuda = AYUDA_MODULOS[guia.clave];
    if (!guia.menu) return [{ ...guia, ayuda, seccion: TABLERO, ruta: "Se abre desde el tablero" }];
    const menu = indice.find(({ id }) => id === guia.menu);
    if (!menu || (guia.parte && !menu.contiene.includes(guia.parte))) return [];
    return [{ ...guia, ayuda, destino: menu, seccion: menu.ruta[0], ruta: [...menu.ruta, menu.titulo, guia.parte].filter(Boolean).join(" › ") }];
});

const Guias = ({ guias, onAbrir }) => {
    const secciones = [...new Set(guias.map(({ seccion }) => seccion))];
    return secciones.map((seccion) => (
        <section key={seccion} className="space-y-2">
            <h3 className="text-sm font-semibold text-jerarquia3">{seccion}</h3>
            {guias.filter((guia) => guia.seccion === seccion).map(({ clave, titulo, ruta, ayuda, destino }) => (
                <details key={clave} className={`group ${tarjeta}`}>
                    <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2 [&::-webkit-details-marker]:hidden">
                        <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-foreground">{titulo}</span>
                            <span className="block text-xs text-muted-foreground">{ruta}</span>
                        </span>
                        <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                    </summary>
                    <div className="space-y-4 border-t border-border p-3">
                        <ContenidoAyuda {...ayuda} />
                        {destino && <button type="button" onClick={() => onAbrir(destino)} className={modalButton.secondary}>Abrir módulo</button>}
                    </div>
                </details>
            ))}
        </section>
    ));
};

const Plantillas = ({ plantillas, onAbrir }) => (
    <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {plantillas.map(({ formato, titulo, columnas, depende, destino }) => (
            <li key={titulo} className={`${tarjeta} space-y-1 p-3`}>
                <p className="text-sm font-medium text-foreground">{titulo}</p>
                {depende ? (
                    <>
                        <p className="text-xs text-muted-foreground">{depende}</p>
                        <button type="button" onClick={() => onAbrir(destino)} className="min-h-8 rounded text-xs font-semibold text-jerarquia3 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2">Abrir módulo</button>
                    </>
                ) : <FormatoArchivo formato={formato} columnas={columnas} />}
            </li>
        ))}
    </ul>
);

const Glosario = ({ terminos }) => (
    <dl className={`${tarjeta} divide-y divide-border`}>
        {terminos.map(({ termino, definicion }) => (
            <div key={termino} className="grid gap-x-4 gap-y-0.5 p-3 text-sm sm:grid-cols-[11rem_minmax(0,1fr)]">
                <dt className="font-semibold text-foreground">{termino}</dt>
                <dd className="text-foreground">{definicion}</dd>
            </div>
        ))}
    </dl>
);

const Novedades = ({ novedades }) => (
    <ol className="space-y-2">
        {novedades.map(({ id, fecha, titulo, cambios }) => (
            <li key={id} className={`${tarjeta} p-3 text-sm text-foreground`}>
                <h3 className="font-semibold">{titulo}</h3>
                <p className="text-xs text-muted-foreground">{fecha}</p>
                <ul className="mt-2 list-disc space-y-1 ps-5">{cambios.map((cambio) => <li key={cambio}>{cambio}</li>)}</ul>
            </li>
        ))}
    </ol>
);

/**
 * Centro de ayuda: guías, plantillas, glosario y novedades con un solo buscador.
 * @param {(id: string, opcion: string) => void} onAbrirMenu
 * @param {() => void} onRecorrido - repite el recorrido inicial
 */
const CentroAyuda = ({ onClose, onAbrirMenu, onRecorrido }) => {
    const indice = useIndiceMenus();
    const [tab, setTab] = useState(0);
    const [busqueda, setBusqueda] = useState("");
    const marcarNovedades = usePreferenciasStore((state) => state.marcarNovedades);

    useEffect(() => { if (tab === 3) marcarNovedades(NOVEDADES[0].id); }, [tab, marcarNovedades]);

    const contenido = useMemo(() => {
        const guias = guiasDisponibles(indice);
        const palabras = normalizarTexto(busqueda).split(/\s+/).filter(Boolean);
        const coincide = (...textos) => {
            const texto = normalizarTexto(textos.flat().filter(Boolean).join(" "));
            return palabras.every((palabra) => texto.includes(palabra));
        };
        const enTitulo = ({ titulo }) => palabras.every((palabra) => normalizarTexto(titulo).includes(palabra));
        return {
            guias: guias
                .filter(({ clave, titulo, ruta, ayuda }) => coincide(clave, titulo, ruta, ayuda.paraQue, ayuda.pasos, ayuda.requisitos, ayuda.efecto?.texto))
                .sort((a, b) => (palabras.length ? enTitulo(b) - enTitulo(a) : 0)),
            plantillas: PLANTILLAS.flatMap((plantilla) => {
                const guia = guias.find(({ clave }) => clave === plantilla.guia);
                const columnas = plantilla.columnas ?? FORMATOS[plantilla.formato].columnas;
                return guia && coincide("plantilla formato archivo", plantilla.titulo, columnas) ? [{ ...plantilla, columnas, destino: guia.destino }] : [];
            }),
            terminos: GLOSARIO.filter(({ termino, definicion }) => coincide(termino, definicion)),
            novedades: NOVEDADES.filter(({ titulo, cambios }) => coincide(titulo, cambios)),
        };
    }, [indice, busqueda]);

    const buscando = busqueda.trim() !== "";
    const abrir = (menu) => onAbrirMenu(menu.id, menu.opcion);
    const partes = [
        { titulo: "Guías", total: contenido.guias.length, vista: <div className="space-y-5"><Guias guias={contenido.guias} onAbrir={abrir} /></div> },
        { titulo: "Plantillas", total: contenido.plantillas.length, vista: <Plantillas plantillas={contenido.plantillas} onAbrir={abrir} /> },
        { titulo: "Glosario", total: contenido.terminos.length, vista: <Glosario terminos={contenido.terminos} /> },
        { titulo: "Novedades", total: contenido.novedades.length, vista: <Novedades novedades={contenido.novedades} /> },
    ];
    const encontradas = partes.filter(({ total }) => total > 0);
    const total = partes.reduce((suma, parte) => suma + parte.total, 0);

    return (
        <GlobalModal
            isOpen
            onClose={onClose}
            title="Centro de ayuda"
            icon={QuestionMarkCircleIcon}
            size="lg"
            footer={(
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                    <button type="button" onClick={onRecorrido} className={modalButton.secondary}>
                        <MapIcon className="size-4" aria-hidden="true" />
                        Ver recorrido
                    </button>
                    <button type="button" onClick={onClose} className={modalButton.primary}>Cerrar</button>
                </div>
            )}
        >
            <div className="min-w-0 space-y-4">
                <div className="relative">
                    <MagnifyingGlassIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <input
                        type="search"
                        autoFocus
                        autoComplete="off"
                        aria-label="Buscar en la ayuda"
                        placeholder="¿Qué necesitas hacer? Ej. eliminar visitas"
                        value={busqueda}
                        onChange={(event) => setBusqueda(event.target.value)}
                        onKeyDown={(event) => {
                            // Escape limpia primero la búsqueda; el siguiente cierra la ventana.
                            if (event.key === "Escape" && busqueda) {
                                event.preventDefault();
                                event.stopPropagation();
                                setBusqueda("");
                            }
                        }}
                        className="h-10 w-full rounded-lg border border-border bg-surface ps-9 pe-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-jerarquia2 focus:outline-none focus:ring-2 focus:ring-jerarquia2/30"
                    />
                </div>

                {!buscando && (
                    <>
                        <ModalTabs tabs={TABS} activeIndex={tab} onChange={setTab} label="Secciones de ayuda" idPrefix="ayuda-tab" panelPrefix="ayuda-panel" />
                        <div role="tabpanel" id={`ayuda-panel-${tab}`} aria-labelledby={`ayuda-tab-${tab}`}>{partes[tab].vista}</div>
                    </>
                )}

                {buscando && (
                    <>
                        <p role="status" className={total ? "text-xs text-muted-foreground" : "py-10 text-center text-sm text-foreground"}>
                            {total ? `${total} ${total === 1 ? "resultado" : "resultados"}` : `No encontramos «${busqueda.trim()}». Prueba con otra palabra, como «visitas» o «cartera».`}
                        </p>
                        {encontradas.map(({ titulo, vista }) => (
                            <section key={titulo} className="space-y-2">
                                <h2 className="text-base font-semibold text-foreground">{titulo}</h2>
                                {vista}
                            </section>
                        ))}
                    </>
                )}
            </div>
        </GlobalModal>
    );
};

export default CentroAyuda;
