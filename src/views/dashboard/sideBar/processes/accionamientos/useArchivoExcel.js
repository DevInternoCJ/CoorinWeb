import { useCallback, useEffect, useRef, useState } from "react";
import { notificarError } from "../../../../../utils/avisarError";
import { leerExcel, validarExcel } from "./leerExcel";

/** Archivo elegido y su contenido, para revisarlo antes de enviarlo. */
export const useArchivoExcel = (alElegir) => {
    const [archivo, setArchivo] = useState(null);
    const [contenido, setContenido] = useState(null);
    const [leyendo, setLeyendo] = useState(false);
    // Si se elige otro archivo o se cierra, la lectura anterior se descarta.
    const turno = useRef(0);

    useEffect(() => () => { turno.current += 1; }, []);

    const limpiar = useCallback(() => {
        turno.current += 1;
        setArchivo(null);
        setContenido(null);
        setLeyendo(false);
    }, []);

    const elegir = async (file) => {
        const error = validarExcel(file);
        if (error) {
            notificarError(error);
            return;
        }
        const actual = ++turno.current;
        alElegir?.();
        setArchivo(file);
        setContenido(null);
        setLeyendo(true);
        try {
            const leido = await leerExcel(file);
            if (actual === turno.current) setContenido(leido);
        } catch {
            if (actual !== turno.current) return;
            setArchivo(null);
            notificarError("No se pudo leer el archivo. Revisa que no esté dañado o abierto en Excel.");
        } finally {
            if (actual === turno.current) setLeyendo(false);
        }
    };

    return { archivo, contenido, leyendo, elegir, limpiar };
};
