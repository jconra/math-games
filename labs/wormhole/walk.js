// WHERE A PERSON CAN WALK IN THE LAB, for Pi Nebula's own walking (pi-nebula/src/walls.js): before the experiment the whole
// building, after it only what the ball left: floors, walls and furniture END at the ball (clip.js). Worked out from the kit's
// built meshes, never from hand-placed boxes, so a room furnished anew is walked as it is drawn.
//   await walkShapes({ built, cutter, ball })   ball { r, x, y, z }, or null: the whole building
//     -> { part: what walls.add('lab', part) takes (in the plan's metres: stand it with walls.place), doors: the doors that still
//          work ([{ D, box, id }]), shade, fine: triangles that cast the lab's shadow (lab.js), the big things and the small, stats }
import * as THREE from 'three';
import { wallsAhead } from '../../pi-nebula/src/walls.js';
import { Voxels } from '../../pi-nebula/kit/bake.js';
import { floorsFrom } from './voxelwork.js?v=1';
import { PLAN, sideOf } from './plan.js?v=5';
import { MODEL_MATS, cutFace } from './models.js?v=2';
import { clipPart, faceOf, insideOf } from './clip.js?v=1';

// (what is under the floor and what stands on the roof nobody can reach; the roof is there for a camera)
const LEFT_OUT = new Set(['under', 'top']), SHADES = new Set(['skin', 'roof', 'front', 'top']);
const WALKED = new Set(['solid', 'floor', 'glass', ...MODEL_MATS]);
const soup = (a) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a instanceof Float32Array ? a : Float32Array.from(a), 3)); return g; };
const turn = () => new Promise((go) => setTimeout(go, 0));
export const doorId = (D) => (PLAN.doors.find((q) => q[0] === D.at[0] && q[1] === D.at[1]) || [])[3];
// a door's leaves, shut, as a box in the plan
const _m = new THREE.Matrix4(), _b = new THREE.Box3();
function boxOf(D) { const box = new THREE.Box3(); for (const leaf of D.leaves) for (const im of leaf.meshes) { im.geometry.boundingBox || im.geometry.computeBoundingBox(); box.union(_b.copy(im.geometry.boundingBox).applyMatrix4(_m.copy(leaf.M).multiply(leaf.base))); } return box; }
// (big: a thing that shades a room or the ground: a metre across one way, 40 cm another. The maker's models are finely made, so they are counted small)
const big = (q) => { if (q.model) return false; const d = [q.x1 - q.x0, q.y1 - q.y0, q.z1 - q.z0].sort((a, b) => b - a); return d[0] > 1 && d[1] > 0.4; };
const flat = (b) => [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z];
// (where the maker's models are solid: the map the shader asks, asked here: models.js cutFace)
function solidIn(q) {
  const D = cutFace(q.kind), inv = new THREE.Matrix4().makeRotationY(q.turn).scale(new THREE.Vector3(q.scale, q.scale, q.scale)).setPosition(...q.at).invert(), v = new THREE.Vector3(), A = D.tex.image.data, [w, h, d] = D.d;
  return (x, y, z) => { v.set(x, y, z).applyMatrix4(inv); const i = Math.round((v.x - D.o[0]) / D.s), j = Math.round((v.y - D.o[1]) / D.s), k = Math.round((v.z - D.o[2]) / D.s); return i >= 0 && j >= 0 && k >= 0 && i < w && j < h && k < d && A[(k * h + j) * w + i] < 128; };
}

export async function walkShapes({ built, cutter, ball = null }) {
  const t0 = performance.now(), solid = [], up = [], shade = [], fine = [], doors = [];
  if (!ball) {
    for (const M of cutter.meshes) { if (M.inside || !WALKED.has(M.m.name)) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', M.m.geometry.attributes.position); g.setIndex(M.wholeIx);
      if (SHADES.has(M.z.id) && M.m.name !== 'glass') shade.push(g); if (LEFT_OUT.has(M.z.id)) continue; solid.push(g); if (M.m.name !== 'glass') up.push(g); }
    for (const D of built.doors) doors.push({ D, box: boxOf(D), id: doorId(D) });
  } else {
    const S = ball, all = [], small = [], glass = [], roof = [], face = [], blocks = [], model = new Map(cutter.faces.map((q) => [q.part, q]));
    for (const M of cutter.meshes) {
      if (M.inside || !WALKED.has(M.m.name) || M.z.id === 'under') continue; const P = M.m.geometry.attributes.position.array, ix = M.wholeIx.array, own = M.m.name === 'glass' ? glass : LEFT_OUT.has(M.z.id) ? roof : null;
      for (const q of M.parts) {
        const s = sideOf(S, q.x0, q.y0, q.z0, q.x1, q.y1, q.z1); if (s < 0) continue; clipPart(S, P, ix, q.from, q.count, own || (big(q) ? all : small)); if (s > 0 || own === glass || M.m.name === 'floor') continue;
        // (what the ball went through, solid to a person: a box all of it, a wall's panel back to the wall's own line; anything else by its own shape)
        const box = [q.x0, q.y0, q.z0, q.x1, q.y1, q.z1]; if (Math.min(box[3] - box[0], box[4] - box[1], box[5] - box[2]) < 0.01) continue;
        if (q.model) { const f = model.get(q); if (f) blocks.push({ box: flat(f.box), has: solidIn(f) }); continue; }
        if (q.kind === 5 || q.kind === 7) { const ax = q.way < 2 ? 0 : 2; if (q.way % 2) box[ax + 3] += 0.24; else box[ax] -= 0.24; }
        blocks.push(q.kind === 3 || q.kind === 4 ? { box, has: insideOf(P, ix, q.from, q.count) } : { box });
      }
      await turn();
    }
    // the doors: one the ball left whole still works; one it cut stands as it stood, a thing like any other
    for (const D of built.doors) {
      const box = boxOf(D), s = sideOf(S, ...flat(box)); if (s > 0) { doors.push({ D, box, id: doorId(D) }); continue; } if (s < 0) continue;
      for (const leaf of D.leaves) for (const im of leaf.meshes) { if (!/solid|floor|glass/.test(im.name)) continue; const g = im.geometry, M = _m.copy(leaf.M).multiply(leaf.base), P = g.attributes.position.clone().applyMatrix4(M).array; clipPart(S, P, g.index.array, 0, g.index.count, all); }
    }
    faceOf(S, blocks, face);
    const A = soup(all), B = soup(small), F = soup(face); solid.push(A, B, F, soup(glass)); up.push(A, B); shade.push(A, F, soup(roof)); fine.push(B);
  }
  const tC = performance.now();
  // (A CAMERA'S LINE IS FELT BY A PART ONLY FROM INSIDE ITS VOXELS' BOX, walls.js: two corners far off, one deep under the ground and one
  // high over the roof, make that box reach round the lab, for a person outside with the lab between them and the camera)
  const B = new THREE.Box3(); for (const g of solid) { g.computeBoundingBox(); B.union(g.boundingBox); if (!ball) await turn(); /* (the whole lab's, made while somebody walks about outside) */ } const [a, b] = [B.min.clone().sub(new THREE.Vector3(12, 6, 12)), B.max.clone().add(new THREE.Vector3(12, 6, 12))], ends = soup([a, b].flatMap((v) => [...v.toArray(), ...v.toArray(), ...v.toArray()]));
  const [away, feet] = await Promise.all([voxelsAway([...solid, ends]), floorsOf(up)]), ahead = away || await wallsAhead({ zones: [...solid, ends].map((g, i) => ({ id: 'v' + i, merged: { glass: g } })) });
  const tris = (L) => L.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
  return { part: { solid, up, voxels: ahead.station, floors: feet, doors: doors.map(({ D, box }) => ({ D, box })) }, doors, shade, fine, stats: { clipMs: Math.round(tC - t0), voxelMs: Math.round(performance.now() - tC), tris: tris(solid), shade: tris(shade), fine: tris(fine), voxelMB: +(ahead.station.bytes / 1048576).toFixed(1) } };
}
// (the voxels and the floors made by a worker, voxelworker.js, let go when it has nothing more to make; null where there is none, or it fails: then they are made here)
let W = null, jobs = 0; const asked = new Map();
function ask(what) {
  if (typeof Worker === 'undefined') return Promise.resolve(null);
  return new Promise((go) => {
    const id = ++jobs, over = (out) => { if (!asked.delete(id)) return; if (!asked.size) { W?.terminate(); W = null; } go(out); }; asked.set(id, over);
    try {
      if (!W) { W = new Worker(new URL('./voxelworker.js?v=1', import.meta.url), { type: 'module' }); W.onmessage = ({ data }) => { if (data.trouble) console.warn('wormhole lab: ' + data.trouble); asked.get(data.id)?.(data.out || null); }; W.onerror = (e) => { e.preventDefault?.(); for (const f of [...asked.values()]) f(null); }; }
      W.postMessage({ id, ...what });
    } catch (e) { over(null); }
  });
}
const plain = (geos) => geos.map((g) => ({ p: g.attributes.position.array, ix: g.index ? g.index.array : null }));
async function voxelsAway(geos, size = 0.1) {
  const box = new THREE.Box3(); for (const g of geos) { if (!g.boundingBox) g.computeBoundingBox(); box.union(g.boundingBox); } const V = new Voxels(box, size), out = await ask({ what: { size, min: V.min.toArray(), n: [V.nx, V.ny, V.nz], lists: plain(geos) } });
  if (!out) return null; V.brick = out.brick; V.pool = out.pool; V.used = out.used; return { station: V };
}
// (the floors: made here, wallsAhead makes a set's floors from what it is given as floor)
async function floorsOf(up) { const out = await ask({ floors: plain(up) }); if (out) return floorsFrom(out); const zones = up.map((g, i) => ({ id: 'f' + i, merged: { solid: g } })); return (await wallsAhead({ zones }, { voxel: 1 })).F0; }
