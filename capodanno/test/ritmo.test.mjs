// Il voto del ritmo: chi suona bene prende tanto a qualunque ritardo, chi pesta a caso poco.
import test from 'node:test'; import assert from 'node:assert/strict'; import { votoRitmo } from '../comune/sfide.js'; import { dadi } from '../comune/melodie.js';
const ritmo = (n, r) => { const v = [[0, 0]]; while (v.length < n) v.push([v.at(-1)[0] + 1 + Math.floor(r() * 2), r() < .4 ? 1 : 0]); return v; };
const media = f => { let s = 0; for (let k = 1; k <= 60; k++) { const r = dadi(k * 77); s += f(ritmo(4 + 2 * (k % 5), r), r); } return Math.round(s / 60); };
const suona = (note, r, lag, err) => note.map(([p, s]) => [p * 290 + lag + (r() + r() - 1) * err, s]);
test('preciso, ritardo, sbavature, suoni scambiati, a caso', () => {
  const v = { esatto: media(n => votoRitmo(n, 290, n.map(([p, s]) => [p * 290, s]))), buono: media((n, r) => votoRitmo(n, 290, suona(n, r, 120, 60))), lento: media((n, r) => votoRitmo(n, 290, suona(n, r, 420, 60))), brillo: media((n, r) => votoRitmo(n, 290, suona(n, r, 150, 220))),
    scambiati: media(n => votoRitmo(n, 290, n.map(([p, s]) => [p * 290, 1 - s]))), pesta: media((n, r) => votoRitmo(n, 290, Array.from({ length: 40 }, (_, i) => [i * 150, r() < .5 ? 1 : 0]))), meta: media(n => votoRitmo(n, 290, n.filter((_, i) => i % 2).map(([p, s]) => [p * 290, s]))) };
  console.log(v); assert.equal(v.esatto, 10000); assert.ok(v.buono > 8800 && Math.abs(v.buono - v.lento) < 400); assert.ok(v.brillo < v.buono - 1200 && v.brillo > 3000); assert.ok(v.scambiati < 4000 && v.pesta < 3000 && v.meta < 5600); assert.equal(votoRitmo([[0, 0]], 290, []), 0);
});
