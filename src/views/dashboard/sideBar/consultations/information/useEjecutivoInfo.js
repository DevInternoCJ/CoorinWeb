import { useErrorToast } from "../../../../../hooks/useErrorToast";
import { useState, useEffect, useMemo } from "react";
import { infoEjecutivo } from "../../../../../services/mark/orochi/LokiServices";
import { filterExecutiveConsultations, getExecutiveConsultations } from "../../../../../utils/consultationInfo";
import { selectCarteraOptions, useCatalogStore } from "../../../../../contextGlobal/catalogStore";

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

  // Nombres reales de las carteras (catálogo de sesión); /info-ejecutivo/consultas solo trae el ID.
  // Se selecciona el arreglo estable del store: un selector que crea opciones nuevas en cada render
  // hace que Zustand 5 entre en un ciclo infinito ("getSnapshot should be cached").
  const carterasCatalogo = useCatalogStore((state) => state.carteras);
  const catalogCarteras = useMemo(() => selectCarteraOptions({ carteras: carterasCatalogo }), [carterasCatalogo]);
  const carteraNombres = new Map(catalogCarteras.map((option) => [String(option.value), option.label]));
  const carteraKey = catalogCarteras.map((option) => option.value).join(",");

  useEffect(() => {
    if (!idEjecutivo || !enabled) return;

    setLoadingConsultas(true);
    setErrorConsultas(null);
    const nombreDe = (id) => carteraNombres.get(String(id)) ?? `Cartera ${id}`;
    // Sin consultas guardadas igual se puede consultar: se ofrecen las carteras del catálogo.
    const carterasDelCatalogo = () => catalogCarteras.map((option) => ({ id: Number(option.value), nombre: option.label }));

    infoEjecutivo(idEjecutivo)
      .then((data) => {
        // Extraer carteras únicas del array de respuesta
        const consultas = getExecutiveConsultations(data);
        const carterasUnicas = Array.from(
          new Map(consultas.map((item) => [item.idCartera, {
            id: item.idCartera,
            nombre: nombreDe(item.idCartera),
          }])).values(),
        );

        setCarterasOptions(carterasUnicas.length ? carterasUnicas : carterasDelCatalogo());

        // Filtrar consultas por cartera e idProducto
        const filtered = filterExecutiveConsultations(data, { walletId: cartera, productId: idProducto });

        setConsultasOptions(filtered);
      })
      .catch((cause) => {
        setConsultasOptions([]);
        // NORI responde 404 cuando el ejecutivo no tiene consultas guardadas: no es un error.
        if (cause?.response?.status === 404) {
          setCarterasOptions(carterasDelCatalogo());
          return;
        }
        setErrorConsultas("No se pudieron cargar las consultas.", cause);
        setCarterasOptions([]);
      })
      .finally(() => setLoadingConsultas(false));
    // carteraKey resume el catálogo: evita volver a consultar en cada render por un arreglo nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idEjecutivo, cartera, idProducto, enabled, setErrorConsultas, carteraKey]);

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
