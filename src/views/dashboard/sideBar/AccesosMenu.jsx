import React from "react";
import { StarIcon } from "@heroicons/react/24/outline";
import { StarIcon as StarIconSolido } from "@heroicons/react/24/solid";
import { useFavoritos, usePreferenciasStore, useRecientes } from "../../../contextGlobal/preferenciasStore";

const RECIENTES_VISIBLES = 4;

/** Estrella de una opción del menú. El contenedor debe ser `group/menu relative`. */
export const BotonFavorito = ({ id, titulo }) => {
    const esFavorito = useFavoritos().includes(id);
    const alternar = usePreferenciasStore((state) => state.alternarFavorito);
    const Icono = esFavorito ? StarIconSolido : StarIcon;
    return (
        <button
            type="button"
            onClick={() => alternar(id)}
            aria-pressed={esFavorito}
            aria-label={`${titulo}: favorito`}
            title={esFavorito ? "Quitar de favoritos" : "Agregar a favoritos"}
            className={`absolute end-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md transition-opacity hover:text-jerarquia3 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-jerarquia2 hs-overlay-minified:hidden ${esFavorito ? "text-jerarquia3" : "text-[var(--color-text-muted)] opacity-0 group-hover/menu:opacity-100 [@media(hover:none)]:opacity-100"}`}
        >
            <Icono className="size-4" aria-hidden="true" />
        </button>
    );
};

const Grupo = ({ titulo, menus, iconos, onAbrir }) => (
    <section aria-label={titulo} className="pb-2">
        <h2 className="px-2.5 pb-1 text-xs font-semibold text-[var(--color-text-muted)]">{titulo}</h2>
        <ul className="space-y-0.5">
            {menus.map((menu) => {
                const Icono = iconos[menu.icono];
                // "Carga" o "Consulta" no dicen nada sin el menú que las contiene.
                const texto = [...menu.ruta.slice(1), menu.titulo].join(" › ");
                return (
                    <li key={menu.id} className="group/menu relative">
                        <button
                            type="button"
                            onClick={() => onAbrir(menu)}
                            title={[...menu.ruta, menu.titulo].join(" › ")}
                            className="flex w-full items-center gap-x-3 rounded-lg py-1.5 ps-2.5 pe-9 text-start text-sm text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-jerarquia2"
                        >
                            {Icono && <Icono className="size-5 shrink-0 text-jerarquia3" aria-hidden="true" />}
                            <span className="truncate">{texto}</span>
                        </button>
                        <BotonFavorito id={menu.id} titulo={texto} />
                    </li>
                );
            })}
        </ul>
    </section>
);

/** Favoritos y últimos módulos abiertos. `indice` ya viene filtrado por permisos. */
const AccesosMenu = ({ indice, iconos, onAbrir }) => {
    const favoritos = useFavoritos();
    const recientes = useRecientes();
    const buscar = (ids) => ids.map((id) => indice.find((menu) => menu.id === id)).filter(Boolean);
    const menusFavoritos = buscar(favoritos);
    const menusRecientes = buscar(recientes.filter((id) => !favoritos.includes(id))).slice(0, RECIENTES_VISIBLES);
    if (!menusFavoritos.length && !menusRecientes.length) return null;

    return (
        <div className="mb-2 border-b border-[var(--color-border)] pt-1">
            {menusFavoritos.length > 0 && <Grupo titulo="Favoritos" menus={menusFavoritos} iconos={iconos} onAbrir={onAbrir} />}
            {menusRecientes.length > 0 && <Grupo titulo="Recientes" menus={menusRecientes} iconos={iconos} onAbrir={onAbrir} />}
        </div>
    );
};

export default AccesosMenu;
