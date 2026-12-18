import React, { useEffect, useRef } from "react";

/**
 * Pestañas compartidas de los modales.
 * `horizontal`: una fila desplazable en pantallas pequeñas; en `lg` pasa a varias filas si no caben.
 * `vertical`: igual que la anterior en móvil y columna lateral desde `md`.
 */
const ModalTabs = ({ tabs, activeIndex, onChange, label, orientation = "horizontal", idPrefix = "tab", panelPrefix = "tab-content" }) => {
    const listRef = useRef(null);
    const isVertical = orientation === "vertical";

    // Mantiene visible la pestaña activa sin mover el scroll de la página.
    useEffect(() => {
        const list = listRef.current;
        const tab = list?.children[activeIndex];
        if (!tab || list.scrollWidth <= list.clientWidth) return;
        const left = tab.offsetLeft - list.offsetLeft;
        if (left < list.scrollLeft || left + tab.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = left;
    }, [activeIndex]);

    return (
        <div
            ref={listRef}
            role="tablist"
            aria-label={label}
            className={`flex min-w-0 gap-1 overflow-x-auto pb-1 [scrollbar-width:thin] ${isVertical ? "md:flex-col md:overflow-x-visible md:pb-0" : "lg:flex-wrap lg:overflow-x-visible lg:pb-0"}`}
        >
            {tabs.map((tab, index) => {
                const isActive = activeIndex === index;
                return (
                    <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        id={`${idPrefix}-${index}`}
                        aria-selected={isActive}
                        aria-controls={isActive ? `${panelPrefix}-${index}` : undefined}
                        onClick={() => onChange(index)}
                        className={`inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-jerarquia2 [&_svg]:size-5 ${isVertical ? "md:w-full md:whitespace-normal" : ""} ${isActive ? "border-jerarquia2 bg-surface text-jerarquia3" : "border-transparent text-muted-foreground hover:bg-surface hover:text-foreground"}`}
                    >
                        {tab.icon && <span className="shrink-0" aria-hidden="true">{tab.icon}</span>}
                        {tab.label ?? tab.key}
                    </button>
                );
            })}
        </div>
    );
};

export default ModalTabs;
