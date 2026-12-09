import { useCallback, useEffect, useRef, useState } from 'react';
import { CircleHelp, RotateCcw } from 'lucide-react';
import { api } from '../api';
import { Notice } from './Common';

export default function GuidanceSettings() {
  const [preferences, setPreferences] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const alive = useRef(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await api('/users/me/guidance');
      if (alive.current) setPreferences(response.data);
    } catch (e) { if (alive.current) setError(e.message); }
    finally { if (alive.current) setLoading(false); }
  }, []);
  useEffect(() => {
    alive.current = true;
    const connection = e => setOnline(e.detail.online);
    const offline = () => setOnline(false);
    const restored = () => { setOnline(true); void load(); };
    window.addEventListener('meu-espaco:connection-status', connection);
    window.addEventListener('meu-espaco:connection-restored', restored);
    window.addEventListener('offline', offline);
    window.addEventListener('online', restored);
    void load();
    return () => {
      alive.current = false;
      window.removeEventListener('meu-espaco:connection-status', connection);
      window.removeEventListener('meu-espaco:connection-restored', restored);
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', restored);
    };
  }, [load]);
  async function update(reset = false) {
    if (busy || loading || !preferences || !online) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      const response = reset
        ? await api('/users/me/guidance/reset', { method: 'POST', body: {} })
        : await api('/users/me/guidance', { method: 'PATCH', body: { enabled: !preferences.enabled } });
      if (alive.current) {
        setPreferences(response.data);
        setSuccess(reset ? 'Orientações restauradas.' : 'Preferência salva.');
      }
    } catch (e) { if (alive.current) setError(e.message); }
    finally { if (alive.current) setBusy(false); }
  }
  return <section className="panel guidance-settings" aria-labelledby="guidance-heading">
    <h2 id="guidance-heading"><CircleHelp size={19} aria-hidden="true"/> Ajuda e orientações</h2>
    <Notice error={error} success={success}/>
    {loading ? <p role="status" className="muted">Carregando preferências...</p> : !preferences ?
      <button type="button" className="secondary" onClick={load}>Tentar novamente</button> : <>
      <div className="guidance-setting-row">
        <div><h3 id="guidance-switch-label">Dicas de primeiro uso</h3><p id="guidance-switch-desc" className="muted">Mostrar orientações de funcionalidades que você ainda não utilizou ou dispensou.</p></div>
        <button type="button" className="guidance-switch" role="switch" aria-checked={preferences.enabled} aria-labelledby="guidance-switch-label" aria-describedby="guidance-switch-desc" disabled={busy || !online} onClick={() => update()}><span aria-hidden="true"/></button>
      </div>
      <div className="guidance-setting-row">
        <div><h3>Restaurar orientações</h3><p className="muted">Ativar novamente todas as dicas de utilização. Seus registros não serão alterados.</p></div>
        <button type="button" className="secondary" disabled={busy || !online} onClick={() => update(true)}><RotateCcw size={15} aria-hidden="true"/> Restaurar</button>
      </div>
      {busy && <p role="status" className="muted">Salvando preferência...</p>}
    </>}
  </section>;
}
