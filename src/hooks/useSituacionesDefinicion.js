import { useEffect, useState } from "react";
import CatalogService from "../services/catalogs/CatalogService";
import { notificarError } from "../utils/avisarError";

const CATALOGO_SITUACIONES = 2;
const NIVEL_DEFINICION = 3104;
// Legacy (frmDefinirCuentas): "Negociación pagada" no se asigna a mano.
const EXCLUIDAS = [1012, 1014];

/** Situaciones con las que se puede definir una cuenta, como opciones de un select. */
export const useSituacionesDefinicion = () => {
    const [opciones, setOpciones] = useState([]);

    useEffect(() => {
        let vigente = true;
        CatalogService.getValoresRelacionados(CATALOGO_SITUACIONES, NIVEL_DEFINICION)
            .then((valores) => {
                if (!vigente) return;
                setOpciones(valores
                    .filter((item) => !EXCLUIDAS.includes(Number(item.idValor)))
                    .map((item) => ({ value: String(item.idValor), label: item.valor })));
            })
            .catch((error) => {
                if (vigente) notificarError("No se pudieron cargar las situaciones.", error);
            });
        return () => { vigente = false; };
    }, []);

    return opciones;
};

export default useSituacionesDefinicion;
