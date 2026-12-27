// The lead rope as the game runs it, with a game of straw round it: a rope is taken once and comes back once, whatever happens to it in between; one that is led keeps up with you; one that is tied is tied when the game is
// opened again; a tree that is cut lets it go; a hunter near, and your partner lets it go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { register } from 'node:module';
const DIR = [process.env.THREE_DIR, homedir() + '/valehex/node_modules/three'].find((d) => d && existsSync(d + '/build/three.module.js'));
if (DIR) register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: 'file://${DIR}/build/three.module.js', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: 'file://${DIR}/examples/jsm/' + s.slice(13), shortCircuit: true }; return n(s, c); }`));
const skip = DIR ? false : 'three.js not found (set THREE_DIR): NOT checked';
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'getImageData' || k === 'createImageData' ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'measureText' ? () => ({ width: 1 }) : String(k).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {} }) };


async function game({ note = null, inv = [['rope', 1]], scare = 'friendly' } = {}) {
  const THREE = await import('three'), { makeLead } = await import('../src/lead.js'), L = await import('../../labs/holo-ui/logic.js'), V = (x, y, z) => new THREE.Vector3(x, y, z), person = (x, z) => { const b = {}; for (const k of ['WristL', 'WristR']) { const arm = new THREE.Object3D(); arm.position.set(k === 'WristL' ? 0.3 : -0.3, 1.2, 0); b[k] = new THREE.Object3D(); arm.add(b[k]); } return { pos: V(x, 0, z), heading: 0, drawnY: 0, speed: 0, c: { size: 1, bones: b }, moves: { bed: null, hold: null, look: null } }; };
  const beast = { id: 7, x: 0, z: 0, tame: true, model: 'Triceratops', called: 'Tumble', walk: 1.3, top: 6, turn: 0.9 }, notes = note ? { rope: note } : {}, trunks = [{ x: 0, z: 12, r: 0.3 }], hunters = [], orders = [], led = new Map(), said = [], words = []; let saved = 0;
  const here = () => { const q = led.get(7)?.(); if (q) { beast.x = q.x; beast.z = q.z; } return { id: 7, x: beast.x, z: beast.z, long: 6, half: 2.2, wide: 1.8, heading: q?.h || 0 }; };
  const T = { list: () => [beast], of: (id) => (id === 7 ? beast : null), note: (id, o) => Object.assign(notes, o || {}), order: (id, k) => orders.push(k), led: (id) => led.get(id) || null, lead: (id, at) => { if (at) led.set(id, at); else led.delete(id); } };
  const isle = { tame: T, heightAt: () => 0, waterDepthAt: () => 0, near: (x, z, r) => ({ trunks: trunks.filter((t) => Math.hypot(t.x - x, t.z - z) < r + 1), fences: [], animals: [here(), ...hunters].filter((a) => Math.hypot(a.x - x, a.z - z) < r + 4) }) };
  const pack = L.store(40, 8, inv), carry = { inv: pack, hand: null, open: false, A: { changed() {} }, fits: (id, n) => L.fits(pack, id, n), give: (id, n) => L.add(pack, id, n), hold() {}, room: () => said.push('room'), word: (t) => words.push(t) }, gather = { more: [], job: null, ask: { isOpen: false } }, me = person(1.6, 2.4), partner = person(-6, 0), seconds = [], G = { isle, me, partner, view: {}, carry, gather, sounds: { play: (n) => said.push(n) }, scene: new THREE.Scene(), ways: { near: () => trunks }, floor: () => 0, of: { tame: { S: { seconds, over: () => null, mount: null, job: null } } }, lab: { x: 90, z: 90, r: 12, out: [0, 1] }, indoors: (p) => p.x > 80, scare: () => scare, saved: () => saved++ };
  const K = makeLead(G), more = gather.more[0], run = (secs, vx = 0, vz = 0, mate = false) => { for (let i = 0; i < secs * 60; i++) { if (K.busy) more.before(1 / 60, { move: {} }, false); me.pos.x += vx / 60; me.pos.z += vz / 60; if (mate) { const g = more.mate(1 / 60); if (g?.to) { const dx = g.to[0] - partner.pos.x, dz = g.to[1] - partner.pos.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, g.v / 60); partner.pos.x += dx / d * s; partner.pos.z += dz / d * s; } } K.step(1 / 60); here(); } };
  return { K, me, partner, more, run, notes, orders, said, words, trunks, hunters, seconds, pack, L, ropes: () => L.count(pack, 'rope'), far: () => Math.hypot(me.pos.x - beast.x, me.pos.z - beast.z), beast, led, G, get saved() { return saved; } };
}
test('led, it is on the rope from the press on, comes at a walk and at a run, and the rope is back when it is taken off', { skip }, async () => {
  const W = await game(), s = W.seconds[0](7); assert.equal(s.text, 'Lead'); s.act(); assert.equal(W.ropes(), 0); assert.equal(W.notes.rope.how, 'lead'); assert.ok(W.saved > 0); assert.equal(W.K.start(7), false, 'not a second time'); assert.equal(W.seconds[0](7), null);
  W.run(1.5); W.run(6, 0, 1.4); assert.ok(W.far() < 6.5, 'at a walk ' + W.far().toFixed(1)); W.run(6, 1, 5.4); assert.ok(W.far() < 8, 'at a run ' + W.far().toFixed(1)); W.run(3); assert.ok(W.far() < 5.2 && W.far() > 3, 'you stop: ' + W.far().toFixed(1)); assert.ok(!W.K.inHand.drops);
  assert.equal(W.K.off(7), true); assert.equal(W.K.off(7), false); assert.equal(W.ropes(), 1); assert.equal(W.notes.rope, null); assert.equal(W.led.size, 0); assert.deepEqual(W.said.filter((q) => /knot/.test(q)), ['knot tied', 'knot loosed']);
});
test('tied to a trunk it is tied there when the game is opened again; the tree cut, it is loose, and nobody has two ropes for one', { skip }, async () => {
  const W = await game(); W.K.start(7); W.run(1.5); W.run(5.2, -0.25, 1.75); const out = []; W.more.here(W.me.pos, out); const t = out.find((q) => q.kind === 'tie'); assert.ok(t, 'beside the trunk at ' + W.me.pos.z.toFixed(1)); assert.ok((t.last || 0) < 0, 'before the tree itself'); W.more.use(t); assert.equal(W.K.tie(t.post), false); const kept = JSON.parse(JSON.stringify(W.notes.rope)); assert.equal(kept.how, 'tied'); W.run(20); assert.ok(Math.hypot(W.beast.x, W.beast.z - 12) < 9);
  const U = await game({ note: kept, inv: [] }); U.me.pos.set(0, 0, 9); U.run(1); assert.equal(U.K.on.get(7).how, 'tied'); assert.deepEqual(U.K.on.get(7).knot, kept.knot); U.run(10); assert.equal(U.K.on.get(7).how, 'tied'); U.trunks.length = 0; U.run(3); assert.equal(U.K.on.get(7).how, 'lead'); assert.equal(U.K.on.get(7).knot, null); assert.equal(U.K.off(7), true); U.run(1); assert.equal(U.ropes(), 1);
});
test('no room for it: it stays on, and one that is lost is owed till there is room', { skip }, async () => {
  const W = await game({ inv: [['rope', 1]] }); W.K.start(7); W.run(1.5); W.G.carry.fits = () => 0; assert.equal(W.K.off(7), false); assert.ok(W.said.includes('room')); W.beast.tame = false; W.run(3); assert.equal(W.K.on.size, 0); assert.equal(W.ropes(), 0); assert.equal(W.K.plain().owed, 1); W.G.carry.fits = () => 1; W.run(1); assert.equal(W.ropes(), 1); assert.deepEqual(W.K.plain(), {});
});
test('into the lab you go without it: it waits outside, and near it again the rope is in your hand', { skip }, async () => {
  const W = await game(); W.K.start(7); W.run(1.5); W.me.pos.x = 84; W.run(1); const r = W.K.on.get(7); assert.equal(r.drops, true); const at = [W.beast.x, W.beast.z]; W.run(3); assert.ok(Math.hypot(W.beast.x - at[0], W.beast.z - at[1]) < 0.5); W.me.pos.set(W.beast.x + 3, 0, W.beast.z + 3); W.run(0.5); assert.equal(r.drops, false); assert.equal(W.ropes(), 0);
});
test('a hunter near one that is tied: it pulls, and your partner goes and lets it go, once; in a friendly game nobody has to', { skip }, async () => {
  for (const scare of ['adventure', 'friendly']) { const W = await game({ note: { how: 'tied', x: 0, z: 8, h: 0, knot: { x: 0, z: 12, r: 0.3, y: 0.95 } }, inv: [], scare }); W.me.pos.set(20, 0, 12); W.partner.pos.set(6, 0, 12); W.run(1); W.hunters.push({ id: 9, x: 0, z: -9, meat: true, long: 5, doing: 'walk' }); W.run(9, 0, 0, true); if (scare === 'friendly') { assert.equal(W.K.on.size, 1); continue; } assert.equal(W.K.on.size, 0); assert.equal(W.ropes(), 1); assert.deepEqual(W.words, ['Tumble was let go']); W.run(3, 0, 0, true); assert.equal(W.ropes(), 1); }
});
test('a knot tied or loosed: the rope counts as taut from then on, so that it is heard coming taut only once it has hung slack since', { skip }, async () => {
  const W = await game(), r = () => W.K.on.get(7); W.K.start(7); W.run(1.5); W.run(5.2, -0.25, 1.75); r().tight = false; const out = []; W.more.here(W.me.pos, out); W.more.use(out.find((q) => q.kind === 'tie')); assert.equal(r().tight, true); W.run(2); r().tight = false; assert.equal(W.K.untie(7), true); assert.equal(r().tight, true); assert.equal(W.said.at(-1), 'knot loosed');
});
