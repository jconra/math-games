// The dinosaur armour: its numbers, where the old bones lie, and what wearing it does (src/armour.js with a game of straw round it): node --test mathozoic-island/tests/armour.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs'; import { homedir } from 'node:os'; import { register } from 'node:module'; import { fileURLToPath } from 'node:url';
const DIR = [process.env.THREE_DIR, homedir() + '/valehex/node_modules/three'].find((d) => d && existsSync(d + '/build/three.module.js'));
if (DIR) register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: 'file://${DIR}/build/three.module.js', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: 'file://${DIR}/examples/jsm/' + s.slice(13), shortCircuit: true }; return n(s, c); }`));
const skip = DIR ? false : 'three.js not found (set THREE_DIR): NOT checked';
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'getImageData' || k === 'createImageData' ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'measureText' ? () => ({ width: 1 }) : String(k).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {} }) };
import { ARMOUR, BONES, leftOf } from '../src/rules_armour.js?v=1'; import { RECIPES } from '../src/rules_things.js?v=4'; import { ITEMS } from '../src/goods.js?v=4'; import { DANGER } from '../src/rules_danger.js?v=1'; import { add, count, store, take, weight } from '../../labs/holo-ui/logic.js?v=8';
import { LANDING } from '../../labs/dino/clearing.js?v=2'; import { loadLand } from '../../labs/ecosystem-rt/island.js?v=34';
const IDS = Object.keys(ARMOUR.pieces), used = LANDING.filter((p) => !p.lacks), far = (a, x, z) => Math.hypot(a[0] - x, a[1] - z);

test('four pieces, each made at the bench of bones and rope, one of each and no more; all together take half off a blow, and they weigh', () => {
  assert.equal(IDS.length, 4); let lb = 0, bones = 0; for (const id of IDS) { const r = RECIPES.find((q) => q.id === id); assert.equal(r.at, 'bench'); assert.deepEqual(Object.keys(r.of), ['bone', 'rope']); bones += r.of.bone; lb += ITEMS[id].lb; assert.ok(ITEMS[id].one && ITEMS[id].use === 'wear' && ITEMS[id].word === 'Wear'); assert.ok(DANGER.stays.includes(id), id + ' stays with whoever falls'); }
  assert.ok(Math.abs(leftOf(IDS) - 0.5) < 1e-9); assert.equal(leftOf([]), 1); assert.ok(lb >= 20 && lb <= 45, `${lb} lb`); assert.ok(bones <= 2.6 * BONES.each, `${bones} bones, ${BONES.each} at each place`);
});
test('no card speaks of blows where nothing strikes you, and each says something', () => { for (const p of Object.values(ARMOUR.pieces)) { assert.match(p.says, /^A blow hurts a \w+ less\.$/); assert.ok(p.plain.length > 8); assert.doesNotMatch(p.plain, /blow|hurt|hit|strike/); } });
test('from every place where a new game lands, three old skeletons within a few minutes\' walk, none of them at the door; dry, nearly level ground under each', async () => {
  const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url))), half = L.world / 2; assert.ok(used.length >= 5);
  for (const p of used) { const near = BONES.sites.filter((s) => far(s, p.x, p.z) < 260); assert.ok(near.length >= 3, `${p.x}, ${p.z}: ${near.length}`); } for (const s of BONES.sites) for (const p of LANDING) assert.ok(far(s, p.x, p.z) > 40, `${s} is at a door`);
  for (const [x, z] of BONES.sites) { let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) { const h = L.heightAt(x + Math.sin(i * 0.785) * 2, z + Math.cos(i * 0.785) * 2); lo = Math.min(lo, h); hi = Math.max(hi, h); } assert.ok(hi - lo < 0.9, `${x}, ${z}: ${(hi - lo).toFixed(2)} m`); assert.ok(lo > L.sea + 0.2); const k = Math.floor((z + half) / L.cell) * L.n + Math.floor((x + half) / L.cell); assert.ok(!(L.water[k] > L.height[k]), `${x}, ${z} is wet`); }
});
test('the single bones of each lie where they can be reached: outside of what stands there, and always the same ones', { skip }, async () => {
  const { bonesOf, solidsOf } = await import('../src/oldbones.js?v=1'); for (let i = 0; i < BONES.sites.length; i++) { const L = bonesOf(i), S = solidsOf(i); assert.equal(L.length, BONES.each); assert.deepEqual(L, bonesOf(i)); for (const q of L) { const out = Math.min(...S.map((s) => Math.hypot(q.x - s.x, q.z - s.z) - s.w / 2)); assert.ok(out > 0.12 && out < 3.2, `${i}: ${out.toFixed(2)} m`); } }
});
// a game of straw: a pack, a body nobody dresses (the models are never there: a page's own to fetch), nothing drawn
async function straw(had = null, scare = 'adventure') {
  const THREE = await import('three'), { make } = await import('../src/armour.js?v=1'), inv = store(100, 12), P = (x, z) => ({ pos: new THREE.Vector3(x, 0, z), c: {} }), G = { had, scene: new THREE.Scene(), me: P(0, 0), partner: P(1, 0), people: {}, sounds: { play() {} }, gather: { more: [] }, renderer: {}, isle: {}, building: {}, scare: () => scare, saved() { G.times = (G.times || 0) + 1; }, carry: { inv, own: { open: false }, fits: () => 1, map: { mark() {}, unmark() {} }, A: { changed() {}, people: { figure: () => 'plain' } } } };
  const err = console.error; console.error = () => {}; const S = await make(G); return { G, S, inv, done() { console.error = err; } };
}
test('worn at a press and off at the next, saved at once; still in the pack, so it weighs; put down it is off; a blow is less by what is on, and only yours', { skip }, async () => {
  const { G, S, inv, done } = await straw(); try {
    G.carry.A.wear('bonechest'); assert.equal(S.on.size, 0, 'what is not in the pack cannot be worn'); for (const id of IDS) add(inv, id, 1); const lb = weight(inv); G.carry.A.wear('bonechest'); assert.deepEqual(S.plain().on, ['bonechest']); assert.equal(G.times, 1); assert.equal(weight(inv), lb); assert.ok(Math.abs(S.takes(0) - 0.8) < 1e-9); assert.equal(S.takes(1), 1); assert.equal(G.carry.A.wearing(), 'Chest plate');
    for (const id of IDS) if (id !== 'bonechest') G.carry.A.wear(id); assert.ok(Math.abs(S.takes() - 0.5) < 1e-9); S.step(0.02); assert.equal(S.on.size, 4); take(inv, inv.slots.findIndex((q) => q?.id === 'bonekilt')); assert.equal(count(inv, 'bonekilt'), 0); S.step(0.02); assert.deepEqual([...S.on], ['bonechest', 'bonehelmet', 'bonebracers']); G.carry.A.wear('bonechest'); G.carry.A.wear('bonehelmet'); G.carry.A.wear('bonebracers'); assert.equal(S.on.size, 0); assert.equal(G.carry.A.wearing(), 'Field clothes');
    G.carry.A.wear('bonehelmet'); const again = await straw(JSON.parse(JSON.stringify(S.plain()))); add(again.inv, 'bonehelmet', 1); assert.deepEqual([...again.S.on], ['bonehelmet']); again.done();
  } finally { done(); }
});
test('on Friendly the cards say nothing of blows; once it is changed on the settings page they do', { skip }, async () => { let how = 'friendly'; const { G, S, done } = await straw(); try { G.scare = () => how; S.step(0.1); assert.equal(ITEMS.bonechest.does, ARMOUR.pieces.bonechest.plain); how = 'scary'; S.step(0.1); assert.equal(ITEMS.bonechest.does, ARMOUR.pieces.bonechest.says); } finally { done(); } });
test('danger.js asks what is left of an animal\'s blow', () => { assert.match(readFileSync(new URL('../src/danger.js', import.meta.url), 'utf8'), /n \*= G\.of\.armour\?\.takes\(who\) \?\? 1/); });
test('how far out the clothes may be under a plate is read off its table, between its places, and not outside of it', { skip }, async () => {
  const { roomAt } = await import('../src/armourfit.js?v=1'), T = { a: [0, 0, 0], b: [0, 1, 0], rows: 2, dome: 0, cols: 4, d: [100, 100, 100, 100, 300, 300, 300, 300], s: '99999999' }; assert.ok(Math.abs(roomAt(T, 0.05, 0.5, 0)[0] - 0.2) < 1e-6); assert.ok(Math.abs(roomAt(T, 0.05, 0.5, 0)[2] - 0.05) < 1e-6); assert.equal(roomAt(T, 0.05, 1.2, 0), null); assert.equal(roomAt(T, 0.05, -0.1, 0), null);
});
