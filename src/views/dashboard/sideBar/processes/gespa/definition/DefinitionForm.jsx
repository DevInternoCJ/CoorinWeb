import { useErrorToast } from "../../../../../../hooks/useErrorToast";
import React, { useState } from 'react';
import CatalogSelect from '../../../../../../components/Select/CatalogSelect';
import { modalButton } from '../../../../../../components/Modal/modalStyles';
import { useUserStore } from '../../../../../../contextGlobal/userStore';
import { ACTIVE_SERVER } from '../../../../../../config/backend';
import { buscarDefinicionGespa, definirCuentaGespa } from '../../../../../../services/mark/orochi/LokiServices';

// Contenido reutilizable: se muestra en su propio modal y como pestaña de Procesos.
const DefinitionForm = () => {
  const user = useUserStore((state) => state.user);
  const [cartera, setCartera] = useState('');
  const [cuenta, setCuenta] = useState('');
  const [situacion, setSituacion] = useState('');
  const [comentario, setComentario] = useState('');
  const [resultado, setResultado] = useState(null);
  const [loading, setLoading] = useState(false);
  const [, setError] = useErrorToast();

  const buscar = async () => {
    if (!cartera || !cuenta.trim()) { setError('Selecciona una cartera e indica la cuenta.'); return; }
    setLoading(true); setError('');
    try {
      const data = await buscarDefinicionGespa({ idCuenta: cuenta.trim(), idCartera: Number(cartera), criterioBusqueda: 'Cuenta', servidor: ACTIVE_SERVER });
      setResultado(data);
    } catch (requestError) {
      setError('No fue posible buscar la cuenta.', requestError);
    } finally { setLoading(false); }
  };

  const definir = async () => {
    if (!situacion) { setError('Selecciona una situación.'); return; }
    setLoading(true); setError('');
    try {
      await definirCuentaGespa({ idCartera: String(cartera), idEjecutivo: String(user?.idEjecutivo ?? user?.IdEjecutivo ?? ''), selector: 'Definir', idSituacion: String(situacion), idCuenta: cuenta.trim(), comentario: comentario.trim(), servidor: ACTIVE_SERVER });
      setResultado({ message: 'Cuenta definida correctamente.' });
    } catch (requestError) {
      setError('No fue posible definir la cuenta.', requestError);
    } finally { setLoading(false); }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <CatalogSelect id="definicion-cartera" label="Cartera" value={cartera} onChange={(event) => setCartera(event.target.value)} required />
        <div><input id="definicion-cuenta" aria-label="Cuenta" placeholder="Cuenta *" className="w-full rounded-lg border border-border bg-surface-secondary p-3 text-sm text-foreground focus:border-jerarquia2 focus:outline-none focus:ring-2 focus:ring-jerarquia2" value={cuenta} onChange={(event) => setCuenta(event.target.value)} /></div>
      </div>
      <button type="button" className={modalButton.primary} onClick={buscar} disabled={loading}>{loading ? 'Consultando…' : 'Buscar'}</button>
      {resultado && <pre className="max-h-40 overflow-auto rounded-lg bg-surface-secondary p-3 text-xs">{JSON.stringify(resultado, null, 2)}</pre>}
      <CatalogSelect id="definicion-situacion" label="Situación" catalogId={2} filter={{ nivel: 3104, excludeValues: [1012, 1014] }} value={situacion} onChange={(event) => setSituacion(event.target.value)} required />
      <textarea id="definicion-comentario" aria-label="Comentario" className="block min-h-24 w-full rounded-lg border border-border bg-surface-secondary p-3 text-sm text-foreground focus:border-jerarquia2 focus:outline-none focus:ring-2 focus:ring-jerarquia2" placeholder="Comentario" value={comentario} onChange={(event) => setComentario(event.target.value)} />
      <button type="button" className={modalButton.primary} onClick={definir} disabled={loading || !resultado}>{loading ? 'Guardando…' : 'Definir cuenta'}</button>
    </div>
  );
};

export default DefinitionForm;
