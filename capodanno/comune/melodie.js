// Le dieci melodie natalizie (tutte di pubblico dominio) e il tamburo irregolare del tiro alla fune.
// TV e telefoni ricavano dallo stesso `seme` lo stesso identico spartito: nessuno deve trasmettere i colpi.
// Note: "g4/4" = sol4 lungo 4 sedicesimi; la durata vale finche' non cambia; "r" = pausa. "|" separa le battute (controllate dai test).
const M = (titolo, u, metro, volte, note, accordi, { giro = [0] } = {}) => ({ titolo, u, metro, volte, note, accordi, giro });

export const MELODIE = [
  M('Jingle Bells', 113, 16, 1, `d4/4 b4 a4 g4 | d4/12 d4/2 d4 | d4/4 b4 a4 g4 | e4/16 | e4/4 c5 b4 a4 | f#4/16 | d5/4 d5 c5 a4 | b4/16 |
    d4/4 b4 a4 g4 | d4/16 | d4/4 b4 a4 g4 | e4/12 e4/4 | e4/4 c5 b4 a4 | d5 d5 d5 d5 | e5 d5 c5 a4 | g4/8 d5/8 |
    b4/4 b4 b4/8 | b4/4 b4 b4/8 | b4/4 d5 g4/6 a4/2 | b4/16 | c5/4 c5 c5/6 c5/2 | c5/4 b4 b4 b4/2 b4 | b4/4 a4 a4 b4 | a4/8 d5/8 |
    b4/4 b4 b4/8 | b4/4 b4 b4/8 | b4/4 d5 g4/6 a4/2 | b4/16 | c5/4 c5 c5/6 c5/2 | c5/4 b4 b4 b4/2 b4 | d5/4 d5 c5 a4 | g4/16`,
  'G G G C Am D D G G G G C Am D D G G G G G C G A D G G G G C G D G'),
  M('We Wish You a Merry Christmas', 83, 12, 4, `g4/4 g4/2 a4 g4 f#4 | e4/4 e4 e4 | a4/4 a4/2 b4 a4 g4 | f#4/4 d4 d4 | b4/4 b4/2 c5 b4 a4 | g4/4 e4 d4/2 d4 | e4/4 a4 f#4 | g4/8 d4/4 |
    g4/4 g4 g4 | f#4/8 f#4/4 | g4/4 f#4 e4 | d4/8 a4/4 | b4/4 a4/2 a4 g4 g4 | d5/4 d4 d4/2 d4 | e4/4 a4 f#4 | g4/8 d4/4`,
  'G C A D B Em C G G D A D G D C G', { giro: [0, 0, 2, 2] }),
  M('Deck the Halls', 109, 16, 2, `c5/6 bb4/2 a4/4 g4 | f4 g4 a4 f4 | g4/2 a4 bb4 g4 a4/6 g4/2 | f4/4 e4 f4/8 | c5/6 bb4/2 a4/4 g4 | f4 g4 a4 f4 | g4/2 a4 bb4 g4 a4/6 g4/2 | f4/4 e4 f4/8 |
    g4/6 a4/2 bb4/4 g4 | a4/6 bb4/2 c5/4 g4 | a4/2 b4 c5/4 d5/2 e5 f5/4 | e5 d5 c5/8 | c5/6 bb4/2 a4/4 g4 | f4 g4 a4 f4 | d5/2 d5 d5 d5 c5/6 bb4/2 | a4/4 g4 f4/8`,
  'F F C F F F C F C F F C F F Bb F'),
  M('Joy to the World', 125, 8, 3, `d5/4 c#5/3 b4/1 | a4/6 g4/2 | f#4/4 e4 | d4/6 a4/2 | b4/6 b4/2 | c#5/6 c#5/2 | d5/6 d5/2 | d5/2 c#5 b4 a4 | a4/3 g4/1 f#4/2 d5 | d5 c#5 b4 a4 |
    a4/3 g4/1 f#4/2 f#4 | f#4 f#4 f#4 f#4/1 g4 | a4/6 g4/1 f#4 | e4/2 e4 e4 e4/1 f#4 | g4/6 f#4/1 e4 | d4/2 d5/4 b4/2 | a4/3 g4/1 f#4/2 g4 | f#4/4 e4 | d4/8 | r/8`,
  'D D A D G A D D D D D D D A A D D A D D', { giro: [0, 2, 0] }),
  M('Adeste Fideles', 94, 16, 2, `g4/8 d4/4 g4 | a4/8 d4/8 | b4/4 a4 b4 c5 | b4/8 a4/4 g4 | g4/8 f#4/4 e4 | f#4 g4 a4 b4 | f#4/8 e4/6 d4/2 | d4/12 r/4 | d5/8 c5/4 b4 | c5/8 b4/8 |
    a4/4 b4 g4 a4 | f#4/6 e4/2 d4/4 g4 | g4 f#4 g4 a4 | g4/8 d4/4 b4 | b4 a4 b4 c5 | b4/8 a4/4 b4 | c5 b4 a4 g4 | f#4/8 g4/4 c5 | b4/8 a4/6 g4/2 | g4/12 g4/4`,
  'G D G G Em D A D G G D D G G G G Am D D G'),
  M('O Tannenbaum', 104, 12, 3, `f4/3 f4/1 f4/6 g4/2 | a4/3 a4/1 a4/6 a4/2 | g4/2 a4 bb4/4 e4 | g4 f4 r/2 c4 | f4/3 f4/1 f4/6 g4/2 | a4/3 a4/1 a4/6 a4/2 | g4/2 a4 bb4/4 e4 | g4 f4 r/2 c5 |
    c5/2 a4 d5/6 c5/2 | c5 bb4 bb4/6 bb4/2 | bb4 g4 c5/6 bb4/2 | bb4 a4 a4/6 c4/2 | f4/3 f4/1 f4/6 g4/2 | a4/3 a4/1 a4/6 a4/2 | g4/2 a4 bb4/4 e4 | g4 f4 r/2 c4`,
  'F F C F F F C F F C C F F F C F', { giro: [0, 2, 0] }),
  M('Tu scendi dalle stelle', 100, 12, 4, `g4/4 a4/2 g4/4 f4/2 | f4/6 e4/4 d4/2 | e4/4 f4/2 g4/4 g4/2 | f4/4 e4/2 d4/4 e4/2 | d4/4 e4/2 f4/4 e4/2 | d4/6 a4/4 g4/2 | a4/4 g4/2 f4 e4 d4 | e4/10 e4/2 |
    d4/4 e4/2 f4/4 e4/2 | d4/6 a4/4 g4/2 | a4/4 g4/2 f4 e4 d4 | c4/10 g4/2`,
  'C C C G G G F C G G F C', { giro: [5, 5, 7, 5] }),
  M('Astro del ciel', 130, 12, 3, `g4/3 a4/1 g4/2 e4/6 | g4/3 a4/1 g4/2 e4/6 | d5/4 d5/2 b4/6 | c5/4 c5/2 g4/6 | a4/4 a4/2 c5/3 b4/1 a4/2 | g4/3 a4/1 g4/2 e4/6 | a4/4 a4/2 c5/3 b4/1 a4/2 | g4/3 a4/1 g4/2 e4/6 |
    d5/4 d5/2 f5/3 d5/1 b4/2 | c5/6 e5/6 | c5/2 g4 e4 g4/3 f4/1 d4/2 | c4/12`,
  'C C G C F C F C G C G C', { giro: [0, 2, 0] }),
  M('God Rest Ye Merry', 98, 16, 2, `e4/4 b4 b4 a4 | g4 f#4 e4 d4 | e4 f#4 g4 a4 | b4/12 e4/4 | e4 b4 b4 a4 | g4 f#4 e4 d4 | e4 f#4 g4 a4 | b4/12 b4/4 | c5 a4 b4 c5 | d5 e5 b4 a4 |
    g4 e4 f#4 g4 | a4/8 g4/4 a4 | b4/8 c5/4 b4 | b4 a4 g4 f#4 | e4/8 g4/2 f#4 e4/4 | a4/8 g4/4 a4 | b4 c5 d5 e5 | b4 a4 g4 f#4 | e4/16`,
  'Em C G B Em C G B Am G Em D G B Em D G B Em'),
  M('Carol of the Bells', 79, 12, 4, `bb4/4 a4/2 bb4 g4/4 | bb4 a4/2 bb4 g4/4 | bb4 a4/2 bb4 g4/4 | bb4 a4/2 bb4 g4/4 | d5/4 c5/2 d5 bb4/4 | d5 c5/2 d5 bb4/4 | d5 c5/2 d5 bb4/4 | d5 c5/2 d5 bb4/4 |
    bb5/4 a5/2 bb5 g5/4 | bb5 a5/2 bb5 g5/4 | bb5 a5/2 bb5 g5/4 | bb5 a5/2 bb5 g5/4 | bb4/4 a4/2 bb4 g4/4 | bb4 a4/2 bb4 g4/4 | bb4 a4/2 bb4 g4/4 | bb4 a4/2 bb4 g4/4`,
  'Gm F Eb D Gm F Eb D Gm F Eb D Gm F Eb Gm'),
];

const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const RAD = { C: 48, D: 50, Eb: 51, E: 52, F: 53, G: 43, A: 45, Am: 45, Bb: 46, B: 47, Em: 52, Gm: 43 };
export const semi = t => 12 * (+t.at(-1) + 1) + SEMI[t[0]] + (t[1] === '#' ? 1 : t[1] === 'b' && t.length === 3 ? -1 : 0);

// -> { titolo, battuta (ms), giro (ms), battute:[[{t,d,n}]], accordi:[[n,n,n]] } su un giro intero (circa un minuto)
const pronti = new Map();
export function brano(i) {
  i = ((i | 0) % MELODIE.length + MELODIE.length) % MELODIE.length;
  if (pronti.has(i)) return pronti.get(i);
  const m = MELODIE[i], acc = m.accordi.split(/\s+/), base = [];
  let dur = 4;
  for (const b of m.note.split('|')) {
    let t = 0; const v = [];
    for (const x of b.trim().split(/\s+/)) { const [n, d] = x.split('/'); if (d) dur = +d; if (n !== 'r') v.push({ t, d: dur, n: semi(n) }); t += dur; }
    if (t !== m.metro) throw new Error(`${m.titolo}: battuta ${base.length + 1} lunga ${t}`);
    base.push(v);
  }
  if (acc.length !== base.length) throw new Error(`${m.titolo}: ${acc.length} accordi, ${base.length} battute`);
  const battute = [], accordi = [];
  for (let k = 0; k < m.volte; k++) base.forEach((b, j) => {
    const su = m.giro[k % m.giro.length], r = RAD[acc[j]] + su, min = acc[j].endsWith('m');
    battute.push(b.map(x => ({ ...x, n: x.n + su }))); accordi.push([r, r + (min ? 15 : 16), r + 19]);
  });
  // la melodia si suona tutta alla stessa altezza: un'ottava sopra se resta comoda, altrimenti com'e' scritta
  const alta = Math.max(...battute.flat().map(x => x.n)) <= 81 ? 12 : 0;
  const r = { i, alta, titolo: m.titolo, u: m.u, metro: m.metro, battuta: m.u * m.metro, giro: m.u * m.metro * battute.length, battute, accordi };
  pronti.set(i, r); return r;
}

// Numeri a caso ripetibili (mulberry32).
export const dadi = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const STRETTO = 265;                               // distanza minima fra due colpi, in ms

// Lo spartito del tamburo per tutta la manche (piu' giri della stessa melodia, ogni volta con colpi diversi).
// Ogni colpo cade su una nota della melodia: chi canticchia la canzone ci prende. Imprevedibile e' QUALI note batte.
// -> { colpi:[{ t, tipo:'tocca'|'tieni'|'oro', fine? }] } in ms dall'inizio della manche.
//    tieni = si tiene premuto da t a fine (la nota lunga della canzone); oro = "Oh issa!", lo strappo di tutta la squadra.
export function tamburo(i, seme, fino = 124000) {
  const b = brano(i), r = dadi(seme | 0), n = Math.ceil(fino / b.battuta), tempo = b.metro === 12 && [6, 7].includes(b.i) ? 6 : 4;
  const forte = t => (t === 0 ? 3 : t % tempo ? 0 : t === b.metro / 2 ? 2 : 1.5);
  // 1) i momenti speciali
  const speciali = []; let tieni = 8000 + r() * 3000, oro = 14000 + r() * 4000;
  const libero = (da, a) => speciali.every(q => a < q.t - 560 || da > (q.fine || q.t) + 480);
  for (let k = 2; k < n; k++) {
    const da = k * b.battuta, note = b.battute[k % b.battute.length];
    if (da >= oro && note[0]?.t === 0 && libero(da, da)) { speciali.push({ t: Math.round(da), tipo: 'oro' }); oro = da + 13000 + r() * 6000; }
    if (da < tieni) continue;
    // la nota che dura da sola; se la canzone non ne ha, si tiene per mezza battuta o per una intera
    const lunghe = note.map(x => ({ da: da + x.t * b.u, dura: x.d * b.u - 110 })).filter(x => x.dura >= 720);
    if (!lunghe.length && note[0]?.t === 0) { const m = b.battuta - 130; lunghe.push({ da, dura: m > 1700 ? b.battuta / 2 - 110 : m }); }
    const x = lunghe.find(x => x.dura >= 640 && libero(x.da, x.da + Math.min(1800, x.dura)));
    if (x) { speciali.push({ t: Math.round(x.da), tipo: 'tieni', fine: Math.round(x.da + Math.min(1800, x.dura)) }); tieni = da + 8000 + r() * 5000; }
  }
  // 2) i colpi normali: ogni due battute cambia il modo di accompagnare
  const colpi = []; let stile = 'forti', prec = '';
  for (let k = 1; k < n; k++) {                    // la prima battuta e' solo musica: si prende il tempo
    const da = k * b.battuta, note = b.battute[k % b.battute.length], x = Math.min(1, da / 45000);
    if (k >= 3 && k % 2) {
      const pesi = { forti: 1.5 - x, tutte: 1 + 1.2 * x, canto: 1.6, dispari: .3 + 1.1 * x, risposta: .8 }, nomi = Object.keys(pesi).filter(p => p !== prec);
      let q = r() * nomi.reduce((s, p) => s + pesi[p], 0); stile = nomi.find(p => (q -= pesi[p]) < 0) || nomi[0]; prec = stile;
    }
    let v = note.map(z => ({ t: z.t, peso: forte(z.t) + Math.min(8, z.d) * .12 + r() * 1.3 }));
    if (stile === 'forti') v = v.filter(z => forte(z.t));
    else if (stile === 'dispari') v = v.filter((z, j) => j % 2 === (k % 4 < 2 ? 1 : 0));
    else if (stile === 'risposta' && k % 2 === 0) v = v.slice(-3);
    else if (stile === 'canto') v = v.filter(() => r() > .25);
    // nota lunghissima: il tamburo riempie il vuoto sui tempi del basso
    if (note.length === 1 && b.battuta > 1100 && r() < .4) v.push(...[b.metro / 2, b.metro / 2 + tempo].filter(t => t < b.metro).map(t => ({ t, peso: 1 })));
    if (!v.length) v = [{ t: note[0]?.t ?? 0, peso: 1 }];
    // al massimo tanti colpi alla volta: cadono per primi quelli meno importanti della frase
    const tanti = Math.max(1, Math.round(b.battuta / (620 - 200 * x))); v.sort((p, q) => q.peso - p.peso).splice(tanti);
    for (const z of v.sort((p, q) => p.t - q.t)) {
      const ms = Math.round(da + z.t * b.u), u = colpi.at(-1);
      if (u && ms - u.t < STRETTO) { if (forte(z.t) > forte(u.p)) colpi.pop(); else continue; }
      if (!speciali.every(q => ms < q.t - (q.tipo === 'oro' ? 540 : STRETTO) || ms > (q.fine || q.t) + (q.fine ? 330 : 440))) continue;
      colpi.push({ t: ms, tipo: 'tocca', p: z.t });
    }
  }
  return { colpi: [...colpi.map(({ t, tipo }) => ({ t, tipo })), ...speciali].sort((p, q) => p.t - q.t) };
}
