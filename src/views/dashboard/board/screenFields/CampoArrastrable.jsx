import React from "react";
import { IconDrag } from "../../../../components/Iconos/IconDrag";
import { useCampoActivoStore } from "./campoActivoStore";

/** Nombre de un campo que se arrastra hasta su destino, o se elige con un clic para insertarlo después. */
const CampoArrastrable = ({ nombre, destino }) => {
    const { campo, arrastrando, arrastrar, elegir, soltar } = useCampoActivoStore();

    const handleDragStart = (event) => {
        event.dataTransfer.effectAllowed = "copy";
        event.dataTransfer.setData("text/plain", `[${nombre}]`);
        // Cambiar el DOM durante dragstart cancela el arrastre en Chrome.
        setTimeout(() => arrastrar(nombre));
    };

    return (
        <button
            type="button"
            draggable
            onDragStart={handleDragStart}
            onDragEnd={soltar}
            onClick={() => elegir(nombre)}
            aria-pressed={campo === nombre}
            title={`Arrastra [${nombre}] a ${destino}, o haz clic para elegirlo`}
            className={`flex max-w-full cursor-grab select-none items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-sm font-bold text-foreground transition-[background-color,border-color,box-shadow,opacity] duration-150 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2 ${
                campo === nombre
                    ? `border-jerarquia2 bg-jerarquia2/30 ${arrastrando ? "opacity-50" : "ring-2 ring-jerarquia2"}`
                    : "border-border bg-surface shadow-sm hover:border-jerarquia2 hover:bg-jerarquia2/15 hover:shadow-md"
            }`}
        >
            <IconDrag className="shrink-0 text-jerarquia2" />
            <span className="truncate">{nombre}</span>
        </button>
    );
};

export default CampoArrastrable;
