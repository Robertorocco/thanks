import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MELODIE, brano, tamburo, MOLLA } from '../comune/melodie.js';

test('dieci melodie, battute giuste, circa un minuto', () => {
  assert.equal(MELODIE.length, 10);
  MELODIE.forEach((m, i) => { const b = brano(i); assert.ok(b.giro > 54000 && b.giro < 66000, `${m.titolo} dura ${b.giro}`); });
});
test('tamburo: uguale con lo stesso seme, diverso con un altro, mai troppo fitto, irregolare', () => {
  for (let i = 0; i < 10; i++) for (let s = 1; s < 40; s++) {
    const a = tamburo(i, s * 7919), b = tamburo(i, s * 7919); assert.deepEqual(a, b);
    assert.notDeepEqual(a.colpi, tamburo(i, s * 7919 + 1).colpi);
    for (let k = 1; k < a.colpi.length; k++) assert.ok(a.colpi[k].t - a.colpi[k - 1].t >= 240, `${i} ${s} ${k}`);
    const min = a.colpi.filter(c => c.t < 60000).length; assert.ok(min > 55 && min < 170, `${MELODIE[i].titolo}: ${min} colpi al minuto`);
    const buco = Math.max(...a.colpi.slice(1).map((c, k) => c.t - a.colpi[k].t)); assert.ok(buco < 6000, `buco ${buco}`);
    assert.ok(new Set(a.colpi.slice(10, 40).map((c, k) => c.t - a.colpi[k + 9].t)).size >= 3, 'troppo regolare');
    const m1 = a.molla.filter(m => m.da < 60000); assert.ok(m1.length >= 2 && m1.length <= 5, `molla ${m1.length}`);
    for (const m of a.molla) { assert.ok(m.da > 10000); for (const c of a.colpi) if (c.t > m.da - 80 && c.t < m.a) assert.ok(c.trappola && c.t >= m.da + MOLLA.attesa); }
    assert.ok(a.colpi.every(c => !c.trappola || a.molla.some(m => c.t > m.da && c.t <= m.a + 400)));
  }
});
