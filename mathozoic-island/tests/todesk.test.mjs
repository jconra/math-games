// ON FOOT THROUGH WHAT IS LEFT OF THE LAB: its real walls, floors, pipes and cables, built here as the page builds them (labs/wormhole), and the game's own walker let loose in them (stops.js), once the island is there. Every test of the
// message home had put you at the radio desk; whoever walked there was stopped by a pipe 30 cm high on one side of the machine and by a cable of 10 cm on the other. Left out where three.js is not on this machine (weaponsworld.mjs)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { normalize } from 'node:path';
import { world, there } from './weaponsworld.mjs'; import { HOME } from '../src/rules_home.js'; import { OUT } from '../src/stops.js';
const no = there ? false : 'no three.js here', S = 0.2, R = 0.28, PLAN_R = 12.5; let K = null;
async function lab() {
  if (K) return K; await world({ inv: [] });          // (its stand-in page)
  // (each file with the number the lab and the game ask for it with)
  const ROOT = new URL('../../', import.meta.url).pathname, N = new Map(); for (const d of ['labs/wormhole', 'mathozoic-island/src', 'pi-nebula/src', 'pi-nebula/kit']) for (const f of readdirSync(ROOT + d)) if (f.endsWith('.js')) for (const m of readFileSync(ROOT + d + '/' + f, 'utf8').matchAll(/['"](\.[^'"?]+\.js)(\?v=\d+)?['"]/g)) N.set(normalize(d + '/' + m[1]), m[2] || '');
  const I = (f) => import('../../' + f + (N.get(f) ?? '')), THREE = await import('three'); for (const f of ['lean', 'signs', 'parts']) await I(`labs/wormhole/${f}.js`);
  const { building } = await I('labs/wormhole/building.js'), { makeCutter, stampPieces } = await I('labs/wormhole/cut.js'), { walkShapes } = await I('labs/wormhole/walk.js'), { PLAN } = await I('labs/wormhole/plan.js'), { loadModels, modelMaterials } = await I('labs/wormhole/models.js'), { roomAt } = await I('labs/wormhole/see.js');
  const { buildRoom } = await I('pi-nebula/kit/layout.js'), { makeMaterials } = await I('pi-nebula/kit/materials.js'), { loadLight } = await I('labs/wormhole/light.js'), { makeWalls, BODY } = await I('pi-nebula/src/walls.js'), { makeWays } = await I('mathozoic-island/src/stops.js');
  await loadModels(); const plan = building(), M = makeMaterials(); stampPieces(plan.rooms); modelMaterials(M);
  const built = buildRoom({ name: plan.name, grid: plan.grid, rooms: plan.rooms }, M, { bake: { voxel: 0.1, rays: 4, shadows: false }, saved: await loadLight([]), compact: true, zoneMats: () => M }), cutter = makeCutter({ setOf: () => 'rooms', outdoors: ['out'] }); cutter.add(built, () => M); cutter.addModels(plan.rooms);
  const walls = makeWalls({ zones: [], doors: [] }, { ground: () => 0 }); walls.add('lab', (await walkShapes({ built, cutter, ball: { ...PLAN.sphere } })).part);
  // (the desk itself, as solid as home.js makes it)
  const D = HOME.desk; walls.add('radio desk', { solid: [new THREE.BoxGeometry(D.half[0] * 2, 1.15, D.half[1] * 2).translate(0, 0.575, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(D.turn).setPosition(D.at[0], 0, D.at[1]))], up: [] });
  const inBall = (x, z) => !!roomAt(x, z) && Math.hypot(x - PLAN.sphere.x, z - PLAN.sphere.z) < PLAN.sphere.r, land = { near: () => ({ trunks: [], animals: [], boulders: [] }), waterDepthAt: () => 0, heightAt: () => 0 };
  // (every place somebody gets to from here, in squares of 20 cm: 'x,z' -> the height they stand at; all within one room, `box`)
  const from = (ways, x, z, box) => { const seen = new Map(), q = [], push = (p) => { const k = Math.round(p.x / S) + ',' + Math.round(p.z / S); if (seen.has(k) || p.x < box[0] || p.x > box[1] || p.z < box[2] || p.z > box[3]) return; seen.set(k, p.y); q.push(p); }; push(new THREE.Vector3(x, 0, z)); while (q.length) { const p = q.shift(); for (let i = 0; i < 16; i++) { const c = p.clone(), a = i * Math.PI / 8; for (let k = 0; k < 5; k++) ways.move(c, Math.sin(a) * 0.05, Math.cos(a) * 0.05, R); push(c); } } return seen; };
  return (K = { THREE, walls, BODY, land, inBall, from, ways: makeWays({ walls, land: () => land, indoors: inBall }), asWas: makeWays({ walls, land: () => land }) });
}
const nearest = (seen, x, z) => { let d = 99; for (const k of seen.keys()) { const [a, b] = k.split(',').map((v) => v * S); d = Math.min(d, Math.hypot(a - x, b - z)); } return d; }, ROOM = [-6.4, 6.4, -5.9, 5.9];
test('in at the machine room\'s door and on foot to the radio desk, and your partner to their place beside it; with a step up asked as a bank is, nobody gets there', { skip: no }, async () => {
  const { from, ways, asWas } = await lab(), D = HOME.desk, s = Math.sin(D.turn), c = Math.cos(D.turn), stand = [D.at[0] + s * D.stand, D.at[1] + c * D.stand], mate = [D.at[0] + s * D.mate[1] + c * D.mate[0], D.at[1] + c * D.mate[1] - s * D.mate[0]], got = from(ways, 0, -5, ROOM), was = from(asWas, 0, -5, ROOM);
  assert.ok(nearest(got, ...stand) < 0.3, 'nobody gets nearer to the desk\'s place than ' + nearest(got, ...stand).toFixed(2) + ' m'); assert.ok(nearest(got, ...mate) < 0.3, 'the partner\'s place: ' + nearest(got, ...mate).toFixed(2) + ' m'); assert.ok(nearest(was, ...stand) > 2, 'the rule for a bank would do in here too');
  // (over the pipes: they are there still, and stepped onto)
  assert.ok([...got.values()].some((y) => y > 0.2 && y < 0.36), 'no pipe is walked over');
});
test('the way your partner leads: from outside, at either end of the hall behind the machine room, straight down it to the door', { skip: no }, async () => {
  const { THREE, ways } = await lab(), { waysIn } = await import('../src/homeplain.js' + readFileSync(new URL('../src/home.js', import.meta.url), 'utf8').match(/homeplain\.js(\?v=\d+)/)[1]); assert.ok(waysIn([-3, 12])[0].end[0] < 0 && waysIn([3, 12])[0].end[0] > 0 && waysIn([3, 12])[1].end[0] < 0, 'the nearer end first');
  for (const { end, by } of waysIn([5, 5])) { assert.ok(Math.hypot(...end) > PLAN_R + 1.5, 'its end is outside, clear of the lab\'s wall'); const c = new THREE.Vector3(end[0], 0, end[1]); let n = 0; for (; n < 900 && Math.hypot(by[0] - c.x, by[1] - c.z) > 0.3; n++) { const d = Math.hypot(by[0] - c.x, by[1] - c.z); ways.move(c, (by[0] - c.x) / d * 0.05, (by[1] - c.z) / d * 0.05, R); } assert.ok(n < 300, `from ${end}: stopped at ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`); assert.ok(Math.hypot(c.x - HOME.door.at[0], c.z - HOME.door.at[1]) < HOME.door.reach + 0.6, 'and the door is by them'); }
});
test('on the lab\'s own floor the game stops you nowhere the lab\'s own walls would not, but for a bar at the height of the eyes', { skip: no }, async () => {
  const { from, ways, walls, THREE } = await lab(), all = from(walls, 0, -5, ROOM), got = from(ways, 0, -5, ROOM); let lost = 0, bare = 0;
  for (const [k, y] of all) if (!got.has(k)) { lost++; const [x, z] = k.split(',').map((v) => v * S); if (![1.56, 1.7].some((h) => [[0, 0], [0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24], [0.17, 0.17], [-0.17, 0.17], [0.17, -0.17], [-0.17, -0.17]].some(([a, b]) => walls.solidAt(x + a, y + h, z + b)))) bare++; }
  assert.ok(all.size > 1500, 'the walls alone: ' + all.size); assert.ok(bare < all.size * 0.02, `${lost} of ${all.size} squares are not reached, ${bare} of them with nothing at the height of the eyes`);
});
test('and what is too high to step onto stays so, for a walker and for whoever looks for a way: a seat, a desk; a step onto the lab\'s floor from the ground outside is the land\'s', { skip: no }, async () => {
  const { BODY } = await lab(); assert.equal(OUT.indoors, BODY.stepUp); const { makeWays } = await import('../src/stops.js');
  const step = (h) => ({ floorAt: (x, z, top, drop) => { const f = z > 1 ? h : 0; return f <= top && f >= top - drop ? f : z > 1 && h > top ? null : 0; }, free: () => true, solidAt: () => false, move(p, dx, dz) { p.x += dx; p.z += dz; p.y = this.floorAt(p.x, p.z, p.y + 0.36, 9) ?? p.y; return Math.hypot(dx, dz); } }), land = { near: () => ({ trunks: [], animals: [], boulders: [] }), waterDepthAt: () => 0, heightAt: () => 0 };
  for (const [h, inside, may] of [[0.1, true, true], [0.3, true, true], [0.45, true, false], [0.65, true, false], [0.1, false, true], [0.45, false, false]]) { const W = makeWays({ walls: step(h), land: () => land, indoors: () => inside }); assert.equal(W.clear(0, 0, 0, 2, 0), may, `${h} m up, ${inside ? 'indoors' : 'outside'}`); }
});
test('the torn earth round the lab stays to be drawn however finely it is laid, coarser and finer again', { skip: no }, async () => {
  // (with the picture's quality going up by itself its list of normals kept the old, shorter length: the graphics card drew none of it from then on, and said so three times a frame)
  await world({ inv: [] }); const num = (f, what) => readFileSync(new URL('../../labs/wormhole/' + f, import.meta.url), 'utf8').match(new RegExp(what + '\\.js(\\?v=\\d+)'))[1], { makeFooting } = await import('../../labs/wormhole/footing.js' + num('lab.js', 'footing')), { DIALS } = await import('../../labs/wormhole/dials.js' + num('footing.js', 'dials')), { PLAN } = await import('../../labs/wormhole/plan.js' + num('lab.js', 'plan'));
  const F = makeFooting(), had = DIALS.labEdge.step, whole = () => [F.lip, F.earth, F.band].map((m) => { const A = m.geometry.attributes, n = A.position.count; for (const k in A) assert.equal(A[k].count, n, `${m.name}: ${k}`); assert.ok(A.normal && m.geometry.index.array.every((i) => i < n), m.name); return n; });
  DIALS.labEdge.set(0); F.lay({ ...PLAN.sphere }, (x, z) => 0.1 * Math.sin(x * 0.3) + 0.05 * z / 12); const rough = whole(); DIALS.labEdge.set(1); const fine = whole(); assert.ok(fine.every((n, i) => n > rough[i])); DIALS.labEdge.set(0); assert.deepEqual(whole(), rough); DIALS.labEdge.set(had);
});
