// WHAT SOMEBODY PLANTED (gather.js `sown`, planted.js): it grows by the island's own clock, also while the player is away, is kept in the island's save, bears, is picked and bears again
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { DAYS, SOWN, SEEDLING, VERSION, isSown, fencedOut, makeStore, sownGrowth, sownUp, treeId, bushId, numberOf, stepOf, STEPS } from '../gather.js?v=5';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';
const { makePlanted, TREE, BUSH } = await import('../planted.js?v=3');
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url)));
const bush = (S, x = 1) => S.sow({ kind: 'berry', x, z: 2, h: 1.5 }), tree = (S, x = 9) => S.sow({ kind: 'fig', x, z: 2, h: 5.4 });

test('planted: a number of its own that no plant of the land has, and an id that reads back as it', () => {
  const S = makeStore({ land: 'x' }), a = bush(S), b = tree(S), c = bush(S, 3); assert.ok(isSown(a) && isSown(b)); assert.equal(new Set([a, b, c]).size, 3); assert.ok(L.trees.length / 6 < SOWN);
  assert.equal(numberOf(bushId(a), 'b'), a); assert.equal(numberOf(treeId(b)), b); S.unsow(c); assert.equal(S.sown.size, 2); assert.equal(bush(S, 5), c, 'the last number may be used again');
});
test('it grows by the clock: a seedling at once, never smaller, no step left out, whole when it is due', () => {
  for (const [kind, days] of [['berry', DAYS.bush], ['fig', DAYS.tree]]) {
    assert.equal(sownGrowth(kind, 0), SEEDLING); assert.equal(sownGrowth(kind, days), 1); assert.equal(sownGrowth(kind, days * 9), 1); let was = 0, step = stepOf(SEEDLING);
    for (let a = 0; a <= days; a += days / 400) { const g = sownGrowth(kind, a); assert.ok(g >= was && g - was < 0.2 * (STEPS[1] - STEPS[0]) + 0.2); was = g; const s = stepOf(g); assert.ok(s === step || s === step + 1, kind + ' at ' + a); step = s; }
  }
  assert.equal(sownUp(0), 0); assert.equal(sownUp(1), 1); assert.ok(sownUp(0.001) > 0 && sownUp(0.001) < 1, 'it comes up out of the earth, it is not suddenly there');
});
test('a bush bears an hour of play after it was planted, is picked, and bears again a day on, as a wild one does', () => {
  const S = makeStore({ land: 'x' }), n = bush(S); assert.equal((DAYS.bush + DAYS.berries) * 30, 60); S.tick(DAYS.bush); assert.equal(S.sprout(n), 1); S.grownUp(n); assert.equal(S.laden(n), false); S.tick(DAYS.berries * 0.5); assert.equal(S.laden(n), false); S.tick(DAYS.berries * 0.6); assert.equal(S.laden(n), true);
  S.pick(n); assert.equal(S.laden(n), false); S.tick(DAYS.berries * 1.01); assert.equal(S.laden(n), true);
});
test('a tree bears when it is grown and its fruit has had its time; plucked it bears again; felled it has none, and grown again it waits', () => {
  const S = makeStore({ land: 'x' }), n = tree(S); S.tick(DAYS.tree); assert.equal(S.fruit(n), 0); S.grownUp(n); assert.equal(S.fruit(n), 0); S.tick(DAYS.fruit * 0.6); assert.ok(S.fruit(n) > 0 && S.fruit(n) < 1); S.tick(DAYS.fruit); assert.equal(S.fruit(n), 1);
  S.pluck(n); assert.equal(S.fruit(n), 0); S.tick(DAYS.fruit); assert.equal(S.fruit(n), 1); S.fell(n); assert.equal(S.fruit(n), 0); S.tick(DAYS.grown); S.grown(n); assert.equal(S.fruit(n), 0); S.tick(DAYS.fruit); assert.equal(S.fruit(n), 1);
});
test('it is kept: out and in again, the same plants at the same ages; the days you were away have passed for them', () => {
  const S = makeStore({ land: 'x' }), a = bush(S), b = tree(S); S.tick(0.4); const c = bush(S, 3); S.tick(0.3); const text = JSON.stringify(S.saved()), B = makeStore({ land: 'x', saved: JSON.parse(text) }); assert.equal(B.refused, ''); assert.equal(JSON.stringify(B.saved()), text);
  for (const n of [a, b, c]) assert.ok(Math.abs(B.sprout(n) - S.sprout(n)) < 1e-3); B.tick(3); assert.equal(B.sprout(a), 1); B.grownUp(a); assert.equal(B.laden(a), true, 'grown and ripe while nobody was there'); assert.ok(B.sprout(b) < 1);
  const later = makeStore({ land: 'x', saved: JSON.parse(JSON.stringify(B.saved())) }); assert.equal(later.laden(a), true); assert.equal(later.sown.get(a).up, true); assert.equal('sown' in makeStore({ land: 'x' }).saved(), false, 'nothing planted, nothing kept');
});
test('what is broken in a save is left out, and the rest stays', () => {
  const S = makeStore({ land: 'x', saved: { v: VERSION, land: 'x', trees: [], sown: [[0, 'berry', 1, 2, 1.5, 0.5, 0], [1, 'dragon', 1, 2, 1.5, 0.5, 0], [-1, 'berry', 1, 2, 1.5, 0.5, 0], [2, 'berry', 'x', 2, 1.5, 0.5, 0], 'no', null, [3, 'fig', 1, 2, 5, 9, 1, 0.5]] } });
  assert.deepEqual([...S.sown.keys()], [SOWN, SOWN + 3]); assert.equal(S.sown.get(SOWN + 3).bare, -0.5); assert.equal(makeStore({ land: 'x', saved: { v: VERSION, land: 'x', trees: [], sown: 'no' } }).sown.size, 0);
});

// ---- the calls ----
const stand = () => { const S = makeStore({ land: 'x' }), told = [], P = makePlanted({ L, store: S, group: { add() {} }, heightAt: () => 5, plants: () => ({ sow: (r) => { told.push(['sow', r.n]); return S.sown.size <= 3; }, dug: (n) => told.push(['dug', n]) }), felled: () => ({ sown() {} }) }); return { S, P, told, A: P.api }; };
test('put, near, get and take: one record a plant, its place kept off by what grows low, and no more than there is room for', () => {
  const { S, P, told, A } = stand(), id = A.put('bush', 10, 20), t = A.put('tree', 14, 20); assert.equal(id, bushId(SOWN)); assert.equal(t, treeId(SOWN + 1)); const b = A.get(id); assert.equal(b.what, 'bush'); assert.ok(b.height >= BUSH.tall[0] && b.height <= BUSH.tall[1]); assert.ok(A.get(t).height >= TREE.tall[0]);
  assert.ok(Math.abs(b.days - DAYS.bush - DAYS.berries) < 1e-9, 'how long till it bears: ' + b.days); assert.equal(A.near(10, 20, 1).length, 1); assert.equal(A.near(12, 20, 3).length, 2); assert.equal(P.feet().length, 2);
  assert.ok(A.put('bush', 1, 1)); assert.equal(A.put('bush', 2, 2), null, 'no room'); assert.equal(S.sown.size, 3); assert.equal(A.take(id), true); assert.equal(A.take(id), false); assert.equal(A.get(id), null); assert.deepEqual(told.at(-1), ['dug', SOWN]);
});
test('how long it still takes goes down to nothing, and up again when it is picked', () => {
  const { S, A } = stand(), id = A.put('bush', 10, 20), t = A.put('tree', 14, 20), n = numberOf(id, 'b'), m = numberOf(t); let was = 1e9; const each = (f) => { for (let k = 0; k < 60; k++) { S.tick(0.1); for (const r of [n, m]) if (S.sprout(r) >= 1) S.grownUp(r); f(); } };
  each(() => { const d = A.get(t).days; assert.ok(d <= was + 1e-9); was = d; }); assert.equal(A.get(id).days, 0); assert.equal(A.get(id).ripe, 1); assert.equal(A.get(t).days, 0); assert.equal(A.get(t).ripe, 1); S.pick(n); assert.ok(Math.abs(A.get(id).days - DAYS.berries) < 1e-9); assert.equal(A.get(id).ripe, 0); assert.equal(A.pick(id), null, 'a bush is picked as any bush');
});
test('for trying: made older once it is grown, its berries and its fruit are older too', () => {
  const { S, A } = stand(), id = A.put('bush', 10, 20), t = A.put('tree', 14, 20); A.age(id, DAYS.bush); S.grownUp(numberOf(id, 'b')); assert.equal(A.get(id).ripe, 0); A.age(id, DAYS.bush + DAYS.berries + 0.01); assert.equal(A.get(id).ripe, 1); A.age(t, DAYS.tree); S.grownUp(numberOf(t)); A.age(t, DAYS.tree + DAYS.fruit + 0.01); assert.equal(A.get(t).ripe, 1);
});
test('where a plant grows: on earth; not in water, on sand or on rock, and it says so', () => {
  const { A } = stand(), said = new Map(); const m = Math.round(Math.sqrt(L.kind.length)); let k = 0; for (let x = -900; x <= 900; x += 13) for (let z = -900; z <= 900; z += 13) { const c = L.cellAt(x, z); if (c < 0) continue; k++; const why = A.can(x, z); if (!said.has(L.kind[c])) said.set(L.kind[c], why); assert.equal(said.get(L.kind[c]), why); }
  assert.ok(k > 500 && m > 10); assert.equal(said.get(2), ''); assert.match(said.get(0), /wet/); if (said.has(1)) assert.match(said.get(1), /sand/);
});
test('a bush somebody planted stays where a gate stands, at any distance from it; a wild one there is taken out of the ground', async () => {
  const { GATE } = await import('../fence.js'); for (const from of [0, 1, 1.2, 1.6, 2]) { const off = from - GATE.wide; assert.equal(fencedOut(812, off, 1.5), true, `a wild one ${from} m from the gate`); for (const n of [0, 7]) assert.equal(fencedOut(SOWN + n, off, 1.5), false, `one you planted ${from} m from the gate`); } assert.equal(fencedOut(812, 2.1 - GATE.wide, 1.5), false);
});
