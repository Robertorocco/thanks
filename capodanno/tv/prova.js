// Banco di prova: ogni scena con dati finti. ?scena=lobby&n=8  (&pulito = senza barra). Non parla col server.
import { oraServer } from '../comune/api.js';
import { Regia } from './regia.js';
import { Suoni } from './suoni.js';
import { scalaPalco, tastoMusica } from './palco.js';
import { MELODIE, tamburo } from '../comune/melodie.js';
import { impacca } from '../comune/contapunti.js';
import { Fantino } from '../comune/corsa.js';
import { fingi } from '../comune/disegni.js';

const q = new URLSearchParams(location.search), $ = id => document.getElementById(id), pulito = q.has('pulito');
const NOMI = ['Ciro', 'Nunzia', 'Gennaro', 'Assunta', 'Roberto', 'Titti', 'Pasquale', 'Mariarosaria', 'Enzo', 'Imma', 'Salvatore il Re', 'Lella', 'Antonio', 'Carmela', 'Peppe', 'Fortuna', 'Mimmo', 'Rosaria', 'Vincenzo', 'Giusy', 'Totò', 'Anna', 'Luca', 'Sofia'];
const G = (n, f = () => ({})) => Array.from({ length: n }, (_, i) => ({ id: `finto-${i}`, nick: NOMI[i % 24] + (i > 23 ? i : ''), sesso: i % 2 ? 'f' : 'm', foto_ver: 1, cuori: [3, 2, 3, 1, 2][i % 5], shot: [0, 0, 1, 2, 0, 4, 0, 6, 1, 8][i % 10], online: i % 9 !== 7, deve_bere: false, in_gioco: true, ...f(i) }));
const base = (fase, durata, giocatori, partita = null, eta = 0) => { const t = oraServer() - eta; return { ok: true, ora: oraServer(), ver: Math.random(), fase, fase_inizio: t, fase_fine: durata ? t + durata : null, pausa: false, bloccata: false, impostazioni: { perde: 'tutti', secondi_turno: 5 }, io: null, giocatori, partita }; };
const ids = g => g.map(x => x.id), casa = v => v[Math.floor(Math.random() * v.length)];
const P = (g, extra = {}) => ({ n: 1, gioco: '007', turno: 3, scudi_rotti: false, cerchio: ids(g), stato: Object.fromEntries(g.map((x, i) => [x.id, { vivo: true, colpi: i % 4, kill: i % 3, scelto: i % 3 === 0 }])), ...extra });

// Un turno finto ma coerente con le regole.
function turno(cerchio, stato, { scudiRotti = false, nullo = false, scontro = false } = {}) {
  const n = cerchio.length, azioni = {}, s = JSON.parse(JSON.stringify(stato));
  cerchio.forEach((id, i) => { const dx = cerchio[(i + 1) % n], sx = cerchio[(i - 1 + n) % n], r = Math.random();
    if (nullo) { s[id].colpi = Math.max(1, s[id].colpi); azioni[id] = { azione: 'spara', bersaglio: dx }; }
    else if (scontro) { s[id].colpi = Math.max(1, s[id].colpi); azioni[id] = i < n - n % 2 ? { azione: 'spara', bersaglio: i % 2 ? sx : dx } : { azione: 'ricarica' }; }
    else if (r < .36 && s[id].colpi > 0) azioni[id] = { azione: 'spara', bersaglio: Math.random() < .5 ? dx : sx }; else if (r < .66 && !(s[id].scudi >= 2)) azioni[id] = { azione: 'scudo' }; else if (r < .95) azioni[id] = { azione: 'ricarica' }; });
  const colpiti = new Map();
  for (const id in azioni) { const a = azioni[id]; if (a.azione === 'spara') { s[id].colpi--; if (azioni[a.bersaglio]?.bersaglio !== id && (scudiRotti || azioni[a.bersaglio]?.azione !== 'scudo')) colpiti.set(a.bersaglio, [...(colpiti.get(a.bersaglio) || []), id]); } if (a.azione === 'ricarica') s[id].colpi = Math.min(6, s[id].colpi + 1); }
  for (const id of cerchio) s[id].scudi = azioni[id]?.azione === 'scudo' ? (s[id].scudi || 0) + 1 : 0;
  const tutti = colpiti.size === n; if (tutti) for (const id of cerchio) s[id].colpi = 0;
  const morti = tutti ? [] : [...colpiti].map(([id, uccisori]) => ({ id, uccisori, causa: 'sparo' }));
  for (const m of morti) { s[m.id].vivo = false; for (const u of m.uccisori) s[u].kill++; }
  return { stato: s, dopo: cerchio.filter(id => tutti || !colpiti.has(id)), esito: { azioni, morti, nullo: tutti, cerchio_prima: cerchio } };
}
const esitoDi = (g, o) => { const p = P(g); const t = turno(p.cerchio, p.stato, o); return { p: { ...p, scudi_rotti: !!o?.scudiRotti, stato: t.stato, cerchio: t.dopo, esito: t.esito }, d: t.esito.morti.length ? 5000 : 3500 }; };
const D = (g, x = {}) => ({ ...P(g), turno: 6, cerchio: ids(g).slice(0, 2), duello: { a: g[0].id, b: g[1].id, giro: 1, segnale_at: null, spari: {}, anticipo: null, vincitore: null, perdente: null, per_caso: false, ...x } });
const V = (g, x = {}) => ({ ...P(g), cerchio: [g[0].id], vincitore: g[0].id, perdenti: ids(g).slice(1), ...x });
const duello = (g, x) => D(g, { vincitore: g[1].id, perdente: g[0].id, segnale_at: oraServer() - 900, spari: { [g[1].id]: oraServer() - 520, [g[0].id]: oraServer() - 430 }, ...x });

// il quizzone: una domanda inventata, quelle vere stanno solo nel database
const ZD = da => ({ da, tempo: 15000, topic: 'Musica internazionale', domanda: 'Quanti spicchi di mandarino ci vogliono, in media, per arrivare a mezzanotte?', risposte: ['Dodici, uno per rintocco', 'Nessuno', 'Tutti quelli di nonna', 'Trentuno'] });
const Z = (g, sfida) => ({ ...P(g), gioco: 'quiz', sfida, quiz: { topics: ['Musica internazionale', 'Cinema'], topic: 'Musica internazionale', punti: Object.fromEntries(g.map((x, i) => [x.id, 412 - i * 31])), giuste: {}, ordine: ids(g) } });
const F = (g, x = {}) => ({ n: 1, gioco: 'fune', turno: 0, scudi_rotti: false, cerchio: ids(g), stato: Object.fromEntries(g.map(y => [y.id, { vivo: true, colpi: 0, kill: 0, scelto: false }])),
  squadre: { a: ids(g).slice(0, Math.ceil(g.length / 2)), b: ids(g).slice(Math.ceil(g.length / 2)) }, fune: { manche: 2, vinte: { a: 1, b: 0 }, brano: +(q.get('brano') || 0), seme: +(q.get('seme') || 12345), pos: 0, tiri: {}, vince: null, ...x } });

const DD = (g, sfida) => ({ ...P(g), gioco: 'disegno', sfida, disegno: { sceglie: g[0].id, scelti: [g[0].id], tema: 'Un coccodrillo dal dentista', quanti: g.length, punti: Object.fromEntries(g.map((x, i) => [x.id, Math.max(0, 9 - i)])), meglio: {}, ordine: ids(g) } });
fingi(n => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><rect width="640" height="640" fill="#fff"/><g fill="none" stroke="hsl(${n * 47},80%,45%)" stroke-width="26" stroke-linecap="round"><circle cx="${260 + n * 9}" cy="240" r="${90 + n * 7 % 80}"/><path d="M${150 + n * 11 % 90},420 Q320,${430 + n * 37 % 170} 500,400 M320,340 L${300 + n * 13 % 60},560"/></g></svg>`)}`);

export const PROVE = {
  squadre: n => base('squadre', 15500, G(n), F(G(n), { manche: 0, vinte: { a: 0, b: 0 }, brano: null, seme: null })),
  'fune via': n => base('fune_via', 4500, G(n), F(G(n), { manche: 1, vinte: { a: 0, b: 0 } })),
  fune: n => base('fune', 120000, G(n), F(G(n), { pos: +(q.get('pos') || 0) }), +(q.get('eta') || 0)),
  'fune esito': n => base('fune_esito', 7000, G(n), F(G(n), { pos: 1, vince: 'a', vinte: { a: 2, b: 0 } })),
  'fune vincitore': n => { const g = G(n, i => ({ cuori: [2, 1, 2, 0, 1][i % 5] })), p = F(g, { vince: 'a', vinte: { a: 2, b: 0 } }); return base('vincitore', 6000, g, { ...p, vincitore: g[0].id, perdenti: p.squadre.b }); },
  'fune premio': n => { const g = G(n, i => ({ cuori: [2, 1, 2, 0, 1][i % 5] })), p = F(g, { vince: 'a', vinte: { a: 2, b: 0 } }); return base('premio', 20000, g, { ...p, vincitore: g[0].id, perdenti: p.squadre.b }); },
  quiz: n => base('sfida_via', 13000, G(n), Z(G(n), { giro: 1, dati: null, esito: null })),
  'quiz voto': n => { const g = G(n), v = base('sfida_voto', 12000, g, Z(g, { giro: 1, dati: null, esito: null })); v.partita.scelte = Object.fromEntries(ids(g).filter((_, i) => i % 4).map((id, i) => [id, { v: +(i % 3 > 0), t: 900 }])); return v; },
  'quiz domanda': n => base('sfida', 20700, G(n), Z(G(n), { giro: 1, dati: ZD(5700), esito: null })),
  'quiz esito': n => { const g = G(n), delta = Object.fromEntries(ids(g).map((id, i) => [id, i % 4 === 1 ? -25 : i % 5 === 3 ? 0 : 92 - i * 4])); return base('sfida_esito', 6000, g, Z(g, { giro: 2, dati: ZD(3500), esito: { fuori: [], motivi: {}, segreto: { giusto: 2 }, scelte: {}, prima: ids(g), migliore: null, delta } })); },
  'quiz podio': n => base('sfida_podio', 10000, G(n), Z(G(n), { giro: 6, dati: ZD(3500), esito: null })),
  disegno: n => base('sfida_via', 18000, G(n), DD(G(n), { giro: 1, dati: null, esito: null })),
  'disegno tema': n => base('sfida_tema', 20000, G(n), DD(G(n), { giro: 1, dati: null, esito: null })),
  'disegno gara': n => { const v = base('sfida', 90000, G(n), DD(G(n), { giro: 1, dati: {}, esito: null }), +(q.get('eta') || 0)); v.partita.scelte = Object.fromEntries(v.partita.cerchio.filter((_, i) => i % 3 === 1).map(id => [id, { v: 1 }])); return v; },
  'disegno voto': n => { const v = base('sfida_voto', 35000, G(n), DD(G(n), { giro: 1, dati: {}, esito: null })); v.partita.scelte = Object.fromEntries(v.partita.cerchio.filter((_, i) => i % 2).map(id => [id, { v: 1 }])); return v; },
  'disegno esito': n => { const g = G(n), I = ids(g), voti = Object.fromEntries(I.map((id, i) => [id, i === 1 ? 5 : i % 3])); return base('sfida_esito', 15000, g, DD(g, { giro: 1, dati: {}, esito: { fuori: [], prima: I, mostra: I, voti, vince: I[1], deriso: I[0] } }), +(q.get('eta') || 0)); },
  'disegno podio': n => base('sfida_podio', 10000, G(n), DD(G(n), { giro: 2, dati: {}, esito: null })),
  lobby: n => base('lobby', 0, G(n)),
  bere: n => base('lobby', 0, G(n, i => (i % 3 === 1 || n < 3 ? { cuori: 0, deve_bere: true } : {}))),
  'bere-tutti': n => base('lobby', 0, G(n, i => (i ? { cuori: 0, deve_bere: true } : {}))),
  'cuori e shot': n => base('benvenuto', 13000, G(n), P(G(n))),
  raduno: n => base('raduno', 13500, G(n), P(G(n))),
  scelta: n => base('scelta', 5000, G(n), P(G(n))),
  'scudi rotti': n => base('scelta', 5000, G(n), P(G(n), { scudi_rotti: true })),
  esito: n => { const g = G(n), e = esitoDi(g); return base('esito', e.d, g, e.p); },
  'esito scudi rotti': n => { const g = G(n), e = esitoDi(g, { scudiRotti: true }); return base('esito', e.d, g, e.p); },
  scontro: n => { const g = G(n), e = esitoDi(g, { scontro: true }); return base('esito', e.d, g, e.p); },
  nullo: n => { const g = G(n), e = esitoDi(g, { nullo: true }); return base('esito', e.d, g, e.p); },
  sonno: n => { const g = G(n), p = P(g), c = p.cerchio; const m = c.filter((_, i) => i % 4 === 0); return base('esito', 5000, g, { ...p, cerchio: c.filter(x => !m.includes(x)), esito: { azioni: {}, morti: m.map(id => ({ id, uccisori: [], causa: 'sonno' })), nullo: false, cerchio_prima: c } }); },
  passi: n => base('duello_passi', 8000, G(Math.max(2, n)), D(G(Math.max(2, n)))),
  'passi di nuovo': n => base('duello_passi', 8000, G(Math.max(2, n)), D(G(Math.max(2, n)), { giro: 2 })),
  attesa: n => base('duello_attesa', 12000, G(Math.max(2, n)), D(G(Math.max(2, n)), { segnale_at: oraServer() + 3000 })),
  'duello esito': n => { const g = G(Math.max(2, n)); return base('duello_esito', 5000, g, duello(g)); },
  anticipo: n => { const g = G(Math.max(2, n)); return base('duello_esito', 5000, g, duello(g, { anticipo: g[0].id, spari: {} })); },
  caso: n => { const g = G(Math.max(2, n)); return base('duello_esito', 5000, g, duello(g, { per_caso: true, spari: {} })); },
  vincitore: n => { const g = G(n, i => (i ? { cuori: [2, 1, 2, 0, 1][i % 5] } : {})); return base('vincitore', 6000, g, V(g)); },
  premio: n => { const g = G(n, i => (i ? {} : { cuori: 2 })); return base('premio', 20000, g, V(g)); },
  acqua: n => { const g = G(n, i => (i ? {} : { cuori: 3 })); return base('premio_scena', 6500, g, V(g, { premio: { tipo: 'acqua', bersaglio: null } })); },
  ciabatta: n => { const g = G(Math.max(2, n), i => (i === 1 ? { cuori: 1 } : {})); return base('premio_scena', 6500, g, V(g, { premio: { tipo: 'ruba', bersaglio: g[1].id } })); },
  'nessun premio': n => { const g = G(n); return base('premio_scena', 3000, g, V(g, { premio: { tipo: 'nessuno', bersaglio: null } })); },
  pausa: n => ({ ...base('scelta', 5000, G(n), P(G(n)), 1500), pausa: true }),
};

const palco = $('palco'), suoni = new Suoni(); tastoMusica(suoni);
if (pulito) $('comandi').remove();
scalaPalco(palco, { sopra: pulito ? 0 : 52 });
const regia = new Regia({ palco, codice: 'PROVA', ora: oraServer, foto: () => null, suoni });
let N = Math.max(0, +(q.get('n') || 8)), scena = q.get('scena') || 'lobby', recita = 0;
const dormi = ms => new Promise(r => setTimeout(r, ms));

// Una serata intera, senza fine, a velocita' regolabile: ?scena=serata&svelto=4
async function serata(io) {
  const k = +(q.get('svelto') || 1); let g = G(N, () => ({ cuori: 3, shot: 0, online: true })), partite = 0;
  const vivo = () => io === recita, va = async (f, d, p) => { if (!vivo()) throw 0; regia.mostra(base(f, d, g, p)); await dormi(d / k); };
  while (vivo()) {
    regia.mostra(base('lobby', 0, g)); await dormi(2500 / k);
    while (g.some(x => x.deve_bere)) { const x = casa(g.filter(x => x.deve_bere)); g = g.map(y => (y === x ? { ...y, cuori: 3, shot: y.shot + 1, deve_bere: false } : y)); if (!vivo()) return; regia.mostra(base('lobby', 0, g)); await dormi(1300 / k); }
    await dormi(3500 / k);
    const p = { ...P(g), n: ++partite, turno: 0 }; for (const id in p.stato) p.stato[id] = { vivo: true, colpi: 0, kill: 0, scelto: false };
    await va('raduno', 5000, p);
    while (p.cerchio.length > 2 && p.turno < 60) {
      p.turno++; delete p.esito; for (const id in p.stato) p.stato[id].scelto = false; await va('scelta', 1500, structuredClone(p));
      for (const id of p.cerchio) p.stato[id].scelto = true; if (vivo()) regia.mostra({ ...regia.vista, partita: structuredClone(p) }); await dormi(900 / k);
      const t = turno(p.cerchio, p.stato, { scudiRotti: p.scudi_rotti }); if (!t.dopo.length) continue; p.stato = t.stato; p.cerchio = t.dopo; p.esito = t.esito; await va('esito', t.esito.morti.length ? 5000 : 3500, structuredClone(p));
    }
    let vince = p.cerchio[0];
    if (p.cerchio.length > 1) {
      const [a, b] = p.cerchio, w = casa([a, b]), l = w === a ? b : a; vince = w; p.duello = { a, b, giro: 1 }; await va('duello_passi', 8000, structuredClone(p));
      p.duello.segnale_at = oraServer() + 3000 / k; await va('duello_attesa', 4000, structuredClone(p));
      p.duello = { ...p.duello, vincitore: w, perdente: l, spari: { [w]: p.duello.segnale_at + 310 }, anticipo: Math.random() < .3 ? l : null }; await va('duello_esito', 5000, structuredClone(p));
    }
    p.vincitore = vince; p.perdenti = ids(g).filter(x => x !== vince); g = g.map(x => (x.id === vince ? x : { ...x, cuori: Math.max(0, x.cuori - 1), deve_bere: x.cuori <= 1 }));
    await va('vincitore', 6000, structuredClone(p)); await va('premio', 3000, structuredClone(p));
    const v = g.find(x => x.id === vince), altri = g.filter(x => x.id !== vince && x.cuori > 0); p.premio = v.cuori < 3 && Math.random() < .5 ? { tipo: 'acqua' } : altri.length ? { tipo: 'ruba', bersaglio: casa(altri).id } : { tipo: 'nessuno' };
    g = g.map(x => (p.premio.tipo === 'acqua' && x.id === vince ? { ...x, cuori: x.cuori + 1 } : p.premio.tipo === 'ruba' && x.id === p.premio.bersaglio ? { ...x, cuori: x.cuori - 1, deve_bere: x.cuori <= 1 } : x));
    await va('premio_scena', p.premio.tipo === 'nessuno' ? 3000 : 6500, structuredClone(p));
  }
}
// Una manche che si muove da sola: chi tira, chi scivola, fino alla pentola.
async function tiro(io) {
  const g = G(N), p = F(g, { manche: 1, vinte: { a: 0, b: 0 } }), t0 = oraServer(); let v = base('fune_via', 4500, g, p); regia.mostra(v); await dormi(4500); if (io !== recita) return;
  v = { ...base('fune', 120000, g, p), fase_inizio: t0 + 4500 };
  const ori = tamburo(p.fune.brano, p.fune.seme).colpi.filter(c => c.tipo === 'oro'), tiri = Object.fromEntries(ids(g).map(id => [id, { scivoli: 0, ori: 0 }])); let j = 0, i = 0;
  for (let t; (t = oraServer() - v.fase_inizio) < 72000;) {
    if (io !== recita) return;
    if (++j % 9 === 3) tiri[casa(g).id].scivoli++;
    if (ori[i]?.t < t - 150) { i++; const bravi = .55 + Math.random() * .45; for (const x of g) if (Math.random() < bravi) tiri[x.id].ori++; }
    p.fune = { ...p.fune, pos: Math.max(-.95, Math.min(.95, Math.sin(t / 4000) * .55 + t / 120000)), tiri: Object.fromEntries(ids(g).map(id => [id, [1, impacca(tiri[id])]])) }; regia.mostra({ ...v, partita: structuredClone(p) }); await dormi(420);
  }
  p.fune = { ...p.fune, pos: 1, vince: 'a', vinte: { a: 1, b: 0 } }; if (io === recita) regia.mostra(base('fune_esito', 7000, g, p));
}
async function arrivi(io) { let g = []; regia.mostra(base('lobby', 0, g)); for (let i = 0; i < N; i++) { await dormi(700); if (io !== recita) return; g = G(i + 1); regia.mostra(base('lobby', 0, g)); } }
async function bevuta(io) { let g = G(N, i => (i % 3 === 1 ? { cuori: 0, deve_bere: true } : {})); regia.mostra(base('lobby', 0, g)); for (const x of g.filter(x => x.deve_bere)) { await dormi(2200); if (io !== recita) return; g = g.map(y => (y.id === x.id ? { ...y, cuori: 3, shot: y.shot + 1, deve_bere: false } : y)); regia.mostra(base('lobby', 0, g)); } }
// Una partita intera di una sfida, con giocatori finti e le stesse regole del server (in piccolo).
const sfida = gioco => async io => {
  const g = G(N), tiro = n => Math.floor(Math.random() * n), p = { ...F(g), gioco, squadre: undefined, fune: undefined }; let vivi = ids(g), ritmo = null; const punti = {};
  const va = async (fase, ms, s, extra = {}) => { if (io !== recita) throw 0; regia.mostra(base(fase, ms, g, { ...p, cerchio: vivi, sfida: s, ...extra })); await dormi(ms); if (io !== recita) throw 0; };
  for (let giro = +(q.get('giro') || 1); giro < 40; giro++) {
    const f = Math.max(.45, 1 - .07 * (giro - 1)), scelte = {}, S0 = { giro, dati: null, esito: null }; let dati = {}, x = {}, dura, su = [];
    if (gioco === 'ritmo') { ritmo ??= [[0, 0]]; while (ritmo.length < 2 + 2 * giro) ritmo.push([ritmo.at(-1)[0] + 1 + tiro(2), +(Math.random() < .4)]); }
    await va('sfida_via', giro === 1 || giro === +q.get('giro') ? 13000 : 1500, S0);
    if (gioco === 'bandiere') { const k = Math.min(4, 2 + ((giro - 1) >> 1)), giusto = tiro(k); let t = 1600 + Math.random() * 900; const mosse = []; for (let i = giro === 1 ? 0 : tiro(Math.min(4, giro + 1)); i > 0; i--) { mosse.push({ t, f: (giusto + 1 + tiro(k - 1)) % k, piena: false }); t += 700 + Math.random() * 500; } mosse.push({ t, f: giusto, piena: true }); dati = { colori: k }; x = { giusto, at: t, mosse }; dura = t + 2600 * f; su = vivi.map(id => [id, Math.random() < .13 ? (giusto + 1) % k : giusto, t + 350 + Math.random() * 1500 * f]); }
    if (gioco === 'frecce') { const giusto = tiro(4), v = [0, 1, 2, 3].filter(d => d !== giusto); for (let i = Math.min(11, 2 * giro - 2); i > 0; i--) v.push((giusto + 1 + tiro(3)) % 4); dati = { da: 900, frecce: v.sort(() => Math.random() - .5) }; x = { giusto }; dura = 900 + 4500 * f; su = vivi.map(id => [id, Math.random() < .13 ? (giusto + 1) % 4 : giusto, 1700 + Math.random() * 3000 * f]); }
    if (gioco === 'mestolo') { const at = 4200 + Math.random() * 5500; x = { at }; dura = at + 700; su = vivi.flatMap(id => [[id, 1, 200 + Math.random() * 900], [id, 0, 2300 + Math.random() * 8000]]); }
    if (gioco === 'ritmo') { const L = ritmo.at(-1)[0], rip = 1300 + (L + 1) * 290 + 1900; dati = { passo: 290, note: [...ritmo], ascolta: 1300, ripeti: rip, finale: giro >= 5 }; dura = rip + L * 290 + 1300; su = vivi.map(id => [id, 2500 + tiro(7400), dura - 500 + Math.random() * 300]); }
    if (io !== recita) return; const t0 = oraServer(), v = () => ({ ...base('sfida', dura, g, { ...p, cerchio: vivi, sfida: { ...S0, dati }, segreto: x, scelte: { ...scelte } }), fase_inizio: t0, fase_fine: t0 + dura });
    su.sort((a, b) => a[2] - b[2]); regia.mostra(v());
    for (let t; (t = oraServer() - t0) < dura;) { let c = false; while (su[0]?.[2] <= t) { const [id, val, ms] = su.shift(); scelte[id] = { v: val, t: ms }; c = true; } if (c) regia.mostra(v()); await dormi(150); if (io !== recita) return; }
    const motivi = {}; let migliore = null, medie = null; const ord = [...vivi].sort((a, b) => scelte[b]?.t - scelte[a]?.t);
    if (gioco === 'ritmo') { for (const id of vivi) punti[id] = (punti[id] || 0) + giro * scelte[id].v; medie = Object.fromEntries(vivi.map(id => [id, Math.round(punti[id] / (giro * (giro + 1) / 2))])); migliore = [...vivi].sort((a, b) => dati.finale ? punti[b] - punti[a] : scelte[b].v - scelte[a].v)[0]; }
    else { for (const id of vivi) { const s = scelte[id]; if (!s) motivi[id] = 'niente'; else if (gioco === 'mestolo' ? s.v === 1 : s.v !== x.giusto) motivi[id] = gioco === 'mestolo' ? 'colpito' : 'sbaglio'; } if (gioco === 'mestolo') { const giu = ord.filter(id => scelte[id]?.v === 0); if (giu.length > 1) motivi[giu.at(-1)] = 'primo'; } if (!Object.keys(motivi).length) motivi[ord[0]] = 'lento'; if (Object.keys(motivi).length === vivi.length) for (const k in motivi) delete motivi[k]; }
    const prima = vivi, fuori = Object.keys(motivi); vivi = vivi.filter(id => !fuori.includes(id));
    await va('sfida_esito', gioco === 'ritmo' ? 5500 : 4000, { ...S0, dati, esito: { fuori, motivi, segreto: x, scelte, prima, migliore, medie } });
    if (dati.finale || vivi.length === 1) { const id = migliore || vivi[0]; vivi = [id]; await va('vincitore', 6000, S0, { vincitore: id, perdenti: ids(g).filter(y => y !== id) }); return; }
  }
};
// Una corsa finta: fantini automatici piu' o meno bravi, con gli stessi messaggi dei telefoni.
async function corsa(io) {
  const g = G(N), I = ids(g), d = { seme: +(q.get('seme') || Math.floor(Math.random() * 1e6)), lunga: 560, da: 4200 }, p = { ...F(g), gioco: 'corsa', squadre: undefined, fune: undefined, corsa: { gare: {}, tempi: {}, ordine: null } };
  const va = async (fase, ms, s, x = {}) => { if (io !== recita) throw 0; regia.mostra(base(fase, ms, g, { ...p, sfida: s, ...x })); await dormi(ms); };
  if (!q.has('eta')) await va('sfida_via', 18000, { giro: 1, dati: null, esito: null }); if (io !== recita) return;
  const t0 = oraServer(), f = I.map((_, i) => ({ f: new Fantino({ ...d, t: -4.2 }), r: 5.3 - (i * 7 % 10) * .2, e: .05 + (i % 4) * .07, n: .2 + Math.random() * .3, k: {} })), fine = 95000; let ult = null;
  for (let t; (t = oraServer() - t0) < fine;) {
    if (io !== recita) return; const s = (t - d.da) / 1000;
    f.forEach((b, i) => { for (let z = b.f.t; z <= s; z += 1 / 60) { b.f.avanza(z); if (z >= b.n) { b.f.galoppa(z); b.n = z + 1 / b.r; } const o = b.f.ostacoli[b.f.prossimo]; if (o) { b.k[b.f.prossimo] ??= .31 + (Math.random() - .5) * 4 * b.e; if ((o.x - b.f.x) / Math.max(1, b.f.v) < b.k[b.f.prossimo]) b.f.salta(z); } if (b.f.x > 200 + i * 17) b.f.daiCarota(z); }
      const w = b.f; p.corsa.gare[I[i]] = [Math.round(w.t * 1000), Math.min(w.x, d.lunga), w.v, w.saltoX, w.colpoX, (w.corre ? 1 : 0) + (w.fermo > w.t && w.fermo > 0 ? 8 : 0)]; if (w.arrivo != null) p.corsa.tempi[I[i]] = Math.round(w.arrivo * 1000); });
    regia.mostra({ ...base('sfida', fine, g, { ...structuredClone(p), sfida: { giro: 1, dati: d, esito: null } }), fase_inizio: t0 }); if (Object.keys(p.corsa.tempi).length === I.length) { ult ??= t; if (t > ult + 2600) break; } await dormi(380);
  }
  p.corsa.ordine = [...I].sort((a, b) => p.corsa.tempi[a] - p.corsa.tempi[b]); await va('sfida_podio', 9000, { giro: 1, dati: d, esito: null });
}
const FILM = { corsa, 'babbo dice': sfida('bandiere'), 'non guardare': sfida('frecce'), mestolata: sfida('mestolo'), 'a ritmo': sfida('ritmo'), serata, tiro, arrivi, bevuta };

function vai() {
  const io = ++recita; if ($('quanti')) { $('quanti').textContent = N; $('scena').value = scena; $('melodia').value = scena === 'tiro' ? q.get('brano') || '' : ''; }
  history.replaceState(null, '', `?scena=${encodeURIComponent(scena)}&n=${N}${['brano', 'seme', 'pos', 'eta', 'giro'].map(k => (q.get(k) ? `&${k}=${q.get(k)}` : '')).join('')}${pulito ? '&pulito' : ''}${q.get('svelto') ? `&svelto=${q.get('svelto')}` : ''}`);
  regia.chiave = null; if (FILM[scena]) FILM[scena](io).catch(() => {}); else regia.mostra((PROVE[scena] || PROVE.lobby)(/^(lobby|bere)/.test(scena) ? N : Math.max(2, N)));
}
if (!pulito) {
  for (const k of [...Object.keys(PROVE), ...Object.keys(FILM)]) $('scena').add(new Option(k, k));
  // scegliere una melodia fa partire una manche intera con quella, col suono acceso
  MELODIE.forEach((m, i) => $('melodia').add(new Option(`♪ ${m.titolo}`, i)));
  $('melodia').onchange = e => { const x = e.target.value; e.target.blur(); if (x === '') return; suoni.accendi(); q.set('brano', x); q.set('seme', 1 + Math.floor(Math.random() * 1e6)); q.delete('eta'); scena = 'tiro'; vai(); };
  addEventListener('pointerdown', () => suoni.accendi(), { once: true });
  $('scena').onchange = e => { scena = e.target.value; e.target.blur(); vai(); };
  $('piu').onclick = () => { N++; vai(); }; $('meno').onclick = () => { N = Math.max(0, N - 1); vai(); }; $('rifai').onclick = vai; $('suono').onclick = () => suoni.accendi();
  addEventListener('keydown', e => { const t = [...$('scena').options].map(o => o.value), i = t.indexOf(scena); if (e.key === 'ArrowDown') scena = t[(i + 1) % t.length]; else if (e.key === 'ArrowUp') scena = t[(i - 1 + t.length) % t.length]; else if (e.key === 'ArrowRight') N++; else if (e.key === 'ArrowLeft') N = Math.max(0, N - 1); else if (e.key !== ' ') return; e.preventDefault(); vai(); });
}
vai();
window.__prova = { regia, suoni, PROVE, base, G, P, vai: (s, n) => { scena = s; N = n; vai(); } };
