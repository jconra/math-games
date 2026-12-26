// What a page asks and is told about feeding an animal (taming.js), with no page: the real rules of the simulation behind it, the messages between them as the island passes them on, and the lump it is saved in.
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { makeTaming } from '../taming.js?v=1'; import { makeSim } from '../../ecosystem-rt/sim.js?v=38'; import { loadLand } from '../../ecosystem-rt/island.js?v=34'; import { SPECIES } from '../../ecosystem-rt/species.js?v=36'; import { tellFolk, folkNow, whyNot } from '../../ecosystem-rt/tame.js?v=1'; import { LANDING } from '../clearing.js?v=2';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url))), H = L.world / 2, C = LANDING[0];
// (a small island: the simulation, and the page's part of it told and heard as island.js does it)
function island({ saved = null, seed = 1, at = 300 } = {}) {
  const posts = [], bodies = new Map(), mouth = { at: () => [0, 1, 0], out: () => 0, high: () => 1, to() {} }; let sim = null;
  const T = makeTaming({ L, SPECIES, nameOf: (a) => a.sp.name, saved, heightAt: () => 5, post: (m) => { posts.push(m); tellFolk(sim, m); }, bodyOf: (id) => bodies.get(id) || null, mouth });
  const tame = T.starts(); sim = makeSim({ seed, world: { clearing: { x: C.x, z: C.z, r: 12.5 }, ...(tame ? { tame } : {}) } }, { land: L }); sim.runTo(at); T.began();
  const items = () => sim.animals.filter((a) => a.alive).map((a) => ({ id: a.id, k: a.k, sp: SPECIES[a.k], x: a.x - H, y: 5, z: a.y - H, v: a.v, len: a.len, long: a.len, swim: !!a.swim })), said = []; T.api.on((e) => said.push(e));
  const I = { T, get sim() { return sim; }, posts, said, items, you: null, step(secs) { for (let i = 0; i < secs * 2; i++) { sim.runTo(sim.tick + 1); T.told(sim.folk ? JSON.parse(JSON.stringify(folkNow(sim))) : null, sim.tick); T.people(I.you ? [I.you] : [], 0.5); T.before(items(), sim.tick, 0.5); } } };
  T.before(items(), sim.tick, 0.5); return I;
}
const first = (I, kind = 'horned') => I.sim.animals.filter((a) => SPECIES[a.k].id === kind && a.grow >= 1 && !whyNot(a)).sort((p, q) => p.id - q.id)[0];
function meet(I, a) { const x = a.x + Math.cos(a.h) * (a.len / 2 + 6) - H, z = a.y + Math.sin(a.h) * (a.len / 2 + 6) - H, w = Math.atan2(a.y - H - z, a.x - H - x); I.you = { x, y: 5, z }; return { palm: () => ({ x: x + Math.cos(w) * 0.6, y: 6, z: z + Math.sin(w) * 0.6, wx: Math.cos(w), wz: Math.sin(w) }), x, z, w }; }

test('nothing is said to the simulation, and nothing is kept, till a page asks about feeding', () => { const I = island(); I.you = { x: 0, y: 5, z: 0 }; I.step(5); assert.equal(I.posts.length, 0); assert.equal(I.sim.folk, null); assert.deepEqual(I.T.saved(), {}); assert.deepEqual(I.T.api.list(), []); assert.deepEqual(I.T.api.foods(), []); });
test('who is near and whether each could be offered food, with the reason', () => {
  const I = island(), a = first(I), p = meet(I, a); I.T.api.offers(p.x, p.z, 60); I.step(2); const O = I.T.api.offers(p.x, p.z, 60), me = O.find((o) => o.id === a.id); assert.ok(me.may && me.why === '' && me.wants > 50 && me.day > 20 && me.needs === 5 && me.name && me.trust === 0); assert.deepEqual([...O].sort((q, r) => q.off - r.off), O);
  const all = I.T.api.offers(0, 0, 4000); for (const [k, why] of [['tyrant', 'meat'], ['raptor', 'meat'], ['mammal', 'other']]) assert.equal(all.find((o) => o.kind === k).why, why, k); assert.ok(all.some((o) => o.why === 'far'));
});
test('from the hand: the next handful each time, what it did said once and on its own tick, trust up to 1, three numbers for a tame one; then told to stay, to come, to keep about a place', () => {
  const I = island(), a = first(I), p = meet(I, a), t = I.T.api; t.on((e) => { if (e.what === 'ate') t.hold({ id: a.id, berries: 6, at: p.palm }); }); assert.equal(t.order(a.id, 'follow'), false, 'nobody orders a wild one'); t.hold({ id: a.id, berries: 6, at: p.palm }); assert.deepEqual(t.held, { id: a.id, berries: 6 }); for (let i = 0; i < 180 && !I.said.some((e) => e.what === 'tame'); i++) I.step(1); t.letGo(); assert.equal(t.held, null);
  const n = (w) => I.said.filter((e) => e.what === w); assert.equal(n('ate').length, 5); assert.equal(n('tame').length, 1); assert.ok(n('ate').every((e) => e.berries === 6 && e.id === a.id)); assert.equal(new Set(I.said.map((e) => e.n)).size, I.said.length); const c = t.of(a.id); assert.ok(c.tame && c.trust === 1 && c.fed === 30 && c.feedings === 5); for (const k of ['food', 'water', 'health']) assert.ok(Number.isInteger(c[k]) && c[k] >= 0 && c[k] <= 100, k);
  I.step(12); for (const w of ['stay', 'follow', 'home']) { assert.ok(t.order(a.id, w, w === 'home' ? { x: C.x, z: C.z } : {})); I.step(2); assert.equal(t.of(a.id).order, w); }
});
test('put down, a trough, taken up again; what lies about is told with how many are left', () => {
  const I = island(), t = I.T.api, a = first(I), p = meet(I, a), id = t.putDown({ x: p.x, z: p.z, berries: 6, id: a.id }); assert.equal(t.foods()[0].berries, 6); I.step(1); assert.ok(I.sim.folk.foods.has(id)); assert.equal(t.takeUp(id), 6); assert.deepEqual(t.foods(), []); I.step(1); assert.ok(!I.sim.folk.foods.has(id));
  const tr = t.trough({ x: C.x + 16, z: C.z }); assert.equal(t.fill(24), 24); assert.equal(t.foods().find((f) => f.id === tr).berries, 24); I.step(1); assert.equal(I.sim.folk.foods.get(tr).n, 24); t.trough(null); assert.deepEqual(t.foods(), []); assert.equal(t.fill(5), 0);
});
test('saved and opened again: the tame one is there, with its trust, its order and its three numbers, and the berries that lay about; a save from before today opens with none', () => {
  const I = island(), a = first(I), p = meet(I, a), t = I.T.api; t.on((e) => { if (e.what === 'ate') t.hold({ id: a.id, berries: 6, at: p.palm }); }); t.hold({ id: a.id, berries: 6, at: p.palm }); for (let i = 0; i < 180 && !I.said.some((e) => e.what === 'tame'); i++) I.step(1); t.letGo(); t.order(a.id, 'home', { x: C.x, z: C.z }); t.trough({ x: C.x + 16, z: C.z, berries: 12 }); t.way('size'); I.step(20);
  const lump = JSON.parse(JSON.stringify({ v: 2, things: 'kept as they were', ...I.T.saved() })); assert.ok(lump.tame.list.length === 1 && JSON.stringify(lump.tame).length < 3000); const J = island({ saved: lump.tame, at: 0 }); J.step(3); const b = J.T.api.of(a.id), was = t.of(a.id); assert.ok(b && b.tame && b.trust === 1 && b.order === 'home'); assert.equal(b.fed, was.fed); for (const k of ['food', 'water', 'health']) assert.ok(Math.abs(b[k] - was[k]) <= 3, k + ' ' + b[k] + ' ' + was[k]);
  assert.ok(J.sim.animals.find((q) => q.id === a.id).tm); assert.equal(J.T.api.foods()[0].berries, 12); assert.equal(J.T.api.way(), 'size'); assert.deepEqual(J.T.api.lost, []); J.step(3); assert.equal(J.T.saved().tame.list.length, 1, 'and it is kept again');
  for (const old of [null, undefined, {}, { list: 'no' }, { v: 1 }]) { const O = island({ saved: old, at: 0 }); O.step(1); assert.equal(O.posts.length, 0); assert.deepEqual(O.T.saved(), {}); }
});
