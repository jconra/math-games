// Building on foot (src/build.js) as the game runs it, with a game of straw round it: what a piece costs goes once, for a piece that you put up; and comes back when somebody else puts it up while your logs are on their way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { register } from 'node:module';
import { makePlans } from '../src/plans.js';
import { makeFencing } from '../../labs/dino/fencing.js';
import { store, add, count, fits } from '../../labs/holo-ui/logic.js';
const DIR = [process.env.THREE_DIR, homedir() + '/valehex/node_modules/three'].find((d) => d && existsSync(d + '/build/three.module.js'));
if (DIR) register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: 'file://${DIR}/build/three.module.js', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: 'file://${DIR}/examples/jsm/' + s.slice(13), shortCircuit: true }; return n(s, c); }`));
const skip = DIR ? false : 'three.js not found (set THREE_DIR): NOT checked';
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'getImageData' || k === 'createImageData' ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'measureText' ? () => ({ width: 1 }) : String(k).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {} }) }; globalThis.Path2D ??= class { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} arc() {} closePath() {} addPath() {} rect() {} ellipse() {} };

const LAB = { x: 0, z: 0, r: 12.5, door: [0, 17], out: [0, 1] };
async function game({ look = null, inv = [['wood', 60]], line = [[-6, 30], [6, 30]], room = 400 } = {}) {
  const THREE = await import('three'), { makeBuild } = await import('../src/build.js'), V = (x, y, z) => new THREE.Vector3(x, y, z), empty = () => ({ trunks: [], boulders: [], pieces: [], fallen: [], stumps: [], animals: [] });
  const F = makeFencing({ L: { world: 4000 }, clearing: LAB, near: empty, heightAt: () => 0, waterDepthAt: () => 0, post() {}, draw: async () => ({ recs: new Map(), stand() {}, fall() {}, change() {}, swing() {}, setFine() {}, setFull() {}, prepare: async () => {} }) }), P = makePlans({ fence: F.api, lab: LAB }), pack = store(room, 12, inv), heap = [];
  if (look) P.kind?.(look); for (const p of line) P.click(p); P.click(line[line.length - 1]);
  const me = { pos: V(-6, 0, 28.6), heading: 0, speed: 0 }, partner = { pos: V(0, 0, 20), heading: 0, speed: 0 }, carry = { inv: pack, open: false, A: { changed() {}, wristAt: (v) => v.copy(me.pos) }, beam: { busy: false, flash() {} }, take(id, n) { const k = add(pack, id, fits(pack, id, n)); return { took: k, left: n - k }; }, ground: { put: (id, n) => heap.push([id, n]) } }, gather = { math: true, ask: { isOpen: false, open() {}, shut() {}, ringOff() {}, count() {}, fill() {} } };
  const B = makeBuild({ scene: new THREE.Scene(), camera: { position: V(-6, 2, 25) }, plans: P, isle: { near: empty, waterDepthAt: () => 0, fence: F.api }, carry, gather, sounds: { play: () => null, stop() {}, secs: () => null }, me, partner, view: { yaw: 0, pitch: 0, own: false, ahead: () => [1, 0] }, ways: { near: () => [] }, input: { lookedAt: -1e9 }, lab: LAB, indoors: () => false, grade: () => 10, redraw() {}, floor: () => 0 });
  const Q = P.runs[0], all = () => pack.slots.concat(heap.map(([id, n]) => ({ id, n }))).filter(Boolean).reduce((o, q) => ({ ...o, [q.id]: (o[q.id] || 0) + q.n }), {}), begin = () => { Q.paid = true; const out = []; B.here(me.pos, out); const t = out.find((q) => q.kind === 'fence'); assert.ok(t?.ready, 'a piece to build'); B.use(t); };
  const run = (secs, each = () => {}) => { for (let i = 0; i < secs * 30; i++) { B.before(1 / 30, { move: { mag: 0 } }, false); B.update(1 / 30); each(); } };
  return { B, P, Q, me, pack, all, begin, run, heap, built: () => Q.pieces.filter((p) => p.built).length };
}
test('a line put up from end to end takes just what it costs', { skip }, async () => {
  const W = await game(), had = W.all().wood, want = W.Q.pieces.reduce((s, p) => s + W.P.cost(W.Q, p.n).n, 0); W.begin(); W.run(30); assert.ok(W.Q.pieces.every((p) => p.built), W.built() + ' built'); assert.equal(had - W.all().wood, want); assert.ok(!W.B.busy);
});
test('your partner sets the very piece your logs are flying to: they come back to you, and you go on with the next', { skip }, async () => {
  for (const at of [0, 2]) { const W = await game(), had = W.all().wood, cost = W.P.cost(W.Q, 0).n; W.begin(); let theirs = 0; W.run(30, () => { const J = W.B.job; if (!theirs && J?.state === 'fly' && W.built() === at) { assert.ok(W.P.build(W.Q, J.piece.n)); theirs = 1; } }); assert.equal(theirs, 1); assert.ok(W.Q.pieces.every((p) => p.built), 'you went on: ' + W.built()); assert.equal(had - W.all().wood, cost * (W.Q.pieces.length - 1), 'one piece was not yours to pay'); }
});
test('and they come back at once when you walk off or the page is put away just then; with no room for them they lie at your feet', { skip }, async () => {
  for (const how of ['push', 'stop', 'full']) { const W = await game(), had = W.all().wood; W.begin(); let done = false; for (let i = 0; i < 300 && !done; i++) { W.run(1 / 30); const J = W.B.job; if (J?.state === 'fly') { W.P.build(W.Q, J.piece.n); if (how === 'full') W.pack.limit = 0; if (how === 'push') W.B.before(1 / 30, { move: { mag: 1 } }, true); else W.B.stop(); done = true; } } assert.ok(done); assert.ok(!W.B.busy); assert.equal(W.all().wood, had, how); assert.equal(W.heap.length, how === 'full' ? 1 : 0, how); }
});
// (a whole game played through, 2026-12-27: twenty logs lay in the crate five metres from the fence, the page said "45 more logs to gather", and only what you had on your back could be built with; everything else you build takes from the crates near it)
test('with nothing on you a fence is built out of the crate near it; what you carry goes first; and what was on its way goes back where it came from', { skip }, async () => {
  const { makeStores } = await import('../src/stores.js'), THREE = await import('three'), crate = (n) => ({ b: { to: () => new THREE.Vector3(0, 1, 22) }, box: store(900, 12, [['wood', n]]) });
  for (const own of [0, 5]) {
    const W = await game({ inv: own ? [['wood', own]] : [] }), C = crate(60), touched = []; assert.equal(W.B.stores.have('wood', [0, 0]), own); W.B.stores = { ...makeStores({ yours: W.pack, crates: () => [C] }), changed: (c) => touched.push(c) };
    const want = W.Q.pieces.reduce((s, p) => s + W.P.cost(W.Q, p.n).n, 0); W.begin(); W.run(30); assert.ok(W.Q.pieces.every((p) => p.built), W.built() + ' built'); assert.equal(count(W.pack, 'wood'), 0); assert.equal(count(C.box, 'wood'), 60 + own - want); assert.ok(touched.length && touched.every((c) => c === C)); assert.equal(W.heap.length, 0);
  }
  const W = await game({ inv: [] }), C = crate(60), cost = W.P.cost(W.Q, 0).n; W.B.stores = { ...makeStores({ yours: W.pack, crates: () => [C] }), changed() {} }; W.begin(); let theirs = 0; W.run(30, () => { const J = W.B.job; if (!theirs && J?.state === 'fly') { assert.ok(W.P.build(W.Q, J.piece.n)); theirs = 1; } }); assert.equal(theirs, 1); assert.equal(count(C.box, 'wood'), 60 - cost * (W.Q.pieces.length - 1)); assert.equal(W.all().wood || 0, 0);
});
test('the page of the plan counts those crates too, and stations.js hands them to it', () => { const s = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'); assert.match(s('stations.js'), /G\.base\.stores = \{ \.\.\.stores, crates, changed/); assert.match(s('base.js'), /set stores\(s\) \{ stores = build\.stores = s;/); assert.match(s('base.js'), /const have = \(id\) => handy\(id, \(q\) => crates\(\)\.reduce/); });
