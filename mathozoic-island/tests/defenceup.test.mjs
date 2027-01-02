// The lookout, the campfire and the wire as the game runs them, with a game of straw round them: who is up there and how they come off it, and that nothing paid for is lost when the page is shut.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { register } from 'node:module';
const DIR = [process.env.THREE_DIR, homedir() + '/valehex/node_modules/three'].find((d) => d && existsSync(d + '/build/three.module.js'));
if (DIR) register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: 'file://${DIR}/build/three.module.js', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: 'file://${DIR}/examples/jsm/' + s.slice(13), shortCircuit: true }; return n(s, c); }`));
const skip = DIR ? false : 'three.js not found (set THREE_DIR): NOT checked';
// (a canvas nobody looks at: the materials paint their pictures as they are made)
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'getImageData' || k === 'createImageData' ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'measureText' ? () => ({ width: 1 }) : String(k).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {} }) };

async function game() {
  const THREE = await import('three'), { toWorld } = await import('../../labs/dino/footprint.js?v=3'), V = (x, y, z) => new THREE.Vector3(x, y, z), person = (x, z) => ({ pos: V(x, 0, z), heading: 0, speed: 0, moves: { bed: null, hold: null } });
  const kinds = {}, recs = new Map(), flying = [], paid = {}, data = {}, S = { recs, kind: (id, k) => { kinds[id] = k; }, all: (k) => [...recs.values()].filter((b) => b.kind === k), stores: { have: () => 99 }, spend: (of) => { for (const [id, n] of Object.entries(of)) paid[id] = (paid[id] || 0) + n; return [{ id: 'x', n: 1 }]; }, fly: (L, to, o) => flying.push(o.done), saved() {}, has: () => true };
  const isle = { heightAt: () => 0, hour: 22, hunters: () => [{ id: 1, x: 30, z: 30 }] }, partner = person(20, 3.5), me = person(-20, 0), G = { of: { stations: S, danger: { night: { on: true, kind: 'raptors' } } }, isle, me, partner, view: { yaw: 0 }, input: {}, sounds: { play() {}, say() {}, keep() {} }, ways: { near: () => [] }, carry: { vital: { food: 40, health: 100 }, A: { H: 700, changed() {} }, inv: {}, word() {} }, gather: { more: [] }, people: { headOf: (P, v) => v }, lab: { x: 0, z: 0 }, saved() {}, had: {} };
  const D = { G, S, had: {}, hours: 0, dark: () => 1, lamps: { put: () => ({}), take() {}, all: new Map() }, tell() {} }, add = (id, kind, x, z) => { const b = { id, kind, x, y: 0, z, turn: 0, built: true, data: {}, to: (r, y, f) => { const w = toWorld(b, r, f); return V(w[0], y, w[1]); } }; recs.set(id, b); return b; };
  // (your partner walked as main.js does it: a step toward where they want to be, over the deck if they are on it)
  const walk = (P, g, dt) => { if (!g) return; if (g.face != null) P.heading = g.face; if (!g.to) return; const dx = g.to[0] - P.pos.x, dz = g.to[1] - P.pos.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, g.v * dt); if (G.ways.deck?.move(P.pos, dx / d * s, dz / d * s) == null) { P.pos.x += dx / d * s; P.pos.z += dz / d * s; } };
  return { THREE, G, D, S, me, partner, isle, kinds, recs, flying, paid, add, walk, V };
}

test('somebody set down by the cot is off the lookout, and nothing they lie in there is taken from them', { skip }, async () => {
  const W = await game(), { makeLookout } = await import('../src/lookout.js?v=11'), L = makeLookout(W.D), b = W.add('b1', 'lookout', 20, 0), more = W.G.gather.more[0], still = { move: { x: 0, y: 0, mag: 0 } };
  for (const P of [W.me, W.partner]) L.begin(P, b, 1); for (let i = 0; i < 90; i++) { more.before(1 / 30, still, false); W.walk(W.partner, L.mate(1 / 30), 1 / 30); } assert.ok(L.high(W.me) > 2.5 && L.high(W.partner) > 2.5, 'both up');
  W.me.pos.set(0.35, 0.2, 7.95); W.partner.pos.set(1.6, 0.2, 7.9); const cot = W.me.moves.bed = { feet: [] }; for (let i = 0; i < 40; i++) L.step(1 / 30); more.before(1 / 30, still, false);
  assert.deepEqual(W.me.pos.toArray(), [0.35, 0.2, 7.95]); assert.deepEqual(W.partner.pos.toArray(), [1.6, 0.2, 7.9]); assert.equal(W.me.moves.bed, cot); assert.equal(L.high(W.me), 0); assert.equal(L.up(W.partner), null); assert.equal(W.G.ways.deck.at(W.me), null); assert.equal(W.G.ways.deck.move(W.me.pos, 0.1, 0), null);
});
test('your partner keeps watch from a corner, so there is room for you; the two of you never stand in one place, and they walk to the ladder before they climb down', { skip }, async () => {
  const W = await game(), { makeLookout } = await import('../src/lookout.js?v=11'), L = makeLookout(W.D), b = W.add('b1', 'lookout', 20, 0), more = W.G.gather.more[0], still = { move: { x: 0, y: 0, mag: 0 } }, step = (n, told) => { for (let i = 0; i < n; i++) { W.walk(W.partner, L.mate(1 / 30, told), 1 / 30); L.step(1 / 30); } }, apart = () => W.me.pos.distanceTo(W.partner.pos);
  step(330); assert.ok(L.high(W.partner) > 2.7, 'up on their own'); assert.ok(Math.hypot(W.partner.pos.x - 20, W.partner.pos.z - 0.55) > 0.9, 'off the head of the ladder'); W.me.pos.set(20, 0, 2.04); L.begin(W.me, b, 1); for (let i = 0; i < 120; i++) { more.before(1 / 30, still, false); step(1); } assert.ok(L.high(W.me) > 2.7); assert.ok(apart() > 0.9, 'apart ' + apart());
  for (let i = 0; i < 200; i++) { const dx = W.partner.pos.x - W.me.pos.x, dz = W.partner.pos.z - W.me.pos.z, d = Math.hypot(dx, dz) || 1; W.G.ways.deck.move(W.me.pos, dx / d * 0.03, dz / d * 0.03); step(1); assert.ok(apart() > 0.4, 'walked into: ' + apart()); }
  // (called down: no jump of more than a step)
  let was = W.partner.pos.clone(), most = 0; for (let i = 0; i < 400 && L.up(W.partner); i++) { W.walk(W.partner, L.down(1 / 30), 1 / 30); most = Math.max(most, W.partner.pos.distanceTo(was)); was = W.partner.pos.clone(); } assert.equal(L.up(W.partner), null); assert.ok(most < 0.4, 'a jump of ' + most);
});
test('knocked out up there you come to lie on the boards, not out in the air beside them; and on the ladder at its foot', { skip }, async () => {
  const { toOwn } = await import('../../labs/dino/footprint.js?v=3'), { makeLookout } = await import('../src/lookout.js?v=11'), still = { move: { x: 0, y: 0, mag: 0 } };
  for (const h of [0, 0.8, 1.6, 2.6, 4, 5.2]) { const W = await game(), L = makeLookout(W.D), b = W.add('b1', 'lookout', 20, 0), more = W.G.gather.more[0]; b.turn = 0.6; L.begin(W.me, b, 1); for (let i = 0; i < 90; i++) more.before(1 / 30, still, false); W.G.ways.deck.move(W.me.pos, -Math.sin(h) * 0.9, -Math.cos(h) * 0.9); W.me.heading = h; W.G.of.danger.K = { on: 'down' }; for (let i = 0; i < 36; i++) L.step(1 / 30); assert.ok(L.high(W.me) > 2.7); for (const far of [0, 0.85, 1.7]) { const [x, z] = toOwn(b, W.me.pos.x - Math.sin(h) * far, W.me.pos.z - Math.cos(h) * far); assert.ok(Math.abs(x) < 1.3 && Math.abs(z) < 1.15, `heading ${h}, ${far} m back: ${x.toFixed(2)} ${z.toFixed(2)}`); } }
  const W = await game(), L = makeLookout(W.D), b = W.add('b1', 'lookout', 20, 0); L.begin(W.me, b, 1); for (let i = 0; i < 25; i++) W.G.gather.more[0].before(1 / 30, still, false); assert.ok(L.high(W.me) > 0.6 && L.high(W.me) < 2.5); W.G.of.danger.K = { on: 'down' }; for (let i = 0; i < 30; i++) L.step(1 / 30); assert.equal(L.up(W.me), null); assert.equal(W.me.pos.y, 0); assert.equal(W.me.moves.bed, null);
});
test('a log counts as it is paid for: three quick presses at a fire that has room for one pay one', { skip }, async () => {
  const W = await game(), { makeCampfire } = await import('../src/campfire.js?v=20'); makeCampfire(W.D); const K = W.kinds.fire, b = W.add('b2', 'fire', 5, 0); b.data = { w: 17.9, on: 1 }; W.G.carry.vital.food = 100; for (let i = 0; i < 3; i++) K.use(b); assert.equal(W.paid.wood, 1); assert.ok(Math.abs(b.data.w - 23.9) < 1e-9, 'before it lands');
});
test('food over the fire is written down while it is there, comes back with the page, and feeds you once', { skip }, async () => {
  const W = await game(), { makeCampfire } = await import('../src/campfire.js?v=20'); makeCampfire(W.D); const K = W.kinds.fire, b = W.add('b2', 'fire', W.me.pos.x + 1.5, W.me.pos.z); b.obj = new W.THREE.Group(); b.fire = { update() {}, set() {}, douse() {} }; b.k = 1; b.t = 0; b.lit = true; W.G.carry.vital.food = 40; b.data = { w: 11, on: 1 }; W.S.stores.have = (id) => (id === 'berries' ? 5 : 0); W.G.camera = {}; K.use(b); assert.deepEqual(b.data.roast, ['berries', 5]);
  // (the page shut, and opened again: only its data is left)
  b.roast = null; for (let i = 0; i < 400; i++) K.step(b, 1 / 20); assert.equal(b.data.roast, undefined); assert.equal(b.roast, null); assert.equal(W.G.carry.vital.food, 90); assert.equal(W.paid.berries, 5);
});
test('a fire taken down gives back the wood still in it, rounded down, not what it was built with', { skip }, async () => {
  const W = await game(), { makeCampfire, logsIn } = await import('../src/campfire.js?v=20'), { BUILDINGS } = await import('../src/rules_things.js?v=12'); makeCampfire(W.D); const K = W.kinds.fire, back = (w) => BUILDINGS.fire.of.wood + K.empty({ data: { w } }).wood; assert.deepEqual([12, 0, 5.9, 6, 11.9, 24].map(back), [2, 0, 0, 1, 1, 4]); assert.equal(logsIn({}), 0);
});
test('only the biggest hunters reach somebody up on the lookout', { skip }, async () => { const { reachesUp } = await import('../src/danger.js?v=21'); assert.equal(reachesUp(0, 20), true); assert.equal(reachesUp(2.75, 80), false); assert.equal(reachesUp(2.75, 7000), true); });
async function wireGame(had) {
  const W = await game(), { makeWire } = await import('../src/wire.js?v=18'), pieces = Array.from({ length: 6 }, (_, n) => ({ id: 'f1.' + n, n, a: [n * 2, 0, 10], b: [n * 2 + 2, 0, 10], look: 'palisade', built: true, gate: false }));
  Object.assign(W.isle, { fence: { runs: () => ['f1'], run: () => ({ pieces }) } }); Object.assign(W.G, { scene: new W.THREE.Scene(), camera: { fov: 60 }, base: { plans: { runs: [] }, book: { tools: [] } }, grade: () => 0 }); Object.assign(W.G.gather, { math: true, ask: { isOpen: false } }); W.G.carry.beam = {}; W.me.pos.set(5, 0, 8); W.D.had = had; W.G.of.power = { uses() {}, wants: () => true, want() {}, on: () => true, listen() {} };
  return { ...W, pieces, wire: makeWire(W.D), solid: () => W.G.scene.children.filter((o) => o.name === 'wire') };
}
test('a copper bar on its way to the fence is wire already in what is saved: as many pieces as bars, at every moment', { skip }, async () => {
  const W = await wireGame({ wireWant: ['f1.0', 'f1.1', 'f1.2', 'f1.3'], wireAsked: 4 }), L = []; W.wire.more.here(W.me.pos, L); assert.equal(L.length, 1); W.wire.more.use(L[0]); for (let i = 0; i < 60; i++) { W.wire.step(1 / 30); const s = W.wire.plain(); assert.equal((s.wire || []).length, W.paid.copper || 0); assert.equal((s.wire || []).length + (s.wireWant || []).length, 4); }
  assert.equal(W.paid.copper, 4); assert.equal(W.flying.length, 4); assert.equal(W.solid().length, 0, 'seen when its bar is there'); for (const f of W.flying) f(); assert.equal(W.solid().length, 1);
});
test('a wall made over from logs to stone has its wire on its new face and over its new top', { skip }, async () => {
  const W = await wireGame({ wire: ['f1.0', 'f1.1', 'f1.2'] }), top = () => { const g = W.solid()[0].geometry; g.computeBoundingBox(); return [g.boundingBox.max.y, g.boundingBox.max.z - 10]; }, [y, z] = top(); for (const p of W.pieces) p.look = 'stone'; for (let i = 0; i < 50; i++) W.wire.step(1 / 30); const [y1, z1] = top(); assert.ok(Math.abs(y - y1 - 0.3) < 0.02, `${y} ${y1}`); assert.ok(z1 > 0.36 && z1 - z > 0.15, `${z} ${z1}`);
});
test('your partner sits down at the fire in the evening, by the light and not by the clock: on Friendly, where it is day all night, never', { skip }, async () => {
  const { makeCampfire } = await import('../src/campfire.js?v=20'), sits = async (isle) => { const W = await game(), F = makeCampfire(W.D), b = W.add('b2', 'fire', -18, 0); b.data = { w: 17.9, on: 1 }; W.partner.pos.set(-17, 0, 2); W.isle.hunters = () => []; Object.assign(W.isle, isle); const more = F.mate || W.G.gather.more.find((m) => m.mate)?.mate; let g = null; for (let i = 0; i < 60 && !g; i++) g = more(1 / 30); return !!g; };
  assert.equal(await sits({ hour: 20 }), true, 'nobody says what the light is: the clock'); assert.equal(await sits({ hour: 20, sunHour: 20 }), true); assert.equal(await sits({ hour: 20, sunHour: 15.2 }), false, 'Friendly');
});
