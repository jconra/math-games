// The stations' plain sums: what there is to make with (stores.js), what a building's next load is, and that every recipe has a machine: node --test mathozoic-island/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/goods.js?v=13';
import { store, count, weight } from '../../labs/holo-ui/logic.js?v=9';
import { makeStores, load, wants } from '../src/stores.js?v=12';
import { BUILDINGS, RECIPES } from '../src/rules_things.js?v=12';

const setup = (mine, ...boxes) => { const yours = store(100, 12, mine), crates = boxes.map((l) => ({ box: store(200, 12, l) })); return { yours, crates, S: makeStores({ yours, crates: () => crates }) }; };
test('making draws on what you carry first, then on the crates, the nearest first, and says where each came from', () => {
  const { yours, crates, S } = setup([['wood', 2]], [['wood', 3]], [['wood', 9]]); assert.equal(S.have('wood'), 14);
  const got = S.take({ wood: 6 }); assert.deepEqual(got.map((g) => [g.id, g.n, crates.indexOf(g.from)]), [['wood', 2, -1], ['wood', 3, 0], ['wood', 1, 1]]); assert.equal(count(yours, 'wood'), 0); assert.equal(S.have('wood'), 8);
});
test('not enough of one thing: nothing at all is taken', () => { const { S } = setup([['wood', 5]], [['stone', 1]]); assert.equal(S.take({ wood: 2, stone: 2 }), null); assert.equal(S.have('wood'), 5); assert.equal(S.have('stone'), 1); });
test('a big stone can be paid in three small ones, and a stone is never spent twice', () => {
  const { S } = setup([['rock', 1], ['stone', 7]]); assert.deepEqual(S.bill({ rock: 3 }), { rock: 1, stone: 6 }); assert.equal(S.bill({ rock: 3, stone: 2 }), null); assert.deepEqual(S.lacks({ rock: 3, stone: 2 }), { rock: 1 }); assert.equal(S.times({ rock: 1 }), 3);
});
test('how many times over a thing can be made', () => { const { S } = setup([['ore', 5]], [['ore', 8], ['wood', 1]]); assert.equal(S.times({ ore: 2 }), 6); assert.equal(S.times({ ore: 2, wood: 1 }), 1); assert.equal(S.times({ iron: 1 }), 0); });
test('put away: yours first, then the crates, and what fits nowhere is told', () => { const { yours, crates, S } = setup([['wood', 19]], []); assert.equal(S.put('wood', 3), 0); assert.equal(count(yours, 'wood'), 20); assert.equal(count(crates[0].box, 'wood'), 2); assert.equal(S.put('wood', 45), 7); assert.ok(weight(crates[0].box) <= 200); });
test('a building goes up in as many loads as it takes, and the loads add up to its bill', () => {
  const of = BUILDINGS.bench.of, put = {}; let trips = 0; while (Object.keys(wants(of, put)).length) { const { S } = setup([['wood', 4], ['stone', 3], ['rope', 1]]), l = load(of, put, S); assert.ok(Object.keys(l).length, 'a load that brings nothing'); for (const [id, n] of Object.entries(l)) put[id] = (put[id] || 0) + n; assert.ok(++trips < 9); } assert.deepEqual(put, of); assert.equal(trips, 2);
});
test('a load takes no more than is still wanted, and nothing you do not have', () => { const { S } = setup([['wood', 9]]); assert.deepEqual(load({ wood: 6, rope: 2 }, { wood: 4 }, S), { wood: 2 }); assert.deepEqual(load({ rope: 2 }, {}, S), {}); });
test('whatever is made at a station is made at one that can be built, or that the lab has', () => { for (const r of RECIPES) assert.ok(r.at === 'hand' || r.at === 'fabricator' || BUILDINGS[r.at], r.id); });
// (2026-12-27: a model whose file did not come once was never asked for again, and said so in the red box sixty times a second)
test('a model that did not come is not kept: every place that holds on to a fetched file lets go of it when it failed, and a building is tried again only after a while', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), dir = new URL('../src/', import.meta.url); let n = 0; for (const f of readdirSync(dir)) if (f.endsWith('.js')) { const s = readFileSync(new URL(f, dir), 'utf8'); for (const m of s.matchAll(/(\|\|= ?|\.set\(name, ?)new GLTFLoader/g)) { n++; const from = m.index + m[0].length, gives = s.indexOf('.catch((e) => {', from), next = s.indexOf('new GLTFLoader', from); assert.ok(gives > 0 && (next < 0 || gives < next) && s.slice(gives, gives + 80).includes('throw e'), f + ' keeps what failed'); } } assert.ok(n >= 7, String(n));
  const s = readFileSync(new URL('stations.js', dir), 'utf8'); assert.match(s, /!\(b\.again > performance\.now\(\)\)\) dress\(b\)/);
});
