// MATHOZOIC ISLAND, the first slice: "Play the opening walk yourself, then walk out of the control room door onto the island among living
// dinosaurs, in first or third person, through a day and a night." It is three labs in one scene, imported from where they stand: the
// Wormhole Lab (the rooms, the experiment, what the ball left), the Dino Lab's island (the land, the plants, the animals, the day) and the
// Hologram UI Lab (the sign at the door, the marker over your partner), with Pi Nebula's people and walking. This file owns what a page
// owns: the one renderer, the camera, the one sun, and the order of things. The rules are in the files beside it, each without a page:
//   opening.js the steps and what each waits for   meeting.js the talk   guide.js, follow.js your partner   stops.js what stops a walker
//   door.js the door by hand   quality.js the governor's tables   light.js people in the dark   place.js where the lab lands
//   carry.js what you carry and the calls to pick things up   needs.js food and water   ground.js what you put down   save.js the save   rules.js
//   every number nobody has decided yet
// In the address: ?you=woman, ?q=potato|normal|gaming, ?place=0|1|2; for the rigs: ?hold (no loop: __game.step(dt), .draw()), ?worker=0,
// ?at=follow|window|dark|out (the opening taken up there; nothing is saved unless ?save=1 is there too), ?hour=, ?quick (no talk), ?mute=1
// ?new begins again from the conference table; ?give=wood:4,berries:20 what you carry besides; ?take=wood:4,stone:3 those come up the beam from in
// front of you once you are out; ?food=20, ?drink=30, ?math=0
import * as THREE from 'three';
import { makeWalls } from '../../pi-nebula/src/walls.js';
import { shine } from '../../pi-nebula/src/player.js';
import { loadCrew } from '../../pi-nebula/kit/crew.js';
import { makeInput } from '../../shared/input.js';
import { runRestored } from '../../shared/gfxrestore.js';
import { makeIsland, prepare, setScene } from '../../labs/dino/island.js?v=4';
import { sunDirection, elevationOf } from '../../labs/dino/daylight.js?v=1';
import { on as onIsland } from '../../labs/dino/dials.js?v=2';
import { makeLab, EXPOSURE } from '../../labs/wormhole/lab.js?v=1';
import { landing } from './place.js?v=1';
import { MEMORY, DIALS, TABLES, K, setDials, sceneOf } from './quality.js?v=2';
import { makeOpening } from './opening.js?v=1';
import { makeMeeting, turnsTo, LATE } from './meeting.js?v=1';
import { roundOff, makeWay, makeGuide, makeArrive } from './guide.js?v=1';
import { makeFollow } from './follow.js?v=1';
import { makeWays, spotNear, roomFor } from './stops.js?v=3';
import { makeDoor, offer } from './door.js?v=1';
import { makePeople, turnTo, WHO } from './people.js?v=1';
import { makeView } from './view.js?v=1';
import { makeSigns } from './signs.js?v=2';
import { makeSounds, throughDoor } from './sounds.js?v=2';
import { makeFeet, surfaceOf } from './feet.js?v=1';
import { partOf, makeShade, ghost } from './light.js?v=1';
import { makeCarry, nameOf } from './carry.js?v=1';
import { RULES } from './rules.js?v=1';
import { openSave, makeSaver } from './save.js?v=1';
import { makeGather } from './gather.js?v=1';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), canvas = $('c'), HOLD = Q.has('hold'), clamp = THREE.MathUtils.clamp;
const LANDED = landing(Q.has('place') ? +Q.get('place') : undefined), TRY = Q.has('at') && !Q.has('save'), SAVE = openSave({ rules: RULES, fresh: Q.has('new') || Q.has('at'), you: Q.get('you') }), BACK = SAVE.island, YOU = SAVE.you === 'woman' ? 'woman' : 'man', words = (t) => { $('waitwords').textContent = t; };

// ── 1. the page's own: the renderer, the scene, the one sun. The haze is put in before any material is made; whether there is a shadow map
// is built into every material, so there always is one (how much is drawn into it is the governor's: shadeOnly, below) ──
prepare(THREE);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: MEMORY.wantAntialias(), powerPreference: 'high-performance', preserveDrawingBuffer: navigator.webdriver === true });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = EXPOSURE; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, 0.1, 40000), { sun, hemi } = setScene(scene, { shadows: true, size: 1024 });
{ const c = sun.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 1; c.far = 400; c.updateProjectionMatrix(); }
const quality = MEMORY.chooseTier(renderer), G = K.makeGovernor({ renderer, quality }); setDials(quality.tier);
sun.shadow.mapSize.setScalar(DIALS.shadows.value || 1024);
{ const most = DIALS.sharpness.values.findIndex((x) => x >= devicePixelRatio); if (most >= 0) G.limit('sharpness', most, 'this screen has no more pixels'); }
let W = 1, H = 1, fit = true, carry = null, saver = null; const upright = () => W < H;
addEventListener('resize', () => { fit = true; }); onIsland('sharpness', () => { fit = true; });
function fitted() { if (!fit) return; fit = false; W = innerWidth; H = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, DIALS.sharpness.value)); renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = upright() ? 80 : 66; camera.updateProjectionMatrix(); carry?.size(W, H); }
fitted();

// ── 2. what is made. Before the first picture: the island's leaves (one long frame) and its land, the lab, which stands on that land, and
// the people. After it, while the talk goes on: the plants and the animals ──
const T0 = performance.now(), took = {}, mark = (k) => { took[k] = Math.round(performance.now() - T0); };
const sounds = makeSounds({ you: YOU }), input = makeInput(canvas, { camera, stick: { ring: 'rgba(150,220,255,.6)', back: 'rgba(8,34,62,.3)', knob: 'rgba(150,220,255,.55)' } });
let isle = null, isleReady = false, pushed = false, trouble = null;
const eye0 = new THREE.PerspectiveCamera(66, camera.aspect, 0.1, 40000), towards = new THREE.Vector3(Math.sin(LANDED.heading), 0, Math.cos(LANDED.heading)); eye0.position.set(LANDED.x, LANDED.y + 1.6, LANDED.z).addScaledVector(towards, 10); eye0.lookAt(eye0.position.clone().add(towards));
const HERE = BACK && BACK.place === LANDED.n ? BACK.at : null; if (HERE) { towards.set(Math.sin(HERE.yaw), 0, Math.cos(HERE.yaw)); eye0.position.set(HERE.x, HERE.y + 1.6, HERE.z); eye0.lookAt(eye0.position.clone().add(towards)); towards.set(Math.sin(LANDED.heading), 0, Math.cos(LANDED.heading)); }      // (a saved game: the land is made ready where you are)
const oops = (t) => { trouble = t; window.__oops?.(t); };
// (all three at once: while one waits for a file, another is made)
words('Opening the lab');
let labHere, painted; const leaves = new Promise((go) => { painted = go; }), lab_ = new Promise((go) => { labHere = go; });
const crewComing = loadCrew(), islandComing = makeIsland({ renderer, scene, camera, eye: eye0, sun, hemi, clearing: { x: LANDED.x, z: LANDED.z, y: LANDED.y, r: 12.5 }, hour: Q.has('hour') ? +Q.get('hour') : BACK ? BACK.hour : 8, person: true, gentle: !BACK, saved: HERE && BACK.world || undefined, worker: Q.get('worker') !== '0', onTrouble: oops, onProgress: (f, w) => { if (/^Shaping/.test(w)) painted(); took.share = f; took.words = w; took['say ' + w.replace(/[\d…].*$/, '').trim()] ??= Math.round(performance.now() - T0); } });
islandComing.then(async (i) => {
  isle = i; isle.group.visible = false; mark('land'); const l = await lab_; for (const m of [].concat(isle.land.material || [])) l.openGround(m); l.stand(l.where); mark('stood');   // (the lab's edge laid on the real land)
  await isle.loaded; if (!pushed) isle.pause(true); isleReady = true; mark('island');
}).catch((e) => oops(e.message || String(e)));
const lab = await makeLab({ renderer, scene, sun, at: { x: LANDED.x, y: LANDED.y, z: LANDED.z, heading: LANDED.heading }, ground: (x, z) => (isle ? isle.heightAt(x, z) : LANDED.y), around: (after) => { if (!after && isle) isle.show(false); } }); mark('lab'); labHere(lab);
// (the graphics card's programs begun now, while the people are made)
const programs = renderer.compileAsync(scene, camera), crew = await crewComing; mark('crew');
const walls = makeWalls({ zones: [], doors: [] }, { ground: lab.groundAt }); lab.join(walls);
const ways = makeWays({ walls, land: () => (lab.S.after ? isle : null) }), places = lab.places();
const people = await makePeople({ lib: crew, scene, walls: ways, places, you: YOU, others: !BACK }), { me, partner } = people; mark('people');
const signs = makeSigns({ scene, name: people.name }), view = makeView({ camera, ways }), door = makeDoor(), leaf = lab.built.doors.find((d) => Math.hypot(d.at[0] - 0, d.at[1] - 10) < 0.6) || null;
TABLES.follow(G);
// (the floor where there is one, else the land: for what is put down, and a foot planted for the axe)
const floorOf = (x, z) => { const land = isle ? isle.heightAt(x, z) : LANDED.y; return Math.hypot(x - LANDED.x, z - LANDED.z) < 13.5 ? walls.floorAt(x, z, LANDED.y + 0.6, 1.6) ?? land : land; };
carry = await makeCarry({ scene, camera, lib: crew, recipe: WHO[YOU].you, me, view, input, canvas, heightAt: floorOf, doorAt: places.door.at, facing: LANDED.heading, had: BACK?.inv, vital: { ...(BACK?.vital || {}), ...Object.fromEntries(['food', 'drink', 'health'].filter((k) => Q.has(k)).map((k) => [k, clamp(+Q.get(k) || 0, 0, 100)])) }, day: BACK?.day, changed: () => saver?.touch(), play: (n, at) => sounds.play(n, { at }) }); carry.waterAt = (x, z, reach) => isle?.waterAt?.(x, z, reach) || null; carry.size(W, H); mark('carry');
const listOf = (k) => (Q.get(k) || '').split(',').filter(Boolean).map((t) => t.split(':')).map(([id, n]) => [id, Math.max(1, Math.round(+n || 1))]).filter(([id]) => nameOf(id));
for (const [id, n] of listOf('give')) carry.give(id, n);
// (walk up to a tree, a boulder, a bush, fresh water: gather.js)
const gather = makeGather({ scene, camera, canvas, input, me, partner, view, ways, carry, sounds, isle: () => (lab.S.after ? isle : null), centre: [LANDED.x, LANDED.y, LANDED.z, 13], player: SAVE.player, floor: floorOf, math: Q.has('math') ? Q.get('math') !== '0' : BACK ? BACK.math : true, saved: () => saver?.touch() }); gather.signPanel = signs.prompt.panel;

// ── 3. where everyone is ──
const v0 = new THREE.Vector3(), P3 = (p) => lab.at(p), planOf = (p) => { const q = lab.toPlan(p); return [q.x, q.z]; }, flat = (p) => [p.x, p.z];
// (you by your chair, across the table from most of them; your partner at its head, by the whiteboard)
const NEARER = 0.72, HEADOF = [1.75, 0, -11.4], ROUND = Math.PI + 0.5; me.place(P3([2.65, 0, -14.55]), lab.heading(-0.95)); partner.place(P3(HEADOF), lab.heading(ROUND)); view.snap(me.pos, lab.heading(upright() ? -0.62 : -0.98)); view.chase.zoom = upright() ? 1 : NEARER;
const way = makeWay(roundOff([flat(partner.pos), ...places.way.slice(2, -1).map(flat), flat(P3([0, 0, 9]))], 0.9)), guide = makeGuide(way, { on: true, doors: lab.built.doors.map((d) => flat(P3([d.at[0], 0, d.at[1]]))).filter(([x, z]) => { const n = way.at(way.along(x, z)); return Math.hypot(n[0] - x, n[1] - z) < 0.5; }).map(([x, z]) => way.along(x, z)) }), after = makeFollow({ side: 1 }), byDoor = P3([0.95, 0, 9.05]);
const arrive = makeArrive({ spots: [...places.window.beside.map(flat), flat(P3([0.05, 0, 8.35])), flat(P3([0.1, 0, 9.1]))], path: (a, b) => { const y = places.window.at.y, w = walls.path(v0.set(a[0], y, a[1]).clone(), v0.set(b[0], y, b[1]).clone()); return w && !w.short ? w.map(flat) : null; } });
const roomLight = lab.sets.rooms.solid.envMap, shades = new Map(people.all.map((c) => [c, makeShade(c)])); for (const c of people.all) shine(c, roomLight);
const meeting = makeMeeting({ lineSecs: (n) => sounds.lineSecs(n) }), opening = makeOpening({ talkSecs: Q.has('quick') ? 1 : meeting.secs }), feet = makeFeet({ play: sounds.step });

// ── 4. the opening's steps, as they come ──
const at3 = { lets: new THREE.Vector3(), door: new THREE.Vector3() }, voice = () => people.headOf(partner, at3.lets); let clock = 0, airIn = 0, going = false, held = 0, steady = 0, lineAt = -1; const log = [];
const DO = {
  'lets go'() { sounds.play('lets go', { at: voice() }); going = true; },
  charge() { sounds.charge(true); }, 'charge stops'() { sounds.charge(false); },
  flash() { lab.experiment.start(); }, 'power fails'() { sounds.play('fails'); },
  'what was that'() { sounds.play('what was that', { at: voice() }); }, 'to the door'() {},
  'door pushed'() {}, 'look at that'() { sounds.play('look at that', { at: voice() }); },
};
function landed() {                                    // (the moment itself, under the white)
  people.leave(); held = 1; steady = 0; isle.pause(true); if (isle.sound) quietly(0);
}
// (the island's calls: louder and softer by the door; its own setting, kept by the Dino Lab in this browser, is left as it was)
let quietAt = -1; function quietly(v) { v = Math.round(v * 20) / 20 * 0.8; if (v === quietAt) return; quietAt = v; let was = null; try { was = localStorage.getItem('dinolab.sound'); } catch (e) { /* no storage */ } isle.sound.on = true; isle.sound.setVolume(v); try { if (was == null) localStorage.removeItem('dinolab.sound'); else localStorage.setItem('dinolab.sound', was); } catch (e) { /* no storage */ } }

// ── 5. what you can do ──
let offered = null; const doorAt = places.door.at.clone(), doorSign = new THREE.Vector3();
function use() {
  if (!offered && gather.use()) return;
  if (!offered || !door.use()) return; if (!pushed) { pushed = true; isle.pause(document.hidden); } sounds.play(door.open ? 'pushed' : 'pulled', { at: at3.door.copy(doorAt).setY(doorAt.y + 1.1) }); lab.openDoor('control', door.open);
}
const eyes = () => view.turnTo(!view.own);
$('eyes').onclick = () => input.press('KeyV'); $('bag').onclick = () => input.press('KeyI');
input.onPick((p) => { const r = canvas.getBoundingClientRect(); if (carry.pressed(p.x - r.left, p.y - r.top, p.touch) || gather.pressed(p.x - r.left, p.y - r.top, p.touch)) return; if (signs.hit(camera, p.x - r.left, p.y - r.top, W, H, p.touch ? 26 : 6)) input.press('KeyE'); });
document.addEventListener('visibilitychange', () => { if (pushed) isle.pause(document.hidden); if (document.hidden) saver?.now(); }); addEventListener('pagehide', () => saver.now());
// THE SAVE (save.js): by itself, from the moment you are out. After ?new the word goes out of the address, or the page opened again would begin again
const plain = () => ({ ...(BACK || {}), inv: carry.pack(), hand: carry.hand, vital: { ...carry.vital }, at: { x: me.pos.x, y: me.pos.y, z: me.pos.z, heading: me.heading, yaw: view.yaw, own: view.own }, place: LANDED.n, day: carry.needs.day, hour: isle.hour, math: gather.math, door: door.open, lying: [...carry.ground.plain(), ...gather.lying()], world: isle.saved ? isle.saved() : (HERE && BACK.world) || null });
saver = makeSaver({ times: RULES.save, say: (kept) => carry.word(kept ? 'Saved' : 'This browser does not save'), save: () => { const kept = SAVE.write(plain()); if (kept && Q.has('new')) { const u = new URL(location.href); u.searchParams.delete('new'); history.replaceState(null, '', u); Q.delete('new'); } return kept; } });
// (the keys, said quietly till you have walked a little; nothing is said of them again)
let walked = 0; function help() { const on = walked < 4 && clock > 1.5 && !Q.has('mute'); $('help').classList.toggle('on', on); if (on && !$('help').textContent) $('help').innerHTML = input.touch ? 'Left thumb walks, right thumb looks round' : '<b>W A S D</b> or arrows walk, <b>Shift</b> runs, drag to look round, <b>V</b> changes the view'; $('eyes').hidden = !input.touch; $('bag').hidden = !(input.touch && carry.S.on); }

// ── 6. a frame ──
const SUN = new THREE.Vector3(0, 1, 0), eyeP = new THREE.Vector3(), headP = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), ray = new THREE.Vector3(), lookAt = {}, face = (P, p) => Math.atan2(p.x - P.pos.x, p.z - P.pos.z), others = []; let white = 0, sunUp = 40, dayLevel = 1;
const inRoom = (p) => { const [x, z] = planOf(p); return Math.abs(x) < 2.15 && z > 5.8 && z < 10.05; };
// (could you see someone standing there? a line from your head to theirs, past walls and doors only)
const sees = (x, z) => { headP.set(me.pos.x, me.pos.y + 1.55, me.pos.z); ray.set(x, me.pos.y + 1.4, z).sub(headP); const l = ray.length(); return l < 0.4 || (l < 18 && walls.reach(headP, ray.divideScalar(l), l) > l - 0.3); };
const whoAt = (id) => { if (id === 'you') return people.headOf(me, lookAt.you ||= new THREE.Vector3()); if (id === 'partner') return people.headOf(partner, lookAt.partner ||= new THREE.Vector3()); return people.seated.find((s) => s.id === id)?.head || null; };
// (can a point be seen by the camera, past the walls?)
const inSight = (p) => { ray.copy(p).sub(camera.position); const l = ray.length(); return l < 0.5 || walls.reach(camera.position, ray.divideScalar(l), l) > l - 0.25; };
let nearer = true, marked = false, stood4 = 0, turned = null, lastBeat = null, nowBeat = null, saidLine = -1;
function talk(dt) {
  const now = going ? null : meeting.at(opening.t); if (now && nowBeat && now.i !== nowBeat.i) lastBeat = nowBeat.beat; if (now) nowBeat = now;
  if (now && now.i !== saidLine) { saidLine = now.i; if (now.beat.line) sounds.line(now.beat.line, whoAt(now.beat.who)); }
  for (const s of people.seated) { const d = going ? { look: sees(partner.pos.x, partner.pos.z) || clock % 7 < 4 ? 'partner' : 'you', do: null } : turnsTo(s.id, now, lastBeat); s.step(dt, { look: whoAt(d.look), do: d.do }); }
  return now;
}
function partnerStep(dt) {
  const st = opening.step; others.length = 0; others.push(me); me.walking = me.speed > 0.2;
  if (st === 'talk') { const now = nowBeat, d = turnsTo('partner', now, lastBeat), p = whoAt(d.look); people.walk(dt, partner, null, 0, { face: d.look === 'you' ? face(partner, me.pos) : lab.heading(ROUND), others }); people.heed(partner, p, d.do === 'speak' ? 'speak' : d.do ? 'listen' : null); return; }
  if (!opening.after('dark') && going) {
    if (!guide.done) { const g = guide.step(dt, { me: flat(partner.pos), you: flat(me.pos), sees, pace: me.speed + 0.1 }); people.walk(dt, partner, g.v ? g.to : null, g.v, { face: g.waits && guide.waited > 0.35 ? face(partner, me.pos) : null, others }); people.heed(partner, g.waits ? whoAt('you') : null); people.hold(partner, null); return; }
    if (!arrive.done) { const g = arrive.step(dt, { me: flat(partner.pos), you: flat(me.pos) }); people.walk(dt, partner, g.v ? g.to : null, g.v, { others }); people.heed(partner, null); return; }
    // at the window, their hands on the console, looking at the machine; back at you while you are not there yet
    const here = flat(me.pos), late = Math.hypot(here[0] - places.window.at.x, here[1] - places.window.at.z) > 2.2; people.walk(dt, partner, null, 0, { face: places.window.heading, others });
    const set = Math.abs(Math.atan2(Math.sin(partner.heading - places.window.heading), Math.cos(partner.heading - places.window.heading))) < 0.1; people.hold(partner, set ? 'panel' : null, clock); people.heed(partner, late ? whoAt('you') : v1.copy(places.window.look)); return;
  }
  people.hold(partner, null);
  if (st === 'dark') { people.walk(dt, partner, null, 0, { face: opening.t > 0.9 ? face(partner, me.pos) : null, others }); people.heed(partner, opening.said || opening.t > 1.4 ? whoAt('you') : v1.copy(places.window.look)); return; }
  const doorway = Math.abs(planOf(partner.pos)[1] - 10) < 1.2 || Math.abs(planOf(me.pos)[1] - 10) < 1.2;
  if (st === 'door' || (st === 'out' && opening.t < 1.6)) { const d = Math.hypot(byDoor.x - partner.pos.x, byDoor.z - partner.pos.z); people.walk(dt, partner, d > 0.12 ? flat(byDoor) : null, d > 0.12 ? Math.min(1.4, 0.35 + d * 1.6) : 0, { face: st === 'out' ? lab.heading(0) : face(partner, doorAt), others }); people.heed(partner, st === 'out' ? v1.copy(doorAt).addScaledVector(towards, 9).setY(doorAt.y + 2.2) : clock % 6 < 2.2 ? whoAt('you') : v1.copy(doorAt).setY(doorAt.y + 1.3)); return; }
  { const g = gather.mate(dt); if (g) { stood4 = 0; turned = null; people.walk(dt, partner, g.to, g.v, { face: g.face, others }); people.heed(partner, g.look); return; } }
  const f = after.step(dt, { you: { x: me.pos.x, z: me.pos.z, heading: me.speed > 0.3 ? me.heading : view.yaw, speed: me.speed }, me: partner.pos, slim: upright(), clear: (ax, az, bx, bz) => ways.clear(ax, az, bx, bz, Math.hypot(ax - me.pos.x, az - me.pos.z) < Math.hypot(ax - partner.pos.x, az - partner.pos.z) ? me.pos.y : partner.pos.y) });
  // (stood a moment, they turn once to about where you are looking, if they stopped facing well away from it)
  if (f || partner.speed > 0.15) { stood4 = 0; turned = null; } else if ((stood4 += dt) > 0.7 && turned == null) { const to = view.yaw + 0.3 * after.side, d = Math.atan2(Math.sin(to - partner.heading), Math.cos(to - partner.heading)); turned = Math.abs(d) > 0.6 ? to : partner.heading; }
  people.walk(dt, partner, f ? [f.x, f.z] : null, f ? f.v : 0, { face: turned, others }); idleLook(dt, !!f, doorway);
}
// (standing about outdoors: a look at you, at the nearest animal, away over the land, each for a while of its own length)
const idle = { t: 0, at: new THREE.Vector3(), kind: '' };
function idleLook(dt, walking) {
  idle.t -= dt; if (idle.t <= 0) { idle.t = 2 + Math.random() * 4; const near = ways.wading ? isle.near(partner.pos.x, partner.pos.z, 45).animals.sort((a, b) => Math.hypot(a.x - partner.pos.x, a.z - partner.pos.z) - Math.hypot(b.x - partner.pos.x, b.z - partner.pos.z))[0] : null, r = Math.random(); idle.kind = near && r < 0.55 ? 'animal' : r < 0.8 ? 'you' : 'away'; idle.near = near; const a = partner.heading + (Math.random() - 0.5) * 1.6; idle.at.set(partner.pos.x + Math.sin(a) * 12, partner.pos.y + 1.2 + Math.random(), partner.pos.z + Math.cos(a) * 12); }
  if (walking) return people.heed(partner, null); if (idle.kind === 'animal' && idle.near) idle.at.set(idle.near.x, idle.near.y + idle.near.long * 0.35, idle.near.z); people.heed(partner, idle.kind === 'you' ? whoAt('you') : idle.at);
}
// what a person's foot is on
function under(P) {
  const inside = lab.indoors(P.pos) || (!lab.S.after); if (inside) return surfaceOf({ inside: true }); const x = P.pos.x, z = P.pos.z, h = isle.heightAt(x, z), r = Math.hypot(x - LANDED.x, z - LANDED.z), up = Math.hypot(isle.heightAt(x + 0.5, z) - h, isle.heightAt(x, z + 0.5) - h) * 2;
  return surfaceOf({ inside: r < 12.3, depth: isle.waterDepthAt(x, z), sand: h < (isle.L.sea ?? 0) + 1.4, bare: r < 14.2 || up > 0.7 });
}
let stoodIn = 0; const IN_ROOM = 3;
function step(dt, ext = null) {
  clock += dt; ways.newFrame();
  if (input.tap('KeyV')) eyes(); if (input.tap('KeyE') || input.tap('Enter')) use(); const look = ext?.look || input.takeLook(), zoom = input.takeZoom(), move = ext?.move || input.move, run = ext?.run ?? input.run;
  stoodIn = inRoom(me.pos) ? stoodIn + dt : 0;        // (at the window, or this long in the control room: a chair in the way must never hold the experiment up for ever)
  const both = arrive.done && inRoom(me.pos) && (Math.hypot(me.pos.x - places.window.at.x, me.pos.z - places.window.at.z) < 1.35 || stoodIn > IN_ROOM);
  if (!held) for (const e of opening.update(dt, { heard: sounds.heard || HOLD, both, youIn: inRoom(me.pos), ready: isleReady, since: lab.S.after ? lab.experiment.since : null, door: door.at })) { log.push({ t: +clock.toFixed(2), e }); DO[e](); }
  // you
  tryTake(); others.length = 0; others.push(partner); partner.walking = partner.speed > 0.2; for (const s of people.seated) others.push(s.body ||= { pos: s.at.clone().setY(me.pos.y), walking: false });
  const go = gather.before(dt, { move, run, yaw: view.yaw, on: lab.S.after && opening.after('door') && !held });
  if (view.own && !gather.busy && !(move.mag > 0.08)) me.heading = turnTo(me.heading, view.yaw, 7 * dt);
  carry.before(dt, lab.S.after && opening.after('door') && !held); me.update(dt, { move: carry.push(go.move), run: go.run, yaw: go.yaw, others, clip: go.clip, ...carry.gait(go.run) }); people.pace(me); walked += me.speed * dt; people.heed(me, null);
  if (opening.step === 'talk') { talk(dt); } else if (people.seated.length) talk(dt);
  partnerStep(dt);
  // (someone standing outdoors is kept on the ground as it is drawn just now: it is drawn finer near you and coarser far off)
  if (lab.S.after) for (const P of [me, partner]) if (Math.hypot(P.pos.x - LANDED.x, P.pos.z - LANDED.z) > 13.5) { const y = isle.heightAt(P.pos.x, P.pos.z); if (P.speed < 0.05 || Math.abs(y - P.pos.y) > 0.7) P.pos.y = y; }
  // the door by hand
  if (leaf && lab.S.after) { leaf.speed = 1e3; leaf.hold = door.step(dt); }
  view.update(dt, { feet: me.pos, y: me.drawnY, heading: me.heading, speed: gather.busy ? 0 : me.speed, look, zoom }); ghost(me.c, !view.bodyShown);
  // the lab's own things and the experiment (under the white it stands still until the island has been drawn a few times: hold)
  const was = lab.S.after, w = held ? 0 : dt; white = lab.update(w, { eye: camera.position, people: going ? [me.pos, partner.pos] : [me.pos] }); if (!was && lab.S.after) landed(); if (white > 0 && !lab.S.after && !DO.flashed) { DO.flashed = true; sounds.cut(); sounds.play('flash'); }
  $('flash').style.display = white ? 'block' : 'none'; $('flash').style.opacity = white;
  // the sign at the door, the marker, the ears
  const p = planOf(me.pos), [ax, az] = view.ahead(), dx = doorAt.x - me.pos.x, dz = doorAt.z - me.pos.z, dl = Math.hypot(dx, dz) || 1; offered = opening.after('door') && lab.S.after && !carry.open ? offer({ door: [0, 10], moving: door.moving, open: door.open, p, facing: (ax * dx + az * dz) / dl, just: door.where(p, [0, 10]), still: me.speed < 0.25, others: [planOf(partner.pos)] }) : null;
  doorSign.copy(doorAt).setY(doorAt.y + 1.25); camera.updateMatrixWorld(); const apart = Math.hypot(partner.pos.x - me.pos.x, partner.pos.z - me.pos.z); marked = apart > (marked ? 2.6 : 3.6);      // (over them so you can find them: not while they walk beside you)
  carry.update(dt, { hour: pushed && isle ? isle.hour : null, mate: partner.pos }); gather.update(dt, { W, H });
  if (!saver.on && !TRY && opening.step === 'out' && !held) saver.start(!!BACK); saver.tick(dt, me.speed > 0.1);
  signs.update(dt, camera, H, { use: offered ? { at: doorSign, up: 0, key: input.touch ? 'Tap' : 'E', text: offered === 'open' ? 'Open the door' : 'Shut the door' } : gather.sign, partner: { at: v2.set(partner.pos.x, partner.drawnY + 2.0, partner.pos.z), doing: '', on: opening.after('follow') && opening.step !== 'flash' && white === 0 && !held && marked && !carry.open && !(carry.hungry.panel.want && Math.hypot(partner.pos.x - carry.over.x, partner.pos.z - carry.over.z) < 5), words: inSight(v2) } });
  sounds.update(camera); feet.update([{ id: 'you', c: me.c, at: me.pos, surface: () => under(me) }, { id: 'partner', c: partner.c, at: partner.pos, surface: () => under(partner) }]);
  if (pushed) { airIn = Math.min(1, airIn + dt / 1.5); const inside = lab.indoors(camera.position), much = throughDoor(inside, door.at); sounds.air(airIn * (inside ? Math.min(1, door.at * 1.1) * (0.35 + 0.65 * clamp((p[1] - 6) / 4, 0, 1)) : 1), sunUp); if (sounds.heard) quietly(much); }
  if (going && nearer && !zoom) { view.chase.zoom += (1 - view.chase.zoom) * (1 - Math.exp(-dt * 0.9)); if (view.chase.zoom > 0.99) nearer = false; } if (zoom) nearer = false;      // (closer behind you while they talk; back to its usual place as you set off)
  help();
}

// ── 7. the picture ──
const blind = new THREE.PerspectiveCamera(1, 1, 0.01, 0.02), dot = new THREE.WebGLRenderTarget(1, 1); let shadeT = 0;
// (the governor's "shadows off": the island casts none, but the lab still keeps the sun out of its rooms, so its own plain shapes and the people
// are drawn into the sun's picture by themselves, a few hundred triangles; and no material has to be made again)
function shadeOnly() { const g = isle.group.visible; isle.group.visible = false; blind.position.copy(camera.position).setY(camera.position.y + 5000); renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(dot); renderer.render(scene, blind); renderer.setRenderTarget(null); isle.group.visible = g; }
const persons = { t: 0 };
function light(dt, cam) {
  if (!lab.S.after) {
    const w = v1.set(0.4, 0.8, 0.3); sun.target.position.copy(cam.position); sun.position.copy(cam.position).addScaledVector(w.normalize(), 200); lab.exposure(EXPOSURE); lab.dress(hemi); renderer.toneMappingExposure = EXPOSURE; return;
  }
  camera.near = isle.nearFor(cam.position); camera.far = isle.far; camera.updateProjectionMatrix();
  isle.frame(dt, { person: view.own ? true : [me.pos.x, me.pos.y + 1.1, me.pos.z] }); sun.castShadow = true;
  const e = isle.exposure; renderer.toneMappingExposure = e; lab.exposure(e); sunDirection(isle.hour, { lat: 16, season: 0.3, turn: 35 }, SUN); sunUp = elevationOf(SUN); dayLevel = clamp((sunUp + 6) / 26, 0, 1); lab.day({ sun: SUN, colour: isle.daylight.hemiSky });
}
function peopleLight(dt) {
  persons.t += dt; for (const P of [me, partner]) { const inside = lab.indoors(P.pos), pz = planOf(P.pos)[1], part = partOf({ inside, door: door.at, d: 10 - pz, day: dayLevel, power: !lab.S.after }), o = { env: !lab.S.after ? 3 : inside ? 0.35 : 0.25 + 0.55 * dayLevel, dt, secs: lab.S.after && white > 0 ? 0 : 0.35 }; shades.get(P.c).set(part, o); if (P === me) carry.light(part, o); }
}
function render() { fitted(); renderer.shadowMap.autoUpdate = !lab.S.after || DIALS.shadows.value > 0; if (!renderer.shadowMap.autoUpdate) shadeOnly(); renderer.render(scene, camera); if (!held) { gather.draw(renderer); carry.draw(renderer); } }
const world = { render }; G.attach(world);
G.scene = () => sceneOf({ white: held ? 1 : white >= 1 ? 1 : 0, after: lab.S.after, inControl: inRoom(me.pos), door: door.at, eyeIn: inRoom(camera.position) });
let outNow = false;
function draw(dt = 0) {
  if (held) return drawHeld(dt); light(dt, camera); peopleLight(dt); camera.updateMatrixWorld(); const seen = lab.look(camera); outNow = lab.S.after && (!seen || seen.out !== false); if (isle) isle.show(outNow); world.render();
}
// UNDER THE WHITE: the island is drawn from where you will first see it, over and over, until its frames are as quick as any; nothing of it shows
const holdLog = []; let heldLast = 0;
function drawHeld(dt) {
  const t0 = performance.now(), keep = [camera.position.clone(), camera.quaternion.clone()], n = held++; const from = [[0, 1.6, 9.4], [0, 1.6, 13.5], [0.4, 1.7, 8.2]][n % 3]; v1.copy(P3(from)); camera.position.copy(v1); camera.quaternion.copy(eye0.quaternion);
  if (leaf) leaf.hold = 1; lab.update(0.001, { eye: camera.position, people: [] }); light(Math.max(dt, 0.001), camera); peopleLight(dt); camera.updateMatrixWorld(); lab.look(camera); isle.show(true); world.render(); if (leaf) leaf.hold = 0; lab.update(0.001, { eye: keep[0], people: [] });
  camera.position.copy(keep[0]); camera.quaternion.copy(keep[1]); camera.updateMatrixWorld(); const gap = t0 - heldLast; heldLast = t0; holdLog.push(Math.round(gap)); steady = gap < 45 ? steady + 1 : 0; if ((n >= 5 && steady >= 3) || n >= (HOLD ? 6 : 24)) { held = 0; }
}

// ── 8. everything drawn once behind the notice, then begin ──
words('Turning on the lights'); await programs; mark('programs'); await leaves; step(0); lab.warm(() => { light(0, camera); isle?.show(false); renderer.render(scene, camera); }); carry.warm(renderer, () => renderer.render(scene, camera)); gather.warm(renderer); mark('warm');
const from = Q.get('at'); if (from) await takeUpAt(from); else if (BACK) await goOn();
async function takeUpAt(where) {
  going = true; const put = (P, p, h) => P.place(p.clone(), h); while (people.seated.length && where !== 'follow') people.leave(); if (where === 'follow') { opening.jump('follow'); return; }
  put(me, places.window.at, places.window.heading); put(partner, places.window.beside[0], places.window.heading); guide.done = arrive.done = true; view.snap(me.pos, me.heading); if (where === 'window') { opening.jump('window'); return; }
  await islandComing; await isle.loaded; DO.flashed = true; lab.experiment.reset(true); lab.setAfter(true); landed(); for (let i = 0; i < 9; i++) { drawHeld(0.016); await new Promise((r) => requestAnimationFrame(r)); } held = 0; opening.jump(where === 'dark' ? 'dark' : 'door');
  if (where === 'out') { pushed = true; isle.pause(false); door.open = true; door.at = 1; airIn = 1; lab.openDoor('control', true); opening.jump('out'); opening.t = 9; put(me, P3([0, 0, 9.2]), lab.heading(0)); put(partner, byDoor, lab.heading(0)); view.snap(me.pos, me.heading); }
}
// A SAVED GAME: on the island where you were, at that hour, the lab long since cut and dark, your partner beside you. The notice stays up while the
// island is drawn from there a few times over
async function goOn() {
  words('Back to the island'); await takeUpAt('out'); door.open = BACK.door; door.at = door.open ? 1 : 0; lab.openDoor('control', door.open); walked = 9; nearer = false; view.chase.zoom = 1;
  for (const q of BACK.lying) if (HERE) carry.ground.put(q.id, q.n, q.x, q.z, q.turn); if (BACK.hand) carry.hold(BACK.hand);
  if (HERE) {
    ways.newFrame(); const inside = Math.hypot(HERE.x - LANDED.x, HERE.z - LANDED.z) < 13.5, y = (x, z) => (inside ? walls.floorAt(x, z, HERE.y + 0.6, 1.6) : null) ?? isle.heightAt(x, z), ok = roomFor(ways, isle, inside ? HERE.y : null), p = spotNear(HERE.x, HERE.z, ok);
    if (p) { me.place(v0.set(p[0], y(...p), p[1]).clone(), HERE.heading); const s = [p[0] - Math.cos(HERE.yaw) * 1.2, p[1] + Math.sin(HERE.yaw) * 1.2], q = spotNear(...s, (x, z) => Math.hypot(x - p[0], z - p[1]) > 0.9 && ok(x, z)); if (q) partner.place(v0.set(q[0], y(...q), q[1]).clone(), HERE.yaw + 0.3); }
    view.own = HERE.own; view.snap(me.pos, HERE.yaw);
  }
  for (let i = 0; i < 12; i++) { step(0.04); draw(0.04); await new Promise((r) => requestAnimationFrame(r)); }
}
// (?take=: what the gathering round will do, without the gathering: from the ground a little in front of you, one kind after another)
function tryTake() { if (Q.has('take') && opening.step === 'out' && !held && opening.t > 10) { const all = listOf('take'); Q.delete('take'); let k = 0; for (const [id, n] of all) tryOne(id, n, k++); } }
function tryOne(id, n, k = 0) { const [fx, fz] = view.ahead(), at = (a, b, up) => { const x = me.pos.x + fx * a - fz * b, z = me.pos.z + fz * a + fx * b; return [x, floorOf(x, z) + up, z]; }; return carry.take(id, n, id === 'wood' ? { along: [at(3.4, -2.2 + k, 0.2), at(3.8, 2.4 + k, 0.2)] } : id === 'berries' ? [at(2.8, 0.5 + k, 0.8), at(2.9, 0.9 + k, 1.0), at(2.6, 0.8 + k, 0.6)] : Array.from({ length: Math.min(6, n) }, (_, i) => at(2.8 + (i % 2) * 0.5, -0.6 + i * 0.35 + k, 0.15))); }
const frames = [], state = () => ({ step: opening.step, t: opening.t, clock, door: door.at, white, held, after: lab.S.after, out: outNow, hour: isle ? isle.hour : null, ready: isleReady, me: planOf(me.pos).map((v) => +v.toFixed(2)), partner: planOf(partner.pos).map((v) => +v.toFixed(2)), offered, own: view.own, carrying: carry.pack(), hand: carry.hand, vital: { ...carry.vital }, day: carry.needs.day, scene: G.scene(), took, trouble, log, waits: guide.waits });
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => setTimeout(runRestored, 0));
let last = 0, running = !HOLD;
function loop(now) {
  requestAnimationFrame(loop); if (!running) return; if (!last) last = now = performance.now(); const gap = now - last, dt = clamp(gap / 1000, 0, 0.05); last = now; if (frames.length < 60000) frames.push([Math.round(now), +gap.toFixed(1), opening.step]);
  const t0 = performance.now(); step(dt); draw(dt); G.work(t0);
}
step(0); draw(0); mark('first'); $('wait').classList.add('gone'); setTimeout(() => { $('wait').hidden = true; $('wait').style.display = 'none'; }, 900);
window.__game = { carry, gather, SAVE, saver, plain, tryOne, THREE, renderer, scene, camera, get isle() { return isle; }, lab, walls, ways, people, me, partner, view, signs, sounds, opening, meeting, guide, way, arrive, after, door, input, places, G, DIALS, feet, frames, holdLog, log, step, draw, state, LANDED, planOf, use, eyes, run(on) { running = on; last = performance.now(); }, get isleReady() { return isleReady; }, ready: true };
requestAnimationFrame(loop);
