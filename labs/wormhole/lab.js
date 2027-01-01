// THE LAB AS ONE PIECE: the building, its cut, its light, its power, its doors and where it can be walked, for any page to put in
// its own three.js scene and look at with its own camera. The Wormhole Lab's page (main.js) and a game use this same file; every
// call is in README.md ("The lab as one piece"), and try.html is a page that uses it as a game does.
//   const lab = await makeLab({ renderer, scene, tier })                               as the lab's own page: its own sun, yard, sky and flat grass
//   const lab = await makeLab({ renderer, scene, tier, sun, at, ground, around })      in a game's world: `hosted`
// HOSTED, the page owns the renderer, the camera, its near and far, the exposure, the one sun and its shadow map, and the world after the
// experiment. The lab makes no light of its own then; what of it stops the sun is one plain mesh that only the shadow map sees
// (SHADE, below), since the rooms themselves come and go with what can be seen.
import * as THREE from 'three';
// (the kit's modules carry no ?v=: they import each other without one, and a second spelling would load a second kit)
import { buildRoom, buildRoomSoon, updateDoors, setDoors } from '../../pi-nebula/kit/layout.js';
import { makeMaterials, kitTextures, U as KU } from '../../pi-nebula/kit/materials.js';
import { SCREEN_RECT } from '../../pi-nebula/kit/tex.js';
import './lean.js?v=1';
import { smoothLetters, paintScreens } from './signs.js?v=6';
import { labLit } from './onpeople.js?v=7';
import { makeCharge, LIT, CHARGE } from './charge.js?v=4';
import { clockFace } from './rooms/control.js?v=5';
import { contentsOf } from './parts.js?v=13';
import { loadModels, modelMaterials, glowing, MODEL_MATS } from './models.js?v=2';
import { PLAN, radiusAt, whole } from './plan.js?v=5';
import { building, TANK, TANKS, waterLeft } from './building.js?v=13';
import { lightOf, loadLight } from './light.js?v=4';
import { makeCutter, cutMaterial, calm, stampPieces, BALL, CAPPED } from './cut.js?v=15';
import { DAY } from './daylight.js?v=2';
import { LIGHT } from './emergency.js?v=5';
import { seen, lightsOn, roomAt } from './see.js?v=4';
import { makeWorld, SUN, YARD } from './world.js?v=16';
import { makeLot } from './lot.js?v=1';
import { STAND, STAND_GLSL, EXPOSURE, standAt, standUniforms, held } from './stand.js?v=1';
import { makeFooting } from './footing.js?v=10';
import { walkShapes } from './walk.js?v=3';
import { makeExperiment } from './experiment.js?v=1';
import { makeProjector } from './projector.js?v=1';
import { LOW, glassAt } from './oneroom.js?v=4';
import { ROOMS, WAKE, wakes } from './calm.js?v=4';
import { makeWaking } from './waking.js?v=1';
import { SEATS, WAY, WINDOW, DOOR, wayOut } from './places.js?v=4';
import { on, setTier } from './dials.js?v=3';
import { known, programs } from '../dino/gpuwait.js?v=1';

export { EXPOSURE };
const OUTSIDE = new Set(['skin', 'front', 'roof', 'under', 'top']), KINDS = ['machine', 'rooms', 'out'], FAR = new THREE.Vector3(0, -9999, 0);
export const lid = (id) => id === 'roof' || id === 'top' || id.startsWith('ceil:');
// how bright the day is, 0 to 1, by how high the sun stands (its way's height, y): full from 35 degrees up, a third as it sets, a trace at night
export function dayLevel(y) { const e = Math.asin(Math.max(-1, Math.min(1, y))) * 180 / Math.PI, P = [[-10, 0.03], [0, 0.32], [12, 0.8], [35, 1]]; if (e <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (e <= P[i][0]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * (e - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return 1; }

// turn: a call that gives a promise (the next frame, say): the rooms are then built some 12 ms at a time with a turn between, for a page that shows or
// answers something meanwhile (lab.warmSoon does the same for the first drawing). Left out: all at once, as ever
// over: the experiment is long past (a saved game): only what is left of the building is made ready to be walked in and drawn; lab.whole() makes the rest, whenever there is time for it
// state: what is on show, the page's own to change (then show()): { after, ball, roof, lights, lift }. baking: the lab's own page only (README.md, the saved light)
export async function makeLab({ renderer, scene, tier = null, sun = null, at = null, ground = null, around = () => {}, state = {}, baking = [], bakeOpts = null, walk = !!sun, turn = null, over = false, mirrors = null }) {
  const hosted = !!sun, S = Object.assign(state, { after: false, roof: true, lights: false, lift: false, ball: { ...PLAN.sphere }, ...state }); if (tier) setTier(tier);
  const root = new THREE.Group(); root.name = 'lab'; scene.add(root);
  const world = makeWorld({ hosted }); root.add(world.group); const SUNLIGHT = world.sun.intensity;
  KU.aoDirect.value = 0.6; KU.bakeGain.value = 1;

  // ── the building, its light, its materials: a set for the machine room, one for the other rooms, one for the outside ──
  const [, lot] = await Promise.all([loadModels(), over ? null : makeLot()]); world.addLot(lot);          // (a saved game: with the whole building, below)
  const SETS = {}, CUTS = {};
  for (const k of KINDS) {
    const lit = (set) => { modelMaterials(set); smoothLetters(set.decal); smoothLetters(set.decalInst); for (const n of ['solid', 'floor', 'decal', 'solidInst', 'floorInst', 'decalInst', ...MODEL_MATS]) calm(set[n], k !== 'out'); for (const n of ['glow', 'screen', 'glass']) held(set[n]); return set; };
    SETS[k] = lit(makeMaterials()); CUTS[k] = {};
    const M = lit(makeMaterials()); for (const n of ['solid', 'floor', 'decal', 'screen', 'glow', 'glass', ...MODEL_MATS]) CUTS[k][n] = CAPPED.has(n) ? M[n] : cutMaterial(M[n]);
    if (k === 'rooms') CUTS.leaf = Object.fromEntries(['solid', 'decal', 'glass', 'glow', 'screen'].map((n) => { const m = M[n + 'Inst']; return [n, m === M[n] ? CUTS[k][n] : cutMaterial(m, { caps: n === 'solid' })]; }));
  }
  for (const set of Object.values(SETS)) for (const m of [set.solid, set.floor, set.solidInst]) m.shadowSide = THREE.DoubleSide;      // (the kit's panels have no backs)
  const setOf = (zone) => (zone === 'machine' || zone === 'ceil:machine' ? 'machine' : OUTSIDE.has(zone) ? 'out' : 'rooms');
  const plan = building(); stampPieces(plan.rooms);
  const saved = await loadLight(baking), bake = { ...(tier === 'potato' ? { voxel: 0.1, rays: 16, shadows: true } : { voxel: 0.08, rays: 28, shadows: true }), ...bakeOpts };
  await new Promise((go) => setTimeout(go, 0));
  const how = { bake, saved, compact: !baking.length, zoneMats: (id) => SETS[setOf(id)] }, rooms_ = { name: plan.name, grid: plan.grid, rooms: plan.rooms }, built = turn ? await buildRoomSoon(rooms_, SETS.rooms, how, turn) : buildRoom(rooms_, SETS.rooms, how); root.add(built.group);
  if (baking.length) await shadeAll();
  { const old = built.zones.filter((z) => z.bakedFrom === 'live' && !baking.includes(lightOf(z.id))).map((z) => z.id); if (old.length) console.warn(`wormhole lab: the saved light no longer fits ${old.join(', ')}; remake it: node labs/wormhole/tools/remake.mjs light`); }
  if (built.stats.problems.length) console.warn('wormhole lab: ' + built.stats.problems.join('; '));
  // (the light worked out to be saved: once more for the kit's parts, now with the maker's models in their way, so that the floor
  // is dark under a fabricator and a table under a centrifuge; the kit itself lets only its own parts throw shade)
  async function shadeAll() {
    const { makeVoxels, bakeWith, lightBins } = await import('../../pi-nebula/kit/bake.js');
    const V = makeVoxels(built.zones.flatMap((z) => ['solid', 'floor', ...MODEL_MATS].filter((k) => z.merged[k]).map((k) => z.merged[k])), bake.voxel), bins = lightBins(built.lights, V);
    for (const z of built.zones) if (baking.includes(lightOf(z.id))) bakeWith(['solid', 'floor', 'decal'].filter((k) => z.merged[k]).map((k) => z.merged[k]), V, bins, { ...bake, sky: z.sky });
  }
  const cutter = makeCutter({ setOf, outdoors: ['out'] });
  for (const k of KINDS) for (const n of CAPPED) { CUTS[k][n].userData.parts = cutter.parted; cutMaterial(CUTS[k][n], { caps: true }); }
  cutter.add(built, (id) => (id === 'leaf' ? CUTS.leaf : CUTS[setOf(id)]));
  cutter.addModels(plan.rooms); cutter.addInsides(built, plan.rooms, contentsOf, (id) => SETS[setOf(id)], (id) => CUTS[setOf(id)]); root.add(cutter.group);
  // (the water still standing in a roof tank the ball has cut: only as high as its side is whole, level; none where its floor is open)
  const pools = TANKS.map(([x, z]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(TANK.r, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x24505f, roughness: 0.06, metalness: 0 })); m.position.set(x, 0, z); m.receiveShadow = true; m.name = 'pool'; m.visible = false; root.add(m); return { m, x, z }; });
  if (hosted) for (const M of cutter.meshes) M.m.castShadow = M.cm.castShadow = false;       // (SHADE does it)

  // ── light from all round: a picture taken in the machine room, one in the hallway, and the open sky for the outside ──
  // (taken in a scene of its own, so that nothing of the page's world is in them)
  const pmrem = new THREE.PMREMGenerator(renderer), eye0 = { position: new THREE.Vector3() }; let mirror = 128, ready = false, dark = null;          // (dark: such a picture with nothing in it: drawn with it a wall looks just as it does without any, but by the program it has afterwards, so there need not be two of each)
  // (mirrors: the three pictures as they were made here before (shared/kept.js), for a page that has them: { had: a promise of them, sign(finely): what they hang on, keep(sign, them) }. The very same numbers, without the drawing)
  const given = mirrors ? await mirrors.had : null, fits = (m) => (given && given.sign === mirrors.sign(m) ? given.value : null);
  if (turn && !given) { const one = new THREE.WebGLRenderTarget(1, 1); renderer.setRenderTarget(one); pmrem.compileCubemapShader(); renderer.setRenderTarget(null); one.dispose(); }          // (asked for now, needed when the building stands)
  function probes() {
    const gain = STAND.uGain.value; STAND.uGain.value = 1; const shadowsWere = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    world.sky.mesh.visible = world.ground.visible = true; world.sun.intensity = SUNLIGHT;
    const matsOf = (k) => [...Object.values(SETS[k]), ...Object.values(CUTS[k]), ...(k === 'rooms' ? Object.values(CUTS.leaf) : []), cutter.capSet(k).mat, ...(k === 'out' ? pools.map((q) => q.m.material) : []), ...(k === 'rooms' ? cutter.faces.map((q) => q.mesh.material) : [])];
    const give = (k, t, gain) => { for (const m of matsOf(k)) if ('envMapIntensity' in m) { m.envMap = t; m.envMapIntensity = (m.transparent && !m.map ? 0.35 : gain) * (m === cutter.capSet(k).mat || cutter.faces.some((q) => q.mesh.material === m) ? 0.5 : 1); m.userData.gain = m.envMapIntensity; m.needsUpdate = true; } };
    const had = ready ? null : fits(mirror); if (had) {
      for (const [k, gain] of [['out', 0.85], ['machine', 1.25], ['rooms', 1.25]]) { const q = had[k], t = new THREE.DataTexture(q.a, q.w, q.h, THREE.RGBAFormat, THREE.HalfFloatType, THREE.CubeUVReflectionMapping, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter); t.needsUpdate = true; give(k, t, gain); if (k === 'out') world.ground.material.envMap = world.soil.material.envMap = t; }
      world.sky.update(eye0, 0); world.ground.material.envMapIntensity = world.soil.material.envMapIntensity = 0.5; footing.group.visible = false; scene.add(root); STAND.uGain.value = gain; renderer.shadowMap.autoUpdate = shadowsWere; return;
    }
    // (the sky, for the outside; the ground's bounce from its own colour)
    const sc = new THREE.Scene(), dome = world.sky.mesh; world.sky.update(eye0, 0); const was = dome.position.clone(); dome.position.set(0, 0, 0); sc.quaternion.copy(root.quaternion); sc.add(dome);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(700, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x59604a })); floor.position.y = -2; sc.add(floor);
    const made = {}; made.out = pmrem.fromScene(sc, 0, 0.1, 1200); const out = made.out.texture; world.group.add(dome); dome.position.copy(was); give('out', out, 0.85);
    world.ground.material.envMap = world.soil.material.envMap = out; world.ground.material.envMapIntensity = world.soil.material.envMapIntensity = 0.5;
    const own = new THREE.Scene(); own.add(root); show(null, true); drawAll(); const day = [world.sky.mesh, world.sun]; for (const o of day) o.visible = false; footing.group.visible = false;
    for (const [k, p] of [['machine', [3.4, 2.2, 4.6]], ['rooms', [12, 1.7, 12]]]) {
      const rt = new THREE.WebGLCubeRenderTarget(mirror, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.05, 60, rt); cc.position.copy(planToWorld(p)); own.add(cc); give(k, dark, 1);
      for (let i = 0; i < 2; i++) { cc.update(renderer, own); made[k] = pmrem.fromCubemap(rt.texture); give(k, made[k].texture, 1.25); }
      own.remove(cc); rt.dispose();
    }
    for (const o of day) o.visible = true; scene.add(root); STAND.uGain.value = gain; renderer.shadowMap.autoUpdate = shadowsWere;
    if (mirrors && !ready) { const sign = mirrors.sign(mirror); lab.keep = () => mirrors.keep(sign, made); }
  }

  // ── the power, and the day ──
  // THE DAY outside, after the experiment: how bright (1: the lab's own page, noon), its colour, the way to the sun in the plan and how
  // much more of it comes in on the sun's side
  const sky = { level: 1, tint: new THREE.Color(1, 1, 1), way: new THREE.Vector3(0, 1, 0), lean: 0 }; let powered = true;
  // the machine as it charges, and the countdown clock (charge.js)
  const charge = makeCharge({ THREE, held, face: clockFace, screens: (clock, hold, done) => paintScreens({ clock, held: hold, done }, false) }); root.add(...charge.group); on('labCharge', (v) => { LIT.value.y = v; });
  // the conference room's projector (projector.js): the countdown, till a page gives it something else to show; and the rooms' lamps turned low for it, 1 to LOW
  const projector = makeProjector(), COUNT = { rect: SCREEN_RECT.math }; let low = 1; projector.show(kitTextures().screen.map, COUNT); root.add(projector.group); on('labProjector', (v) => projector.fine(v));
  // on, or failed (after the experiment the only light is the day coming in at the cut sides, and at an open door)
  function power(on) { powered = on; const all = [...Object.values(SETS), ...Object.values(CUTS)];
    for (const set of all) { glowing(set, on); for (const [k, m] of Object.entries(set)) if (k.startsWith('glow') || k.startsWith('screen')) m.color.setScalar(on ? 1 : k.startsWith('glow') ? 0.006 : 0.03); }
    for (const k of ['rooms']) SETS[k].glow.color.setScalar(on ? glassAt(low) : 0.006); projector.power(on); lightIn();
  }
  function lightIn() {
    const on = powered, day = S.after ? sky.level : 1, k = on ? Math.max(0.52, charge.light * low) : day, F = YARD.fill, I = on ? F.on : F.out, room = on ? k : 0.16 * k, t = S.after ? sky.tint : WHITE;
    KU.bakeGain.value = on ? k : 0.035 * k; world.fill.intensity = I; STAND.uFillSky.value.setHex(F.sky).multiplyScalar(I * k); STAND.uFillLow.value.setHex(F.low).multiplyScalar(I * k); if (!on) { STAND.uFillSky.value.multiply(t); STAND.uFillLow.value.multiply(t); }
    DAY.light.value.set(0.96 * t.r, 0.98 * t.g, t.b).multiplyScalar(day); DAY.lean.value.set(sky.way.x, 0, sky.way.z, S.after ? sky.lean : 0);
    const env = (m, out) => { if (m.userData.gain != null) m.envMapIntensity = m.userData.gain * (out ? day : room); };
    for (const [K, sets] of [[SETS, KINDS], [CUTS, [...KINDS, 'leaf']]]) for (const s of sets) for (const m of Object.values(K[s])) env(m, s === 'out');
    if (!on) wakeLight(); for (const q of cutter.faces) env(q.mesh.material, false); for (const [c, C] of Object.entries(cutter.caps)) env(C.mat, c === 'out'); for (const q of pools) if (hosted) env(q.m.material, true);
  }
  const WHITE = new THREE.Color(1, 1, 1);

  // ── THE POWER BACK ON AFTER THE EXPERIMENT, a room at a time (calm.js WAKE: how; waking.js: when, and how a lamp catches) ──
  // lab.power(true) wakes the rooms the ball left, one after another from the control room; (false) and they go dark the same way; { now: true } at once (a saved game).
  // lab.waking: .level(room) 0 to 1, .on, .busy, and onRoom(id, on) is told as each comes on or goes out. The doors stay as they are: only by hand
  const waking = makeWaking(ROOMS, (i, k) => { WAKE.uWake.value[i] = k; });
  for (const k of ['machine', 'rooms']) { wakes(SETS[k].glow, 1 / 0.006, true); wakes(SETS[k].screen, 1 / 0.03); }
  const wakeLight = () => { const F = YARD.fill; WAKE.uWakeSky.value.setHex(F.sky).multiplyScalar(F.on); WAKE.uWakeLow.value.setHex(F.low).multiplyScalar(F.on); WAKE.uWakeEnv.value = 1 / Math.max(1e-4, 0.16 * (S.after ? sky.level : 1)); };

  // ── show: whole or cut, the roof on or off, on the ground or lifted out ──
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); ghost.shadowSide = THREE.DoubleSide;
  const footing = makeFooting(); root.add(footing.group);
  let wholeRooms = [], shadowsDue = true, insides = true, onRoof = true;
  function show(ball = S.after ? S.ball : null, roof = S.roof) {
    power(lightsOn(!!ball, S.lights) && !S.dark);        // (dark: the tests' own, the building whole with its power out)
    cutter.apply(ball, (id) => (!roof && lid(id)) || (id === 'under' && !S.lift) || (id === 'top' && !onRoof));
    if (!insides) for (const M of cutter.meshes) if (M.inside) M.m.visible = M.cm.visible = false;
    // (the roof off: not drawn, but it still keeps the sun out, so the rooms look as they do with it on)
    for (const M of cutter.meshes) if (lid(M.z.id)) { M.own ||= [M.m.material, M.cm.material]; M.m.material = roof ? M.own[0] : ghost; M.cm.material = roof ? M.own[1] : ghost; if (M.m.name === 'glow' || M.m.name === 'glass' || M.m.name === 'decal') { if (!roof) M.m.visible = M.cm.visible = false; } }
    if (ball) { BALL.c.value.set(ball.x, ball.y, ball.z); BALL.r.value = ball.r; }
    // (the rooms the ball left whole, each with its door: no day in them but what comes in there)
    wholeRooms = ball ? PLAN.rooms.filter((r) => whole(ball, r, 0.1)).slice(0, 3).map((r) => { const d = PLAN.doors.find((q) => q[3] === r.id); return { x: r.x, z: r.z, gate: [d[0], d[1], d[2], 0], door: built.doors.find((q) => q.at[0] === d[0] && q.at[1] === d[1]) }; }) : [];
    for (const q of pools) { const y = ball && roof && onRoof ? waterLeft(ball, q.x, q.z) : null; q.m.visible = q.open = y != null; if (y != null) q.m.position.y = y; }
    daylightIn(); world.set(!!ball, S.lift && !!ball); footing.group.visible = hosted && !!ball && !S.lift; opened.value = hosted && ball ? 1 : 0;
    if (shades.length) { shades[0].visible = !ball; shades[1].visible = !!ball; }
    shadowsDue = true;
  }
  function daylightIn() { for (const w of wholeRooms) w.gate[3] = w.door.t; DAY.set(S.after ? S.ball : null, wholeRooms); }

  // ── what stops the sun ──
  // THE LAB'S OWN SUN (its own page): its shadow map knows the whole building, whichever rooms are drawn, and is drawn only when something moved
  const PM = new THREE.Matrix4(), blind = new THREE.PerspectiveCamera(1, 1, 0.1, 0.2), dot = new THREE.WebGLRenderTarget(1, 1); blind.position.set(0, -900, 0); blind.rotation.x = -Math.PI / 2; blind.updateMatrixWorld();
  const doorOf = new Map(built.doors.map((D) => [D.at.join(), D])), shutDoor = (P) => !!P.door && doorOf.get(P.door.join()).t < 0.01;
  function drawAll() { for (const z of built.zones) z.group.visible = z.id !== 'under' || S.lift; cutter.group.visible = true; charge.glow.visible = charge.clock.visible = projector.group.visible = powered; }
  function shadows() { drawAll(); if (!hosted) { world.sun.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true; } renderer.setRenderTarget(dot); renderer.render(scene, blind); renderer.setRenderTarget(null); shadowsDue = false; }
  // THE PAGE'S SUN (hosted): it draws its shadow map when it likes, every frame if it likes. SHADE: the lab's real shapes (walk.js), whole and
  // cut, two meshes the shadow map sees and the picture does not (they draw no corner of themselves there)
  const shades = []; let casts = 2;                        // (0 none, 1 the big things, 2 the small ones too: its dial)
  function shadeOf({ shade, fine }) {
    const g = new THREE.Group(); g.name = 'shade'; for (const q of [...shade, ...fine]) { if (!q.attributes.position.count) continue; const m = new THREE.Mesh(q, ghost); m.userData.fine = fine.includes(q); m.castShadow = casts > (m.userData.fine ? 1 : 0); m.onBeforeRender = () => q.setDrawRange(0, 0); m.onAfterRender = () => q.setDrawRange(0, Infinity); g.add(m); }
    root.add(g); return g;
  }
  const sunIn = () => (hosted ? casts > 0 && sun.castShadow && renderer.shadowMap.enabled : world.sun.castShadow);

  // ── which rooms are drawn (see.js), looked at again every frame, for the eye of the camera handed in (its matrices up to date) ──
  let drawn = { rooms: new Set(), out: true }; const eyeP = new THREE.Vector3();
  function look(camera, all = false) {
    if (shadowsDue && !hosted) shadows();
    eyeP.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(STAND.uToPlan.value); PM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(root.matrixWorld);
    drawn = seen({ eye: eyeP, pm: PM.elements, ball: S.after ? S.ball : null, roof: S.roof && !all, shut: shutDoor });
    const R = drawn.rooms; for (const z of built.zones) { const [kind, id] = z.id.split(':'); z.group.visible = kind === 'under' ? S.lift : kind === 'top' && !onRoof ? false : OUTSIDE.has(kind) ? drawn.out && (kind === 'front' || !drawn.yard) : kind === 'door' ? R.has(id) || R.has('hall') : R.has(id || kind); }
    // (after the experiment: the clock while the control room is awake (power), the machine while it runs small on what power there is (crack))
    charge.show({ machine: R.has('machine') && (powered || (S.after && charge.done > 0)), control: R.has('control') && (powered || waking.level('control') > 0.5) }); projector.group.visible = powered && R.has('conf');
    cutter.group.visible = drawn.out; for (const q of pools) q.m.visible = q.open && drawn.out;
    // (where no opening shows the outside, there is none: no sky, no ground, no sun, so not one dot of it gets in at a seam)
    if (hosted) { world.sky.mesh.visible = world.ground.visible = drawn.out && !S.after; footing.group.visible = world.bit.visible = drawn.out && S.after && !S.lift; }
    else { world.sky.mesh.visible = world.ground.visible = drawn.out; world.sun.intensity = drawn.out ? SUNLIGHT : 0; }
    if (world.lot) world.lot.visible = drawn.out && !S.after;
    STAND.uSunIn.value = drawn.out && sunIn() ? 1 : 0;
    return drawn;
  }

  // ── the doors ──
  // before the experiment they open for whoever comes near, as the station's do; after it nothing opens by itself: only a door asked for
  // (openDoor). mode, the lab's own page: 'auto', 'open' or 'shut', whatever has happened
  // kept: a door kept shut for a while before it, whoever comes near (keepShut: the control room's while the test runs)
  const asked = new Set(), kept = new Set(), ONE = [null];
  function moveDoors(people, dt, mode = null) {
    let moved = false;
    for (const D of built.doors) { let best = FAR, bd = Infinity; for (const p of people) { const d = p.distanceToSquared(D.sense); if (d < bd) { bd = d; best = p; } } ONE[0] = D; if (updateDoors(ONE, best, dt, mode || (S.after ? (asked.has(D) ? 'open' : 'shut') : kept.has(D) ? 'shut' : 'auto'))) moved = true; }
    // (before the experiment no sun gets in, so a door moving changes no shadow)
    if (moved && S.after) { daylightIn(); shadowsDue = true; } return moved;
  }
  function openDoor(id = 'control', open = true) { const d = (S.after ? shapes.after : shapes.before)?.doors.find((q) => q.id === id); if (!d) return false; asked[open ? 'add' : 'delete'](d.D); return true; }

  function keepShut(id = 'control', on = true) { const d = shapes.before?.doors.find((q) => q.id === id); if (d) kept[on ? 'add' : 'delete'](d.D); return d ? d.D.t : null; }

  // ── where it stands ──
  const planToWorld = (p, out = new THREE.Vector3()) => (Array.isArray(p) ? out.set(...p) : out.copy(p)).applyMatrix4(root.matrixWorld), v1 = new THREE.Vector3();
  let where = { x: 0, y: 0, z: 0, heading: 0 }, joined = null; const shapes = { before: null, after: null };
  const landAt = (x, z) => (ground ? ground(planToWorld([x, 0, z], v1).x, v1.z) - where.y : 0);
  function stand({ x = 0, y = 0, z = 0, heading = 0 } = {}) {
    const turned = heading !== where.heading; where = { x, y, z, heading }; root.position.set(x, y, z); root.rotation.set(0, heading, 0); root.updateMatrixWorld(true); standAt(root.matrixWorld);
    if (hosted) footing.lay(S.ball, landAt); if (joined) joined.place('lab', root.matrixWorld); if (ready && turned) { probes(); show(); } shadowsDue = true;
  }
  // (the page's own ground, dropped a pixel at a time where it comes up inside the ball after the experiment: material, one of three.js's own)
  const opened = { value: 0 };
  function openGround(mat) {
    const was = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.onBeforeCompile = (sh, r) => { was.call(mat, sh, r); standUniforms(sh); Object.assign(sh.uniforms, { uLabOn: opened, uLabC: BALL.c, uLabR: BALL.r });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vLabP;\n${STAND_GLSL.replace(/#define cutEye.*\n/, '')}`).replace('#include <project_vertex>', '#include <project_vertex>\nvLabP = ( uToPlan * ( modelMatrix * vec4( transformed, 1.0 ) ) ).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLabP; uniform float uLabOn; uniform vec3 uLabC; uniform float uLabR;').replace('void main() {', 'void main() {\n  if ( uLabOn > 0.5 && distance( vLabP, uLabC ) < uLabR ) discard;'); };
    mat.customProgramCacheKey = () => key + '|labopen'; mat.needsUpdate = true; return mat;
  }

  // ── before and after, for a game ──
  function setAfter(after) {
    if (S.after !== after) { S.after = after; waking.set(false, { now: true }); asked.clear(); kept.clear(); cracked = null; charge.mute = false; charge.bead(1); charge.set(null); charge.step(9, 0); if (hosted) setDoors(built.doors, 0); }
    if (!after) S.lift = false; show(); if (joined) join(); around(after);
  }
  const experiment = makeExperiment({ swap: () => setAfter(true) });
  // ── walked (walk.js): the lab as one part of the page's walls, changed by itself with the experiment ──
  function join(walls = joined) { joined = walls; walls.add('lab', { ...((!S.after && shapes.before) || shapes.after).part, at: root.matrixWorld }); }
  // (the ground under everything, for makeWalls(built, { ground }): the yard before; after, the page's own outside the ball and the lab's floor in it)
  function groundAt(x, z) {
    if (!S.after || !ground) return where.y; v1.set(x, 0, z).applyMatrix4(STAND.uToPlan.value); const r = radiusAt(S.ball, 0) - 0.05;
    return (v1.x - S.ball.x) ** 2 + (v1.z - S.ball.z) ** 2 < r * r ? where.y : ground(x, z);
  }

  const lab = {
    root, S, world, built, plan, cutter, footing, shapes, sets: SETS, cuts: CUTS, hosted, experiment,
    show, look, shadows, probes, moveDoors, openDoor, keepShut, lit: labLit, openGround, setAfter, stand, join, groundAt, drawAll,
    get drawn() { return drawn; }, get where() { return where; }, get powered() { return powered; }, shadowsDue(v = true) { shadowsDue = v; }, daylightIn,
    setDoors(t) { setDoors(built.doors, t); daylightIn(); shadowsDue = true; },
    // each frame of a game: the things that move by themselves, the experiment, the doors. eye: the camera's place, people: everybody's feet (the world's)
    update(dt, { eye, people = [] }) { lab.clock(dt, eye); experiment.step(dt); moveDoors(people.map((p, i) => (feet[i] ||= new THREE.Vector3()).copy(p).applyMatrix4(STAND.uToPlan.value)), dt); return experiment.white; },
    // the machine charges: seconds still to the flash (5 and less: it climbs; a little more: the clock is run down to them), or null: held. Told each frame
    charge(toFlash = null) { if (cracked == null) charge.set(S.after ? null : toFlash); }, get charged() { return charge.done; }, get reading() { return charge.reading; }, get lamps() { return charge.light; },
    // A CRACK IN IT, after the experiment (the island's message home, mathozoic-island/src/home.js): the same machine run small on what power there is: its coils lit as far as k, 0 to 1 (short of 1: there is no flash);
    // null: off, and what glows sinks away. Its clock and the screens stay dark. bead: how large the light in the gap is
    crack(k = null, bead = 0.3) { cracked = k; if (k != null) { charge.bead(bead); charge.mute = true; } charge.set(k == null ? null : CHARGE.secs * (1 - Math.max(0, Math.min(0.95, k)))); },
    // what the conference room's projector shows: a texture, over the last in so many seconds, or null: the countdown again. dim(k): the rooms' lamps, 1 to LOW
    // the power back on after the experiment (above). hour: what the countdown clock shows then, the island's own hour, 0 to 24
    waking, power(on, o) { waking.set(on, o); }, tell(hour) { const h = Math.floor(hour) % 24, m = Math.floor(hour * 60) % 60, two = (n) => String(n).padStart(2, '0'); charge.say(`${two(h)}:${two(m)}:00`, false); },
    // (the fabricators have their own switch: their screens and lamps, whatever the room's do)
    machine(on) { for (const k of KINDS) for (const m of ['makerFab', 'makerLarge']) if (SETS[k][m]) (SETS[k][m].userData.own ||= { value: -1 }).value = on ? 1 : 0; },
    awake(p) { v1.copy(p).applyMatrix4(STAND.uToPlan.value); const r = S.after ? roomAt(v1.x, v1.z) : null; return r ? waking.level(r.id) : 0; },
    projector, slide(texture = null, secs = 0.6) { projector.show(texture || kitTextures().screen.map, texture ? { secs } : { ...COUNT, secs }); }, get low() { return low; }, dim(k) { k = Math.max(LOW, Math.min(1, k)); if (k === low) return; low = k; if (powered) SETS.rooms.glow.color.setScalar(glassAt(low)); lightIn(); },
    clock(dt, eye) { KU.time.value += dt; if (S.after) waking.step(dt); projector.step(dt); if (charge.step(dt, KU.time.value)) lightIn(); if (hosted && S.after) return; eye0.position.copy(eye).applyMatrix4(STAND.uToPlan.value); world.sky.update(eye0, dt); },      // (the kit's screens, the clouds, the dome round the eye)
    // the page's exposure (every time it changes)
    exposure(e) { STAND.uGain.value = EXPOSURE / e; STAND.uPage.value = e / EXPOSURE; },
    // the page's hour: sun: the way to the sun (a unit vector, the world's); level: how bright the day is, 0 to 1 (left out: by the sun's height); colour: of its light
    day({ sun: way, level = null, colour = null }) {
      v1.copy(way).transformDirection(STAND.uToPlan.value); sky.way.set(v1.x, 0, v1.z); if (sky.way.lengthSq() > 1e-6) sky.way.normalize(); sky.level = level ?? dayLevel(way.y); sky.lean = 0.45 * Math.max(0, Math.min(1, 1.2 - Math.max(0, way.y) * 1.7)) * Math.max(0, Math.min(1, (way.y + 0.12) * 6));
      if (colour) { sky.tint.copy(colour); const m = Math.max(sky.tint.r, sky.tint.g, sky.tint.b, 1e-4); sky.tint.multiplyScalar(1 / m); } lightIn();
    },
    // before the experiment: the page's one sun (and its sky light) made the yard's; the page still keeps the sun's shadow box where it wants it
    dress(sky2 = null) {
      const k = STAND.uGain.value; sun.color.setHex(YARD.sun.colour); sun.intensity = SUNLIGHT * k; const d = sun.position.distanceTo(sun.target.position) || 60; sun.position.copy(SUN).transformDirection(root.matrixWorld).multiplyScalar(d).add(sun.target.position);
      if (sky2) { sky2.color.setHex(YARD.fill.sky); sky2.groundColor.setHex(YARD.fill.low); sky2.intensity = YARD.fill.on * k; }
    },
    at: planToWorld, toPlan: (p, out = new THREE.Vector3()) => out.copy(p).applyMatrix4(STAND.uToPlan.value), heading: (h) => h + where.heading,
    // is a point (the world's) in a room of the lab, one that is still there?
    indoors(p) { v1.copy(p).applyMatrix4(STAND.uToPlan.value); const r = roomAt(v1.x, v1.z); return !!r && v1.y > -0.5 && v1.y < r.h && (!S.after || v1.distanceTo(BALL.c.value) < S.ball.r); },
    // the places (places.js) where the lab stands now
    places() { const p = (q) => planToWorld(q), o = wayOut(S.ball); return { seats: SEATS.map((s) => ({ at: p(s.at), heading: s.heading + where.heading, side: s.side })), way: WAY.map(p), window: { at: p(WINDOW.at), heading: WINDOW.heading + where.heading, look: p(WINDOW.look), beside: WINDOW.beside.map(p) }, door: { id: DOOR.id, at: p(DOOR.at), inside: p(DOOR.inside), heading: DOOR.heading + where.heading }, out: { edge: p(o.edge), path: o.path.map(p) } }; },
    // every room and both worlds drawn once (draw: the page's own picture), behind a loading notice, so nothing is made ready in the middle of a walk
    warm(draw) {
      const off = [], was = S.after; root.traverse((o) => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; off.push(o); } });
      for (const a of [!was, was]) { S.after = a; show(); around(a); if (hosted) drawAll(); else shadows(); STAND.uSunIn.value = 1; draw(); } for (const o of off) o.frustumCulled = true; shadowsDue = true;
    },
    // (the same with a turn between: a few things of the page's whole scene more in each picture, so that none takes long. Nothing else may be drawn from
    // this lab meanwhile but what puts its own state back: oneroom.js)
    // (over: only as it stands after the experiment, and it is left so)
    async warmSoon(draw, turn, most = 10) {
      const was = S.after, few = over ? 12 : 3; if (over) most = 40;
      for (const a of over ? [true] : [!was, was]) {
        S.after = a; show(); around(a); if (hosted) drawAll(); else shadows(); STAND.uSunIn.value = 1;
        // (kept out by their layers, not by `visible`, which would take whatever hangs on them along)
        const all = []; scene.traverseVisible((o) => { if (o.isMesh || o.isPoints || o.isLine) all.push([o, o.layers.mask, o.frustumCulled]); }); await programs(renderer, all.map((q) => q[0]), new THREE.PerspectiveCamera(), scene); await known(renderer, turn); for (const [o] of all) { o.layers.mask = 0; o.frustumCulled = false; }
        let t0 = performance.now(); for (let i = 0; i < all.length; i += few) { const some = all.slice(i, i + few); for (const [o, mask] of some) o.layers.mask = mask; draw(); for (const [o] of some) o.layers.mask = 0; if (performance.now() - t0 > most) { await turn(); t0 = performance.now(); } }
        for (const [o, mask, culled] of all) { o.layers.mask = mask; o.frustumCulled = culled; }
      }
      draw(); shadowsDue = true;
    },
  };
  const feet = []; let cracked = null;
  on('labMirror', (v) => { mirror = v; if (ready) { probes(); show(); } });
  on('labYard', (v) => { const L = world.sun; L.castShadow = v > 0; if (v && L.shadow.mapSize.x !== v) { L.shadow.mapSize.setScalar(v); L.shadow.map?.dispose(); L.shadow.map = null; } shadowsDue = true; });
  on('labLamps', (v) => { LIGHT.lit.value = v; });
  on('labInsides', (v) => { insides = !!v; if (ready) show(); });
  on('labRoof', (v) => { onRoof = !!v; if (ready) show(); });
  on('labShade', (v) => { casts = v; for (const g of shades) for (const m of g.children) m.castShadow = casts > (m.userData.fine ? 1 : 0); });
  stand(at || {});
  // (the whole building's own, where it was left out: made afterwards, a little at a time, for whoever goes home by the machine: main.js asks)
  let madeWhole = null; const theWhole = () => (madeWhole ||= shapes.before || !walk ? Promise.resolve() : Promise.all([walkShapes({ built, cutter }), world.lot ? null : makeLot().then((l) => world.addLot(l))]).then(([s]) => s).then((s) => { shapes.before = s; if (hosted) { root.remove(shades[0]); shades[0] = shadeOf(s); shades[0].visible = !S.after; } if (joined && !S.after) join(); }));
  // (where one can walk: worked out by a worker, meanwhile the lab's pictures and programs are begun. Handed back before it is there only to a page that asked for the lab as it stands after the experiment: `over`, lab.walked)
  const walked = !walk ? Promise.resolve() : Promise.all([walkShapes({ built, cutter, ball: S.ball }), over ? null : walkShapes({ built, cutter })]).then(([after, before]) => { shapes.after = after; if (before) shapes.before = before; if (hosted) { shades.push(shadeOf(over ? { shade: [], fine: [] } : before), shadeOf(after)); shades[0].visible = !S.after; shades[1].visible = S.after; } });
  walked.catch(() => {}); if (!over) await walked;
  // (the programs those pictures are drawn with: asked for first, all at once, only those of what is seen in them, and waited for with a turn between, where
  // the first use of each would hold everything up till it is there)
  if (turn && !fits(mirror)) {
    const own = new THREE.Scene(), eye = new THREE.PerspectiveCamera(), day = [world.sky.mesh, world.sun], rt = new THREE.WebGLCubeRenderTarget(mirror, { type: THREE.HalfFloatType }); const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.setClearColor(0x000000, 0); for (let i = 0; i < 6; i++) { renderer.setRenderTarget(rt, i); renderer.clear(); } renderer.setRenderTarget(null); renderer.setClearColor(clear, alpha); await known(renderer, turn); dark = pmrem.fromCubemap(rt.texture).texture; const mats = [...Object.values(SETS), ...Object.values(CUTS)].flatMap((M) => Object.values(M)).filter((m) => m && 'envMapIntensity' in m);
    for (const m of new Set(mats)) { m.envMap = dark; m.needsUpdate = true; } own.add(root); show(null, true); drawAll(); for (const o of day) o.visible = false;
    const list = []; own.traverseVisible((o) => { if (o.material) list.push(o); }); const done = programs(renderer, list, eye, own, rt);
    for (const o of day) o.visible = true; scene.add(root); await done; await known(renderer, turn); rt.dispose();
  }
  probes(); if (dark) { for (const set of [...Object.values(SETS), ...Object.values(CUTS)]) for (const m of Object.values(set)) if (m && m.envMap === dark) { m.envMap = null; m.needsUpdate = true; } dark.dispose(); dark = null; } show(); ready = true; lab.whole = theWhole; lab.walked = walked;
  return lab;
}
