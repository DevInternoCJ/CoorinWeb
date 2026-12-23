import React from "react";
import { QuestionMarkCircleIcon } from "@heroicons/react/24/outline";
import { NOVEDADES } from "../../config/novedades";
import { useNovedadVista } from "../../contextGlobal/preferenciasStore";

/** Acceso fijo al centro de ayuda; el punto avisa que hay novedades sin ver. */
const BotonAyuda = ({ onClick }) => {
    const hayNovedades = useNovedadVista() !== NOVEDADES[0].id;
    const texto = hayNovedades ? "Centro de ayuda: hay novedades" : "Centro de ayuda";
    return (
        <button
            type="button"
            data-recorrido="ayuda"
            onClick={onClick}
            aria-label={texto}
            title={texto}
            className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-jerarquia2/40 bg-jerarquia1/10 text-jerarquia3 transition-colors hover:bg-jerarquia2/20 focus:outline-none focus:ring-2 focus:ring-jerarquia2/50 dark:text-jerarquia4"
        >
            <QuestionMarkCircleIcon className="size-5" aria-hidden="true" />
            {hayNovedades && <span className="absolute end-0 top-0 size-2.5 rounded-full border-2 border-[var(--color-surface)] bg-destructive" aria-hidden="true" />}
        </button>
    );
};

export default BotonAyuda;
