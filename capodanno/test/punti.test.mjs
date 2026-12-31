// Il contapunti del tiro alla fune con giocatori finti: chi va a tempo vince, chi pesta a caso no. E quanto durano le manche.
import test from 'node:test'; import assert from 'node:assert/strict';
import { tamburo, MELODIE, dadi } from '../comune/melodie.js';
import { contapunti, impacca, spacca } from '../comune/contapunti.js';
// un giocatore finto: la lista dei suoi gesti [ms, 'giu'|'su']
export function gesti(i, seme, chi, { lag = 90, errore = 30, manca = .08, tiene = .95, secondi = 60 } = {}) {
  const r = dadi(seme * 7 + 1 + chi * 101), g = () => (r() + r() + r() - 1.5) * 1.2 * errore, v = [];
  for (const k of tamburo(i, seme).colpi) { if (k.t > secondi * 1000) break; if (r() < manca) continue; const x = k.t + lag + g(); v.push([x, 'giu'], [k.tipo === 'tieni' && r() < tiene ? k.fine + lag + 40 + g() : x + 70, 'su']); }
  return v.sort((a, b) => a[0] - b[0]);
}
const suona = (c, v) => { for (const [x, q] of v) { c.avanza(x); if (q === 'giu') c.tocca(x); else c.lascia(x); } return c; };
const gara = (i, seme, o) => suona(contapunti(i, seme), gesti(i, seme, 0, o));
const pesta = (i, seme, ogni) => { const r = dadi(seme), v = []; for (let t = 0; t < 60000; t += ogni * (.85 + r() * .3)) v.push([t, 'giu'], [t + 50, 'su']); return suona(contapunti(i, seme), v); };
const media = f => { let s = 0, n = 0; for (let i = 0; i < MELODIE.length; i++) for (let k = 1; k < 9; k++) { s += f(i, k * 97 + i); n++; } return s / n; };
test('chi va a tempo fa molti punti, a qualunque ritardo della TV', () => {
  const buono = media((i, s) => gara(i, s).punti), lento = media((i, s) => gara(i, s, { lag: 280 }).punti), subito = media((i, s) => gara(i, s, { lag: 0 }).punti), medio = media((i, s) => gara(i, s, { errore: 90 }).punti), brillo = media((i, s) => gara(i, s, { errore: 160, manca: .2 }).punti);
  console.log({ buono, lento, subito, medio, brillo }); assert.ok(buono > 35); assert.ok(lento > buono * .7, 'ritardo 280'); assert.ok(subito > buono * .8, 'ritardo 0'); assert.ok(medio < buono * .9 && brillo < medio * .7 && brillo > 8);
});
test('pestare a caso non conviene mai', () => { for (const ogni of [70, 110, 160, 230, 320, 450]) { const p = media((i, s) => pesta(i, s, ogni).punti); console.log(ogni, p.toFixed(1)); assert.ok(p < 5, `ogni ${ogni} ms: ${p}`); } });
test('chi lascia presto scivola, chi tiene no; gli strappi si contano', () => {
  const bravo = media((i, s) => gara(i, s, { tiene: 1, manca: 0 }).scivoli), molle = media((i, s) => gara(i, s, { tiene: 0, manca: 0 }).scivoli), ori = media((i, s) => gara(i, s, { manca: 0 }).ori);
  console.log({ bravo, molle, ori }); assert.ok(bravo < .1); assert.ok(molle > 3); assert.ok(ori >= 2);
  assert.deepEqual(spacca(impacca({ ori: 7, scivoli: 12 })), { ori: 7, scivoli: 12 });
});
test('una manche dura circa un minuto (15 giocatori di bravura diversa)', () => {
  const durate = []; const D = Math.max(3.6, 11 / Math.sqrt(7));
  for (let g = 0; g < 60; g++) {
    const i = g % 10, seme = g * 131 + 5, r = dadi(g + 1), P = Array.from({ length: 15 }, (_, k) => ({ lato: k % 2, c: contapunti(i, seme), v: gesti(i, seme, k, { errore: 40 + r() * 120, manca: .05 + r() * .2, tiene: .6 + r() * .4, secondi: 121 }), j: 0 }));
    let fine = 120;
    for (let t = 0; t < 120000; t += 600) {
      for (const p of P) while (p.j < p.v.length && p.v[p.j][0] <= t) { const [x, q] = p.v[p.j++]; p.c.avanza(x); if (q === 'giu') p.c.tocca(x); else p.c.lascia(x); }
      const m = l => { const z = P.filter(p => p.lato === l); return z.reduce((s, p) => s + p.c.punti, 0) / z.length; }, soglia = D * (t > 45000 ? Math.max(.05, 1 - .95 * (t - 45000) / 75000) : 1);
      if (t >= 15000 && Math.abs(m(0) - m(1)) >= soglia) { fine = t / 1000; break; }
    }
    durate.push(fine);
  }
  durate.sort((a, b) => a - b); const med = durate[30]; console.log('durata: mediana', med, 's, da', durate[3], 'a', durate[56]); assert.ok(med > 35 && med < 80);
});
