import React, { useState } from 'react';
import GlobalModal from "../../../../../../components/Modal/GlobalModal";
import ModalHeader from '../../../Administration/gespa/ModalHeader';
import CatalogSelect from '../../../../../../components/Select/CatalogSelect';
import { useUserStore } from '../../../../../../contextGlobal/userStore';
import { ACTIVE_SERVER } from '../../../../../../config/backend';
import { buscarDefinicionGespa, definirCuentaGespa } from '../../../../../../services/mark/orochi/LokiServices';

const Definition = ({ onClose }) => {
  const user = useUserStore((state) => state.user);
  const [cartera, setCartera] = useState('');
  const [cuenta, setCuenta] = useState('');
  const [situacion, setSituacion] = useState('');
  const [comentario, setComentario] = useState('');
  const [resultado, setResultado] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const buscar = async () => {
    if (!cartera || !cuenta.trim()) { setError('Selecciona una cartera e indica la cuenta.'); return; }
    setLoading(true); setError('');
    try {
      const data = await buscarDefinicionGespa({ idCuenta: cuenta.trim(), idCartera: Number(cartera), criterioBusqueda: 'Cuenta', servidor: ACTIVE_SERVER });
      setResultado(data);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || requestError.message || 'No fue posible buscar la cuenta.');
    } finally { setLoading(false); }
  };

  const definir = async () => {
    if (!situacion) { setError('Selecciona una situación.'); return; }
    setLoading(true); setError('');
    try {
      await definirCuentaGespa({ idCartera: String(cartera), idEjecutivo: String(user?.idEjecutivo ?? user?.IdEjecutivo ?? ''), selector: 'Definir', idSituacion: String(situacion), idCuenta: cuenta.trim(), comentario: comentario.trim(), servidor: ACTIVE_SERVER });
      setResultado({ message: 'Cuenta definida correctamente.' });
    } catch (requestError) {
      setError(requestError?.response?.data?.message || requestError.message || 'No fue posible definir la cuenta.');
    } finally { setLoading(false); }
  };

  return (
    <GlobalModal isOpen onClose={onClose} title="Definir cuenta" mode="content" showHeader={false} showCloseButton={false} modalClassName="modal-container modal-stable-size w-[min(92vw,48rem)] max-w-[calc(100vw-1rem)] rounded-xl border border-border bg-surface-modal p-0 text-foreground shadow-2xl">
      <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl bg-surface-modal">
        <ModalHeader onClose={onClose} />
        <div className="modal-scroll-body space-y-4 p-3 sm:p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <CatalogSelect id="definicion-cartera" label="Cartera" value={cartera} onChange={(event) => setCartera(event.target.value)} required />
            <div><label htmlFor="definicion-cuenta" className="mb-1 block text-sm font-medium">Cuenta</label><input id="definicion-cuenta" className="w-full rounded-lg border p-3" value={cuenta} onChange={(event) => setCuenta(event.target.value)} /></div>
          </div>
          <button type="button" className="inline-flex items-center justify-center gap-x-2 rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50" onClick={buscar} disabled={loading}>{loading ? 'Consultando…' : 'Buscar'}</button>
          {resultado && <pre className="max-h-40 overflow-auto rounded-lg bg-surface-secondary p-3 text-xs">{JSON.stringify(resultado, null, 2)}</pre>}
          <CatalogSelect id="definicion-situacion" label="Situación" catalogId={2} filter={{ nivel: 3104, excludeValues: [1012] }} value={situacion} onChange={(event) => setSituacion(event.target.value)} required />
          <textarea id="definicion-comentario" className="min-h-24 w-full rounded-lg border p-3" placeholder="Comentario" value={comentario} onChange={(event) => setComentario(event.target.value)} />
          <button type="button" className="inline-flex items-center justify-center gap-x-2 rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-jerarquia3 focus:outline-none focus:ring-2 focus:ring-jerarquia2 disabled:pointer-events-none disabled:opacity-50" onClick={definir} disabled={loading || !resultado}>{loading ? 'Guardando…' : 'Definir cuenta'}</button>
          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        </div>
      </div>
    </GlobalModal>
  );
};

export default Definition;
