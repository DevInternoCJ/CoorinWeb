import React, { useState } from "react";
import { useCampoActivoStore, useCancelarCampo } from "./campoActivoStore";
import CampoArrastrable from "./CampoArrastrable";

/**
 * Lista de campos que se arrastran, o se eligen con un clic, para insertarlos en un texto.
 * @param {Array<{titulo: string, campos: Array<[string, string]>}>} grupos - Nombre y ejemplo de cada campo
 * @param {string} destino - Cómo se llama el texto en las indicaciones, p. ej. "el mensaje"
 */
const PanelCampos = ({ grupos, destino }) => {
    const [filtro, setFiltro] = useState("");
    const { campo, arrastrando, soltar } = useCampoActivoStore();
    useCancelarCampo();

    const texto = filtro.trim().toLowerCase();
    const visibles = grupos
        .map(({ titulo, campos }) => ({ titulo, campos: campos.filter(([nombre]) => nombre.toLowerCase().includes(texto)) }))
        .filter(({ campos }) => campos.length > 0);

    return (
        <section aria-label="Campos disponibles" className="flex h-96 min-h-0 flex-col rounded-lg border border-border bg-surface shadow-sm lg:h-auto">
            <div className={`flex flex-col gap-1.5 rounded-t-lg border-b border-border px-2 py-1.5 transition-colors duration-150 ${campo ? "bg-jerarquia2/20" : ""}`}>
                <div className="flex min-h-10 items-center justify-between gap-2">
                    <p role="status" className="text-sm leading-5 text-foreground">
                        {!campo && <><strong>Arrastra</strong> un campo hasta {destino}, o haz <strong>clic</strong> en él y luego en el punto donde va.</>}
                        {campo && arrastrando && <>Suelta <strong>[{campo}]</strong> en {destino}, en el punto donde va.</>}
                        {campo && !arrastrando && <>Haz clic en {destino}, en el punto donde va <strong>[{campo}]</strong>.</>}
                    </p>
                    {campo && !arrastrando && (
                        <button type="button" onClick={soltar} className="shrink-0 rounded-md border border-border bg-surface px-2 py-0.5 text-sm text-foreground hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2">
                            Cancelar
                        </button>
                    )}
                </div>
                <input
                    type="search"
                    value={filtro}
                    onChange={(event) => setFiltro(event.target.value)}
                    aria-label="Buscar campo"
                    placeholder="Buscar campo..."
                    className="w-full rounded-md border border-border bg-surface-secondary px-2 py-1 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-jerarquia2"
                />
            </div>
            <div className="scrollbar-gray min-h-0 flex-1 overflow-auto rounded-b-lg">
                {visibles.length === 0 && (
                    <p className="p-4 text-center text-sm text-muted-foreground">
                        {texto ? "Ningún campo coincide con la búsqueda." : "No hay campos disponibles."}
                    </p>
                )}
                {visibles.map(({ titulo, campos }) => (
                    <table key={titulo} className="w-full table-fixed text-sm text-foreground">
                        <thead className="sticky top-0 z-10 bg-[var(--color-surface-sidebar)]">
                            <tr>
                                <th scope="col" className="w-1/2 border-b border-border px-2 py-1 text-left font-semibold">{titulo}</th>
                                <th scope="col" className="border-b border-border px-2 py-1 text-left font-semibold">Ejemplo</th>
                            </tr>
                        </thead>
                        <tbody>
                            {campos.map(([nombre, ejemplo]) => (
                                <tr key={nombre} className="border-b border-border even:bg-surface-secondary hover:bg-jerarquia2/10">
                                    <td className="px-1 py-0.5"><CampoArrastrable nombre={nombre} destino={destino} /></td>
                                    <td className="truncate px-2 py-0.5" title={ejemplo || undefined}>
                                        {ejemplo || <span className="text-muted-foreground">---</span>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ))}
            </div>
        </section>
    );
};

export default PanelCampos;
