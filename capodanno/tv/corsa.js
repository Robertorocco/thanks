// La corsa dei cavalli sulla TV: pista ad anello vista dall'alto, tutti insieme, con la classifica dal vivo nel prato.
// Le posizioni arrivano a scatti (i telefoni le mandano ogni 350 ms): si mostra la corsa con un secondo di ritardo e si riempiono i vuoti.
import { div } from './regia.js';
import { cartello, giocatore, inLinea } from './scene.js';
import { gente } from './sfide.js';
import { podio } from './quiz.js';
import { creaCavallo, colore } from '../comune/cavallo.js';
import { ostacoli, arco, VMAX } from '../comune/corsa.js';

const K = '#0b0f26', CX = 960, CY = 600, DRITTO = 510, RX = 310, RY = 326, MEZZA = 94, DIETRO = 950;
const ARCO = Math.PI * RX, GIRO = 4 * DRITTO + 2 * ARCO, VIA = 190;      // VIA = dove sta il traguardo sul rettilineo davanti
// punto della pista: p = giri fatti (0 = traguardo), o = corsia da -1 (interna) a 1 (esterna). In senso antiorario: davanti si va a destra.
function punto(p, o) {
  let s = (((p * GIRO + VIA) % GIRO) + GIRO) % GIRO; const w = o * MEZZA;
  if (s < 2 * DRITTO) return { x: CX - DRITTO + s, y: CY + RY + w, dx: 1 };
  s -= 2 * DRITTO; if (s < ARCO) { const a = s / RX; return { x: CX + DRITTO + Math.sin(a) * (RX + w), y: CY + Math.cos(a) * (RY + w), dx: Math.cos(a) }; }
  s -= ARCO; if (s < 2 * DRITTO) return { x: CX + DRITTO - s, y: CY - RY - w, dx: -1 };
  s -= 2 * DRITTO; const a = s / RX; return { x: CX - DRITTO - Math.sin(a) * (RX + w), y: CY - Math.cos(a) * (RY + w), dx: -Math.cos(a) };
}
const scala = y => .74 + .26 * (y - (CY - RY - MEZZA)) / (2 * (RY + MEZZA));
const TINTE = [['#ef3e4a', '#fff4dc'], ['#e0a93c', '#f2c35a'], ['#28a869', '#3ecf8e']];
function disegnaPista(oo, lunga) {
  const q = (p, o) => punto(p, o), L = (a, b, su = 0) => `M${a.x.toFixed(1)},${(a.y - su).toFixed(1)} L${b.x.toFixed(1)},${(b.y - su).toFixed(1)}`;
  const siepi = oo.map(o => { const a = q(o.x / lunga, -1), b = q(o.x / lunga, 1), [c1, c2] = TINTE[o.tipo]; return `<path d="${L(a, b)}" stroke="${K}" stroke-opacity=".35" stroke-width="22"/><path d="${L(a, b, 13)}" stroke="${K}" stroke-width="30"/><path d="${L(a, b, 13)}" stroke="${c1}" stroke-width="18"/><path d="${L(a, b, 13)}" stroke="${c2}" stroke-width="18" stroke-dasharray="16 20"/>`; }).join('');
  const a = q(0, -1), scacchi = Array.from({ length: 24 }, (_, i) => `<rect x="${a.x - 15 + (i % 3) * 10}" y="${a.y + Math.floor(i / 3) * MEZZA / 4}" width="10" height="${MEZZA / 4}" fill="${(i % 3 + Math.floor(i / 3)) % 2 ? '#fff4dc' : K}"/>`).join('');
  return `<svg class="scenografia" viewBox="0 0 1920 1080" fill="none" stroke-linecap="round">${siepi}${scacchi}</svg>`;
}

export function corsaGara(r, c, v) {
  const d = v.partita.sfida.dati, ids = [...v.partita.cerchio], n = ids.length, misura = n <= 5 ? 205 : n <= 9 ? 178 : 156, M = new Map();
  r.persone.solo([], 250);
  const pista = c.metti(div('cor-pista'), r.strati.dietro); pista.innerHTML = disegnaPista(ostacoli(d.seme, d.lunga), d.lunga);
  const tab = c.metti(div(`cor-classifica c${Math.ceil(n / 5)}`), r.strati.dietro);
  ids.forEach((id, i) => {
    const g = giocatore(v, id); if (!g) return; const cav = creaCavallo(g, i, { foto: q => r.persone.foto(q) }), e = c.metti(div('cor-tv'), r.strati.persone), nome = div('cor-nome', g.nick); nome.style.background = colore(i); e.append(cav.el, nome);
    const riga = div('cor-riga'), num = div('num'), tot = div('tot'), bollo = div('bollo'); bollo.style.background = colore(i); riga.append(num, bollo, div('nome', g.nick), tot); tab.append(riga);
    M.set(id, { id, cav, e, nome, riga, num, tot, corsia: n > 1 ? -.86 + 1.72 * i / (n - 1) : 0, fila: n > 5 ? (i % 3) * 11 : 0, prove: [], x: 0, v: 0, verso: 1, arrivo: null, mostrato: false });
  });
  c.allaFine(() => { for (const m of M.values()) m.cav.distruggi(); });
  const da = d.da, prima = new Set();
  const segna = v => {
    const C = v.partita?.corsa || {}, cerchio = v.partita?.cerchio || [];
    for (const [id, m] of M) {
      const g = C.gare?.[id]; if (g && g[0] !== m.prove.at(-1)?.[0]) { m.prove.push(g); if (m.prove.length > 12) m.prove.shift(); }
      if (C.tempi?.[id] != null) m.arrivo = C.tempi[id];
      m.e.classList.toggle('assente', !inLinea(v, id) || !cerchio.includes(id));
    }
  };
  segna(v);
  if (c.adesso() > da + 2000) for (const m of M.values()) { const g = m.prove.at(-1); if (g) m.x = g[1]; if (m.arrivo != null) { m.mostrato = true; prima.add(m.id); } }   // TV ricaricata a meta' corsa
  c.alle(0, tardi => { if (!tardi) r.suoni.suona('tromba'); });
  for (const k of [3, 2, 1]) c.alle(da - k * 1000, tardi => { if (tardi) return; r.suoni.suona('tic', k === 1); cartello(c, String(k), 'cor-conta', c.adesso(), 820); });
  c.alle(da, () => { r.suoni.foga(false); r.suoni.musica('galoppo'); }, { sempre: true });
  c.alle(da, tardi => { if (tardi) return; r.suoni.suona('segnale'); cartello(c, 'VIA!', 'cor-conta verde', c.adesso(), 1100); });

  let ordina = 0, foga = false;
  c.ogniFrame(t => {
    const T = t - da - DIETRO;
    for (const m of M.values()) {
      const P = m.prove, u = P.at(-1); let x = 0, vel = 0, g = u;
      if (u && T > 0) {
        let j = P.length - 1; while (j > 0 && P[j][0] > T) j--;
        const a = P[j], b = P[j + 1]; g = b || a;
        if (b && T >= a[0]) { const q = (T - a[0]) / Math.max(1, b[0] - a[0]); x = a[1] + (b[1] - a[1]) * q; vel = a[2] + (b[2] - a[2]) * q; }
        else { x = a[1] + a[2] * Math.max(0, Math.min(1200, T - a[0])) / 1000; vel = a[2]; }
      }
      x = Math.min(x, d.lunga); const giunto = m.arrivo != null && T >= m.arrivo;
      if (giunto) { const s = Math.min(2.4, (T - m.arrivo) / 1000); x = d.lunga + 13 * s - 13 * s * s / 4.8; vel = 13 * (1 - s / 2.4); }
      m.x += Math.max(0, x - m.x) * .3; if (x - m.x > 25) m.x = x; m.v += (vel - m.v) * .2;
      const q = punto((m.x - m.fila * Math.max(0, 1 - m.x / 60)) / d.lunga, m.corsia), k = scala(q.y), w = misura * k, h = g ? arco(m.x, g[3], g[2]) : { h: 0, a: 0 }, verso = Math.abs(q.dx) > .12 ? Math.sign(q.dx) : m.verso;
      if (verso !== m.verso) { m.verso = verso; m.e.classList.toggle('indietro', verso < 0); }
      if (m.w !== (m.w = Math.round(w))) m.e.style.setProperty('--cav', `${m.w}px`);
      m.e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; m.e.style.zIndex = Math.round(q.y);
      const urto = g && !giunto && m.x >= g[4] && m.x < g[4] + 5; m.cav.muovi(Math.min(1.25, m.v / VMAX), h.h, h.a, !!(g && g[5] & 8 && T < 1100 && m.v < 1)); m.cav.classe('scatta', g && g[5] & 1 && !giunto); m.cav.classe('urtato', urto);
      if (giunto && !m.mostrato) { m.mostrato = true; prima.add(m.id); m.cav.umore('felice'); r.suoni.suona(prima.size === 1 ? 'vittoria' : 'moneta'); if (prima.size === 1) { const z = punto(0, 0); r.particelle.coriandoli(60); r.particelle.stelline(z.x, z.y - 60, 14); } }
    }
    if (!foga && T > 0) { let primo = 0; for (const m of M.values()) primo = Math.max(primo, m.x); if (primo > d.lunga * .72) { foga = true; r.suoni.foga(true); } }   // ultimo tratto: la musica corre di piu'
    if (t > ordina) {
      ordina = t + 400; const o = [...M.values()].sort((a, b) => (b.mostrato - a.mostrato) || (a.mostrato ? a.arrivo - b.arrivo : b.x - a.x));
      o.forEach((m, i) => { m.riga.style.order = i; const s = String(i + 1); if (m.num.textContent !== s) m.num.textContent = s; const f = m.mostrato ? `${(m.arrivo / 1000).toFixed(1).replace('.', ',')}` : ''; if (m.tot.textContent !== f) m.tot.textContent = f; m.riga.classList.toggle('primo', i === 0 && T > 0); m.nome.classList.toggle('su', n <= 5 || (i < 3 && T > 1500)); });
    }
  });
  return { aggiorna: segna };
}

export function corsaPodio(r, c, v) {
  const C = v.partita.corsa || {}, t = id => C.tempi?.[id]; gente(r, c, v, v.partita.cerchio);
  return podio(r, c, v, C.ordine || [], id => (t(id) != null ? `${(t(id) / 1000).toFixed(2).replace('.', ',')} s` : `${Math.round(C.gare?.[id]?.[1] || 0)} m`));
}
