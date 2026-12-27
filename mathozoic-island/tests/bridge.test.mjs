// The rope bridge as the game runs it, with a game of straw round it (as defenceup.test.mjs has one): somebody walks over it and is nowhere in the water, two go one behind the other, a floor of somebody else's stays a floor,
// it is paid for once and given back once.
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

const GROUND = (x) => (Math.abs(x) < 6 ? -1.6 : 0.25), DEEP = (x) => (Math.abs(x) < 6 ? 1.6 : 0);
async function game(had = {}) {
  const THREE = await import('three'), { makeWays } = await import('../src/stops.js'), { makeBridge } = await import('../src/bridge.js'), V = (x, y, z) => new THREE.Vector3(x, y, z), person = (x, z) => ({ pos: V(x, GROUND(x), z), heading: Math.PI / 2, speed: 1.4, moves: { bed: null, hold: null } });
  const isle = { heightAt: GROUND, waterDepthAt: DEEP, near: () => ({ animals: [], trunks: [], boulders: [], pieces: [], fallen: [], stumps: [], fences: [], built: [] }), weather: { open: 1 } }, walls = { floorAt: (x) => GROUND(x), free: () => true, move(pos, dx, dz) { pos.x += dx; pos.z += dz; pos.y = GROUND(pos.x); return Math.hypot(dx, dz); }, bodies: [], solidAt: () => false, reach: (a, b, l) => l };
  const ways = makeWays({ walls, land: () => isle }), me = person(-9.5, 0), partner = person(-10.6, 0.5), paid = [], back = [], scene = new THREE.Scene(), tools = [], floor = { move: (pos) => (pos.x > 50 ? 0.01 : null), at: (P) => (P.pos.x > 50 ? 4 : null) }; ways.deck = floor;
  const have = { wood: 9, board: 99, rope: 9 }, S = { stores: { have: (id) => have[id] }, spend: (of) => { paid.push({ ...of }); return [{ id: 'board', n: 1 }]; }, fly() {} }, G = { isle, me, partner, view: { own: false }, carry: { inv: { slots: [] }, take: (id, n) => { back.push([id, n]); return { left: 0 }; }, ground: { put() {} } }, gather: { more: [], math: false, held: false, ask: { count() {}, fill() {}, ringOff() {}, shut() {} } }, sounds: { play() {}, keep() {} }, scene, ways, base: { up: false, book: { tools } }, input: {}, of: { stations: S }, lab: { x: 90, z: 90, r: 12 }, saved() {}, grade: () => 0 };
  const b = makeBridge(G, had), more = G.gather.more[0], walk = (P, dx, dz, dt) => { ways.move(P.pos, dx * dt, dz * dt); const y = ways.deck.at(P) ?? GROUND(P.pos.x); P.pos.y = y; };
  return { b, G, me, partner, ways, paid, back, more, walk, tools };
}
test('you walk over it from bank to bank, your partner behind you: always on its boards, never jumping, never through each other', { skip }, async () => {
  const W = await game(), r = W.b.lay([-6.6, 0], [6.6, 0]); assert.equal(typeof r, 'object'); assert.equal(W.ways.clear(-8.5, 0, 4, 0, 0.25), false, 'nobody walks on a bridge that is only planned'); W.b.hang(r); assert.deepEqual(W.paid, [{ wood: 4, board: 21, rope: 7 }]); W.b.hang(r); assert.equal(W.paid.length, 1, 'paid once'); for (let i = 0; i < 60 * 9; i++) W.b.step(1 / 60); assert.equal(r.k, 1); assert.ok(W.ways.clear(-8.5, 0, 4, 0, 0.25), 'a way over it is a way');
  const dt = 1 / 60; let was = W.me.pos.clone(), most = 0, least = 9, close = 9, both = 0; for (let i = 0; i < 60 * 20; i++) {
    if (W.me.pos.x < 9.4) W.walk(W.me, 1.4, 0.05, dt); W.me.speed = W.me.pos.x < 9.4 ? 1.4 : 0; const g = W.more.mate(dt); if (g?.to) { const dx = g.to[0] - W.partner.pos.x, dz = g.to[1] - W.partner.pos.z, d = Math.hypot(dx, dz) || 1, v = Math.min(g.v, d / dt); W.walk(W.partner, dx / d * v, dz / d * v, dt); } W.b.step(dt);
    most = Math.max(most, Math.abs(W.me.pos.y - was.y), Math.hypot(W.me.pos.x - was.x, W.me.pos.z - was.z) - 1.45 * dt); was = W.me.pos.clone(); for (const P of [W.me, W.partner]) if (Math.abs(P.pos.x) < 6) least = Math.min(least, P.pos.y); if (Math.abs(W.me.pos.x) < 6 && Math.abs(W.partner.pos.x) < 6) { both++; close = Math.min(close, W.me.pos.distanceTo(W.partner.pos)); } }
  assert.ok(W.me.pos.x > 9.3, 'you got to ' + W.me.pos.x); assert.ok(W.partner.pos.x > 7, 'your partner got to ' + W.partner.pos.x.toFixed(1)); assert.ok(least > 0.05, 'over the water by ' + least.toFixed(2)); assert.ok(most < 0.045, 'a jump of ' + most.toFixed(3)); assert.ok(both > 60 && close > 0.6, `on it together ${both} frames, no nearer than ${close.toFixed(2)}`); assert.equal(W.b.stands(W.me), false); assert.equal(W.ways.deck.at({ pos: { x: 60, y: 4, z: 0 } }), 4, 'the lookout is a floor still');
});
test('up on it you cannot walk off its side; under it you are under it', { skip }, async () => {
  const W = await game(), r = W.b.lay([-6.6, 0], [6.6, 0]); W.b.hang(r); for (let i = 0; i < 600; i++) W.b.step(1 / 60); for (let i = 0; i < 300; i++) { W.walk(W.me, 1.4, 0, 1 / 60); W.b.step(1 / 60); } assert.ok(W.b.stands(W.me)); for (let i = 0; i < 200; i++) { W.walk(W.me, 0, 1.4, 1 / 60); W.b.step(1 / 60); } assert.ok(W.b.stands(W.me) && Math.abs(W.me.pos.z) < 0.45, 'to its side ' + W.me.pos.z); assert.equal(W.ways.deck.at({ pos: { x: 1, y: -1.6, z: 0 } }), null, 'on the bed of the river, under it');
});
test('kept and opened again it hangs where it hung; taken down it gives back what it took, once, and not while somebody is on it', { skip }, async () => {
  const W = await game(), r = W.b.lay([-6.6, 0], [6.6, 0]); W.b.hang(r); const kept = JSON.parse(JSON.stringify(W.b.plain())), U = await game(kept); assert.equal(U.b.list.length, 1); assert.equal(U.b.list[0].k, 1); assert.deepEqual(U.b.plain(), kept);
  { const Z = await game(kept); Z.me.pos.set(1, 0.1, 0.2); Z.partner.pos.set(1.6, -1.6, 1); Z.b.step(1 / 60); assert.ok(Z.b.stands(Z.me) && Z.b.stands(Z.partner), 'shut while you stood on it'); assert.ok(Z.me.pos.distanceTo(Z.partner.pos) > 0.9); } assert.ok(U.ways.clear(-8.5, 0, 4, 0, 0.25));
  const down = U.tools.find((q) => q.id === 'unbridge'); for (let i = 0; i < 300; i++) { U.walk(U.me, 1.4, 0, 1 / 60); U.b.step(1 / 60); } down.at([0, 0]); assert.equal(down.click([0, 0]), false); assert.equal(U.b.list.length, 1); for (let i = 0; i < 500; i++) { U.walk(U.me, 1.4, 0, 1 / 60); U.b.step(1 / 60); } assert.equal(down.click([0, 0]), true); assert.deepEqual(U.back, [['wood', 4], ['board', 21], ['rope', 7]]); assert.equal(down.click([0, 0]), false); assert.equal(U.back.length, 3); assert.equal(down.word(), null);
});
test('from above: a click on each bank plans it, a click in the water or where it cannot hang does not', { skip }, async () => {
  const W = await game(), T = W.tools.find((q) => q.id === 'bridge'); assert.equal(T.click([0, 0]), false); assert.equal(T.click([-6.6, 0]), true); T.at([1, 0]); assert.match(T.say('Click'), /far end/); assert.equal(T.click([1, 0]), false); assert.equal(W.b.list.length, 0); T.at([6.6, 0]); assert.match(T.say('Click'), /14 m/); assert.equal(T.rows().length, 3); assert.equal(T.click([6.6, 0]), true); assert.equal(W.b.list.length, 1); assert.equal(W.b.list[0].built, false); assert.equal(W.paid.length, 0);
});
