import React, { useState, forwardRef, useImperativeHandle } from "react";
import FloatingSelect from "../../../../../../components/Select/FloatingSelect";

const CapturaVisitsF7 = forwardRef(({ disabled = false }, ref) => {
  // Estados para los campos
  const [energia, setEnergia] = useState("");
  const [acuse, setAcuse] = useState("");
  const [fotografia, setFotografia] = useState("");
  const [medidor, setMedidor] = useState("");
  // Sanitizador para número de medidor: elimina control-chars, fuerza mayúsculas y permite solo A-Z0-9
  const sanitizeMedidor = (value, maxLen = 15) => {
    if (!value) return "";
    let out = "";
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      if (code >= 32) out += value[i];
    }
    out = out.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (out.length > maxLen) out = out.slice(0, maxLen);
    return out;
  };
  
  // Clases dinámicas para campos deshabilitados
  const disabledClasses = disabled ? "bg-surface-secondary cursor-not-allowed opacity-60" : "bg-surface-secondary";

  // Exponer datos y métodos al padre vía ref
  useImperativeHandle(ref, () => ({
    getData: () => ({
      energiaElectrica: energia === "Si" ? true : energia === "No" ? false : null,
      acuseRequerimiento: acuse === "Si" ? true : acuse === "No" ? false : null,
      fotografiaPredio: fotografia === "Si" ? true : fotografia === "No" ? false : null,
      numeroMedidor: medidor || null
    }),
    reset: () => {
      setEnergia("");
      setAcuse("");
      setFotografia("");
      setMedidor("");
    }
  }), [energia, acuse, fotografia, medidor]);

  return (
  <div className={`area-f7 p-2 rounded mb-2 w-full mx-auto ${disabled ? 'opacity-70' : ''}`}>
    <h3 className="font-bold text-sm mb-2">Energía Eléctrica (F7)</h3>
    <div className="grid grid-cols-1 gap-2">
      <div className="w-full min-w-0">
        <FloatingSelect
          id="energia-select-f7"
          label="¿Cuenta con energía eléctrica?"
          value={energia}
          onChange={(e) => setEnergia(e.target.value)}
          options={[{ value: "Si", label: "Sí" }, { value: "No", label: "No" }]}
          disabled={disabled}
        />
      </div>
      <div className="w-full">
        <FloatingSelect
          id="acuse-select-f7"
          label="¿Cuenta con acuse de cobro?"
          value={acuse}
          onChange={(e) => setAcuse(e.target.value)}
          options={[{ value: "Si", label: "Sí" }, { value: "No", label: "No" }]}
          disabled={disabled}
        />
      </div>
      <div className="w-full">
        <FloatingSelect
          id="foto-select-f7"
          label="¿Cuenta con fotografía del predio?"
          value={fotografia}
          onChange={(e) => setFotografia(e.target.value)}
          options={[{ value: "Si", label: "Sí" }, { value: "No", label: "No" }]}
          disabled={disabled}
        />
      </div>
      <div className="relative w-full">
        <input
          type="text"
          className={`peer p-4 block w-full ${disabledClasses} border-transparent rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-jerarquia1 focus:border-jerarquia1 focus:pt-6 focus:pb-2 not-placeholder-shown:pt-6 not-placeholder-shown:pb-2 autofill:pt-6 autofill:pb-2`}
          id="medidor-input-f7"
          placeholder=" "
          value={medidor}
          maxLength={15}
          onChange={(e) => setMedidor(sanitizeMedidor(e.target.value, 15))}
          onBlur={() => setMedidor((v) => v.trim().slice(0, 15))}
          onPaste={(e) => {
            e.preventDefault();
            const text = (e.clipboardData || window.clipboardData).getData("text");
            setMedidor(sanitizeMedidor(text, 15));
          }}
          disabled={disabled}
          style={{ color: 'var(--color-jerarquia3)' }}
        />
        <label
          htmlFor="medidor-input-f7"
          className="absolute top-0 start-0 p-4 h-full truncate pointer-events-none transition ease-in-out duration-100 border border-transparent text-xs peer-focus:-translate-y-4 peer-focus:text-muted-foreground peer-[:not(:placeholder-shown)]:-translate-y-4 peer-[:not(:placeholder-shown)]:text-muted-foreground"        >
          Número de medidor
        </label>
      </div>
    </div>
  </div>
  );
});

export default CapturaVisitsF7;
