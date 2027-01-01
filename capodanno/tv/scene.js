// Le scene, una funzione per fase: (regia, copione, vista) -> { aggiorna(vista) }.
// Ogni scena dichiara tutto quello che serve (chi c'e', dove, con che indicatori): cosi' si puo' arrivare da qualunque altra fase, o a meta'.
import { div, oggetto } from './regia.js';
import * as D from './disposizioni.js';
import { tutorial } from './tutorial.js';
import { sfidaVia, sfida, sfidaEsito } from './sfide.js';
import { quizVoto, quizPodio } from './quiz.js';
import { corsaPodio } from './corsa.js';
import { disegnoTema, disegnoVoto, disegnoPodio } from './disegno.js';
import { squadre, funeVia, fune, funeEsito, SQUADRE } from './fune.js';

export const nudo = { umore: 'normale', cuori: null, contaShot: false, colpi: null, kill: null, scudo: false, evidenzia: false, nome: true, scelto: false, cappello: null };
export const giocatore = (v, id) => v.giocatori?.find(g => g.id === id);
export const inLinea = (v, id) => giocatore(v, id)?.online !== false;
const verso = (da, a) => (a.x >= da.x ? 'dx' : 'sx');

export function cartello(c, testo, cls = '', dopo = 0, dura = 0) {
  const e = div(`cartello ${cls}`, testo);
  const t = c.adesso();
  c.alle(Math.max(dopo, 0), () => { c.metti(e, c.r.strati.hud); if (dura) c.alle(dopo + dura, () => { e.classList.add('via'); c.alle(dopo + dura + 350, () => e.remove(), { sempre: true }); }, { sempre: true }); }, { sempre: !dura || t < dopo + dura - 500 });
  return e;
}

// ================================================================== lobby
function lobby(r, c, v, prima, cambi) {
  let firma = null, brinda = new Map(), beveva = new Set(), primo = true, ultimo = v;
  const buio = c.metti(div('buio'), r.strati.persone), insegna = c.metti(div('insegna'), r.strati.effetti);
  insegna.append(div('catena'), div('catena c2'), div('neon', 'SHOT!'), oggetto('shot', 'neon-shot'));

  function disponi(v, cambi) {
    const gg = (v.giocatori || []).filter(g => !g.uscito), adesso = c.adesso();
    for (const [id, fine] of brinda) if (adesso >= fine) brinda.delete(id);
    // chi ha appena confermato: si beve davanti a tutti, poi torna al suo posto
    for (const g of gg) if (beveva.has(g.id) && !g.deve_bere) {
      const p = r.persone.get(g.id); if (!p) continue;
      brinda.set(g.id, adesso + 3300); p.sopra(null);
      p.anima('beve-shot', 'esulta'); r.suoni.suona('shot');
      c.alle(adesso + 1500, () => { const q = r.punto(p, 'cuore'); r.particelle.cuoricini(q.x, q.y, 10); r.suoni.suona('cuoresu'); p.mostra({ cuori: giocatore(ultimo, g.id)?.cuori ?? 3, umore: 'felice', evidenzia: false }); });
      c.alle(adesso + 3320, () => { p.posa('fermo'); p.mostra({ umore: 'normale' }); disponi(ultimo); }, { sempre: true });
    }
    beveva = new Set(gg.filter(g => g.deve_bere).map(g => g.id));
    const davanti = gg.filter(g => g.deve_bere || brinda.has(g.id)), altri = gg.filter(g => !davanti.includes(g));
    const nuova = davanti.map(g => g.id).join() + '|' + altri.map(g => g.id).join();
    if (nuova !== firma) {
      let posti;
      if (davanti.length) { const b = D.brindisi(davanti.length, altri.length); posti = [...davanti.map((g, i) => [g, b.bevono[i]]), ...altri.map((g, i) => [g, b.altri[i]])]; buio.style.zIndex = b.due ? 700 : 850; }
      else { const s = D.salotto(gg.length); posti = gg.map((g, i) => [g, s[i]]); }
      if (davanti.length && !firma?.split('|')[0]) c.alle(c.adesso() + 500, () => r.suoni.suona('chiamata'));
      posti.forEach(([g, q], i) => {
        const p = r.persone.get(g.id); if (!p || !q) return;
        if (primo) p.azzera();
        if (!p.in) {
          p.metti(q.x, q.y, q.h);
          if (cambi?.nuovi?.includes(g.id) && !primo) { p.anima('entra'); r.suoni.suona('ingresso'); c.alle(c.adesso() + 320, () => r.particelle.scoppio(q.x, q.y - 10, { n: 16, forza: 300, r: 8, g: 100, vita: .6 })); }
        } else p.vai(q.x, q.y, q.h, { dur: primo ? 1000 : 800, ritardo: primo ? i * 25 : 0, cammina: !brinda.has(g.id) });
      });
      firma = nuova;
    }
    for (const g of gg) {
      const p = r.persone.get(g.id); if (!p) continue;
      const beve = g.deve_bere;
      if (!brinda.has(g.id)) {
        p.mostra({ ...nudo, cuori: g.cuori, contaShot: true, online: g.online !== false, evidenzia: beve, umore: beve ? 'triste' : 'normale' });
        if (beve && !p._sopra) p.sopra(oggetto('shot', 'chiama')); else if (!beve && p._sopra) p.sopra(null);
        if (beve && p._posa === 'fermo') p.posa('triste'); else if (!beve && p._posa === 'triste') p.posa('fermo');
      } else p.mostra({ online: g.online !== false });
    }
    if (cambi?.usciti?.length && !primo) r.suoni.suona('uscita');
    buio.classList.toggle('su', !!davanti.length); insegna.classList.toggle('su', !!davanti.length); r.sofa?.classList.toggle('basso', gg.length > 24);
    primo = false;
  }
  disponi(v, cambi);
  return { aggiorna(v, _p, cambi) { ultimo = v; disponi(v, cambi); } };
}

// ================================================================== 007: cerchio
function mettiInCerchio(r, v, ids, { dur = 700, ease, cammina = false, ritardo = 0 } = {}) {
  const posti = D.assegnaCerchio(ids, r.posti);
  r.posti = new Map(posti.map(p => [p.id, p.u]));
  posti.forEach((q, i) => r.persone.get(q.id)?.vai(q.x, q.y, q.h, { dur, ease, cammina, ritardo: ritardo * i }));
  return posti;
}
const stato7 = (v, id) => v.partita?.stato?.[id] || {};

function raduno(r, c, v) {
  const ids = v.partita?.cerchio || [];
  r.persone.solo(ids, 400);
  for (const id of ids) { const p = r.persone.get(id); if (!p) continue; p.azzera(); p.mostra({ ...nudo, online: inLinea(v, id) }); }
  const eta = c.partenza;
  // arrivano camminando: da dove erano in salotto, o dai lati se la pagina si e' appena aperta
  for (const [i, id] of ids.entries()) { const p = r.persone.get(id); if (p && !p.in && eta < 2500) p.metti(i % 2 ? 2050 : -130, 900, 200); }
  mettiInCerchio(r, v, ids, { dur: eta < 2500 ? 1500 : 0, cammina: true, ritardo: Math.min(70, 900 / Math.max(1, ids.length)) });
  c.alle(0, () => { r.suoni.suona('transizione'); const o = c.metti(div('iride'), r.strati.hud); c.alle(1500, () => o.remove(), { sempre: true }); });
  const q = D.centroCerchio(ids.length), t = div('titolo007'), O = 'stroke="#0b0f26" stroke-width="34" stroke-linejoin="round" paint-order="stroke" fill="#ffc83d"';
  // il 7 e' una pistola, come si deve
  t.innerHTML = `<svg viewBox="0 0 720 300"><g><text x="20" y="255" ${O}>0</text></g><g><text x="205" y="255" ${O}>0</text></g><g><path d="M520,48 h178 v-16 h14 v58 h-120 q0,44 -44,40 z" ${O}/><text x="385" y="255" ${O}>7</text><path d="M560,62 h130" stroke="#fff4dc" stroke-width="9" stroke-linecap="round"/></g></svg>`;
  t.style.top = `${q.y}px`; t.style.scale = Math.min(1, q.lato / 260).toFixed(2); const cifre = t.querySelectorAll('g');
  [900, 1400, 1900].forEach((ms, i) => c.alle(ms, tardi => { if (!t.isConnected) c.metti(t, r.strati.dietro); cifre[i].classList.add('su'); if (!tardi) { r.suoni.suona('sparo'); r.scossa(); } }, { sempre: true }));
  [3000, 3500, 4000].forEach((ms, i) => c.alle(ms, () => r.suoni.suona(i === 2 ? 'ricarica' : 'tamburo')));
  c.alle(3600, () => { for (const id of ids) { const p = r.persone.get(id), s = stato7(v, id); p?.mostra({ colpi: s.colpi ?? 0, kill: s.kill ?? 0 }); } }, { sempre: true });
  c.alle(4650, () => t.classList.add('via'), { sempre: true });
  tutorial(r, c, '007', 4700, v.fase_fine - v.fase_inizio - 200);
  return {};
}

function scelta(r, c, v) {
  const ids = v.partita?.cerchio || []; let ultima = v, prec = null, fatti = new Set();
  r.persone.solo(ids, 300);
  for (const id of ids) { const p = r.persone.get(id); if (!p) continue; const s = stato7(v, id); p.azzera(); p.mostra({ ...nudo, colpi: s.colpi ?? 0, kill: s.kill ?? 0, online: inLinea(v, id), scelto: !!s.scelto }); if (s.scelto) fatti.add(id); }
  mettiInCerchio(r, v, ids, { dur: 450 });
  const q = D.centroCerchio(ids.length), o = c.metti(div('timer'), r.strati.dietro), lato = Math.max(170, q.lato);
  o.style.cssText = `left:${q.x}px;top:${q.y}px;--l:${lato}px`;
  o.innerHTML = '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="86" class="fondo"/><circle cx="100" cy="100" r="78" class="arco" pathLength="100"/></svg>';
  const n = div('cifra'); o.append(n); const arco = o.querySelector('.arco');
  c.ogniFrame(() => {
    const fine = ultima.fase_fine || 0, tot = fine - c.inizio, manca = fine - r.ora(); if (!fine) return;
    arco.style.strokeDashoffset = (100 - Math.max(0, Math.min(100, manca / tot * 100))).toFixed(2);
    const s = Math.max(0, Math.ceil(manca / 1000));
    if (s !== prec) { prec = s; n.textContent = s; o.classList.toggle('fretta', s <= 2); n.animate?.([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); if (s > 0) r.suoni.suona('tic', s <= 1); }
  });
  if (v.partita?.scudi_rotti) {
    r.palco.classList.add('allarme'); c.allaFine(() => r.palco.classList.remove('allarme'));
    const b = oggetto('scudorotto', 'rotto'); c.metti(b, r.strati.hud); c.alle(150, () => { r.suoni.suona('crepa'); r.scossa(); });
    c.alle(350, () => b.classList.add('spaccato'), { sempre: true });
    c.alle(1500, () => { b.classList.add('piccolo'); b.style.setProperty('--x', `${q.x + lato * .5 + 60 - 960}px`); b.style.setProperty('--y', `${q.y - 540}px`); }, { sempre: true });
    cartello(c, 'SCUDI ROTTI!', 'rosso grande', 200, 1300);
  }
  return { aggiorna(v) {
    ultima = v; let nuovi = false;
    for (const id of ids) { const p = r.persone.get(id), s = stato7(v, id); if (!p) continue; p.mostra({ scelto: !!s.scelto, online: inLinea(v, id) }); if (s.scelto && !fatti.has(id)) { fatti.add(id); nuovi = true; } }
    if (nuovi) r.suoni.suona('scelto');
    // l'host ha tolto qualcuno a meta' turno
    const ora = v.partita?.cerchio; if (ora && ora.length !== ids.length) { for (const id of ids) if (!ora.includes(id)) r.persone.get(id)?.esci(400, { dy: 60, scala: .4 }); ids.splice(0, ids.length, ...ora); mettiInCerchio(r, v, ids, { dur: 700 }); }
  } };
}

// Lampo, tracciante e impatto. Va sempre verso il bersaglio vero dell'esito.
function tracciante(r, c, da, a, { parato = false, scontro = 0 } = {}) {
  const P = r.punto(da, 'pistola'), W = scontro && r.punto(a, 'pistola'), Q = scontro ? { x: (P.x + W.x) / 2, y: (P.y + W.y) / 2 } : parato ? r.punto(a, 'cuore') : r.punto(a, 'testa');
  if (parato) { const d = Math.hypot(Q.x - P.x, Q.y - P.y) || 1, k = a.h * .2; Q.x -= (Q.x - P.x) / d * k; Q.y -= (Q.y - P.y) / d * k; }
  const dx = Q.x - P.x, dy = Q.y - P.y, L = Math.hypot(dx, dy), g = Math.atan2(dy, dx);
  const e = c.metti(div('tracciante')); e.style.width = `${L}px`; e.style.transform = `translate(${P.x}px,${P.y}px) rotate(${g}rad)`;
  const scia = div('scia'); e.append(scia); const palla = div('palla'); e.append(palla);
  scia.animate([{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1, offset: .3 }, { transform: 'scaleX(1)', opacity: 0 }], { duration: 620, fill: 'forwards' });
  palla.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${L}px)` }], { duration: 170, fill: 'forwards' });
  r.particelle.fumo(P.x, P.y, 5, 20); setTimeout(() => palla.remove(), 180); setTimeout(() => e.remove(), 640);
  c.alle(c.adesso() + 165, () => {
    if (scontro) {      // i due proiettili si incontrano a meta' strada: lo scoppio lo fa il primo
      if (scontro > 1) return;
      r.particelle.scoppio(Q.x, Q.y, { n: 26, col: '#ffe08a', forza: 640, r: 8, vita: .6 }); r.particelle.stelline(Q.x, Q.y, 12); r.particelle.fumo(Q.x, Q.y, 8, 30); r.suoni.suona('parato');
      const o = c.metti(div('onda')); o.style.transform = `translate(${Q.x}px,${Q.y}px)`; setTimeout(() => o.remove(), 450);
    } else if (parato) { r.particelle.scoppio(Q.x, Q.y, { n: 14, col: '#ffe08a', forza: 520, r: 6, vita: .45 }); r.suoni.suona('parato'); const o = c.metti(div('onda')); o.style.transform = `translate(${Q.x}px,${Q.y}px)`; setTimeout(() => o.remove(), 450); a.a.el.animate?.([{ transform: 'none' }, { transform: `translateX(${Math.sign(dx) * 14}px)` }, { transform: 'none' }], { duration: 240 }); }
    else r.particelle.stelline(Q.x, Q.y, 9);
  });
}

function esito(r, c, v) {
  const pt = v.partita || {}, es = pt.esito || {}, az = es.azioni || {}, morti = es.morti || [], prima = es.cerchio_prima?.length ? es.cerchio_prima : pt.cerchio || [], dopo = pt.cerchio || [];
  const P = id => r.persone.get(id), morto = new Map(morti.map(m => [m.id, m])), fine = (v.fase_fine || c.inizio + (morti.length ? 5000 : 3500)) - c.inizio;
  const spari = prima.filter(id => az[id]?.azione === 'spara' && P(id));
  const sparoPrima = id => az[id]?.azione === 'spara' ? 1 : 0;
  r.persone.solo(prima, 250);
  for (const id of prima) {
    const p = P(id); if (!p) continue; const s = stato7(v, id), a = az[id]?.azione; p.azzera();
    const colpi0 = es.nullo ? null : Math.max(0, (s.colpi ?? 0) + sparoPrima(id) - (a === 'ricarica' ? 1 : 0)), uccise = morti.filter(m => m.uccisori?.includes(id)).length;
    p.mostra({ ...nudo, kill: Math.max(0, (s.kill ?? 0) - uccise), ...(colpi0 == null ? { colpi: Math.max(p.stato.colpi ?? 0, sparoPrima(id)) } : { colpi: colpi0 }), online: inLinea(v, id) });
  }
  mettiInCerchio(r, v, prima, { dur: 250 });
  const rotti = pt.scudi_rotti && spari.some(id => az[az[id].bersaglio]?.azione === 'scudo' && morto.has(az[id].bersaglio));

  // 1) scudi e ricariche
  c.alle(120, tardi => {
    let s = false, k = false;
    for (const id of prima) { const p = P(id), a = az[id]?.azione; if (!p) continue;
      if (a === 'scudo') { p.posa('scudo'); s = true; }
      if (a === 'ricarica') { p.posa('ricarica'); k = true; } }
    if (!tardi) { if (s) r.suoni.suona('scudo'); if (k) c.alle(330, () => r.suoni.suona('ricarica')); }
  }, { sempre: true });
  c.alle(620, () => { for (const id of prima) if (az[id]?.azione === 'ricarica') P(id)?.mostra({ colpi: es.nullo ? 0 : stato7(v, id).colpi ?? 0 }); }, { sempre: true });
  // addormentati
  const sonno = morti.filter(m => m.causa === 'sonno'), via = morti.filter(m => m.causa === 'host');
  if (sonno.length) { c.alle(100, () => sonno.forEach(m => P(m.id)?.posa('dorme')), { sempre: true }); c.alle(300, () => r.suoni.suona('russa')); c.alle(1700, () => r.suoni.suona('russa')); }
  if (via.length) c.alle(500, () => { for (const m of via) { const p = P(m.id); if (!p) continue; r.particelle.fumo(p.x, p.y - p.h / 2, 16, 60); p.esci(250, { scala: .3 }); } r.suoni.suona('pop'); }, { sempre: true });
  // 2) mira, poi spari quasi insieme
  const T0 = 1250, passo = spari.length > 1 ? Math.min(140, 650 / (spari.length - 1)) : 0;
  c.alle(820, tardi => { for (const id of spari) { const b = P(az[id].bersaglio); P(id).posa('spara-' + (b ? verso(P(id), b) : 'dx')); } if (!tardi && spari.length) r.suoni.suona('clic'); }, { sempre: true });
  const contro = id => { const b = az[id].bersaglio; return az[b]?.azione === 'spara' && az[b].bersaglio === id ? spari.indexOf(b) : -1; };
  spari.forEach((id, i) => c.alle(T0 + (contro(id) < 0 ? i : Math.min(i, contro(id))) * passo, () => {
    const p = P(id), b = P(az[id].bersaglio); if (!p) return;
    p.anima('sparo-' + (b ? verso(p, b) : 'dx')); p.mostra({ colpi: es.nullo ? 0 : stato7(v, id).colpi ?? 0 });
    if (b) tracciante(r, c, p, b, { parato: az[b.id]?.azione === 'scudo' && !morto.has(b.id) && !es.nullo, scontro: contro(id) < 0 ? 0 : i < contro(id) ? 1 : 2 });
    if (b && morto.has(b.id) && contro(id) < 0) c.alle(c.adesso() + 170, () => { { b.anima('colpito'); if (az[b.id]?.azione === 'scudo') { const q = r.punto(b, 'cuore'), s = c.metti(oggetto('scudorotto', 'spezzato spaccato')); s.style.transform = `translate(${q.x - 60}px,${q.y - 66}px)`; setTimeout(() => s.remove(), 900); } } });
    r.suoni.suona('sparo');
  }));
  // 3) cadono
  const Tm = T0 + 170 + spari.length * passo + 330, colpiti = morti.filter(m => (m.causa || 'sparo') === 'sparo');
  if (rotti) c.alle(T0 + 170, () => r.suoni.suona('crepa'));
  if (colpiti.length) c.alle(Tm, tardi => {
    for (const m of colpiti) { const p = P(m.id); if (!p) continue; if (tardi) p.posa('morto'); else p.anima('muori', 'morto'); p.mostra({ colpi: null, kill: null }); }
    if (!tardi) { r.suoni.suona('caduta'); r.scossa(); }
  }, { sempre: true });
  c.alle(Tm + 250, () => { for (const id of prima) if (!morto.has(id)) P(id)?.mostra({ kill: stato7(v, id).kill ?? 0 }); }, { sempre: true });
  if (es.nullo) { cartello(c, 'TUTTI SALVI!', 'grande', 2150); c.alle(2150, () => { for (const id of prima) { const p = P(id); if (!p) continue; const q = r.punto(p, 'testa'); r.particelle.fumo(q.x, q.y, 5, 34, '#6b6f8f'); p.mostra({ colpi: 0 }); } r.suoni.suona('perde'); }, { sempre: true }); }
  // 4) i caduti escono, il cerchio si richiude
  if (morti.length) c.alle(fine - 1250, tardi => {
    for (const m of morti) P(m.id)?.esci(tardi ? 0 : 420, { dy: -70, scala: .7 });
    for (const id of dopo) P(id)?.posa('fermo');
    c.alle(fine - 1000, t2 => mettiInCerchio(r, v, dopo, { dur: t2 ? 0 : 900 }), { sempre: true });
  }, { sempre: true });
  else c.alle(fine - 700, () => { for (const id of prima) P(id)?.posa('fermo'); }, { sempre: true });
  return {};
}

// ================================================================== duello
const passoX = k => 78 + k * 118;                    // distanza dal centro dopo k passi
const HD = 430, YD = 985;
function duellanti(r, v) {
  const d = v.partita?.duello || {}, a = r.persone.get(d.a), b = r.persone.get(d.b);
  // chi era a sinistra resta a sinistra; a parita' decide l'ordine del server
  const u = r.posti.get(d.a), k = u > 0 && u < .5 ? 1 : -1;
  return { d, a, b, coppia: [[a, k], [b, -k]].filter(q => q[0]) };
}
function vestiDuello(r, v, coppia) { r.persone.solo(coppia.map(q => q[0].id), 300); for (const [p] of coppia) p.mostra({ ...nudo, cappello: 'cowboy', online: inLinea(v, p.id) }); }

function duelloPassi(r, c, v) {
  const { d, coppia } = duellanti(r, v); vestiDuello(r, v, coppia);
  const eta = c.partenza, giro = d.giro || 1;
  c.metti(div('bande'), r.strati.hud);
  for (const [p, s] of coppia) {
    p.azzera('fondina');
    if (!p.in) p.metti(960 + s * 1150, YD, HD);
    p.vai(960 + s * passoX(0), YD, HD, { dur: eta < 1500 ? 1100 : 0, cammina: true });
  }
  c.alle(0, () => r.suoni.suona('transizione'));
  c.alle(1200, () => { for (const [p] of coppia) p.posa('fondina'); r.suoni.suona('clic'); });
  if (giro > 1) cartello(c, 'DI NUOVO!', 'grande alto', 150, 1500);
  const n = c.metti(div('conta'), r.strati.dietro);
  for (let k = 1; k <= 5; k++) c.alle(2000 + (k - 1) * 1000, tardi => {
    for (const [p, s] of coppia) p.vai(960 + s * passoX(k), YD, HD, { dur: tardi ? 0 : 620, cammina: true, ease: 'ease-in-out' });
    if (tardi) return;
    n.textContent = k; n.animate([{ transform: 'translate(-50%,-50%) scale(1.7)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-50%) scale(.9)', opacity: 0 }], { duration: 960, fill: 'forwards' });
    r.suoni.suona('passo'); c.alle(2000 + (k - 1) * 1000 + 480, () => { r.suoni.suona('passo'); for (const [p, s] of coppia) r.particelle.fumo(p.x + s * -30, YD - 8, 4, 20, '#e9b480'); });
  }, { sempre: true });
  c.alle(7050, () => { for (const [p] of coppia) p.posa('fondina'); r.suoni.suona('clic'); }, { sempre: true });
  return {};
}

function duelloAttesa(r, c, v) {
  const { coppia } = duellanti(r, v); vestiDuello(r, v, coppia); let segnale = v.partita?.duello?.segnale_at || 0, dato = false, battito = 0;
  for (const [p, s] of coppia) { p.azzera('fondina'); p.vai(960 + s * passoX(5), YD, HD, { dur: p.in ? 200 : 0 }); }
  const bande = c.metti(div('bande'), r.strati.hud), ansia = c.metti(div('ansia'), r.strati.dietro);
  const palla = c.metti(oggetto('rotola', 'rotola'), r.strati.dietro);
  // il segnale e' gia' pronto e nascosto: al momento giusto cambia solo una classe
  const via = c.metti(div('segnale'), r.strati.dietro), scritta = c.metti(div('segnale-scritta', 'SPARA!'), r.strati.hud);
  c.ogniFrame(t => {
    if (dato || !segnale) return;
    const manca = segnale - r.ora();
    if (manca <= 0) {
      dato = true; via.classList.add('ora'); scritta.classList.add('ora'); ansia.remove(); palla.remove(); bande.style.display = 'none'; r.segnaleDato = r.ora();
      if (manca > -700) { r.suoni.suona('segnale'); r.scossa(); }
    } else if (t > battito && manca > 350) { battito = t + 900; r.suoni.suona('cuore'); }   // ritmo costante: non deve tradire il momento
  });
  return { aggiorna(v) { segnale = v.partita?.duello?.segnale_at || segnale; for (const [p] of coppia) p.mostra({ online: inLinea(v, p.id) }); } };
}

function duelloEsito(r, c, v) {
  const { d, coppia } = duellanti(r, v); vestiDuello(r, v, coppia);
  for (const [p, s] of coppia) { p.azzera('fondina'); p.vai(960 + s * passoX(5), YD, HD, { dur: p.in ? 200 : 0 }); }
  c.metti(div('bande'), r.strati.hud);
  const vince = r.persone.get(d.vincitore), perde = r.persone.get(d.perdente), lato = p => (p && vince && perde && p.x < (p === vince ? perde : vince).x ? 'dx' : 'sx');
  const esulta = ms => c.alle(ms, tardi => { if (!vince) return; vince.mostra({ umore: 'felice' }); vince.posa('esulta'); if (!tardi) r.suoni.suona('ingresso'); }, { sempre: true });
  if (d.anticipo) {
    cartello(c, 'TROPPO PRESTO!', 'rosso grande alto', 150);
    c.alle(250, tardi => { if (tardi) perde?.posa('piede'); else perde?.anima('piede', 'piede'); }, { sempre: true });
    c.alle(690, () => { r.suoni.suona('sparo'); r.scossa(); if (perde) { const q = r.punto(perde, 'piede'); r.particelle.stelline(q.x, q.y, 14); r.particelle.fumo(q.x, q.y, 8, 26); } });
    c.alle(900, () => r.suoni.suona('ahi')); esulta(1900);
    return {};
  }
  let T = 250;
  if (d.per_caso) {
    T = 2100; const m = c.metti(oggetto('moneta', 'moneta'), r.strati.hud); r.suoni.suona('moneta');
    c.alle(1900, () => m.remove(), { sempre: true });
  }
  c.alle(T - 220, () => { for (const p of [vince, perde]) p?.posa('mira-' + lato(p)); }, { sempre: true });
  c.alle(T, () => { if (!vince || !perde) return; vince.anima('sparo-' + lato(vince)); tracciante(r, c, vince, perde); r.suoni.suona('sparo'); r.scossa(); });
  c.alle(T + 230, tardi => { if (!perde) return; if (tardi) perde.posa('morto'); else { perde.anima('muori', 'morto'); c.alle(T + 850, () => r.suoni.suona('caduta')); } }, { sempre: true });
  esulta(T + 1300);
  // i riflessi, in secondi
  const at = d.segnale_at, sp = d.spari || {};
  if (at && !d.per_caso) c.alle(T + 900, () => { for (const [p] of coppia) if (sp[p.id] >= at) { const e = c.metti(div('riflessi' + (p === vince ? ' oro' : ''), ((sp[p.id] - at) / 1000).toFixed(2).replace('.', ',') + ' s'), r.strati.hud); e.style.left = `${p.x}px`; } }, { sempre: true });
  return {};
}

// ================================================================== vincitore e premio
function preparaPalco(r, c, v, { solo = null } = {}) {
  const pt = v.partita || {}, re = r.persone.get(pt.vincitore);
  const altri = solo || (v.giocatori || []).filter(g => g.id !== pt.vincitore && (g.in_gioco || pt.perdenti?.includes(g.id)) && r.persone.get(g.id)).map(g => g.id);
  return { pt, re, altri };
}
function schieraPlatea(r, ids, dur) { D.platea(ids.length).forEach((q, i) => { const p = r.persone.get(ids[i]); if (!p.in) p.metti(q.x < 960 ? -120 : 2040, q.y, q.h); p.vai(q.x, q.y, q.h, { dur, cammina: dur > 300 }); }); }
function alCentro(r, c, re, dur, y = 850, h = 470) { if (!re) return; if (!re.in) re.metti(960, y, h); re.vai(960, y, h, { dur, z: 1200 }); }
function nomeGrande(r, c, v, id, cls = '') {
  const n = giocatore(v, id)?.nick || r.persone.get(id)?.g.nick || ''; const e = c.metti(div(`nomone ${cls}`, n), r.strati.hud);
  const w = e.scrollWidth || 1; if (w > 1180) e.style.fontSize = `${Math.floor(150 * 1180 / w)}px`; return e;
}

function vincitore(r, c, v) {
  const { pt, re, altri } = preparaPalco(r, c, v), eta = c.partenza, dur = eta < 1500 ? 800 : 0;
  r.persone.solo([pt.vincitore, ...altri], 200);
  const perde = new Set((pt.perdenti || []).filter(id => id !== pt.vincitore));
  for (const id of altri) { const p = r.persone.get(id), g = giocatore(v, id); p.azzera(); p.mostra({ ...nudo, cuori: Math.min(3, (g?.cuori ?? 0) + (perde.has(id) ? 1 : 0)), online: inLinea(v, id) }); }
  const lato = pt.gioco === 'fune' ? pt.fune?.vince : null, compagni = lato ? altri.filter(id => pt.squadre?.[lato]?.includes(id)) : [];
  c.alle(Math.max(dur + 50, 0), () => { for (const id of compagni) { const p = r.persone.get(id); p?.posa('esulta'); p?.mostra({ umore: 'felice' }); } }, { sempre: true });
  if (lato) c.alle(700, () => c.metti(div('sottonome', `Il più preciso dei ${SQUADRE[lato].nome}`), r.strati.hud), { sempre: true });
  schieraPlatea(r, altri, dur);
  if (re) { re.azzera('esulta'); re.mostra({ ...nudo, nome: false, umore: 'felice', cuori: giocatore(v, re.id)?.cuori ?? null }); alCentro(r, c, re, dur); }
  c.alle(0, () => r.suoni.suona('vittoria'));
  c.alle(500, tardi => { nomeGrande(r, c, v, pt.vincitore); if (!tardi) r.particelle.coriandoli(170); }, { sempre: true });
  c.alle(2000, () => r.particelle.coriandoli(110)); c.alle(4000, () => r.particelle.coriandoli(80));
  c.alle(2700, tardi => {
    let k = 0;
    for (const id of altri) if (perde.has(id)) { const p = r.persone.get(id), g = giocatore(v, id); if (!p) continue; if (tardi) p.posa('triste'); else p.anima('perde-cuore', 'triste'); p.mostra({ umore: 'triste', cuori: g?.cuori ?? 0 }); k++; }
    if (k && !tardi) { r.suoni.suona('perde'); c.alle(3350, () => r.suoni.suona('pop')); }
  }, { sempre: true });
  c.alle(4500, tardi => { let k = 0; for (const id of altri) if (perde.has(id) && giocatore(v, id)?.cuori === 0) { r.persone.get(id)?.sopra(oggetto('shot', 'chiama')); k++; } if (k && !tardi) r.suoni.suona('chiamata'); }, { sempre: true });
  return {};
}

function premio(r, c, v) {
  const { pt, re, altri } = preparaPalco(r, c, v); let ultima = v;
  const rischia = id => pt.gioco !== 'fune' || !!pt.perdenti?.includes(id);      // nella fune la ciabatta va solo agli avversari
  r.persone.solo([pt.vincitore, ...altri], 200);
  for (const id of altri) { const p = r.persone.get(id), g = giocatore(v, id); p.azzera(g?.cuori ? 'fermo' : 'triste'); p.mostra({ ...nudo, cuori: g?.cuori ?? 0, umore: 'triste', online: inLinea(v, id) }); if (rischia(id)) p.el.classList.add('trema'); else { p.posa('fermo'); p.mostra({ umore: 'felice' }); } }
  c.allaFine(() => { for (const id of altri) r.persone.get(id)?.el.classList.remove('trema'); });
  schieraPlatea(r, altri, 300);
  if (re) { const g = giocatore(v, re.id); re.azzera('fermo'); re.mostra({ ...nudo, nome: false, umore: 'felice', cuori: g?.cuori ?? null, online: inLinea(v, re.id) }); alCentro(r, c, re, 400); }
  const puoAcqua = (giocatore(v, pt.vincitore)?.cuori ?? 3) < 3, puoRubare = (v.giocatori || []).some(g => g.id !== pt.vincitore && g.cuori > 0 && rischia(g.id));
  const nuvole = [puoAcqua && 'acqua', puoRubare && 'ciabatta'].filter(Boolean);
  nuvole.forEach((n, i) => { const e = c.metti(div(`nuvola ${n}`), r.strati.hud); e.append(oggetto(n), ...(n === 'acqua' ? [oggetto('cuore', 'piu')] : [oggetto('cuore', 'meno')])); e.style.left = `${nuvole.length === 1 ? 1330 : i ? 1330 : 590}px`; e.style.animationDelay = `${i * .15}s`; });
  const barra = c.metti(div('barra'), r.strati.hud), riemp = div(''); barra.append(riemp); let prec = null;
  c.ogniFrame(() => { const f = ultima.fase_fine; if (!f) return; const m = Math.max(0, f - r.ora()); riemp.style.transform = `scaleX(${(m / (f - c.inizio)).toFixed(4)})`; const s = Math.ceil(m / 1000); if (s !== prec) { prec = s; if (s <= 5 && s > 0) r.suoni.suona('tic', s === 1); } });
  c.alle(80, () => r.suoni.suona('scelto'));
  return { aggiorna(v) { ultima = v; } };
}

function premioScena(r, c, v) {
  const pt = v.partita || {}, tipo = pt.premio?.tipo || 'nessuno', re = r.persone.get(pt.vincitore), vit = r.persone.get(pt.premio?.bersaglio);
  if (tipo === 'ruba' && re && vit) return ciabatta(r, c, v, re, vit);
  const { altri } = preparaPalco(r, c, v); r.persone.solo([pt.vincitore, ...altri], 200);
  for (const id of altri) { const p = r.persone.get(id); p.azzera(); p.mostra({ ...nudo, cuori: giocatore(v, id)?.cuori ?? 0, online: inLinea(v, id) }); }
  schieraPlatea(r, altri, 250); if (!re) return {};
  const cuori = giocatore(v, re.id)?.cuori ?? 3, eta = c.partenza;
  if (tipo !== 'acqua') { re.azzera('esulta'); re.mostra({ ...nudo, cuori, umore: 'felice', nome: false }); alCentro(r, c, re, 300); c.alle(300, () => { r.particelle.coriandoli(90); r.suoni.suona('ingresso'); }); return {}; }

  // ---- il bicchiere d'acqua ----
  re.azzera('fermo'); re.mostra({ ...nudo, cuori: Math.max(0, cuori - 1), umore: 'normale', nome: false }); alCentro(r, c, re, 300, 880, 560);
  const b = oggetto('acqua', 'bicchierone');
  c.alle(150, () => { c.metti(b); r.suoni.suona('volo', .7); });
  c.alle(1100, () => { const q = r.punto(re, 'mano'); b.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${q.x - 1400}px,${q.y - 420}px) scale(.3)`, opacity: 1, offset: .9 }, { transform: `translate(${q.x - 1400}px,${q.y - 420}px) scale(.2)`, opacity: 0 }], { duration: 520, fill: 'forwards', easing: 'ease-in' }); });
  c.alle(1560, () => { b.remove(); re.anima('beve-acqua', 'fermo'); }); c.alle(2050, () => r.suoni.suona('glu'));
  for (let i = 0; i < 7; i++) c.alle(2100 + i * 180, () => { const q = r.punto(re, 'testa'); r.particelle.gocce(q.x + 30, q.y + 45, 4); });
  c.alle(3750, tardi => { if (!tardi) { re.anima('prende-cuore', 'esulta'); r.suoni.suona('cuoresu'); } else re.posa('esulta'); re.mostra({ umore: 'felice' }); }, { sempre: true });
  c.alle(4650, tardi => { re.mostra({ cuori }); b.remove(); if (tardi) return; const q = r.punto(re, 'cuore'); r.particelle.cuoricini(q.x, q.y, 22); r.suoni.suona('pop'); }, { sempre: true });
  return {};
}

// ---- 'a ciabatta: la nonna non sbaglia mai. Parte, sembra andata a vuoto, e torna indietro ----
function ciabatta(r, c, v, re, vit) {
  const eta = c.partenza, dur = eta < 800 ? 600 : 0, cuoriV = giocatore(v, vit.id)?.cuori ?? 0;
  r.persone.solo([re.id, vit.id], 300);
  re.azzera('fermo'); re.mostra({ ...nudo, umore: 'felice', cuori: giocatore(v, re.id)?.cuori ?? null });
  vit.azzera('fermo'); vit.mostra({ ...nudo, cuori: Math.min(3, cuoriV + 1), online: inLinea(v, vit.id) });
  if (!re.in) re.metti(300, 930, 470); if (!vit.in) vit.metti(1560, 930, 430);
  re.vai(330, 930, 470, { dur, cammina: true, z: 930 }); vit.vai(1560, 930, 430, { dur, cammina: true, z: 931 });
  const s = oggetto('ciabatta', 'ciabatta'), om = div('ombra-ciabatta');
  let volo = null;
  const metti = (x, y, k, rot, terra = 940) => { s.style.transform = `translate(${x}px,${y}px) scale(${k}) rotate(${rot}deg)`; om.style.transform = `translate(${x}px,${terra}px) scale(${Math.max(.2, k * (1 - Math.min(.7, (terra - y) / 1500)))})`; };
  // curva per punti (Catmull-Rom): [t 0..1, x, y, scala, giri]
  const curva = (v, t) => { let i = 0; while (i < v.length - 2 && t > v[i + 1][0]) i++; const a = v[Math.max(0, i - 1)], b = v[i], d = v[i + 1], e = v[Math.min(v.length - 1, i + 2)], u = Math.min(1, Math.max(0, (t - b[0]) / (d[0] - b[0]))); return [1, 2, 3, 4].map(k => k === 4 ? b[k] + (d[k] - b[k]) * u : .5 * (2 * b[k] + (d[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * u * u + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * u ** 3)); };
  c.ogniFrame(t => { if (!volo) return; const u = (t - volo.da) / volo.dur; if (u > 1) { const f = volo.poi; volo = null; f?.(); return; } const [x, y, k, g] = curva(volo.v, Math.max(0, u)); metti(x, y, k, g * 360); });

  // preparazione: si sfila la ciabatta, la carica, le brilla in mano
  c.alle(750, () => { const q = r.punto(re, 'piede'), m = r.punto(re, 'testa'); c.metti(om, r.strati.dietro); c.metti(s); volo = { da: 750, dur: 480, v: [[0, q.x, q.y, .35, 0], [.5, q.x + 130, (q.y + m.y) / 2, .7, .6], [1, q.x + 120, m.y - 40, .8, 1]], poi: () => { s.remove(); } }; r.suoni.suona('pop'); });
  c.alle(1230, () => { s.remove(); re.anima('lancia', 'fermo'); r.suoni.suona('volo', .5); const q = r.punto(re, 'testa'); r.particelle.scoppio(q.x + 120, q.y - 40, { n: 12, tipo: 'stella', r: 14, col: '#ffc83d', forza: 260, g: 0, vita: .5 }); });
  // primo volo: passa sopra la testa e sparisce a destra
  c.alle(1960, () => { const q = r.punto(re, 'mano'); c.metti(om, r.strati.dietro); c.metti(s); volo = { da: 1960, dur: 900, v: [[0, q.x, q.y, .8, 0], [.35, 860, 330, 1.35, .9], [.7, 1500, 210, 1.5, 1.8], [1, 2200, 330, 1.7, 2.6]], poi: () => { s.remove(); om.remove(); } }; r.suoni.suona('volo', .9); });
  c.alle(2350, () => vit.posa('colpito'));
  // sollievo...
  c.alle(2880, () => { vit.mostra({ umore: 'felice' }); vit.posa('esulta'); });
  // ...ma la ciabatta torna indietro, gigante, davanti alla telecamera
  c.alle(3300, () => { c.metti(om, r.strati.dietro); c.metti(s); const q = r.punto(vit, 'testa'); volo = { da: 3300, dur: 1000, v: [[0, 2250, 700, 3.2, 0], [.3, 1250, 560, 2.9, -1], [.55, 640, 330, 1.7, -2], [.75, 880, 170, 1.1, -2.8], [1, q.x - 50, q.y, 1.05, -4]], poi: () => {} }; r.suoni.suona('volo', 1); });
  c.alle(3650, () => vit.posa('fermo'));
  const cuore = oggetto('cuore', 'cuorone'); let h = null;
  c.alle(4300, tardi => {
    vit.mostra({ umore: 'triste' });
    if (tardi) { vit.posa('triste'); vit.mostra({ cuori: cuoriV }); s.remove(); om.remove(); return; }
    const q = r.punto(vit, 'testa'); r.suoni.suona('schiaffo'); r.scossa(); vit.anima('colpito', 'triste'); r.particelle.stelline(q.x - 20, q.y, 20);
    const bum = c.metti(div('bum')); bum.style.transform = `translate(${q.x - 20}px,${q.y}px)`; c.alle(4650, () => bum.remove(), { sempre: true });
    volo = { da: 4300, dur: 800, v: [[0, q.x - 50, q.y, 1.05, 0], [.4, q.x - 260, q.y - 190, 1, -.7], [1, q.x - 420, 915, .9, -1.5]], poi: () => { metti(q.x - 420, 915, .9, 0, 930); r.suoni.suona('passo'); } };
    const k = r.punto(vit, 'cuore'); c.metti(cuore); h = { x: k.x, y: k.y };
    cuore.animate([{ transform: `translate(${k.x}px,${k.y}px) scale(.2)` }, { transform: `translate(${k.x - 180}px,${k.y - 420}px) scale(.9) rotate(-160deg)`, offset: .45, easing: 'ease-out' }, { transform: 'translate(960px,440px) scale(1.7) rotate(-360deg)', offset: .8 }, { transform: 'translate(960px,440px) scale(2.1) rotate(-360deg)' }], { duration: 950, fill: 'forwards', easing: 'ease-out' });
    vit.mostra({ cuori: cuoriV });
  }, { sempre: true });
  c.alle(5250, () => { if (!cuore.isConnected) return; cuore.remove(); r.particelle.cuoricini(960, 440, 40); r.particelle.scoppio(960, 440, { n: 30, col: '#ff9aa2', forza: 700, r: 12 }); r.suoni.suona('pop'); r.scossa(); });
  c.alle(5400, tardi => { cuore.remove(); re.posa('esulta'); if (!tardi) r.suoni.suona('ingresso'); if (cuoriV === 0) vit.sopra(oggetto('shot', 'chiama')); }, { sempre: true });
  return {};
}

// La prima volta della serata: cuori e shot, poi comincia il gioco.
function benvenuto(r, c, v) { r.persone.solo([], 300); tutorial(r, c, 'cuori', 300, v.fase_fine - v.fase_inizio - 150); return {}; }

export const SCENE = { benvenuto, sfida_via: sfidaVia, sfida, sfida_esito: sfidaEsito, sfida_tema: disegnoTema, sfida_voto: (r, c, v) => (v.partita.gioco === 'disegno' ? disegnoVoto : quizVoto)(r, c, v), sfida_podio: (r, c, v) => ({ corsa: corsaPodio, disegno: disegnoPodio }[v.partita.gioco] || quizPodio)(r, c, v), squadre, fune_via: funeVia, fune, fune_esito: funeEsito, lobby, raduno, scelta, esito, duello_passi: duelloPassi, duello_attesa: duelloAttesa, duello_esito: duelloEsito, vincitore, premio, premio_scena: premioScena };
