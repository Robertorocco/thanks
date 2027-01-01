// Le quattro sfide sulla TV: Babbo dice (bandiere), Non guardare (frecce), La mestolata (mestolo), A ritmo (ritmo).
import { div, oggetto } from './regia.js';
import { nudo, inLinea, cartello, giocatore } from './scene.js';
import { tutorial } from './tutorial.js';
import { SFIDE, BANDIERE, MOTIVI } from '../comune/sfide.js';
import { quizDomanda, quizEsito } from './quiz.js';
import { corsaGara } from './corsa.js';
import { disegnoGara, disegnoEsito } from './disegno.js';

const K = '#0b0f26', T = `stroke="${K}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;
const dentro = (cls, html) => { const d = div(cls); d.innerHTML = html; return d; };
const S = v => v.partita?.sfida || {}, gioco = v => v.partita?.gioco;

// ---------------------------------------------------------------- il pubblico: una o due file in basso
// file uguali: si sfalsano, se no quelli dietro spariscono
function sfalsa(v, d) { if (v.length !== d * 2) return v; const p = (v[1].x - v[0].x) / 4; return v.map((q, i) => ({ ...q, x: q.x + (i < d ? -p : p) })); }
function posti(n) {
  const fila = (k, y, h) => { const p = Math.min(k <= 5 ? 270 : 230, 1800 / k); return Array.from({ length: k }, (_, i) => ({ x: 960 + (i - (k - 1) / 2) * p, y, h: Math.min(h, p * 1.45) })); };
  if (n <= 8) return fila(n, 985, n <= 5 ? 350 : 290);
  const d = Math.ceil(n / 2); return sfalsa([...fila(d, 1000, 238), ...fila(n - d, 790, 205)], d);
}
// Nella mestolata si sta in pentola: due file, `su` = testa fuori.
const BORDO = 700;
function inPentola(n) {
  const fila = (k, y, h) => { const p = Math.min(200, 1330 / k); return Array.from({ length: k }, (_, i) => ({ x: 960 + (i - (k - 1) / 2) * p, base: y, h: Math.min(h, p * 1.9) })); };
  if (n <= 7) return fila(n, BORDO + 45, 380).map(q => ({ ...q, z: 730 }));
  const d = Math.ceil(n / 2); return sfalsa([...fila(d, BORDO + 62, 330).map(q => ({ ...q, z: 730 })), ...fila(n - d, BORDO - 30, 290).map(q => ({ ...q, z: 710 }))], d);
}
const LENTI = '#8a5426';
function pentolone(r, c) {
  const strato = (html, z) => { const e = dentro('pentolone', `<svg viewBox="0 0 1920 1080">${html}</svg>`); e.style.zIndex = z; c.metti(e, r.strati.persone); };
  const lenti = (n, y0, h) => Array.from({ length: n }, (_, i) => `<ellipse cx="${300 + (i * 397) % 1320}" cy="${y0 + (i * 53) % h}" rx="13" ry="6" fill="${['#b5702f', '#6b3a1c', '#c98549'][i % 3]}"/>`).join('');
  strato(`<ellipse cx="960" cy="${BORDO}" rx="780" ry="104" fill="#8d9ac0" ${T}/><ellipse cx="960" cy="${BORDO + 8}" rx="748" ry="88" fill="#5a3218"/><ellipse cx="960" cy="${BORDO + 14}" rx="736" ry="78" fill="${LENTI}"/>${lenti(26, BORDO - 46, 50)}`, 700);
  strato(`<path d="M224,${BORDO + 14} C260,${BORDO - 40} 1660,${BORDO - 40} 1696,${BORDO + 14} C1690,${BORDO + 120} 230,${BORDO + 120} 224,${BORDO + 14} Z" fill="${LENTI}"/><path d="M270,${BORDO - 14} C500,${BORDO - 36} 1420,${BORDO - 36} 1650,${BORDO - 14}" fill="none" stroke="#6b3a1c" stroke-width="8" stroke-linecap="round" opacity=".6"/>${lenti(40, BORDO - 12, 76)}`, 720);
  strato(`<path d="M180,${BORDO} C180,${BORDO + 84} 470,${BORDO + 112} 960,${BORDO + 112} C1450,${BORDO + 112} 1740,${BORDO + 84} 1740,${BORDO} C1764,900 1730,1060 1690,1110 H230 C190,1060 156,900 180,${BORDO} Z" fill="#6f7ba6" ${T}/><path d="M182,${BORDO + 12} C190,${BORDO + 94} 480,${BORDO + 122} 960,${BORDO + 122} C1440,${BORDO + 122} 1730,${BORDO + 94} 1738,${BORDO + 12}" fill="none" stroke="#c9d2ee" stroke-width="20"/><path d="M262,870 C270,960 300,1010 330,1040" fill="none" stroke="#aeb9d6" stroke-width="22" stroke-linecap="round"/>${[[176, -1], [1744, 1]].map(([x, s]) => `<path d="M${x},800 q${s * 120},-14 ${s * 112},62 q${-s * 10},66 ${-s * 116},52" fill="none" stroke="${K}" stroke-width="50" stroke-linecap="round"/><path d="M${x},800 q${s * 120},-14 ${s * 112},62 q${-s * 10},66 ${-s * 116},52" fill="none" stroke="#8d9ac0" stroke-width="28" stroke-linecap="round"/>`).join('')}`, 740);
}
export function gente(r, c, v, ids, { dur = 0 } = {}) {
  const pentola = gioco(v) === 'mestolo', q = pentola ? inPentola(ids.length) : posti(ids.length), m = new Map();
  r.persone.solo(ids, 300);
  ids.forEach((id, i) => {
    const P = r.persone.get(id), p = q[i]; if (!P) return; P.azzera(); P.mostra({ ...nudo, nome: !pentola, online: inLinea(v, id) });
    if (pentola) { const y = p.base + p.h * 1.12; if (!P.in) P.metti(p.x, y, p.h); P.vai(p.x, y, p.h, { dur, z: p.z }); m.set(id, { ...p, giu: y, su: p.base + p.h * .56, sta: 'giu' }); }
    else { if (!P.in) P.metti(p.x < 960 ? -150 : 2070, p.y, p.h); P.vai(p.x, p.y, p.h, { dur, cammina: dur > 300 }); m.set(id, p); }
  });
  return m;
}
// Testa fuori o nascosta, con un guizzo.
function testa(r, m, id, su, svelto = 170) { const p = m.get(id), P = r.persone.get(id); if (!p || !P?.in || p.sta === (su ? 'su' : 'giu')) return; p.sta = su ? 'su' : 'giu'; P.vai(p.x, su ? p.su : p.giu, p.h, { dur: svelto, ease: su ? 'cubic-bezier(.3,1.7,.5,1)' : 'ease-in', z: p.z }); P.posa(su ? 'esulta' : 'fermo'); }
function restano(r, c, v) { const e = c.metti(div('restano', String(v.partita?.cerchio?.length || 0)), r.strati.hud); e.prepend(oggetto('persona')); return e; }

// ---------------------------------------------------------------- Babbo Natale alle bandierine
const bandiera = (f, cls = '') => dentro(`bandierina ${cls}`, `<svg viewBox="-30 -46 128 150"><path d="M-14,-36 V100" stroke="${K}" stroke-width="20" stroke-linecap="round"/><path d="M-14,-36 V100" stroke="#e8c48a" stroke-width="8" stroke-linecap="round"/><path d="M-10,-34 Q20,-46 44,-32 T92,-34 V32 Q68,44 44,32 T-10,34 Z" fill="${BANDIERE[f].col}" ${T}/><g transform="translate(41,0) scale(1.25)"><path d="${BANDIERE[f].d}" fill="#fff" stroke="${K}" stroke-width="4" stroke-linejoin="round"/></g></svg>`);
function babbo(r, c) {
  const e = c.metti(dentro('babbo', `<svg viewBox="-330 -470 660 620">
<g class="corpo-b"><path d="M-150,150 C-190,-20 -130,-120 0,-120 C130,-120 190,-20 150,150 Z" fill="#d8283a" ${T}/><path d="M-26,-110 H26 V150 H-26 Z" fill="#fff4dc"/><path d="M-163,62 H163 V104 H-163 Z" fill="#2a1c18" ${T}/><rect x="-36" y="52" width="72" height="62" rx="10" fill="#ffc83d" ${T}/>
<path d="M-96,-250 C-96,-340 96,-340 96,-250 V-190 C96,-110 -96,-110 -96,-190 Z" fill="#ffd2ad" ${T}/>
<path d="M-108,-226 C-136,-60 -50,-26 0,-20 C50,-26 136,-60 108,-226 C84,-190 50,-196 0,-196 C-50,-196 -84,-190 -108,-226 Z" fill="#fffaf0" ${T}/>
<path d="M-54,-184 Q-28,-206 0,-186 Q28,-206 54,-184 Q28,-160 0,-172 Q-28,-160 -54,-184 Z" fill="#fffaf0" ${T}/><path d="M-22,-150 Q0,-128 22,-150" fill="#a3172b" ${T}/>
<circle cx="0" cy="-212" r="21" fill="#ef6a5a" ${T}/><g fill="#ff8d8d" opacity=".8"><circle cx="-64" cy="-204" r="17"/><circle cx="64" cy="-204" r="17"/></g>
<g class="occhi-b"><ellipse cx="-36" cy="-246" rx="10" ry="14" fill="${K}"/><ellipse cx="36" cy="-246" rx="10" ry="14" fill="${K}"/></g><path d="M-58,-276 q22,-14 40,-2 M58,-276 q-22,-14 -40,-2" fill="none" stroke="#fffaf0" stroke-width="13" stroke-linecap="round"/>
<path d="M-104,-292 C-90,-420 50,-450 150,-372 C164,-350 158,-330 150,-316 C120,-360 96,-352 104,-292 Z" fill="#d8283a" ${T}/><circle cx="154" cy="-316" r="28" fill="#fffaf0" ${T}/><rect x="-120" y="-314" width="240" height="46" rx="23" fill="#fffaf0" ${T}/></g></svg>`), r.strati.dietro);
  // un braccio per lato: il sinistro regge le finte e le vere, come capita
  const braccia = [-1, 1].map(lato => { const b = dentro(`braccio-b ${lato < 0 ? 'sx' : 'dx'}`, `<svg viewBox="-40 -230 80 270"><path d="M0,0 V-150" stroke="${K}" stroke-width="74" stroke-linecap="round"/><path d="M0,0 V-150" stroke="#d8283a" stroke-width="56" stroke-linecap="round"/><rect x="-36" y="-172" width="72" height="30" rx="14" fill="#fffaf0" ${T}/><circle cy="-192" r="27" fill="#28a869" ${T}/></svg>`); e.append(b); return b; });
  const gira = (b, gradi, ms, ease = 'cubic-bezier(.3,1.5,.5,1)') => { const da = b._g ?? 150; b._g = gradi; b.animate([{ transform: `rotate(${da}deg)` }, { transform: `rotate(${gradi}deg)` }], { duration: ms, easing: ease, fill: 'forwards' }); };
  let n = 0;
  const alza = (f, piena, tardi) => {
    const lato = (n++ + f) % 2, b = braccia[lato], s = lato ? 1 : -1; b.querySelector('.bandierina')?.remove(); b.append(bandiera(f));
    gira(b, s * (piena ? 38 : 96), tardi ? 1 : piena ? 150 : 200);
    if (!piena) c.alle(c.adesso() + 330, () => gira(b, s * 150, 220, 'ease-in'), { sempre: true });
  };
  return { e, alza };
}

// ---------------------------------------------------------------- le frecce
const COLORI = ['#ef3e4a', '#ffc020', '#2f80d8', '#28a869', '#ff8a3d', '#b064ff'];
const freccia = (d, col, cls = '') => { const e = dentro(`freccia ${cls}`, `<svg viewBox="-60 -60 120 120"><path transform="rotate(${d * 90})" d="M0,-52 L46,0 H20 V50 H-20 V0 H-46 Z" fill="${col}" ${T}/></svg>`); return e; };
function sparpaglia(frecce, giro) {
  const n = frecce.length, col = n > 8 ? 7 : n > 4 ? 5 : 4, righe = Math.ceil(n / col), caso = i => { const x = Math.sin((giro * 31 + i) * 127.1) * 43758.5453; return x - Math.floor(x); };
  return frecce.map((d, i) => { const R = Math.floor(i / col), q = R === righe - 1 ? n - col * (righe - 1) : col, l = (righe > 1 ? 190 : 260) * (.85 + caso(i) * .35); return { d, l, x: 960 + ((i % col) - (q - 1) / 2) * 1500 / col + (caso(i + 40) - .5) * 70, y: (righe > 1 ? 210 + R * 235 : 330) + (caso(i + 80) - .5) * 50, col: COLORI[Math.floor(caso(i + 120) * COLORI.length)] }; });
}

// ---------------------------------------------------------------- il mestolo
const MESTOLO = `<svg viewBox="-260 -900 520 1060"><path d="M0,-20 V-880" stroke="${K}" stroke-width="66" stroke-linecap="round"/><path d="M0,-20 V-880" stroke="#c98549" stroke-width="44" stroke-linecap="round"/><path d="M-12,-60 V-860" stroke="#e8b27a" stroke-width="10" stroke-linecap="round"/><path d="M-220,-20 C-220,150 220,150 220,-20 Z" fill="#aeb9d6" ${T}/><ellipse cy="-20" rx="220" ry="46" fill="#dfe6fa" ${T}/><ellipse cy="-14" rx="180" ry="30" fill="#7683ad"/><path d="M-160,40 C-140,90 -90,112 -50,118" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".7"/></svg>`;
function mestolo(r, c, at) {
  const e = c.metti(dentro('mestolo', MESTOLO), r.strati.effetti); let colpito = false, finta = 2600, giu = -1e9;
  c.ogniFrame(t => {
    let y = 170 + Math.sin(t / 430) * 22, x = 960 + Math.sin(t / 900) * 430, rot = Math.sin(t / 900) * 8;
    if (t > finta) { giu = finta; finta = t + 1500 + (Math.sin(t) + 1) * 900; if (at - t > 700) r.suoni.suona('volo', .35); }     // finte: scende di botto e si ferma a meta'
    const u = (t - giu) / 520; if (u < 1 && at - t > 250) y += Math.sin(u * Math.PI) * 190;
    if (at && t > at - 130) { const k = Math.min(1, (t - at + 130) / 130), su = Math.max(0, (t - at - 260) / 500); y = y + (BORDO - 40 - y) * k * k - Math.min(1, su) * 430; x += (960 - x) * k; rot *= 1 - k; }
    e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;
    if (at && !colpito && t >= at) { colpito = true; if (t - at < 900) c.colpo?.(); }
  });
}

// ---------------------------------------------------------------- il ritmo
function spartito(r, c, note) {
  const L = note.at(-1)[0], e = c.metti(div('spartito'), r.strati.hud), X = p => 90 + p * Math.min(150, 1370 / Math.max(1, L));
  e.style.width = `${X(L) + 90}px`; const palle = note.map(([p, s]) => { const b = div(`nota ${s ? 'piatto' : 'tamburo'}`); b.style.left = `${X(p)}px`; b.style.top = s ? '86px' : '204px'; e.append(b); return b; });
  const ago = div('ago'); e.append(ago); return { e, palle, ago, X, L };
}

// ================================================================== si annuncia
export function sfidaVia(r, c, v) {
  const g = gioco(v), q = SFIDE[g], prima = S(v).giro === 1, ids = v.partita.cerchio;
  if (g === 'mestolo') pentolone(r, c); if (g === 'bandiere') babbo(r, c);
  gente(r, c, v, ids, { dur: c.partenza < 1200 ? (prima ? 1100 : 500) : 0 });
  if (prima) {
    const dura = v.fase_fine - v.fase_inizio, e = div('titolone'), spiega = tutorial(r, c, g, 1700, dura - 2800); e.append(div('', q.nome)); if (!spiega) e.append(Object.assign(document.createElement('small'), { textContent: q.regola }));
    c.metti(e, r.strati.hud); c.alle(0, () => r.suoni.suona('ingresso'));
    const n = c.metti(div('conta bassa'), r.strati.hud);
    [3, 2, 1].forEach((k, i) => c.alle(dura - 2700 + i * 900, tardi => { if (tardi) return; n.textContent = k; n.animate([{ transform: 'translate(-50%,-50%) scale(1.7)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-50%) scale(.9)', opacity: 0 }], { duration: 860, fill: 'forwards' }); r.suoni.suona('tic', k === 1); }));
  } else {
    restano(r, c, v); c.alle(0, () => r.suoni.suona('transizione'));
    cartello(c, g === 'ritmo' ? (S(v).giro >= 5 ? 'GRAN FINALE!' : 'PIÙ LUNGO!') : ids.length === 2 ? 'FINALE!' : `GIRO ${S(v).giro}`, 'giro', 100);
  }
  return {};
}

// ================================================================== si gioca
export function sfida(r, c, v) {
  if (gioco(v) === 'quiz') return quizDomanda(r, c, v);
  if (gioco(v) === 'corsa') return corsaGara(r, c, v);
  if (gioco(v) === 'disegno') return disegnoGara(r, c, v);
  const g = gioco(v), d = S(v).dati || {}, x = v.partita.segreto || {}, ids = v.partita.cerchio;
  if (g === 'mestolo') pentolone(r, c);
  const m = gente(r, c, v, ids), scelti = new Set(); restano(r, c, v);
  let scelte = {};
  const segna = v => {
    scelte = v.partita?.scelte || {};
    for (const id of ids) {
      const s = scelte[id], P = r.persone.get(id); if (!P) continue; P.mostra({ online: inLinea(v, id) });
      if (g === 'mestolo') { if (s) testa(r, m, id, s.v === 1); }
      else if (s && !scelti.has(id)) { scelti.add(id); P.mostra({ scelto: true }); if (c.adesso() > 700) r.suoni.suona('scelto'); }
    }
  };
  if (g === 'bandiere') {
    const b = babbo(r, c);
    for (const k of x.mosse || []) c.alle(k.piena ? x.at : k.t, tardi => { b.alza(k.f, k.piena, tardi); if (!tardi) { r.suoni.suona(k.piena ? 'segnale' : 'volo', k.piena ? undefined : .3); } }, { sempre: k.piena });
  } else if (g === 'frecce') {
    sparpaglia(d.frecce || [], S(v).giro).forEach((q, i) => c.alle(d.da + i * 25, tardi => { const e = freccia(q.d, q.col, tardi ? '' : 'spunta'); e.style.cssText = `left:${q.x}px;top:${q.y}px;width:${q.l}px;height:${q.l}px`; c.metti(e, r.strati.hud); if (!tardi && i % 3 === 0) r.suoni.suona('pop'); }, { sempre: true }));
    c.alle(120, () => cartello(c, 'QUALE MANCA?', 'giro', 120, 700));
    tempo(r, c, v, d.da);
  } else if (g === 'mestolo') {
    mestolo(r, c, x.at);
    cartello(c, 'TENETE PREMUTO!', 'giro alto2', 0, 2200);
    c.colpo = () => { r.suoni.suona('tonfo'); r.scossa(); r.particelle.gocce(960, BORDO, 40, '#8a5426'); r.particelle.gocce(560, BORDO, 18, '#c98549'); r.particelle.gocce(1360, BORDO, 18, '#c98549'); let k = 0; for (const id of ids) if (scelte[id]?.v === 1) { const P = r.persone.get(id); P?.anima('colpito'); P?.mostra({ umore: 'triste' }); const q = P && r.punto(P, 'testa'); if (q) r.particelle.stelline(q.x, q.y, 8); k++; } if (k) r.suoni.suona('ahi'); };
  } else {
    const u = d.passo, s = spartito(r, c, d.note), fine = d.ripeti + s.L * u;
    cartello(c, 'ASCOLTA', 'giro basso', 0, d.ascolta + s.L * u - 100);
    d.note.forEach(([p, q], i) => c.alle(d.ascolta + p * u, tardi => { s.palle[i].classList.add('ora'); if (!tardi) r.suoni.suona(q ? 'piatto' : 'tamburo'); }, { sempre: true }));
    // conto alla rovescia sul tempo, poi si suona a memoria: le note spariscono
    c.alle(d.ascolta + (s.L + 1) * u, () => s.e.classList.add('memoria'), { sempre: true });
    [3, 2, 1].forEach((k, i) => c.alle(d.ripeti - (3 - i) * u * 2, tardi => { if (tardi) return; r.suoni.suona('tic', k === 1); cartello(c, String(k), 'giro basso', c.adesso(), u * 2 - 330); }));
    c.alle(d.ripeti - 60, () => { s.e.classList.add('voi'); cartello(c, 'ORA VOI!', 'giro basso voi', c.adesso(), s.L * u + 600); }, { sempre: true });
    for (let k = 0; k <= s.L; k += 4) c.alle(d.ripeti + k * u, () => r.suoni.suona('battito'));
    c.ogniFrame(t => { const q = t < d.ripeti - u * 2 ? (t - d.ascolta) / u : (t - d.ripeti) / u; s.ago.style.transform = `translateX(${s.X(Math.max(-.4, Math.min(s.L + .4, q)))}px)`; });
    c.alle(fine + 500, () => r.suoni.suona('scudo'));
  }
  segna(v);
  return { aggiorna: segna };
}
export function tempo(r, c, v, da) { const b = c.metti(div('barra sotto'), r.strati.hud), q = div(''); b.append(q); c.ogniFrame(t => { q.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - (t - da) / (v.fase_fine - v.fase_inizio - da))).toFixed(4)})`; }); }

// ================================================================== chi esce
export function sfidaEsito(r, c, v) {
  if (gioco(v) === 'quiz') return quizEsito(r, c, v);
  if (gioco(v) === 'disegno') return disegnoEsito(r, c, v);
  const g = gioco(v), e = S(v).esito || {}, d = S(v).dati || {}, x = e.segreto || {}, prima = e.prima || [], fuori = e.fuori || [];
  if (g === 'mestolo') pentolone(r, c);
  const m = gente(r, c, v, prima); restano(r, c, v);
  if (g === 'ritmo') return ritmoEsito(r, c, v, e, d, m);
  if (g === 'bandiere') { const b = babbo(r, c); b.alza(x.giusto, true, true); }
  if (g === 'frecce') { const q = freccia(x.giusto, '#3ecf8e', 'giusta'); c.metti(q, r.strati.hud); c.alle(100, () => r.suoni.suona('segnale')); }
  for (const id of prima) {
    const P = r.persone.get(id), s = e.scelte?.[id]; if (!P) continue;
    if (g === 'mestolo') { P.mostra({ nome: false }); testa(r, m, id, !fuori.includes(id) || e.motivi[id] !== 'niente', 0); if (e.motivi?.[id] === 'colpito') P.posa('colpito'); }
    else if (s) P.sopra(g === 'bandiere' ? bandiera(s.v, 'mia') : freccia(s.v, s.v === x.giusto ? '#3ecf8e' : '#ef3e4a', 'mia'));
  }
  if (!fuori.length) { cartello(c, 'TUTTI SALVI!', 'giro', 500); c.alle(500, () => r.suoni.suona('perde')); return {}; }
  const passo = Math.min(260, 1100 / fuori.length);
  fuori.forEach((id, i) => {
    c.alle(700 + i * passo, tardi => { const P = r.persone.get(id); if (!P?.in) return; P.mostra({ umore: 'triste', nome: true }); P.posa('triste'); const q = r.punto(P, 'testa'); const t = c.metti(div('motivo', MOTIVI[e.motivi?.[id]] || ''), r.strati.hud); t.style.left = `${Math.max(120, Math.min(1800, q.x))}px`; t.style.top = `${q.y - m.get(id).h * .62}px`; t.dataset.id = id; if (!tardi) r.suoni.suona('ahi'); }, { sempre: true });
    c.alle(2500 + i * 90, tardi => {
      const P = r.persone.get(id); if (!P?.in) return; P.sopra(null); for (const t of r.strati.hud.querySelectorAll('.motivo')) if (t.dataset.id === id) t.remove();
      if (tardi) { P.esci(0); return; } P.posa('colpito');
      // via dalla scena con una capriola
      P.corpo.animate([{ translate: '0 0', rotate: '0deg' }, { translate: `${P.x < 960 ? -160 : 160}px -330px`, rotate: `${P.x < 960 ? -200 : 200}deg`, offset: .45, easing: 'ease-in' }, { translate: `${P.x < 960 ? -300 : 300}px 900px`, rotate: `${P.x < 960 ? -420 : 420}deg` }], { duration: 900, easing: 'ease-out' }).finished.then(() => P.esci(0)).catch(() => {});
      if (i < 3) r.suoni.suona('volo', .5);
    }, { sempre: true });
  });
  const nomi = fuori.map(id => giocatore(v, id)?.nick || ''); cartello(c, fuori.length === 1 ? `Fuori ${nomi[0]}!` : `Fuori in ${fuori.length}!`, 'giro esce', 700);
  c.alle(2600, () => { for (const id of v.partita.cerchio) { const P = r.persone.get(id); P?.mostra({ umore: 'felice' }); P?.posa('esulta'); P?.sopra(null); } }, { sempre: true });
  return {};
}
function ritmoEsito(r, c, v, e, d, m) {
  const voto = d.finale && e.medie ? id => e.medie[id] : id => e.scelte?.[id]?.v;      // alla fine conta la media di tutti i giri
  const ordine = [...e.prima].sort((a, b) => (voto(b) ?? -1) - (voto(a) ?? -1) || (b === e.migliore) - (a === e.migliore));
  ordine.forEach((id, i) => { const P = r.persone.get(id), s = voto(id); if (!P) return;
    c.alle(400 + (ordine.length - 1 - i) * 110, tardi => { const q = m.get(id), t = c.metti(div(`percento ${id === e.migliore ? 'primo' : ''}`, s != null ? `${Math.round(s / 100)}%` : '…'), r.strati.hud); t.style.left = `${q.x}px`; t.style.top = `${q.y - q.h * 1.17}px`; if (!tardi && i < 9) r.suoni.suona('pop'); }, { sempre: true }); });
  const M = r.persone.get(e.migliore), nome = giocatore(v, e.migliore)?.nick; if (!M) return {};
  c.alle(700 + ordine.length * 110, tardi => { M.posa('esulta'); M.mostra({ umore: 'felice', evidenzia: true }); const t = div('titolone basso'); t.append(div('', nome), Object.assign(document.createElement('small'), { textContent: d.finale ? 'ha la media migliore!' : 'aggiunge un colpo…' })); c.metti(t, r.strati.hud); if (!tardi) { r.suoni.suona(d.finale ? 'vittoria' : 'ingresso'); if (d.finale) r.particelle.coriandoli(90); } }, { sempre: true });
  c.allaFine(() => M.mostra({ evidenzia: false }));
  return {};
}
