// What the store room promises (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAN, sideOf } from '../plan.js';
import { building } from '../building.js';
import { boxOf } from '../stands.js';
import { LETTERS } from '../rooms/store.js';
const store = building().rooms.find((r) => r.id === 'store').pieces, of = (piece) => store.filter((p) => p.piece === piece), side = (p) => { const b = boxOf(p); return sideOf(PLAN.sphere, b[0], b[4], b[2], b[1], b[5], b[3]); };

test('no two shelves in the store room hold the same', () => {
  const v = of('storeShelf').map((p) => p.variant); assert.ok(v.length >= 3); assert.equal(new Set(v).size, v.length, v.join()); for (const k of ['gloves', 'cable', 'coils']) assert.ok(v.includes(k), k);
});
test('gas bottles, drums, a trolley, a packing bench under its list', () => {
  for (const k of ['storeGas', 'storeTrolley', 'storeBench', 'storeList']) assert.equal(of(k).length, 1, k); assert.ok(of('storeDrum').length >= 2);
  const [b, l] = [boxOf(of('storeBench')[0]), boxOf(of('storeList')[0])]; assert.ok(l[4] > b[5] && l[2] >= b[2] && l[3] <= b[3], 'the list hangs over the bench');
});
test('the ball cuts the copper coils and the gas bottles', () => { assert.equal(side(of('storeShelf').find((p) => p.variant === 'coils')), 0); assert.equal(side(of('storeGas')[0]), 0); });
test('every letter printed on a label can be drawn', () => {
  for (const [c, runs] of Object.entries(LETTERS)) for (const r of runs.split(' ')) assert.ok(/^\d{4,}$/.test(r) && r.length % 2 === 0, c + ': ' + r);
  const src = readFileSync(new URL('../rooms/store.js', import.meta.url), 'utf8'), said = [...src.matchAll(/(?:print\(p, T, |rack\(p, T, \[|^  \[|, )((?:'[A-Z0-9 -]+'(?:, )?)+)/gm)].map((m) => m[1].replace(/[',]/g, '')).join(''); assert.ok(said.includes('PACKING LIST') && said.includes('MICROSCOPE') && said.includes('CABLE 16 MM'), said); for (const c of said) assert.ok(c === ' ' || LETTERS[c], 'no letter ' + c);
});
