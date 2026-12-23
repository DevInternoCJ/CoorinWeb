import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { modalButton } from "../Modal/modalStyles";

// `objetivo`: atributo data-recorrido del elemento que se resalta. Si no está a la vista, el paso se muestra al centro.
const PASOS = [
    { titulo: "Te damos la bienvenida a Coorin", texto: "En menos de un minuto te mostramos dónde está lo principal." },
    { objetivo: "buscador", titulo: "Encuentra cualquier módulo", texto: "Escribe su nombre o presiona Ctrl + K. En pantallas pequeñas, abre primero el menú." },
    { objetivo: "menu", titulo: "Ten a la mano lo que más usas", texto: "Abre un grupo del menú y marca la estrella de un módulo para fijarlo arriba. Ahí también verás los más recientes." },
    { objetivo: "ejecutivos", titulo: "Administra a los ejecutivos", texto: "Estas tarjetas abren las metas, los validadores, los scripts y otras opciones." },
    { objetivo: "consultas", titulo: "Consulta la información", texto: "Desde aquí consultas cuentas, históricos y productividad." },
    { objetivo: "ayuda", titulo: "Pide ayuda cuando la necesites", texto: "Al final del menú está el centro de ayuda, con guías, plantillas y glosario. Dentro de cada módulo, el botón «?» explica para qué sirve." },
];
const MARGEN = 8;
const SEPARACION = 16;

const medir = (objetivo) => {
    const elemento = objetivo && document.querySelector(`[data-recorrido="${objetivo}"]`);
    if (!elemento) return null;
    elemento.scrollIntoView({ block: "nearest" });
    const { left, top, right, bottom, width, height } = elemento.getBoundingClientRect();
    if (!width || !height || right <= 0 || left >= window.innerWidth) return null;
    const x = Math.max(left - MARGEN, 0);
    const y = Math.max(top - MARGEN, 0);
    return { left: x, top: y, width: Math.min(right + MARGEN, window.innerWidth) - x, height: Math.min(bottom + MARGEN, window.innerHeight) - y };
};

/** La tarjeta va a un lado, abajo o arriba del elemento, donde quepa. */
const ubicar = (zona, tarjeta) => {
    const ancho = tarjeta.offsetWidth;
    const alto = tarjeta.offsetHeight;
    const limitar = (valor, medida, total) => Math.max(SEPARACION, Math.min(valor, total - medida - SEPARACION));
    const centro = { left: (window.innerWidth - ancho) / 2, top: (window.innerHeight - alto) / 2 };
    if (!zona) return centro;
    const derecha = zona.left + zona.width + SEPARACION;
    if (derecha + ancho + SEPARACION <= window.innerWidth) return { left: derecha, top: limitar(zona.top, alto, window.innerHeight) };
    const left = limitar(zona.left, ancho, window.innerWidth);
    const abajo = zona.top + zona.height + SEPARACION;
    if (abajo + alto + SEPARACION <= window.innerHeight) return { left, top: abajo };
    return { left, top: limitar(zona.top - alto - SEPARACION, alto, window.innerHeight) };
};

/** Recorrido por la pantalla principal. Se puede saltar en cualquier paso. */
const RecorridoInicial = ({ onTerminar }) => {
    const [paso, setPaso] = useState(0);
    const [vista, setVista] = useState({ zona: null, lugar: null });
    const fondoRef = useRef(null);
    const tarjetaRef = useRef(null);
    const siguienteRef = useRef(null);
    const terminarRef = useRef(onTerminar);
    useEffect(() => { terminarRef.current = onTerminar; }, [onTerminar]);
    const { objetivo, titulo, texto } = PASOS[paso];
    const esUltimo = paso === PASOS.length - 1;

    useLayoutEffect(() => {
        const actualizar = () => {
            const zona = medir(objetivo);
            setVista({ zona, lugar: ubicar(zona, tarjetaRef.current) });
        };
        actualizar();
        siguienteRef.current?.focus();
        // La barra lateral puede seguir abriéndose cuando empieza el paso.
        const espera = setTimeout(actualizar, 300);
        window.addEventListener("resize", actualizar);
        return () => {
            clearTimeout(espera);
            window.removeEventListener("resize", actualizar);
        };
    }, [objetivo]);

    useEffect(() => {
        const fondo = fondoRef.current;
        const raiz = document.getElementById("root");
        const anterior = document.activeElement;
        // La barra lateral se minimiza con un clic fuera de ella; aquí no debe enterarse.
        const detener = (event) => event.stopPropagation();
        const teclas = (event) => {
            if (event.key === "Escape") terminarRef.current();
            // Los atajos de la página, como Ctrl + K, esperan a que termine el recorrido.
            if (event.key === "Escape" || event.ctrlKey || event.metaKey) event.stopPropagation();
        };
        fondo.addEventListener("mousedown", detener);
        window.addEventListener("keydown", teclas, true);
        if (raiz) raiz.inert = true;
        return () => {
            fondo.removeEventListener("mousedown", detener);
            window.removeEventListener("keydown", teclas, true);
            if (raiz) raiz.inert = false;
            anterior?.focus?.();
        };
    }, []);

    const { zona, lugar } = vista;
    return createPortal(
        <div ref={fondoRef} className="fixed inset-0 z-[1100]" style={zona ? undefined : { backgroundColor: "rgb(15 23 42 / 0.6)" }}>
            {zona && (
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute rounded-xl ring-2 ring-jerarquia2 transition-[left,top,width,height] duration-200 motion-reduce:transition-none"
                    style={{ ...zona, boxShadow: "0 0 0 9999px rgb(15 23 42 / 0.6)" }}
                />
            )}
            <div
                ref={tarjetaRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="recorrido-titulo"
                aria-describedby="recorrido-texto"
                className="absolute w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-border bg-surface-modal p-4 text-foreground shadow-2xl"
                style={lugar ?? { opacity: 0 }}
            >
                <p className="text-xs text-muted-foreground">Paso {paso + 1} de {PASOS.length}</p>
                <h2 id="recorrido-titulo" className="mt-1 text-base font-semibold">{titulo}</h2>
                <p id="recorrido-texto" aria-live="polite" className="mt-1 text-sm">{texto}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    {esUltimo ? <span /> : <button type="button" onClick={onTerminar} className="min-h-9 rounded text-sm text-muted-foreground hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2">Saltar</button>}
                    <div className="flex gap-2">
                        {paso > 0 && <button type="button" onClick={() => setPaso(paso - 1)} className={modalButton.secondary}>Anterior</button>}
                        <button ref={siguienteRef} type="button" onClick={() => (esUltimo ? onTerminar() : setPaso(paso + 1))} className={modalButton.primary}>
                            {esUltimo ? "Terminar" : paso === 0 ? "Empezar" : "Siguiente"}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body,
    );
};

export default RecorridoInicial;
