// Quanto si va a tempo nel tiro alla fune. Niente DOM: lo usano il telefono e le prove.
import { tamburo, MOLLA } from './melodie.js';

const GRAZIA = MOLLA.attesa - 60;                       // dopo l'urlo si ha questo tempo per fermarsi
const VOTI = [[55, 1, 'Perfetto!', 'bene'], [105, .6, 'Bene', 'bene'], [165, .25, 'Quasi', '']];

// Il conto di una manche. Funzione pura dei tocchi: `t` in ms dall'inizio della manche.
export function contapunti(brano, seme, { p = 0, t: n = 0, s = 0, ritardo = 90 } = {}) {
  const { colpi, molla } = tamburo(brano, seme), buoni = colpi.filter(c => !c.trappola).map(c => c.t), presi = new Set(), ultimi = [];
  const vicino = x => { let a = 0, b = buoni.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (buoni[m] <= x) a = m; else b = m; } return Math.abs(buoni[a] - x) <= Math.abs(buoni[b] - x) ? a : b; };
  const o = { punti: p, tocchi: n, scivoli: s, ritardo, ultimo: -1e9, scivolo: -1e9 };
  // TV, casse e dita hanno ognuna il suo ritardo: si cerca quello che fa combaciare meglio gli ultimi tocchi, e ci si avvicina piano
  function accorda() {
    if (ultimi.length < 8) return;
    const voto = r => ultimi.reduce((q, x) => q + Math.max(0, 1 - Math.abs(buoni[vicino(x - r)] - x + r) / 120), 0);
    let meglio = o.ritardo, v = voto(o.ritardo) * 1.05 + .2;
    for (let r = -60; r <= 350; r += 10) { const q = voto(r); if (q > v) { v = q; meglio = r; } }
    o.ritardo = Math.round(o.ritardo + Math.max(-25, Math.min(25, meglio - o.ritardo)));
  }
  // -> null (ignorato) | { voto, classe } | { scivolo: true }
  o.tocca = x => {
    if (x < 0 || x - o.ultimo < 60) return null;
    o.ultimo = x; const t = x - o.ritardo, m = molla.find(m => t >= m.da - 40 && t <= m.a);
    if (m) {
      if (t < m.da + GRAZIA || x - o.scivolo < 400) return null;
      o.scivolo = x; o.tocchi++; o.scivoli++; o.punti -= 1.5; return { scivolo: true, voto: 'Scivoli!', classe: 'male' };
    }
    o.tocchi++; ultimi.push(x); if (ultimi.length > 18) ultimi.shift();
    const i = vicino(t), e = Math.abs(buoni[i] - t); let r;
    if (presi.has(i)) { o.punti -= .4; r = { voto: 'Troppi!', classe: 'male' }; }
    else { const q = VOTI.find(([lim]) => e <= lim); if (q) { presi.add(i); o.punti += q[1]; r = { voto: q[2], classe: q[3], ok: true }; } else { o.punti -= .5; r = { voto: 'Fuori tempo', classe: 'male' }; } }
    accorda(); return r;
  };
  return o;
}
