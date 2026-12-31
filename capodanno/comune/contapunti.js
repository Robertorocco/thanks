// Quanto si va a tempo nel tiro alla fune. Niente DOM: lo usano il telefono e le prove.
import { tamburo } from './melodie.js';

const VOTI = [[55, 1, 'Perfetto!', 'bene'], [105, .6, 'Bene', 'bene'], [165, .25, 'Quasi', '']];
const PESO = .68;                                       // tarato perche' una manche duri circa 25 secondi
const LASCIA = 190;                                      // si puo' lasciare un attimo prima della fine
export const SERIE = [[14, 1.5], [6, 1.25]];             // colpi giusti di fila -> quanto vale ogni tiro
export const moltiplica = n => SERIE.find(([k]) => n >= k)?.[1] || 1;

// Al server si manda un solo numero per scivoli e strappi: strappi * 1000 + scivoli.
export const impacca = o => o.ori * 1000 + o.scivoli;
export const spacca = s => ({ scivoli: (s | 0) % 1000, ori: Math.floor((s | 0) / 1000) });

// Il conto di una manche. Funzione pura dei tocchi: `x` in ms dall'inizio della manche.
export function contapunti(brano, seme, { p = 0, t: n = 0, s = 0, ritardo = 90 } = {}) {
  const { colpi } = tamburo(brano, seme), buoni = colpi.map(c => c.t), presi = new Set(), ultimi = [];
  const vicino = x => { let a = 0, b = buoni.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (buoni[m] <= x) a = m; else b = m; } return Math.abs(buoni[a] - x) <= Math.abs(buoni[b] - x) ? a : b; };
  const o = { punti: p, tocchi: n, ...spacca(s), ritardo, serie: 0, ultimo: -1e9, tenuta: null };
  let passati = 0;
  // TV, casse e dita hanno ognuna il suo ritardo: si cerca quello che fa combaciare meglio gli ultimi tocchi, e ci si avvicina piano
  function accorda() {
    if (ultimi.length < 8) return;
    const voto = r => ultimi.reduce((q, x) => q + Math.max(0, 1 - Math.abs(buoni[vicino(x - r)] - x + r) / 120), 0);
    let meglio = o.ritardo, v = voto(o.ritardo) * 1.05 + .2;
    for (let r = -60; r <= 350; r += 10) { const q = voto(r); if (q > v) { v = q; meglio = r; } }
    o.ritardo = Math.round(o.ritardo + Math.max(-25, Math.min(25, meglio - o.ritardo)));
  }
  const giusto = q => { o.serie++; o.punti += PESO * q * moltiplica(o.serie); }, sbagliato = q => { o.serie = 0; o.punti -= PESO * q; };
  // Dito giu' -> null (ignorato) | { voto, classe, ok?, tieni?: ms che mancano, oro? }
  o.tocca = x => {
    if (x < 0 || o.tenuta || x - o.ultimo < 60) return null;
    o.ultimo = x; o.tocchi++; ultimi.push(x); if (ultimi.length > 18) ultimi.shift();
    const t = x - o.ritardo, i = vicino(t), e = Math.abs(buoni[i] - t), c = colpi[i]; let r;
    if (presi.has(i)) { sbagliato(.4); r = { voto: 'Troppi!', classe: 'male' }; }
    else {
      const q = VOTI.find(([lim]) => e <= lim);
      if (!q) { sbagliato(.5); r = { voto: 'Fuori tempo', classe: 'male' }; }
      else {
        presi.add(i); r = { voto: q[2], classe: q[3], ok: true };
        if (c.tipo === 'oro') { giusto(1.2 + 1.8 * q[1]); o.ori++; Object.assign(r, { voto: 'OH ISSA!', classe: 'oro', oro: true }); }
        else giusto(q[1]);
        if (c.tipo === 'tieni') { o.tenuta = c; Object.assign(r, { voto: 'Tieni!', classe: 'oro', tieni: c.fine - t }); }
      }
    }
    accorda(); return r;
  };
  // Dito su: lasciare prima del tempo fa scivolare.
  o.lascia = x => {
    const c = o.tenuta; if (!c) return null; const fatto = o.avanza(x); if (fatto) return fatto;
    o.tenuta = null; o.tocchi++; o.scivoli++; sbagliato(1); return { voto: 'Scivoli!', classe: 'male', scivolo: true };
  };
  // Il tempo passa: tenuta finita bene? un colpo saltato rompe la serie.
  o.avanza = x => {
    const t = x - o.ritardo; while (passati < buoni.length && buoni[passati] < t - 230) { if (!presi.has(passati)) o.serie = 0; passati++; }
    const c = o.tenuta; if (!c || t < c.fine - LASCIA) return null;
    o.tenuta = null; o.tocchi++; giusto(1.4); return { voto: 'Tenuta!', classe: 'bene', ok: true, finita: true };
  };
  return o;
}
