// MATHOZOIC ISLAND, the first slice: "Play the opening walk yourself, then walk out of the control room door onto the island among living
// dinosaurs, in first or third person, through a day and a night." It is three labs in one scene, imported from where they stand: the
// Wormhole Lab (the rooms, the experiment, what the ball left), the Dino Lab's island (the land, the plants, the animals, the day) and the
// Hologram UI Lab (the sign at the door, the marker over your partner), with Pi Nebula's people and walking. This file owns what a page
// owns: the one renderer, the camera, the one sun, and the order of things. The rules are in the files beside it, each without a page:
//   opening.js the steps and what each waits for   meeting.js the talk   guide.js, follow.js your partner   stops.js what stops a walker
//   door.js the door by hand   quality.js the governor's tables   light.js people in the dark   place.js where the lab lands
//   carry.js what you carry and the calls to pick things up   needs.js food and water   ground.js what you put down   save.js the save   rules.js
//   every number nobody has decided yet
// In the address: ?you=woman, ?q=potato|normal|gaming, ?place=0, 1, 2 ... (else a new game lands anywhere: place.js); for the rigs: ?hold (no loop: __game.step(dt), .draw()), ?worker=0,
// ?at=follow|window|dark|out (the opening taken up there; nothing is saved unless ?save=1 is there too), ?hour=, ?quick (no talk), ?mute=1
// ?new begins again from the conference table; ?give=wood:4,berries:20 what you carry besides; ?take=wood:4,stone:3 those come up the beam from in
// front of you once you are out; ?food=20, ?drink=30, ?math=0
import * as THREE from 'three';
import { makeWalls } from '../../pi-nebula/src/walls.js';
import { shine } from '../../pi-nebula/src/player.js';
import { loadCrew } from '../../pi-nebula/kit/crew.js';
import { makeInput } from '../../shared/input.js';
import { runRestored } from '../../shared/gfxrestore.js';
import { makeIsland, prepare, setScene } from '../../labs/dino/island.js?v=40';
import { sunDirection, elevationOf } from '../../labs/dino/daylight.js?v=1';
import { on as onIsland } from '../../labs/dino/dials.js?v=7'; import { WAITS as PIECES } from '../../labs/dino/steps.js?v=2'; import { known, programs, rehearse, sure } from '../../labs/dino/gpuwait.js?v=1'; import { crackTexture } from '../../shared/fire/fire.js';
import { makeLab, EXPOSURE, dayLevel as labLevel } from '../../labs/wormhole/lab.js?v=12'; import { COUNT } from '../../labs/wormhole/charge.js?v=4';
import { landing } from './place.js?v=2';
import { MEMORY, DIALS, TABLES, K, setDials, sceneOf } from './quality.js?v=20';
import { makeOpening, TIMES } from './opening.js?v=2';
import { makeMeeting, turnsTo, LATE, TALK, LEAD } from './meeting.js?v=2';
import { roundOff, makeWay, makeGuide, makeArrive, makeWayRound } from './guide.js?v=3';
import { makeFollow } from './follow.js?v=7';
import { makeComes } from './comes.js?v=4';
import { freeView } from './roundus.js?v=1';
import { within, clearOfDoor, makeWatcher, makeStepIn, makeInside, makeAfterYou, through, INSIDE } from './control.js?v=5';
import { OUT, makeWays, spotNear, roomFor } from './stops.js?v=15';
import { makeDoor, offer, DOOR } from './door.js?v=3';
import { makeHands } from './hand.js?v=1';
import { makeSlope } from './slope.js?v=3';
import { setHold } from '../../pi-nebula/src/moves.js';
import { peopleAhead, makePeople, turnTo } from './people.js?v=18';
import { makeKeeping } from './keeping.js?v=1';
import { makeView, VIEW } from './view.js?v=8'; import { CAM } from '../../pi-nebula/src/chase.js'; import { makeTalkView, headingFor } from './talkview.js?v=1';
import { makeSigns } from './signs.js?v=14'; import { UNIT, sized, spotAt } from '../../labs/holo-ui/unit.js?v=1';
import { makeSounds, throughDoor } from './sounds.js?v=21';
import { makeFeet, surfaceOf } from './feet.js?v=4';
import { partOf, makeShade, ghost, pastLens } from './light.js?v=4';
import { makeCarry, nameOf } from './carry.js?v=30';
import { RULES } from './rules.js?v=13';
import { openSave, makeSaver } from './save.js?v=18';
import { makeGather } from './gather.js?v=39';
import { STAGE, MELT } from './stage.js?v=5'; import { makeLight } from './scare.js?v=4'; import { TAKEN, happens, islandRests, tooLate } from './taken.js?v=2'; import { openSettings } from './settings.js?v=2';
// (who the two of you are, and up from the table: the start menu's)
import { CAST, other } from './cast.js?v=8'; import { wayFrom, narrow, aroundTable } from './chairs.js?v=2'; import { makeRising } from './rising.js?v=2';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), canvas = $('c'), HOLD = Q.has('hold'), clamp = THREE.MathUtils.clamp;
const TRY = Q.has('at') && !Q.has('save'), SAVE = openSave({ rules: RULES, fresh: STAGE.fresh || Q.has('at'), you: Q.get('you'), id: STAGE.player }), BACK = SAVE.island, NEW = STAGE.on && !BACK /* (a new game, made behind its slides; a saved one is made behind "Welcome back") */, LANDED = landing(Q.has('place') ? +Q.get('place') : BACK ? BACK.place : Q.has('at') || HOLD ? 0 : null) /* (a new game: anywhere; a rig's: the first) */, words = (t) => { t = t.replace(/…$/, ''); if ($('waitwords').textContent !== t) $('waitwords').textContent = t; };
const OWN = openSettings(), voices = () => ({ you: other(CAST[SAVE.who.partner.id].body), loud: OWN.loud });           // (your partner speaks as they are; a new game: chosen on the slides, SAVE.who)

// ── 1. the page's own: the renderer, the scene, the one sun. The haze is put in before any material is made; whether there is a shadow map
// is built into every material, so there always is one (how much is drawn into it is the governor's: shadeOnly, below) ──
prepare(THREE);
const renderer = STAGE.renderer || new THREE.WebGLRenderer({ canvas, antialias: MEMORY.wantAntialias(), powerPreference: 'high-performance', preserveDrawingBuffer: navigator.webdriver === true });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = EXPOSURE; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, 0.1, 40000), { sun, hemi } = setScene(scene, { shadows: true, size: 1024 });
{ const c = sun.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 1; c.far = 400; c.updateProjectionMatrix(); }
const quality = MEMORY.chooseTier(renderer), G = K.makeGovernor({ renderer, quality }); setDials(quality.tier);
sun.shadow.mapSize.setScalar(DIALS.shadows.value || 1024);
{ const most = DIALS.sharpness.values.findIndex((x) => x >= devicePixelRatio); if (most >= 0) G.limit('sharpness', most, 'this screen has no more pixels'); }
let W = 1, H = 1, fit = true, carry = null, saver = null; const upright = () => W < H;
addEventListener('resize', () => { fit = true; }); onIsland('sharpness', () => { fit = true; });
function fitted() { if (!fit) return; fit = false; [W, H] = sized(innerWidth, innerHeight); /* (points: labs/holo-ui/unit.js. In a large window what is written is larger too) */ document.documentElement.style.setProperty('--point', UNIT.k); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, DIALS.sharpness.value)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = W / H; camera.fov = upright() ? 80 : 66; camera.updateProjectionMatrix(); carry?.size(W, H); }
fitted();

// ── 2. what is made. Before the first picture: the island's leaves (one long frame) and its land, the lab, which stands on that land, and
// the people. After it, while the talk goes on: the plants and the animals ──
sure(renderer); const T0 = performance.now(), took = {}, mark = (k) => { took[k] = Math.round(performance.now() - T0); STAGE.mark(k); };
const sounds = STAGE.sounds ||= makeSounds(voices()), input = makeInput(canvas, { camera, stick: { ring: 'rgba(150,220,255,.6)', back: 'rgba(8,34,62,.3)', knob: 'rgba(150,220,255,.55)' } });
input.enabled = !STAGE.on; let covered = true, coverFrom = 0, quick = 0;           // (the wait is up; since when the rooms are ready behind it; how long their pictures have come quickly)
// (behind the slides, one material's at a time and a frame between: asked for all at once, the page stood still for a second and more till the last of them was there)
async function readied() { const seen = new Set(), ones = [], gone = new Set(); if (OVER) for (const M of lab.cutter.meshes) for (const o of [M.m, M.cm]) if (!o.visible) gone.add(o); /* (of a lab long since cut: not what stands only in the whole one; homeroom.js ready) */ scene.traverse((o) => { if (!o.isMesh || !o.material || gone.has(o)) return; const k = [].concat(o.material).map((m) => m.uuid).join() + (o.isInstancedMesh ? 'i' : '') + (o.isSkinnedMesh ? 's' : ''); if (!seen.has(k)) { seen.add(k); ones.push(o); } }); if (NEW || !STAGE.on) for (const o of ones) { const kids = o.children; o.children = []; const got = renderer.compileAsync(o, camera, scene); o.children = kids; await got; await turn(); } else await programs(renderer, ones, camera, scene); await known(renderer, turn); }
const blind = new THREE.PerspectiveCamera(1, 1, 0.01, 0.02), dot = new THREE.WebGLRenderTarget(1, 1);
let shades0 = false, shades1 = false, shading = 0; const shadesOf = new Map();          // (the shadows' programs, shadesSoon: asked for; asked for once more at the end; how many lots are on their way)
let isle = null, isleReady = false, pushed = false, trouble = null;
const eye0 = new THREE.PerspectiveCamera(66, camera.aspect, 0.1, 40000), towards = new THREE.Vector3(Math.sin(LANDED.heading), 0, Math.cos(LANDED.heading)); eye0.position.set(LANDED.x, LANDED.y + 1.6, LANDED.z).addScaledVector(towards, 10); eye0.lookAt(eye0.position.clone().add(towards));
const HERE = BACK && BACK.place === LANDED.n ? BACK.at : null; if (HERE) { towards.set(Math.sin(HERE.yaw), 0, Math.cos(HERE.yaw)); eye0.position.set(HERE.x, HERE.y + 1.6, HERE.z); eye0.lookAt(eye0.position.clone().add(towards)); towards.set(Math.sin(LANDED.heading), 0, Math.cos(LANDED.heading)); }      // (a saved game: the land is made ready where you are)
const oops = (t) => { trouble = t; window.__oops?.(t); };
// (all three at once: while one waits for a file, another is made)
words('Opening the lab');
// (behind the slides everything long is made a little at a time, a frame between, so that a press is answered at once. On from a task of its own, after that
// frame: straight on from inside it, what is drawn here would come after the slides' own picture, and be seen)
const turn = () => new Promise((go) => STAGE.frame(() => setTimeout(go, 0)));
// (a game that goes on: only a still slide is up, and nobody presses anything any more: some 45 ms of work between two frames, and not 12)
let since = 0; const slice = NEW ? turn : () => (performance.now() - since < 45 ? new Promise((go) => setTimeout(go, 0)) : turn().then(() => { since = performance.now(); })); if (STAGE.on) PIECES.while = () => STAGE.busy();      // (and none of it while someone at the table is being gone up to or changed: start.js)
let labHere, painted; const leaves = new Promise((go) => { painted = go; }), lab_ = new Promise((go) => { labHere = go; });
const KEEP = makeKeeping({ renderer, turn, place: LANDED.n, off: Q.get('kept') === '0' }); if (Q.has('kept')) window.__keep = KEEP;          // (what was made here before and comes out the same: keeping.js)
const crewComing = loadCrew().then((l) => { if (STAGE.on) l.memo = KEEP.memo; return l; }), islandComing = makeIsland({ kept: KEEP, renderer, scene, camera, eye: eye0, sun, hemi, clearing: { x: LANDED.x, z: LANDED.z, y: LANDED.y, r: 12.5 }, firstSight: { heading: LANDED.heading, out: 10 }, hour: Q.has('hour') ? +Q.get('hour') : BACK ? BACK.hour : 8, person: true, loose: true, gentle: !BACK || STAGE.on, saved: HERE && BACK.world || undefined, ms: { valueOf: () => (covered ? STAGE.on ? NEW ? 24 : 48 : 80 : 5) } /* (longer pieces while only the wait is to be seen) */, worker: Q.get('worker') !== '0', onTrouble: oops, onProgress: (f, w) => { if (/^Shaping/.test(w)) painted(); if (STAGE.on && /^A first/.test(w) && !shades0) shadesSoon(); took.share = f; took.words = w; if (covered) words(/^ready/i.test(w) ? 'Almost there' : w); took['say ' + w.replace(/[\d…].*$/, '').trim()] ??= Math.round(performance.now() - T0); } });
const BUILT = STAGE.on && !!HERE && !!BACK?.more?.stations?.list?.some((b) => b.built); if (BUILT) import('./kinds.js?v=6').then((K) => K.ahead(BACK.more.stations.list)).catch(() => {});          // (a saved game with something built: the files of what stands there, asked for with all the others)
if (BACK && STAGE.on) crewComing.then((lib) => peopleAhead(lib, SAVE.who)).catch(() => {});          // (whatever is wrong with it is said where it is waited for)
islandComing.then(async (i) => {
  isle = i; isle.group.visible = false; mark('land'); isle.aside?.ask('cracks').then((q) => { if (q) crackTexture(q.art); });          // (the picture of every fire: a quarter of a second, the first time one is near)
  const l = await lab_; for (const m of [].concat(isle.land.material || [])) l.openGround(m); l.stand(l.where); mark('stood');   // (the lab's edge laid on the real land)
  await isle.loaded; l.footing.again(); if (!pushed) isle.pause(true); isleReady = true; mark('island');
}).catch((e) => oops(e.message || String(e)));
// (a saved game goes on in what is left of the lab, so only that is made now; the whole of it, which one sees again by the way home, once the systems are there: joined. With the way open already it may be asked for at once, and is made with the rest)
const OVER = !!(BACK && STAGE.on && !(BACK.more?.home?.way || BACK.more?.home?.home || Q.has('home')));
words('Building the rooms'); const lab = await makeLab({ renderer, scene, sun, at: { x: LANDED.x, y: LANDED.y, z: LANDED.z, heading: LANDED.heading }, ground: (x, z) => (isle ? isle.heightAt(x, z) : LANDED.y), around: (after) => { if (!after && isle) isle.show(false); }, turn: STAGE.on ? slice : null, over: OVER, mirrors: KEEP.mirrors }); KEEP.later(() => lab.keep?.()); if (OVER) { lab.experiment.reset(true); lab.setAfter(true); } mark('lab'); labHere(lab);
// (the graphics card's programs begun now, while the people are made)
const ready4 = STAGE.on ? readied() : renderer.compileAsync(scene, camera), crew = await crewComing; mark('crew');
const walls = makeWalls({ zones: [], doors: [] }, { ground: lab.groundAt }); await lab.walked; mark('walked'); lab.join(walls);
const ways = makeWays({ walls, land: () => (lab.S.after ? isle : null), indoors: (x, z) => lab.indoors({ x, y: LANDED.y, z }) }), places = lab.places();
words('Letting everyone in'); const people = await makePeople({ lib: crew, scene, walls: ways, places, who: NEW ? async () => (SAVE.who = await STAGE.chosen() || SAVE.who) : SAVE.who, others: !BACK, turn: STAGE.on ? slice : null, table: STAGE.table, at: (p) => lab.at(p), heading: (h) => lab.heading(h) }), { me, partner } = people; if (NEW) sounds.goesWith(voices().you); ways.bodies = [me.pos, partner.pos]; mark('people'); if (BACK && STAGE.on) { const L = []; for (const P of [me, partner]) P.c.root.traverse((o) => { if (o.material) L.push(o); }); programs(renderer, L, camera, scene).catch(() => {}); }          // (what the two of you are drawn by, begun now)
const signs = makeSigns({ scene, name: people.name }), view = makeView({ camera, ways }), door = makeDoor(), leaf = lab.built.doors.find((d) => Math.hypot(d.at[0] - 0, d.at[1] - 10) < 0.6) || null;
TABLES.follow(G);
// (the floor where there is one, else the land: for what is put down, and a foot planted for the axe)
const floorOf = (x, z) => { const land = isle ? isle.heightAt(x, z) : LANDED.y; return Math.hypot(x - LANDED.x, z - LANDED.z) < 13.5 ? walls.floorAt(x, z, LANDED.y + 0.6, 1.6) ?? land : land; };
carry = await makeCarry({ scene, camera, lib: crew, recipe: people.recipe, me, view, input, canvas, heightAt: floorOf, doorAt: places.door.at, facing: LANDED.heading, had: BACK?.inv, vital: { ...(BACK?.vital || {}), ...Object.fromEntries(['food', 'drink', 'health'].filter((k) => Q.has(k)).map((k) => [k, clamp(+Q.get(k) || 0, 0, 100)])) }, day: BACK?.day, lit: lab.lit, changed: () => saver?.touch(), play: (n, at) => sounds.play(n, { at }) }); carry.waterAt = (x, z, reach) => isle?.waterAt?.(x, z, reach) || null; carry.size(W, H); mark('carry');
const listOf = (k) => (Q.get(k) || '').split(',').filter(Boolean).map((t) => t.split(':')).map(([id, n]) => [id, Math.max(1, Math.round(+n || 1))]).filter(([id]) => nameOf(id));
for (const [id, n] of listOf('give')) carry.give(id, n);
// (walk up to a tree, a boulder, a bush, fresh water: gather.js)
const gather = makeGather({ scene, camera, canvas, input, me, partner, view, ways, carry, sounds, isle: () => (lab.S.after ? isle : null), centre: [LANDED.x, LANDED.y, LANDED.z, 13], player: SAVE.player, floor: floorOf, math: Q.has('math') ? Q.get('math') !== '0' : BACK ? BACK.math : true, begun: BACK?.begun, saved: () => saver?.touch() }); gather.signPanel = signs.prompt.panel; gather.namePanel = signs.over.label;
// THE MAP (map.js): the small round one in a corner from the moment you are out, the large one on M. It stands on carry's own screen of light, and is stepped and drawn there
import { makeIslandMap } from './map.js?v=19';
carry.map = makeIslandMap({ carry, input, canvas, renderer, view, me, partner, name: people.name, isle: () => isle, out: () => opening.step === 'out' && !taken?.quiet, asking: () => gather.ask.isOpen || (!!systems?.busy && !systems.of.weapons?.brief) /* (a stab is over in a moment: the small map stays for it) */ || gather.more.some((m) => m.page), place: { x: LANDED.x, z: LANDED.z, r: 12.3 }, play: (n) => sounds.play(n), had: BACK && HERE ? BACK.map || 'before' : null });
{ const keeps = SAVE.write; SAVE.write = (s) => keeps({ ...s, map: carry.map.plain() }); }          // (what of the island is known: map.js)

// ── 3. where everyone is ──
const v0 = new THREE.Vector3(), P3 = (p) => lab.at(p), planOf = (p) => { const q = lab.toPlan(p); return [q.x, q.z]; }, flat = (p) => [p.x, p.z];
// (you by your chair, across the table from most of them; your partner at its head, by the whiteboard)
// (from the slides you both get up out of the chairs you were picked in instead, you as the talk begins, your partner as it ends: rising.js)
// (what goes by who the two of you are, and in which chairs: laid out by seated(), below, and once more if somebody else is picked while the slides are still up: recast())
let RISE = {}, SIDE = 1, way = null, guide = null, shades = null, meeting = null, opening = null; const up = (k) => !!RISE[k] && !RISE[k].done, STILL = { x: 0, y: 0, mag: 0 };
const turner = makeTalkView(); let looked = 0; const spoken = (id, k = 1) => { const p = id === 'partner' ? (up('partner') && RISE.partner.sits ? partner.sitter.head : partner.pos) : people.seated.find((s) => s.id === id)?.head; return p ? [[...planOf(p), k]] : []; };
const NEARER = 0.72, HEADOF = [1.75, 0, -11.4], ROUND = Math.PI + 0.5; function seated() {
  RISE = Object.fromEntries([['me', me], ['partner', partner]].map(([k, P]) => [k, P.sitter ? makeRising({ P, people, ways, at: P3, heading: (h) => lab.heading(h), seat: CAST[P.id].seat, stands: P === me }) : null]));
  if (!RISE.me) me.place(P3([2.65, 0, -14.55]), lab.heading(-0.95)); if (!RISE.partner) partner.place(P3(HEADOF), lab.heading(ROUND)); SIDE = RISE.me ? RISE.me.side : 1; view.chase.zoom = upright() ? 1 : NEARER; const stand = RISE.me ? RISE.me.stand : me.pos;
  // (the two who speak first are in the picture: both, where it is wide enough)
  view.snap(stand, lab.heading(headingFor([...spoken('s1'), ...spoken('s2', upright() ? 0.35 : 1)], { at: planOf(stand), back: CAM.dist * view.chase.zoom, side: 0, half: Math.tan(camera.fov * Math.PI / 360) * camera.aspect })));
  way = makeWay(roundOff([...(RISE.partner ? wayFrom(CAST[partner.id].seat).map(([x, z]) => flat(P3([x, 0, z]))) : [flat(partner.pos)]), ...places.way.slice(2, -1).map(flat), flat(P3([0, 0, 9]))], 0.9)); guide = makeGuide(way, { on: true, doors: lab.built.doors.map((d) => flat(P3([d.at[0], 0, d.at[1]]))).filter(([x, z]) => { const n = way.at(way.along(x, z)); return Math.hypot(n[0] - x, n[1] - z) < 0.5; }).map(([x, z]) => way.along(x, z)) });
  shades = new Map(people.all.map((c) => [c, makeShade(c, lab.lit)])); for (const c of people.all) shine(c, roomLight);
  meeting = makeMeeting({ lineSecs: (n) => sounds.secs(n) }); opening = makeOpening({ talkSecs: Q.has('quick') ? 1 : meeting.secs, lead: LEAD });
}
const roomLight = lab.sets.rooms.solid.envMap; seated();
const after = makeFollow({ side: 1 }), byDoor = P3([0.72, 0, 9.42]);
// (a place either side of the control room's door, inside: your partner takes the one on their own side of the room, and so does not cross before you on your way to it)
const byDoors = [byDoor, P3([-0.72, 0, 9.42])].map((q) => flat(q));
// (a way between two places on the lab's floor)
// (it is a few steps at the most: where there is none it gives up at once. Looked for all over the lab, finding none stood the page still for over a second)
const wayTo = (a, b) => { const y = places.window.at.y, w = walls.path(v0.set(a[0], y, a[1]).clone(), v0.set(b[0], y, b[1]).clone(), { most: 60 }); return w && !w.short ? w.map(flat) : null; };
// (the places by the window are as near the wall as a person fits; with the lab turned some ways the walls' own grid leaves no room there: then a hand's breadth nearer the middle)
const beside = places.window.beside.map((q) => { const [x, z] = planOf(q); return wayTo(flat(P3([0.05, 0, 8.35])), flat(q)) ? flat(q) : flat(P3([x - 0.1 * Math.sign(x), 0, z + 0.1])); });
// (the same, worked out a few thousandths of a second at a time: with you in the doorway there may be none, and that takes long to find out)
const seekTo = (a, b, clearOf, off) => { const y = places.window.at.y, P = walls.plan(new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3(b[0], y, b[1]), { most: 2000, avoid: (x, z) => Math.hypot(x - clearOf[0], z - clearOf[1]) < off }); return { step: (ms) => P.step(ms), get way() { return P.way && !P.way.short ? P.way.map(flat) : null; } }; };
const arrive = makeArrive({ spots: [...beside, flat(P3([0.05, 0, 8.35])), flat(byDoor)], path: wayTo, there: (p) => clearOfDoor(planOf({ x: p[0], y: 0, z: p[1] })) }), watcher = makeWatcher(), stepIn = makeStepIn(), clearFor = (ax, az, bx, bz) => ways.clear(ax, az, bx, bz, floorOf(ax, az)), comes = makeComes({ follow: after, clear: clearFor }), inside = makeInside({ spots: [...byDoors, ...beside], path: seekTo }), toDoor = makeInside({ spots: byDoors, path: seekTo, passes: [INSIDE.clear], keeps: true }); let stood = 0;          // (stood: seconds you have been standing still since the flash)
// (TO YOUR PARTNER, WHATEVER STANDS BETWEEN: the table with its chairs is one smooth shape to walk along (chairs.js, stops.js W.round), and pushed on toward them while something
// holds you up you are walked round it: guide.js makeWayRound)
ways.round = aroundTable(places.seats.map((s) => ({ at: planOf(s.at), heading: s.heading - LANDED.heading }))).map(([x, z]) => flat(P3([x, 0, z])));
const wayRound = makeWayRound({ plan: (a, b) => { const y = places.window.at.y, P = walls.plan(new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3(b[0], y, b[1]), { most: 2000 }); return { step: (ms) => P.step(ms), get way() { return P.way ? P.way.map(flat) : null; } }; } });
function roundTo(dt, move) {
  if (opening.step !== 'follow' || up('me') || !(move.mag > 0.3)) { wayRound.forget(); return null; } const a = view.yaw, s = Math.sin(a), c = Math.cos(a), l = Math.hypot(move.x, move.y) || 1, p = flat(me.pos), q = flat(partner.pos), y = me.pos.y;
  return wayRound.step(dt, { p, to: q, wish: [(s * move.y - c * move.x) / l, (c * move.y + s * move.x) / l], goal: guide.done ? q : way.at(Math.max(way.along(...p), way.along(...q))), clear: (m, n) => ways.clear(...m, ...n, y) });
}
const feet = makeFeet({ play: (on, o) => { sounds.step(on, o); systems?.of.armour?.stepped(o); } });          // (stepped: the armour's clatter on a running step, armour.js)

// ── 4. the opening's steps, as they come ──
const SPOKEN = TALK.map((b) => b.line), at3 = { lets: new THREE.Vector3(), door: new THREE.Vector3() }, voice = () => people.headOf(partner, at3.lets); let clock = 0, airIn = 0, going = false, held = 0, steady = 0, lineAt = -1; const log = [];
const DO = {
  'lets go'() { going = true; },
  charge() { sounds.charge(true); }, 'charge stops'() { sounds.charge(false); },
  flash() { lab.experiment.start(); }, 'power fails'() { sounds.play('fails'); },
  'power is out'() { sounds.play('power is out', { at: voice() }); }, 'to the door'() {},
  'door pushed'() {}, 'where are we'() { sounds.play('where are we', { at: voice() }); },
};
function landed() {                                    // (the moment itself, under the white)
  people.leave(); held = 1; steady = 0; isle.pause(true); if (isle.sound) quietly(0); leftOutside();
}
// (the island's calls: louder and softer by the door; its own setting, kept by the Dino Lab in this browser, is left as it was)
let quietAt = -1; function quietly(v) { v = Math.min(1, Math.round(v * 20) / 20 * 0.8 * OWN.loud); if (v === quietAt) return; quietAt = v; let was = null; try { was = localStorage.getItem('dinolab.sound'); } catch (e) { /* no storage */ } isle.sound.on = true; isle.sound.setVolume(v); try { if (was == null) localStorage.removeItem('dinolab.sound'); else localStorage.setItem('dinolab.sound', was); } catch (e) { /* no storage */ } }

// THE SCARY START (taken.js: when, where; takenview.js): on Scary, as a new game's door opens for the first time, somebody was left outside. Never from a save. ?at=out&scare=scary&boss=1 shows it
let taken = null; const headIn = new THREE.Vector3(); function leftOutside() {
  if (!happens({ scare: scare(), fresh: NEW, asked: TRY && Q.has('boss') })) return; const d = places.door.at;
  import('./takenview.js?v=13').then((m) => m.makeTakenView({ THREE, renderer, scene, isle, lib: crew, sounds, camera, view, wait: TRY && !Q.has('hold') && Q.get('at') === 'out' ? 6 : 0, door: { x: d.x, y: d.y, z: d.z, heading: LANDED.heading }, day: () => dayLevel, say: (n) => sounds.say(n, { at: voice, now: true }), dress: (c) => shine(c, roomLight), drops: Q.get('boss') === '2' })).then((k) => { if (tooLate({ pushed, asked: TRY && Q.has('boss') })) { k.dispose(); return; } taken = k; ways.also = () => (taken ? taken.solid : []); rests(); }).catch((e) => console.error('the scary start: ', e));
}
// (the island goes on for a moment before the door is pushed, for its animals to run off, and rests again. Made Friendly, or anything but Scary, in the middle of it: gone at once. flat: the pack or a page is open; above: the plan)
let ran = 0; const rests = () => { if (isle) isle.pause(islandRests({ pushed, hidden: document.hidden, covered: covered && STAGE.on, taken: !!taken, ran })); };
function takenOn(dt, above = false) {
  if (!taken || held) return; if (!happens({ scare: scare(), fresh: true })) taken.leave(); else taken.step(dt, { door: door.at, you: me.pos, eye: people.headOf(me, headIn), flat: above || carry.open || gather.ask.isOpen || !!systems?.busy, above });
  const had = ran; ran += dt; if (taken.done) taken = null; if (!pushed && (!taken || (had < TAKEN.herd.runs && ran >= TAKEN.herd.runs))) rests();
}
// ── 5. what you can do ──
let offered = null; const doorAt = places.door.at.clone(), doorSign = new THREE.Vector3();
const slope = makeSlope({ THREE, height: (x, z) => isle.heightAt(x, z) }), hands = makeHands({ door: [0, 10], half: 0.61 }), HOLDS = { hands: null, palms: [null, null], fingers: [[0, 1, 0], [0, 1, 0]], share: [0, 0] };
// (asked for: you step up to it and put your hands to it, and it goes from there: hand.js)
function use() { if (carry.own.open) { carry.own.show(false); return; } if (!offered && !hands.on && gather.use()) return; if (offered && !door.moving && !hands.on) hands.begin(planOf(me.pos), !door.open); }
// you at the door: walked up to it, turned to it, your hands on it and going with it. Walking off lets go of it
function atDoor(dt, move) {
  const to = lab.heading(planOf(me.pos)[1] > 10 ? Math.PI : 0), off = Math.abs(Math.atan2(Math.sin(to - me.heading), Math.cos(to - me.heading))); if (move.mag > 0.3) hands.let(); const h = hands.step(dt, { p: planOf(me.pos), at: door.at, off });
  if (h.touch) { if (door.open && between()) hands.let(); else moveDoor(); }
  if (hands.on && !(move.mag > 0.3 && door.moving)) people.walk(dt, me, h.to ? flat(P3([h.to[0], 0, h.to[1]])) : null, h.v, { face: to }); else { people.turnOff(me); people.letGo(dt, me); me.update(dt, { move, run: false, yaw: view.yaw, others }); people.pace(me); }
  if (h.hands) { const f = [Math.sin(to), 0, Math.cos(to)]; HOLDS.hands = h.hands.map(([x, y, z]) => { const q = P3([x, 0, z]); return [q.x, me.drawnY + y, q.z]; }); HOLDS.palms[0] = HOLDS.palms[1] = f; HOLDS.share[0] = HOLDS.share[1] = h.share; setHold(me.moves, HOLDS); me.held = true; } else if (me.held) { me.held = false; me.moves.hold = null; }
}
// (is anyone in the doorway, or your partner on the other side of it? Then it is not shut)
const between = () => { const q = planOf(partner.pos), p = planOf(me.pos); return (Math.abs(q[1] - 10) < DOOR.others[0] && Math.abs(q[0]) < DOOR.others[1]) || Math.sign(q[1] - 10) !== Math.sign(p[1] - 10); };
function moveDoor() {
  if (!door.use()) return; if (!pushed) { pushed = true; isle.pause(document.hidden); } sounds.play(door.open ? 'pushed' : 'pulled', { at: at3.door.copy(doorAt).setY(doorAt.y + 1.1) }); lab.openDoor('control', door.open);
}
const eyes = () => view.turnTo(!view.own);
$('eyes').onclick = () => input.press('KeyV'); $('bag').onclick = () => { $('bag').blur(); /* (else the next Space would press it again) */ input.press('KeyI'); }; $('menu').onclick = () => { $('menu').blur(); systems?.of.settings?.ask(); };
// (a slow finger too, and one that shakes a little: "Wind it" pressed for a second did nothing at all. It was the same button all the while)
const tapped = (p) => { const [x, y] = spotAt(p.x, p.y, canvas); if (gather.over?.(x, y)) return; /* (the row of your weapons is there: weapons.js) */ if (carry.pressed(x, y, p.touch) || gather.pressed(x, y, p.touch)) return; if (signs.hit(camera, x, y, W, H, p.touch ? 26 : 6)) { input.press('KeyE'); gather.signed = performance.now(); } }; input.onPick(tapped); input.onSlow?.(tapped);
document.addEventListener('visibilitychange', () => { rests(); if (document.hidden) saver?.now(); }); addEventListener('pagehide', () => saver.now());
// THE SAVE (save.js): by itself, from the moment you are out. After ?new the word goes out of the address, or the page opened again would begin again
const plain = () => ({ ...(BACK || {}), inv: carry.pack(), hand: craft?.put.hand || carry.hand, left: carry.left, vital: { ...carry.vital }, at: { x: me.pos.x, y: me.pos.y, z: me.pos.z, heading: me.heading, yaw: view.yaw, own: (view.own && !taken?.lends) || !!craft?.put.own, ...(systems?.of.canoe?.ashore || {}) /* (out in the canoe: on the nearest bank, where it lies then) */ }, place: LANDED.n, day: carry.needs.day, hour: isle.hour, math: gather.math, door: door.open, lying: [...carry.ground.plain(), ...gather.lying()], begun: gather.begun(), scare: scare(), world: isle.saved ? isle.saved() : (HERE && BACK.world) || null });
saver = makeSaver({ times: RULES.save, say: (kept) => { if (!(kept && taken?.quiet)) carry.word(kept ? 'Saved' : 'This browser does not save'); }, save: () => { const kept = SAVE.write(plain()); if (kept && Q.has('new')) { const u = new URL(location.href); u.searchParams.delete('new'); history.replaceState(null, '', u); Q.delete('new'); } return kept; } });
// (the keys, said quietly till you have walked a little; nothing is said of them again)
let walked = 0, deep = 0, helps = ''; const TOO_DEEP = 'Too deep to wade';
// (the same quiet line where the water stops you: while you still try, and a moment after)
function wades(dt, move) { const x = me.pos.x + Math.sin(me.heading) * 0.45, z = me.pos.z + Math.cos(me.heading) * 0.45; deep = lab.S.after && !me.up && !systems?.of.canoe?.on /* (you sit in it, over the deep) */ && ways.deck?.at(me) == null /* (nor on a bridge) */ && move.mag > 0.3 && me.speed < 0.9 && isle.waterDepthAt(x, z) > OUT.waist ? 1.8 : Math.max(0, deep - dt); }
function help() { const on = ((walked < 4 && clock > 1.5 && !Q.has('mute')) || deep > 0) && !(gather.ask.isOpen || carry.open || carry.beam.bar.want || (taken?.quiet && door.open));          // (never over a question, the pack, the bar or the scary start)
  $('help').classList.toggle('on', on); if (on && deep > 0) { if (helps !== TOO_DEEP) $('help').textContent = helps = TOO_DEEP; } else if (on && !helps) $('help').innerHTML = helps = input.touch ? 'Left thumb walks, right thumb looks round' : '<b>W A S D</b> or arrows walk, <b>Shift</b> runs, drag to look round, <b>V</b> changes the view'; $('eyes').hidden = !input.touch; $('bag').hidden = !carry.S.on; $('menu').hidden = !systems?.of.settings?.clear || !!(taken?.quiet && door.open); }

// ── 6. a frame ──
const SUN = new THREE.Vector3(0, 1, 0), eyeP = new THREE.Vector3(), headP = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), ray = new THREE.Vector3(), lookAt = {}, face = (P, p) => Math.atan2(p.x - P.pos.x, p.z - P.pos.z), others = []; let white = 0, sunUp = 40, dayLevel = 1;
const WINDOW_AT = planOf(places.window.at), CLOCK = P3([0, 2.72, 6.5]), inRoom = (p) => within(planOf(p));
// (could you see someone standing there? a line from your head to theirs, past walls and doors only)
const sees = (x, z) => { headP.set(me.pos.x, me.pos.y + 1.55, me.pos.z); ray.set(x, me.pos.y + 1.4, z).sub(headP); const l = ray.length(); return l < 0.4 || (l < 18 && walls.reach(headP, ray.divideScalar(l), l) > l - 0.3); };
const whoAt = (id) => { if (id === me.id) id = 'you'; else if (id === partner.id) id = 'partner'; if (id === 'you') return people.headOf(me, lookAt.you ||= new THREE.Vector3()); if (id === 'partner') return people.headOf(partner, lookAt.partner ||= new THREE.Vector3()); return people.seated.find((s) => s.id === id)?.head || null; };
// (can a point be seen by the camera, past the walls?)
const inSight = (p) => { ray.copy(p).sub(camera.position); const l = ray.length(); return l < 0.5 || walls.reach(camera.position, ray.divideScalar(l), l) > l - 0.25; };
let nearer = true, marked = false, walkedOff = false, late = 0, stood4 = 0, turned = null, lastBeat = null, nowBeat = null, saidLine = -1;
// (the view turns to whoever speaks, and a moment ahead to who speaks next; then after your partner, till you set off. Your first look round ends it: talkview.js)
function turnToTalk(dt, feet, look, move) {
  if (!NEW || turner.over || held || covered) return; looked += Math.abs(look.dx) + Math.abs(look.dy); const st = opening.step; if (looked > 14 || (st !== 'talk' && st !== 'follow') || (st === 'follow' && move.mag > 0.1)) return turner.stop();
  const now = going ? null : meeting.at(opening.t), next = now && now.into > now.beat.said + 0.3 ? meeting.beats[now.i + 1] || now.beat : now?.beat, who = going ? 'partner' : next?.who; if (!who) return;
  view.yaw += turner.step(dt, spoken(who), { at: planOf(feet), h: view.yaw - lab.heading(0), back: view.back * (1 - view.k), side: view.side * (1 - view.k), half: Math.tan(camera.fov * Math.PI / 360) * camera.aspect });
}
function talk(dt) {
  const now = going ? null : meeting.at(opening.t); if (now && nowBeat && now.i !== nowBeat.i) lastBeat = nowBeat.beat; if (now) nowBeat = now;
  if (now && now.i !== saidLine) { saidLine = now.i; log.push({ t: +clock.toFixed(2), e: 'turn', who: now.beat.who, ms: performance.now() }); sounds.play(now.beat.line, { at: whoAt(now.beat.who) }); }
  for (const s of people.seated) { const d = going ? { look: sees(partner.pos.x, partner.pos.z) || clock % 7 < 4 ? 'partner' : 'you', do: null } : turnsTo(s.id, now, lastBeat); s.step(dt, { look: whoAt(d.look), do: d.do }); }
  return now;
}
const afterYou = makeAfterYou(); let wish = null;
function partnerStep(dt) {
  const st = opening.step; others.length = 0; ways.leads = false;                             // (you and they keep an arm's length apart by themselves: stops.js W.bodies)
  if (up('partner') && !(going && !covered)) { const d = turnsTo('partner', nowBeat, lastBeat); RISE.partner.sit(dt, { look: whoAt(d.look), do: d.do }); return; } if (up('partner') && RISE.partner.up(dt, { look: opening.t < 0.7 ? whoAt('you') : null, others })) return;
  if (st === 'talk') { const now = nowBeat, d = turnsTo('partner', now, lastBeat), p = whoAt(d.look); people.walk(dt, partner, null, 0, { face: d.look === 'you' ? face(partner, me.pos) : lab.heading(ROUND), others }); people.heed(partner, p, d.do === 'speak' ? 'speak' : d.do ? 'listen' : null); return; }
  if (!opening.after('dark') && going) {
    if (!guide.done) { ways.leads = true; ways.tight = narrow(...planOf(partner.pos)); const g = guide.step(dt, { me: flat(partner.pos), you: flat(me.pos), sees, pace: me.speed + 0.1 }); people.walk(dt, partner, g.v ? g.to : null, g.v, { face: g.waits && guide.waited > 0.35 ? face(partner, me.pos) : null, others }); people.heed(partner, g.waits ? whoAt('you') : null); people.hold(partner, null); return; }
    if (!arrive.done) { const g = arrive.step(dt, { me: flat(partner.pos), you: flat(me.pos) }); people.walk(dt, partner, g.v ? g.to : null, g.v, { others }); people.heed(partner, null); return; }
    // at the window, their hands on the console, looking at the machine; back at you while you are not in yet, and turned to you if you stay out there
    // (the test running: you, a hand to the control as it begins, the clock, the machine, you once more, the machine: control.js through)
    late = watcher.here ? 0 : late + dt; const calls = late > 2, T = through(toFlash); people.walk(dt, partner, null, 0, { face: calls ? face(partner, me.pos) : places.window.heading, others });
    const set = !calls && Math.abs(Math.atan2(Math.sin(partner.heading - places.window.heading), Math.cos(partner.heading - places.window.heading))) < 0.1; people.hold(partner, set ? 'panel' : null, clock, 2.1, null, T.press); people.heed(partner, late || T.look === 'you' ? whoAt('you') : T.look === 'clock' ? v1.copy(CLOCK) : T.look === 'hand' ? v1.copy(places.window.look).lerp(partner.pos, 0.88).setY(places.window.at.y + 0.95) : v1.copy(places.window.look)); return;
  }
  people.hold(partner, null);
  if (st === 'dark') { people.walk(dt, partner, null, 0, { face: opening.t > 0.9 ? face(partner, me.pos) : null, others }); people.heed(partner, opening.said || opening.t > 1.4 ? whoAt('you') : v1.copy(places.window.look)); return; }
  // (you lie on the cot, or are waking there: your partner stands by you, whatever else they would do in that room, danger.js)
  { const g = systems?.of.danger?.holds && gather.mate(dt); if (g) { stood4 = 0; turned = null; comes.forget(); inside.forget(); after.track(me.pos); people.walk(dt, partner, g.to, g.v, { face: g.face, others }); people.heed(partner, g.look); return; } }
  // (hurt, they sit where they were struck till you help them up: no order, doorway or watching place moves them, danger.js)
  if (st === 'out' && systems?.of.danger?.mate?.down) { stood4 = 0; turned = null; comes.forget(); inside.forget(); after.track(me.pos); systems.of.danger.kneel(dt); people.walk(dt, partner, null, 0, { others }); people.heed(partner, whoAt('you')); return; }
  // (you, back in the control room: your partner comes in with you and stands clear of the door, so that it can be shut)
  const pp = planOf(partner.pos), mp = planOf(me.pos), byIt = ([x, z]) => Math.abs(x) < 1.2 && Math.abs(z - 10) < 1.4, inTheirWay = ([x, z]) => Math.abs(x) < 0.55 && z > 8.8, aside = st === 'out' ? afterYou.step(dt, { you: mp, wish, her: pp }) : null;
  ways.tight = (st === 'out' || st === 'door') && ((inRoom(me.pos) && Math.abs(pp[0]) < 3 && pp[1] < 12.2) || (byIt(mp) && byIt(pp)));
  if (aside) { after.track(me.pos); inside.forget(); const d = Math.hypot(aside[0] - pp[0], aside[1] - pp[1]); people.walk(dt, partner, d > 0.05 ? flat(P3([aside[0], 0, aside[1]])) : null, d > 0.05 ? 1.5 : 0, { face: d > 0.05 ? null : face(partner, me.pos), others }); idleLook(dt, d > 0.05); return; }
  // (asked for something, or ahead of you: they are at it by themselves, orders.js)
  if (st === 'out' && systems?.of.orders?.leads(dt, others)) { stood4 = 0; turned = null; inside.forget(); comes.forget(); after.track(me.pos); return; }
  if (st === 'out' && inRoom(me.pos) && Math.abs(pp[0]) < 3 && pp[1] < 12.2) {
    after.track(me.pos); const g = inside.step(dt, { me: flat(partner.pos), you: flat(me.pos), look: view.yaw, tight: pp[1] > 9.5 && inTheirWay(mp) }); people.walk(dt, partner, g.v ? g.to : null, g.v, { face: g.done ? face(partner, me.pos) : null, others }); idleLook(dt, g.v > 0); return;
  }
  inside.forget();
  const doorway = Math.abs(planOf(partner.pos)[1] - 10) < 1.2 || Math.abs(planOf(me.pos)[1] - 10) < 1.2;
  if (st === 'door' || (st === 'out' && opening.t < 1.6)) { stood = me.speed > 0.1 ? 0 : stood + dt; toDoor.by = stood > INSIDE.waits; const g = toDoor.step(dt, { me: flat(partner.pos), you: flat(me.pos), look: view.yaw }); people.walk(dt, partner, g.v ? g.to : null, g.v, { face: st === 'out' ? lab.heading(0) : face(partner, doorAt), others }); people.heed(partner, st === 'out' ? v1.copy(doorAt).addScaledVector(towards, 9).setY(doorAt.y + 2.2) : clock % 6 < 2.2 ? whoAt('you') : v1.copy(doorAt).setY(doorAt.y + 1.3)); return; }
  // (the animal you ride, or are getting up on: beside it, off its legs and its ladder; and never in the way from the eye to you: roundus.js)
  const R = systems?.of.tame?.mount?.ride, by = R ? { x: R.at.x, z: R.at.z, heading: R.at.h, half: R.A.half, r: R.A.r, v: R.at.v, gets: R.state !== 'on', side: R.plan?.side || 1, at: R.plan?.to } : null, sight = view.own ? null : { eye: flat(camera.position), yaw: view.yaw };
  { let g = gather.mate(dt); if (g) { if (sight && !systems?.of.canoe?.on /* (to their bench in the canoe they come through your view all the same: kept out of it they never got there) */ && !partner.low && !partner.moves.bed && !systems?.of.danger?.busy && !systems?.of.home?.room?.inside && !systems?.of.home?.room?.busy) { const q = freeView({ x: partner.pos.x, z: partner.pos.z, heading: partner.heading }, g.to ? { x: g.to[0], z: g.to[1], v: g.v } : null, { sight, you: me.pos, clear: clearFor, keep: after }); if (!q !== !g.to || (q && (q.x !== g.to[0] || q.z !== g.to[1]))) g = { ...g, to: q ? [q.x, q.z] : null, v: q ? q.v : 0 }; } stood4 = 0; turned = null; comes.forget(); after.track(me.pos); people.walk(dt, partner, g.to, g.v, { face: g.face, others }); people.heed(partner, g.look); return; } }
  const g = comes.step(dt, { by, you: { x: me.pos.x, z: me.pos.z, heading: by ? by.heading : me.speed > 0.3 ? me.heading : view.yaw, speed: by ? by.v : me.speed }, me: { x: partner.pos.x, z: partner.pos.z, heading: partner.heading }, slim: upright(), sight: { eye: flat(camera.position), yaw: view.yaw }, inView, turning: !!partner.turning?.on, dry: (x, z) => isle.waterDepthAt(x, z) < 0.4 /* (never put down in the lake you came over by canoe) */, kept: !!base?.build?.through.kept });
  // (left far behind, and out of sight: on again from your own tracks, comes.js)
  if (g && g.leap) { const [x, z] = g.leap; partner.place(new THREE.Vector3(x, walls.floorAt(x, z, me.pos.y + 6, 12) ?? isle.heightAt(x, z), z), face({ pos: { x, z } }, me.pos)); return; } const f = g;
  // (stood a moment, they turn once to about where you are looking, if they stopped facing well away from it)
  if (f || partner.speed > 0.15) { stood4 = 0; turned = null; } else if ((stood4 += dt) > 0.7 && turned == null) { const to = view.yaw + 0.3 * after.side, d = Math.atan2(Math.sin(to - partner.heading), Math.cos(to - partner.heading)); turned = Math.abs(d) > 0.6 ? to : partner.heading; }
  people.walk(dt, partner, f ? [f.x, f.z] : null, f ? f.v : 0, { face: turned, others }); idleLook(dt, !!f, doorway);
}
// (is that place in the picture, or near its edge? A little wider than it is, and as far as a person could be made out)
const inView = (x, z) => { const dx = x - camera.position.x, dz = z - camera.position.z, d = Math.hypot(dx, dz); return d < 3 || (d < 70 && Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - view.yaw), Math.cos(Math.atan2(dx, dz) - view.yaw))) < 0.95); };
// (standing about outdoors: a look at you, at the nearest animal, away over the land, each for a while of its own length)
const idle = { t: 0, at: new THREE.Vector3(), kind: '' };
function idleLook(dt, walking) {
  idle.t -= dt; if (idle.t <= 0) { idle.t = 2 + Math.random() * 4; const near = ways.wading ? isle.near(partner.pos.x, partner.pos.z, 45).animals.sort((a, b) => Math.hypot(a.x - partner.pos.x, a.z - partner.pos.z) - Math.hypot(b.x - partner.pos.x, b.z - partner.pos.z))[0] : null, r = Math.random(); idle.kind = near && r < 0.55 ? 'animal' : r < 0.8 ? 'you' : 'away'; idle.near = near; const a = partner.heading + (Math.random() - 0.5) * 1.6; idle.at.set(partner.pos.x + Math.sin(a) * 12, partner.pos.y + 1.2 + Math.random(), partner.pos.z + Math.cos(a) * 12); }
  { const h = systems?.of.danger?.heard; if (h) return people.heed(partner, v1.copy(h)); }          // (something at the wall: they look round at it, clawed.js)
  if (walking) return people.heed(partner, null); if (idle.kind === 'animal' && idle.near) idle.at.set(idle.near.x, idle.near.y + idle.near.long * 0.35, idle.near.z); people.heed(partner, idle.kind === 'you' ? whoAt('you') : idle.at);
}
// what a person's foot is on
function under(P) {
  const up4 = systems?.of.defence?.lookout; if (up4?.stands(P)) return surfaceOf({ boards: true }); if (systems?.of.ropes?.bridge?.stands(P)) return surfaceOf({ boards: 'hanging' }); if (up4?.climbs(P)) return null;          // (on its ladder, turning to it: nothing underfoot but rungs)
  const inside = lab.indoors(P.pos) || (!lab.S.after); if (inside) return surfaceOf({ inside: true }); const x = P.pos.x, z = P.pos.z, h = isle.heightAt(x, z), r = Math.hypot(x - LANDED.x, z - LANDED.z), up = Math.hypot(isle.heightAt(x + 0.5, z) - h, isle.heightAt(x, z + 0.5) - h) * 2;
  return surfaceOf({ inside: r < 12.3, depth: isle.waterDepthAt(x, z), sand: h < (isle.L.sea ?? 0) + 1.4, bare: r < 14.2 || up > 0.7 });
}
// THE TEST RUNS: how long it still is to the flash (the lab's machine, clock and screens go by it: labs/wormhole/charge.js), and the door behind
// you both kept shut from when the clock is let go, the view first brought in out of the doorway
let toFlash = null, shutting = 0; const SHUT_AT = 9.5;
// (the head researcher, over the speaker by the clock: begun so that the last word ends as the flash comes, and the clock's own numbers go by it: charge.js COUNT. Broken off with the charge)
let counting = null; function countdown() { const on = opening.step === 'charge' && toFlash != null; if (!on) { if (counting && opening.step !== 'flash') counting.h?.stop?.(0.12); counting = null; } else if (!counting && toFlash <= COUNT.secs) counting = sounds.play('opening in', { at: CLOCK }) || { h: null }; }
function watch(dt) {
  const s = opening.step; toFlash = lab.S.after || held ? null : s === 'window' && isleReady ? TIMES.charge + TIMES.settle - opening.t : s === 'charge' ? TIMES.charge - opening.t : s === 'flash' ? 0 : null; lab.charge(toFlash); countdown();
  const on = toFlash != null && watcher.here && clearOfDoor(planOf(partner.pos), true); shutting = on ? shutting + dt : 0; if (lab.S.after) return; const was = kept; kept = shutting > 0.3; const at = lab.keepShut('control', kept); if (kept && !was && at > 0.05) sounds.play('slides', { at: at3.door.copy(doorAt).setY(doorAt.y + 1.1) });
}
let kept = false; const insideOnly = (head, dir, want) => { const z = planOf(head)[1], dz = lab.toPlan(v0.copy(head).add(dir)).z - z; return dz > 0.05 ? Math.min(want, Math.max(0, (SHUT_AT - z) / dz)) : want; };
// PLANNING AND BUILDING (base.js: P, the view from above, the fence that goes up): asked for once the door has been pushed open and never before. While it is up nothing else is
// stepped, so everything stands still. ?plan= hands it lines to begin with (README), ?above= another way for the jungle to look from above
let base = null, wanted = false; function planning(dt) {
  if (!wanted && pushed && isleReady && !held && opening.step === 'out') { wanted = true; import('./base.js?v=34').then((m) => m.makeBase({ scene, camera, renderer, canvas, input, carry, gather, signs, sounds, view, ways, me, partner, name: people.name, isle, player: SAVE.player, lab: { x: LANDED.x, y: LANDED.y, z: LANDED.z, r: 12.5, out: [Math.sin(LANDED.heading), Math.cos(LANDED.heading)] },
    may: () => opening.step === 'out' && !held && !hands.on && !door.moving && !systems?.holds, unseen: () => covered, aside: () => !!systems?.aside(), indoors: (p) => lab.indoors(p), saved: () => saver.touch(), had: HERE ? BACK.plan : null, given: Q.get('plan'), look: Q.get('above') })).then((b) => {
    const drawn = carry.draw, keeps = SAVE.write; carry.draw = (r) => { drawn(r); b.draw(r); }; SAVE.write = (s) => keeps({ ...s, plan: b.plain() }); base = b; (function told() { if (window.__game) window.__game.base = b; else setTimeout(told, 30); })(); }).catch((e) => { console.error(e); oops('The planning could not be opened: ' + (e.message || e)); }); }
  return base ? base.step(dt) : false;
}
// PICKING UP AND MAKING (craft.js, loose.js): asked for in the same moment as the planning, and for the same reason never before. first thing each frame: its keys
let craft = null, asked = false; function crafting() {
  if (!asked && pushed && isleReady && !held && opening.step === 'out') { asked = true; import('./craft.js?v=23').then((m) => m.makeCraft({ scene, camera, renderer, canvas, input, me, partner, view, ways, carry, gather, sounds, isle, player: SAVE.player, floor: floorOf, lab: { x: LANDED.x, z: LANDED.z, r: 12.5 }, may: () => opening.step === 'out' && !held && !hands.on && !door.moving, saved: () => saver.touch() })).then((c) => { craft = c; (function told() { if (window.__game) window.__game.craft = c; else setTimeout(told, 30); })(); }).catch((e) => { console.error(e); oops('Making could not be opened: ' + (e.message || e)); }); }
  craft?.keys();
}
// THE SYSTEMS (systems.js): all that came after the first axe, asked for once the planning and the making are there. first thing each frame: their keys
let systems = null, called = false; function joined() {
  if (!called && base && craft) { called = true; import('./systems.js?v=34').then((m) => { const S = m.makeSystems({ scene, camera, renderer, canvas, input, me, partner, people, view, ways, walls, carry, gather, signs, sounds, isle, base, craft, door, opening, building: lab, lab: { x: LANDED.x, y: LANDED.y, z: LANDED.z, r: 12.5, heading: LANDED.heading, out: [Math.sin(LANDED.heading), Math.cos(LANDED.heading)] }, player: SAVE.player, floor: floorOf, planOf, worldOf: P3, indoors: (p) => lab.indoors(p), inRoom, scare, own: OWN, risky, toStart, who: SAVE.who, governor: G, dials: DIALS, address: Q, oops, may: () => opening.step === 'out' && !held && !hands.on && !door.moving, saved: () => saver.touch(), unseen: () => covered, had: HERE ? BACK.more : null, at: HERE /* (where a saved game stood; `put`: where goOn found room for you) */ });
    const drawn = carry.draw, keeps = SAVE.write; carry.draw = (r) => { drawn(r); S.draw(r); }; SAVE.write = (s) => keeps({ ...s, more: S.plain() }); systems = S; (function told() { if (window.__game) window.__game.systems = S; else setTimeout(told, 30); })(); return S.load(); }).then(() => { if (OVER) setTimeout(() => lab.whole().catch((e) => console.error(e)), 4000); }).catch((e) => { console.error(e); oops('The rest of the island could not be opened: ' + (e.message || e)); }); }
  systems?.keys();
}
// HOW SCARY IT IS: 'friendly', 'adventure' or 'scary', or null: a save from before there was a choice (nights as ever, and nothing that hunts you)
// (a new game: ?scare=, or RULES.scare; else ?scare=, or what was kept. risk: changed since, on the settings page: whoever asks, asks each time)
let risk = null; const lightHour = makeLight(), scare = () => risk || (NEW ? STAGE.scare() : null) || Q.get('scare') || BACK?.scare || null;
// WHAT THE SETTINGS PAGE DOES (setpage.js): how loud, at once; how risky, from this moment on and kept with this island; and back to the conference room, the island saved first: never without
OWN.on((name) => { if (name === 'sound') { sounds.loud = OWN.loud; quietAt = -1; } });
const risky = (v) => { risk = v; saver.touch(); }, toStart = () => { if (!saver.now()) return false; const u = new URL(location.href); for (const k of ['new', 'play', 'at', 'quick']) u.searchParams.delete(k); location.assign(u); return true; };
function step(dt, ext = null) {
  if (planning(dt)) { takenOn(dt, true); systems?.above(dt); return; }
  crafting(); joined();
  clock += dt; ways.newFrame(); ways.tick(dt); slope.off();
  if (input.tap('KeyV')) eyes(); if (input.tap('KeyE') || input.tap('Enter')) use(); const look = ext?.look || OWN.turned(input.takeLook()), zoom = input.takeZoom(), move = up('me') ? STILL : ext?.move || input.move, run = ext?.run ?? input.run;
  // (the way you push to go, in the plan: for whoever is in the doorway before you)
  { const a = view.yaw, s = Math.sin(a), c = Math.cos(a), p0 = planOf(me.pos); wish = move.mag > 0.3 && !hands.on ? planOf(v0.set(me.pos.x + s * move.y - c * move.x, me.pos.y, me.pos.z + c * move.y + s * move.x)).map((v, i) => (v - p0[i]) / Math.max(1e-6, Math.hypot(move.x, move.y))) : null; }
  const here = watcher.step(dt, { p: planOf(me.pos), speed: me.speed, window: WINDOW_AT }), both = arrive.done && here;      // (come in to watch, wherever you stand to do it: control.js)
  if (!held) for (const e of opening.update(dt, { heard: sounds.here(SPOKEN) || HOLD, both, youIn: here, ready: isleReady, since: lab.S.after ? lab.experiment.since : null, door: door.at })) { log.push({ t: +clock.toFixed(2), e, ms: performance.now() }); DO[e](); }
  watch(dt);
  // you
  tryTake(); others.length = 0; for (const s of people.seated) others.push(s.body ||= { pos: s.at.clone().setY(me.pos.y), walking: false });
  const go = gather.before(dt, { move, run, yaw: view.yaw, on: lab.S.after && opening.after('door') && !held && !hands.on });
  if (view.own && !gather.busy && !hands.on && !stepIn.to && !(move.mag > 0.08)) me.heading = turnTo(me.heading, view.yaw, 7 * dt);
  // (stopped in the control room's doorway: the last two steps in are taken for you, control.js)
  const goIn = stepIn.step(dt, { p: planOf(me.pos), moving: move.mag > 0.08, wanted: opening.step === 'follow' && arrive.done && !here });
  carry.before(dt, lab.S.after && opening.after('door') && !held); const led = roundTo(dt, move); if (led) { go.move = { x: 0, y: 1, mag: move.mag }; go.yaw = Math.atan2(led[0], led[1]); }
  // (up from your chair you turn all the way to the two who speak, and look at whoever says something, until you take a step of your own)
  walkedOff ||= move.mag > 0.08; const talks = !walkedOff && opening.step === 'talk', toThem = talks && RISE.me && !view.own ? RISE.me.faces : null;
  if (up('me')) { if (covered) RISE.me.sit(dt, { look: null, do: null }); else RISE.me.up(dt, { look: whoAt('s1') || whoAt('partner'), others }); } else if (hands.on) atDoor(dt, move); else if (goIn) people.walk(dt, me, flat(P3([goIn[0], 0, goIn[1]])), 1.25, { others }); else { if (me.held) { me.held = false; me.moves.hold = null; } if ((go.face ?? toThem) != null) people.walk(dt, me, null, 0, { face: go.face ?? toThem, others }); else { if (me.turning?.on) { if (go.move.mag > 0.08) people.turnOff(me); else people.turnOn(dt, me, me.heading); } people.letGo(dt, me); me.update(dt, { move: carry.push(go.move), run: go.run, yaw: go.yaw, others, ...carry.gait(go.run), ...(go.clip ? { clip: go.clip, clipSpeed: go.clipSpeed } : null) }); people.pace(me); } } walked += me.speed * dt; if (!up('me')) people.heed(me, talks && nowBeat ? whoAt(nowBeat.beat.who) : null);
  if (opening.step === 'talk') { talk(dt); } else if (people.seated.length) talk(dt);
  partnerStep(dt);
  // (someone standing outdoors is kept on the ground as it is drawn just now: it is drawn finer near you and coarser far off)
  if (lab.S.after) for (const P of [me, partner]) if (Math.hypot(P.pos.x - LANDED.x, P.pos.z - LANDED.z) > 13.5) { const y = ways.deck?.at(P) ?? isle.heightAt(P.pos.x, P.pos.z); if (P.speed < 0.05 || Math.abs(y - P.pos.y) > 0.7) P.pos.y = y; }
  // (their feet where the ground slopes: slope.js. By the lab it is level)
  if (lab.S.after && !held) for (const P of [me, partner]) slope.on(dt, P, clamp((Math.hypot(P.pos.x - LANDED.x, P.pos.z - LANDED.z) - 12.6) / 1.2, 0, 1) * (P === me ? gather.flat : ways.deck?.at(P) != null ? 0 : systems?.of.orders?.flat ?? 1), P !== me || !gather.busy, P === me ? gather.aims : 0);
  // the door by hand
  if (leaf && lab.S.after) { leaf.speed = 1e3; leaf.hold = door.step(dt); }
  const stood = RISE.me ? RISE.me.seen(dt) : me.pos; turnToTalk(dt, stood, look, move); taken?.frames(dt, look, me.pos);
  view.update(dt, { feet: stood, y: me.drawnY + (me.up || 0), heading: up('me') ? RISE.me.faces : me.heading, speed: gather.busy || up('me') ? 0 : me.speed, look, zoom, people: [partner.pos], limit: shutting > 0 ? insideOnly : null }); ghost(me.c, view.body); if (opening.step === 'out') ghost(partner.c, pastLens(camera.position, partner.pos));
  // the lab's own things and the experiment (under the white it stands still until the island has been drawn a few times: hold)
  const was = lab.S.after, w = held ? 0 : dt; white = lab.update(w, { eye: camera.position, people: going ? [me.pos, partner.pos] : [me.pos] }); if (!was && lab.S.after) landed(); if (white > 0 && !lab.S.after && !DO.flashed) { DO.flashed = true; sounds.cut(); sounds.play('flash'); }
  $('flash').style.display = white ? 'block' : 'none'; $('flash').style.opacity = white;
  // the sign at the door, the marker, the ears
  const p = planOf(me.pos), [ax, az] = view.ahead(), dx = doorAt.x - me.pos.x, dz = doorAt.z - me.pos.z, dl = Math.hypot(dx, dz) || 1, just = door.where(p, [0, 10]); offered = opening.after('door') && lab.S.after && !hands.on && !carry.open && !craft?.up && !systems?.busy ? offer({ door: [0, 10], moving: door.moving, open: door.open, p, facing: (ax * dx + az * dz) / dl, just, still: me.speed < 0.25, others: [planOf(partner.pos)] }) : null;
  doorSign.copy(doorAt).setY(doorAt.y + 1.25); camera.updateMatrixWorld(); const apart = Math.hypot(partner.pos.x - me.pos.x, partner.pos.z - me.pos.z); marked = apart > (marked ? 2.6 : 3.6) || (input.touch && opening.step === 'out' && gather.near?.kind !== 'mate') /* (by thumb it is how they are asked, orders.js: there wherever their own sign is not) */ || (arrive.done && late > 3 && !opening.after('dark'));      // (over them so you can find them: not while they walk beside you)
  carry.update(dt, { hour: pushed && isle ? isle.hour : null, mate: partner.pos }); gather.update(dt, { W, H }); systems?.step(dt);
  if (!saver.on && !TRY && opening.step === 'out' && !held) saver.start(!!BACK); saver.tick(dt, me.speed > 0.1);
  signs.update(dt, camera, H, { use: taken?.quiet && door.open ? null : offered ? { at: doorSign, up: 0, key: input.touch ? 'Tap' : 'E', text: offered === 'open' ? 'Open the door' : 'Shut the door' } : hands.on || systems?.busy ? null : gather.sign, partner: { at: v2.set(partner.pos.x, partner.drawnY + 2.0 - (systems?.of.danger?.sinks || 0), partner.pos.z), doing: systems?.of.orders?.doing || '', close: !!systems?.of.orders?.doing, on: !(taken?.quiet && door.open) && opening.after('follow') && opening.step !== 'flash' && white === 0 && !held && (marked || !!systems?.of.orders?.speaks) && !systems?.of.orders?.busy && !carry.open && !(carry.hungry.panel.want && Math.hypot(partner.pos.x - carry.over.x, partner.pos.z - carry.over.z) < 5), words: inSight(v2) } });
  // (behind the slides, or the wait, nobody is seen and nobody is heard)
  sounds.update(camera); if (covered) me.landed = partner.landed = false; else feet.update([{ id: 'you', who: me, c: me.c, at: me.pos, surface: () => under(me) }, { id: 'partner', who: partner, c: partner.c, at: partner.pos, surface: () => under(partner) }]);
  if (pushed) { airIn = Math.min(1, airIn + dt / 1.5); const inside = lab.indoors(camera.position), much = throughDoor(inside, door.at); sounds.air(airIn * (inside ? Math.min(1, door.at * 1.1) * (0.35 + 0.65 * clamp((p[1] - 6) / 4, 0, 1)) : 1) * sounds.hush, sunUp); if (sounds.heard) quietly(much * sounds.hush); }
  if (going && nearer && !zoom) { view.chase.zoom += (1 - view.chase.zoom) * (1 - Math.exp(-dt * 0.9)); if (view.chase.zoom > 0.99) nearer = false; } if (zoom) nearer = false;      // (closer behind you while they talk; back to its usual place as you set off)
  takenOn(dt);
  wades(dt, move); help();
}

// SOMEBODY ELSE AFTER ALL: the game is made of the two who are offered (or were kept) while the player still picks; the last slide asks for this if it was somebody else, or somebody was
// changed (stage.js, start.js). Everything that goes by who you are is done again, everything else stands
async function recast(two) {
  const was = me.c; SAVE.who = two; people.recast(two); sounds.goesWith(voices().you); signs.named(people.name); carry.map.named(people.name); await turn();
  if (me.c !== was) { await carry.recast(people.recipe); await turn(); gather.recast(); } wayRound.forget(); seated();
  for (let i = 0; i < 2; i++) { await turn(); step(0); draw(0); GL.readPixels(0, 0, 1, 1, GL.RGBA, GL.UNSIGNED_BYTE, dot1); }
}
if (NEW && STAGE.table) STAGE.recast = recast;

// ── 7. the picture ──
let shadeT = 0;
// (the governor's "shadows off": the island casts none, but the lab still keeps the sun out of its rooms, so its own plain shapes and the people
// are drawn into the sun's picture by themselves, a few hundred triangles; and no material has to be made again)
// (what falls in that picture of one dot is drawn by one plain material: by its own, each thing never left out of a view had a program made for it that nobody ever sees)
const plain1 = new THREE.MeshBasicMaterial({ colorWrite: false });
function shadeOnly() { const g = isle.group.visible; isle.group.visible = false; scene.overrideMaterial = plain1; blind.position.copy(camera.position).setY(camera.position.y + 5000); renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(dot); renderer.render(scene, blind); renderer.setRenderTarget(null); scene.overrideMaterial = null; isle.group.visible = g; }
// the programs that draw the island's shadows, made while the wait still hides everything: one stand-in, too small to see, for each kind of thing that
// casts one. three.js makes them only when they are first needed; and every other program, made ahead or not, is waited for at its first use: asked for
// its uniforms, each is waited for here. Together they were most of the one long frame under the flash
// (steps: all of them at once, or behind the slides one a frame)
// (asked for ahead, all of them, with the very materials the shadows are drawn with, and waited for before the first is drawn: first used and asked for in one, each held the page up. Called again it asks for what has come since)
function shadesSoon() {
  shades0 = true; const own = [], fog = scene.fog, casts = sun.castShadow; kindsOf((k, o, m, d) => {
    if (shadesOf.has(k)) return; const s = m.shadowSide ?? [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide][m.side], M = d || new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); shadesOf.set(k, M); Object.assign(M, { side: s, map: null, alphaMap: null, alphaTest: 0, displacementMap: null });
    const q = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, M, 1) : new THREE.Mesh(o.geometry, M); if (o.instanceColor) q.setColorAt(0, new THREE.Color()); own.push(q);
  });
  if (!own.length) return; scene.fog = null; sun.castShadow = true; shading++; let got; try { got = programs(renderer, own, blind, scene, dot); } finally { scene.fog = fog; sun.castShadow = casts; }
  got.then(() => known(renderer, turn)).catch((e) => console.warn('the shadows, not made ready ahead', e)).finally(() => { shading--; });
}
// (asked for, and there)
async function shaded() { shadesSoon(); while (shading) await turn(); }
function kindsOf(each) { const kinds = new Set(); scene.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.castShadow) return; const m = [].concat(o.material)[0], d = o.customDepthMaterial, k = [d ? d.customProgramCacheKey() : 'plain', !!o.isInstancedMesh, !!o.instanceColor, m.side, m.shadowSide].join(); if (!kinds.has(k)) { kinds.add(k); each(k, o, m, d); } }); }
let allMade = false, making = null, stepAt = 0; const makeAll = () => { for (const _ of allSteps()); allMade = true; }, makeSome = () => { making ||= allSteps(); do if (making.next().done) allMade = true; while (!allMade && !NEW && performance.now() - stepAt < 48); };          // (a game that goes on: only a still slide is up, so more of them a frame)
function* allSteps() {
  const kinds = [], own = new THREE.Group(), casts = sun.castShadow; own.scale.setScalar(1e-4); own.position.copy(sun.target.position);
  kindsOf((k, ...q) => kinds.push(q));
  for (const [o, m, d] of kinds) { const b = new THREE.MeshBasicMaterial({ side: m.side }); b.shadowSide = m.shadowSide; const q = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, b, 1) : new THREE.Mesh(o.geometry, b); if (o.instanceColor) q.setColorAt(0, new THREE.Color()); if (d) q.customDepthMaterial = d; q.castShadow = true; q.frustumCulled = false; own.add(q);
    if (NEW) { scene.add(own); sun.castShadow = true; shadeOnly(); sun.castShadow = casts; scene.remove(own); yield; } }
  scene.add(own); sun.castShadow = true; shadeOnly(); sun.castShadow = casts; scene.remove(own); for (const q of own.children) { q.material.dispose(); q.dispose?.(); } renderer.shadowMap.needsUpdate = true; for (const q of [...renderer.info.programs]) { q.getUniforms(); if (STAGE.on && performance.now() - stepAt > 8) yield; }
}
const persons = { t: 0 };
// (the animals that are spoken of just now: the one a sign is about, the one in the sight of what you aim with. They stay to be seen, however near the view they stand)
const inTalk = [], talkOf = () => { inTalk.length = 0; const a = gather.near?.beast, W = systems?.of.weapons, b = W?.aiming ? W.T?.animal?.id : null; if (a != null) inTalk.push(a); if (b != null) inTalk.push(b); return inTalk; };
function light(dt, cam) {
  if (!lab.S.after) {
    const w = v1.set(0.4, 0.8, 0.3); sun.target.position.copy(cam.position); sun.position.copy(cam.position).addScaledVector(w.normalize(), 200); lab.exposure(EXPOSURE); lab.dress(hemi); renderer.toneMappingExposure = EXPOSURE; return;
  }
  camera.near = carry.seen ? 0.045 : isle.nearFor(cam.position) /* (your own hands at work pass close by your eyes, and a pick over the shoulder closer still: it is not to be cut open) */; camera.far = isle.far; camera.updateProjectionMatrix();
  isle.people([me, partner].map((P) => { const [px, pz] = planOf(P.pos); return !lab.indoors(P.pos) || (door.at > 0.5 && Math.abs(px) < 2.2 && pz > 5.8) ? P.pos : null; }), [view.own ? view.yaw : me.heading, partner.heading]);   // (who an animal could see: outside, or in the open doorway; and which way each looks)
  const shows = lightHour(scare(), isle.hour, dt); isle.fixedHour = shows === isle.hour ? null : shows;                     // (Friendly: always day, scare.js; everybody else's hour is isle.hour)
  isle.frame(dt, { person: view.own ? true : [me.pos.x, me.pos.y + (me.up || 0) + 1.1, me.pos.z], mount: ways.skip, seated: systems?.of.tame?.mount?.ride?.state === 'on', keeps: talkOf() }); sun.castShadow = true;
  const e = isle.exposure; renderer.toneMappingExposure = e; lab.exposure(e); sunDirection(shows, { lat: 16, season: 0.3, turn: 35 }, SUN); sunUp = elevationOf(SUN); dayLevel = clamp((sunUp + 6) / 26, 0, 1) * isle.weather.open; lab.day({ sun: SUN, colour: isle.daylight.hemiSky, level: labLevel(SUN.y) * isle.weather.open });
}
function peopleLight(dt) {
  persons.t += dt; for (const P of [me, partner]) { const inside = lab.indoors(P.pos), [px, pz] = planOf(P.pos), B = lab.S.ball, part = partOf({ inside, cut: B.r - Math.hypot(px - B.x, B.y, pz - B.z), door: door.at, d: Math.abs(px) < 2.2 && pz > 5.8 ? 10 - pz : -9, power: !lab.S.after, lamps: lab.lamps * (STAGE.on ? lab.low : 1) }), o = { env: !lab.S.after ? 3 : inside ? 0.35 : 0.25 + 0.55 * dayLevel, dt, secs: lab.S.after && white > 0 ? 0 : 0.35 }; shades.get(P.c).set(part, o); if (P === me) carry.light(part, o); if (P === me && STAGE.on && !lab.S.after) for (const s of people.seated) shades.get(s.c)?.set(part, o); }
}
// (as the view comes away from your chair nobody it passes close by is seen from inside, you first of all: dissolved by how near it is)
let away = true; function comeAway(on) { if (!on && !away) return; away = on; for (const [c, h, k] of [[me.c, whoAt('you'), 0.35], [partner.c, whoAt('partner'), 0], ...people.seated.map((s) => [s.c, s.head, 0])]) if (c !== me.c || on) ghost(c, on ? clamp((camera.position.distanceTo(h) - 0.5 - k * 0.3) / (0.25 + k), 0, 1) : 1); }
function render() { fitted(); renderer.shadowMap.autoUpdate = !lab.S.after || DIALS.shadows.value > 0; if (!renderer.shadowMap.autoUpdate) shadeOnly(); renderer.render(scene, camera); if (!held) { gather.draw(renderer); carry.draw(renderer); } }
const world = { render }; G.attach(world);
G.scene = () => sceneOf({ white: held ? 1 : white >= 1 ? 1 : 0, after: lab.S.after, inControl: inRoom(me.pos), door: door.at, eyeIn: inRoom(camera.position) });
let outNow = false;
function draw(dt = 0) {
  if (held) return drawHeld(dt); if (NEW && !covered) { comeAway(STAGE.glide(dt, camera)); if (lab.low < 1) lab.dim(lab.low + dt / 4); if (STAGE.picture.machine.open) STAGE.picture.machine.step(dt); } light(dt, camera); peopleLight(dt); camera.updateMatrixWorld(); const seen = lab.look(camera); outNow = lab.S.after && (!seen || seen.out !== false); if (isle) isle.show(outNow); world.render();
}
// UNDER THE WHITE: the island is drawn from where you will first see it, over and over, until its frames are as quick as any; nothing of it shows
const holdLog = []; let heldLast = 0;
function drawHeld(dt) {
  const t0 = performance.now(), keep = [camera.position.clone(), camera.quaternion.clone()], n = held++; const from = [[0, 1.6, 9.4], [0, 1.6, 13.5], [0.4, 1.7, 8.2]][n % 3]; v1.copy(P3(from)); camera.position.copy(v1); camera.quaternion.copy(eye0.quaternion);
  if (leaf) leaf.hold = 1; lab.update(0.001, { eye: camera.position, people: [] }); light(Math.max(dt, 0.001), camera); peopleLight(dt); camera.updateMatrixWorld(); lab.look(camera); isle.show(true); world.render(); if (leaf) leaf.hold = 0; lab.update(0.001, { eye: keep[0], people: [] });
  camera.position.copy(keep[0]); camera.quaternion.copy(keep[1]); camera.updateMatrixWorld(); const gap = t0 - heldLast; heldLast = t0; holdLog.push(Math.round(gap)); steady = gap < 45 ? steady + 1 : 0; if ((n >= 5 && steady >= 3) || n >= (HOLD ? 6 : 24)) { held = 0; }
}

// ── 8. everything drawn once behind the notice, then begin ──
words('Turning on the lights'); await ready4; mark('programs'); await leaves; await islandComing; /* (what is drawn from here on looks outside: on a slow line the lab, the people and the pack are there before the land is) */ if (STAGE.on) await shaded(); step(0); let litFor = null; const first = () => { if (litFor !== lab.S.after || !STAGE.on) { litFor = lab.S.after; light(0, camera); isle?.show(false); } renderer.render(scene, camera); }; if (STAGE.on) await lab.warmSoon(first, slice); else lab.warm(first); const tryAll = () => { carry.warm(renderer, () => renderer.render(scene, camera)); gather.warm(renderer); }; if (STAGE.on) { await rehearse(renderer, tryAll); await known(renderer, turn); } tryAll(); mark('warm');
const from = Q.get('at'); if (from) await takeUpAt(from); else if (BACK) await goOn();
function frame() { return STAGE.on ? turn() : new Promise((r) => requestAnimationFrame(r)); }      // (behind slides: what is drawn here must never come after their own picture)
async function takeUpAt(where) {
  going = true; const put = (P, p, h) => P.place(p.clone(), h); while (people.seated.length && where !== 'follow') people.leave(); if (where === 'follow') { opening.jump('follow'); return; }
  put(me, places.window.at, places.window.heading); put(partner, places.window.beside[0], places.window.heading); guide.done = arrive.done = true; view.snap(me.pos, me.heading); if (where === 'window') { opening.jump('window'); return; }
  await islandComing; await isle.loaded; if (STAGE.on) await shaded(); DO.flashed = true; lab.experiment.reset(true); lab.setAfter(true); landed(); for (let i = 0; i < (HERE ? 3 : 9); i++) { drawHeld(0.016); await frame(); } held = 0; opening.jump(where === 'dark' ? 'dark' : 'door');
  if (where === 'out') { pushed = true; isle.pause(false); door.open = true; door.at = 1; airIn = 1; lab.openDoor('control', true); opening.jump('out'); opening.t = 9; put(me, P3([0, 0, 9.2]), lab.heading(0)); put(partner, byDoor, lab.heading(0)); view.snap(me.pos, me.heading); }
}
// A SAVED GAME: on the island where you were, at that hour, the lab long since cut and dark, your partner beside you. The notice stays up while the
// island is drawn from there a few times over
async function goOn() {
  words('Back to the island'); await takeUpAt('out'); door.open = BACK.door; door.at = door.open ? 1 : 0; lab.openDoor('control', door.open); walked = 9; nearer = false; view.chase.zoom = 1;
  for (const q of BACK.lying) if (HERE) carry.ground.put(q.id, q.n, q.x, q.z, q.turn); if (BACK.hand) carry.hold(BACK.hand); if (BACK.left) carry.hold(BACK.left);
  if (HERE) {
    ways.newFrame(); const inside = Math.hypot(HERE.x - LANDED.x, HERE.z - LANDED.z) < 13.5, y = (x, z) => (inside ? walls.floorAt(x, z, HERE.y + 0.6, 1.6) : null) ?? isle.heightAt(x, z), ok = roomFor(ways, isle, inside ? HERE.y : null), p = spotNear(HERE.x, HERE.z, ok);
    if (p) { me.place(v0.set(p[0], y(...p), p[1]).clone(), HERE.heading); const s = [p[0] - Math.cos(HERE.yaw) * 1.2, p[1] + Math.sin(HERE.yaw) * 1.2], by = (x, z) => Math.hypot(x - p[0], z - p[1]) > 0.9 && ok(x, z), q = spotNear(...s, (x, z) => by(x, z) && ways.clear(p[0], p[1], x, z, inside ? HERE.y : null), 4) || spotNear(...s, by) /* (beside you, not the other side of a wall) */; if (q) partner.place(v0.set(q[0], y(...q), q[1]).clone(), HERE.yaw + 0.3); }
    view.own = HERE.own; view.snap(me.pos, HERE.yaw); HERE.put = [me.pos.x, me.pos.z];
  }
  for (let i = 0; i < 6; i++) { step(0.08); draw(0.08); await frame(); }
  if (STAGE.on) isle.pause(true);                      // (behind "Welcome back" no time goes by: uncover lets it go on)
}
// (?take=: what the gathering round will do, without the gathering: from the ground a little in front of you, one kind after another)
function tryTake() { if (Q.has('take') && opening.step === 'out' && !held && opening.t > 10) { const all = listOf('take'); Q.delete('take'); let k = 0; for (const [id, n] of all) tryOne(id, n, k++); } }
function tryOne(id, n, k = 0) { const [fx, fz] = view.ahead(), at = (a, b, up) => { const x = me.pos.x + fx * a - fz * b, z = me.pos.z + fz * a + fx * b; return [x, floorOf(x, z) + up, z]; }; return carry.take(id, n, id === 'wood' ? { along: [at(3.4, -2.2 + k, 0.2), at(3.8, 2.4 + k, 0.2)] } : id === 'berries' ? [at(2.8, 0.5 + k, 0.8), at(2.9, 0.9 + k, 1.0), at(2.6, 0.8 + k, 0.6)] : Array.from({ length: Math.min(6, n) }, (_, i) => at(2.8 + (i % 2) * 0.5, -0.6 + i * 0.35 + k, 0.15))); }
const frames = [], state = () => ({ step: opening.step, t: opening.t, clock, door: door.at, white, held, after: lab.S.after, out: outNow, hour: isle ? isle.hour : null, ready: isleReady, me: planOf(me.pos).map((v) => +v.toFixed(2)), partner: planOf(partner.pos).map((v) => +v.toFixed(2)), offered, own: view.own, carrying: carry.pack(), hand: carry.hand, vital: { ...carry.vital }, day: carry.needs.day, scene: G.scene(), took, trouble, log, waits: guide.waits });
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => setTimeout(runRestored, 0));
let last = 0, running = !HOLD, falls = 0;
// (a fault in a step is said, on the page too, and the picture goes on: thrown out of the loop, it would stop every frame after it)
function stumbled(e) { if (falls++ < 5) console.error(e); if (falls === 1) oops('Something went wrong: ' + (e.message || e)); }
function loop(now) {
  STAGE.frame(loop); if (!running) return; if (!last) last = now = performance.now(); const gap = now - last, dt = clamp(gap / 1000, 0, 0.05); last = now; if (covered) return behindTheWait(now, gap); if (frames.length < 60000) frames.push([Math.round(now), +gap.toFixed(1), opening.step]);
  const t0 = performance.now(); try { step(dt); } catch (e) { stumbled(e); } draw(dt); G.work(t0);
}
// THE WAIT stays up till the pictures come quickly: the rooms are drawn behind it, and the island's first look, whose long frames would hitch the talk
const WAITS = 20000; let coverTo = 0, told = false;                   // (on a slow machine no longer than so for the island, once the rooms are ready)
// (the slides left, stage.js: the questions as they were chosen there; the lab's own projector goes on from the last slide to the countdown, and the
// rooms' lamps, low till now, come up as you rise from your seat: draw)
function fromTheSlides() { gather.math = STAGE.math(); lab.slide(STAGE.picture.texture(), 0); lab.projector.uniforms.uTime.value = STAGE.picture.uniforms.uTime.value; lab.slide(null, MELT); lab.dim(0); const M = STAGE.picture.machine; lab.root.add(M.group); M.show(false); }
const uncover = () => { covered = false; mark('shown'); const drawnBy = STAGE.links?.same ? null : STAGE.links?.stop(); STAGE.links?.stop(); if (drawnBy) KEEP.later(() => KEEP.programs(drawnBy, NEW)); setTimeout(() => KEEP.write(), 9000); input.enabled = true; if (NEW) fromTheSlides(); else if (BACK && pushed) isle.pause(document.hidden); $('wait').classList.add('gone'); setTimeout(() => { $('wait').hidden = true; $('wait').style.display = 'none'; }, 900); };
// (each picture waited on to its end: the graphics card's work on the first ones, half a second of it, would else come due once the wait is gone)
const GL = renderer.getContext(), dot1 = new Uint8Array(4);
// (a game that goes on: the island is seen once what you built near you stands, a crate that came a moment after the picture popped up before your eyes. Not for the other parts: all of them take three times that, and come as you look round)
let stoodBy = 0, ripe = false /* (the pictures have come quickly once: the parts, coming, make them long again) */; const standing = (now) => !BUILT || !!systems?.of.stations?.stands || now - (stoodBy ||= now) > 1500;
function behindTheWait(now, gap) { if (told) return; if (!isleReady && !trouble && now - coverFrom < WAITS) return; if (isleReady && !allMade) { if (STAGE.on) { if (!making && !shades1) { shades1 = true; shadesSoon(); } if (shading) return; stepAt = performance.now(); makeSome(); return; } makeAll(); } step(0); draw(0); GL.readPixels(0, 0, 1, 1, GL.RGBA, GL.UNSIGNED_BYTE, dot1); quick = gap < 34 ? quick + gap : 0; coverTo ||= now; ripe ||= quick > 150 || coverTo + 1500 < now; if (trouble || (ripe && standing(now))) { if (STAGE.on) { told = true; STAGE.ready(uncover); } else uncover(); } }
step(0); draw(0); mark('first'); coverFrom = performance.now(); if (HOLD || from) uncover();
window.__game = { get taken() { return taken; }, carry, gather, SAVE, saver, plain, tryOne, THREE, renderer, scene, camera, get isle() { return isle; }, lab, walls, ways, people, me, partner, view, signs, sounds, get opening() { return opening; }, get meeting() { return meeting; }, get guide() { return guide; }, get way() { return way; }, arrive, after, comes, inside, toDoor, hands, door, input, places, G, DIALS, feet, frames, holdLog, log, step, draw, state, LANDED, planOf, use, eyes, run(on) { running = on; last = performance.now(); }, get isleReady() { return isleReady; }, get ready() { return !covered; } };
STAGE.frame(loop);
