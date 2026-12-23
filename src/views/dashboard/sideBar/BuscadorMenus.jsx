import React from "react";
import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { normalizarTexto } from "./indiceMenus";

const ID_LISTA = "sidebar-resultados";
const idOpcion = (indice) => `${ID_LISTA}-${indice}`;

const Resaltado = ({ texto, consulta }) => {
    const buscado = normalizarTexto(consulta).trim();
    const inicio = buscado ? normalizarTexto(texto).indexOf(buscado) : -1;
    if (inicio < 0) return texto;
    const fin = inicio + buscado.length;
    return (
        <>
            {texto.slice(0, inicio)}
            <mark className="rounded-sm bg-jerarquia2/30 text-inherit">{texto.slice(inicio, fin)}</mark>
            {texto.slice(fin)}
        </>
    );
};

/** Campo de búsqueda. Con la barra minimizada es solo el icono, que la expande. */
export const CampoBuscador = ({ ref, valor, onCambio, resultados, activo, onActivo, onElegir, minimizado, onExpandir, disabled }) => {
    if (minimizado) {
        return (
            <button
                type="button"
                data-recorrido="buscador"
                onClick={onExpandir}
                disabled={disabled}
                aria-label="Buscar menú"
                title="Buscar menú (Ctrl + K)"
                className="mx-auto mt-2 flex size-9 items-center justify-center rounded-lg text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-secondary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2"
            >
                <MagnifyingGlassIcon className="size-5" aria-hidden="true" />
            </button>
        );
    }

    const alTeclear = (event) => {
        if (event.key === "Escape" && valor) {
            event.preventDefault();
            event.stopPropagation();
            onCambio("");
        } else if (event.key === "Enter" && resultados[activo]) {
            event.preventDefault();
            onElegir(resultados[activo]);
        } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && resultados.length) {
            event.preventDefault();
            const paso = event.key === "ArrowDown" ? 1 : -1;
            const siguiente = (activo + paso + resultados.length) % resultados.length;
            onActivo(siguiente);
            document.getElementById(idOpcion(siguiente))?.scrollIntoView({ block: "nearest" });
        }
    };

    return (
        <div data-recorrido="buscador" className="relative px-2 pt-3 pb-1">
            <MagnifyingGlassIcon className="pointer-events-none absolute start-4.5 top-1/2 mt-1 size-4 -translate-y-1/2 text-[var(--color-text-muted)]" aria-hidden="true" />
            <input
                ref={ref}
                type="text"
                role="combobox"
                aria-label="Buscar menú"
                aria-expanded={Boolean(valor.trim())}
                aria-controls={ID_LISTA}
                aria-autocomplete="list"
                aria-activedescendant={resultados[activo] ? idOpcion(activo) : undefined}
                autoComplete="off"
                spellCheck={false}
                placeholder="Buscar menú"
                title="Ctrl + K"
                disabled={disabled}
                value={valor}
                onChange={(event) => onCambio(event.target.value)}
                onKeyDown={alTeclear}
                className="h-9 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] ps-8.5 pe-8 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-jerarquia2 focus:outline-none focus:ring-2 focus:ring-jerarquia2/30"
            />
            {valor && (
                <button
                    type="button"
                    onClick={() => {
                        onCambio("");
                        ref.current?.focus();
                    }}
                    aria-label="Limpiar búsqueda"
                    className="absolute end-3.5 top-1/2 mt-1 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2"
                >
                    <XMarkIcon className="size-4" aria-hidden="true" />
                </button>
            )}
        </div>
    );
};

export const ResultadosBuscador = ({ consulta, resultados, activo, onActivo, onElegir, iconos }) => (
    <>
        <p className="sr-only" role="status">
            {resultados.length === 1 ? "1 menú encontrado" : `${resultados.length} menús encontrados`}
        </p>
        {resultados.length === 0 && (
            <p className="px-2.5 py-6 text-center text-sm text-[var(--color-text-muted)] [overflow-wrap:anywhere]">
                Ningún menú coincide con “{consulta.trim()}”.
            </p>
        )}
        <ul id={ID_LISTA} role="listbox" aria-label="Menús encontrados" className="space-y-0.5 pb-4">
            {resultados.map((menu, indice) => {
                const Icono = iconos[menu.icono];
                return (
                    <li
                        key={menu.id}
                        id={idOpcion(indice)}
                        role="option"
                        aria-selected={indice === activo}
                        onMouseMove={({ movementX, movementY }) => {
                            // Sin movimiento real es la lista que apareció bajo el puntero: no debe cambiar lo elegido.
                            if ((movementX || movementY) && indice !== activo) onActivo(indice);
                        }}
                        onClick={() => onElegir(menu)}
                        className={`flex cursor-pointer items-start gap-x-3 rounded-lg px-2.5 py-2 ${
                            indice === activo ? "bg-jerarquia2/15" : ""
                        }`}
                    >
                        {Icono && <Icono className="mt-0.5 size-5 shrink-0 text-jerarquia3" aria-hidden="true" />}
                        <span className="min-w-0">
                            <span className="block text-sm font-medium text-[var(--color-text-primary)]">
                                <Resaltado texto={menu.titulo} consulta={consulta} />
                            </span>
                            <span className="block text-xs text-[var(--color-text-muted)]">
                                {menu.parte ? (
                                    <>Contiene: <Resaltado texto={menu.parte} consulta={consulta} /></>
                                ) : (
                                    menu.ruta.join(" › ")
                                )}
                            </span>
                        </span>
                    </li>
                );
            })}
        </ul>
    </>
);
