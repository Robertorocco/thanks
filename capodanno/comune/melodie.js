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
  const r = { i, titolo: m.titolo, u: m.u, metro: m.metro, battuta: m.u * m.metro, giro: m.u * m.metro * battute.length, battute, accordi };
  pronti.set(i, r); return r;
}

// Numeri a caso ripetibili (mulberry32).
export const dadi = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const MOLLA = { attesa: 600, dura: 1900 };   // dall'urlo: ms di grazia, durata minima
const STRETTO = 265;                               // distanza minima fra due colpi, in ms

// Lo spartito del tamburo per tutta la manche (piu' giri della stessa melodia, ogni volta con colpi diversi).
// -> { colpi:[{t, trappola}], molla:[{da,a}] } in ms dall'inizio della manche
export function tamburo(i, seme, fino = 124000) {
  const b = brano(i), r = dadi(seme | 0), n = Math.ceil(fino / b.battuta), tempo = b.metro === 12 && [6, 7].includes(b.i) ? 6 : 4;
  const colpi = [], molla = []; let ultimo = '', prossima = 11000 + r() * 6000, finoA = -1;
  for (let k = 1; k < n; k++) {                    // la prima battuta e' solo musica: si prende il tempo
    const da = k * b.battuta, note = b.battute[k % b.battute.length].map(x => x.t), forti = [], deboli = [];
    for (let t = 0; t < b.metro; t += tempo) { forti.push(t); deboli.push(t + (tempo === 6 ? 4 : 2)); }
    if (da >= prossima && da > finoA) { const quante = Math.ceil(MOLLA.dura / b.battuta); finoA = da + quante * b.battuta; molla.push({ da, a: finoA - 60 }); prossima = finoA + 9000 + r() * 9000; }
    // quanto e' cattivo il tamburo: cresce nel primo minuto
    const x = Math.min(1, da / 45000), pesi = { canto: 3, passo: 1.6 - x, zoppo: 1.5 + 2 * x, contro: .5 + 1.5 * x, raffica: .4 + 1.4 * x, vuoto: .7 };
    let tipo = 'passo';
    if (k >= 3) { const nomi = Object.keys(pesi).filter(p => p !== ultimo); let q = r() * nomi.reduce((s, p) => s + pesi[p], 0); tipo = nomi.find(p => (q -= pesi[p]) < 0) || nomi[0]; }
    ultimo = tipo;
    let v;
    if (tipo === 'canto') v = note;
    else if (tipo === 'passo') v = forti;
    else if (tipo === 'contro') v = [0, ...deboli.filter(() => r() < .75)];
    else if (tipo === 'raffica') { const meta = r() < .5 ? 0 : b.metro / 2; v = [0]; for (let t = meta; t < meta + b.metro / 2; t += 2) v.push(t); }
    else if (tipo === 'vuoto') v = [forti[Math.floor(r() * forti.length)]];
    else v = [...note.filter(() => r() > .4), ...deboli.filter(() => r() < .4)];
    // mai una fila di colpi tutti uguali: se la battuta e' troppo piena ne cadono alcuni a caso
    v = [...new Set(v)]; if (k >= 3) while (v.length > Math.max(1, Math.round(b.battuta / 470))) v.splice(Math.floor(r() * v.length), 1);
    for (const t of v.sort((p, q) => p - q)) {
      const ms = da + t * b.u, u = colpi.at(-1);
      if (u && ms - u.t < STRETTO) continue;
      colpi.push({ t: Math.round(ms), trappola: false });
    }
  }
  // durante "Molla!" i colpi diventano trappole; subito dopo l'urlo silenzio, per dare il tempo di reagire
  for (const m of molla) {
    for (let j = colpi.length - 1; j >= 0; j--) { const c = colpi[j]; if (c.t >= m.da - 90 && c.t < m.da + MOLLA.attesa) colpi.splice(j, 1); else if (c.t >= m.da + MOLLA.attesa && c.t <= m.a) c.trappola = true; }
    if (!colpi.some(c => c.trappola && c.t >= m.da && c.t <= m.a)) colpi.push({ t: Math.round(m.da + MOLLA.attesa + 300), trappola: true });
  }
  colpi.sort((p, q) => p.t - q.t);
  return { colpi, molla };
}
