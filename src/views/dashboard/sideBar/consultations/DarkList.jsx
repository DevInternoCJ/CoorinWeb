import React, { useEffect, useRef, useState } from "react";
import CatalogSelect from "../../../../components/Select/CatalogSelect";
import FloatingInput from "../../../../components/Select/FloatingInput";
import { darkListV2 } from "../../../../services/mark/orochi/LokiServices";
import { notificarError } from "../../../../utils/avisarError";
import { EstadoInformacion, FormularioInformacion, SeccionInformacion } from "./information/FormularioInformacion";

const TITULO = "Lista negra";

const soloDigitos = (maximo) => (valor) => valor.replace(/\D/g, "").slice(0, maximo);

const validarCorreo = (valor) => {
    const partes = valor.split("@");
    if (partes.length !== 2 || !/\.[a-z]{2,}$/i.test(partes[1])) return "Escribe el correo con el formato usuario@dominio.com.";
    const [local, dominio] = partes;
    if (/["']/.test(valor)) return "El correo no debe contener comillas.";
    if (/^[_\-.,:;]/.test(local) || /[_\-.,:;]$/.test(local)) return "El correo no debe iniciar ni terminar con símbolos antes del @.";
    if (/\.\./.test(local)) return "El correo no debe tener dos puntos seguidos antes del @.";
    if (!/^[a-z0-9][a-z0-9._-]*[a-z0-9]$/i.test(local) || !/^[a-z0-9.-]+$/i.test(dominio)) {
        return "El correo solo puede contener letras, números, puntos, guiones y guiones bajos antes del @.";
    }
    return "";
};

const TIPOS = {
    cuenta: {
        etiqueta: "Cuenta",
        articulo: "La cuenta",
        ayuda: "Solo números, máximo 16 dígitos.",
        limpiar: soloDigitos(16),
        validar: () => "",
    },
    telefono: {
        etiqueta: "Teléfono",
        articulo: "El teléfono",
        ayuda: "Solo números, de 10 a 15 dígitos.",
        limpiar: soloDigitos(15),
        validar: (valor) => (valor.length < 10 ? "El teléfono debe tener entre 10 y 15 dígitos." : ""),
    },
    correo: {
        etiqueta: "Correo",
        articulo: "El correo",
        ayuda: "Escribe el correo completo, por ejemplo usuario@dominio.com.",
        limpiar: (valor) => valor.trim().toLowerCase(),
        validar: validarCorreo,
    },
};

const DarkListContent = () => {
    const [cartera, setCartera] = useState("");
    const [tipo, setTipo] = useState("cuenta");
    const [valor, setValor] = useState("");
    const [buscando, setBuscando] = useState(false);
    const [resultado, setResultado] = useState(null);
    const montado = useRef(true);
    const { etiqueta, articulo, ayuda, limpiar, validar } = TIPOS[tipo];

    useEffect(() => {
        montado.current = true;
        return () => { montado.current = false; };
    }, []);

    const cambiarTipo = (nuevo) => {
        setTipo(nuevo);
        setValor("");
        setResultado(null);
    };

    const buscar = async () => {
        const falta = !cartera ? "Selecciona una cartera." : !valor ? `Escribe el dato a buscar: ${etiqueta.toLowerCase()}.` : validar(valor);
        if (falta) {
            notificarError(falta);
            return;
        }
        setBuscando(true);
        setResultado(null);
        try {
            const respuesta = await darkListV2({ idCartera: Number(cartera), selector: tipo, dato: valor });
            if (!montado.current) return;
            if (typeof respuesta?.enListaNegra !== "boolean") throw new Error("El servidor no confirmó el resultado. Intenta de nuevo.");
            setResultado({ enLista: respuesta.enListaNegra, texto: `${articulo} ${valor}` });
        } catch (error) {
            if (montado.current) notificarError("No se pudo consultar la lista negra.", error);
        } finally {
            if (montado.current) setBuscando(false);
        }
    };

    const estado = () => {
        if (buscando) return { titulo: "Consultando la lista negra…" };
        if (resultado?.enLista) return { titulo: `${resultado.texto} SÍ está en lista negra`, tono: "alerta" };
        if (resultado) return { titulo: `${resultado.texto} no está en lista negra` };
        return { titulo: "Verifica si un dato está en lista negra", detalle: "Elige la cartera, el tipo de dato y escríbelo." };
    };

    return (
        <SeccionInformacion>
            <FormularioInformacion titulo={TITULO} onSubmit={buscar} ocupado={buscando} accion="Buscar" accionOcupado="Buscando…" ayuda={ayuda}>
                <CatalogSelect id="lista-negra-cartera" label="Cartera" value={cartera} onChange={(event) => { setCartera(event.target.value); setResultado(null); }} required />
                <div role="radiogroup" aria-label="Tipo de dato" className="flex min-h-11 rounded-lg border border-border bg-surface p-1">
                    {Object.entries(TIPOS).map(([clave, opcion]) => (
                        <label
                            key={clave}
                            className={`flex flex-1 cursor-pointer items-center justify-center rounded-md px-1.5 py-1 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-jerarquia2 ${tipo === clave ? "bg-primary" : "hover:bg-surface-secondary"}`}
                        >
                            <input type="radio" name="lista-negra-tipo" value={clave} checked={tipo === clave} onChange={() => cambiarTipo(clave)} className="sr-only" />
                            {/* El color va en el texto: los modales fijan el de las etiquetas. */}
                            <span className={tipo === clave ? "!text-primary-foreground" : "!text-foreground"}>{opcion.etiqueta}</span>
                        </label>
                    ))}
                </div>
                <FloatingInput
                    id="lista-negra-dato"
                    label={etiqueta}
                    value={valor}
                    onChange={(event) => { setValor(limpiar(event.target.value)); setResultado(null); }}
                    inputMode={tipo === "correo" ? "email" : "numeric"}
                    autoComplete="off"
                    required
                />
            </FormularioInformacion>
            <EstadoInformacion {...estado()} />
        </SeccionInformacion>
    );
};

export default DarkListContent;
