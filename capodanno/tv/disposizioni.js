// Dove stanno i piedi di ciascuno: salotto, cerchio, palco. Solo geometria, niente DOM.

// ---- salotto: fila davanti (C), fianchi della TV (A), fila di mezzo (B, sfalsata) ----
const fila = (n, y, h, x0 = 60, x1 = 1860, passoMax = 236) => { const p = Math.min(passoMax, (x1 - x0) / n); return Array.from({ length: n }, (_, i) => ({ x: 960 + (i - (n - 1) / 2) * p, y, h })); };
const fianchi = (n, y, h) => {
  const sx = Math.ceil(n / 2), dx = n - sx, v = [];
  const lato = (k, x0, x1) => { const p = Math.min(150, (x1 - x0) / k); return Array.from({ length: k }, (_, i) => ({ x: (x0 + x1) / 2 + (i - (k - 1) / 2) * p, y, h: Math.min(h, p * 1.5) })); };
  const a = lato(Math.max(sx, 1), 50, 610), b = lato(Math.max(dx, 1), 1310, 1870);
  for (let i = 0; i < Math.max(sx, dx); i++) { if (i < sx) v.push(a[i]); if (i < dx) v.push(b[i]); }
  return v;
};
export function salotto(n) {
  if (n <= 9) return fila(n, 898, Math.min(284, 1800 / n * 1.36));
  if (n <= 16) return [...fila(8, 902, 246, 70, 1850), ...fianchi(n - 8, 578, 186)];
  const resto = Math.max(0, n - 8), c = Math.max(8, Math.ceil(resto / 2)), b = Math.max(0, n - 8 - c);
  const p = 1800 / c, h = Math.min(198, p * .95);
  const C = fila(c, 908, h, 60, 1860, p).map((q, i) => ({ ...q, x: q.x - (b ? p * .24 : 0) }));
  const B = fila(c, 780, h * .96, 60, 1860, p).map(q => ({ ...q, x: q.x + p * .26 }));
  // la fila di mezzo parte dai bordi, cosi' al centro la TV resta libera piu' a lungo
  B.sort((q, w) => Math.abs(w.x - 960) - Math.abs(q.x - 960));
  return [...C, ...fianchi(8, 566, 172), ...B.slice(0, b)];
}
// Chi deve bere davanti e grande; gli altri si fanno da parte.
export function brindisi(d, altri) {
  const due = d > 8, n1 = due ? Math.ceil(d / 2) : d, bevono = [];
  if (!due) bevono.push(...fila(d, 902, Math.min(310, 1780 / d * 1.32), 70, 1850, 330));
  else {
    const p = 1800 / n1, h = Math.min(230, p * 1.05);
    bevono.push(...fila(n1, 906, h, 60, 1860, p).map(q => ({ ...q, x: q.x - p * .24 })), ...fila(d - n1, 756, h * .92, 60, 1860, p).map(q => ({ ...q, x: q.x + p * .26 })));
  }
  return { bevono, altri: altri <= 10 ? fianchi(altri, 570, 172) : [...fianchi(Math.ceil(altri / 2), 560, 165), ...fianchi(Math.floor(altri / 2), 735, 175)], due };
}

// ---- cerchio visto in prospettiva ----
// Verso: la SPEC dice "destra = posizione successiva". Chi guarda il centro ha alla sua destra chi, visto dall'alto, sta
// in senso ANTIORARIO. Quindi sullo schermo si gira: basso -> destra -> alto -> sinistra. Chi sta in basso ha il suo vicino
// di destra alla destra dello schermo, come sul telefono.
const ALTEZZE = [[2, 380], [4, 330], [6, 300], [8, 275], [10, 266], [12, 256], [14, 242], [16, 230], [18, 217], [20, 206]];
export function misureCerchio(n) {
  const h = (ALTEZZE.find(([k]) => n <= k) || [0, 206 * 20 / n])[1];
  const rx = n <= 2 ? 430 : n <= 4 ? 520 : n <= 6 ? 660 : n <= 8 ? 760 : 960 - h * .42 - 26;
  const alto = Math.max(352, h * .84 * 1.16 + 8), basso = 1080 - h * .155 - 10;
  return n <= 2 ? { h, rx, cy: 830, ry: 60, alto: 770, basso: 890, lontano: .96 } : { h, rx, cy: (alto + basso) / 2, ry: (basso - alto) / 2, alto, basso, lontano: .84 };
}
export function cerchio(n) {
  const m = misureCerchio(n), N = 720, w = m.h * .8, hh = m.h * 1.46;
  const P = t => ({ x: 960 + m.rx * Math.sin(t), y: m.cy + m.ry * Math.cos(t) });
  // passo uguale in "avatar" e non in pixel: due avatar vicini in verticale hanno bisogno di piu' spazio che in orizzontale
  const tab = [0]; let prec = P(0);
  for (let i = 1; i <= N; i++) { const q = P(i / N * 2 * Math.PI); tab.push(tab[i - 1] + Math.hypot((q.x - prec.x) / w, (q.y - prec.y) / hh)); prec = q; }
  const tot = tab[N];
  return u => {
    const s = ((u % 1) + 1) % 1 * tot; let a = 0, b = N; while (b - a > 1) { const k = (a + b) >> 1; if (tab[k] <= s) a = k; else b = k; }
    const p = P((a + (s - tab[a]) / ((tab[b] - tab[a]) || 1)) / N * 2 * Math.PI);
    const v = m.basso > m.alto ? (p.y - m.alto) / (m.basso - m.alto) : 1;
    return { x: p.x, y: p.y, h: m.h * (m.lontano + (1 - m.lontano) * v) };
  };
}
// Assegna i posti cercando la rotazione simmetrica che sposta meno persone. `prima`: Map id -> u.
export function assegnaCerchio(ids, prima) {
  const n = ids.length; if (!n) return [];
  let meglio = n === 2 ? .75 : 0, costo = Infinity;
  if (prima?.size && ids.some(id => prima.has(id))) for (let k = 0; k < 2 * n; k++) {
    if (n === 2 && k % 2 === 0) continue;
    const u0 = k / (2 * n); let s = 0;
    ids.forEach((id, i) => { if (!prima.has(id)) return; const d = Math.abs(((u0 + i / n - prima.get(id)) % 1 + 1.5) % 1 - .5); s += d * d; });
    if (s < costo - 1e-9) { costo = s; meglio = u0; }
  }
  const pos = cerchio(n);
  return ids.map((id, i) => { const u = ((meglio + i / n) % 1 + 1) % 1; return { id, u, ...pos(u) }; });
}
export function centroCerchio(n) { const m = misureCerchio(n); return n <= 2 ? { x: 960, y: 470, lato: 330 } : { x: 960, y: (m.alto + m.h * .13 + m.basso - m.h * 1.16) / 2 + (n < 5 ? 40 : 0), lato: Math.min(300, m.basso - m.h * 1.3 - m.alto - 24) }; }

// ---- palco: il vincitore in mezzo, gli altri ai lati ----
export function platea(n) {
  if (!n) return [];
  const perLato = Math.ceil(n / 2), righe = perLato > 4 ? (perLato > 10 ? 3 : 2) : 1, k = Math.ceil(perLato / righe);
  const p = Math.min(200, 600 / k), h = Math.min(290, p * 1.42, righe > 2 ? 150 : 999), v = [];
  const yy = righe === 1 ? [930] : righe === 2 ? [815, 1010] : [760, 890, 1020];
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, j = i >> 1, r = Math.floor(j / k), c = j % k;
    v.push({ x: 960 + s * (330 + p * (c + .5) + (r % 2 ? -p * .3 : 0)), y: yy[righe - 1 - r], h });
  }
  return v;
}
