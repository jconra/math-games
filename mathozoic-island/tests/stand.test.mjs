// Where you stand at a boulder (src/stand.js): clear of all of it, on your feet, the axe's edge at its face, whatever side you come from; at every one of the island's own round the lab.
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { standAt, contact, CLEAR } from '../src/stand.js'; import { stoneAt } from '../src/bite.js'; import { standFor, BITE, WAYS } from '../../labs/holo-ui/swing.js?v=3';
import { inside, BODY } from '../../labs/dino/walk.js?v=6'; import { shapes, stoneSteps, footOf } from '../../labs/dino/rock.js?v=3'; import { drain } from '../../labs/dino/steps.js?v=2';
import { loadLand } from '../../labs/ecosystem-rt/island.js?v=34'; import { inClearing, LANDING } from '../../labs/dino/clearing.js?v=2'; import { RULES } from '../src/rules.js';
const flat = () => 0, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// where the edge is at the bite, for one who stands at spot
const edge = ([x, z, yaw]) => { const [ex, ez] = BITE.edge, s = Math.sin(yaw), c = Math.cos(yaw); return [x + ex * c + ez * s, z - ex * s + ez * c]; };

test('at a great round boulder: outside it, and the edge meets its face', () => {
  const R = 2.4; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, from = [Math.sin(a) * 3.6, Math.cos(a) * 3.6], T = standAt({ x: 0, z: 0, face: (b, y) => (y < 1.6 ? R : 0), high: 1.6, foot: flat, clear: (x, z) => Math.hypot(x, z) > R + BODY, from, view: a + Math.PI }); assert.ok(T, 'a place');
    const [x, z] = T.spot, [ex, ez] = edge(T.spot); assert.ok(Math.hypot(x, z) > R + CLEAR, 'clear of it'); assert.ok(Math.abs(Math.hypot(ex, ez) - R) < 0.06, 'the edge is at its face: ' + (Math.hypot(ex, ez) - R)); assert.ok(Math.hypot(x - from[0], z - from[1]) < 3.6, 'and not a long way round'); assert.ok(T.high >= 0.4 - 1e-9 && T.high <= 1.2 + 1e-9); }
});
test('the bearing it gives is the one the swing itself stands by (grip.js spot)', () => {
  const T = standAt({ x: 5, z: -3, face: () => 1.5, high: 1.2, foot: flat, clear: () => true, from: [5, -6], view: 0 }), [sx, sz] = standFor(T.radius), far = Math.hypot(sx, sz), yaw = T.b + Math.PI - Math.atan2(sx, sz);
  assert.ok(Math.hypot(T.x + Math.sin(T.b) * far - T.spot[0], T.z + Math.cos(T.b) * far - T.spot[1]) < 1e-9); assert.ok(Math.abs(wrap(yaw - T.spot[2])) < 1e-9); assert.ok(Math.abs(wrap(contact(yaw) - T.side)) < 1e-9);
});
test('the first blow is not kept waiting: with a place close by asked for, no long walk for a better view', () => {
  let longer = 0; for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, from = [Math.sin(a) * 2.6, Math.cos(a) * 2.6], ask = (o) => { const T = standAt({ x: 0, z: 0, face: () => 1.6, high: 1.2, foot: flat, clear: (x, z) => Math.hypot(x, z) > 1.6 + BODY, from, view: a + Math.PI, way: WAYS.pick, ...o }); return Math.hypot(T.spot[0] - from[0], T.spot[1] - from[1]); }; const near = ask({ close: 1.1 }), far = ask({}); assert.ok(near < 1.5, 'walked ' + near); assert.ok(near <= far + 1e-9); if (far > near + 0.2) longer++; }
  assert.ok(longer > 12, 'and without it the walk is longer: ' + longer);
});
test('nobody can stand anywhere: it says so', () => assert.equal(standAt({ x: 0, z: 0, face: () => 1, high: 1, foot: flat, clear: () => false, from: [0, 2] }), null));

test('the island\'s own: at each boulder near the lab that can be split there is such a place, from any side', async () => {
  const L = inClearing(await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url))), { ...LANDING[0], r: 12.5 }), all = drain(stoneSteps(L)).map((s) => ({ ...s, f: footOf(s, L) })), foot = (x, z) => L.heightAt(x, z); let tries = 0, none = 0;
  for (const s of all.filter((q) => Math.hypot(q.x - LANDING[0].x, q.z - LANDING[0].z) < 200 && q.size >= RULES.stone.least && q.size <= RULES.stone.most)) {
    const near = all.filter((q) => Math.hypot(q.x - s.x, q.z - s.z) < 14).map((q) => q.f), clear = (x, z) => !near.some((q) => inside(q, x, z, BODY + 0.02)[0] > 0) && Math.abs(foot(x, z) - foot(s.f.x, s.f.z)) < 0.9 + 0.3 * s.f.r;
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, d = s.f.r + s.f.half + 1, T = standAt({ x: s.x, z: s.z, face: (b, y) => stoneAt(shapes, s, b, y), high: s.f.height, foot, clear, from: [s.f.x + Math.sin(a) * d, s.f.z + Math.cos(a) * d], view: a + Math.PI }); tries++; if (!T) { none++; continue; }
      const [x, z] = T.spot, g = foot(x, z), b = Math.atan2(x - s.x, z - s.z); assert.ok(clear(x, z)); for (const h of [0.3, 0.9, 1.4]) assert.ok(Math.hypot(x - s.x, z - s.z) - stoneAt(shapes, s, b, g + h) > 0.2, s.n + ' stands in the stone'); }
  }
  assert.ok(tries > 200, tries + ' tries'); assert.ok(none / tries < 0.03, none + ' of ' + tries + ' with no place (shut in by another stone)');
});
