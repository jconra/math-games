// What the fabricator lab promises: the maker's own models, their sizes, the ball through one of them and how it looks sliced
// (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PLAN, kept, sideOf, roomOf } from '../plan.js';
import { building } from '../building.js';
import { boxOf, sizeOf } from '../stands.js';
import { MODELS } from '../things.js';
const S = PLAN.sphere, here = (id) => building().rooms.find((r) => r.id === id).pieces, SIZE = (k) => { const [piece, variant] = k.split(':'); return sizeOf({ piece, variant }); };

test('the maker\'s own fabricators and all seven pieces of his lab equipment are in the fabricator lab, at sizes that sit together', () => {
  const fab = here('fab'), all = building().rooms.flatMap((r) => r.pieces), size = (k) => { const f = SIZE(k); return [f[1] - f[0], f[3] - f[2], f[5] - f[4]]; };
  assert.equal(fab.filter((p) => p.piece === 'makerFab').length, 2); assert.equal(fab.filter((p) => p.piece === 'makerLarge').length, 1);
  assert.deepEqual(fab.filter((p) => p.piece === 'makerLab').map((p) => p.variant.split(' ')[0]).sort(), Object.keys(MODELS.makerLab.kinds).sort()); assert.equal(Object.keys(MODELS.makerLab.kinds).length, 7);
  assert.ok(!all.some((p) => p.piece === 'labFab'), 'the fabricators made in code are gone');
  const s = size('makerFab:Fabricator'), L = size('makerLarge:LargeFabricator'); assert.ok(L[0] * L[1] * L[2] > 20 * s[0] * s[1] * s[2] && L[2] > 2.2 && L[2] < roomOf('fab').h - 0.35, 'the large one much larger, and under the ceiling'); assert.equal(boxOf(fab.find((p) => p.piece === 'makerLarge'))[4], 0, 'the large one on the floor');
  // (each small one stands on a stand of its own: the two together chest high beside a person of 1.75 m, or a little over)
  const stands = fab.filter((p) => p.piece === 'labStand').map(boxOf); assert.equal(stands.length, 2); for (const b of fab.filter((p) => p.piece === 'makerFab').map(boxOf)) { assert.ok(b[5] > 1.25 && b[5] < 1.5, 'its top at ' + b[5]); assert.ok(b[4] > 0.5 && stands.some((q) => Math.abs(q[5] - b[4]) < 0.006 && q[0] < b[0] && q[1] > b[1] && q[2] < b[2] && q[3] > b[3]), 'on its stand'); }
  // (the tall equipment about a person's height and on the floor; the small under 0.7 m and on a table)
  for (const p of fab.filter((q) => q.piece === 'makerLab')) { const h = size('makerLab:' + p.variant.split(' ')[0])[2], up = p.off?.[1] || 0; assert.ok(up ? h > 0.25 && h < 0.7 : h > 1.4 && h < 2, p.variant + ' ' + h); }
});
test('the ball goes through the middle of one of his fabricators and through its stand; the other and the large one come through whole', () => {
  const side = (p) => { const b = boxOf(p); return sideOf(S, b[0], b[4], b[2], b[1], b[5], b[3]); }, fab = here('fab'), F = fab.filter((p) => p.piece === 'makerFab');
  assert.deepEqual(F.map(side).sort(), [0, 1]); assert.equal(side(fab.find((p) => p.piece === 'makerLarge')), 1); const c = boxOf(F.find((p) => side(p) === 0)); let n = 0; for (let i = 0; i < 1000; i++) n += kept(S, c[0] + (c[1] - c[0]) * (i % 10 + 0.5) / 10, c[4] + (c[5] - c[4]) * (Math.floor(i / 10) % 10 + 0.5) / 10, c[2] + (c[3] - c[2]) * (Math.floor(i / 100) + 0.5) / 10); assert.ok(n > 300 && n < 700, n / 10 + '% of it kept'); assert.deepEqual(fab.filter((p) => p.piece === 'labStand').map(side).sort(), [0, 1]);
});
test('his models are light copies with every triangle, and where each is solid is known', () => {
  const at = (f) => new URL('../models/' + f, import.meta.url), files = readdirSync(at('')).sort(); assert.deepEqual(files, ['fabricator.glb', 'lab-equipment.glb', 'large-fabricator.glb', 'solid.bake']); assert.ok(files.reduce((s, f) => s + statSync(at(f)).size, 0) < 1.6e6, 'under 1.6 MB in all');
  const count = {}; for (const f of files.slice(0, 3)) { const b = readFileSync(at(f)), J = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); for (const n of J.nodes) if (n.mesh != null) count[n.name] = J.accessors[J.meshes[n.mesh].primitives[0].indices].count / 3; }
  assert.deepEqual(count, { Fabricator: 5600, LargeFabricator: 9695, Centrifuge: 1637, ComputerConsole: 423, Freezer: 714, Microscope: 2538, PipetteStation: 1425, RobotArm: 1730, SpecimenTank: 1829 });
  const B = gunzipSync(readFileSync(at('solid.bake'))), n = B.readUInt32LE(0), H = JSON.parse(B.subarray(4, 4 + n)); assert.deepEqual(Object.keys(H).sort(), Object.keys(count).sort());
  for (const [k, h] of Object.entries(H)) { const m = h.d[0] * h.d[1] * h.d[2]; let was = 0, solid = 0, edge = 0; for (let i = 0; i < m; i++) { was = (was + B[4 + n + h.off + i]) & 255; assert.ok(was <= 30); if (was < 15) { solid++; const x = i % h.d[0], y = Math.floor(i / h.d[0]) % h.d[1]; if (!x || !y || x === h.d[0] - 1 || y === h.d[1] - 1) edge++; } } assert.ok(solid / m > 0.05 && solid / m < 0.4, k + ' solid ' + solid / m); assert.equal(edge, 0, k + ' solid at the very edge of its box'); }
});
test('where the ball slices his models they are dark inside with a thin skin, and the slot under the Fabricator\'s bed is closed', () => {
  const src = readFileSync(new URL('../cut.js', import.meta.url), 'utf8'); assert.match(src, /bool hollow = \( 0\.5 - deep \) \* uDeep > uThick;/); assert.match(src, /if \( hollow \) outgoingLight = \$\{HOLLOW\}/);
  // (straight up through the slot, from the base to the bed: inside all the way, but for a point or two right on a surface)
  const B = gunzipSync(readFileSync(new URL('../models/solid.bake', import.meta.url))), n = B.readUInt32LE(0), h = JSON.parse(B.subarray(4, 4 + n)).Fabricator, [X, Y, Z] = h.d, d = new Uint8Array(X * Y * Z); let was = 0; for (let i = 0; i < d.length; i++) d[i] = was = (was + B[4 + n + h.off + i]) & 255;
  let open = 0, all = 0; for (const x of [40, 58, 80]) for (let z = 14; z < 62; z++) for (let y = 8; y < 26; y++) { all++; if (d[(z * Y + y) * X + x] > 15) open++; } assert.ok(open < all * 0.01, open + ' of ' + all + ' open');
});
