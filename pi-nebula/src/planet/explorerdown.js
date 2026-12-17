// THE EXPLORER SET DOWN ON A WORLD WITH AIR (PETS 6 A; the game's maker, 2026-12-15: "If you have your own pet it can
// come with you (with the exception of going into vacuum)"): an exploring run's ship on the ground at its last place,
// its airstair down, its rooms walkable and the ground round it, as the Medic set down is on a rescue (src/planet/
// medicdown.js, which this follows piece for piece; that file is the Medic's and is left exactly as it is). Placed as
// landed (src/explore.js flies it down: where it stands is given). The game's own Explorer: its hull built by the kit's
// own layout code from its own room file (kit/rooms/ship-explorer-built.json, kit/ships/explorer-built.js, the pieces
// that change with a cabin inside swapped as the Ship Lab and the station swap them, its LAB.cabin.swap), its cabin the
// game's own (kit/ships/cabin-room.js, from its blueprint, as src/boarding.js builds it). Nothing of either is copied.
// ONLY ON A WORLD WITH AIR: the Explorer never sets down where there is none (src/explore.js), so its airlock is never
// worked here: with air its airstair comes down as it does in its hangar, and both of its airlock's doors open for
// whoever comes to them (src/boarding.js: its airlock's rule is for 'no air').
//
//   const X = await makeExplorerDown({ scene, renderer, camera, ground, sky, sunDir, stand, quality })
//       stand: { x, y, z, yaw } (its middle on the ground, its nose's turn)
//   X.group, X.M (its own frame in the world: x to port, y up from its ground line, z to the nose), X.inv, X.stand, X.env
//   X.addTo(walls)          its hull (its legs, its shut airstair), its cabin (finer, a person slimmer in it), and its
//                           airstair's treads once down, added to where a person can walk (src/walls.js)
//   X.update(dt, camera, eyes)   each frame: the planet's curve where it stands, the airstair, the cabin's doors
//   X.ramp(k)               its airstair coming down (1) or going up (0); X.rampT, X.wayT (0 up .. 1 down)
//   X.foot                  a Vector3: on the ground just past its airstair's foot, in its middle (the way in)
//   X.inside(p), X.footprint, X.places (src/aboardplan.js), X.bunk(id) (a bunk of its cabin in the world: { x, y, z,
//   heading, stand: [x, z] in its own frame, deck }), X.place(stand, { down }), X.stats, X.dispose()
//   (and, as the Medic set down has them, for the pieces that ask: X.air (true), X.lock (null), X.inLock() (false))
import * as THREE from 'three';
import { loadRoom, buildRoom, updateDoors, setDoors } from '../../kit/layout.js';
import { makeMaterials, U as KIT_U } from '../../kit/materials.js';
import * as EB from '../../kit/ships/explorer-built.js';
import { cabinMaterials } from '../../kit/ships/cabin-built.js';
import { buildCabinRoom } from '../../kit/ships/cabin-room.js';
import { liveTick, livePalette } from '../../kit/shipparts/cabin/live.js';
import { makeBeams } from '../../kit/beams.js';
import { onPlanet } from './podsdraw.js';
import { placesOf } from '../aboardplan.js';
import { FILL_UNIFORMS, insideLight } from './inside.js';
import { castsShadow } from './groundshadow.js';
import { MEDIC_BAKE } from './medicdown.js';
import { CABIN_WALLS, WAY_OPEN } from '../boarding.js';

const KIT = new URL('../../kit/', import.meta.url).href;
// its blueprint (src/boarding.js SHIPS: the explorer's), and how far past its airstair's last tread its way in is (m)
export const EXPLORER_DOWN = { bp: 'explorer-c-row', past: 0.7 };
const ONE = [null], FAR = new THREE.Vector3(1e6, 1e6, 1e6);
const fetchJSON = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error('the Explorer: no file at ' + url); return r.json(); });
const breath = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
const eachMaterial = (mats, fn) => { const seen = new Set(); for (const m of Object.values(mats)) if (m && m.isMaterial && !seen.has(m)) { seen.add(m); fn(m); } };

export async function makeExplorerDown({ scene, renderer = null, camera = null, ground, sky = null, sunDir = null, stand, quality = 'medium' }) {
  const t0 = performance.now();
  const M = new THREE.Matrix4().makeRotationY(stand.yaw).setPosition(stand.x, stand.y, stand.z), inv = M.clone().invert();
  const group = new THREE.Group(); group.name = 'planet:explorer'; group.matrixAutoUpdate = false; group.matrix.copy(M);
  // ── its hull: the kit's own build, its cabin's pieces swapped in ─────────────────────────────────────────────────
  const [room, bp] = await Promise.all([loadRoom(KIT + 'rooms/ship-explorer-built.json'), fetchJSON(KIT + 'ships/' + EXPLORER_DOWN.bp + '.blueprint.json')]);
  const space = await fetchJSON(new URL('../../assets/ships/' + bp.shell + '.space.json', import.meta.url).href);
  const swap = EB.LAB.cabin.swap;
  room.pieces = room.pieces.map((pl) => (swap[pl.piece]?.[pl.variant] ? { ...pl, variant: swap[pl.piece][pl.variant] } : pl));
  const hullMats = EB.grimeMaterials(makeMaterials());
  eachMaterial(hullMats, (m) => { if (m.isMeshStandardMaterial) onPlanet(m, { ground, sky, kind: 'explorer-' + m.name }); });
  eachMaterial(hullMats, (m) => castsShadow(m));
  await breath();
  let t = performance.now();
  const B = buildRoom(room, hullMats, { bake: MEDIC_BAKE });
  const hullMs = Math.round(performance.now() - t);
  group.add(B.group);
  // (its legs down: the build's own; its airstair up)
  const stair = B.doors.find((D) => D.piece === 'ebAirstair') || null;
  if (!stair) console.error('the Explorer set down: no airstair');
  const shade = sunDir && ground.shadows ? ground.shadows.add(B.group, { curved: true, test: (o) => o.castShadow }) : null;
  await breath();
  // ── its cabin, as the game builds it ─────────────────────────────────────────────────────────────────────────────
  t = performance.now();
  const cabinMats = cabinMaterials('light'); livePalette(cabinMats.live, 'vivid');
  const fill = FILL_UNIFORMS();
  eachMaterial(cabinMats, (m) => { if (m.isMeshStandardMaterial) insideLight(m, fill); });
  const C = buildCabinRoom(bp, { space, outer: EB.LAB.cabin.outer, look: 'light', mats: cabinMats });
  group.add(C.built.group);
  const beams = quality === 'low' ? null : makeBeams(C.parts.beams);
  if (beams) { beams.object.position.y = space.deck; group.add(beams.object); }
  const cabinMs = Math.round(performance.now() - t);
  scene.add(group);
  group.updateMatrixWorld(true);
  if (renderer && camera) { try { if (renderer.compileAsync) await renderer.compileAsync(group, camera); else renderer.compile(group, camera); } catch (e) { /* made on the first frame instead */ } }
  // ITS CABIN'S PICTURE OF ITSELF (as the Medic set down's: src/planet/medicdown.js)
  let env = null;
  if (renderer) {
    try {
      const big = [...bp.rooms].filter((r) => r.ceiling !== 'canopy').sort((a, b) => (b.rect[2] - b.rect[0]) * (b.rect[3] - b.rect[1]) - (a.rect[2] - a.rect[0]) * (a.rect[3] - a.rect[1]))[0];
      const rt = new THREE.WebGLCubeRenderTarget(64, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.05, 30, rt), put = [];
      cc.position.set((big.rect[0] + big.rect[2]) / 2, space.deck + 1.5, (big.rect[1] + big.rect[3]) / 2).applyMatrix4(M);
      let top = group;
      for (let o = group; o.parent; o = o.parent) { top = o.parent; for (const q of o.parent.children) if (q !== o && !q.isLight && q.visible) { q.visible = false; put.push([q, true]); } if (!o.parent.visible) { o.parent.visible = true; put.push([o.parent, false]); } }
      if (shade) shade.show(false);
      top.add(cc); cc.update(renderer, top); top.remove(cc);
      if (shade) shade.show(true);
      for (const [q, v] of put) q.visible = v;
      const pm = new THREE.PMREMGenerator(renderer); env = pm.fromCubemap(rt.texture).texture; rt.dispose(); pm.dispose();
    } catch (e) { console.warn('the Explorer set down: no picture of its cabin', e); env = null; }
  }

  // ── what a person meets of it (each in its own frame, stood where it is: walls.place) ──────────────────────────
  const geoOf = (g) => { const w = new THREE.BufferGeometry(); w.setAttribute('position', g.attributes.position.clone()); if (g.index) w.setIndex(g.index); return w; };
  const boxOf = (D) => { const box = new THREE.Box3(), b = new THREE.Box3(), m = new THREE.Matrix4(); for (const leaf of D.leaves) for (const im of leaf.meshes || []) { if (!im.geometry.boundingBox) im.geometry.computeBoundingBox(); box.union(b.copy(im.geometry.boundingBox).applyMatrix4(m.copy(leaf.M).multiply(leaf.base))); } return box; };
  const hull = { solid: [], up: [], doors: [] }, cabin = { solid: [], up: [], doors: [] };
  for (const z of B.zones) for (const k of ['solid', 'floor', 'glass']) { const g = z.merged[k]; if (!g) continue; const w = geoOf(g); hull.solid.push(w); if (k !== 'glass') hull.up.push(w); }
  // (its doors as they stand now: the airstair shut in its doorway until fully down; its legs, a box round each)
  for (const D of B.doors) {
    if (!['ebAirstair', 'ebGear'].includes(D.piece)) continue;
    const box = boxOf(D); if (!box.isEmpty()) hull.doors.push({ D, box });
  }
  const footprint = (() => { const f = [Infinity, Infinity, -Infinity, -Infinity], v = new THREE.Vector3(), put = (x, z) => { f[0] = Math.min(f[0], x); f[1] = Math.min(f[1], z); f[2] = Math.max(f[2], x); f[3] = Math.max(f[3], z); };
    for (const g of hull.solid) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (v.y < 2.0) put(v.x, v.z); } }
    for (const { D, box } of hull.doors) if (D.piece === 'ebGear' && box.min.y < 2.0) { put(box.min.x, box.min.z); put(box.max.x, box.max.z); }
    return f[0] < f[2] ? f : null; })();
  for (const z of C.built.zones) for (const k of ['solid', 'floor', 'glass']) { const g = z.merged[k]; if (!g) continue; const w = geoOf(g); cabin.solid.push(w); if (k !== 'glass') cabin.up.push(w); }
  for (const D of C.built.doors) { const box = boxOf(D); if (!box.isEmpty()) cabin.doors.push({ D, box }); }
  // (its airstair's treads as they lie all the way down: posed down a moment to take them, then put back as it stands;
  // walked as its leaves are, as in its hangar: src/boarding.js wayDown)
  const stairGeos = (() => {
    if (!stair) return [];
    const out = [], m = new THREE.Matrix4(), t1 = stair.t;
    ONE[0] = stair; setDoors(ONE, 1);
    for (const leaf of stair.leaves) for (const im of leaf.meshes || []) {
      if (/glass|glow|decal/.test(im.name)) continue;
      im.getMatrixAt(leaf.index, m); const w = geoOf(im.geometry); w.applyMatrix4(m); out.push(w);
    }
    ONE[0] = stair; setDoors(ONE, t1);
    return out;
  })();
  const stairBox = new THREE.Box3(); for (const g of stairGeos) { g.computeBoundingBox(); stairBox.union(g.boundingBox); }
  let walls = null;
  function addTo(W) {
    walls = W;
    W.add('explorer:hull', { solid: hull.solid, up: hull.up, doors: hull.doors, at: M });
    for (const d of W.doors) if (d.part === 'explorer:hull') { if (d.D.piece === 'ebAirstair') d.open = WAY_OPEN; else d.locked = true; }
    W.add('explorer:cabin', { solid: cabin.solid, up: cabin.up, doors: cabin.doors, voxel: CABIN_WALLS.voxel, r: CABIN_WALLS.r, at: M });
    // (felt walking once it is down; a way worked out ahead counts it down from the moment it starts down)
    if (stairGeos.length) W.add('explorer:stair', { solid: stairGeos, up: stairGeos, at: M, when: (pathing) => (pathing ? want === 1 : stair.t > WAY_OPEN) });
  }

  // ── each frame ────────────────────────────────────────────────────────────────────────────────────────────────
  let want = stair ? stair.t : 0, clock = 0;
  const _p = new THREE.Vector3();
  function update(dt, cam = camera, eyes = []) {
    clock += dt; KIT_U.time.value = clock; liveTick(clock);
    if (cam) { const dx = stand.x - cam.position.x, dz = stand.z - cam.position.z; group.matrix.copy(M); group.matrix.elements[13] -= (dx * dx + dz * dz) * ground.U.uCurve.value; group.matrixWorldNeedsUpdate = true; }
    // the airstair, slowly (the kit's heavy door: five seconds, gently at both ends)
    if (stair && stair.t !== want) { ONE[0] = stair; updateDoors(ONE, FAR, dt, want ? 'open' : 'shut'); }
    // the cabin's sliding doors (its airlock's two as well: with air they are doors like any other), for whoever is nearest
    for (const D of C.built.doors) {
      let best = FAR, bd = Infinity;
      for (const e of eyes) { _p.copy(e).applyMatrix4(inv); const d = _p.distanceToSquared(D.sense); if (d < bd) { bd = d; best = _p.clone(); } }
      ONE[0] = D; updateDoors(ONE, best, dt, 'auto');
    }
    if (beams) beams.update(clock);
  }
  function inside(p) {
    _p.copy(p).applyMatrix4(inv);
    if (_p.y < space.deck - 0.3 || _p.y > space.deck + 3) return false;
    return (bp.rooms || []).some((r) => _p.x >= r.rect[0] && _p.x <= r.rect[2] && _p.z >= r.rect[1] && _p.z <= r.rect[3]);
  }
  // (just past its airstair's foot, on its middle line, on the ground)
  const foot = new THREE.Vector3();
  const footAt = () => foot.set(stairBox.isEmpty() ? 4 : stairBox.max.x + EXPLORER_DOWN.past, 0, stairBox.isEmpty() ? 1.6 : (stairBox.min.z + stairBox.max.z) / 2).applyMatrix4(M);
  footAt();
  const places = placesOf(bp, { deck: space.deck, cockpitFloor: EB.COCKPIT.floor, jobs: ['pilot', 'sensor', 'engineer'] });
  function bunk(id) {
    const p = places.find((q) => q.id === id || q.item === id); if (!p) return null;
    return { x: p.x, y: p.y, z: p.z, heading: p.heading, stand: p.stand, deck: space.deck };
  }
  function place(st, { down = true } = {}) {
    stand = st;
    M.makeRotationY(st.yaw).setPosition(st.x, st.y, st.z); inv.copy(M).invert(); group.matrix.copy(M); group.matrixWorldNeedsUpdate = true;
    if (stair) { ONE[0] = stair; setDoors(ONE, down ? 1 : 0); }
    want = down ? 1 : 0; footAt();
    if (walls) { walls.place('explorer:hull', M); walls.place('explorer:cabin', M); walls.place('explorer:stair', M); }
  }
  const stats = { ms: Math.round(performance.now() - t0), hullMs, cabinMs, bake: Math.round(B.stats.bake?.ms || 0), tris: Math.round(B.stats.tris + C.built.stats.tris), draws: B.stats.draws + C.built.stats.draws + (beams ? 2 : 0) + (shade ? shade.count : 0), shadows: shade ? shade.count : 0 };
  return {
    group, M, inv, env, get stand() { return stand; }, foot, air: true, lock: null, bp, space, places, built: B, cabin: C, stats, addTo, update, inside, place, footprint, bunk,
    inLock: () => false, tread: null, stairLive: false,
    get rampT() { return stair ? stair.t : 0; }, get wayT() { return stair ? stair.t : 0; },
    ramp(k) { want = k ? 1 : 0; },
    dispose() {
      if (walls) { walls.drop('explorer:hull'); walls.drop('explorer:cabin'); walls.drop('explorer:stair'); }
      if (shade) shade.dispose();
      group.removeFromParent(); B.dispose(); C.built.dispose(); if (beams) beams.dispose();
      for (const g of [...hull.solid, ...cabin.solid, ...stairGeos]) g.dispose(); if (env) env.dispose();
      eachMaterial(hullMats, (m) => m.dispose()); eachMaterial(cabinMats, (m) => m.dispose());
    },
  };
}
