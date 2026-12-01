// THE MEDIC SET DOWN ON A PLANET, BESIDE THE WRECK, ITS RAMP DOWN (piece 3 of the rescue run, RESCUE_PLAN.md: "Down the
// ramp. You get up, walk back and down the Medic's ramp onto the ground"). Placed as landed (another piece flies it
// down: where it stands is given). The game's own Medic: its hull built by the kit's own layout code from its own room
// file (kit/rooms/ship-medic-built.json, kit/ships/medic-built.js, the pieces that change with a cabin inside swapped as
// the Ship Lab and the station swap them, its LAB.cabin.swap), and its cabin the game's own (kit/ships/cabin-room.js,
// from the blueprint the game's maker picked, as src/boarding.js builds it). Nothing of either is copied or changed.
//
//   const M = await makeMedicDown({ scene, renderer, camera, ground, sky, stand, quality, air })
//       stand: { x, y, z, yaw, side } (src/rescueplan.js medicStand: its middle on the ground, its nose's turn, which
//       ramp comes down: 'port' or 'starboard'); air: whether the world has air (its kind's: src/planet/kinds.js; below,
//       ON A WORLD WITH NO AIR); ground, sky: the planet's (src/planet/planet.js: its ground's shared
//       settings, its cloud sky if it has air), so its hull is lit as the planet's own things are; sunDir: toward the
//       planet's sun: its hull's shadow on the ground (src/planet/groundshadow.js; none given, none drawn)
//   M.group, M.M (its own frame in the world: x to port, y up from its ground line, z to the nose), M.inv, M.stand
//   M.env                   its cabin's own picture of itself (a person inside is lit by it: src/planet/inside.js)
//   M.addTo(walls)          what a person meets of it, added to where a person can walk (src/walls.js): its hull (its
//                           legs, its shut doors), its cabin (finer, a person slimmer in it, as boarding.js has it), and
//                           its ramp's treads once it is down; each made in its own frame and stood where it is (walls.place)
//   M.update(dt, camera, eyes, player)   each frame: the planet's curve where it stands, the ramp, the cabin's sliding
//                           doors for whoever is nearest each (eyes: feet in the world), its screens' clock; player: her
//                           feet (one of the eyes, or null: not on foot), walked off its stair's patch with no air (below)
//   M.ramp(k)               its way out open (1) or shut (0): its ramp on its way down or up; with no air, its airlock
//                           working (1) or its crew door kept shut (0). M.rampT (its ramp: 0 up .. 1 down); M.wayT (its
//                           way out: the ramp's t; with no air, 1 while its airlock works, else its crew door's t)
//   M.foot                  a Vector3: on the ground just past its way out's foot, in its middle (the way in): its ramp's,
//                           or with no air its crew door's stair's
//   M.air, M.lock           whether the world has air; its airlock (src/airlock.js: { A, outer, inner (its doors), rule,
//                           goal, count })
//   M.stairLive, M.onPatch(p), M.waitAt   with no air: its crew door's stair down and walkable; a point of the world
//                           on the patch it comes down on; where one coming to it while it is not down waits for it
//                           (just off that patch on its middle line: src/rescued.js)
//   M.inLock(p), M.tread    a point of the world in its airlock (its room or its doorway out: src/airlock.js lockHalf);
//                           with no air, its stair's lowest tread: { first (its height in the world), at (its nosing's
//                           middle, the world's), over(x, z) (a point of the world over its treads) } (src/stair.js
//                           treadReach; who goes up first, src/rescued.js), or null
//   M.footprint             what of its hull and legs stands below a head's height, [x0, z0, x1, z1] in its own frame
//                           (the walks to the pods go round it: src/rescue.js)
//   M.place(stand, { down })  put somewhere else (the game builds it ahead, unseen, and puts it where the Medic came down)
//   M.bp, M.space, M.places (src/aboard.js's: every seat and bed of its rooms), M.beds (src/rescueplan.js patientBeds),
//   M.order (src/rescueplan.js restOrder: the places the rescued take, in turn),
//   M.inside(p)             is a point (the world) inside its cabin's rooms
//   M.stats { ms, hullMs, cabinMs, tris, draws }, M.dispose()
import * as THREE from 'three';
import { loadRoom, buildRoom, updateDoors, setDoors } from '../../kit/layout.js';
import { makeMaterials, U as KIT_U } from '../../kit/materials.js';
import * as MD from '../../kit/ships/medic-built.js';
import { cabinMaterials } from '../../kit/ships/cabin-built.js';
import { buildCabinRoom } from '../../kit/ships/cabin-room.js';
import { liveTick, livePalette } from '../../kit/shipparts/cabin/live.js';
import { makeBeams } from '../../kit/beams.js';
import { onPlanet } from './podsdraw.js';
import { placesOf } from '../aboardplan.js';
import { MEDIC, patientBeds, restOrder, rampFelt } from '../rescueplan.js';
import { INSIDE_FILL, FILL_UNIFORMS, insideLight } from './inside.js';
import { castsShadow } from './groundshadow.js';
import { stairGeometry } from '../walls.js';
import { STAIR, stepOff, overTreads } from '../stair.js';
import { airlockPlan, airlockCount, makeAirlock, lockHalf } from '../airlock.js';

const KIT = new URL('../../kit/', import.meta.url).href;
// the hull's corners' darkness baked coarser than the Ship Lab's (it is made each time a planet is landed on: as the
// wreck's, src/planet/wreckship.js WRECK_BAKE)
export const MEDIC_BAKE = { voxel: 0.12, rays: 12 };
// INSIDE, THE STATION'S LIGHT: src/planet/inside.js (the cabin's materials, and the people in it)
export { INSIDE_FILL };

const ONE = [null], FAR = new THREE.Vector3(1e6, 1e6, 1e6);
const fetchJSON = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error('the Medic: no file at ' + url); return r.json(); });
const breath = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));

const eachMaterial = (mats, fn) => { const seen = new Set(); for (const m of Object.values(mats)) if (m && m.isMaterial && !seen.has(m)) { seen.add(m); fn(m); } };

// ON A WORLD WITH NO AIR (the game's maker, 2026-11-30: "do the ramps on the medic open on the moon? I feel like in that
// situation (in vacuum) the airlock would need to be used to keep it realistic"; and "I was actually thinking that the
// airlock would just be for use in space. Otherwise you can always use the ramps"): its ramps stay shut and its airlock
// is the way out and in: the crew door's stair comes down for whoever comes to it, as its airlock lets it (src/
// airlock.js: one door shut at all times), and is walked as it looks (src/stair.js); its foot is the way in (M.foot).
// It sets down with its crew door's side (port) toward the pods. On a world with air nothing changes: its ramp on the
// pods' side comes down, its crew door stays shut and locked (its airlock still keeps one door shut: its inner door
// opens for whoever is in it or near it aboard).
export async function makeMedicDown({ scene, renderer = null, camera = null, ground, sky = null, sunDir = null, stand, quality = 'medium', air = true }) {
  const t0 = performance.now();
  air = air !== false;
  if (!air) stand = { ...stand, side: 'port' };
  let side = stand.side === 'starboard' ? 'starboard' : 'port', sideSign = side === 'port' ? 1 : -1;
  const M = new THREE.Matrix4().makeRotationY(stand.yaw).setPosition(stand.x, stand.y, stand.z), inv = M.clone().invert();
  const group = new THREE.Group(); group.name = 'planet:medic'; group.matrixAutoUpdate = false; group.matrix.copy(M);
  // ── its hull: the kit's own build, its cabin's pieces swapped in ─────────────────────────────────────────────────
  const [room, bp] = await Promise.all([loadRoom(KIT + 'rooms/ship-medic-built.json'), fetchJSON(KIT + 'ships/' + MEDIC.bp + '.blueprint.json')]);
  const space = await fetchJSON(new URL('../../assets/ships/' + bp.shell + '.space.json', import.meta.url).href);
  const swap = MD.LAB.cabin.swap;
  room.pieces = room.pieces.map((pl) => (swap[pl.piece]?.[pl.variant] ? { ...pl, variant: swap[pl.piece][pl.variant] } : pl));
  const hullMats = MD.grimeMaterials(makeMaterials());
  // (lit as the planet's own things are: the sun and the sky's light from the ground's light picture where it stands,
  // the haze: as the pods are, src/planet/podsdraw.js onPlanet)
  eachMaterial(hullMats, (m) => { if (m.isMeshStandardMaterial) onPlanet(m, { ground, sky, kind: 'medic-' + m.name }); });
  // (its own spots of the picture marked, so no shadow is drawn over it, its own legs' or the pods': groundshadow.js)
  eachMaterial(hullMats, (m) => castsShadow(m));
  await breath();
  let t = performance.now();
  const B = buildRoom(room, hullMats, { bake: MEDIC_BAKE });
  const hullMs = Math.round(performance.now() - t);
  group.add(B.group);
  // the legs down (the build's own: its gear door shut is down), both ramps up, the starboard opening's cabinets away
  // (his blueprint has both ramps: "ramps": "both"), then this side's ramp down at once
  const rampOf = (s) => B.doors.find((D) => D.piece === 'mdRamp' && Math.sign(D.sense.x) === s);
  let ramp = rampOf(sideSign);
  MD.equipStep(B, false);
  if (ramp && air) { ONE[0] = ramp; setDoors(ONE, 1); }
  MD.rampFoot(B);
  // ITS SHADOW on the ground, as the wreck's and the pods' (src/planet/groundshadow.js): its hull, its legs and its
  // ramps once more, down the sun's rays (its place carries the planet's curve: update, below)
  const shade = sunDir && ground.shadows ? ground.shadows.add(B.group, { curved: true, test: (o) => o.castShadow }) : null;
  await breath();
  // ── its cabin, as the game builds it ─────────────────────────────────────────────────────────────────────────────
  t = performance.now();
  const cabinMats = cabinMaterials('light'); livePalette(cabinMats.live, 'vivid');
  const fill = FILL_UNIFORMS();
  eachMaterial(cabinMats, (m) => { if (m.isMeshStandardMaterial) insideLight(m, fill); });
  const C = buildCabinRoom(bp, { space, outer: MD.LAB.cabin.outer, look: 'light', mats: cabinMats });
  group.add(C.built.group);
  const beams = quality === 'low' ? null : makeBeams(C.parts.beams);
  if (beams) { beams.object.position.y = space.deck; group.add(beams.object); }
  const cabinMs = Math.round(performance.now() - t);
  scene.add(group);
  group.updateMatrixWorld(true);
  if (renderer && camera) { try { if (renderer.compileAsync) await renderer.compileAsync(group, camera); else renderer.compile(group, camera); } catch (e) { /* made on the first frame instead */ } }
  // ITS CABIN'S PICTURE OF ITSELF (as src/boarding.js cabinPicture makes the parked ship's): a cube picture from the middle
  // of its biggest room with nothing else of the scene in it (the planet, its sky), under the scene's own lights: what a
  // person inside it is lit by (src/planet/inside.js peopleLight: their shine in the cabin, as in the hangar)
  let env = null;
  if (renderer) {
    try {
      const big = [...bp.rooms].filter((r) => r.ceiling !== 'canopy').sort((a, b) => (b.rect[2] - b.rect[0]) * (b.rect[3] - b.rect[1]) - (a.rect[2] - a.rect[0]) * (a.rect[3] - a.rect[1]))[0];
      const rt = new THREE.WebGLCubeRenderTarget(64, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.05, 30, rt), put = [];
      cc.position.set((big.rect[0] + big.rect[2]) / 2, space.deck + 1.5, (big.rect[1] + big.rect[3]) / 2).applyMatrix4(M);
      // (everything beside it, and beside each thing it is in, put away for the picture; whatever holds it shown)
      let top = group;
      for (let o = group; o.parent; o = o.parent) { top = o.parent; for (const q of o.parent.children) if (q !== o && !q.isLight && q.visible) { q.visible = false; put.push([q, true]); } if (!o.parent.visible) { o.parent.visible = true; put.push([o.parent, false]); } }
      if (shade) shade.show(false);     // (its shadow is the ground's, not the cabin's)
      top.add(cc); cc.update(renderer, top); top.remove(cc);
      if (shade) shade.show(true);
      for (const [q, v] of put) q.visible = v;
      const pm = new THREE.PMREMGenerator(renderer); env = pm.fromCubemap(rt.texture).texture; rt.dispose(); pm.dispose();
    } catch (e) { console.warn('the Medic set down: no picture of its cabin', e); env = null; }
  }

  // ── what a person meets of it (each in its own frame, stood where it is: walls.place) ──────────────────────────
  const geoOf = (g) => { const w = new THREE.BufferGeometry(); w.setAttribute('position', g.attributes.position.clone()); if (g.index) w.setIndex(g.index); return w; };
  const boxOf = (D) => { const box = new THREE.Box3(), b = new THREE.Box3(), m = new THREE.Matrix4(); for (const leaf of D.leaves) for (const im of leaf.meshes || []) { if (!im.geometry.boundingBox) im.geometry.computeBoundingBox(); box.union(b.copy(im.geometry.boundingBox).applyMatrix4(m.copy(leaf.M).multiply(leaf.base))); } return box; };
  const hull = { solid: [], up: [], doors: [] }, cabin = { solid: [], up: [], doors: [] };
  for (const z of B.zones) for (const k of ['solid', 'floor', 'glass']) { const g = z.merged[k]; if (!g) continue; const w = geoOf(g); hull.solid.push(w); if (k !== 'glass') hull.up.push(w); }
  // (its doors as they stand now: the ramps (shut, standing in their openings, until fully down), the crew door (shut:
  // its stair is not climbed yet, BOARDING.md), its legs (a box round each, as the station's walls have them))
  const hullDoors = [];
  for (const D of B.doors) {
    if (!['mdRamp', 'mdCrewDoor', 'mdGear'].includes(D.piece)) continue;
    const box = boxOf(D); if (box.isEmpty()) continue;
    // (a ramp's box is the ramp standing up: taken while it is up, so the ramp down is never in its own way)
    if (D.piece === 'mdRamp' && D.t > 0) { const t0r = D.t; ONE[0] = D; setDoors(ONE, 0); box.copy(boxOf(D)); setDoors(ONE, t0r); MD.rampFoot(B); }
    hull.doors.push({ D, box }); hullDoors.push(D);
  }
  // (its footprint on the ground: what of its hull and its legs stands below a head's height, [x0, z0, x1, z1] in its
  // own frame: the walks to the pods go round it, src/rescue.js)
  const footprint = (() => { const f = [Infinity, Infinity, -Infinity, -Infinity], v = new THREE.Vector3(), put = (x, z) => { f[0] = Math.min(f[0], x); f[1] = Math.min(f[1], z); f[2] = Math.max(f[2], x); f[3] = Math.max(f[3], z); };
    for (const g of hull.solid) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (v.y < 2.0) put(v.x, v.z); } }
    for (const { D, box } of hull.doors) if (D.piece === 'mdGear' && box.min.y < 2.0) { put(box.min.x, box.min.z); put(box.max.x, box.max.z); }
    return f[0] < f[2] ? f : null; })();
  for (const z of C.built.zones) for (const k of ['solid', 'floor', 'glass']) { const g = z.merged[k]; if (!g) continue; const w = geoOf(g); cabin.solid.push(w); if (k !== 'glass') cabin.up.push(w); }
  for (const D of C.built.doors) { const box = boxOf(D); if (!box.isEmpty()) cabin.doors.push({ D, box }); }
  // (a ramp's treads as they lie all the way down, its foot unfolded: the ramp posed down a moment to take them, then put
  // back as it stands; once for each ramp. Taken as it came past MEDIC.wayOpen, its foot was still unfolding: the treads
  // felt there were up to 5 cm over the ones drawn)
  const treads = new Map();
  const rampGeos = (D) => {
    if (treads.has(D)) return treads.get(D);
    const out = [], m = new THREE.Matrix4(), t0 = D.t;
    ONE[0] = D; setDoors(ONE, 1); MD.rampFoot(B);
    for (const leaf of D.leaves) for (const im of leaf.meshes || []) {
      if (/glass|glow|decal/.test(im.name)) continue;
      im.getMatrixAt(leaf.index, m); const w = geoOf(im.geometry); w.applyMatrix4(m); out.push(w);
    }
    ONE[0] = D; setDoors(ONE, t0); MD.rampFoot(B);
    treads.set(D, out);
    return out;
  };
  // THE CREW DOOR'S STAIR (with no air, the way out): its leaves as they lie all the way down, taken once, as a ramp's
  // are; its treads laid for walking (src/stair.js); its patch on the ground (its box down, CLEAR wider, from the ground
  // to over a head: nobody under it as it comes down, and it never goes up with anyone on it: src/boarding.js keepClear)
  const crew = B.doors.find((D) => D.piece === 'mdCrewDoor') || null;
  let crewStair = null;
  if (crew) {
    const geos = rampGeos(crew), laid = stairGeometry(geos), box = new THREE.Box3();
    for (const g of geos) { g.computeBoundingBox(); box.union(g.boundingBox); }
    // (up to a little under the deck: whoever stands in the airlock's doorway is not on it, the airlock's own count has
    // them: src/airlock.js)
    const C2 = MEDIC.clear, foot = new THREE.Box3(new THREE.Vector3(box.min.x - C2, box.min.y - 0.1, box.min.z - C2), new THREE.Vector3(box.max.x + C2, Math.min(box.min.y + 2.1, MD.DECK - 0.2), box.max.z + C2));
    crewStair = { geos, laid, foot };
    if (!laid) console.error('the Medic set down: its crew door\'s stair has no treads to walk on');
  }
  // ITS AIRLOCK (src/airlock.js): its plan in the blueprint, its outer door (the crew door) and its inner one (the cabin's
  // door nearest the blueprint's)
  const lockA = airlockPlan(bp, MEDIC.airlock.room);
  let inner = null; { let bd = 0.6; if (lockA) for (const D of C.built.doors) { const d = Math.hypot(D.sense.x - lockA.inner[0], D.sense.z - lockA.inner[1]); if (d < bd) { bd = d; inner = D; } } }
  const lock = lockA && crew && inner ? { A: lockA, outer: crew, inner, rule: makeAirlock(), goal: { outer: 0, inner: 0 }, count: null, people: [] } : null;
  if (!lock) console.error('the Medic set down: its airlock was not found');
  let walls = null;
  function addTo(W) {
    walls = W;
    W.add('medic:hull', { solid: hull.solid, up: hull.up, doors: hull.doors, at: M });
    // (its doors: the ramps passed through only once fully down, as boarding.js has it (WAY_OPEN); the crew door the
    // same with no air, else never; the legs never)
    for (const d of W.doors) if (d.part === 'medic:hull') { if (d.D.piece === 'mdRamp' || (d.D.piece === 'mdCrewDoor' && !air)) d.open = MEDIC.wayOpen; else d.locked = true; }
    W.add('medic:cabin', { solid: cabin.solid, up: cabin.up, doors: cabin.doors, voxel: MEDIC.cabin.voxel, r: MEDIC.cabin.r, at: M });
    stairWalls(); rampWalls();
  }
  // (with no air: the crew door's stair, felt once it is down; a way worked out ahead counts it down while its airlock
  // works, as it comes down for whoever walks up to it; and its patch, shut to walkers while it comes down)
  function stairWalls() {
    if (air || !crewStair) return;
    const L = crewStair.laid;
    walls.add('medic:stair', { solid: crewStair.geos, up: L ? [L] : crewStair.geos, stair: L ? { up: STAIR.up, ...L.userData } : null, at: M, when: (pathing) => (pathing ? wayOpen : crew.t >= MEDIC.wayOpen) });
    const size = crewStair.foot.getSize(new THREE.Vector3()), c = crewStair.foot.getCenter(new THREE.Vector3()), g = new THREE.BoxGeometry(size.x, size.y, size.z); g.translate(c.x, c.y, c.z);
    walls.add('medic:stairpatch', { solid: [g], at: M, when: (pathing) => !pathing && coming });
  }
  // (the ramp's treads, laid once for the ramp on its side and felt as rescueplan.js rampFelt says: walking, once it is
  // down; a way worked out ahead, from the moment it starts down)
  let rampIn = null;
  function rampWalls() {
    if (!walls || !ramp || rampIn === ramp) return;
    const D = ramp, g = rampGeos(D);
    walls.add('medic:ramp', { solid: g, up: g, at: M, when: (pathing) => rampFelt(pathing, rampWant, D.t) });
    rampIn = ramp;
  }

  // ── each frame ────────────────────────────────────────────────────────────────────────────────────────────────
  // (rampWant: its ramp down (1) or up; wayOpen: with no air, its airlock working; coming: the crew door's stair on its
  // way down)
  let rampWant = ramp ? ramp.t : 0, clock = 0, wayOpen = false, coming = false;
  const _p = new THREE.Vector3();
  // (its airlock: who is where about it (in its own frame), the rule asked where each door is to go)
  function lockStep(dt, eyes, player) {
    lock.people.length = 0;
    for (const e of eyes) {
      _p.copy(e).applyMatrix4(inv);
      const aboard = inside(e), near = !aboard && Math.hypot(_p.x - crew.sense.x, _p.z - crew.sense.z) < (crew.near || 7) && Math.abs(_p.y - crew.sense.y) < 3;
      // (on the stair's patch: in the stair's way only while it is walkable, so holding it open; a stair not yet
      // walkable, on its way up, goes on up past whoever is under it, and comes down again once its patch is clear)
      const patch = patchAt(_p);
      lock.people.push({ x: _p.x, y: _p.y - space.deck, z: _p.z, aboard, near, patch: patch && crew.t >= MEDIC.wayOpen, under: patch, me: e === player });
    }
    lock.count = airlockCount(lock.A, lock.people);
    lock.goal = lock.rule.step(dt, { outerT: crew.t, innerT: inner.t, ...lock.count, outerLocked: air || !wayOpen });
  }
  function update(dt, cam = camera, eyes = [], player = null) {
    clock += dt; KIT_U.time.value = clock; liveTick(clock);
    // the planet's curve where it stands, seen from the camera (the ground's own rule: src/planet/ground.js CURVE)
    if (cam) { const dx = stand.x - cam.position.x, dz = stand.z - cam.position.z; group.matrix.copy(M); group.matrix.elements[13] -= (dx * dx + dz * dz) * ground.U.uCurve.value; group.matrixWorldNeedsUpdate = true; }
    // the ramp, slowly (the kit's heavy door: five seconds, gently at both ends), its foot unfolding as it goes
    if (ramp && ramp.t !== rampWant) { ONE[0] = ramp; updateDoors(ONE, FAR, dt, rampWant ? 'open' : 'shut'); MD.rampFoot(B); }
    // its airlock: one door shut at all times (the crew door, locked with air, never opens); the crew door's stair with
    // no air waits while anyone stands where it comes down
    if (lock) {
      lockStep(dt, eyes, player);
      const want = !air && lock.goal.outer === 1;
      coming = want && crew.t < 1;
      clearPlayer(dt, player);
      const waits = coming && lock.people.some((p) => p.under);
      if (!waits && (crew.t !== (want ? 1 : 0))) { ONE[0] = crew; updateDoors(ONE, FAR, dt, want ? 'open' : 'shut'); }
    }
    // the cabin's sliding doors, for whoever is nearest each (in its own frame; its airlock's inner door, as its rule says)
    for (const D of C.built.doors) {
      if (lock && D === inner) { ONE[0] = D; updateDoors(ONE, FAR, dt, lock.goal.inner ? 'open' : 'shut'); continue; }
      let best = FAR, bd = Infinity;
      for (const e of eyes) { _p.copy(e).applyMatrix4(inv); const d = _p.distanceToSquared(D.sense); if (d < bd) { bd = d; best = _p.clone(); } }
      ONE[0] = D; updateDoors(ONE, best, dt, 'auto');
    }
    if (beams) beams.update(clock);
  }
  // (a point of its own frame on its crew door's stair's patch: over it, below its top)
  function patchAt(q) { const F = crewStair ? crewStair.foot : null; return !!F && q.x > F.min.x && q.x < F.max.x && q.z > F.min.z && q.z < F.max.z && q.y < F.max.y; }
  const _q = new THREE.Vector3();
  // (with no air, its stair's lowest tread: its height in the world, its nosing's middle there, and whether a point of the
  // world is over its treads)
  const LT = crewStair && crewStair.laid ? crewStair.laid.userData : null, lowY = LT ? LT.treads[LT.treads.length - 1].y : 0, treadAt = new THREE.Vector3();
  const tread = LT ? {
    get first() { return lowY + M.elements[13]; },
    get at() { const t = LT.treads[LT.treads.length - 1], c = (t.c0 + t.c1) / 2, [dx, dz] = LT.down; return treadAt.set(t.to * dx - c * dz, lowY, t.to * dz + c * dx).applyMatrix4(M); },
    over(x, z) { _q.set(x, 0, z).applyMatrix4(inv); return overTreads(LT, _q.x, _q.z); },
  } : null;
  // THE PLAYER ON THE STAIR'S PATCH, with no air (on the ground there, not on its treads): walked off it at an easy pace,
  // as the hangar walks her off a ship's way in (src/boarding.js standClear; src/stair.js stepOff): while the stair
  // comes down (else it waits for her part way, for as long as she stands there), and while it is down once she has
  // stood there a moment (PATCH.still) with anyone else waiting for its airlock, either side (else, counted in its
  // way, she holds its outer door open, and whoever waits at its inner door never gets it)
  // (still: s; v: m/s, under which she is standing (src/boarding.js RIDE.still); off: how far under its lowest tread her
  // feet are on the ground, not on its treads (m))
  const PATCH = { still: 1, v: 0.15, off: 0.1 };
  const patchRect = crewStair ? [crewStair.foot.min.x, crewStair.foot.min.z, crewStair.foot.max.x, crewStair.foot.max.z] : null;
  const _pl = new THREE.Vector3(), _was = new THREE.Vector3(Infinity, 0, 0);
  let stood = 0, clearing = false;
  function clearPlayer(dt, P) {
    if (!P || air || !LT || !patchRect) { clearing = false; stood = 0; return; }
    _pl.copy(P).applyMatrix4(inv);
    stood = Math.hypot(_pl.x - _was.x, _pl.z - _was.z) < PATCH.v * dt ? stood + dt : 0;
    if (!patchAt(_pl) || _pl.y > lowY - PATCH.off) { clearing = false; _was.copy(_pl); return; }
    if (!clearing && coming) clearing = true;
    if (!clearing && crew.t >= MEDIC.wayOpen && stood >= PATCH.still) { const o = airlockCount(lock.A, lock.people.filter((p) => !p.me)); clearing = o.lockOuter + o.lockInner + o.in + o.out > 0; }
    if (clearing) { stepOff(patchRect, LT.down, _pl, dt); _q.copy(_pl).applyMatrix4(M); P.x = _q.x; P.z = _q.z; }
    _was.copy(_pl);
  }
  // inside its cabin's rooms (the blueprint's rooms, over the deck)
  function inside(p) {
    _p.copy(p).applyMatrix4(inv);
    if (_p.y < space.deck - 0.3 || _p.y > space.deck + 3) return false;
    return (bp.rooms || []).some((r) => _p.x >= r.rect[0] && _p.x <= r.rect[2] && _p.z >= r.rect[1] && _p.z <= r.rect[3]);
  }
  // (just past the ramp's foot: its hinge on the sill, its two sections down to the ground at its slope, and a step on;
  // with no air, just past the crew door's stair's foot: its lowest tread's nosing, on its middle, and a step on)
  const R0 = MD.RAMP, foot = new THREE.Vector3();
  const stairFoot = (() => { const L = crewStair && crewStair.laid && crewStair.laid.userData; if (!L) return null; const t = L.treads[L.treads.length - 1], a = t.to + 0.7, c = (t.c0 + t.c1) / 2, [dx, dz] = L.down; return [a * dx - c * dz, a * dz + c * dx]; })();
  // (where whoever comes to the stair while it is not down waits for it: on its middle line, out from its foot to just
  // off its patch, M.waitAt)
  const waitOff = (() => { if (!stairFoot || !crewStair) return null; const F = crewStair.foot, L = crewStair.laid.userData, [dx, dz] = L.down; let x = stairFoot[0], z = stairFoot[1]; for (let k = 0; k < 60 && x > F.min.x - 0.25 && x < F.max.x + 0.25 && z > F.min.z - 0.25 && z < F.max.z + 0.25; k++) { x += dx * 0.05; z += dz * 0.05; } return [x, z]; })();
  const waitAt = new THREE.Vector3();
  const footAt = () => (!air && stairFoot ? foot.set(stairFoot[0], 0, stairFoot[1]) : foot.set(sideSign * (R0.face + (R0.A + R0.B) * Math.cos(R0.slope) + 0.7), 0, (R0.z[0] + R0.z[1]) / 2)).applyMatrix4(M);
  footAt();
  const waitAtNow = () => { if (waitOff) waitAt.set(waitOff[0], 0, waitOff[1]).applyMatrix4(M); else waitAt.copy(foot); };
  waitAtNow();
  const places = placesOf(bp, { deck: space.deck, cockpitFloor: MD.COCKPIT.floor, jobs: ['pilot', 'medic'] });
  // SET DOWN SOMEWHERE ELSE (the game: made ahead, unseen, while the jump is worked out, and put where the Medic really
  // came down, whichever way round: src/rescue.js): stand as makeMedicDown's; down: its ramp on that side down at once
  // (else it is up, and comes down with M.ramp(1)); the other ramp up. Before or after its walls are added
  function place(st, { down = true } = {}) {
    stand = air ? st : { ...st, side: 'port' }; side = stand.side === 'starboard' ? 'starboard' : 'port'; sideSign = side === 'port' ? 1 : -1;
    M.makeRotationY(st.yaw).setPosition(st.x, st.y, st.z); inv.copy(M).invert(); group.matrix.copy(M); group.matrixWorldNeedsUpdate = true;
    const was = ramp; ramp = rampOf(sideSign);
    if (was && was !== ramp) { ONE[0] = was; setDoors(ONE, 0); }
    if (ramp) { ONE[0] = ramp; setDoors(ONE, down && air ? 1 : 0); }
    MD.rampFoot(B); rampWant = down && air ? 1 : 0; wayOpen = down && !air; footAt(); waitAtNow();
    if (walls) { walls.place('medic:hull', M); walls.place('medic:cabin', M); if (rampIn === ramp) walls.place('medic:ramp', M); else rampWalls(); if (!air) { walls.place('medic:stair', M); walls.place('medic:stairpatch', M); } }
  }
  const stats = { ms: Math.round(performance.now() - t0), hullMs, cabinMs, bake: Math.round(B.stats.bake?.ms || 0), tris: Math.round(B.stats.tris + C.built.stats.tris), draws: B.stats.draws + C.built.stats.draws + (beams ? 2 : 0) + (shade ? shade.count : 0), shadows: shade ? shade.count : 0 };
  return {
    group, M, inv, env, get stand() { return stand; }, get side() { return side; }, foot, air, lock, bp, space, places, beds: patientBeds(bp, space.deck), order: restOrder(bp, space.deck, places), built: B, cabin: C, stats, addTo, update, inside, place,
    get rampT() { return ramp ? ramp.t : 0; },
    // (with no air: its crew door's stair down and walkable; a point of the world on its patch; where one waits for it)
    footprint, get stairLive() { return !air && !!crew && crew.t >= MEDIC.wayOpen; }, onPatch: (p) => patchAt(_q.copy(p).applyMatrix4(inv)), waitAt,
    inLock: (p) => { if (!lock) return false; _q.copy(p).applyMatrix4(inv); return lockHalf(lock.A, _q.x, _q.z, _q.y - space.deck) !== null; },
    tread: air ? null : tread,
    get wayT() { return air ? (ramp ? ramp.t : 0) : wayOpen ? 1 : crew ? crew.t : 0; },
    ramp(k) { if (air) rampWant = k ? 1 : 0; else wayOpen = !!k; },
    dispose() {
      if (walls) { walls.drop('medic:hull'); walls.drop('medic:cabin'); walls.drop('medic:ramp'); walls.drop('medic:stair'); walls.drop('medic:stairpatch'); }
      if (shade) shade.dispose();
      group.removeFromParent(); B.dispose(); C.built.dispose(); if (beams) beams.dispose();
      for (const g of [...hull.solid, ...cabin.solid, ...[...treads.values()].flat()]) g.dispose(); if (crewStair && crewStair.laid) crewStair.laid.dispose(); if (env) env.dispose();
      eachMaterial(hullMats, (m) => m.dispose()); eachMaterial(cabinMats, (m) => m.dispose());
    },
  };
}
