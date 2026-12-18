import React, { useState } from "react";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import QueryBuilder from "../QueryBuilder";
import ModalConsultaGeneralesHeader from "./ModalConsultaGeneralesHeader";

export default function ModalConsultaGenerales() {
  const jerarquia = useUserStore((state) => state.user?.Jerarquía ?? state.user?.jerarquia ?? 0);
  const [idCartera, setIdCartera] = useState("");
  const [idProducto, setIdProducto] = useState("");
  const [tipoResultado, setTipoResultado] = useState("1");

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <div className="shrink-0">
        <ModalConsultaGeneralesHeader
          jerarquia={jerarquia}
          tipoResultado={tipoResultado}
          onTipoResultadoChange={setTipoResultado}
          idCartera={idCartera}
          onCarteraChange={(value) => { setIdCartera(value); setIdProducto(""); }}
          idProducto={idProducto}
          onProductoChange={setIdProducto}
        />
      </div>
      <QueryBuilder idCartera={idCartera} idProducto={idProducto} tipoResultado={tipoResultado} />
    </div>
  );
}
