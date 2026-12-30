// Il contapunti del tiro alla fune con giocatori finti: chi va a tempo vince, chi pesta a caso no.
import test from 'node:test'; import assert from 'node:assert/strict';
import { tamburo, MELODIE, dadi } from '../comune/melodie.js';
import { contapunti } from '../comune/contapunti.js';
const gara = (i, seme, { lag = 90, errore = 30, manca = .08, fermo = .95, reazione = 330, secondi = 60 } = {}) => {
  const r = dadi(seme * 7 + 1), g = () => (r() + r() + r() - 1.5) * 1.2 * errore, { colpi, molla } = tamburo(i, seme), c = contapunti(i, seme), t = [];
  for (const k of colpi) { if (k.t > secondi * 1000) break; const m = molla.find(m => k.t >= m.da + reazione && k.t <= m.a); if (m && r() < fermo) continue; if (r() > manca) t.push(k.t + lag + g()); }
  for (const x of t.sort((a, b) => a - b)) c.tocca(x); return c;
};
const pesta = (i, seme, ogni) => { const c = contapunti(i, seme), r = dadi(seme); for (let t = 0; t < 60000; t += ogni * (.85 + r() * .3)) c.tocca(t); return c; };
const media = f => { let s = 0, n = 0; for (let i = 0; i < MELODIE.length; i++) for (let k = 1; k < 9; k++) { s += f(i, k * 97 + i); n++; } return s / n; };
test('chi va a tempo fa molti punti, a qualunque ritardo della TV', () => {
  const buono = media((i, s) => gara(i, s).punti), lento = media((i, s) => gara(i, s, { lag: 280 }).punti), subito = media((i, s) => gara(i, s, { lag: 0 }).punti), medio = media((i, s) => gara(i, s, { errore: 90 }).punti), brillo = media((i, s) => gara(i, s, { errore: 160, manca: .2 }).punti);
  console.log({ buono, lento, subito, medio, brillo }); assert.ok(buono > 35); assert.ok(lento > buono * .75, 'ritardo 280'); assert.ok(subito > buono * .8, 'ritardo 0'); assert.ok(medio < buono * .85 && brillo < medio * .7 && brillo > 8);
});
test('pestare a caso non conviene mai', () => { for (const ogni of [70, 110, 160, 230, 320, 450]) { const p = media((i, s) => pesta(i, s, ogni).punti); console.log(ogni, p.toFixed(1)); assert.ok(p < 5, `ogni ${ogni} ms: ${p}`); } });
test('chi casca nel "Molla!" perde terreno, chi si ferma no', () => {
  const attento = media((i, s) => gara(i, s, { fermo: 1 }).scivoli), sciocco = gara, c = media((i, s) => sciocco(i, s, { fermo: 0 }).scivoli); console.log({ attento, c }); assert.ok(attento < .1); assert.ok(c >= 3);
});
