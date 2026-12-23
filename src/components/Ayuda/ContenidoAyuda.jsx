import React from "react";
import { ExclamationTriangleIcon, EyeIcon, PencilSquareIcon } from "@heroicons/react/24/outline";

const EFECTOS = {
    consulta: { titulo: "No cambia datos", Icono: EyeIcon, clase: "border-border text-foreground" },
    modifica: { titulo: "Cambia datos", Icono: PencilSquareIcon, clase: "border-jerarquia2 text-foreground" },
    elimina: { titulo: "Puede eliminar datos", Icono: ExclamationTriangleIcon, clase: "border-destructive text-destructive" },
};

const Apartado = ({ titulo, children }) => (
    <section className="space-y-2">
        <h3 className="text-sm font-semibold text-jerarquia3">{titulo}</h3>
        {children}
    </section>
);

/** Explicación de un módulo; los textos viven en `config/ayudaModulos.js`. */
const ContenidoAyuda = ({ paraQue, pasos = [], requisitos = [], efecto }) => {
    const { titulo, Icono, clase } = EFECTOS[efecto?.tipo] ?? {};

    return (
        <div className="space-y-5 text-sm text-foreground">
            <p>{paraQue}</p>
            {pasos.length > 0 && (
                <Apartado titulo="Cómo se usa">
                    <ol className="list-decimal space-y-1 ps-5">{pasos.map((paso) => <li key={paso}>{paso}</li>)}</ol>
                </Apartado>
            )}
            {requisitos.length > 0 && (
                <Apartado titulo="Ten en cuenta">
                    <ul className="list-disc space-y-1 ps-5">{requisitos.map((requisito) => <li key={requisito}>{requisito}</li>)}</ul>
                </Apartado>
            )}
            {titulo && (
                <div className={`flex items-start gap-3 rounded-lg border bg-surface p-3 ${clase}`}>
                    <Icono className="size-5 shrink-0" aria-hidden="true" />
                    <div>
                        <p className="font-semibold">{titulo}</p>
                        <p className="text-foreground">{efecto.texto}</p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ContenidoAyuda;
