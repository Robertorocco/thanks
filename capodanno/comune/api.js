// Collegamento al database: chiamate, orologio del server, ciclo di aggiornamento, foto.
import { SUPABASE_URL, SUPABASE_CHIAVE } from './config.js';

// In locale (test) le chiamate vanno allo stesso server che serve le pagine.
const LOCALE = ['localhost', '127.0.0.1'].includes(location.hostname);
const BASE = LOCALE ? location.origin : SUPABASE_URL;

// localStorage puo' mancare (navigazione privata, browser dentro le app): si ripiega sulla memoria.
const _mem = {};
export const memoria = {
  leggi(k) { try { return localStorage.getItem('capodanno.' + k); } catch { return _mem[k] ?? null; } },
  scrivi(k, v) {
    _mem[k] = v;
    try { v == null ? localStorage.removeItem('capodanno.' + k) : localStorage.setItem('capodanno.' + k, v); } catch { /* resta in memoria */ }
  },
};

const _q = new URLSearchParams(location.search);
// Il codice festa arriva dal link (?festa=...) e viene ricordato.
export const CODICE_FESTA = (_q.get('festa') || memoria.leggi('festa') || '').trim();
if (CODICE_FESTA) memoria.scrivi('festa', CODICE_FESTA);

export class ErroreRete extends Error {}

// Chiama una funzione del server. Lancia ErroreRete se la rete non va; gli errori di gioco tornano come {ok:false,...}.
export async function chiama(nome, params = {}, { attesa = 6000 } = {}) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), attesa);
  try {
    const r = await fetch(`${BASE}/rest/v1/rpc/${nome}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_CHIAVE },
      body: JSON.stringify(params), signal: stop.signal, cache: 'no-store',
    });
    if (!r.ok) throw new ErroreRete(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    throw e instanceof ErroreRete ? e : new ErroreRete(e?.message || 'rete');
  } finally { clearTimeout(timer); }
}

// --- orologio del server: si tiene la misura fatta col giro di rete piu' corto fra le ultime 20 ---
// Il tempo base e' performance.now(), che non salta se il telefono corregge l'ora.
const _misure = [];
let _scarto = Date.now() - performance.now();
export const oraServer = () => performance.now() + _scarto;
function misura(ora, t0, t1) {
  _misure.push({ giro: t1 - t0, scarto: ora - (t0 + t1) / 2 });
  if (_misure.length > 20) _misure.shift();
  _scarto = _misure.reduce((a, b) => (b.giro <= a.giro ? b : a)).scarto;
}

// Ciclo di aggiornamento. suStato(vista) solo quando qualcosa cambia; suRete(true|false) quando la rete torna o manca.
// Restituisce { subito(), ferma() }. subito() forza una lettura (dopo un'azione dell'utente).
export function avviaStato({ token = null, ogni = 700, suStato, suRete = () => {} }) {
  let ver = null, vista = null, vivo = true, timer = null, inCorso = false, ancora = false, errori = 0, inLinea = null;
  async function giro() {
    if (!vivo) return;
    if (inCorso) { ancora = true; return; }
    inCorso = true; clearTimeout(timer);
    try {
      const t0 = performance.now();
      const r = await chiama('stato', { p_festa: CODICE_FESTA, p_token: token, p_ver: ver }, { attesa: 5000 });
      const t1 = performance.now();
      if (!vivo) return;
      if (r.ora) misura(r.ora, t0, t1);
      errori = 0;
      if (inLinea !== true) { inLinea = true; suRete(true); }
      if (!r.uguale) {
        ver = r.ok ? r.ver : null; vista = r;
        try { suStato(r); } catch (e) { console.error(e); }
      }
    } catch (e) {
      if (++errori >= 3 && inLinea !== false) { inLinea = false; suRete(false); }
    } finally {
      inCorso = false;
      if (vivo) {
        let fra = errori ? Math.min(400 * errori, 2500) : ogni;
        // una lettura subito dopo la scadenza della fase, con un po' di sfasamento fra i telefoni
        const fine = vista?.fase_fine;
        if (!errori && fine && !vista.pausa) {
          const manca = fine - oraServer() + 40 + Math.random() * 120;
          if (manca > 0 && manca < fra) fra = manca;
        }
        if (ancora) { ancora = false; fra = 0; }
        clearTimeout(timer); timer = setTimeout(giro, fra);
      }
    }
  }
  const torna = () => { if (document.visibilityState === 'visible') { _misure.length = 0; giro(); } };
  document.addEventListener('visibilitychange', torna);
  addEventListener('online', giro);
  giro();
  return {
    subito: giro,
    ferma() { vivo = false; clearTimeout(timer); document.removeEventListener('visibilitychange', torna); removeEventListener('online', giro); },
  };
}

// Foto di un giocatore {id, foto_ver} -> {normale,triste,felice}. Una sola richiesta per versione, riprova se la rete cade.
const _foto = new Map();
export function fotoDi(g) {
  const k = `${g.id}.${g.foto_ver}`;
  if (!_foto.has(k)) {
    _foto.set(k, (async () => {
      for (let i = 0; ; i++) {
        try {
          const r = await chiama('foto', { p_festa: CODICE_FESTA, p_id: g.id }, { attesa: 15000 });
          if (r.ok) return { normale: r.normale, triste: r.triste, felice: r.felice };
          _foto.delete(k); return null;
        } catch { await new Promise(s => setTimeout(s, Math.min(1000 * (i + 1), 5000))); }
      }
    })());
  }
  return _foto.get(k);
}
