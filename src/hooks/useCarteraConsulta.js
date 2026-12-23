import { useEffect, useState } from "react";
import useCatalogOptions from "./useCatalogOptions";
import { useUserStore } from "../contextGlobal/userStore";

const CLAVE = "selectedCartera";

/**
 * Cartera de las consultas, tomada siempre del catálogo (legacy: cmbCarteras.DataSource = Catálogo.Carteras).
 * La asignada al ejecutivo se fija; si no tiene, se usa la última elegida o la primera del catálogo.
 */
export const useCarteraConsulta = () => {
    const asignada = Number(useUserStore((state) => state.user?.idCartera)) || 0;
    const { carteraOptions } = useCatalogOptions({ loadProducts: false });
    const [elegida, setElegida] = useState(() => Number(localStorage.getItem(CLAVE)) || 0);

    const existe = carteraOptions.some((option) => Number(option.value) === elegida);
    const cartera = asignada || (existe ? elegida : Number(carteraOptions[0]?.value) || 0);

    useEffect(() => {
        if (cartera) localStorage.setItem(CLAVE, cartera);
    }, [cartera]);

    return {
        cartera,
        setCartera: (value) => setElegida(Number(value) || 0),
        carteraFija: Boolean(asignada),
        carterasOptions: carteraOptions.map((option) => ({ value: String(option.value), label: option.label })),
    };
};

export default useCarteraConsulta;
