// A PLACE ON CAPTAIN VEGA'S EXPLORING RUN (src/missions.js 'explore'; what each run is about: src/exploreplan.js; src/trip.js
// runs it, one place for each jump out, as the planet is the rescue run's far place). Loaded only for an exploring run.
//
// THE GAME'S MAKER (2026-11-22, EXPL1-1): "I expect that finding something on the ground will be different from finding
// a valuable asteroid field in space. But it should all be the process of following a weak signal, a hunch, or looking
// in some yet unexplored area"; (RESC1-3, of the rescue's way to the wreck) "a big beam marking the target area, like a
// green column that goes into space"; (STA2-3 A) at the other station the Explorer flies round it and looks.
//
// EACH PLACE IS MADE WHILE THE JUMP TO IT IS WORKED OUT, unseen, and shown as the wormhole's colours are all round (no
// dark screen), as the rescue's planet is, from the same shared pieces:
//   - ABOVE LAND (a moon, a canyon world, a meadow world): the Planet Lab's own planet from the place's seed
//     (src/planet/planet.js: its ground, its sky, its sun, its rocks, plants and trees). The ship comes out high over
//     it, off from its level ground, nose toward it; the sensor operator's scan is of the land below.
//     At the last place, what was found there: A CRASHED SHIP with its crew asleep in their stasis pods (the rescue
//     run's own wreck and pods: src/planet/wreckship.js, podsdraw.js), or A THING NOBODY WE KNOW MADE, standing on the
//     level ground (makeArtifact below); its scan done, THE BEAM rises on it with the arrow over the view (the
//     rescue's way to the wreck: src/planet/guide.js) and the crew's pilot flies over toward it. A NEW WORLD is the
//     land itself.
//   - OUT IN SPACE (the game's own sky, as at the rocks): A RICH ASTEROID FIELD (rocks with their ore glowing, the
//     metals' own glow colours: src/jobs/smelter.js ORE), flown over to once scanned; or THE OTHER STATION, the old one
//     in distress (kit/oldstation.js, as the Other Station Lab builds it), which the crew's pilot flies round
//     (kit/oldstation-plan.js ROUND) while its people talk by radio.
//   - THE SHIP is the Explorer itself, flown there by the shared flying and drawn as itself (src/farship.js).
//
//   const P = makePlace(ctx, opts)   ctx: { W, boarding, keeper, ship, cfg, lib, startFlying }
//     opts: { place (src/exploreplan.js: a leg's place), leg, pilot, flier, settings, onSettings, dash, run }
//   P.ready / P.failed;  P.open(view)  as the colours are all round;  P.reveal()  the scan done: the finding lit
//   P.go()  the crew's pilot flies over to the finding (or round the station);  P.held  there, holding
//   P.skip() / P.canSkip;  P.update(dt), P.aim(camera, dt), P.late(dt);  P.fl, P.matrix, P.down (never), P.words
//   P.phase  'made' | 'above' | 'fly' | 'round' | 'held';  P.state();  P.close()
//
// SETTING DOWN (PETS 6 A: "On an exploring run to a world with air, it can land, the ramp or crew door opens and you walk
// out and back, with the rescue's own walking pieces"): at the run's last place, on a world with air (never on one
// without), once it is held over what was found, P.land() brings it down onto the level ground the planet keeps for
// landing (beside an artifact, not on it): a hover, turned so its airstair's side looks out over open ground, and down,
// its legs lowered. On the ground the Explorer drawn from there is its own build set down (src/planet/explorerdown.js),
// its airstair coming down; anyone on foot aboard walks its rooms, down the airstair and out (the trip's on foot out
// here, as on a rescue: P.ground, P.foot, P.walk, P.putFoot ...: src/rescue.js's very interface). P.liftOff() (the
// trip's button, "Lift off", while nobody is outside): the airstair up and it lifts clear, then the jump home as before.
//   P.canLand, P.land(), P.liftOff(), P.ground, P.footIn, P.down; phases 'hover' | 'down' | 'ground' | 'board' | 'lift' | 'up'
// AND A PET THERE (PETS 6 B, D): now and then a dog or a cat waits on a world it sets down on (src/pets/found.js
// foundPick: only for one who has none), treats on the ground between (src/planet/petmeet.js); or their own pet comes out
// with them. Lifting off with it aboard (P.petCame: { id, kind, own }), it is theirs: the trip keeps it with them.
import * as THREE from 'three';
import { makePlanet, makeLandAsync } from './planet/planet.js';
import { clearUnder, wreckFor } from './planet/wreck.js';
import { makeWreck } from './planet/wreckship.js';
import { podsPlan, footprintTris } from './planet/pods.js';
import { makePods, onPlanet } from './planet/podsdraw.js';
import { loadPod } from '../kit/stasispod.js';
import { guideColour } from './planet/guideplan.js';
import { makeWreckGuide } from './planet/guide.js';
import { rng, subSeed } from './planet/noise.js';
import { ORE } from './jobs/smelter.js';
import { makeFarShip } from './farship.js';
import { engines } from './engines.js';
import { ENGINE, rescueFloor, surfaceOf, stepHeard } from './sounds.js';
import { gearOverGround } from './flymodel.js';
import { clearDisc, clearWay } from './planet/wreck.js';
import { CLEARING } from './planet/cover.js';
import { doorSounds } from './doorsounds.js';
import { foundPick, forcedPick, NOW as PET_NOW } from './pets/found.js';

// THE NUMBERS (m, s):
//   arrive   out of the wormhole: how far from what it comes to look at, how high over it, at least how high over the
//            ground under it (in space: how far from the field's middle)
//   cruise   how fast the crew's pilot flies over to the finding; stand: how far short of it it stops, and how high
//            over it; clear: how high it keeps over the ground on the way
//   far      the camera's far plane out there (the cloud sky is 9,000 m round)
export const PLACE = { arrive: { out: 430, up: 140, clear: 90, space: 720 }, cruise: 34, stand: { land: 105, up: 38, space: 400 }, clear: 26, far: 12000 };
// the field: how many rocks, how far round its middle they lie (flattened up and down), the biggest and the smallest;
// the spots of ore on each (more on a bigger rock), how big each is across the rock, and at most (m)
// SETTING DOWN (m, s): how high over the ground it hovers, how long the hover takes to turn it at the least, how long
// coming down takes; how far from an artifact it sets down (the artifact stands at the landing place's middle); how high
// it lifts, and how long that takes; how long it waits with its airstair down for a pet following you to come aboard
export const SETDOWN = { over: 26, turn: 3, down: 7, art: 17, up: 52, lift: 7, petWait: 20, way: 0.97 };
export const FIELD = { rocks: 46, r: 260, flat: 0.45, big: 34, small: 4, dots: [4, 14], dot: [0.035, 0.07], most: 1.6 };
const ease = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
const smoother = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * t * (t * (t * 6 - 15) + 10); };

export function makePlace(ctx, opts = {}) {
  const { W, lib = null } = ctx, place = opts.place || { where: 'land', kind: 'moon', seed: 1 }, seed = Math.max(1, Math.floor(+place.seed || 1));
  const LAND = place.where !== 'space';
  const group = new THREE.Group(); group.name = 'explore:place'; group.visible = false; W.scene.add(group);
  const st = { phase: 'made', t: 0, ready: false, failed: false, closed: false, lit: false, words: '', times: {}, lap: 0, groundReady: false, groundFailed: false, swapped: false, ground: false, drawn: false, stand: null, petWait: 0 };
  let planet = null, land = null, wreck = null, pods = null, guide = null, art = null, field = null, station = null;
  // (setting down: the Explorer set down, on foot out here, the pet; the ship's keeper and record, for its legs and hiding
  // its parked rooms while the set-down build is drawn)
  let X = null, F = null, meet = null, meetP = null, pick = null, gearUp = true;
  const { keeper = null, boarding = null, ship: S = null } = ctx, LAST = !!opts.last;
  const at = { p: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), from: new THREE.Vector3(), to: new THREE.Vector3(), target: new THREE.Vector3(), flyT: 1, a0: 0 };
  // (the water's surface where there is water: PLANETS 3)
  const ground = (x, z) => (land ? land.surfaceAt(x, z) : -1e9);
  const ship = makeFarShip(ctx, { pilot: opts.pilot, flier: opts.flier, settings: opts.settings, onSettings: opts.onSettings, dash: opts.dash, run: opts.run, ground: LAND ? ground : null });
  const R = rng(subSeed(seed, 'explore place'));

  // ── MADE, unseen ──
  (async () => {
    const t0 = performance.now();
    if (LAND) {
      land = await makeLandAsync(seed, place.kind || null);
      if (st.closed) return;
      let Wk = null, plan = null, pick = null, podFile = null;
      if (place.show === 'wreck') {
        // (the rescue run's own crashed ship and stasis pods: the same pieces in the same order as src/rescue.js)
        pick = wreckFor(seed); podFile = loadPod().catch((e) => { console.error('explore: the stasis pod did not come', e); return null; });
        Wk = await makeWreck({ land, ship: pick.ship, pieces: pick.pieces });
        plan = podsPlan(land, seed, Wk.forPods);
        clearUnder(land, footprintTris(plan));
      }
      if (st.closed) return;
      planet = await makePlanet({ renderer: W.renderer, scene: group, land, quality: W.quality });
      if (st.closed) { planet.dispose(); return; }
      const L = land.landing;
      at.target.set(L.x, L.y, L.z);
      if (Wk) {
        wreck = Wk.draw({ scene: group, ground: planet.ground, sky: planet.dome, sunDir: planet.sunDir, paint: pick.paint });
        if (await podFile && !st.closed) pods = await makePods({ plan, scene: group, ground: planet.ground, sky: planet.dome, sunDir: planet.sunDir, paint: wreck.paintId });
        if (st.closed) return;
        if (wreck.site) at.target.set(wreck.site.x, ground(wreck.site.x, wreck.site.z), wreck.site.z);
        if (pods && lib) pods.fill(lib).catch((e) => console.error('explore: the sleepers did not come', e));
      }
      if (place.show === 'artifact') { art = makeArtifact(seed, planet); art.group.position.set(L.x, L.y - 0.4, L.z); group.add(art.group); }
      // (the way to it: the beam and the arrow, in a colour unlike the ground; lit once the scan finds it)
      if (place.show === 'wreck' || place.show === 'artifact') {
        guide = makeWreckGuide({ scene: group, ground: planet.ground, colour: guideColour(land.palette), at: [at.target.x, at.target.y, at.target.z], root: document.body,
          // (the radar in the corner kept under the captain's words, which come up at the top: on the right on a wide
          // screen, on the left of a phone's and across most of it)
          bounds: () => ({ left: 0, top: innerWidth <= 640 ? 250 : 236, right: innerWidth, bottom: innerHeight }), label: place.show === 'wreck' ? 'Wreck' : 'Find' });
        guide.show(false);
      }
    } else if (place.show === 'station') {
      const [{ buildOldStation }, { OLD_LOOK, OLD_VIEWS }, { hullMaterials }, { shieldMaterial }] = await Promise.all([import('../kit/oldstation.js'), import('../kit/oldstation-plan.js'), import('../kit/hull.js'), import('../kit/materials.js')]);
      if (st.closed) return;
      const mats = hullMaterials(OLD_LOOK), shield = shieldMaterial();
      const S = buildOldStation(OLD_LOOK, mats, { shield, seed: 7 });
      group.add(S.group); station = { S, mats, shield, view: OLD_VIEWS.approach };
      at.target.set(0, 6, 0);
    } else {
      field = makeField(seed); group.add(field.group);
      at.target.set(0, 0, 0);
    }
    // (out in space, the station's own sun lights what is out there, as the Other Station Lab lights it)
    if (!LAND) {
      const sun = new THREE.DirectionalLight(0xfff0dc, 3.0), fill = new THREE.HemisphereLight(0xa9b8d6, 0x2a3038, 0.9);
      sun.position.set(300, 420, 160); sun.target.position.set(0, 0, 0); group.add(sun, sun.target, fill);
    }
    plot();
    st.times.made = Math.round(performance.now() - t0);
    st.ready = true;
    // (a world with air at the run's last place: the ground to walk on made ahead, unseen, as a rescue's is)
    if (canLandHere()) await makeGround();
  })().catch((e) => { console.error(e); if (window.oops) window.oops(e); st.failed = true; });
  function canLandHere() { return LAND && LAST && !!land && land.kind.air !== false && !!planet && !!keeper && !!boarding && !!S && !st.closed; }
  async function makeGround() {
    const t0 = performance.now();
    try {
      const [{ makeExplorerDown }, { makeOnFoot }, { makePeopleShadows }] = await Promise.all([import('./planet/explorerdown.js'), import('./planet/onfoot.js'), import('./planet/groundshadow.js')]);
      if (st.closed) return;
      const L = land.landing;
      X = await makeExplorerDown({ scene: group, renderer: W.renderer, camera: W.camera, ground: planet.ground, sky: planet.dome, sunDir: planet.sunDir, stand: { x: L.x, y: L.y, z: L.z, yaw: 0 }, quality: W.quality });
      if (st.closed) { X.dispose(); X = null; return; }
      X.group.visible = false;
      const near0 = W.camera.near;
      F = await makeOnFoot({ planet, scene: group, camera: W.camera, lib, recipe: opts.recipe || null, wreck, pods, medic: X });
      W.camera.near = near0; W.camera.updateProjectionMatrix();
      if (st.closed) { F.dispose(); F = null; return; }
      F.player.c.root.visible = false;
      // (the artifact is solid: walked round, never through)
      if (art) { art.group.updateMatrixWorld(true); const g = art.solid(); F.walls.add('artifact', { solid: [g] }); }
      st.shades = makePeopleShadows({ ground: planet.ground });
      // (a pet waiting here, now and then, for one who has none; or their own, who comes out with them)
      pick = opts.own ? { ...opts.own, own: true } : foundPick(subSeed(seed, 'pet') ^ (opts.runSeed || 0), { taken: PET_NOW.taken, has: false, air: true });
      // (the rigs: ?petfind=dog, cat or a model's id, a pet waiting here whatever the dice say; ?petfind=0, none)
      { const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('petfind') : null; if (q && !opts.own) pick = q === '0' ? null : forcedPick(q, PET_NOW.taken); }
      st.times.ground = Math.round(performance.now() - t0);
      st.groundReady = true;
    } catch (e) { console.error('explore: the ground to walk on could not be made', e); st.groundFailed = true; }
  }

  // WHERE IT COMES OUT: off from what it came to look at, high over it, its nose toward it; and where the crew's pilot
  // stops short of it once it is found
  function plot() {
    if (station) {
      const v = station.view.at; at.from.set(v[0], v[1], v[2]); at.a0 = Math.atan2(v[2], v[0]);
      at.dir.set(at.target.x - v[0], 0, at.target.z - v[2]).normalize();
      at.p.copy(at.from); return;
    }
    const a = R() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    at.dir.set(dx, 0, dz);
    if (LAND) {
      const A = PLACE.arrive, ax = at.target.x - dx * A.out, az = at.target.z - dz * A.out;
      at.from.set(ax, Math.max(at.target.y + A.up, ground(ax, az) + A.clear), az);
      const S = PLACE.stand.land, hx = at.target.x - dx * S, hz = at.target.z - dz * S;
      at.to.set(hx, Math.max(at.target.y + PLACE.stand.up, ground(hx, hz) + PLACE.clear + 10), hz);
    } else {
      at.from.set(-dx * PLACE.arrive.space, 40, -dz * PLACE.arrive.space);
      at.to.set(-dx * PLACE.stand.space, 18, -dz * PLACE.stand.space);
    }
    at.flyT = at.from.distanceTo(at.to) / PLACE.cruise * 1.5 + 2;
    at.p.copy(at.from);
  }
  // (its nose a little down toward what it came to look at, so it is in sight from the seat: eased as it flies)
  let pitch = null;
  const put = (dt = 0) => {
    const h = Math.hypot(at.target.x - at.p.x, at.target.z - at.p.z) || 1, want = Math.max(-0.45, Math.min(0.15, (at.target.y - at.p.y) / h));
    pitch = pitch == null || !dt ? want : pitch + (want - pitch) * Math.min(1, dt * 1.5);
    ship.put([at.p.x, at.p.y, at.p.z], [at.dir.x, pitch, at.dir.z]);
  };

  // ── AS THE COLOURS ARE ALL ROUND: shown, the ship there ──
  const kept = { sky: null, fill: null, exposure: null, alone: null };
  function open(view = 'cockpit') {
    if (!st.ready || ship.fl || st.closed) return false;
    if (LAND) {
      // (above land: the station's own sky and light put away, the planet's own)
      kept.sky = W.sky && W.sky.object ? W.sky.object.visible : null; if (W.sky && W.sky.object) W.sky.object.visible = false;
      kept.fill = W.fill ? W.fill.visible : null; if (W.fill) W.fill.visible = false;
      kept.exposure = W.renderer.toneMappingExposure; W.renderer.toneMappingExposure = planet.exposure;
    }
    group.visible = true;
    ship.open(view, at.p.toArray(), at.dir.toArray());
    st.phase = 'above'; st.t = 0; put();
    if (planet) { planet.update(W.camera, 0); planet.relayNow(W.camera); }
    return true;
  }
  const who = String(opts.flier || 'The pilot');
  const WORDS = { fly: () => `${who} flies closer`, round: () => `${who} flies round the station`, held: () => '' };
  function setPhase(p) { st.phase = p; st.t = 0; st.words = WORDS[p] ? WORDS[p]() : ''; }

  // ── SETTING DOWN (PETS 6 A) ─────────────────────────────────────────────────────────────────────────────────────────
  const DOWN = ['down', 'ground', 'board'];
  const _X = new THREE.Matrix4(), _i = new THREE.Matrix4(), _n = new THREE.Vector3();
  // (where a point of the ship as parked is now: the set-down build's own frame while it stands here)
  const frameNow = () => (st.swapped && X ? X.M : ship.matrix);
  const sd = { from: new THREE.Vector3(), hover: new THREE.Vector3(), ground: new THREE.Vector3(), up: new THREE.Vector3(), yaw0: 0, yaw: 0, flyT: 1 };
  const nose = (yaw) => [Math.sin(yaw), 0, Math.cos(yaw)];
  const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // where: the landing place's middle (an artifact standing there: beside it, across the way it was come to); its
  // airstair's side (port, the kit's +x) looking away from what was found, out over open ground
  function setDown() {
    if (!api.canLand) return false;
    const L = land.landing;
    let x = L.x, z = L.z;
    if (art) { x = L.x - at.dir.z * SETDOWN.art; z = L.z + at.dir.x * SETDOWN.art; }
    const ox = x - at.target.x, oz = z - at.target.z, ol = Math.hypot(ox, oz);
    const ux = ol > 1 ? ox / ol : -at.dir.x, uz = ol > 1 ? oz / ol : -at.dir.z;
    sd.yaw = Math.atan2(-uz, ux); sd.yaw0 = Math.atan2(at.dir.x, at.dir.z);
    sd.ground.set(x, ground(x, z), z); sd.hover.set(x, sd.ground.y + SETDOWN.over, z); sd.up.set(x, sd.ground.y + SETDOWN.up, z);
    sd.from.copy(at.p); sd.flyT = Math.max(SETDOWN.turn, sd.from.distanceTo(sd.hover) / PLACE.cruise * 1.5 + 2);
    st.stand = { x, y: sd.ground.y, z, yaw: sd.yaw };
    // (the ground there made ready while it comes down, unseen: the build put where it will stand, nothing under it, and
    // the pet (if there is one) and its treats laid out, so it is seen waiting as the ship comes down)
    X.place(st.stand, { down: false });
    clearDisc(land, x, z, CLEARING.pad); land.start = { x, z }; land.walks = [];
    planet.relayNow(W.camera);
    if (pick) makeMeet();
    setPhase('hover');
    return true;
  }
  async function makeMeet() {
    try {
      const { makePetMeet } = await import('./planet/petmeet.js');
      if (st.closed) return;
      const own = !!pick.own;
      meetP = makePetMeet({ W, walls: F.walls, ship: X, land, planet, pick, own, seed: (subSeed(seed, 'pet meet') ^ (opts.runSeed || 0)) >>> 0, usable: ctx.usable || null,
        clear: (a, b) => { clearWay(land, a, b); planet.relayNow(W.camera); }, clearAt: (x, z, r) => { clearDisc(land, x, z, r); planet.relayNow(W.camera); } });
      const M = await meetP; await M.ready;
      if (st.closed) { M.dispose(); return; }
      meet = M; if (own) PET_NOW.out = true;
    } catch (e) { console.error('explore: the pet out here could not be made', e); }
  }
  // the Explorer set down drawn in its very place, its airstair coming down; its rooms and the ground walkable
  function swap() {
    X.place(st.stand, { down: false }); X.group.visible = true; X.ramp(1);
    kept.alone = W.alone; W.alone = []; boarding.hold(S.id, true);
    st.swapped = true; st.ground = true; doorsHeard(true);
  }
  // and up: its airstair shut; still the set-down build drawn, carried with the ship as it lifts, until the jump home
  function unswap() {
    st.swapped = false; st.drawn = true; doorsHeard(false);
    // (the pet aboard as it lifts: theirs (one met here) and carried home; their own back asleep on its bunk aboard)
    if (meet) {
      const s = meet.state();
      if (s.stage === 'follow' && s.aboard) { st.petCame = { id: pick.id, kind: pick.kind, own: !!pick.own }; st.carryFrom = X.M.clone().invert(); }
      else { if (pick.own) st.petCame = { id: pick.id, kind: pick.kind, own: true, fetched: true }; meet.dispose(); meet = null; }
    }
    PET_NOW.out = false;
  }
  function liftOff() {
    if (st.phase !== 'ground') return false;
    setPhase('board'); st.petWait = 0;
    return true;
  }
  const doorsHeard = (on) => { const f = () => X.M; doorSounds.watch('explorerdown:hull', on && X ? X.built.doors : null, f); doorSounds.watch('explorerdown:cabin', on && X && X.cabin ? X.cabin.built.doors : null, f); };
  // (each frame while it comes down, stands, or lifts: where the ship is, its legs, the ground's own parts)
  function downStep(dt) {
    const P = st.phase;
    let yaw = sd.yaw;
    if (P === 'hover') {
      const k = smoother(st.t / sd.flyT);
      at.p.lerpVectors(sd.from, sd.hover, k); at.p.y = Math.max(at.p.y, ground(at.p.x, at.p.z) + PLACE.clear * (1 - ease((k - 0.85) / 0.15)));
      yaw = sd.yaw0 + wrapA(sd.yaw - sd.yaw0) * ease(st.t / sd.flyT);
      if (k >= 1) setPhase('down');
    } else if (P === 'down') {
      const k = ease(st.t / SETDOWN.down);
      at.p.lerpVectors(sd.hover, sd.ground, k);
      if (k >= 1) { at.p.copy(sd.ground); setPhase('ground'); }
    } else if (P === 'ground' || P === 'board') {
      at.p.copy(sd.ground);
      if (!st.swapped && !st.drawn) { if (st.groundReady) swap(); }
      if (P === 'board' && st.swapped) {
        // (a pet following them, still outside: the airstair stays down a while for it to come aboard)
        const s = meet ? meet.state() : null, waits = s && s.stage === 'follow' && !s.aboard && st.petWait < SETDOWN.petWait;
        st.petWait += dt;
        if (!waits) {
          st.ground = false; X.ramp(0);
          if (X.wayT <= 0.001) { unswap(); setPhase('lift'); }
        }
      }
    } else if (P === 'lift') {
      const k = ease(st.t / SETDOWN.lift);
      at.p.lerpVectors(sd.ground, sd.up, k);
      if (k >= 1) { at.p.copy(sd.up); setPhase('up'); }
    } else if (P === 'up') { at.p.copy(sd.up); at.p.y += Math.sin(st.t * 1.6) * 0.12; }
    at.dir.set(...nose(yaw));
    ship.put([at.p.x, at.p.y, at.p.z], [at.dir.x, 0, at.dir.z]);
    // (its legs: down near the ground, up above it)
    if (keeper && keeper.gear) { const h = at.p.y - ground(at.p.x, at.p.z); gearUp = !DOWN.includes(P) && gearOverGround(h, gearUp); keeper.gear(gearUp, dt); }
    engines.own(ship.fl.S, DOWN.includes(P) ? rescueFloor('pods') : ENGINE.aloft);
    st.words = DOWN_WORDS[P] ? DOWN_WORDS[P]() : '';
  }
  const kindWord = () => (pick ? pick.kind : 'pet');
  const DOWN_WORDS = {
    hover: () => `${who} sets the Explorer down`, down: () => `${who} sets the Explorer down`,
    ground: () => { const s = meet ? meet.state() : null; if (s && !s.own && s.stage !== 'follow') return `A ${kindWord()} is watching: treats lie on the ground`; if (s && s.stage === 'follow') return `The ${kindWord()} is with you`; return opts.outside && opts.outside() ? '' : 'Down on the ground: look round, or lift off'; },
    board: () => (st.ground && meet ? `Waiting for the ${kindWord()} to come aboard` : 'The airstair comes up'),
    lift: () => `${who} takes us up`, up: () => '',
  };

  const api = {
    get ready() { return st.ready; }, get failed() { return st.failed; }, get phase() { return st.phase; }, get words() { return st.words; },
    get fl() { return ship.fl; }, get matrix() { return frameNow(); }, get down() { return DOWN.includes(st.phase); }, get held() { return st.phase === 'held'; },
    // (setting down: src/rescue.js's interface, for the trip's on foot out here)
    get canLand() { return st.groundReady && !!X && !!F && st.phase === 'held'; },
    get willLand() { return canLandHere() && !st.groundFailed && !st.groundReady; },
    get ground() { return st.ground && !!F; }, get foot() { return F ? F.player : null; }, get footIn() { return !!(F && X && X.inside(F.player.pos)); },
    get onfoot() { return F; }, get explorer() { return X; }, get meet() { return meet; }, get petCame() { return st.petCame || null; },
    toPlanet: (v) => v.applyMatrix4(_X.multiplyMatrices(frameNow(), _i.copy(S.M).invert())),
    toStation: (v) => v.applyMatrix4(_X.multiplyMatrices(S.M, _i.copy(frameNow()).invert())),
    surface: (p) => { if (!land || !X || !st.swapped) return 'metal'; if (X.inside(p)) return 'metal'; if (p.y > land.heightAt(p.x, p.z) + 0.25) return 'metal'; return surfaceOf(land, p.x, p.z); },
    heardStep: () => stepHeard({ air: true, own: false, walkerOut: false, earsOut: false }),
    land: setDown, liftOff,
    walk(dt, { move = null, run = false, look = null, zoom = 0, others = [] } = {}) {
      if (!F || st.closed) return;
      // (a rig walking them somewhere, walkTo: straight at each next point of the way worked out, as the old station's)
      let yaw = null;
      if (F.way) {
        while (F.way.length && Math.hypot(F.way[0].x - F.player.pos.x, F.way[0].z - F.player.pos.z) < 0.22) F.way.shift();
        if (F.way.length) { move = { x: 0, y: 1, mag: 1 }; yaw = Math.atan2(F.way[0].x - F.player.pos.x, F.way[0].z - F.player.pos.z); } else F.way = null;
      }
      F.update(dt, { move, run, look, zoom, others, yaw });
      const c = W.camera; if (c.near !== 0.08 || c.far !== PLACE.far) { c.near = 0.08; c.far = PLACE.far; c.updateProjectionMatrix(); }
    },
    // (for the rigs: the crew member on foot out here walked to a spot by the way the walls work out; walking: still on it)
    walkTo(at) { if (!F || !st.ground) return 0; const to = F.walls.snap(at[0], at[1] + 0.5, at[2], 2.5, 0.15), way = to ? F.walls.path(F.player.pos, to) : null; F.way = way && way.length ? [...way] : null; return F.way ? F.way.length : 0; },
    get walking() { return !!(F && F.way); },
    putFoot(pos, heading = 0) { if (!F) return false; F.put(pos, heading); F.player.c.root.visible = true; st.footPut = true; return true; },
    hideFoot() { if (F) F.player.c.root.visible = false; st.footPut = false; },
    get skipWords() {
      if (!ship.fl || st.closed) return null;
      if (st.phase === 'fly' || st.phase === 'round') return 'Skip ahead';
      if (st.phase === 'ground' && !(opts.outside && opts.outside())) return 'Lift off';
      return null;
    },
    // (what the trip asks of any far place, a rescue's planet's own: nobody to bring aboard here, nothing at the controls)
    get count() { return { aboard: 0, of: 0 }; }, get atControls() { return false; },
    get canSkip() { return !!api.skipWords; },
    leg: opts.leg ?? 0, place,
    open,
    // THE SCAN DONE: what it found is lit (the beam on a find on the ground)
    reveal() { if (st.lit) return; st.lit = true; if (guide) guide.light(true); },
    // OVER TO IT: the crew's pilot flies over toward the finding and holds there; round the station, once round
    go() {
      if (st.phase !== 'above') return false;
      if (station) { setPhase('round'); return true; }
      // (a new world, or a place on the way, is the land itself: it stays where it is)
      if (!guide && !field) { at.to.copy(at.from); setPhase('held'); return true; }
      setPhase('fly'); return true;
    },
    // ALL AT ONCE: there, holding
    skip() {
      if (!api.canSkip) return false;
      if (st.phase === 'ground') return liftOff();
      if (st.phase === 'round') { st.lap = 1; roundAt(1); } else at.p.copy(at.to);
      setPhase('held'); put();
      return true;
    },
    update(dt) {
      if (!ship.fl || st.closed) return;
      st.t += dt;
      if (DOWN.includes(st.phase) || st.phase === 'lift' || st.phase === 'up' || st.phase === 'hover') { downStep(dt); return; }
      if (st.phase === 'fly') {
        const k = smoother(st.t / at.flyT);
        at.p.lerpVectors(at.from, at.to, k);
        if (LAND) at.p.y = Math.max(at.p.y, ground(at.p.x, at.p.z) + PLACE.clear);
        if (k >= 1) { at.p.copy(at.to); setPhase('held'); }
      } else if (st.phase === 'round') {
        const lap = station ? 70 : 60; st.lap = Math.min(1, st.t / lap); roundAt(st.lap);
        if (st.lap >= 1) setPhase('held');
      } else {
        // (holding where it is: a slow bob)
        const base = st.phase === 'held' ? (station ? null : at.to) : at.from;
        if (base) { at.p.copy(base); at.p.y += Math.sin(st.t * 1.6) * 0.12; }
      }
      put(dt);
      // (the Explorer's engine: moved here by the run, its flight model at rest, so by how the run moves it; held up over
      // land, idling held still out in space: src/engines.js)
      engines.own(ship.fl.S, LAND ? ENGINE.aloft : 0);
    },
    aim(camera, dt) {
      if (!ship.fl || st.closed) return;
      ship.fl.aim(camera, dt);
      if (camera.far !== PLACE.far) { camera.far = PLACE.far; camera.updateProjectionMatrix(); }
    },
    // just before the picture (after the trip's own camera, on foot aboard too): the planet laid out round the eye
    late(dt = 1 / 60) {
      if (!ship.fl || st.closed) return;
      const c = W.camera; if (c.far !== PLACE.far) { c.far = PLACE.far; c.updateProjectionMatrix(); }
      const onFoot = !!(opts.walking && opts.walking() && F && st.ground);
      if (planet) planet.update(c, dt, { shadows: false, ship: at.p, walker: onFoot ? F.player : null }); if (pods) pods.update(c, dt);
      // (the Explorer set down: its airstair and its doors, for whoever is nearest each (the crew member on foot out
      // here, the pet, and anyone on foot in the rooms as the ship is parked, where the set-down one has them))
      if (X && (st.swapped || st.drawn)) {
        const eyes = [];
        if (onFoot) eyes.push(F.player.pos);
        if (meet) meet.eyes(eyes);
        if (opts.eyes) { _X.multiplyMatrices(X.M, _i.copy(S.M).invert()); for (const v of opts.eyes()) eyes.push(v.clone().applyMatrix4(_X)); }
        X.update(dt, c, eyes);
        if (st.drawn) { X.group.matrix.copy(frameNow()); X.group.matrixWorldNeedsUpdate = true; }
        // (the pet aboard as it lifts: carried with the ship, drawn in its cabin until the jump home)
        if (st.drawn && meet && st.carryFrom) meet.carry(_X.multiplyMatrices(frameNow(), st.carryFrom));
      }
      // (the pet: what it does, round the crew member on foot out here)
      if (meet && st.swapped) meet.update(dt, onFoot ? F.player : null, c);
      else if (meet) meet.update(dt, null, c);
      if (st.shades) st.shades.sync(st.swapped && F ? [F.player.c] : [], X ? X.inside : null);
      if (guide) guide.update(c, dt, {});
      if (art) art.update(dt); if (field) field.update(dt);
      // (the shadows' pictures last, after everything that casts has moved: src/planet/groundshadow.js)
      if (planet) planet.drawShadows(c);
    },
    state: () => ({ phase: st.phase, t: +st.t.toFixed(2), ready: st.ready, failed: st.failed, seed, where: place.where, kind: land ? land.kind.id : place.show, show: place.show || null, lit: st.lit,
      wreck: wreck ? wreck.ship : null, pods: pods ? pods.pods.length : 0, artifact: !!art, field: field ? field.rocks : 0, station: !!station, lap: +st.lap.toFixed(3),
      p: at.p.toArray().map((v) => +v.toFixed(1)), up: land ? +(at.p.y - ground(at.p.x, at.p.z)).toFixed(1) : null, target: at.target.toArray().map((v) => +v.toFixed(1)),
      dist: +Math.hypot(at.p.x - at.target.x, at.p.z - at.target.z).toFixed(1), view: ship.fl ? ship.fl.view : null, guide: guide ? guide.state() : null, times: st.times, words: st.words,
      canLand: api.canLand, groundReady: st.groundReady, swapped: st.swapped, ground: api.ground, stand: st.stand, way: X ? +X.wayT.toFixed(2) : null, pick: pick ? { id: pick.id, kind: pick.kind, own: !!pick.own } : null, meet: meet ? meet.state() : null, petCame: st.petCame || null }),
    close() {
      if (st.closed) return; st.closed = true;
      if (st.swapped || st.drawn) { W.alone = kept.alone; boarding.hold(S.id, false); st.swapped = st.drawn = false; }
      doorsHeard(false);
      if (meet) { meet.dispose(); meet = null; } PET_NOW.out = false;
      if (st.shades) { st.shades.dispose(); st.shades = null; }
      if (F) { F.dispose(); F = null; } if (X) { X.dispose(); X = null; }
      ship.close();
      if (kept.sky != null && W.sky && W.sky.object) W.sky.object.visible = kept.sky;
      if (kept.fill != null && W.fill) W.fill.visible = kept.fill;
      if (kept.exposure != null) W.renderer.toneMappingExposure = kept.exposure;
      if (guide) guide.dispose(); if (pods) pods.dispose(); if (wreck) wreck.dispose(); if (art) art.dispose(); if (field) field.dispose();
      if (station) { station.S.dispose(); for (const m of new Set(Object.values(station.mats))) if (m && m.dispose) m.dispose(); if (station.shield && station.shield.dispose) station.shield.dispose(); }
      if (planet) planet.dispose();
      group.removeFromParent(); guide = pods = wreck = planet = art = field = station = null;
    },
  };
  // ROUND THE STATION (kit/oldstation-plan.js ROUND): from where it came out, once round, nose toward its middle
  function roundAt(k) {
    const a = at.a0 + k * Math.PI * 2, r = Math.hypot(at.from.x, at.from.z), y = at.from.y + (55 - at.from.y) * ease(k * 4);
    at.p.set(Math.cos(a) * r, y, Math.sin(a) * r);
    at.dir.set(at.target.x - at.p.x, 0, at.target.z - at.p.z).normalize();
  }
  return api;
}

// A THING NOBODY WE KNOW MADE (the exploring run's alien artifact): a tall dark spire of eight faces, leaning a little,
// cut with glowing lines of writing that slowly pulse, a ring of the same light at its foot. Built here (nothing like
// it exists in the kit); lit by the planet's own sun and sky.
export function makeArtifact(seed = 1, planet = null) {
  const R = rng(subSeed(seed, 'artifact')), group = new THREE.Group(); group.name = 'explore: the artifact';
  const own = [];
  // the spire: eight faces, wider at its foot, its top cut at a slant
  const H = 15 + R() * 5, r0 = 2.6, r1 = 1.1, n = 8, pos = [];
  const ring = (y, r, tw) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + tw; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const A = ring(0, r0, 0), B = ring(H * 0.62, (r0 + r1) / 2, 0.08), C = ring(H, r1, 0.16).map((p, i) => [p[0], p[1] - (i < n / 2 ? i : n - i) * 0.35, p[2]]);
  // (each face wound to face outward: the rings go round anticlockwise seen from above)
  const quad = (a, b, c, d) => pos.push(...a, ...c, ...b, ...a, ...d, ...c);
  for (const [L0, L1] of [[A, B], [B, C]]) for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(L0[i], L0[j], L1[j], L1[i]); }
  const top = C.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; pos.push(...C[i], ...top, ...C[j]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x15181f, roughness: 0.38, metalness: 0.65, flatShading: true });
  const spire = new THREE.Mesh(geo, mat); group.add(spire); own.push(geo, mat);
  // the writing: short glowing strokes on its faces, in rows, as lines of marks nobody can read
  const glow = new THREE.MeshBasicMaterial({ color: 0x6ff3ff, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  const marks = [], up = new THREE.Vector3(), out = new THREE.Vector3();
  for (let f = 0; f < n; f++) {
    const a = ((f + 0.5) / n) * Math.PI * 2 + 0.04;
    for (let row = 0; row < 7; row++) {
      const y = 1.6 + row * 1.25; if (y > H * 0.6) break;
      const r = r0 + ((r0 + r1) / 2 - r0) * (y / (H * 0.62)) + 0.03, w = 0.25 + R() * 0.5;
      if (R() < 0.25) continue;
      out.set(Math.cos(a), 0, Math.sin(a)); up.set(-Math.sin(a), 0, Math.cos(a));
      const cx = out.x * r * Math.cos(Math.PI / n), cz = out.z * r * Math.cos(Math.PI / n), off = (R() - 0.5) * 0.6;
      const p = [[cx + up.x * (off - w), y, cz + up.z * (off - w)], [cx + up.x * (off + w), y, cz + up.z * (off + w)], [cx + up.x * (off + w), y + 0.12 + R() * 0.25, cz + up.z * (off + w)], [cx + up.x * (off - w), y + 0.12, cz + up.z * (off - w)]];
      marks.push(...p[0], ...p[2], ...p[1], ...p[0], ...p[3], ...p[2]);
    }
  }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(marks, 3));
  const writing = new THREE.Mesh(mg, glow); writing.renderOrder = 3; group.add(writing); own.push(mg, glow);
  // the ring of light at its foot
  const rg = new THREE.RingGeometry(r0 + 1.2, r0 + 1.7, 48); rg.rotateX(-Math.PI / 2);
  const rm = new THREE.MeshBasicMaterial({ color: 0x6ff3ff, toneMapped: false, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const foot = new THREE.Mesh(rg, rm); foot.position.y = 0.45; foot.renderOrder = 3; group.add(foot); own.push(rg, rm);
  group.rotation.set((R() - 0.5) * 0.08, R() * Math.PI * 2, (R() - 0.5) * 0.08);
  // (lit as what stands on the planet is lit: its sun and sky where it stands, and the haze of its air)
  if (planet && planet.ground) onPlanet(mat, { ground: planet.ground, sky: planet.dome, kind: 'artifact' });
  let clock = 0;
  return {
    group, height: H,
    // (its spire as it stands, in the world: what a person on foot meets of it)
    solid: () => { const g = geo.clone(); g.applyMatrix4(spire.matrixWorld); return g; },
    update(dt) { clock += dt; const k = 0.62 + 0.38 * Math.sin(clock * 1.3); glow.opacity = 0.55 + 0.4 * k; rm.opacity = 0.3 + 0.3 * k; },
    dispose() { for (const o of own) o.dispose(); group.removeFromParent(); },
  };
}

// A RICH ASTEROID FIELD, out in space: rocks of every size round a middle, flattened up and down a little, each with a
// few spots of ore glowing in its metal's own colour (src/jobs/smelter.js ORE: the mining run's glow), slowly turning
export function makeField(seed = 1) {
  const R = rng(subSeed(seed, 'field')), group = new THREE.Group(); group.name = 'explore: the field';
  const own = [], rocks = [], metals = Object.keys(ORE);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5650, roughness: 0.92, metalness: 0.05, flatShading: true });
  own.push(rockMat);
  const dots = [];
  for (let i = 0; i < FIELD.rocks; i++) {
    const s = FIELD.small + Math.pow(R(), 2.6) * (FIELD.big - FIELD.small);
    const g = new THREE.IcosahedronGeometry(1, s > 14 ? 2 : 1), P = g.attributes.position, v = new THREE.Vector3();
    const a = R() * 9, b = R() * 9, sq = [0.8 + R() * 0.5, 0.65 + R() * 0.35, 0.8 + R() * 0.5];
    for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).normalize(); const r = 1 + 0.16 * Math.sin(v.x * 3.1 + a) * Math.cos(v.y * 2.7 + b) + 0.1 * Math.sin(v.z * 5.3 + a); P.setXYZ(k, v.x * r * sq[0], v.y * r * sq[1], v.z * r * sq[2]); }
    g.computeVertexNormals(); own.push(g);
    const m = new THREE.Mesh(g, rockMat);
    const ang = R() * Math.PI * 2, d = Math.sqrt(R()) * FIELD.r;
    m.position.set(Math.cos(ang) * d, (R() - 0.5) * 2 * FIELD.r * FIELD.flat, Math.sin(ang) * d); m.scale.setScalar(s); m.rotation.set(R() * 6, R() * 6, R() * 6);
    group.add(m); rocks.push({ m, spin: new THREE.Vector3((R() - 0.5) * 0.06, (R() - 0.5) * 0.06, (R() - 0.5) * 0.06) });
    // (its ore: a few spots on its skin, all of one metal or two)
    const metal = metals[Math.floor(Math.pow(R(), 1.6) * metals.length)], n = Math.min(FIELD.dots[1], FIELD.dots[0] + Math.floor(R() * 4 + s / 4));
    for (let k = 0; k < n; k++) { v.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); dots.push({ rock: m, at: v.clone().multiply(new THREE.Vector3(...sq)).multiplyScalar(0.98), size: Math.min(FIELD.most / s, FIELD.dot[0] + R() * (FIELD.dot[1] - FIELD.dot[0])), colour: new THREE.Color(ORE[k % 3 === 2 ? metals[Math.floor(R() * metals.length)] : metal].glow) }); }
  }
  // the ore: one glowing piece for each spot, all in one draw, riding their rocks
  const dg = new THREE.OctahedronGeometry(1, 0), dm = new THREE.MeshBasicMaterial({ toneMapped: false });
  const glow = new THREE.InstancedMesh(dg, dm, dots.length); glow.frustumCulled = false; own.push(dg, dm);
  dots.forEach((d, i) => glow.setColorAt(i, d.colour.clone().multiplyScalar(1.6)));
  group.add(glow);
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
  function place() {
    dots.forEach((d, i) => { _p.copy(d.at).applyMatrix4(d.rock.matrixWorld); const sc = d.size * d.rock.scale.x; _s.setScalar(sc); _q.copy(d.rock.quaternion); _m.compose(_p, _q, _s); glow.setMatrixAt(i, _m); });
    glow.instanceMatrix.needsUpdate = true;
  }
  group.updateMatrixWorld(true); place();
  return {
    group, rocks: rocks.length,
    update(dt) { for (const r of rocks) { r.m.rotation.x += r.spin.x * dt; r.m.rotation.y += r.spin.y * dt; r.m.rotation.z += r.spin.z * dt; } group.updateMatrixWorld(true); place(); },
    dispose() { for (const o of own) o.dispose(); glow.dispose(); group.removeFromParent(); },
  };
}
