// La pagina si accorge da sola che e' uscita una versione nuova. Prima rinfresca i file tenuti da parte dal browser, poi si puo' ricaricare.
import { VERSIONE } from './config.js';

const CONFIG = new URL('./config.js', import.meta.url).href;
const leggi = async (url, cache) => { const r = await fetch(url, { cache }); const n = r.ok ? +/VERSIONE = (\d+)/.exec(await r.text())?.[1] : 0; return n || 0; };
const gia = { get() { try { return +sessionStorage.getItem('capodanno.aggiornata') || 0; } catch { return Infinity; } }, set(n) { try { sessionStorage.setItem('capodanno.aggiornata', n); } catch { /* pazienza */ } } };

// `pronta()` viene chiamata quando i file nuovi sono gia' scaricati: al massimo una volta per versione, cosi' non si ricarica in tondo.
export function sorveglia(pronta, ogni = 45000) {
  let occupata = false, trovata = 0;
  async function guarda() {
    if (occupata || document.visibilityState !== 'visible') return;
    occupata = true;
    try {
      if (!trovata) {
        const n = await leggi(`${CONFIG}?t=${Date.now()}`, 'no-store');
        if (n > VERSIONE && gia.get() < n && await leggi(CONFIG, 'reload') === n) {
          const mie = new URL('../', CONFIG).href, file = new Set(performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(mie) && /\.(m?js|css)$/.test(u)));
          const esiti = await Promise.all([...file].map(u => fetch(u, { cache: 'reload' }).then(r => r.ok && r.arrayBuffer())));
          if (esiti.every(Boolean)) trovata = n;
        }
      }
      if (trovata && pronta(() => { gia.set(trovata); location.reload(); }) === true) trovata = 0;
    } catch { /* senza rete si riprova piu' tardi */ } finally { occupata = false; }
  }
  setInterval(guarda, ogni + Math.random() * 5000); setTimeout(guarda, 8000);
  document.addEventListener('visibilitychange', guarda);
  window.__guardaVersione = guarda;
}
