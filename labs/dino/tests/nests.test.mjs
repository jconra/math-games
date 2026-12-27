// The nests (nests.js), the eggs in them (eggkinds.js) and where they lie (eggkinds.js layOf): each kind once, at its own place for good, level, dry and off everything; two eggs always stay; what was taken is laid again;
// saved and found; the simulation told of those that somebody is near, and of no other.
import test from 'node:test'; import assert from 'node:assert/strict';
import { EGGS, KINDS, STAY, girth, layOf } from '../eggkinds.js?v=1'; import { things, inside, BODY } from '../walk.js?v=5'; import { makeNests, settle, good, AGAIN, SEAT, WATCH } from '../nests.js?v=1'; import { LEFT } from '../../ecosystem-rt/eggs.js?v=5'; import { SPECIES } from '../../ecosystem-rt/species.js?v=38';
const none = { trunks: [], boulders: [], fallen: [], stumps: [], bushes: [], fences: [], built: [] };
const flat = (more = {}) => ({ heightAt: () => 20, depthAt: () => 0, sea: 0, half: 1000, lab: { x: 10, z: -20 }, around: () => none, ready: () => true, ...more });
const make = (land = flat(), saved = null) => { const sent = []; let day = 1; const N = makeNests({ L: { world: 2000 }, SPECIES, land, saved, heightAt: land.heightAt, post: (m) => sent.push(m), dayNow: () => day }); N.began(); return { N, sent, day: (d) => { day = d; }, run: (n = 60, people = [], dt = 0.1) => { for (let i = 0; i < n; i++) N.update(dt, null, people); } }; };

test('every plant eater of the island, the egg thief and one hunter have their eggs, true to size, and enough of them that some always stay', () => {
  const eaters = SPECIES.filter((s) => !s.meat && !s.sea && !['mammal', 'flyer', 'scavenger', 'fisher'].includes(s.id)).map((s) => s.id); for (const id of eaters) assert.ok(EGGS[id], id + ' has no egg'); assert.equal(KINDS.filter((k) => SPECIES.find((s) => s.id === k).meat).join(), 'eggthief,raptor');
  assert.equal(STAY, LEFT); for (const k of KINDS) { const E = EGGS[k]; assert.ok(E.long >= E.wide && E.long < 0.4 && E.wide > 0.05 && E.eggs > STAY + 2, k); assert.ok(E.likes >= 86 && E.likes <= 100, k); assert.ok(E.days >= 2 && E.days <= 4); if (E.form === 'long') assert.ok(E.long > 2 * E.wide); assert.ok(girth(E.form, 0.45) > 0.95 && girth(E.form, 0) === 0); }
});
test('one kept nest of each kind, apart, off trunks and water and the lab, near enough to find; none before the page asks', () => {
  const trunks = [{ x: 90, z: 40, r: 1 }], land = flat({ around: () => ({ ...none, trunks }), depthAt: (x) => (x > 200 ? 2 : 0) }), { N, run, sent } = make(land); run(30); assert.equal(N.api.all.length, 0); assert.equal(sent.length, 0); N.api.keep(); run(80); const A = N.api.all; assert.deepEqual(A.map((q) => q.kind), KINDS);
  for (const q of A) { const d = Math.hypot(q.x - 10, q.z + 20); assert.ok(d > 60 && d < 700, q.kind + ' ' + d); assert.ok(q.x < 200, 'in the water'); assert.ok(Math.hypot(q.x - 90, q.z - 40) > 1 + EGGS[q.kind].bowl); for (const o of A) assert.ok(o === q || Math.hypot(o.x - q.x, o.z - q.z) >= SEAT.apart); }
  assert.equal(good(flat({ heightAt: (x) => x }), 50, 50, 1), false, 'on a bank'); assert.deepEqual(settle(land, 'horned'), settle(land, 'horned'));
});
test('eggs one at a time, two always stay, and one is laid again after some days; saved and found again at the same places', () => {
  const { N, run, day } = make(); N.api.keep(); run(80); const id = 'nest-horned', q = N.api.of(id), got = []; for (let i = 0; i < 40; i++) { const e = N.api.take(id); if (e) got.push(e); } assert.equal(got.length, EGGS.horned.eggs - STAY); assert.equal(got[0].kind, 'horned'); assert.equal(N.api.of(id).eggs, STAY); assert.equal(N.api.of(id).may, false); assert.equal(N.api.take(id), null);
  const S = JSON.parse(JSON.stringify(N.saved())), B = make(flat(), S.nests); assert.equal(B.N.api.of(id).eggs, STAY); assert.equal(B.N.api.of(id).x, q.x); assert.ok(B.N.api.kept); day(1 + AGAIN + 0.01); run(1); assert.equal(N.api.of(id).eggs, STAY + 1);
  assert.deepEqual(make().N.saved(), {});
});
test('the simulation hears of a nest while somebody is near it and is told when nobody is; never of a hunter\'s', () => {
  const { N, run, sent } = make(); N.api.keep(); run(80); sent.length = 0; const q = N.api.of('nest-horned'), you = { x: q.x + 20, z: q.z }; run(15, [you]); assert.equal(sent.length, 1); const W = sent[0].eggs.watch; assert.equal(sent[0].type, 'folk'); assert.ok(W.some((w) => w.id === 'nest-horned' && w.x === q.x + 1000 && w.how === 'friendly')); assert.ok(!W.some((w) => w.kind === 'raptor')); run(30, [you]); assert.equal(sent.length, 1, 'told again and again');
  N.api.how('stern'); run(15, [you]); assert.equal(sent.at(-1).eggs.watch.find((w) => w.id === 'nest-horned').how, 'stern'); you.x = q.x + WATCH[1] + 500; you.z += 900; run(15, [you]); assert.equal(sent.at(-1).eggs.watch.length, 0);
});
test('a nest the wild laid is told of like the others, and an egg out of it is the run\'s own', () => {
  const { N, sent } = make(); N.told({ nests: [{ x: 5, z: 6, n: 4, k: SPECIES.findIndex((s) => s.id === 'runner'), form: 0, days: 0.7 }, { x: 9, z: 6, n: 4, k: SPECIES.findIndex((s) => s.id === 'mammal'), form: 0, days: 0.7 }] }); const L = N.near(5, 6, 10); assert.equal(L.length, 1); assert.equal(L[0].kind, 'runner'); assert.equal(L[0].kept, false); assert.equal(L[0].days, 0.7); assert.ok(N.api.take(L[0].id)); assert.deepEqual(sent.at(-1).eggs, { take: { x: 1005, y: 1006 } }); assert.equal(N.near(5, 6, 10)[0].eggs, 3);
});
test('the egg nearest to whoever takes it, and its place stays empty, also when the game is opened again, till one is laid there again', () => {
  const { N, run, day } = make(); N.api.keep(); run(80); for (const kind of KINDS) { const q = N.api.of('nest-' + kind), a = 1.1, you = { x: q.x + Math.sin(a) * (q.r + 0.6), z: q.z + Math.cos(a) * (q.r + 0.6) }, far = (e) => Math.hypot(e.x - you.x, e.z - you.z), e = N.api.next(q.id, you); for (let i = 0; i < EGGS[kind].eggs; i++) { const o = layOf(kind, i); assert.ok(far(e) <= far({ x: q.x + o.x, z: q.z + o.z }) + 1e-9, kind); }
    // (half a metre from it you stand on the rim, not among the eggs, and what keeps you out of them lets you stand there)
    const d = far(e), s = { x: e.x + (you.x - e.x) / d * 0.5, z: e.z + (you.z - e.z) / d * 0.5 }, [shape] = things({ nests: [q] }); assert.ok(inside(shape, s.x, s.z, BODY)[0] < 0, kind + ' stands in it'); for (let i = 0; i < EGGS[kind].eggs; i++) { const o = layOf(kind, i); assert.ok(inside(shape, q.x + o.x, q.z + o.z, 0)[0] > -0.02, kind + ' an egg one could tread on'); }
    const got = N.api.take(q.id, e.i); assert.equal(got.x, e.x); const f = N.api.next(q.id, you); assert.notEqual(f.i, e.i); assert.ok(far(f) >= d); }
  const e2 = N.api.next('nest-horned', { x: 0, z: 0 }), B = make(flat(), JSON.parse(JSON.stringify(N.saved())).nests).N, own = make(flat(), { list: [{ kind: 'horned', form: 0, x: 90, z: 9, out: [0.5] }] }).N; assert.equal(B.api.next('nest-horned', { x: 0, z: 0 }).i, e2.i); assert.equal(own.api.of('nest-horned').eggs, EGGS.horned.eggs - 1, 'a game saved before places were'); day(1 + AGAIN + 0.01); run(1); assert.equal(N.api.of('nest-horned').eggs, EGGS.horned.eggs);
});
