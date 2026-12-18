const base = "inline-flex items-center justify-center gap-x-2 rounded-lg border px-3 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50";

// Botones compartidos por los encabezados, pies y confirmaciones de los modales.
export const modalButton = {
    primary: `${base} border-transparent bg-primary text-primary-foreground hover:bg-jerarquia3 focus-visible:ring-jerarquia2`,
    secondary: `${base} border-border bg-surface text-foreground hover:bg-surface-secondary focus-visible:ring-jerarquia2`,
    danger: `${base} border-transparent bg-destructive text-destructive-foreground hover:brightness-95 focus-visible:ring-destructive`,
};

// Ancho máximo por tamaño. El panel siempre ocupa el ancho disponible del viewport.
export const MODAL_SIZES = {
    sm: "w-full max-w-[28rem]",
    md: "w-full max-w-[48rem]",
    lg: "w-full max-w-[64rem]",
    xl: "w-full max-w-[80rem]",
    custom: "w-full",
};

// `stable` no cambia de alto al cargar datos; `auto` se ajusta a su contenido.
export const MODAL_HEIGHTS = {
    stable: "modal-stable-size",
    tall: "modal-stable-size modal-stable-tall",
    auto: "modal-auto-size",
};
