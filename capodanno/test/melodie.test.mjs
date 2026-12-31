import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MELODIE, brano, tamburo } from '../comune/melodie.js';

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
    // ogni colpo sta su una nota della melodia, o (poche volte) sui tempi del basso mentre una nota dura tutta la battuta
    const B = brano(i); let fuori = 0;
    for (const c of a.colpi) { const k = Math.floor((c.t + 1) / B.battuta), t = c.t - k * B.battuta, note = B.battute[k % B.battute.length]; if (!note.some(z => Math.abs(z.t * B.u - t) <= 1)) { assert.ok(note.length <= 1); fuori++; } }
    assert.ok(fuori < a.colpi.length * .15, `${MELODIE[i].titolo}: ${fuori} colpi fuori dalla melodia`);
    const m1 = a.colpi.filter(c => c.t < 60000), tieni = m1.filter(c => c.tipo === 'tieni'), oro = m1.filter(c => c.tipo === 'oro');
    assert.ok(tieni.length >= 2 && tieni.length <= 7, `${MELODIE[i].titolo}: ${tieni.length} tenute`); assert.ok(oro.length >= 2 && oro.length <= 4, `${MELODIE[i].titolo}: ${oro.length} strappi`);
    for (const c of tieni) { assert.ok(c.t > 7000 && c.fine - c.t >= 560 && c.fine - c.t <= 1800, `${MELODIE[i].titolo} tenuta ${c.fine - c.t}`); assert.ok(!a.colpi.some(q => q.t > c.t && q.t < c.fine + 250)); }
    for (const c of oro) assert.ok(!a.colpi.some(q => q !== c && Math.abs(q.t - c.t) < 400));
  }
});
