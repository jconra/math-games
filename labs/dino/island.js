// THE ISLAND AS ONE PIECE (Mathozoic Island, slice 1): the dinosaur island, its animals, plants, weather of light and its sounds, loaded
// into any page's own three.js scene under the page's own camera. The Dino Lab's page (main.js) and the game draw the very same piece, so
// a fix in one is in the other; the lab keeps what is only the lab's (its windows, charts and cards, the highlight, its orbit camera).
// The calls, the dials and what a page must do itself: README.md. In short:
//   prepare(THREE)                      once, before anything at all is drawn (air.js installAir: the haze is in every material)
//   const isle = await makeIsland({ renderer, scene, camera, tier, gentle, onProgress, hour, clearing, ... })
//   await isle.loaded                   the animals and the plants are in
//   each frame: camera.near = isle.nearFor(eye); isle.frame(dt); renderer.toneMappingExposure = isle.exposure; renderer.render(...)
//   isle.heightAt(x, z), isle.waterDepthAt(x, z), isle.near(x, z, r), isle.hour, isle.dials
//   isle.people([{ x, y, z }, ...], [heading, ...])     where people stand (their feet) and which way each looks, each frame before isle.frame: a plant eater one of them comes near looks up (notice.js)
// THE PAGE OWNS the renderer (its size, sharpness, tone curve and exposure), the camera and the one sun (its own can be handed in);
// this piece never sets any of the renderer's settings.
import * as THREE from 'three';
import { settingsWith } from '../ecosystem-rt/settings.js?v=39';
import { STRIDE, DOING, formLen, formAdult } from '../ecosystem-rt/animals.js?v=41';
import { formName } from '../ecosystem-rt/real.js?v=35';
import { TPD, TICK, setClock, timeOfDay } from '../ecosystem-rt/world.js?v=38';
import { SPECIES } from '../ecosystem-rt/species.js?v=39';
import { capsuleOf } from '../ecosystem-rt/physics.js?v=36';
import { tableWith } from '../ecosystem-rt/costs.js?v=38';
import { loadLand } from '../ecosystem-rt/island.js?v=34';
import { makeDrawClock, makeTracks } from '../ecosystem-rt/drawclock.js?v=34';
import { installAir, setAir, airOn, noLift } from './air.js?v=3';
import { installLamps } from './lamps.js?v=3';
import { makeStormSky } from './stormsky.js?v=2';
import { makeWeather } from './weather.js?v=3';
import { sunDirection, elevationOf, moonDirection, daylightAt, newDaylight } from './daylight.js?v=1';
import { groundSteps, groundAway, groundAt, seabedAt } from './terrain.js?v=18';
import { plantSteps, librarySteps, libraryAway, FORM, LAWN } from './plants.js?v=61';
import { loadModels, modelFiles, Body, flatSteps, makeDots, standInGeometry } from './bodies.js?v=22';
import { makeCrowd } from './driver.js?v=10';
import { turnStep, mostTurn, wrap } from './turn.js?v=12';
import { makeLieLow } from './lielow.js?v=5';
import { makeStance } from './keepclear.js?v=4';
import { makeNotice, eatsPlants } from './notice.js?v=7';
import { pickTiers, FULL, MID, FLAT, DOT, OFF, dotRadius } from './lod.js?v=1';
import { modelFor, KIND_COLOUR, allModelNames, drawScale, FLYERS, SWIMMERS } from './models.js?v=4';
import { makeSeaLook } from './sea.js?v=3';
import { makeDinoSound, SEA_BREATH } from './sound.js?v=15';
import { topSteps, topNow, topPlace, makeBreaches } from './breath.js?v=4';
import { inClearing } from './clearing.js?v=2';
import { drain, gently, nextFrame } from './steps.js?v=2';
import { makeAhead, lanesFor } from './ahead.js?v=2';
import { GROUND_STEPS } from './land.js?v=7';
import { makeStore, numberOf, bushId, waterHere, givesWood, isSown } from './gather.js?v=6';
import { makeSight } from './sight.js?v=1';
import { makeSeeThrough } from './seethrough.js?v=4';
import { makeFelled } from './felled.js?v=13';
import { makeBerries } from './berries.js?v=13';
import { stonesSteps } from './boulders.js?v=11';
import { withSites, roundsOf, makeSites, workAt, HOLDS } from './ore.js?v=2';
import { oreLook } from './orework.js?v=2';
import * as dials from './dials.js?v=7';
import { makeFencing } from './fencing.js?v=10';
import { makeBuilt } from './built.js?v=3';
import { makePlanted } from './planted.js?v=4';
import { makePlantedWork } from './plantedwork.js?v=7';
import { touches } from './footprint.js?v=2';
import { makeTaming } from './taming.js?v=13';
import { makeMinding } from './minding.js?v=7';
import { makeFishing } from './fishing.js?v=2';
import { makeEyes, moonOn } from './eyes.js?v=3';
import { makeNests } from './nests.js?v=3';
import { makeNestwork } from './nestwork.js?v=2';
import { makeMouth } from './mouthto.js?v=3';
import { makeTameWork } from './tamework.js?v=5';
import { herdSteps, nearOf } from './firstsight.js?v=4';
import { done as cardDone, known } from './gpuwait.js?v=1';

export { inClearing, levelFor, LANDING } from './clearing.js?v=2';
export { airOn };   // (for a page's own pass that lays an off-screen picture on the screen: README)
export const LAND = 'dino-island-seed7', FAR = 40000;
export const prepare = (T = THREE) => { installAir(T); installLamps(T); };          // (and the light of lamps at night, written into the same lines: lamps.js)
// A SCENE MADE READY for the island: its haze and its two lights put in, both out (0) until the island's first frame. A page that shows
// something else first (rooms) calls this as it starts: how many lights a scene has, and whether it has haze, is built into every
// material as it is first drawn, so adding them later would have every room made again. Gives { sun, hemi }, to hand to makeIsland
export function setScene(scene, { shadows = true, size = 1024 } = {}) {
  if (!scene.fog) scene.fog = new THREE.Fog(0xa9c8e4, 1500, 9000);
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x6b5a44, 0), sun = new THREE.DirectionalLight(0xfff1dc, 0);
  sun.castShadow = shadows; sun.shadow.mapSize.set(size, size); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target); return { sun, hemi };
}

// renderer, scene, camera: the page's. tier: potato, normal or gaming, a step for every dial (left out: the dials as they stand).
// eye: a camera standing where the island is first looked at from (else `camera` as it stands then): the plants and ground there are laid ahead.
// sun, hemi: the page's own lights (setScene), else made here and added to its scene. settings: the run's (labs/ecosystem-rt/settings.js), with
// its seed. clearing: { x, z, y, r } (clearing.js). hour: the hour of the island's day to begin at, 0 to 24 (else the run's own start,
// sunrise at 6); the clock then stands until the first frame(). person: leaves in front of the eye make way (frame's `person`).
// gentle: made in pieces of `ms` milliseconds with a frame let through between; onProgress(share 0..1, words). worker: false runs the
// animals on the page itself (films). textured: the ground's painted look. view: { shadows, markers, dots, steps, plants, grass }, read
// every frame (the lab's View window). marks: the lab's highlight. saved: what isle.saved() gave the last time (gather.js). gather: false leaves out
// the berry bushes and the drawn boulders (the lab's own page). ore: false leaves out the places where ore is dug (ore.js). loose: true, or { glint, thick }: stones, sticks and vines lie on the ground (loose.js). firstSight: { heading, out, around }: a door that far out from the clearing's middle, facing that
// way: the run's own family of plant eaters begins in plain sight of it (firstsight.js, which kind and how near: its FIRST). onMessage(m): each message of the run, after this piece has it.
export async function makeIsland({ renderer, scene, camera, tier = null, sun = null, hemi = null, settings = null, clearing = null, hour = null, eye = null, person = false,
  gentle = false, ms = 5, onProgress = () => {}, onMessage = () => {}, onTrouble = (t) => console.error(t), worker = true, start = true, textured = true, view = {}, marks = null, saved = null, gather = true, firstSight = null, loose = false, ore = gather, aside = null, kept = null } = {}) {
  prepare(THREE);
  let quiet = true; const D = dials.DIALS; if (tier) dials.setTier(tier); const tier0 = tier || dials.TIERS[D.plants.step];
  const VIEW = view; for (const [k, v] of Object.entries({ shadows: true, markers: false, dots: false, steps: false, plants: true, grass: true })) if (VIEW[k] === undefined) VIEW[k] = v;
  // (the pieces of the loading, each with its share of the time it takes; the longest first measured on a desktop: README.md)
  const SHARES = [['land', 3], ['leaves', 30], ['ground', 17], ['plants', 15], ['animals', 20], ['round the eye', 5], ['first look', 10]]; let done = 0, part = 0;
  const say = (k, words) => { part = SHARES.findIndex((s) => s[0] === k); done = SHARES.slice(0, part).reduce((t, s) => t + s[1], 0) / 100; onProgress(done, words); }, along = (f, words) => onProgress(done + Math.min(1, f) * SHARES[part][1] / 100, words);
  let t0 = performance.now(); const breathe = async () => { if (performance.now() - t0 >= ms) { await nextFrame(); t0 = performance.now(); } };
  const work = (steps, most = 0, words = '') => { if (!gentle) return drain(steps); let n = 0; return gently(steps, { ms, onStep: () => { if (most) along(++n / most, words); } }); };

  const group = new THREE.Group(); group.name = 'island'; scene.add(group);
  if (!sun || !hemi) ({ sun, hemi } = setScene(scene, { shadows: renderer.shadowMap.enabled && D.shadows.value > 0, size: D.shadows.value || 1024 })); else if (!scene.fog) scene.fog = new THREE.Fog(0xa9c8e4, 1500, 9000);
  group.visible = !gentle;   // (made gently, it is not seen till its first frame)
  const sky = makeStormSky({ radius: 30000 }); group.add(sky.mesh); airOn(sky.uniforms); sky.uniforms.cloudHeight.value = 2200; sky.uniforms.cloudScale.value = 1400;

  // ---- the island ----
  say('land', 'Reading the island…');
  // (the longest sums, which need no three.js, are asked of workers as the very first thing, and made by them while the page makes the rest: ahead.js. aside: how many, 0 none)
  const lanes = gentle ? aside ?? lanesFor(navigator.hardwareConcurrency, tier0) : 0, away = lanes > 0 ? makeAhead({ lanes, land: { name: LAND, clearing: clearing && { x: clearing.x, z: clearing.z, y: clearing.y, r: clearing.r }, ore: !!ore } }) : null;
  const how = () => ({ tier: tier0, clear: person, form: D.plants.value, lawn: D.grass.value, bark: D.bark.value, ground: D.ground.value, more: D.undergrowth.value, seen: D.reach.value });
  let asides = away && { jungle: away.ask('jungle', { how: { step: (GROUND_STEPS[D.ground.value] || GROUND_STEPS.normal)[0][1], more: D.undergrowth.value, gather, loose: !!loose } }), library: libraryAway(away, how()), ground: groundAway(away) };
  const filesComing = gentle ? modelFiles(allModelNames(), new URL('./models/', import.meta.url).href) : null;          // (the animals' models: 37 MB, asked for now, made when their turn comes)
  const L0 = inClearing(await loadLand(LAND), clearing), L = ore ? withSites(L0) : L0, Lying = loose ? await import('./lying.js?v=8') : null; if (gentle) await nextFrame();          // (Lying: slice 4, what lies loose on the ground; not asked for, not even loaded)
  const ground = groundAt(L);
  // (the long pieces that cannot be cut any smaller come first, before this function gives the island back: the plant library painting its
  // leaves and bark, each kind grown once and its far picture taken)
  // (behind them the ground, at the same time: each waits now and then, for a worker or the graphics card, and the other goes on meanwhile)
  let lib = null; const leaves = gentle ? (say('leaves', 'Painting the leaves…'), work(librarySteps(L, renderer, how(), true, asides?.library), 60, 'Painting the leaves…')) : null; leaves?.catch(() => {});
  say('ground', 'Shaping the ground…');
  const land = await work(groundSteps(L, group, { tier: D.ground.value, soil: D.soil.value, sea: D.water.value, shadows: renderer.shadowMap.enabled, renderer, textured, sky: sky.uniforms, apart: gentle, breathe: gentle ? breathe : null, away: asides?.ground }), 60, 'Shaping the ground…'); lib = await leaves; if (gentle && land.look) await land.look.ready;
  for (const m of [land.sea, land.abyss, land.fresh]) noLift(m.material);

  // ---- the run: the Real-time lab's engine in its own worker (worker: false: on this page, for films a frame at a time) ----
  let S = settings || settingsWith({}); if (clearing) S.world.clearing = { x: clearing.x, z: clearing.z, r: clearing.r }; if (L.sites) S.world.stones = roundsOf(L);
  let post, engineHere = null;
  if (!worker) {
    const { makeEngine } = await import('../ecosystem-rt/engine.js?v=53');
    const E = makeEngine((m) => onMsg(m), { budget: 8 }); post = (m) => E.handle(m); engineHere = E;
  } else {
    const w = hour == null ? new Worker(new URL('../ecosystem-rt/worker.js?v=53', import.meta.url), { type: 'module' }) : new Worker(new URL('./runworker.js?v=20', import.meta.url), { type: 'module' });
    w.onmessage = (e) => onMsg(e.data); w.onerror = (e) => onTrouble('The simulation stopped: ' + (e.message || 'could not start'));
    post = (m) => w.postMessage(m);
  }
  const st = { tick: 0, speed: 1, paused: false, n: 0, buf: null, at: 0, tps: 2, dead: null, groups: [], big: [] };
  let T = tableWith(), filmT = null;
  const adultLen = {}, adultKg = {};
  // (the hour to begin at: the run is run on from its own sunrise at once, and then stands still until the first frame is drawn)
  let until = null, waiting = false, wantPaused = false;
  const hourAt = (t) => (6 + timeOfDay(t) * 24) % 24, startTick = hour == null ? 0 : Math.round(((hour - 6 + 48) % 24) / 24 * TPD);
  function arriving(tick) { if (until !== null && tick >= until) { until = null; clock.reset(); } }
  st.want = 1;
  function onMsg(m) {
    if (m.type === 'world') {
      if (m.clock) setClock(m.clock.daySecs / 60, m.clock.dpy);
      S = m.settings; T = m.table; fencing.began(); building.began(); taming.began(); minding.began(); nesting.began(); fishing.began();
      if (engineHere && until !== null) setTimeout(() => { engineHere.sim.runTo(startTick); post({ type: 'pause', on: true }); }, 0);
      // (round eleven: each kind's grown length the engine's own, from the real sizes: animals.js kindLen)
      // (round sixteen: each species' own, with "Each species lives by its own weight and speed": animals.js formLen, its species' real length)
      for (const sp of SPECIES) adultLen[sp.id] = (sp.forms || [0]).map((_, f) => formLen(sp, f, formAdult(sp, f, T), T));
      for (const sp of SPECIES) adultKg[sp.id] = (sp.forms || [0]).map((_, f) => formAdult(sp, f, T));   // (DINO SOUND 4: for how fast each can turn)
      // (DINO SOUND 2: each species' grown weight, so the sound pitches a call by its caller's weight against its group's middle)
      sound.setSizes(Object.fromEntries(SPECIES.map((sp) => [sp.id, (sp.forms || [0]).map((_, f) => formAdult(sp, f, T))])));
      sound.setReach(T.callReach);   // (DINO SOUND 3: a hurt cry carries as far as the animal's call)
    } else if (m.type === 'groups') { st.big = m.big; st.groups = m.groups;
    } else if (m.type === 'fish') { fishing.told(m.at);
    } else if (m.type === 'frame') {
      taming.told(m.folk, m.tick); minding.told(m.minds, m.tick); nesting.told(m.folk);
      const tick0 = st.tick;
      // (DINO SOUND 1: the calls made since the last frame, for the lab's sound: sound.js decides which are heard)
      if (m.calls && m.calls.length) sound.heard(m.calls, { speed: filmT != null ? 1 : m.speed, jumped: (m.tick - tick0) * TICK, now: soundNow(), place: spotOf });
      // (DINO SOUND 3: an animal struck that lived cries; a sea animal come up for air breathes, heard from the water's surface)
      if (m.hurts && m.hurts.length) sound.moments(m.hurts, 'hurt', { speed: filmT != null ? 1 : m.speed, jumped: (m.tick - tick0) * TICK, now: soundNow(), place: spotOf });
      // (DINO SOUND 4: the run's own `breaths` are no longer heard: the breath is made from the picture, on the frame the drawn body
      // breaks the surface (breath.js, in frame below); the run's moment came up to a second after what was drawn, once a coming up)
      st.tick = m.tick; st.speed = m.speed; st.paused = m.paused; st.n = m.n; st.buf = m.buf; st.dead = m.dead; st.seaDead = m.seaDead || null; st.beach = m.beach || null; st.tps = m.tps; st.at = performance.now();
      arriving(m.tick);
      // (DINO SOUND 2: the drawing clock hears of each frame, and the animals' stretches are kept a few frames back)
      const tNow = simNow(), cr = clock.frame(m, st.at); tracks.take(m.buf, m.n, m.tick, tNow); if (cr === 'start' || cr === 'jump') tracks.forget();
    }
    onMessage(m);
  }
  // (the run's time the animals are drawn at: the drawing clock (ecosystem-rt/drawclock.js, DINO SOUND 2), a little behind the
  // newest tick so every animal glides along the stretch it is walking; in a film, the film's own time less FILM_LAG ticks, the run
  // stepped up to the film's time)
  const clock = makeDrawClock(), tracks = makeTracks({ stride: STRIDE, tick: TICK }), FILM_LAG = 1;
  const simNow = () => (filmT != null ? filmT - FILM_LAG : clock.now(performance.now()));
  // (where the animal at `o` is drawn at time t; tracks.v its speed then and tracks.h its heading, read right after)
  const at = (b, o, t) => { const p = tracks.at(b, o, t); return [p[0] - L.world / 2, p[1] - L.world / 2]; };
  // (a run from its beginning: at the hour asked for, if one was; `s`: other settings, for another run)
  let herd = null;          // (where the run's herd is set down as it begins, if a page asked for a first sight: findHerd)
  function run(s = S) { S = s; if (L.sites) S.world.stones = roundsOf(L); if (clearing) S.world.clearing = { x: clearing.x, z: clearing.z, r: clearing.r }; if (herd) S.world.first = { kind: herd.kind, spots: herd.spots }; if (herd && asked.around !== false) S.world.near = nearOf({ ...clearing, heading: asked.heading }, asked.around); else delete S.world.near; { const up = [...(fencing.starts() || []), ...building.starts()]; if (up.length) S.world.fence = up; else delete S.world.fence; } nesting.starts(); { const T0 = taming.starts(); delete S.world.tameAt; if (T0) { S.world.tame = T0; if (hour != null && startTick > 0) S.world.tameAt = startTick; } else delete S.world.tame; } waiting = hour != null; until = waiting ? startTick : null; if (waiting && !engineHere) post({ type: 'to', tick: startTick }); post({ type: 'start', settings: S }); post({ type: 'speed', v: st.want }); post({ type: 'pause', on: waiting || wantPaused }); }

  // ---- the sound (sound.js): every land animal's call and warning, from where it is called, louder the nearer the camera ----
  const sound = makeDinoSound({ kinds: SPECIES.map((sp) => sp.id) });
  // (a film's sound is on the film's drawn time, so a call is heard as it is seen)
  const soundNow = () => (filmT != null ? (filmT - FILM_LAG) * TICK : performance.now() / 1000);
  const spotOf = (x, y) => { const X = x - L.world / 2, Z = y - L.world / 2; return { x: X, y: ground(X, Z) + 2, z: Z }; };
  const seaSpotOf = (x, y) => ({ x: x - L.world / 2, y: L.sea + 0.5, z: y - L.world / 2 });
  const earRight = new THREE.Vector3();

  // (round twelve: the camera may go under the sea's surface (View, "Under the sea"): its floor there is the sea floor)
  const seabed = seabedAt(L);
  // (ECOSYSTEM RT28: an animal in a lake, a river or the sea is drawn in the water, not on it: its feet on the bed where that is shallow,
  // and where it is deep, floating with about 0.7 of its hip height under the surface. The surface is read smoothly between the land's
  // squares, and a little way up the bank, so a body does not hop as it steps in or out.)
  //   waterOver(x, z): the water's level at a point (from the squares round it that hold water), or -1e9 on dry ground
  const FLOAT = 0.7; let wetShare = 0;          // (wetShare: how much of the land's squares round the point asked last holds water, 0..1)
  function waterOver(x, z) {
    const n = L.n, fx = Math.max(0, Math.min(n - 1.001, (x + L.world / 2) / L.cell - 0.5)), fz = Math.max(0, Math.min(n - 1.001, (z + L.world / 2) / L.cell - 0.5)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, c = j * n + i, W = L.water;
    let s = 0, k = 0, w = W[c]; if (w === w) { const q = (1 - u) * (1 - v); s += q; k += q * w; } w = W[c + 1]; if (w === w) { const q = u * (1 - v); s += q; k += q * w; } w = W[c + n]; if (w === w) { const q = (1 - u) * v; s += q; k += q * w; } w = W[c + n + 1]; if (w === w) { const q = u * v; s += q; k += q * w; }
    wetShare = s; return Math.max(L.sea, s > 1e-6 ? k / s : -1e9);
  }
  const standAt = (x, z, hip) => Math.max(L.heightAt(x, z), waterOver(x, z) - FLOAT * hip);
  // (an animal that rests where the water is deeper than its body is thick lying down stays on its feet: lying, it would be right under)
  // (ECOSYSTEM RT29: one lying low from a hunter is drawn lying down, as one that rests, with its head up: lielow.js)
  const LYING = 0.35, RESTING = 5, STANDING = 0, LOW_MARK = 2048;
  const poseOf = (state, marks, deep) => (state !== RESTING && !(marks & LOW_MARK) ? state : deep() ? STANDING : RESTING);
  // THE GROUND UNDER A POINT, for whoever walks on it: the drawn ground's own height (terrain.js heightAt: the clearing in it), and how deep
  // the water stands over it there (0 on dry ground; the sea, a river, a lake)
  const heightAt = (x, z) => land.heightAt(x, z), waterDepthAt = (x, z) => Math.max(0, waterOver(x, z) - land.heightAt(x, z));
  // THE WATER AT A POINT, and whether a person can drink it: null where it is dry, else { fresh, kind: 'river' | 'lake' | 'sea', depth, level, x, z }
  // (gather.js waterHere). reach: at a dry spot, the nearest water within that many metres is told instead (one who stands on the bank)
  function waterAt(x, z, reach = 0) {
    const here = (a, b) => { const w = waterHere(L, waterOver(a, b), land.heightAt(a, b), a, b); return w && { ...w, x: a, z: b }; }, w = here(x, z); if (w || !(reach > 0)) return w;
    for (let r = 0.25; r <= reach + 1e-9; r += 0.25) for (let k = 0, n = Math.ceil(r * 12); k < n; k++) { const q = here(x + Math.cos(k / n * 6.2832) * r, z + Math.sin(k / n * 6.2832) * r); if (q) return q; } return null;
  }
  // (an animal follows the ground it stands on, and keeps its head and tail out of it: keepclear.js)
  const stance = makeStance({ L, ground: heightAt, bed: (x, z, hip) => Math.max(heightAt(x, z), waterOver(x, z) - FLOAT * hip) });

  // ---- the animals ----
  const BASE = new URL('./models/', import.meta.url).href;
  let models = null, flats = null, clipInfo = null, plants = null, felled = null, berries = null, boulders = null;
  const clipsOf = (m) => (clipInfo && clipInfo[m] ? clipInfo[m].clips : { Idle: [4] }), crowd = makeCrowd({ info: clipsOf }), lieLow = makeLieLow({ info: clipsOf });
  // (who looks up when a person comes near: a plant eater on its feet on the land, drawn as itself. The run is not told of it)
  const looker = SPECIES.map(eatsPlants), notice = makeNotice({ takes: (a) => looker[a.k] && a.model && !a.fly && !a.swim && !a.shore && !a.low && !a.mood }), NOBODY = []; let persons = NOBODY;
  const dots = makeDots(); group.add(dots.mesh); if (marks) group.add(...marks.meshes);
  const standIns = new THREE.InstancedMesh(standInGeometry(), new THREE.MeshLambertMaterial({ color: 0xffffff }), 400); standIns.count = 0; standIns.frustumCulled = false; standIns.castShadow = true; group.add(standIns);
  const bodies = new Map();   // id -> { body, model, used, yaw }
  const tierOf = new Map(), drawn = [], counts = {}, young = {}, nowDoing = new Map();
  const corpses = [];
  // (round twelve, the sea's animals: how the water looks (sea.js), and each swimmer's drawn place and turn (swimAlong, below))
  const seaLook = makeSeaLook({ scene, sky: sky.mesh, land, sea: L.sea, tier: tier0 });
  const swimmers = new Map();
  // (DINO SOUND 4: the breath on the picture: each model's Surface clip measured (breath.js), and who is above the water now)
  const surfTops = {}, breaches = makeBreaches(), BREATHERS = new Set(SEA_BREATH.kinds);
  // (a model's own measures, as the Models Lab measured them: clips.json m)
  const meas = (name) => (clipInfo && clipInfo[name] ? clipInfo[name].m : null);
  const picturesOf = (M) => { const L = new Set(); M.scene.traverse((o) => { if (o.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (o.material[k]?.image) L.add(o.material[k]); }); return L; };
  const bringAnimals = async () => {
    if (gentle) say('animals', 'Bringing in the dinosaurs…');
    clipInfo = await (await fetch(BASE + 'clips.json')).json();
    const names = allModelNames();
    let got = 0;
    const M = await loadModels(names, BASE, { files: filesComing, lambert: tier0 !== 'gaming', breathe: gentle ? breathe : null, onEach: () => { got++; const w = 'Bringing in the dinosaurs… ' + got + ' of ' + names.length; if (gentle) along(got / names.length * 0.8, w); else onProgress(got / names.length, w); } }); for (const m of M.values()) moonOn(m);
    const F = await work(flatSteps(renderer, M, { kept: kept && kept.flats })); group.add(F.mesh); flats = F; models = M; if (gentle) for (const m of M.values()) for (const t of picturesOf(m)) { renderer.initTexture(t); await breathe(); }          // (their skins handed to the graphics card now, while it has little to do)
    for (const name of SWIMMERS) { const S = M.get(name); if (S) S.scene.traverse((o) => { if (o.isMesh) seaLook.patch(o.material); }); } for (const m of M.values()) if (!SWIMMERS.has(m.name)) through.wear(m);
    // (DINO SOUND 4: each breathing swimmer's Surface clip measured once, as it is drawn: how high its body's top is at each moment)
    if (!gentle) await tops();
  };
  // (only a breath's sound asks for them: a game has them made once everything else is there, a few milliseconds a frame)
  const tops = async () => { for (const name of SWIMMERS) { const S = models.get(name); if (S && S.clips.Surface) { const bd = new Body(S, 1); surfTops[name] = gentle ? await gently(topSteps(bd, S.clips.Surface), { ms: 4 }) : drain(topSteps(bd, S.clips.Surface)); bd.dispose(); } } };
  // (slice 2: what is gathered and how it comes back: gather.js the rules, felled.js the drawing. Its clock is the island's own: islandDays)
  const store = makeStore({ land: LAND, saved }); if (store.refused) onTrouble('The saved island was left out: it is from ' + store.refused); let clockTop = null;
  // (slice 3, a fence: fencing.js. Saved in the same lump, beside what is gathered; an island from before there were fences has none. Its drawing is asked for when the first is)
  let fenced = []; const barely = (atOnce = false) => plants.keepOff([...fenced, ...store.cut.map(([x, z, r]) => [x, z, x, z, r])], atOnce);          // (the ground nothing low grows on: under the fences, and what was cleared by hand)
  const fencing = makeFencing({ L, saved: saved && !store.refused ? saved.fences : null, clearing, near: (x, z, r) => near(x, z, r), heightAt, waterDepthAt, post: (m) => post(m), onTrouble, bare: (strips, atOnce) => { if (!plants) return false; fenced = strips; barely(atOnce); return true; }, draw: async () => {
    const { makeFencework } = await import('./fencework.js?v=12'); while (!plants) await nextFrame(); const B = dials.BUILT, w = makeFencework({ L, land, group, flora: plants.flora, fine: B.fenceFine.step, full: B.fenceFull.value, ground: D.ground.value, tier: D.soil.value });
    if (isle.ready) await Promise.all(w.sample().map((m) => renderer.compileAsync(m, camera, scene))); return w; } });
  // (what is built at the base: built.js, isle.build. Solid as the fence's pieces are and told to the simulation with them; in the same lump; its look is the page's own)
  const building = makeBuilt({ L, saved: saved && !store.refused ? saved.built : null, clearing, near: (x, z, r) => near(x, z, r), heightAt, waterDepthAt, post: (m) => post(m), plants: () => plants, besides: () => [...planted.feet(), ...nesting.places().map((q, i) => ({ id: 'nest' + i, x: q.x, z: q.z, turn: 0, w: q.r * 1.7, d: q.r * 1.7, round: true }))] });
  // (what somebody planted: planted.js, isle.planted. In the store with what is gathered, and in its lump)
  const planted = makePlanted({ L, store, heightAt, plants: () => plants, felled: () => felled, work: makePlantedWork({ store, group, heightAt, plants: () => plants, felled: () => felled }), onChange: () => building.clear() });
  // (slice 6, places where ore is dug: ore.js. In the same lump; an island from before it has every seam whole)
  const sites = L.sites ? makeSites(L, saved && !store.refused ? saved.ore : null) : null, seams = sites ? oreLook(L) : null; if (sites) L.sites.forEach((s, k) => seams.set(k, sites.share(s.id), true));
  // (slice 5, a plant eater fed until it trusts you: taming.js. In the same lump; an island from before it has none)
  const mouth = makeMouth(stance), taming = makeTaming({ L, SPECIES, nameOf: (a) => (a.form ? formName(a.form) : a.sp.name), saved: saved && !store.refused ? saved.tame : null, heightAt, post: (m) => post(m), bodyOf: (id) => bodies.get(id) || null, mouth, work: makeTameWork({ group, heightAt, say: onTrouble }) });
  // (animals that mind people, by how scary a page says it is: minding.js. Till it says, nothing is told and nothing changes)
  const fishing = makeFishing({ L, post: (m) => post(m) });          // (the fish in the water, asked after and taken: fishing.js)
  const minding = makeMinding({ L, SPECIES, nameOf: (a) => (a.form ? formName(a.form) : a.sp.name), heightAt, post: (m) => post(m), bodyOf: (id) => bodies.get(id) || null, mouth, wall: (id) => fencing.api.wall(id) });
  const eyes = makeEyes({ group });
  // (the nests, the eggs in them, and what hatches: nests.js, isle.nests; the simulation's part is labs/ecosystem-rt/eggs.js)
  const nesting = makeNests({ L, SPECIES, saved: saved && !store.refused ? saved.nests : null, heightAt, post: (m) => post(m), wake: () => taming.wake(), mums: () => taming.api.list().filter((m) => m.mum), nameOf: (kind, form = 0) => { const s = SPECIES.find((q) => q.id === kind); return s.forms ? formName(s.forms[form][0]) : s.name; }, dayNow: () => store.now, changed: () => { if (plants) building.clear(); }, work: makeNestwork({ group, heightAt }),
    land: { heightAt: (x, z) => L.heightAt(x, z), depthAt: waterDepthAt, sea: L.sea ?? 0, half: L.world / 2, lab: clearing || { x: 0, z: 0 }, around: (x, z, r) => near(x, z, r), ready: () => !!(plants && boulders) } });
  const lying = Lying ? Lying.makeLying({ L, land, group, renderer, store, heightAt, options: loose === true ? {} : loose, fences: (x, z, r) => fencing.near(x, z, r), onTrouble }) : null;
  if (lying) lying.api.bar((x, z, r) => building.api.list().some((b) => touches(b, { x, z, r, heading: 0, half: 0 })));          // (nor does a stick come back inside a building)
  // (the run's way to the hour asked for is not time spent here: the first moment it is there is where the counting begins)
  // (weather.grows: what was picked and felled grows back a little faster while it rains, if a page says so)
  function islandDays(t) { if (hour != null && t < startTick) clockTop = null; else if (clockTop === null || waiting || until !== null || t < clockTop - TPD) clockTop = t; else if (t > clockTop) { store.tick((t - clockTop) / TPD * (weather.now.rain > 0.02 ? weather.grows : 1)); clockTop = t; } }
  const readyPlants = (p) => { p.setOn(VIEW.plants); p.setGrass(VIEW.grass); plants = p; felled = makeFelled({ L, plants, group, renderer, store, heightAt, onTrouble }); felled.held = fencing.covers; fencing.clears(true); felled.wants(); berries = gather ? makeBerries({ plants, store, G: felled.G }) : { pick: () => null, update() {}, *ahead() {} }; if (lying) lying.plants(p.planted); if (building.any || planted.api.any || nesting.any) building.clear(); };
  const makeBoulderSteps = () => stonesSteps({ L, land, group, flora: plants.flora, store, heightAt, bits: () => felled && felled.bits, seen: D.boulders.value, tier: D.soil.value, ground: D.ground.value }, seams);
  // (the first sight: when the plants are in, where a herd can be seen past them from the door; only then does the run begin)
  const asked = firstSight && clearing ? firstSight : null, findHerd = async () => { const h = asked.heading; herd = await work(herdSteps({ L, planted: plants.planted, ground, door: { x: clearing.x + Math.sin(h) * asked.out, z: clearing.z + Math.cos(h) * asked.out, y: clearing.y, heading: h } })); if (start) run(); };
  const makePlantSteps = () => plantSteps(L, group, renderer, { eye: gentle ? eye || camera : null, ...how(), lib, gather, loose: !!loose, sown: gather ? planted.sown : null, away: asides?.jungle });

  // ---- the light: the sun by the run's own hour (daylight.js), the sky dome by it ----
  const DL = newDaylight(), sunWay = new THREE.Vector3(), SUN = new THREE.Vector3(), MOON = new THREE.Vector3(), lightK = new THREE.Color();
  // (the sky's light on the plants: DINO VIEW 3 took it from 0.4, so more of it reaches in under the crowns, where it is the only light)
  const PLANT_SKY = 0.46;
  const NOON = new THREE.Color(0xfff1dc).multiplyScalar(2.4);
  // (the weather: weather.js, isle.weather. In clear weather it changes nothing)
  const weather = makeWeather({ L, group, sky, renderer, camera, scene, heightAt, waterDepthAt, trunks: (x, z, r) => (plants ? plants.trunksNear(x, z, r) : []), onTrouble });
  let fixedHour = null;          // (the lab's "Always mid-morning": an hour the light stays at, whatever the run's)
  // (shade: { at: [x, y, z], wide }, the middle of the sun's shadow picture and half its width)
  function applyLight(t, { at: tgt, wide: d }, dt = 0) {
    sunDirection(fixedHour ?? hourAt(t), { lat: 16, season: 0.3, turn: 35 }, SUN); const e = elevationOf(SUN); daylightAt(e, DL); moonDirection(SUN, MOON); const struck = weather.light(DL, e, dt);
    const bySun = e > -3, L0 = struck ? struck.dir : bySun ? SUN : MOON;
    sun.color.copy(bySun ? DL.sun : new THREE.Color(0x9fb2e0)); sun.intensity = bySun ? DL.sunI : DL.moonI; hemi.color.copy(DL.hemiSky); hemi.groundColor.copy(DL.hemiGround); hemi.intensity = DL.hemiI; if (struck) { sun.color.copy(struck.colour); sun.intensity = struck.strength; }
    const su = sky.uniforms; su.skyHorizon.value.copy(DL.horizon); su.skyToward.value.copy(DL.toward); su.skyZenith.value.copy(DL.zenith); su.cloudLit.value.copy(DL.cloud); su.cloudLitAway.value.copy(DL.cloudAway);
    su.sunDirSky.value.copy(SUN); su.glowCol.value.copy(DL.sun).multiplyScalar(DL.glow); su.sunDisc.value.copy(DL.sun).multiplyScalar(e > -1.5 ? 8 * Math.min(1, (e + 1.5) / 2) : 0); su.starAmt.value = DL.stars; su.moonDir.value.copy(MOON); su.moonAmt.value = Math.min(1, DL.moonI / 0.4); if (weather.now.cover > 0) { const k = Math.max(0, 1 - 1.15 * weather.now.cover); su.sunDisc.value.multiplyScalar(k); su.moonAmt.value *= k; }
    scene.fog.color.copy(DL.horizon);
    sun.target.position.set(tgt[0], tgt[1], tgt[2]); sun.target.updateMatrixWorld(); sun.position.set(tgt[0] + L0.x * 600, tgt[1] + L0.y * 600, tgt[2] + L0.z * 600);
    const sc = sun.shadow.camera; if (sc.right !== d) { sc.left = -d; sc.right = d; sc.top = d; sc.bottom = -d; sc.near = 1; sc.far = 1400; sc.updateProjectionMatrix(); }
    // (the far pictures and the plants lit to match)
    lightK.copy(sun.color).multiplyScalar(sun.intensity * Math.max(0, L0.y) * 0.45).add(new THREE.Color().copy(hemi.color).multiplyScalar(hemi.intensity * 0.75));
    if (flats) flats.setLight(new THREE.Color(Math.min(1.2, lightK.r / 1.6), Math.min(1.2, lightK.g / 1.6), Math.min(1.2, lightK.b / 1.6)));
    if (plants) { plants.flora.setSun(L0, new THREE.Color().copy(sun.color).multiplyScalar(sun.intensity / 2.4)); plants.flora.setSky(new THREE.Color().copy(hemi.color).multiplyScalar(hemi.intensity * PLANT_SKY), new THREE.Color().copy(hemi.groundColor).multiplyScalar(hemi.intensity * PLANT_SKY)); }
  }

  // (for a page that says nothing of the shadows: SHADE_WIDE metres each way round the eye, moved by whole dots of the shadow picture, so a
  // still shadow does not crawl as the eye walks: a building in the clearing is in it whole while the eye is within SHADE_WIDE less its
  // own half width)
  const SHADE_WIDE = 60, sX = new THREE.Vector3(), sY = new THREE.Vector3(), sV = new THREE.Vector3(), upY = new THREE.Vector3(0, 1, 0);
  function shadeRound(eye) {
    const way = SUN.y > Math.sin(-3 * Math.PI / 180) ? SUN : MOON, dot = 2 * SHADE_WIDE / sun.shadow.mapSize.x; sX.crossVectors(upY, way).normalize(); sY.crossVectors(way, sX); sV.set(eye.x, ground(eye.x, eye.z), eye.z);
    const a = sV.dot(sX), b = sV.dot(sY); sV.addScaledVector(sX, Math.round(a / dot) * dot - a).addScaledVector(sY, Math.round(b / dot) * dot - b); return { at: [sV.x, sV.y, sV.z], wide: SHADE_WIDE };
  }

  // ---- a swimmer's drawn place (round twelve) ----
  // The engine moves a swimmer in straight steps of a few seconds, turning between them no faster than its body can. Drawn
  // along those straight lines it would pivot at each step's end, so it is drawn as a boat is steered: it heads for where the
  // engine will have it a second and a half on, turning no faster than its kind turns, and goes at the engine's speed plus a
  // pull that closes any gap along its way (so it never slides sideways and never falls behind). Far behind (the clock at 600x,
  // or just come into view), it is put where the engine has it. Its depth: the engine's, eased; a reptile breathing at the
  // top is drawn where its Surface clip lifts its snout just out of the water; its body tips up or down as it climbs or dives.
  const SEA_TURN = { mosasaur: 25, plesio: 40, turtle: 35, shark: 45 };   // (degrees a second: species.js swim.turn)
  const wrapA = wrap;   // (DINO SOUND 4: turn.js; the old ((x + 3 pi) % 2 pi) - pi went the long way round below -3 pi)
  function swimAlong(a, b, o, t, marks20) {
    const info = clipInfo && clipInfo[a.model], m = info ? info.m : null, sw = info ? info.swim : null, s = a.scale;
    let f = t - b[o + 22], e = b[o + 23] - b[o + 22]; if (f < 0) f = 0; if (f > e) f = e; f *= TICK;
    const zE = Math.max(0, b[o + 25] + b[o + 26] * f), vE = a.v, yawE = Math.PI / 2 - b[o + 4];
    let F = swimmers.get(a.id);
    if (!F || Math.hypot(F.x - a.x, F.z - a.z) > Math.max(25, 4 * a.len) || t - F.t > 40) F = { x: a.x, z: a.z, yaw: yawE, d: zE, t, turn: 0, v: vE, pitch: 0, roll: 0 };
    else {
      const sdt = Math.max(0, (t - F.t) * TICK); F.t = t;
      if (sdt > 0) {
        const [tx, tz] = at(b, o, t + 1.5 / TICK), dx = tx - F.x, dz = tz - F.z, dist = Math.hypot(dx, dz);
        const want = dist > 0.25 + 0.04 * a.len ? Math.atan2(dx, dz) : yawE, rate = (SEA_TURN[a.sp.id] || 30) * Math.PI / 180 * 1.8;
        const turn = Math.max(-rate * sdt, Math.min(rate * sdt, wrapA(want - F.yaw)));
        F.yaw = wrapA(F.yaw + turn); F.turn += (turn / sdt - F.turn) * Math.min(1, sdt * 3);
        const along = dx * Math.sin(F.yaw) + dz * Math.cos(F.yaw), spd = Math.max(0, vE + (along - vE * 1.5) * 0.8);
        F.v += (spd - F.v) * Math.min(1, sdt * 4);
        F.x += Math.sin(F.yaw) * F.v * sdt; F.z += Math.cos(F.yaw) * F.v * sdt;
        F.d += (zE - F.d) * Math.min(1, sdt * 1.5);
        const climb = Math.atan2(b[o + 26], Math.max(0.3, vE)); F.pitch += (Math.max(-0.45, Math.min(0.45, climb)) - F.pitch) * Math.min(1, sdt * 2);
      }
    }
    swimmers.set(a.id, F);
    // (how deep it is drawn: a reptile at the top for air (breathing, or resting there) where its Surface clip starts; any other
    // never shallower than that, nor through the sea floor)
    const tall = (m ? m.tall : 0.4) * s, top = sw && sw.water ? sw.water * s - tall / 2 : tall / 2 + 0.2;
    const surf = !!(sw && sw.water && info.clips.Surface) && (a.state === 23 || a.state === 5) && zE < 1.6;
    const depth = Math.max(F.d, top), floor = seabed(F.x, F.z);
    a.x = F.x; a.z = F.z; a.v = F.v;
    a.y = Math.max(floor + 0.2, L.sea - depth - tall / 2);
    a.swim = { yaw: F.yaw, turn: F.turn, pitch: surf ? 0 : F.pitch, roll: Math.max(-0.35, Math.min(0.35, -F.turn * 0.6)), surf, dive: !surf && F.pitch > 0.3 && b[o + 26] > 0.3, hit: !!(marks20 & 32), bite: !!(marks20 & 64), sink: sw ? (sw.sink || 0) * s : 0 };
  }

  // ---- each frame ----
  const CLEAR_NEAR = 1.6, CLEAR_OWN = 1.1;          // (metres: how near the eye a leaf draws in, with the one it follows before it, and with his own eyes: kinds.js)
  // THE CAMERA THAT FOLLOWS HIM KEEPS OUT OF THE WATER: tipped up behind a man who wades, it sinks to his waist and so under the lake, which is drawn from
  // above only: the lake was gone and he stood on its bed. So it is held OVER metres over the surface, let go smoothly where the water ends. (The lab's own
  // camera, which follows nobody, may go under the sea: sea.js)
  const OVER = 0.3, SHEET = 0.15, sight = makeSight(), through = makeSeeThrough(), bulks = [];
  function overWater(p) {
    const w = waterOver(p.x, p.z), wet = w > L.sea ? wetShare / 0.4 : (L.sea - land.heightAt(p.x, p.z)) / 0.25, k = Math.max(0, Math.min(1, wet)), need = w + SHEET + OVER - p.y; if (k > 0 && need > 0) p.y += need * k * k * (3 - 2 * k);
  }
  const frustum = new THREE.Frustum(), projM = new THREE.Matrix4(), sphere = new THREE.Sphere();
  let fedLast = null; const SPRINGS = new Set(['lunge', 'strike', 'shove']);          // (the one he fed last, and when; what a hunter is at as it springs at somebody: both stay to be seen between him and the view)
  let lastT = null, frameNo = 0, items = [], lastPose = null, stats = { full: 0, mid: 0, flat: 0, dot: 0, off: 0 }, pStats = null, landTris = 0;
  const STEP_TINT = [null, new THREE.Color(0.6, 0.8, 1.6), new THREE.Color(1.6, 1.0, 0.5)];
  // dt: seconds since the last. now: the wall clock (ms). shade: the lab's own place for the shadows (applyLight). person: [x, y, z], the
  // one the camera follows (his chest): leaves between the eye and him draw in, and the camera is held over the water he wades in; true: the eye is his own. (Made with `person`)
  // The camera is the page's, placed already (and not inside another moving thing: its position is the eye's in the world)
  // mount: the id of the animal he rides, or climbs onto: any other that comes between is seen through (seethrough.js), that one only from inside, once he is `seated`
  // keeps: ids of animals the page speaks of just now (a sign's, a sight's): they are never seen through to nothing
  let breeze = 0;
  function frame(dt, { now: given = null, shade = null, person: him = null, mount = null, seated = true, keeps = [] } = {}) {
    // (the wind blows by the time the page has gone through, dt after dt, unless the page hands its own clock: by the wall's clock a film, drawn slower than it is shown, had a gale in it)
    const now = given ?? performance.now(); breeze = given != null ? given / 1000 : breeze + dt;
    if (!frameNo++ && gentle) group.visible = true; if (waiting && until === null) { waiting = false; post({ type: 'pause', on: wantPaused }); }
    const t = simNow(), b = st.buf, n = b ? st.n : 0;
    // (DINO SOUND 4: the run's seconds this frame covers, for the drawn turn: none paused, all of a skip or a new run)
    const runDt = lastT === null || t < lastT ? Infinity : (t - lastT) * TICK; lastT = t; islandDays(t);
    if (person && Array.isArray(him)) overWater(camera.position);
    camera.updateMatrixWorld();
    // (the sound's ears: the camera, and which way is right on the screen)
    earRight.setFromMatrixColumn(camera.matrixWorld, 0); sound.update(camera.position, earRight, soundNow());
    const eye = camera.position;
    if (plants && person) { if (Array.isArray(him)) plants.flora.setClear(him[0] - eye.x, him[1] - eye.y, him[2] - eye.z, CLEAR_NEAR); else plants.flora.setClear(0, 0, 0, him ? CLEAR_OWN : 0);
      // (and the trees that stand between the two)
      const follows = Array.isArray(him), between = []; if (follows) { const x = (him[0] + eye.x) / 2, z = (him[2] + eye.z) / 2, r = Math.hypot(him[0] - eye.x, him[2] - eye.z) / 2 + 1; plants.trunksNear(x, z, r, between); if (felled) felled.near(x, z, r, between, [], []); }
      plants.flora.setGone(sight.update(dt, between, eye, follows ? him : null)); }
    projM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(projM);
    // the animals: where, how big, which model, in view or not
    drawn.length = 0; for (const k in counts) { counts[k] = 0; young[k] = 0; } nowDoing.clear();
    const list = []; items = [];
    for (let i = 0, o = 0; i < n; i++, o += STRIDE) {
      const k = b[o + 6], sp = SPECIES[k], id = b[o + 17], len = b[o + 5], state = b[o + 16], marks20 = b[o + 20];
      let [x, z] = at(b, o, t); const rode = taming.rides(id); if (rode) { x = rode.x; z = rode.z; }          // (one with a rider: where the page has walked it, or, a second behind, it would be taken for one out of the picture)
      const v = tracks.v, hd = tracks.h, y = ground(x, z);   // (DINO SOUND 2: the speed and heading of the stretch it is drawn on)
      counts[sp.id] = (counts[sp.id] || 0) + 1; if (marks20 & 1) young[sp.id] = (young[sp.id] || 0) + 1; nowDoing.set(state, (nowDoing.get(state) || 0) + 1);
      // (round eleven: which species of its kind it is (the engine's slot 24), drawn as itself at its real size times its share of
      // its kind's grown length: models.js drawScale)
      const share = len / ((adultLen[sp.id] && adultLen[sp.id][b[o + 24] | 0]) || len), form = sp.forms ? (sp.forms[b[o + 24] | 0] || sp.forms[0])[0] : '', model = modelFor(sp.id, (marks20 & 1) ? share : 1, form);
      const scale = model ? drawScale(sp.id, form, model, share, meas) : 0, fly = !!model && FLYERS.has(model);
      // (round thirteen: a turtle on the sand, or her hatchling running down it, is drawn on the ground like a land animal (its Crawl and
      // Dig clips); a land animal standing in the sea, the fisher wading, on the sea floor under the water)
      const shore = (marks20 >> 7) & 7;
      const kg = ((adultKg[sp.id] && adultKg[sp.id][b[o + 24] | 0]) || 1000) * Math.min(1, share) ** 3;   // (DINO SOUND 4: its weight, near enough, for how fast it can turn)
      // (ECOSYSTEM RT28: any other land animal in the water stands on its bed or floats low in it (standAt); one that flies stays at the surface)
      const mm = model ? meas(model) : null, hip = mm && mm.hip ? mm.hip * scale : len * 0.25, feet = marks20 & 1024 ? L.heightAt(x, z) : fly || shore || SWIMMERS.has(model) ? y : standAt(x, z, hip);
      const it = { i, o, id, k, sp, len, kg, state, x, y: feet, top: Math.max(feet, y), z, v, model, form, scale, fly, h: rode ? Math.atan2(Math.cos(rode.h), Math.sin(rode.h)) : hd, rode: !!rode, hurt: !!(marks20 & 2), shore, low: !!(marks20 & LOW_MARK), young: !!(marks20 & 1), pose: fly || shore || SWIMMERS.has(model) ? state : poseOf(state, marks20, () => waterOver(x, z) - feet > LYING * hip) };
      if (model && SWIMMERS.has(model) && !shore) swimAlong(it, b, o, t, marks20);
      sphere.center.set(it.x, it.y + len * 0.2, it.z); sphere.radius = len * 0.7;
      const d = eye.distanceTo(sphere.center), seen = frustum.intersectsSphere(sphere);
      items.push(it);
      list.push({ size: len * 0.6, d, seen });
      drawn.push({ id, x: it.x, y: it.y, z: it.z, len });
    }
    const prev = items.map((a) => tierOf.get(a.id));
    const tiers = pickTiers(list, { fovY: camera.fov * Math.PI / 180, h: renderer.domElement.height, budget: D.animals.value, prev: prev.some((p) => p !== undefined) ? prev.map((p) => (p === undefined ? DOT : p)) : null });
    // (the driver: every animal, in view or not, so its clip keeps its own time and comes back in its own place)
    const simDt = filmT != null ? dt : st.paused ? 0 : dt * Math.min(4, Math.max(1, st.speed || 4));
    // (DINO VIEW 4: none till the clips' list is in: an animal first met before it kept a made-up one, Idle alone, for good, and a sea
    // animal so met never played Surface: it came up for air with no breath heard and no ring)
    if (clipInfo) for (const a of items) if (a.model && !a.fly && !a.swim && !a.shore) lieLow.goes(a.id, a.low && a.pose === RESTING, a.v, crowd.drivers.get(a.id));
    taming.people(persons, simDt); taming.before(items, t, simDt); minding.people(persons, simDt); minding.before(items, t, simDt); eyes.begin(Math.max(0, Math.min(1, (2 - elevationOf(SUN)) / 10)), camera, renderer.domElement.height, dt);
    const watch = D.looks.value; if (watch && clipInfo) { notice.people(filmT == null && st.speed > 10 ? NOBODY : persons, simDt); notice.before(simDt, items, crowd.drivers, watch); }
    const pose = crowd.step(simDt, !clipInfo ? [] : items.filter((a) => a.model).map((a) => (a.shore ? { id: a.id, kind: a.sp.id, model: a.model, state: a.state, v: a.v, x: a.x, z: a.z, s: a.scale, shore: a.shore } : a.swim ? { id: a.id, kind: a.sp.id, model: a.model, state: a.state, v: a.v, x: a.x, z: a.z, s: a.scale, swim: true, turn: a.swim.turn, surf: a.swim.surf, dive: a.swim.dive, hit: a.swim.hit, bite: a.swim.bite }
      : { id: a.id, kind: a.sp.id, model: a.model, state: a.pose, mood: a.mood, blow: a.blow, v: a.v, x: a.x, z: a.z, s: a.scale, hurt: a.hurt, fly: a.fly })));
    taming.posed(pose);
    // (one lying low is down on its belly and awake, where the driver has it asleep)
    for (const a of items) if (a.model && !a.fly && !a.swim && !a.shore) { const p = pose.get(a.id); if (p) pose.set(a.id, lieLow.step(a.id, a.low && a.pose === RESTING, a.model, p, simDt)); }
    if (clipInfo) minding.tread(pose, clipInfo);
    if (watch) notice.after(pose, simDt);
    if (frameNo % 600 === 0) lieLow.keep(new Set(items.map((a) => a.id)));
    // (a flyer's height in the air from the driver, and the circle it skims as it fishes)
    items.forEach((a, j) => { if (!a.fly) return; const p = pose.get(a.id); if (!p) return; if (p.ox || p.oz) { a.x += p.ox; a.z += p.oz; drawn[j].x = a.x; drawn[j].z = a.z; a.y = ground(a.x, a.z); } if (p.hd != null) a.h = p.hd; if (p.alt) a.y += p.alt; drawn[j].y = a.y; });
    lastPose = pose;
    // (DINO SOUND 4: a breath on the frame a breathing swimmer's drawn body goes from under the water to above it, each time it
    // does; heard from where it breaks the surface, at 1x and 10x only, as the other moments)
    let br = null;
    // (DINO VIEW 4: and on that same frame, from that same moment, the water is stirred where the body breaks it: rings, white water round
    // a big one (stir.js); a faint ring now and then while it stays up. Not at the fast speeds, nor over a jump, as the sounds)
    const calm = runDt > 4 || (filmT == null && st.speed > 10);
    for (const a of items) {
      if (!a.swim || !BREATHERS.has(a.sp.id)) continue;
      const curve = surfTops[a.model], p = pose.get(a.id), top = topNow(curve, p, a.y, a.scale, L.sea), up = breaches.step(a.id, top);
      if (up) (br || (br = [])).push(a.x + L.world / 2, a.z + L.world / 2, a.k, a.kg, a.id);
      if (calm || top === null || top <= 0) continue;
      const [x, z] = topPlace(curve, p, a.x, a.z, a.swim.yaw, a.scale), far = Math.hypot(eye.x - x, eye.y - L.sea, eye.z - z);
      if (up) land.water.stirUp(a.id, x, z, a.len, far); else land.water.stirs.at(a.id, x, z, a.len, far);
    }
    if (calm) { land.water.stirs.clear(); land.water.spray.clear(); }
    land.water.stirStep(simDt);
    if (br) sound.moments(Float32Array.from(br), 'breath', { speed: filmT != null ? 1 : st.paused ? 0 : st.speed, jumped: runDt === Infinity ? 1e9 : runDt, now: soundNow(), place: seaSpotOf });
    if (sound.filming) sound.filmFrame(soundNow());
    // (the lab's highlight)
    const anyHL = marks ? marks.begin(now) : false;
    stats = { full: 0, mid: 0, flat: 0, dot: 0, off: 0 };
    dots.begin(); if (flats) flats.begin(); let si = 0; const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0), sc3 = new THREE.Vector3(), p3 = new THREE.Vector3();
    const every = D.animals.value.every, high = renderer.domElement.height / renderer.getPixelRatio(), pxAt = (d) => 2 * d * Math.tan(camera.fov * Math.PI / 360) / high;
    items.forEach((a, idx) => {
      let tr = tiers[idx]; tierOf.set(a.id, tr);
      const M = models && a.model ? models.get(a.model) : null;
      if (!M && (tr === FULL || tr === MID || tr === FLAT)) tr = a.model ? DOT : tr;   // (models still loading: dots)
      const want = Math.PI / 2 - a.h, hl = marks ? marks.colourOf(a) : null;
      let rec = bodies.get(a.id);
      // (the turn: smoothly toward the way it is heading, the short way round, never faster than it can turn: turn.js)
      const yaw0 = rec ? rec.yaw : want, yaw = a.swim ? a.swim.yaw : rec && !a.rode ? turnStep(yaw0, want, dt, runDt, a.led ? 8 /* (EGGS: a baby at your heels is turned by the page: held to its kind's own slow turn, a young T. rex of 40 kg walked sideways) */ : mostTurn(a.kg, T)) : wrap(want);
      if (!a.model && tr !== OFF && tr !== DOT) {
        // (a kind with no model of his yet: a plain stand-in at its size)
        m4.compose(p3.set(a.x, a.y, a.z), q4.setFromAxisAngle(yAxis, yaw), sc3.setScalar(a.len)); standIns.setMatrixAt(si, m4); standIns.setColorAt(si, new THREE.Color(KIND_COLOUR[a.sp.id] || '#ccc')); si++;
        if (!rec) bodies.set(a.id, rec = { body: null, yaw }); rec.yaw = yaw; stats.flat++;
      } else if (tr === FULL || tr === MID) {
        if (!rec || !rec.body || rec.model !== a.model) { if (rec && rec.body) { group.remove(rec.body.o); rec.body.dispose(); } rec = { body: new Body(M, a.scale), model: a.model, yaw }; bodies.set(a.id, rec); group.add(rec.body.o); rec.posed = -99; }
        const B = rec.body; rec.used = now; rec.yaw = yaw; B.o.visible = true; if (a.swim) { rec.swim = true; rec.sink = a.swim.sink; }
        B.o.position.set(a.x, a.y, a.z); if (a.swim) { B.o.rotation.order = 'YXZ'; B.o.rotation.set(a.swim.pitch, yaw, a.swim.roll); } else B.o.rotation.set(0, yaw, 0); const sc = a.scale; if (B.s !== sc) { B.s = sc; B.o.scale.setScalar(sc); }
        const p = pose.get(a.id);
        if (p && (tr === FULL || (frameNo + a.id) % every === 0 || frameNo - rec.posed > every)) { B.pose(p); rec.posed = frameNo; }
        if (!a.swim) { const off = !!(a.led && a.led.off); /* (a hatchling off the ground, on something or in somebody's arms: held as a flyer in the air, no ground under it) */ stance.hold(B, off ? { ...a, fly: true } : a, yaw, off && p ? { ...p, alt: 1 } : p, t * TICK, (a.mi && minding.lookOf(a)) || (a.tm && taming.lookOf(a)) || (watch ? notice.of(a.id) : null)); if (a.tm) taming.hold(B, a); if (a.mi) { minding.hold(B, a, dt); eyes.put(B, a.model, a.id, a.mi.up); } }
        B.castShadow(tr === FULL && VIEW.shadows);
        if (VIEW.steps) tintBody(rec, tr); else if (rec.tinted) tintBody(rec, FULL);
        tr === FULL ? stats.full++ : stats.mid++;
      } else {
        if (rec && rec.body) rec.body.o.visible = false;
        if (rec) rec.yaw = yaw; else bodies.set(a.id, { body: null, yaw });
        // (with no dots (a game): an animal too far off for even its flat picture is that picture still, a speck in its own colours)
        if ((tr === FLAT || (tr === DOT && !VIEW.dots && M)) && flats) { flats.add(a.model, a.x, a.y, a.z, a.scale * M.len, yaw, VIEW.steps ? 1.7 : 1); stats.flat++; }
        else if (tr === DOT && VIEW.dots) { const r = VIEW.markers ? dotRadius(a.len, list[idx].d, camera.fov * Math.PI / 180, high, hl ? 9 : 5) : a.len * 0.35; dots.add(a.x, a.swim || a.fly ? a.y : a.top, a.z, r, hl || KIND_COLOUR[a.sp.id] || '#fff', anyHL && !hl ? 0.35 : 1); stats.dot++; }
        else stats.off++;
      }
      // (ECOSYSTEM RT28: marks and dots stay on the water's surface over an animal standing in it, where they are seen)
      if (marks && tr !== OFF) marks.drawn(a, a.swim || a.fly ? a.y : a.top, pxAt(list[idx].d), hl);
    });
    eyes.done(); if (person) { bulks.length = 0; const H = taming.api.held; if (H && !H.soon) fedLast = { id: H.id, at: now }; for (const a of items) { const B = bodies.get(a.id)?.body; if (B && B.o.visible && !a.swim && (!a.led || a.led.after) /* (a baby at your heels is not; one that comes behind you on a rope is) */) bulks.push({ B, id: a.id, x: a.x, y: a.y, z: a.z, len: a.len, up: a.id === mount || a.rode, sits: a.id === mount ? seated : !!a.rode, mine: taming.api.yours(a.id), keeps: keeps.includes(a.id) || (!!a.mi && SPRINGS.has(a.mi.ph)) || (!!fedLast && fedLast.id === a.id && now - fedLast.at < 60000 && Array.isArray(him) && Math.hypot(a.x - him[0], a.z - him[2]) < a.len * 0.75 + 4), fed: !!H && !H.soon && H.id === a.id }); } through.update(dt, bulks, eye, Array.isArray(him) ? him : null); }
    standIns.count = si; standIns.instanceMatrix.needsUpdate = true; if (standIns.instanceColor) standIns.instanceColor.needsUpdate = true;
    // (bodies not drawn for a while are let go; an animal gone near a carcass lies there dead)
    const alive = new Set(items.map((a) => a.id));
    for (const [id, rec] of bodies) {
      if (alive.has(id)) continue;
      if (rec.body && rec.body.o.visible && rec.swim && st.seaDead) { const p = rec.body.o.position; let near = -1; for (let c = 0; c < st.seaDead.length; c += 7) if (Math.hypot(st.seaDead[c] - L.world / 2 - p.x, st.seaDead[c + 1] - L.world / 2 - p.z) < 10) near = c; if (near >= 0) { corpses.push({ rec, from: t, at: [p.x, p.z], sea: true, y0: p.y, floor: seabed(p.x, p.z) + (rec.sink || 0) }); bodies.delete(id); swimmers.delete(id); continue; } }
      if (rec.body && rec.body.o.visible && st.dead) { let near = false; const p = rec.body.o.position; for (let c = 0; c < st.dead.length; c += 4) if (Math.hypot(st.dead[c] - L.world / 2 - p.x, st.dead[c + 1] - L.world / 2 - p.z) < 6) near = true; if (near) { corpses.push({ rec, from: t, at: [p.x, p.z] }); bodies.delete(id); continue; } }
      if (rec.body) { group.remove(rec.body.o); rec.body.dispose(); } bodies.delete(id); swimmers.delete(id); breaches.forget(id); land.water.stirs.forget(id);
    }
    for (const [id, rec] of bodies) if (rec.body && !rec.body.o.visible && now - (rec.used || 0) > 8000) { group.remove(rec.body.o); rec.body.dispose(); rec.body = null; }
    for (let i = corpses.length - 1; i >= 0; i--) {
      const c = corpses[i], die = c.sea || !c.rec.body.M.clips.Death ? 'Die' : 'Death', dur = c.rec.body.M.clips[die] ? c.rec.body.M.clips[die].duration : 2; let near = false;
      if (c.sea) { if (st.seaDead) for (let k = 0; k < st.seaDead.length; k += 7) if (st.seaDead[k + 4] > 0 && Math.hypot(st.seaDead[k] - L.world / 2 - c.at[0], st.seaDead[k + 1] - L.world / 2 - c.at[1]) < 10) near = true; }
      else if (st.dead) for (let k = 0; k < st.dead.length; k += 4) if (st.dead[k + 2] > 0 && Math.hypot(st.dead[k] - L.world / 2 - c.at[0], st.dead[k + 1] - L.world / 2 - c.at[1]) < 6) near = true;
      if (!near || corpses.length > 30) { group.remove(c.rec.body.o); c.rec.body.dispose(); corpses.splice(i, 1); continue; }
      // (a swimmer's body: its Die clip (it rolls over and sinks a little), then down at a slow drift to the sea floor)
      if (c.sea) c.rec.body.o.position.y = Math.max(Math.min(c.y0, c.floor), c.y0 - 0.3 * Math.max(0, (t - c.from) * TICK - dur));
      c.rec.body.pose({ a: { clip: die, t: Math.min(dur - 0.01, (t - c.from) * TICK), w: 1 } });
      if (!c.sea) stance.dead(c.rec.body, t * TICK, (t - c.from) * TICK / dur);
    }
    dots.end(); if (marks) marks.end(); if (flats) flats.end();
    drawNests(); nesting.update(dt, camera, persons);
    // the light, the sky, the ground, the plants
    applyLight(t, shade || shadeRound(eye), dt); sky.update(camera, dt);
    seaLook.update(eye, Math.min(1, (lightK.r + lightK.g + lightK.b) / 3 / 1.4), scene.fog, { renderer, dt, dir: sunWay.copy(sun.position).sub(sun.target.position).normalize(), sun, hemi });
    setAir({ DL, SUN, eyeY: camera.position.y, sea: L.sea, under: seaLook.under, thick: weather.thick, grey: weather.grey }); { const w = weather.hide(); if (w !== null && models) wetHides(w); }
    landTris = land.update(eye);
    if (plants) pStats = plants.update(camera, breeze, ground); weather.frame(dt, { plants, wet: seaLook.under, DL, now: breeze });
    if (plants) { felled.update(dt, camera, frustum); berries.update(camera, frustum); planted.update(dt, camera); } if (boulders) boulders.update(dt, camera); fencing.update(dt, eye); if (lying) lying.update(dt, camera); taming.update(simDt, camera);
  }
  // (an animal's hide in the rain: darker, and smoother where its material knows of that; each model's own numbers kept)
  const hides = new Map(); function wetHides(w) { for (const M of models.values()) M.scene.traverse((o) => { if (!o.isMesh || !o.material.color) return; const m = o.material; if (!hides.has(m)) hides.set(m, [m.color.clone(), m.roughness]); const [c, q] = hides.get(m); m.color.copy(c).multiplyScalar(1 - 0.3 * w); if (q !== undefined) m.roughness = q * (1 - 0.45 * w); }); }
  // ---- the turtles' nests on the beach (round thirteen) ----
  // A low mound of dug sand where she laid, darker than the beach round it; one an egg eater has just dug into shows its eggs in the
  // open pit. The engine's list: [x, y, eggs left, dug into in the last half minute]
  const NEST_R = 1.4, NEST_MOST = 60, EGG_SHOW = 10;
  const nestMounds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xb59a70 }), NEST_MOST);
  const nestEggs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf1ead8 }), NEST_MOST * EGG_SHOW);
  nestMounds.count = 0; nestEggs.count = 0; nestMounds.frustumCulled = false; nestEggs.frustumCulled = false; nestMounds.receiveShadow = true; group.add(nestMounds, nestEggs);
  function drawNests() {
    const N = st.beach, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(); let n = 0, e = 0;
    if (N) for (let o = 0; o < N.length && n < NEST_MOST; o += 4) {
      const x = N[o] - L.world / 2, z = N[o + 1] - L.world / 2, y = ground(x, z), open = N[o + 3] > 0;
      // (open: the mound dug down into a pit ringed with thrown sand, the eggs showing in it)
      m4.compose(p3.set(x, y - (open ? 0.12 : 0.02), z), q.identity(), s3.set(NEST_R, open ? 0.12 : 0.34, NEST_R)); nestMounds.setMatrixAt(n++, m4);
      if (open) { const k = Math.min(EGG_SHOW, N[o + 2]); for (let j = 0; j < k; j++) { const a = j * 2.4 + o, r = 0.12 + 0.05 * j; m4.compose(p3.set(x + Math.cos(a) * r, y + 0.04, z + Math.sin(a) * r), q.identity(), s3.set(1, 1.25, 1)); nestEggs.setMatrixAt(e++, m4); } }
    }
    nestMounds.count = n; nestEggs.count = e; nestMounds.instanceMatrix.needsUpdate = true; nestEggs.instanceMatrix.needsUpdate = true;
  }
  function tintBody(rec, tr) {
    // (Show the steps in colour: a mid rig blue; the materials are shared between copies of a model, so a tinted copy gets its own)
    if (!rec.own) { rec.own = true; rec.body.meshes.forEach((m) => { m.material = m.material.clone(); }); }
    rec.tinted = tr !== FULL; rec.body.meshes.forEach((m) => { m.material.color.set(tr === MID ? STEP_TINT[1] : 0xffffff); });
  }

  // ---- the dials (dials.js): each thing's own turn, with no jump ----
  const offs = [
    dials.on('shadows', (v) => { if (quiet) return; sun.castShadow = v > 0 && VIEW.shadows && renderer.shadowMap.enabled; if (v > 0 && sun.shadow.mapSize.x !== v) { sun.shadow.mapSize.set(v, v); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }),
    dials.on('plants', (v) => { if (!quiet && plants) plants.setForm(FORM[v]); }),
    dials.on('boulders', (v) => { if (boulders) boulders.setSeen(v); }),
    dials.on('grass', (v) => { if (!quiet && plants) plants.setLawn(LAWN[v]); }),
    dials.on('bark', (v) => { if (!quiet && plants) plants.flora.setBarkDepth(v); }),
    dials.on('reach', (v) => { if (!quiet && plants) plants.setSeen(v); }),
    dials.on('undergrowth', (v) => { if (!quiet && plants) plants.replant({ ground: D.ground.value, more: v }); }),
    dials.on('looks', (v) => { if (!v) notice.clear(); }),
    dials.on('ground', (v) => { if (quiet) return; land.setSteps(v); if (boulders) boulders.seat(v); fencing.seat(v); if (lying) lying.seat(); if (plants) plants.replant({ ground: v, more: D.undergrowth.value }); }),
    dials.on('soil', (v) => { if (!quiet && land.look) land.look.setTier(v); if (!quiet && boulders) boulders.setTier(v); if (!quiet) fencing.setTier(v); }),
    dials.on('water', (v) => { if (!quiet) land.water.setTier(v); }),
    dials.on('clouds', (v) => { sky.uniforms.cloudOn.value = v; }),
  ];
  quiet = false;
  // (a quality chosen by hand, the lab's: every dial at its step and everything made again at once. Its shadows are the page's start's)
  function setTier(t) { quiet = true; dials.setTier(t, { keep: ['shadows'] }); quiet = false; land.setTier(t); if (plants) plants.setTier(t); if (boulders) { boulders.seat(t); boulders.setTier(t); } fencing.seat(t); fencing.setTier(t); if (lying) lying.seat(); }

  // WHAT IS NEAR A POINT, within r metres of it: `animals`, each as it was last drawn, `boulders` (below), and `trunks`, the trees and clumps of stems drawn there,
  // as circles (plants.js trunksNear), the young ones that grow where one was felled among them (young: true, grown: 0..1, wood: false). `stumps`:
  // { id, x, z, r, height }; `fallen`: trees lying felled, not yet taken away: { id, x, z, r, heading, half, from, to }. An animal: its id; kind (the simulation's: 'raptor') and name ('Deinonychus'); x, y, z its middle on the
  // ground; heading, its turn as a three.js rotation.y (it faces sin(heading), cos(heading) in x, z); long, nose to tail; wide, its body;
  // half: its body is as a capsule, half this far each way along its heading and half `wide` round (tail and neck are left out); front: its head and neck as
  // they are now, bars of their own: [{ x, z, r, heading, half, from, top }], from and top the heights of their lower and upper sides (seethrough.js); doing, in
  // words; speed in m/s; young, swims, air (metres off the ground, a flyer's)
  // (only: 'animals': nothing but those is looked up)
  function near(x, z, r, only) {
    const animals = [];
    for (const a of items) {
      if (Math.hypot(a.x - x, a.z - z) > r + a.len / 2) continue; const [half, br] = capsuleOf(a.len, a.sp.shape.body), rec = bodies.get(a.id), yaw = rec && rec.yaw != null ? rec.yaw : Math.PI / 2 - a.h;
      animals.push({ id: a.id, kind: a.sp.id, name: a.form ? formName(a.form) : a.sp.name, x: a.x, y: a.y, z: a.z, heading: yaw, long: a.len, wide: 2 * br, half, doing: DOING[a.state], speed: a.v, young: a.young, swims: !!a.swim, meat: !!a.sp.meat, led: !!a.led, roped: !!(a.led && a.led.after), air: a.fly ? Math.max(0, a.y - ground(a.x, a.z)) : 0, kg: Math.round(a.kg), get front() { return rec && rec.body && rec.body.o.visible && !a.swim ? through.front(rec.body) : []; } });
    }
    if (only === 'animals') return { animals };
    // (the boulders as they are drawn: { id, x, z, r, heading, half, height, top, low, size }; and the pieces of one that was split, till they are taken away)
    const { boulders: stones, pieces } = boulders ? boulders.near(x, z, r) : { boulders: [], pieces: [] };
    const trunks = plants ? plants.trunksNear(x, z, r) : [], stumps = [], fallen = []; if (felled) felled.near(x, z, r, trunks, stumps, fallen);
    // (the berry bushes, and whether each carries ripe berries now; a person walks through a bush)
    const bushes = plants ? plants.bushesNear(x, z, r).map(({ n, ...b }) => ({ id: bushId(n), ...b, berries: store.laden(n) })) : [];
    // (and the pieces of the fences that stand (fence.js bars): { id, x, z, r, heading, half, top, gate, open }; an open gate's posts and its leaf each by itself)
    return { animals, trunks, boulders: stones, pieces, stumps, fallen, bushes, fences: fencing.near(x, z, r), built: building.near(x, z, r), planted: planted.api.near(x, z, r), nests: nesting.near(x, z, r), sites: sites ? L.sites.filter((s) => Math.hypot(s.x - x, s.z - z) < r + s.long / 2).map((s) => site(s.id)).filter(Boolean) : [], ...(lying ? { loose: lying.near(x, z, r) } : {}) };
  }
  // FELL A TREE (its id from near(), one with wood: true) the way [dx, dz] (any length): the very tree that stands there tips over, strikes the
  // ground and comes to rest, and its stump stays. -> null (no such tree standing, or not one that gives wood), or what becomes of it:
  //   { id, kind, height, x, z, way, state, hit, down, gone }: state 'falling', 'landing', 'down', 'going' (being taken away), 'gone'; three promises: `hit` when it
  //   strikes the ground; `down` when it lies still, giving where the trunk lies: { from, to, r0, r1, long } (the middle of the butt and of the trunk's
  //   top as [x, y, z], their half widths, metres); `gone` when clearFallen has taken it away
  const fell = (id, way) => (felled ? felled.fell(numberOf(id), way) : null);
  // SPLIT A BOULDER (its id from near()): it breaks where it stands into pieces that fall apart and come to rest, and it is gone for good. -> null (no such
  // boulder), or what becomes of it: { id, x, z, size, height, state, pieces, down, gone }: state 'breaking', 'down', 'going', 'gone'; two promises: `down` when the
  // pieces lie still, giving them: [{ x, y, z, r, top, height }] (each one's middle, half its width, the height of its top); `gone` when clearFallen has taken them
  const split = (id) => (boulders ? boulders.split(numberOf(id, 'r')) : null);
  // WHAT LIES THERE TAKEN AWAY (a tree's id or a boulder's; secs: over how long): the fallen tree, its stump staying, or the pieces of the stone: it thins out
  // as it settles into the ground. -> a promise, done when it is gone; or null
  const clearFallen = (id, secs) => (numberOf(id, 'r') >= 0 ? (boulders ? boulders.clear(numberOf(id, 'r'), secs) : null) : felled ? felled.clear(numberOf(id), secs) : null);
  // THE GROUND CLEARED FOR GOOD (the game's maker, 2027-01-01: "a way to clear out stumps and bushes in the area you are developing for the camp"): nothing of it grows again, and it is in what is saved.
  //   clear.stump(id)      the stump of a felled tree (an id of near().stumps) is taken out -> { x, y, z, r, height, kind }, or null: there is none
  //   clear.cut(x, z, r)   the bushes, ferns and grass in a ring of r metres go down -> { n, tufts, high }: how many plants and tufts of grass, and how high the highest stood; n and tufts 0: there was nothing
  //   clear.stems(id)      a clump of stems that gives no wood (bamboo, a banana, a tree fern: one of near().trunks with wood: false, not young) goes down -> { x, y, z, height, kind }, or null
  const clear = {
    stump: (id) => (felled ? felled.grub(numberOf(id)) : null),
    cut(x, z, r) { if (!plants) return { n: 0, tufts: 0, high: 0 }; const q = plants.inRing(x, z, r); if (q.n || q.tufts) { store.mow(x, z, r); barely(); } return q; },
    stems(id) { const n = numberOf(id); if (!plants || n < 0 || isSown(n)) return null; const s = plants.spot(n); if (!s || givesWood(s.kind) || !plants.cutStems(n)) return null; store.grub(n); return { x: s.x, y: s.y, z: s.z, height: s.height, kind: s.kind }; },
  };
  // A PLACE WHERE ORE IS DUG (its id, or one of near().sites) -> null, or { id, ore ('iron', 'copper', 'sulfur'), gives (what the game calls a lump of it), left (pieces still in it), holds (what it held), share (how much of it is
  // dug, 0 to 1), x, z, heading, y, long, face }: x, z the middle of the rock behind the spot where its seam is being dug, y the seam's height there; heading: the way the face looks; face(b, y): how far out of that middle the
  // rock stands on bearing b at the world's height y. `isle.sites`: them all
  function site(id) {
    const s = sites && sites.has(id); if (!s || !seams.seams[s.k]) return null; const share = sites.share(id); return { id, ore: s.ore, gives: s.gives, left: sites.left(id), holds: HOLDS, share, heading: s.front, long: s.long, ...workAt(s, seams.seams[s.k], share) };
  }
  // DIG THERE: n pieces out of the seam, which is eaten back so much along the face. -> how many it gave (0: there is none left, or no such place). It never grows back
  const dig = (id, n) => { if (!sites) return 0; const k = sites.dig(id, n); if (k) seams.set(sites.has(id).k, sites.share(id)); return k; };
  // PICK A BERRY BUSH (its id from near(), one with berries: true): its berries are gone from it in the next frame, and come back by themselves.
  // -> null (no such bush, or it carries none), or { id, x, y, z, height }: the bush, y its foot
  const pick = (id) => (berries ? berries.pick(numberOf(id, 'b')) : null);
  // TAKE A LOOSE STONE, STICK OR VINE off the ground (its id from near().loose; secs: over how long it goes: 0 is at once): it is gone from near() and in what is saved from this call on.
  // -> null (nothing of that name lies there), or the thing as it lay: { id, kind, x, z, size, turn, of, at, pos, nor, idx, lines, gone }: its corners in metres from `at`, its triangles,
  // and its few telling lines, for a page's own beam or wire; `gone`: a promise, done when nothing of it is drawn
  const take = (id, how) => (lying ? lying.take(id, how) : null);
  // the near and far a camera wants for the island with its eye there (near: a fiftieth of its height over the ground, a tenth of a metre at least)
  const nearFor = (eye) => Math.max(0.1, Math.min(40, Math.max(1, eye.y - ground(eye.x, eye.z)) * 0.02));

  // (a herd asked for: its bodies are made here, one at a time, and then drawn once with everything else, so the island's first frame has no more to make than
  // it had without them)
  async function herdAhead() {
    while (until !== null || !st.buf) await nextFrame(); const b = st.buf, k = SPECIES.findIndex((q) => q.id === herd.kind), sp = SPECIES[k], from = (eye || camera).position;
    for (let i = 0, o = 0; i < st.n; i++, o += STRIDE) {
      if (b[o + 6] !== k) continue; const [x, z] = at(b, o, simNow()); if (Math.hypot(x - from.x, z - from.z) > 120) continue; const kind = b[o + 24] | 0, share = b[o + 5] / ((adultLen[sp.id] && adultLen[sp.id][kind]) || b[o + 5]), form = sp.forms ? (sp.forms[kind] || sp.forms[0])[0] : '', model = modelFor(sp.id, (b[o + 20] & 1) ? share : 1, form), M = model && models.get(model); if (!M) continue;
      const B = new Body(M, drawScale(sp.id, form, model, share, meas)); await breathe(); for (const clip of ['LookAround', 'Idle', 'Eat']) { B.pose({ a: { clip, t: 0, w: 1 } }); await breathe(); }
      B.o.visible = false; group.add(B.o); bodies.set(b[o + 17], { body: B, model, yaw: wrap(Math.PI / 2 - b[o + 4]), posed: -99 });
    }
  }
  // THE FIRST LOOK: the ground and the plants round where the eye will be (`eye`), and every picture and program handed to
  // the graphics card, a piece at a time, so the first frame of the island is a frame like any other
  // (each program made ahead, one thing at a time, in the light it will be drawn in, of whatever there is by now: asked for as soon as the plants stand and as the animals are there, so that the graphics card makes them while
  // the page still has its own work, and once more in the first look for whatever has come since)
  const waits = [], made = new Set(), handed = new Set(), bare = (o, fn) => { const v = o.visible, kids = o.children; o.visible = true; o.children = []; try { fn(); } finally { o.children = kids; o.visible = v; } };
  async function programsSoon(animals = true) {
    const all = []; group.traverse((o) => { if (o.material) all.push(o); }); for (const M of animals ? models.values() : []) M.scene.traverse((o) => { if (o.isMesh) all.push(o); });
    for (const o of all) { const p = o.material.userData.program || o.material; if (made.has(p)) continue; made.add(p);          // (program: those that say they share one)
      bare(o, () => waits.push(renderer.compileAsync(o, camera, scene))); const g = renderer.properties.get(o.material).currentProgram; if (g && !handed.has(g)) { handed.add(g); if (handed.size % (ms >= 40 ? 12 : 3) === 0) await nextFrame(); } await breathe(); }          // (three new ones a frame, or twelve behind a picture that stands still: handed over many at once they hold up the browser itself)
  }
  let unseen = async () => {};
  async function firstLook() {
    say('round the eye', 'Laying out the plants…'); const from = eye || camera; from.updateMatrixWorld(); await gently(land.lay(from.position), { ms }); along(0.4, 'Laying out the plants…'); await gently(plants.lay(from), { ms }); felled.update(0, from, frustum); berries.update(from, frustum); if (boulders) boulders.update(0, from); fencing.update(0, from.position); if (lying) lying.update(0, from);
    say('first look', 'A first look…'); const seen = new Set();
    const hand = async (t) => { if (t && t.isTexture && !t.isRenderTargetTexture && !seen.has(t)) { seen.add(t); if (t.image) renderer.initTexture(t); await breathe(); } };
    if (land.look) { await land.look.ready; for (const k in land.look.uniforms) await hand(land.look.uniforms[k].value); } for (const k in land.water.uniforms) await hand(land.water.uniforms[k].value); for (const k in plants.flora.uniforms) await hand(plants.flora.uniforms[k].value);
    for (const M of models.values()) { const mats = []; M.scene.traverse((o) => { if (o.isMesh) mats.push(o.material); }); for (const m of mats) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) await hand(m[k]); }
    along(0.4, 'A first look…');
    // (each program made ahead; then each thing drawn once, on one dot of the screen, so its shape is on the graphics card. The page's own things are left out of it, by a layer nothing else uses, and the renderer is
    // handed back as it was before anything else can draw)
    const LAYER = 31, mods = [...models.values()].map((M) => M.scene); await programsSoon();
    const glasses = through.glasses(models.values(), (m) => renderer.properties.get(m).currentProgram), asGlass = ([o, m], fn) => { const own = o.material; o.material = m; try { fn(); } finally { o.material = own; } };          // (an animal between him and the camera is seen through: that too is made now)
    for (const g of glasses) { asGlass(g, () => bare(g[0], () => waits.push(renderer.compileAsync(g[0], camera, scene)))); await nextFrame(); }
    await Promise.all(waits); await known(renderer, nextFrame); along(0.6, 'A first look…'); t0 = performance.now();
    // (every few of them waited on to their end, or the graphics card's work piles up and comes due all in one frame. The page goes on with its other work meanwhile: standing still after each was most of this part's time)
    const atOnce = ms >= 40 ? 24 : 4; let drawn = 0; const draw = async (list, holder) => {
      const lights = [], vis = [], sz = new THREE.Vector4(), tst = renderer.getScissorTest(), au = renderer.shadowMap.autoUpdate, nu = renderer.shadowMap.needsUpdate, cl = camera.layers.mask, cull = list.map((o) => o.frustumCulled); renderer.getScissor(sz);
      scene.traverse((o) => { if (o.isLight) { lights.push(o); o.layers.enable(LAYER); } }); for (const o of list) { o.layers.enable(LAYER); o.frustumCulled = false; for (let p = o; p; p = p.parent) if (!p.visible) { vis.push(p); p.visible = true; } }
      if (holder) group.add(holder); camera.layers.set(LAYER); renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1);
      try { renderer.render(scene, camera); } finally {
        renderer.setScissor(sz); renderer.setScissorTest(tst); renderer.shadowMap.autoUpdate = au; renderer.shadowMap.needsUpdate = nu; camera.layers.mask = cl; if (holder) group.remove(holder);
        for (const o of lights) o.layers.disable(LAYER); list.forEach((o, i) => { o.layers.disable(LAYER); o.frustumCulled = cull[i]; }); for (const p of vis) p.visible = false;
      }
      if (++drawn % atOnce === 0) await cardDone(renderer, nextFrame);
    };
    const inGroup = []; group.traverse((o) => { if (o.material && !(o.isInstancedMesh && !o.count)) inGroup.push(o); }); let k = 0;
    // (small things that say so, userData.look, are drawn in one go with their like: a frame each for fifty of them was most of a second. But the
    // first to be drawn by a program goes alone: that first time is the card's long one, and two of them in one frame are a stop)
    const sets = new Map(), warm = new Set(); for (const o of inGroup) { const p = renderer.properties.get(o.material).currentProgram, q = p && !warm.has(p) ? o : o.userData.look || o; warm.add(p); if (!sets.has(q)) sets.set(q, []); sets.get(q).push(o); }
    // (what is not to be seen from here, ground under the sea, a kind of rock there is none of near, and is drawn by a program that has been drawn with: handed over once you are out and about, `unseen`)
    land.update(from.position); const sees = (o) => { for (let p = o; p && p !== group; p = p.parent) if (!p.visible) return false; return true; }, once = new Set(), later = [];
    for (const list of sets.values()) { const fresh = list.some((o) => { const p = renderer.properties.get(o.material).currentProgram, n = !once.has(p); once.add(p); return n; }); if (!fresh && !list.some(sees)) { later.push(list); continue; } await draw(list); along(0.6 + 0.3 * ++k / sets.size, 'A first look…'); await breathe(); } for (const m of mods) { const list = []; m.traverse((o) => { if (o.isMesh) list.push(o); }); await draw(list, m); await breathe(); }
    for (const g of glasses) { let p; asGlass(g, () => { p = draw([g[0]], g[2].scene); }); await p; await breathe(); } await cardDone(renderer, nextFrame);
    unseen = async () => { while (later.length) { await draw(later.splice(0, 3).flat().filter((o) => o.parent)); await nextFrame(); await nextFrame(); } };
  }
  const loaded = (async () => {
    if (gentle) {
      say('plants', 'Growing the plants…'); const animals = bringAnimals(); animals.catch(() => {}); readyPlants(await work(makePlantSteps(), 480, 'Growing the plants…')); asides = null; const soon = Promise.all([programsSoon(false), animals.then(() => programsSoon())]); soon.catch(() => {}); /* (what the workers made is in its place now) */ await Promise.all([animals, asked && findHerd(), (async () => { await work(felled.ahead()); await work(berries.ahead()); if (gather) boulders = await work(makeBoulderSteps()); if (lying) await work(lying.steps(eye || camera)); })()]); await felled.ready(); if (fencing.any) await fencing.begin({ breathe: gentle ? breathe : null, eye: (eye || camera).position }); if (asked && start) await herdAhead(); await firstLook();
      while (until !== null || !st.buf) await nextFrame(); onProgress(1, 'Ready');
    } else await Promise.all([bringAnimals().catch((e) => { throw new Error('The models could not be loaded: ' + (e.message || e)); }), new Promise((go, no) => setTimeout(() => { try { readyPlants(drain(makePlantSteps())); const herdIn = asked && findHerd(); if (gather) boulders = drain(makeBoulderSteps()); if (lying) drain(lying.steps(eye || camera)); if (herdIn) herdIn.then(go, no); else go(); } catch (e) { no(new Error('The plants could not be made: ' + (e.message || e))); } }, 50))]);
    if (asked && start) while (until !== null || !st.buf) await nextFrame();          // (begun late: it is waited for, or its animals would appear out of nothing)
    if (fencing.any) await fencing.begin({ breathe: gentle ? breathe : null, eye: (eye || camera).position });
    return isle;
  })();
  if (gentle) loaded.then(() => setTimeout(() => unseen().then(tops).catch((e) => console.error(e)), 6000), () => {});
  loaded.catch((e) => onTrouble(e.message || String(e))).finally(() => away?.done());

  const isle = {
    group, scene, sun, hemi, L, loaded, frame, people(list, ways = null) { persons = list || NOBODY; minding.facing = ways; }, drowse: (id, n = 1, o = {}) => taming.drowse(id, n, o, minding.api.setting() === 'friendly'), near, nearFor, through, /* what a page is about to hang on its animals (a saddle, packs): the programmes that draw it, as it is and seen through, made ahead. A promise */ hangs(...things) { const g = new THREE.Group(); g.children = things.flatMap((o) => through.hanging(o)); return renderer.compileAsync(g, camera, scene).then(() => {}, (e) => console.warn('hung on an animal: not made ready ahead', e)); }, past: through.past /* (how far behind somebody's head a view may stand before it is in an animal: seethrough.js) */, beyond: through.beyond, fell, clearFallen, clear, pick, split, take, site, dig, get sites() { return L.sites ? L.sites.map((s) => site(s.id)).filter(Boolean) : []; }, loose: lying && lying.api, fence: fencing.api, build: building.api, planted: planted.api, tame: taming.api, nests: nesting.api, minds: minding.api, hit: minding.hit, scareOff: minding.scareOff, smell: minding.smell, smells: minding.smells, hunters: minding.hunters, fish: fishing.api, weather, saved: () => ({ ...store.saved(), ...fencing.saved(), ...building.saved(), ...taming.saved(), ...nesting.saved(), ...(sites ? { ore: sites.saved() } : {}) }), far: FAR, heightAt, waterDepthAt, waterAt, ground, seabed, waterOver, clearing: L.clearing || null, dials, setTier,
    get exposure() { return DL.exposure; }, get hour() { return hourAt(simNow()); }, get sunHour() { return fixedHour ?? hourAt(simNow()); } /* (the hour the light stands at: whoever asks whether it is day or dark asks this one; `hour` is the clock) */, get daylight() { return DL; }, show(on) { group.visible = on; },
    get paused() { return st.paused; }, pause(on) { wantPaused = st.paused = on; if (!waiting) post({ type: 'pause', on }); }, get speed() { return st.want; }, setSpeed(v) { st.want = v; st.speed = v; post({ type: 'speed', v }); },
    // (so many hours at once, and then on at 1x by itself, not a step later: hours slept. Gives the tick it ends at; `tick` is where the run is)
    pass(hours, v = 500) { const to = Math.round(st.tick + hours / 24 * TPD); st.want = 1; post({ type: 'speed', v, to }); return to; }, get tick() { return st.tick; },
    sound, get ready() { return !!(models && flats && plants && st.buf && until === null); },
    // (for the lab's page and the rigs)
    run, post, st, land, sky, seaLook, aside: away, crowd, bodies, tierOf, drawn, counts, young, nowDoing, swimmers, simNow, at, adultLen, get plants() { return plants; }, get felled() { return felled; }, get berries() { return berries; }, get boulders() { return boulders; }, get fencing() { return fencing; }, get taming() { return taming; }, get nesting() { return nesting; }, get models() { return models; }, clipsOf /* (a model's clips: seconds, and metres a second of its walk and run as made, for each metre of size) */, get flats() { return flats; }, get settings() { return S; }, get stats() { return stats; }, get landTris() { return landTris; }, get plantStats() { return pStats; }, get engine() { return engineHere; }, get herd() { return herd; }, get pose() { return lastPose; }, set fixedHour(v) { fixedHour = v; },
    // (films: the run and the drawing stepped together. film(on); before each frame filmStep(dt); skip(secs) of the run)
    get filming() { return filmT != null; },
    film(on) { if (on) { filmT = simNow() + FILM_LAG; post({ type: 'pause', on: true }); } else filmT = null; },
    filmStep(dt) { if (filmT == null) return; filmT += dt / TICK; if (engineHere) { const sim = engineHere.sim; if (sim.tick < Math.floor(filmT)) { sim.runTo(Math.floor(filmT)); post({ type: 'pause', on: true }); } } },
    skip(secs) { if (engineHere) { const sim = engineHere.sim; sim.runTo(sim.tick + Math.round(secs / TICK)); if (filmT != null) filmT = sim.tick; post({ type: 'pause', on: st.paused || filmT != null }); } },
    dispose() { for (const off of offs) off(); fencing.dispose(); if (lying) lying.dispose(); taming.dispose(); planted.dispose(); minding.dispose(); nesting.dispose(); eyes.dispose(); weather.dispose(); },
  };
  if (start && !asked) run(); else if (start && worker && hour != null) post({ type: 'land' });          // (the run has to wait for the plants: its worker reads the land meanwhile)
  return isle;
}
