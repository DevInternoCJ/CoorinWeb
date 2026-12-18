import { useErrorToast } from "../../../../../hooks/useErrorToast";
import { useState, useEffect } from "react";
import { infoEjecutivo } from "../../../../../services/mark/orochi/LokiServices";
import { filterExecutiveConsultations, getExecutiveConsultations } from "../../../../../utils/consultationInfo";

/**
 * Hook que encapsula la carga de datos del ejecutivo
 * (carteras disponibles y consultas filtradas).
 *
 * @param {object} params
 * @param {string|number|null} params.idEjecutivo
 * @param {string|number}      params.idProducto
 * @param {boolean}            params.enabled - Solo ejecuta el fetch cuando es true
 */
const useEjecutivoInfo = ({ idEjecutivo, idProducto, enabled = true }) => {
  const [cartera, setCartera] = useState(0);
  const [consulta, setConsulta] = useState("");
  const [carterasOptions, setCarterasOptions] = useState([]);
  const [consultasOptions, setConsultasOptions] = useState([]);
  const [loadingConsultas, setLoadingConsultas] = useState(false);
  const [errorConsultas, setErrorConsultas] = useErrorToast();

  useEffect(() => {
    if (!idEjecutivo || !enabled) return;

    setLoadingConsultas(true);
    setErrorConsultas(null);

    infoEjecutivo(idEjecutivo)
      .then((data) => {
        // Extraer carteras únicas del array de respuesta
        const consultas = getExecutiveConsultations(data);
        const carterasUnicas = Array.from(
          new Map(consultas.map((item) => [item.idCartera, {
            id: item.idCartera,
            nombre: `Cartera ${item.idCartera}`,
          }])).values(),
        );

        setCarterasOptions(carterasUnicas);

        // Filtrar consultas por cartera e idProducto
        const filtered = filterExecutiveConsultations(data, { walletId: cartera, productId: idProducto });

        setConsultasOptions(filtered);
      })
      .catch((cause) => {
        setErrorConsultas("No se pudieron cargar las consultas.", cause);
        setConsultasOptions([]);
        setCarterasOptions([]);
      })
      .finally(() => setLoadingConsultas(false));
  }, [idEjecutivo, cartera, idProducto, enabled, setErrorConsultas]);

  return {
    cartera,
    setCartera,
    consulta,
    setConsulta,
    carterasOptions,
    consultasOptions,
    loadingConsultas,
    errorConsultas,
  };
};

export default useEjecutivoInfo;
