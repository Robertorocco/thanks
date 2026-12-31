// Tiro alla fune sul cenone: squadre a caso, una fune sopra il pentolone di lenticchie, il tamburo che detta il tempo.
import { tutorial } from './tutorial.js';
import { div, oggetto } from './regia.js';
import { nudo, inLinea, cartello } from './scene.js';
import { pentola } from './fondali.js';
import { brano, tamburo } from '../comune/melodie.js';
import { spacca } from '../comune/contapunti.js';

export const SQUADRE = { a: { nome: 'Pandoro', ogg: 'pandoro' }, b: { nome: 'Panettone', ogg: 'panettone' } };
const Y_CORDA = 800, Y_POT = 862, BORDO = 370, CORSA = 190;      // BORDO: distanza del primo dal centro; CORSA: quanto si scivola per finire dentro
const VERSO = { a: -1, b: 1 };
const INCLINA = 12 * Math.PI / 180;

// Tutti in fila sulla corda, alternando fila davanti e fila dietro. La mano, dopo l'inclinazione, cade giusto su Y_CORDA.
function posti(n, altra) {
  const m = Math.max(n, altra), h = [0, 430, 400, 370, 345, 322, 304, 290, 280, 268][m] || Math.max(190, 2400 / m), passo = Math.min(140, 440 / Math.max(1, n - 1));
  return Array.from({ length: n }, (_, i) => { const alto = i % 2 === 0; return { x: BORDO + i * passo, y: Y_CORDA + (alto ? 113 : 85) * h / 300 + h * 10 / 300, h, alto, z: alto ? 1000 - i : 900 - i }; });
}
const griglia = (n, lato) => {   // ai due lati, con i nomi leggibili
  const righe = n > 4 ? n > 10 ? 3 : 2 : 1, k = Math.ceil(n / righe), passo = Math.min(230, 800 / k), h = Math.min(righe > 1 ? 262 : 330, passo * 1.45, righe > 2 ? 190 : 999), yy = righe === 1 ? [930] : righe === 2 ? [715, 1015] : [640, 830, 1020];
  return Array.from({ length: n }, (_, i) => { const r = Math.floor(i / k), c = i % k, q = r === righe - 1 ? n - k * (righe - 1) : k; return { x: 960 + lato * 480 + (c - (q - 1) / 2) * passo, y: yy[r], h }; });
};
const latoDi = (v, id) => (v.partita?.squadre?.a?.includes(id) ? 'a' : 'b');
function colora(r, c, v, ids) { for (const id of ids) r.persone.get(id)?.el.classList.add('sq-' + latoDi(v, id)); c.allaFine(() => { for (const id of ids) r.persone.get(id)?.el.classList.remove('sq-a', 'sq-b', 'tira'); }); }
function pentolone(r, c, cls = '') {
  return [false, true].map(d => { const e = div(`pentola ${cls}`); e.innerHTML = pentola(d); e.style.top = `${Y_POT - 120}px`; e.style.zIndex = d ? 1290 : 700; return c.metti(e, r.strati.persone); });
}
function vapore(r, c, ogni = 260) { let u = 0; c.ogniFrame(t => { if (t < u) return; u = t + ogni; r.particelle.aggiungi({ tipo: 'fumo', x: 830 + Math.random() * 260, y: Y_POT - 20, vx: Math.random() * 40 - 20, vy: -110, vita: 1.6, r: 26, col: '#fff4dc' }); }); }

// ================================================================== le squadre
export function squadre(r, c, v) {
  const S = v.partita?.squadre || { a: [], b: [] }, ids = [...S.a, ...S.b], n = ids.length, eta = c.partenza;
  r.persone.solo(ids, 300);
  const righe = n > 12 ? 3 : n > 5 ? 2 : 1, col = Math.ceil(n / righe), h = Math.min(330, 760 / righe, 1500 / col * 1.35), p = Math.min(240, h * .74);
  const muc = Array.from({ length: n }, (_, i) => { const R = Math.floor(i / col), q = R === righe - 1 ? n - col * (righe - 1) : col; return { x: 960 + (i % col - (q - 1) / 2) * p, y: 960 - (righe - 1 - R) * h * .82, h }; });
  // mescolate finte ma ripetibili: ogni giro tutti cambiano posto
  const ordine = k => ids.map((_, i) => (i * (k % 2 ? 1 : n - 1) + k * 3 + (n > 1 ? k : 0)) % Math.max(1, n));
  const vai = (k, dur, cammina = false) => ordine(k).forEach((q, i) => r.persone.get(ids[i])?.vai(muc[q].x, muc[q].y, h, { dur, cammina }));
  for (const [i, id] of ids.entries()) { const P = r.persone.get(id); if (!P) continue; P.azzera(); P.mostra({ ...nudo, online: inLinea(v, id) }); if (!P.in && eta < 2500) P.metti(i % 2 ? 2050 : -130, 960, h); }
  vai(0, eta < 1500 ? 900 : 0, true);
  c.alle(0, () => r.suoni.suona('transizione'));
  [1300, 1800, 2300, 2800].forEach((ms, k) => c.alle(ms, () => { vai(k + 1, 420); r.suoni.suona('tamburo'); }));
  const dividi = tardi => {
    colora(r, c, v, ids);
    for (const l of ['a', 'b']) griglia(S[l].length, VERSO[l]).forEach((q, i) => r.persone.get(S[l][i])?.vai(q.x, q.y, q.h, { dur: tardi ? 0 : 800, cammina: !tardi }));
    if (!tardi) { r.suoni.suona('volo', .6); }
  };
  c.alle(3400, dividi, { sempre: true });
  for (const [l, ms] of [['a', 3900], ['b', 4350]]) c.alle(ms, tardi => {
    const e = div(`insegna-sq sq-${l}`); e.append(oggetto(SQUADRE[l].ogg), div('', SQUADRE[l].nome)); e.style.left = `${960 + VERSO[l] * 480}px`; c.metti(e, r.strati.hud);
    if (!tardi) { r.suoni.suona('sparo'); r.scossa(); }
    for (const id of S[l]) { const P = r.persone.get(id); P?.mostra({ umore: 'felice' }); if (!tardi) P?.anima('esulta', 'fermo'); }
  }, { sempre: true });
  tutorial(r, c, 'fune', 7000, v.fase_fine - v.fase_inizio - 200);
  return { aggiorna(v) { escono(r, v, ids); } };
}
function escono(r, v, ids) { const ora = v.partita?.cerchio || []; for (const id of ids) if (!ora.includes(id)) r.persone.get(id)?.esci(400, { dy: 60, scala: .4 }); }

// ================================================================== parti comuni: fune, gente, punteggio
function schiera(r, c, v, { dur = 0, tesa = true, pos = 0 } = {}) {
  const S = v.partita?.squadre || { a: [], b: [] }, ids = [...S.a, ...S.b], dove = new Map(), fuori = {};
  r.persone.solo(ids, 300); colora(r, c, v, ids);
  for (const l of ['a', 'b']) {
    const q = posti(S[l].length, S[l === 'a' ? 'b' : 'a'].length); fuori[l] = (q.at(-1)?.x || BORDO) + 70;
    q.forEach((o, i) => { const P = r.persone.get(S[l][i]); if (!P) return; P.azzera(); P.mostra({ ...nudo, nome: false, online: inLinea(v, P.id) }); if (!P.in) P.metti(960 + VERSO[l] * 1100, o.y, o.h); const x = 960 + VERSO[l] * o.x; dove.set(P.id, { ...o, x, l }); P.vai(x, o.y, o.h, { dur, cammina: dur > 300, z: o.z }); });
  }
  const corda = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); corda.setAttribute('class', 'corda'); corda.setAttribute('viewBox', '0 0 1920 1080'); corda.style.zIndex = 720;
  corda.innerHTML = `<g>${['stroke="#0b0f26" stroke-width="28"', 'stroke="#d9a860" stroke-width="16"', 'stroke="#8f6129" stroke-width="16" stroke-dasharray="5 15" stroke-linecap="butt"'].map(s => `<path fill="none" ${s} stroke-linecap="round"/>`).join('')}<path class="nodo" d="M-24,-6 H24 V84 L0,64 L-24,84 Z" fill="#ef3e4a" stroke="#0b0f26" stroke-width="7" stroke-linejoin="round"/></g>`;
  c.metti(corda, r.strati.persone);
  const vie = [...corda.querySelectorAll('path:not(.nodo)')], nodo = corda.querySelector('.nodo'), g = corda.firstChild; let mollezza = null;
  const presa = si => { for (const [id, o] of dove) { const P = r.persone.get(id); if (!P?.in) continue; P.el.classList.toggle('tira', si); P.posa(si ? `tira-${o.l === 'a' ? 'dx' : 'sx'}${o.alto ? '-alto' : ''}` : 'fermo'); } };
  // sposta tutti: pos in [-1,1] (+1 = vince a, tutto va a sinistra), strappo = quanto si tirano indietro adesso
  const muovi = (pos, strappo = 0, molle = 0) => {
    const dx = -pos * CORSA; g.setAttribute('transform', `translate(${(960 + dx).toFixed(1)},${Y_CORDA})`);
    if (molle !== mollezza) { mollezza = molle; const y = (molle * 90).toFixed(1), d = `M${-fuori.a},8 L${-BORDO + 40},0 Q0,${y} ${BORDO - 40},0 L${fuori.b},8`; for (const p of vie) p.setAttribute('d', d); nodo.setAttribute('transform', `translate(0,${molle * 45})`); }
    for (const [id, o] of dove) { const P = r.persone.get(id); if (P?.in) P.corpo.style.translate = `${(dx + VERSO[o.l] * strappo).toFixed(1)}px 0`; }
  };
  c.allaFine(() => { for (const id of ids) { const P = r.persone.get(id); if (P) P.corpo.style.translate = ''; } });
  muovi(pos, 0, tesa ? 0 : 1);
  return { S, ids, dove, corda, presa, muovi };
}
function tabellone(r, c, v, { nuova = null } = {}) {
  for (const l of ['a', 'b']) { const e = div(`lato-sq sq-${l}`), n = v.partita?.fune?.vinte?.[l] || 0; e.append(div('', SQUADRE[l].nome)); for (let i = 0; i < 2; i++) { const o = oggetto(SQUADRE[l].ogg, i < n - (nuova === l ? 1 : 0) ? 'si' : ''); e.append(o); if (nuova === l && i === n - 1) c.alle(3300, t => { o.classList.add('si'); if (!t) { o.classList.add('ora'); r.suoni.suona('cuoresu'); } }, { sempre: true }); } c.metti(e, r.strati.hud); }
}
// La corsia: i colpi arrivano dai due lati e battono sulla grancassa. T(t) = ms dall'inizio della manche.
const ANTICIPO = 2550, VELOCITA = .335;
function corsia(r, c, f, T) {
  c.metti(div('via-colpi'), r.strati.hud); const nodi = new Map(), { colpi } = tamburo(f.brano, f.seme); let primo = 0;
  const cassa = oggetto('grancassa', 'grancassa');
  c.metti(cassa, r.strati.hud);
  const batte = (da, ms) => cassa.animate([{ transform: `scale(${da})` }, { transform: 'none' }], { duration: ms, easing: 'ease-out' });
  c.ogniFrame(t0 => {
    const t = T(t0);
    while (primo < colpi.length && (colpi[primo].fine || colpi[primo].t) < t - 60) { const k = colpi[primo++], n = nodi.get(k); if (n) { n.forEach(e => e.remove()); nodi.delete(k); } }
    for (let i = primo; i < colpi.length && colpi[i].t < t + ANTICIPO; i++) {
      const k = colpi[i]; let n = nodi.get(k);
      if (!n) { n = [-1, 1].map(() => { const e = div(`battuta ${k.tipo}`); if (k.fine) e.style.width = `${(86 + (k.fine - k.t) * VELOCITA).toFixed(0)}px`; r.strati.hud.insertBefore(e, cassa); return e; }); nodi.set(k, n); }
      if (!k.suonato && t >= k.t) { k.suonato = true; if (t - k.t < 400) batte(k.tipo === 'oro' ? 1.5 : 1.2, k.tipo === 'oro' ? 420 : 190); }
      // la nota lunga arriva e poi si accorcia, entrando nel tamburo
      const x = 74 + Math.max(0, k.t - t) * VELOCITA; if (k.fine && t > k.t) n.forEach(e => { e.style.width = `${(86 + Math.max(0, k.fine - t) * VELOCITA).toFixed(0)}px`; e.classList.add('ora'); });
      n.forEach((e, j) => { e.style.transform = `translateX(${(j ? x : -x).toFixed(1)}px)${j ? '' : ' translateX(-100%) translateX(86px)'}`; });
    }
  });
  c.allaFine(() => { for (const n of nodi.values()) n.forEach(e => e.remove()); });
  return colpi;
}
const suona = (r, v, inizio) => { const f = v.partita?.fune; if (f?.seme != null && !v.pausa) r.suoni.fune(f.brano, f.seme, inizio, r.ora); };

// ================================================================== 3, 2, 1
export function funeVia(r, c, v) {
  const f = v.partita?.fune || {}, eta = c.partenza, dura = (v.fase_fine || 0) - v.fase_inizio || 4500;
  pentolone(r, c, f.manche === 1 && eta < 1500 ? 'sale' : ''); vapore(r, c);
  const s = schiera(r, c, v, { dur: eta < 1200 ? 1000 : 0, tesa: false }); tabellone(r, c, v);
  corsia(r, c, f, t => t - dura);
  c.alle(1150, tardi => { s.presa(true); s.muovi(0, 0, 0); if (!tardi) r.suoni.suona('scudo'); }, { sempre: true });
  const e = div('canzone', `♪ ${brano(f.brano).titolo}`); if (f.manche === 1) { const l = div('legenda'); for (const [k, n] of [['tocca', 'tocca'], ['tieni', 'tieni premuto'], ['oro', 'tutti insieme!']]) l.append(div(`battuta ${k}`), div('', n)); e.append(l); }
  c.alle(200, () => c.metti(e, r.strati.hud), { sempre: true });
  const n = c.metti(div('conta bassa'), r.strati.hud);
  [3, 2, 1].forEach((k, i) => c.alle(dura - 2700 + i * 900, tardi => { if (tardi) return; n.textContent = k; n.animate([{ transform: 'translate(-50%,-50%) scale(1.7)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-50%) scale(.9)', opacity: 0 }], { duration: 860, fill: 'forwards' }); r.suoni.suona('tic', k === 1); }));
  suona(r, v, v.fase_fine);
  return { aggiorna(v) { suona(r, v, v.fase_fine); escono(r, v, s.ids); } };
}

// ================================================================== si tira
export function fune(r, c, v) {
  let f = v.partita?.fune || {}, meta = f.pos || 0, pos = meta, prec = performance.now(), iC = 0, ultimo = -1e9, tenuta = null, strappo = null, conta = null, pericolo = 0;
  const letti = f => new Map(Object.entries(f.tiri || {}).map(([id, q]) => [id, spacca(q[1])])); let prima = letti(f);
  pentolone(r, c); vapore(r, c, 200);
  const s = schiera(r, c, v, { pos }); s.presa(true); tabellone(r, c, v);
  const colpi = corsia(r, c, f, t => t);
  suona(r, v, v.fase_inizio);
  // "Oh... issa!": quanti della squadra hanno tirato insieme, contati mentre arrivano
  const conteggio = () => { if (conta) for (const l of ['a', 'b']) { const tutti = s.S[l].filter(id => r.persone.get(id)?.in), n = tutti.filter(id => (prima.get(id)?.ori || 0) > (conta.base.get(id)?.ori || 0)).length; if (n !== conta[l].n) { conta[l].n = n; conta[l].e.textContent = `${n}/${tutti.length}`; conta[l].e.classList.toggle('pieno', n > 0 && n === tutti.length); if (n) conta[l].e.animate([{ scale: 1.35 }, { scale: 1 }], { duration: 220, easing: 'ease-out' }); } } };
  for (const k of colpi) if (k.tipo === 'oro') {
    c.alle(k.t - 850, () => { r.suoni.suona('ohh'); cartello(c, 'OH…', 'oh', k.t - 850, 700); });
    c.alle(k.t - 450, () => { conta = { base: new Map(prima) }; });
    c.alle(k.t, () => { r.suoni.suona('issa'); r.scossa(); strappo = k.t; cartello(c, 'ISSA!', 'issa', k.t, 650); });
    c.alle(k.t + 420, () => { if (!conta) return; for (const l of ['a', 'b']) conta[l] = { n: -1, e: c.metti(div(`conteggio sq-${l}`), r.strati.hud) }; const g = conta; conteggio(); c.alle(k.t + 2900, () => { if (conta === g) conta = null; g.a.e.remove(); g.b.e.remove(); }, { sempre: true }); });
  }
  c.ogniFrame(t => {
    const ora = performance.now(), dt = Math.min(100, ora - prec); prec = ora; pos += (meta - pos) * (1 - Math.exp(-dt / 260));
    while (iC < colpi.length && colpi[iC].t <= t) { ultimo = colpi[iC].t; if (colpi[iC].fine) tenuta = colpi[iC]; iC++; }
    if (tenuta && t > tenuta.fine) tenuta = null;
    const u = (t - ultimo) / 260, w = strappo == null ? 1 : (t - strappo) / 700;
    const tira = w < 1 ? Math.sin(Math.sqrt(w) * Math.PI) * 58 : tenuta ? 30 * Math.min(1, (t - tenuta.t) / 220) + Math.sin(t / 28) * 2 : u < 1 ? Math.sin(u * Math.PI) * 13 : 0;
    s.muovi(pos, tira, 0);
    if (Math.abs(pos) > .6 && ora > pericolo) { pericolo = ora + 1100; r.suoni.suona('oh'); const l = pos > 0 ? 'b' : 'a', P = r.persone.get(s.S[l][0]); if (P?.in) { const q = r.punto(P, 'testa'); r.particelle.gocce(q.x, q.y - 40, 5); } }
  });
  return { aggiorna(v) {
    f = v.partita?.fune || f; meta = f.pos || 0; suona(r, v, v.fase_inizio); escono(r, v, s.ids);
    const adesso = letti(f);
    for (const [id, q] of adesso) {
      const P = r.persone.get(id);
      if (q.scivoli > (prima.get(id)?.scivoli || 0) && P?.in) { P.anima('colpito'); const k = r.punto(P, 'testa'); r.particelle.stelline(k.x, k.y, 7); r.suoni.suona('ahi'); }
    }
    prima = adesso; if (conta?.a) conteggio();
    for (const id of s.ids) r.persone.get(id)?.mostra({ online: inLinea(v, id) });
  } };
}

// ================================================================== tutti in pentola
export function funeEsito(r, c, v) {
  const f = v.partita?.fune || {}, vince = f.vince || 'a', perde = vince === 'a' ? 'b' : 'a', eta = c.partenza, fine = VERSO[perde] === 1 ? 1 : -1;
  pentolone(r, c); vapore(r, c, 160); const s = schiera(r, c, v, { pos: fine * (eta < 600 ? .8 : 1) }); s.presa(true); tabellone(r, c, v, { nuova: vince });
  const cadono = s.S[perde], n = cadono.length, passo = Math.min(300, 1900 / Math.max(1, n));
  let t0 = null; c.ogniFrame(t => { if (t < 450) s.muovi(fine * (.8 + .2 * t / 450), 0); else if (t0 == null) { t0 = 1; s.muovi(fine, 0); } });
  // posti in pentola: due file, quella dietro piu' in alto
  const buchi = i => { const dietro = n > 3 && i % 2 === 1, k = n > 3 ? Math.ceil(n / 2) : n, j = n > 3 ? i >> 1 : i, h = Math.min(240, 780 / k), q = Math.min(110, 290 / k); return { x: 960 + (j - (k - 1) / 2) * q + (dietro ? q * .4 : 0), y: Y_POT + h * .54 - (dietro ? 34 : 0), h, z: dietro ? 1200 + j : 1240 + j }; };
  cadono.forEach((id, i) => c.alle(450 + i * passo, tardi => {
    const P = r.persone.get(id), q = buchi(i); if (!P?.in) return;
    const dx = -fine * CORSA; P.corpo.style.translate = ''; s.dove.delete(id); P.el.classList.remove('tira', 'sq-a', 'sq-b'); P.mostra({ umore: 'triste' });
    if (tardi) { P.vai(q.x, q.y, q.h, { z: q.z }); P.posa('esulta'); P.mostra({ umore: 'triste' }); return; }
    P.metti(P.x + dx, P.y, P.h); P.posa('colpito'); P.vai(q.x, q.y, q.h, { dur: 520, ease: 'ease-in', z: q.z });
    P.corpo.animate([{ translate: '0 0', rotate: '0deg' }, { translate: '0 -230px', rotate: `${-VERSO[perde] * 200}deg`, offset: .5, easing: 'ease-in' }, { translate: '0 0', rotate: `${-VERSO[perde] * 360}deg` }], { duration: 520, easing: 'ease-out' });
    c.alle(c.adesso() + 500, () => { r.suoni.suona('tonfo'); r.particelle.gocce(q.x, Y_POT, 16, '#8a5426'); r.particelle.gocce(q.x, Y_POT, 8, '#c98549'); if (i === 0 || i === n - 1) r.scossa(); P.posa('triste'); });
  }, { sempre: true }));
  const dopo = 450 + n * passo + 350;
  c.alle(dopo, tardi => {
    s.corda.remove(); for (const id of s.S[vince]) { const P = r.persone.get(id); if (!P?.in) continue; P.el.classList.remove('tira'); P.posa('esulta'); P.mostra({ umore: 'felice' }); const da = P.corpo.style.translate; P.corpo.style.translate = ''; if (!tardi && da) P.corpo.animate([{ translate: da }, { translate: '0 0' }], { duration: 450, easing: 'ease-out' }); }   // tornano tutti dentro lo schermo
    if (!tardi) { r.suoni.suona('vittoria'); r.particelle.coriandoli(90); }
  }, { sempre: true });
  c.alle(Math.max(dopo, 2700), () => { const e = cartello(c, SQUADRE[vince].nome.toUpperCase() + '!', 'grande', 0); e.style.top = '455px'; e.style.color = vince === 'a' ? '#ffc83d' : '#b795ff'; }, { sempre: true });
  let u = 0; c.ogniFrame(t => { if (t > dopo && t > u) { u = t + 420; r.particelle.gocce(850 + Math.random() * 220, Y_POT - 6, 3, '#8a5426'); } });
  return {};
}
