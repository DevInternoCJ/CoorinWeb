import React from "react";
import { IconWarning } from "../../../board/executives/scripts/IconScripts";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";

const HistoricosTipoSelector = ({
    cartera,
    setCartera,
    setProductos,
    setProducto, 
    isIndividual, 
    setTipoSeleccionado, 
    handleTipoSeleccion 
}) => {
    // Determinar si no hay selección (null o undefined)
    const noSeleccionado = isIndividual === null || isIndividual === undefined;

    return (
        <div className="w-full flex flex-col gap-3">
            {/* Selectores */}
            <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-center gap-2 sm:gap-4">
                <div className="relative w-full sm:w-64">
                    {/* El catálogo entrega el idCartera que exige /Historico/individual y /Historico/archivo. */}
                    <CatalogSelect
                        id="historicos-cartera-select"
                        label="Cartera"
                        value={cartera}
                        onChange={e => {
                            setCartera(e.target.value);
                            setProductos?.(["-Sin Producto-"]);
                            setProducto?.("-Sin Producto-");
                        }}
                        required
                    />
                </div>
                
                <div className="flex flex-row w-full sm:w-auto justify-between sm:justify-start gap-4">
                    <label className="flex items-center gap-1 cursor-pointer w-1/2 sm:w-auto">
                        <input
                            type="radio"
                            name="tipo"
                            checked={isIndividual === true}
                            onChange={() => {
                                if (typeof setTipoSeleccionado === 'function') setTipoSeleccionado(true);
                                handleTipoSeleccion(true);
                            }}
                            className="modal-radio"
                        />
                        <span className="modal-span-2 text-base">Individual</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer w-1/2 sm:w-auto">
                        <input
                            type="radio"
                            name="tipo"
                            checked={isIndividual === false}
                            onChange={() => {
                                if (typeof setTipoSeleccionado === 'function') setTipoSeleccionado(false);
                                handleTipoSeleccion(false);
                            }}
                            className="modal-radio"
                        />
                        <span className="modal-span-2 text-base">Archivo</span>
                    </label>
                </div>
            </div>

            {/* Mensaje cuando no hay selección */}
            {noSeleccionado && (
               <div className="">
              <div className="flex m-5 flex-col items-center justify-center text-center text-muted-foreground bg-surface-secondary border border-border rounded-lg py-20">
                          <IconWarning className="size-8"/>
                          <p className="text-sm text-muted-foreground mt-1">
                            Seleccione una opcion para continuar.
                          </p>
                        </div>
                        </div>
            )}
        </div>
    );
};

export default HistoricosTipoSelector;
