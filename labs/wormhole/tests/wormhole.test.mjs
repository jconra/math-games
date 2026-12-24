// The Wormhole Lab's rules: the plan against the ball (what comes through whole, what is cut), the ball's own rule for a
// point and for a box, and the walk (node --test labs/wormhole/tests/*.test.mjs; nothing here needs three.js or a screen)
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, FOOT, inFoot, kept, radiusAt, sideOf, floorShare, roomOf, whole, walkAt, walkTimes } from '../plan.js';
import { building, clashes, crowded, boxOf } from '../building.js';
import { MODELS, FOOT_OF, GLOW } from '../things.js';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { boxData, sides, thinProfile, TOL } from '../shapes.js';
import { SCREENS, STENCILS, SIGNS } from '../words.js';
import { ROOMS, seen, lightsOn, roomAt } from '../see.js';
const S = PLAN.sphere;

test('the control room and the machine room are wholly inside the ball, with half a metre to spare', () => {
  assert.ok(whole(S, roomOf('control'), 0.5)); assert.ok(whole(S, roomOf('machine'), 0.5));
});
test('the rooms round them are cut: some of each floor comes through, never all of it', () => {
  for (const id of ['conf', 'fab', 'cap', 'pump', 'store']) { const f = floorShare(S, roomOf(id)); assert.ok(f > 0.1 && f < 0.95, id + ' ' + f); }
  assert.ok(floorShare(S, roomOf('conf')) < 0.3, 'only a sliver of the conference room');
});
test('out of the control room\'s door the hallway stops a couple of steps away and its far wall is gone', () => {
  const door = PLAN.doors.find((d) => d[3] === 'control'), edge = radiusAt(S, 0) + S.z, steps = edge - door[1];
  assert.ok(steps > 1 && steps < 3.5, 'floor outside the door: ' + steps);
  for (let y = 0; y <= 3; y += 0.25) for (let x = -3; x <= 3; x += 0.5) assert.ok(!kept(S, x, y, PLAN.hall.outer.z[1] - 0.25), 'the far wall at ' + x + ',' + y);
});
test('the ball goes through the conference table and a chair or two; the rest was left behind', () => {
  const conf = building().rooms.find((r) => r.id === 'conf').pieces, side = (p, w, d, h) => sideOf(S, p.cell[0] - w, 0, p.cell[1] - d, p.cell[0] + w, h, p.cell[1] + d);
  // (the table's end stands well inside the ball, its other end well outside)
  const ends = conf.filter((p) => p.piece === 'table').map((p) => p.cell[1]), near = Math.max(...ends) + 0.95, far = Math.min(...ends) - 0.95; assert.ok(kept(S, 0.45, 0.75, near - 0.6) && !kept(S, 0, 0.75, far + 3), `from ${near} to ${far}`);
  const tables = conf.filter((p) => p.piece === 'table').map((p) => side(p, 0.4, 0.95, 0.75)); assert.ok(tables.filter((q) => q === 0).length === 2 && tables.filter((q) => q === -1).length === 4, tables.join());
  const chairs = conf.filter((p) => p.piece === 'chair' && p.variant === 'desk').map((p) => side(p, 0.25, 0.25, 0.9)); assert.equal(chairs.filter((q) => q === 0).length, 2, chairs.join()); assert.ok(chairs.filter((q) => q === -1).length >= 6);
});
test('a point is kept inside the ball, dropped outside it', () => {
  assert.ok(kept(S, S.x, S.y, S.z)); assert.ok(kept(S, S.r - 0.001, S.y, 0)); assert.ok(!kept(S, S.r + 0.001, S.y, 0)); assert.ok(!kept(S, 0, S.y + S.r + 0.001, 0));
  assert.ok(Math.abs(radiusAt(S, S.y) - S.r) < 1e-9); assert.equal(radiusAt(S, S.y + S.r + 1), 0);
});
test('a box is inside, outside or cut exactly when its points say so', () => {
  let seed = 7; const R = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }; const count = { 1: 0, '-1': 0, 0: 0 };
  for (let i = 0; i < 4000; i++) {
    const B = [R(-18, 18), R(-7, 8), R(-18, 18)], D = [R(0.05, 4), R(0.05, 4), R(0.05, 4)], s = sideOf(S, ...B, B[0] + D[0], B[1] + D[1], B[2] + D[2]); count[s]++;
    let yes = 0, no = 0; for (let k = 0; k < 125; k++) { const p = [k % 5, Math.floor(k / 5) % 5, Math.floor(k / 25)].map((q, j) => B[j] + D[j] * q / 4); if (kept(S, ...p)) yes++; else no++; }
    if (s === 1) assert.equal(no, 0); if (s === -1) assert.equal(yes, 0); if (yes && no) assert.equal(s, 0);
  }
  for (const k in count) assert.ok(count[k] > 100, 'some of each: ' + JSON.stringify(count));
});
test('every door stands in a wall its two rooms share, and the doors and the window do not overlap', () => {
  for (const [x, z, o, a, b] of PLAN.doors) {
    const r = roomOf(a) || roomOf(b); if (o === 'h') { assert.ok(r.z.includes(z), a); assert.ok(x - 0.7 > r.x[0] && x + 0.7 < r.x[1]); } else { assert.ok(r.x.includes(x), a); assert.ok(z - 0.7 > r.z[0] && z + 0.7 < r.z[1]); }
    assert.ok([a, b].includes('hall'));
  }
  assert.equal(PLAN.doors.filter((d) => d[3] === 'control' || d[4] === 'control').length, 1, 'the control room has the one door');
});
test('the rooms tile the block inside the hallway without overlapping, and all stand on the footprint', () => {
  const R = PLAN.rooms; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) assert.ok(R[i].x[1] <= R[j].x[0] || R[j].x[1] <= R[i].x[0] || R[i].z[1] <= R[j].z[0] || R[j].z[1] <= R[i].z[0], R[i].id + ' / ' + R[j].id);
  for (const r of R) for (const x of r.x) for (const z of r.z) assert.ok(inFoot(x, z), r.id); assert.equal(FOOT.length, 2);
});
test('every piece of the building is one of the lab\'s zones, placed on the half metre, turned a quarter at a time', () => {
  const B = building(), ids = B.rooms.map((r) => r.id); for (const id of ['machine', 'control', 'conf', 'fab', 'cap', 'pump', 'store', 'closet', 'hall', 'ceil:machine', 'ceil:hall', 'roof', 'top', 'skin', 'under']) assert.ok(ids.includes(id), id);
  for (const r of B.rooms) for (const p of r.pieces) { assert.ok(p.cell.every((v) => Number.isInteger(v * 2)), p.piece); assert.ok([0, 1, 2, 3].includes(p.turn), p.piece + ' ' + p.turn); }
  assert.equal(B.rooms.flatMap((r) => r.pieces).filter((p) => p.piece === 'wall' && p.variant === 'door').length, PLAN.doors.length);
const all = B.rooms.flatMap((r) => r.pieces); assert.deepEqual(all.filter((p) => p.piece === 'wormhole').map((p) => p.variant), ['column'], 'the one machine, the column');
  const top = B.rooms.find((r) => r.id === 'top').pieces.map((p) => p.variant); for (const v of ['tank', 'mast', 'hut']) assert.ok(top.some((q) => q.startsWith(v)), v + ' on the roof: ' + top);
});
test('the walk: conference room, hallway, control room window, out of the door; no jumps; never through a wall', () => {
  for (const after of [false, true]) {
    const T = walkTimes(after); let was = null; const seen = [];
    for (let t = 0; t <= T.end; t += 0.05) {
      const p = walkAt(t, after); if (seen.at(-1) !== p.stage) seen.push(p.stage);
      if (was) assert.ok(Math.hypot(p.pos[0] - was[0], p.pos[2] - was[2]) < 0.16, 'a jump at ' + t); was = p.pos; assert.ok(p.pos.every(Number.isFinite) && Number.isFinite(p.yaw));
      const [x, , z] = p.pos, H = PLAN.hall, inHall = x > H.outer.x[0] && x < H.outer.x[1] && z > H.outer.z[0] && z < H.outer.z[1] && !(x > H.inner.x[0] && x < H.inner.x[1] && z > H.inner.z[0] && z < H.inner.z[1]);
      assert.ok(inHall || PLAN.rooms.some((r) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]) || PLAN.doors.some((d) => Math.hypot(d[0] - x, d[1] - z) < 0.6) || (after && z > 14), `${after} ${t.toFixed(1)} at ${x.toFixed(1)},${z.toFixed(1)}`);
    }
    assert.deepEqual(seen.slice(0, 3), ['the conference room', 'the hallway', 'the control room']); assert.ok(seen.includes('at the window') && seen.includes('out of the door'));
  }
  const p = walkAt(walkTimes(true).window + 1, true); assert.ok(p.pos[2] > PLAN.window.z + 1 && p.pos[2] < PLAN.window.z + 2, 'standing at the window'); assert.ok(Math.abs(p.yaw) < 1e-6);
});
test('the walk is smooth: from one frame to the next the head never snaps round, up or down', () => {
  for (const after of [false, true]) {
    const T = walkTimes(after); let a = walkAt(0, after);
    for (let t = 1 / 60; t <= T.end; t += 1 / 60) { const b = walkAt(t, after); let dy = Math.abs(b.yaw - a.yaw) % (2 * Math.PI); dy = Math.min(dy, 2 * Math.PI - dy);
      assert.ok(dy < 0.06, `yaw ${dy.toFixed(3)} at ${t.toFixed(2)}`); assert.ok(Math.abs(b.pitch - a.pitch) < 0.004, 'pitch at ' + t.toFixed(2)); assert.ok(Math.abs(b.pos[1] - a.pos[1]) < 0.004, 'height at ' + t.toFixed(2)); a = b; }
  }
});
test('nothing hung on a wall stands in a post, a rib or a locker front', () => {
  for (const r of building().rooms) assert.deepEqual(clashes(r.pieces).map(([w, h]) => `${r.id}: ${h.piece} at ${h.cell} in a ${w.piece} ${w.variant}`), []);
  // (and the rule does see one when it is there)
  assert.equal(clashes([{ piece: 'wall', cell: [2, 9], turn: 3, variant: 'plain' }, { piece: 'screen', cell: [2, 9], turn: 3 }]).length, 1);
});
// (a room as the plan has it, the hallway being a ring)
const planRoom = (id) => PLAN.rooms.find((r) => r.id === id) || (id === 'hall' ? PLAN.hall : null), stood = () => building().rooms.filter((r) => planRoom(r.id)), here = (id) => building().rooms.find((r) => r.id === id).pieces;
test('everything in the rooms stands clear: on the floor or on a table, not in a wall, a rib, a doorway or another thing', () => {
  assert.equal(stood().length, 9); for (const r of stood()) assert.deepEqual(crowded(planRoom(r.id), r.pieces), [], r.id);
  // (every free thing has its size known, or it could stand anywhere unseen)
  const free = stood().flatMap((r) => r.pieces).filter((p) => /^(maker|crate|cabinet|table|desk|chair|bench|pallet|planter|dispenser|lab(Thing|Bench|Stand|Shelf|Pump|Cap|Console|Screen)$)/.test(p.piece)); assert.ok(free.length > 120, '' + free.length); for (const p of free) assert.ok(boxOf(p), p.piece + ' ' + p.variant);
  // (and the rule does see each fault when it is there)
  const fab = here('fab'), R = planRoom('fab'), T = (piece, x, z, variant, up = 0) => ({ piece, cell: [x, z], turn: 0, variant, off: [0, up, 0] }), said = (p) => crowded(R, [...fab, p]).join('; ');
  assert.match(said(T('makerFab', -13.5, 1.5, 'Fabricator')), /in a wall/); assert.match(said(T('crate', -10, -5.5, 'small')), /in the rib/); assert.match(said(T('crate', -7.5, -0.5, 'small')), /stands in/); assert.match(said(T('labThing', -11.5, 0.5, 'mug', 0.76)), /in the air/); assert.match(said(T('labThing', -9.95, 3, 'clipboard 45', 0.76)), /over an edge/); assert.match(said(T('crate', -13.2, 0, 'small')), /way of the door/);
});
test('the maker\'s own fabricators and all seven pieces of his lab equipment are in the fabricator lab, at sizes that sit together', () => {
  const fab = here('fab'), all = building().rooms.flatMap((r) => r.pieces), size = (k) => { const f = FOOT_OF[k]; return [f[1] - f[0], f[3] - f[2], f[5] - f[4]]; };
  assert.equal(fab.filter((p) => p.piece === 'makerFab').length, 2); assert.equal(fab.filter((p) => p.piece === 'makerLarge').length, 1);
  assert.deepEqual(fab.filter((p) => p.piece === 'makerLab').map((p) => p.variant.split(' ')[0]).sort(), Object.keys(MODELS.makerLab.kinds).sort()); assert.equal(Object.keys(MODELS.makerLab.kinds).length, 7);
  assert.ok(!all.some((p) => p.piece === 'labFab') && !readFileSync(new URL('../parts.js', import.meta.url), 'utf8').includes('labFab'), 'the fabricators made in code are gone');
  const s = size('makerFab:Fabricator'), L = size('makerLarge:LargeFabricator'); assert.ok(L[0] * L[1] * L[2] > 20 * s[0] * s[1] * s[2] && L[2] > 2.2 && L[2] < planRoom('fab').h - 0.35, 'the large one much larger, and under the ceiling'); assert.equal(boxOf(fab.find((p) => p.piece === 'makerLarge'))[4], 0, 'the large one on the floor');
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
test('ten kinds of small lab things, on the tables of the fabricator lab, the control room and the conference room', () => {
  const src = readFileSync(new URL('../small.js', import.meta.url), 'utf8'), kinds = Object.keys(FOOT_OF).filter((k) => k.startsWith('labThing:')).map((k) => k.slice(9)), of = (id) => here(id).filter((p) => p.piece === 'labThing').map((p) => p.variant.split(' ')[0]);
  assert.equal(kinds.length, 10); for (const k of kinds) { assert.match(src, new RegExp('^  ' + k + '\\(p\\)', 'm')); assert.ok(stood().some((r) => of(r.id).includes(k)), k + ' is used'); } for (const id of ['fab', 'control', 'conf']) assert.ok(of(id).length >= 5, id + ': ' + of(id));
});
test('our own cabinets, shelves, boxes and cases all stayed, and there are more of them', () => {
  const n = (re) => stood().flatMap((r) => r.pieces).filter((p) => re.test(p.piece)).length; assert.ok(n(/^cabinet$/) > 8 + 6 && n(/^labShelf$/) > 1 + 2 && n(/^(crate|pallet)$/) > 9 + 8 && n(/^bench$/) >= 1, [n(/^cabinet$/), n(/^labShelf$/), n(/^(crate|pallet)$/)].join());
});
test('his screens and lamps go dark with the power', () => { assert.ok(GLOW.on > 1 && GLOW.off < GLOW.on / 100); });
test('no module is loaded twice: each is asked for by one address everywhere, with a version', () => {
  const dir = new URL('../', import.meta.url), asked = {}; for (const f of readdirSync(dir).filter((q) => /\.(js|html)$/.test(q))) for (const [, m, v] of readFileSync(new URL(f, dir), 'utf8').matchAll(/(?:from |import |src=)['"](?:\.\/)?([\w-]+\.js)(\?v=\d+)?['"]/g)) (asked[m] ||= new Set()).add(v || 'none');
  assert.ok(Object.keys(asked).length > 12); for (const [m, v] of Object.entries(asked)) assert.ok(v.size === 1 && !v.has('none'), m + ': ' + [...v]);
});
test('no space station\'s words on the lab\'s screens and signs, and every room has its sign', () => {
  const said = (JSON.stringify(SCREENS) + JSON.stringify(STENCILS.map(([, w]) => w)) + JSON.stringify(building().rooms.flatMap((r) => r.pieces).filter((p) => p.piece === 'labSign').map((p) => p.variant))).toUpperCase();
  for (const w of ['LIFE SUPPORT', 'AIRLOCK', 'DOCK', 'HULL', 'ORBIT', 'SHIP', 'STATION', 'CREW', 'CARGO', 'HANGAR', 'BRIDGE', 'DECK', 'GALLEY', 'DRONE', 'SECTOR', 'SPACE', 'KESTREL', 'O2', 'QUARTERS', 'FUEL', 'HAB']) assert.ok(!said.includes(w), w);
  for (const w of ['CONTROL ROOM', 'MACHINE ROOM', 'CONFERENCE', 'CAPACITORS', 'PUMP ROOM', 'FABRICATORS']) assert.ok(SIGNS.includes(w), w);
  // (every stencil on the kit's sheet is painted over, so none of its own is left to turn up on a crate)
  const kit = readFileSync(new URL('../../../pi-nebula/kit/tex.js', import.meta.url), 'utf8').match(/LABELS = \[([^\]]*)\]/)[1].match(/'[^']+'/g).map((w) => w.slice(1, -1)); assert.deepEqual(STENCILS.map(([k]) => k).sort(), kit.sort());
});
test('a light box is closed, all its faces look out, it is the size asked for, and it is 44 triangles', () => {
  for (const [size, r, n] of [[[1.2, 2, 0.3], 0.02, 44], [[0.1, 0.1, 0.05], 0.01, 12], [[1, 1, 1], 0.002, 12]]) {
    const at = [3, 1, -2], b = boxData(size, at, { r, cell: 9 }), P = (i) => b.p.slice(i * 3, i * 3 + 3); assert.equal(b.ix.length / 3, n); let vol = 0; const edge = new Map(), key = (i) => P(i).map((v) => Math.round(v * 1e5)).join();
    for (let k = 0; k < b.ix.length; k += 3) { const [A, B, C] = [0, 1, 2].map((q) => P(b.ix[k + q]).map((v, j) => v - at[j])); vol += (A[0] * (B[1] * C[2] - B[2] * C[1]) + A[1] * (B[2] * C[0] - B[0] * C[2]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6; for (let q = 0; q < 3; q++) { const e = key(b.ix[k + q]) + '|' + key(b.ix[k + (q + 1) % 3]); edge.set(e, (edge.get(e) || 0) + 1); } }
    for (const [e, c] of edge) { assert.equal(c, 1, e); assert.equal(edge.get(e.split('|').reverse().join('|')), 1, 'open at ' + e); }
    const full = size[0] * size[1] * size[2]; assert.ok(vol > full * 0.985 && vol <= full * 1.0001, vol + ' of ' + full);
    for (let a = 0; a < 3; a++) { const v = b.p.filter((_, i) => i % 3 === a); assert.ok(Math.abs(Math.max(...v) - at[a] - size[a] / 2) < 1e-9 && Math.abs(at[a] - Math.min(...v) - size[a] / 2) < 1e-9); }
  }
});
test('a lighter round is never further from the true one than allowed', () => {
  for (const r of [0.01, 0.05, 0.3, 2]) { const n = sides(r); assert.ok(n <= 64 && (n === 64 || n === 6 || r * (1 - Math.cos(Math.PI / n)) <= TOL + 1e-9), r + ': ' + n); }
  const ring = Array.from({ length: 48 }, (_, i) => [Math.cos(i * Math.PI / 24) * 0.1, Math.sin(i * Math.PI / 24) * 0.1]), t = thinProfile({ pts: ring, nrm: ring.map((p) => p.map((v) => v * 10)) }).pts; assert.ok(t.length < 24 && t.length > 5, '' + t.length);
  for (const p of ring) { const d = Math.min(...t.map((a, i) => { const b = t[(i + 1) % t.length], dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k); })); assert.ok(d <= TOL + 1e-9, 'off by ' + d); }
});
test('the power is out after the experiment unless its lights are asked for', () => { assert.equal(lightsOn(false), true); assert.equal(lightsOn(true), false); assert.equal(lightsOn(true, true), true); });
// a camera's view, 16 numbers by columns: from `e` toward `a`, 75 degrees high
const view = (e, a) => { const nm = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const z = nm(e.map((v, i) => v - a[i])), x = nm(cr([0, 1, 0], z)), y = cr(z, x), f = 1 / Math.tan(75 * Math.PI / 360), M = []; const R = [x, y, z].map((q) => [...q, -dt(q, e)]); const n = 0.05, r = 200, rows = [R[0].map((v) => v * f / 1.6), R[1].map((v) => v * f), [0, 1, 2, 3].map((i) => R[2][i] * (n + r) / (n - r) + (i === 3 ? 2 * n * r / (n - r) : 0)), R[2].map((v) => -v)];
  for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) M.push(rows[q][c]); return M; };
const look = (e, a, o = {}) => { const v = seen({ eye: { x: e[0], y: e[1], z: e[2] }, pm: view(e, a), ...o }); return { out: v.out, rooms: [...v.rooms].sort().join() }; };
test('only the rooms that can be seen are drawn', () => {
  const shut = () => true, all = [...ROOMS].sort().join(); assert.equal(roomAt(0, 8).id, 'control'); assert.equal(roomAt(0, 12).id, 'hall'); assert.equal(roomAt(0, 30), null);
  // before: from outside only the outside; indoors never the outside; the control room sees the machine room through its window
  assert.deepEqual(look([25, 20, 25], [0, 0, 0], { shut }), { out: true, rooms: '' }); assert.deepEqual(look([0, 1.65, 7.5], [0, 1.5, 0], { shut }), { out: false, rooms: 'control,machine' });
  assert.deepEqual(look([0, 1.65, 8], [0, 1.5, 12], { shut }), { out: false, rooms: 'control' }); assert.match(look([0, 1.65, 8], [0, 1.5, 12]).rooms, /control,hall/);
  // after: at the window with the door shut or behind her, nothing of the cut rooms or the island; out of the open door, all of it
  assert.deepEqual(look([0, 1.65, 7.5], [0, 1.5, 0], { ball: S, shut: (P) => [P.a, P.b].includes('machine') }), { out: false, rooms: 'control,machine' }); const o = look([0, 1.65, 8], [0, 1.5, 12], { ball: S }); assert.ok(o.out && o.rooms.includes('hall') && o.rooms.includes('fab'));
  // after, outside: every cut room, and the whole ones only when an open door shows them
  const c = look([25, 20, 25], [0, 0, 0], { ball: S, shut }); assert.ok(c.out && !/machine|control|closet/.test(c.rooms) && c.rooms.includes('cap,conf,fab,hall')); assert.match(look([0, 1.65, 13], [0, 1.5, 0], { ball: S }).rooms, /control/);
  assert.equal(look([25, 20, 25], [0, 0, 0], { ball: S, shut, roof: false }).rooms, all);
});
