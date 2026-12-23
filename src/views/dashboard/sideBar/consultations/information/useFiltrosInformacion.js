import { useEffect, useRef, useState } from "react";
import { useCarteraConsulta } from "../../../../../hooks/useCarteraConsulta";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { infoEjecutivo } from "../../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../../utils/avisarError";
import { filterExecutiveConsultations, minimumInformationDate } from "../../../../../utils/consultationInfo";
import { hoyLocalIso } from "../../../../../utils/fechaLocal";
import { ampliarRango } from "../../../../../utils/periodos";

const fechaCorta = (iso) => iso.split("-").reverse().join("/");

export const CONSULTA_ELIMINADA = "La consulta de este filtro ya no existe; se eligió «Todas». Revisa los filtros antes de continuar.";

/** Aplica la cartera y la consulta de un filtro guardado. Devuelve `false` si la cartera ya no está disponible. */
export const aplicarCartera = (filtros, { cartera, consulta = "" }) => {
    if (String(cartera) !== String(filtros.cartera)) {
        if (filtros.carteraFija || !filtros.carterasOptions.some((opcion) => opcion.value === String(cartera))) {
            notificarError("Este filtro usa una cartera que ya no tienes disponible.");
            return false;
        }
        filtros.cambiarCartera(cartera);
    } else if (consulta && !filtros.cargandoConsultas && !filtros.consultas?.some((item) => String(item.idConsulta) === consulta)) {
        notificarError("La consulta de este filtro ya no existe.");
        return false;
    }
    filtros.setConsulta?.(consulta);
    return true;
};

/** Acción para repetir la búsqueda con un inicio anterior; `null` si el período ya no se puede ampliar. */
export const accionAmpliar = (periodo, buscar) => {
    const rango = ampliarRango(periodo);
    return rango && {
        texto: `Buscar desde el ${fechaCorta(rango.desde)}`,
        onClick: () => { periodo.elegir(rango); buscar(rango); },
    };
};

/** Cartera y consulta guardada del ejecutivo. `consulta` vacía significa todas. */
export const useCarteraConConsultas = (conConsulta = true) => {
    const idEjecutivo = useUserStore((state) => state.user?.idEjecutivo ?? null);
    const { cartera, setCartera, carteraFija, carterasOptions } = useCarteraConsulta();
    const [consulta, setConsulta] = useState("");
    const [consultas, setConsultas] = useState([]);
    const [cargandoConsultas, setCargandoConsultas] = useState(false);
    const consultaActual = useRef("");
    useEffect(() => { consultaActual.current = consulta; }, [consulta]);

    useEffect(() => {
        if (!idEjecutivo || !conConsulta) return undefined;
        // Si la cartera cambia antes de recibir la respuesta, la anterior se descarta.
        let vigente = true;
        setCargandoConsultas(true);
        infoEjecutivo(idEjecutivo)
            .then((data) => {
                if (!vigente) return;
                const disponibles = filterExecutiveConsultations(data, { walletId: cartera });
                setConsultas(disponibles);
                // Un filtro guardado puede traer una consulta que ya se eliminó.
                if (!consultaActual.current || disponibles.some((item) => String(item.idConsulta) === String(consultaActual.current))) return;
                setConsulta("");
                notificarError(CONSULTA_ELIMINADA);
            })
            .catch((error) => {
                if (!vigente) return;
                setConsultas([]);
                setConsulta("");
                // NORI responde 404 cuando el ejecutivo no tiene consultas guardadas: no es un error.
                if (error?.response?.status !== 404) notificarError("No se pudieron cargar las consultas.", error);
            })
            .finally(() => { if (vigente) setCargandoConsultas(false); });
        return () => { vigente = false; };
    }, [idEjecutivo, cartera, conConsulta]);

    return {
        cartera,
        cambiarCartera: (valor) => { setCartera(valor); setConsulta(""); },
        carteraFija,
        carterasOptions,
        consulta,
        setConsulta,
        consultas,
        cargandoConsultas,
    };
};

/** Período de la consulta con los mismos límites que valida NORI. */
export const usePeriodo = (cartera, desdeInicial = hoyLocalIso) => {
    const [desde, setDesde] = useState(desdeInicial);
    const [hasta, setHasta] = useState(() => hoyLocalIso());
    const minima = minimumInformationDate(cartera);
    const maxima = hoyLocalIso();

    // Solo al cambiar de cartera: corregir mientras se escribe el año impediría capturarlo.
    useEffect(() => {
        setDesde((actual) => (actual && actual < minima ? minima : actual));
        setHasta((actual) => (actual && actual < minima ? minima : actual));
    }, [minima]);

    const elegir = (rango) => { setDesde(rango.desde); setHasta(rango.hasta); };

    const validar = ({ desde, hasta }) => {
        if (!desde || !hasta) return "Completa las fechas del período.";
        if (desde > hasta) return "La fecha Desde no puede ser posterior a Hasta.";
        if (desde < minima) return `Para esta cartera el período inicia el ${fechaCorta(minima)}.`;
        if (hasta > maxima) return "La fecha Hasta no puede ser posterior a hoy.";
        return "";
    };

    return { desde, setDesde, hasta, setHasta, minima, maxima, elegir, validar: (rango = { desde, hasta }) => validar(rango) };
};
