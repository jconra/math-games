// Something at the wall (minding.js, fencing.js, fencework.js): a leap brings its head over the points whatever its size and the wall's, its claws are told of on the frame they strike, and a piece that is
// struck says where and which way.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { makeMinding, DRAWN } from '../minding.js?v=4'; import { makeFencing } from '../fencing.js?v=9'; import { LOOKS } from '../fence.js?v=6'; import { MIND } from '../../ecosystem-rt/mindrules.js?v=4'; import { capsuleOf } from '../../ecosystem-rt/physics.js?v=36';

const fences = () => makeFencing({ L: { world: 4000 }, near: () => ({ trunks: [], fallen: [], boulders: [], pieces: [], stumps: [] }), heightAt: (x) => 10 + x * 0.1, waterDepthAt: () => 0, post() {}, draw: () => new Promise(() => {}) });
test('a piece that is struck says where, and which way the blow goes: away from whatever strikes it, on either side; one that does not stand says nothing', () => {
  const F = fences().api, id = F.lay({ points: [[0, 0], [12, 0]], gates: [3] }); F.build([id + '.0', id + '.3']); assert.equal(F.wall(id + '.1'), null); assert.equal(F.struck(id + '.1', { from: [3, 4] }), null); assert.equal(F.struck('f9.1'), null);
  const w = F.wall(id + '.0'); assert.equal(w.tall, LOOKS[w.look].tall); assert.ok(!w.gate); for (const z of [3, -3]) { const s = F.struck(id + '.0', { from: [0.6, z] }); assert.ok(Math.abs(s.n[1] + Math.sign(z)) < 1e-9 && Math.abs(s.at[0] - 0.6) < 1e-9 && Math.abs(s.at[2]) < 1e-9); assert.ok(Math.abs(s.at[1] - 10.06) < 1e-9, 'on the ground there'); }
  assert.ok(F.struck(id + '.3', { from: [7, 2] }).gate); assert.ok(F.wall(id + '.3l').gate, 'by a part of the gate too'); assert.ok(F.struck(id + '.0', { from: [-9, 2] }).at[0] > 0, 'never past its end');
});

// (one animal as the page has it: a body that is where it is put, its mouth so far up and out before its feet; the wall across its way, z = 0)
const Q = Math.PI / 2, KIND = [{ id: 'raptor', name: 'Raptor', meat: true }];
function play({ len = 3.4, high = 0.45, out = 0.42, ground = 0, wall = { a: [-1, 0, 0], b: [1, 0, 0], tall: 2.3 }, phases, secs, clip = null }) {
  const told = [], seen = [], a = { id: 7, x: 0, y: ground, z: 1.3, h: -Q, v: 0, len, kg: 60, model: 'R' }, B = { o: { visible: true, position: { x: 0, y: 0, z: 0 }, rotateX(t) { B.tip = t; } }, tip: 0 };
  const mouth = { at: () => { const c = Math.cos(B.tip), s = -Math.sin(B.tip), h = high * len, f = out * len, y = h * c + f * s, on = f * c - h * s; return [B.o.position.x, B.o.position.y + y, B.o.position.z - on]; } };
  const M = makeMinding({ L: { world: 0 }, SPECIES: KIND, nameOf: () => '', heightAt: () => 0, post() {}, bodyOf: () => null, mouth, wall: (id) => (id === 'f1.0' ? wall : null) }); M.began(); M.api.setting('adventure'); M.api.on((e) => told.push([e.what, now, e.piece])); let now = 0, n = 0, at = 0;
  for (const [ph, s] of phases) { M.told({ mine: [{ id: 7, k: 0, ph, at, until: at + s * 2, who: -1, siege: true, moves: false, lx: 0, lz: 0, health: 100 }], log: [{ n: ++n, tick: at, id: 7, k: 0, what: ph === 'leap' ? 'leap' : 'claw', piece: 'f1.0', x: 0, z: 0 }] }, at); at += s * 2; }
  for (now = 0; now < secs; now += 1 / 60) { B.o.position = { x: a.x, y: a.y, z: a.z }; B.tip = 0; M.people([{ x: 0, y: 0, z: -6 }], 1 / 60); M.before([a], now * 2, 1 / 60); M.tread(new Map([[7, clip ? { a: { clip: 'Attack', t: clip(now) % 1.5, w: 1 } } : null]]), { R: { clips: { Attack: [1.5] } } }); M.hold(B, a, 1 / 60); const m = mouth.at(B); seen.push({ t: now, y: m[1], past: -m[2], feet: B.o.position.y, look: M.lookOf(a) }); }
  return { told, seen };
}
test('a leap brings its mouth over the points and past them for half a second, whatever its size, the wall and the ground; it looks at whoever is inside; then it is down again', () => {
  for (const [name, o, top] of [['a big one', {}, 2.3], ['a slim one', { len: 2.7, high: 0.38, out: 0.4 }, 2.3], ['at a wall of stone', { wall: { a: [-1, 0, 0], b: [1, 0, 0], tall: 2 } }, 2], ['from lower ground', { ground: -0.3 }, 2.3]]) {
    const { seen } = play({ ...o, phases: [['leap', MIND.siege.leap]], secs: MIND.siege.leap }), over = seen.filter((s) => s.y > top + 0.12 && s.past > 0), floor = o.ground || 0; assert.ok(over.length > 30, name + ': ' + over.length + ' frames'); assert.ok(over.some((s) => s.look && s.look.up > 0.9 && s.look.z < -1), name + ' looks in');
    assert.ok(seen.every((s) => s.feet < floor + 2.4)); assert.ok(seen[0].feet < floor + 0.05 && seen.at(-1).feet < floor + 0.06, name + ': on its feet before and after ' + seen.at(-1).feet); for (let i = 1; i < seen.length; i++) assert.ok(Math.abs(seen[i].feet - seen[i - 1].feet) < 0.17, name + ' jumps at ' + seen[i].t);
  }
});
test('its claws are told of as its blow\'s own clip strikes, once a blow, or by the clock when nobody sees it; the leap when it has the top, and when it is down', () => {
  const of = (o) => play({ phases: [['test', MIND.siege.claw], ['leap', MIND.siege.leap]], secs: MIND.siege.claw + MIND.siege.leap - 0.01, ...o }).told.filter((e) => ['rake', 'top', 'lands'].includes(e[0])), a = of({ clip: (t) => t }), b = of({});
  for (const L of [a, b]) { assert.deepEqual(L.map((e) => e[0]).slice(-2), ['top', 'lands']); assert.ok(L.every((e) => e[2] === 'f1.0')); const r = L.filter((e) => e[0] === 'rake'); assert.ok(r.length >= 2 && r.length <= 3); } for (const e of a.filter((q) => q[0] === 'rake')) assert.ok(Math.abs((e[1] % 1.5) / 1.5 - DRAWN.claw.blow) < 0.03);
});
test('the logs move in the picture only: nothing is laid anew, and nothing is worked out while nothing strikes', () => {
  const s = readFileSync(new URL('../fencework.js', import.meta.url), 'utf8'); assert.match(s, /if \(fStruck > 0\.5 && fKind\.x != \$\{STONE\}\.0\)/); assert.match(s, /if \(U\.fStruck\.value && clock > still\) U\.fStruck\.value = 0;/); assert.ok(!/lay\(|draw\(/.test(s.match(/strike\(\{[^\n]*?\}, get shaking/)[0]));
});
test('a blow throws it on, but no farther than till its jaws are at whoever stands before it, and never its chest into him; one aside, or behind, or farther off does not hold it', () => {
  const sp = { shape: { body: 0.16 } }, len = 3.4, [S, R] = capsuleOf(len, sp.shape.body), on = (people) => {
    const a = { id: 7, x: 0, y: 0, z: 0, h: 0, v: 0, len, kg: 60, model: 'R', sp }, B = { o: { visible: true, position: {}, rotateX() {} } }, M = makeMinding({ L: { world: 0 }, SPECIES: KIND, nameOf: () => '', heightAt: () => 0, post() {}, bodyOf: () => null, mouth: null }); M.began(); M.api.setting('scary'); let most = 0;
    M.told({ mine: [{ id: 7, k: 0, ph: 'strike', at: 0, until: 2.6, who: 0, siege: false, moves: false, lx: 0, lz: 0, health: 100 }], log: [] }, 0); for (let t = 0; t < 1.3; t += 1 / 60) { B.o.position = { x: 0, y: 0, z: 0 }; M.people(people, 1 / 60); M.before([a], t * 2, 1 / 60); M.hold(B, a, 1 / 60); most = Math.max(most, B.o.position.x); } return most;
  }, free = on([null]), at = Math.max(S + R + MIND.body.you, len * DRAWN.strike.jaws);
  assert.ok(free > 0.25, 'as far as it goes: ' + free); assert.ok(on([{ x: at + 0.1, y: 0, z: 0 }]) <= 0.1001); assert.ok(on([null, { x: at - 0.05, y: 0, z: 0 }]) < 0.001, 'your partner too'); for (const p of [{ x: at + 0.1, y: 0, z: 1.2 }, { x: -at, y: 0, z: 0 }, { x: at + 1, y: 0, z: 0 }]) assert.equal(on([p]), free);
});
