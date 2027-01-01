// THE HOLOGRAM UI LAB: the dinosaur game's screens, tried for real in a small clearing. What is in the crate, what you carry,
// a question beside a tree, the beam into storage, the marker over your partner, the map, a planned fence: all of it light
// thrown into the world, and nothing on the screen while you walk. Each piece can be switched off, each has its own file:
//   holo.js (the panel of light, its emitter's cone)  frame.js (the lines round everything)  type.js (the letters)
//   items.js (the things, wire and textured)  board.js (all ten side by side)  inventory.js (crate, your own)
//   ask.js (the question on its card, its Help, the ring)  askpics.js (its pictures)  questions.js (which question, its window)
//   chop.js (the prompt, a tree chopped and felled, the stand-in boulder and bush)  beam.js (the storage bar and the beam into it)  marks.js (partner, hunger)
//   map.js  plan.js  dials.js (what a governor turns)  logic.js (the sums)  walk.js, people.js, stage.js (the clearing)
//   swing.js, grip.js (a tool in a closed hand, the axe's swing)
//   ?view=orbit|walk|plan|crate|tree|fire  ?math=0  ?you=woman  ?q=potato|normal|gaming  ?studio (no menus)
//   ?board (the ten things alone, on plain dark; ?board=make: the first tools and their parts)
//   ?make=A|B|C (making a thing yourself, make.js; with ?set=A|B|C ?show=A|B|C ?take=A|B ?step=1..12 ?parts, all in the Making window)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeMenus } from './windows.js?v=2';
import { makeCamera } from './orbit.js?v=1';
import { chooseTier, saveTier, TIERS } from './quality.js?v=1';
import { DIALS, setTier, on } from './dials.js?v=2';
import { HU, Panel } from './holo.js?v=10';
import { UNIT, sized, spotOf as overAt } from './unit.js?v=1';
import { drawFrame, glow, INK } from './frame.js?v=1';
import { write } from './type.js?v=4';
import { makeBoard } from './board.js?v=15';
import { makeStage, heightAt, SPOT, REACH } from './stage.js?v=8';
import { makeLoose } from './ground.js?v=9';
import { makePeople, PARTNER } from './people.js?v=15';
import { makeWalk } from './walk.js?v=12';
import { makeCrate, makeInventory, toolRow, ownWrist } from './inventory.js?v=19';
import { makeChop, makePiles } from './chop.js?v=21';
import { makeAsks } from './questions.js?v=1';
import { makeBeam, fitHud } from './beam.js?v=20';
import { makeMarks } from './marks.js?v=22';
import { makeMap } from './map.js?v=15';
import { makePlan } from './plan.js?v=18';
import { makeMaking } from './make.js?v=15';
import { makeKitBoard } from './kitboard.js?v=13';
import { store, count, weight, hungerWord, thirstWord, bestTool, toolsIn } from './logic.js?v=9';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const coarse = matchMedia('(pointer: coarse)').matches, board0 = Q.has('board'), studio = Q.has('studio') || board0; if (studio) document.body.classList.add('studio');
const canvas = $('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false;
let tier = TIERS.includes(Q.get('q')) ? Q.get('q') : chooseTier(renderer).tier; setTier(tier);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 1500), front = new THREE.Scene(), hud = new THREE.Scene(), hudCam = new THREE.PerspectiveCamera(30, 1, 50, 6000); camera.rotation.order = 'YXZ'; scene.background = new THREE.Color(0xc3d6dc);
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }

// ── what is carried and what is in the crate at the start ──
const YOU = [['wood', 3], ['stone', 4], ['fibre', 12], ['berries', 8], ['axe', 1], ['spear', 1], ['skin', 1]], BOX = [['wood', 12], ['stone', 18], ['ore', 6], ['hide', 4], ['rope', 5], ['fibre', 20], ['ironaxe', 1]];
const A = { scene, front, hud, camera, hudCam, hudFar: 1000, W: innerWidth, H: innerHeight, t: 0, drift: 1, touch: coarse, math: Q.get('math') !== '0', inv: store(100, 12, YOU), box: store(400, 12, BOX), vital: { health: 92, drink: 71, food: 64 },
  on: { crate: true, own: true, prompt: true, bar: true, partner: true, hunger: true, mini: true, row: false, board: false } };
on('flicker', (v) => { A.drift = v; });
const near = { crate: false }; A.beside = () => mode === 'walk' && !walk.first; A.eyes = () => mode === 'walk' && walk.first; let mode = 'orbit', menus, orbit, sync = () => {}, rowFor = 0;

A.stage = board0 ? null : makeStage({ renderer, scene, tier });
if (!board0) A.people = await makePeople(scene);
const board = (Q.get('board') === 'make' ? makeKitBoard : makeBoard)({ depth: false, order: 90 }); hud.add(board.P.group);
if (board0) { board.P.show(true); }

A.row = () => toolsIn(A.inv);
A.pick = (id, quiet) => { if (id && A.people.inHand === id && !quiet) id = null; if (A.people.inHand !== id) A.people.hold(id); row.dirty = true; own.dirty(); };
A.changed = () => { crate.P.dirty = true; own.dirty(); row.dirty = true; plan.panel.dirty = true; if (A.people.inHand && !count(A.inv, A.people.inHand)) A.people.hold(null); };
A.drop = (id, n, at) => { const y = A.people.you; const [x, z] = at || [y.x + Math.sin(y.yaw) * 0.95, y.z + Math.cos(y.yaw) * 0.95]; piles.put(id, n, x, z); };
A.wristAt = (v) => (mode === 'walk' && walk.first ? ownWrist(camera, v) : A.people.wrist(v));
A.go = (where) => { if (where === 'map') { own.show(false); map.show(true); } else if (where === 'plan') { own.show(false); map.show(false); setMode('plan'); } else if (where === 'walk') setMode(before === 'plan' ? 'walk' : before); };
// (where a tree is watched from, as a bearing from it: behind the shoulder the view goes with the person, so it is the way it
// looks; in orbit it is where the camera is; through their own eyes, null)
A.sight = (t) => (A.eyes() ? null : mode === 'walk' ? walk.yaw : Math.atan2(camera.position.x - t.x, camera.position.z - t.z));
// (beside the boulder or the bush: on its left as it is watched, clear of the card on its right; through their own eyes, where they are)
A.sideOf = (t) => { const s = A.sight(t), y = A.people.you, r = t.wide + 0.42, b = s == null ? Math.atan2(y.x - t.x, y.z - t.z) : s - 1.35, at = [b, b + 0.35, b - 0.35, b + 0.7].map((k) => [t.x + Math.sin(k) * r, t.z + Math.cos(k) * r]).find((p) => walk.free(...p)) || [y.x, y.z]; walk.goTo(at[0], at[1], [t.x, t.z]); };
// (the lab's Questions window: to the nearest one of its kind, put back if it is gone, and its question opened; the person walks up meanwhile; seen from where the
// partner is not in the way, and on a phone the window makes room for the card)
A.askNow = (kind) => { if (chop.busy) return; A.math = true; own.show(false); map.show(false); if (mode === 'plan') setMode('orbit'); chop.shut(); let t = kind === 'tree' ? nearestTree() : A.stage.things.find((q) => q.kind === kind); if (!t) { again(); t = nearestTree(); } if (t.kind) { if (t.state !== 'up') t.stand(); } else if (!bestTool(A.inv, 'axe')) return; if (mode === 'orbit') { const p = A.people.partner, x = p.x - t.x, z = p.z - t.z, off = (a) => (x * Math.sin(a) + z * Math.cos(a) < 0 ? 9 : Math.abs(x * Math.cos(a) - z * Math.sin(a))); lookAt(t.x + 0.35, t.z, off(0.5) > 1.1 || off(0.5) > off(-0.4) ? 0.5 : -0.4, 4.6, 1.45, 1.9); } if (menus && A.W < 700) menus.open('ask', false); chop.begin(t); };
A.standAt = (t) => { const at = A.people.spot(t, A.sight(t), walk.free); walk.goTo(at[0], at[1], at[2]); return at; };

// (what the map shows of this clearing: its land, its trees, the crate, the fire, the two of you. map.js knows none of them by itself)
const placeOf = ([x, z]) => ({ x, z }), onMap = () => ({ land: { heightAt, reach: REACH }, you: A.people.you, partner: A.people.partner, small: { sees: 13, square: 10, line: 0.75, high: 7 }, large: { sees: [30, 23], square: 10, line: 0.75, high: 7, lift: 1.4 },
  marks: [...A.stage.big.map((t) => ({ x: t.x, z: t.z, kind: 0 })), ...A.stage.trees.map((t) => ({ x: t.x, z: t.z, get kind() { return t.state === 'up' ? 1 : -9; } })), { ...placeOf(SPOT.crate), kind: 2 }, { ...placeOf(SPOT.fire), kind: 3 }],
  names: [{ t: 'You', at: A.people.you, hot: true }, { t: PARTNER, at: A.people.partner, hot: true }, { t: 'Crate', at: placeOf(SPOT.crate) }, { t: 'Fire pit', at: placeOf(SPOT.fire) }], says: { left: ['10 m squares, a line every 3/4 m up', '10 m squares'], key: 'a tree you can fell', right: 'Drag to turn' } });
A.tabs = [['tab:inv', 'Carrying'], ['tab:map', 'Map'], ['tab:plan', 'Plan']]; const keys = new Set(), WALKS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']; let making, crate, own, chop, beam, piles, marks, map, plan, walk, row, stick, knob, bag, before = 'orbit';
if (!board0) {
  row = new Panel({ w: 5 * 64 + 22, h: 92, depth: false, order: 56, draw: (g, P) => { drawFrame(g, 0, 0, P.w, P.h, { cut: [10, 10, 16, 16], steps: { top: [[P.w / 2 - 60, P.w / 2 + 60, 5]] }, lit: ['top0'], inner: 0, film: 0.5 }); const list = []; toolRow(g, P, list, 14, 24, 58, A); P.items(list); } }); row.speed = 6; hud.add(row.group);
  // (for a thumb: the stick, and the one button a phone needs, for what a key does)
  stick = new Panel({ s: 1, w: 124, h: 124, depth: false, order: 57, items: false, draw: (g) => { g.beginPath(); g.arc(62, 62, 56, 0, 7); g.fillStyle = 'rgba(5, 26, 52, 0.32)'; g.fill(); glow(g, 1.2, INK.line, 0.7); g.beginPath(); g.arc(62, 62, 34, 0, 7); g.save(); g.globalAlpha = 0.4; glow(g, 0.8, INK.dim, 0.3); g.restore(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.arc(62, 62, 60, a - 0.22, a + 0.22); glow(g, 2.2, '#8ad6ff', 0.8); } } }); hud.add(stick.group);
  knob = new Panel({ s: 1, w: 52, h: 52, depth: false, order: 58, items: false, draw: (g) => { g.beginPath(); g.arc(26, 26, 20, 0, 7); g.fillStyle = 'rgba(110, 200, 255, 0.45)'; g.fill(); glow(g, 1.5, '#cfeeff', 1); } }); hud.add(knob.group);
  bag = new Panel({ s: 1, w: 104, h: 40, depth: false, order: 57, items: false, draw: (g, P) => { const hot = P.hit('bag', 0, 0, P.w, P.h, { bag: true }); drawFrame(g, 0, 0, P.w, P.h, { cut: [12, 0, 12, 0], inner: 0, grid: 0, film: hot ? 0.8 : 0.5, line: 1.2 }); write(g, 'Carrying', P.w / 2, 26, 13, { align: 'center', colour: INK.hot }); } }); hud.add(bag.group);
  beam = A.beam = makeBeam(A); piles = A.piles = makePiles(A); A.asks = makeAsks(A); chop = A.chop = makeChop(A); crate = makeCrate(A); own = A.own = makeInventory(A); marks = makeMarks(A); map = makeMap(A, onMap()); plan = makePlan(A, { heightAt, grid: A.stage.grid, have: (id) => count(A.inv, id) + count(A.box, id) }); walk = A.walk = makeWalk(A); making = makeMaking(A, { heightAt, loose: makeLoose(A), walks: () => WALKS.some((k) => keys.has(k)) || Math.hypot(walk.stick.x, walk.stick.y) > 0.25, mode: () => mode, first: () => walk.first, keys, reset: () => reset(), mapOpen: () => map.open, bare: studio });
  piles.put('wood', 6, ...SPOT.pile);
}

// ── the ways of looking ──
const cam = { pos: camera.position, yaw: 0, pitch: -0.2 };
function setMode(m, o = {}) {
  if (board0 || m === mode && !o.force) return; if (mode !== 'plan') before = mode; mode = m; document.body.classList.toggle('afoot', m === 'walk'); keys.clear(); chop.shut(); if (m !== 'walk') { walk.stick.x = walk.stick.y = 0; } A.people.you.root.visible = !(m === 'walk' && walk.first);
  if (before === 'walk' && m === 'orbit' && walk.first) { walk.first = false; walk.see(0.016, false, true); camera.updateMatrixWorld(); walk.first = true; }
  if (m === 'plan') { own.show(false); map.show(false); } plan.show(m === 'plan'); if (m === 'orbit') { cam.yaw = Math.atan2(Math.sin(camera.rotation.y), Math.cos(camera.rotation.y)); cam.pitch = camera.rotation.x; camera.rotation.z = 0; orbit?.retarget(); } if (m === 'walk') { if (!o.keep) { walk.yaw = A.people.you.yaw + Math.PI; walk.pitch = -0.14; if (near.crate) walk.aimAt(...SPOT.crate, walk.first || A.tall ? 0 : 0.06); } walk.see(0.016, false, true); }
  sync(); hint();
}
// the ready-made views (orbit): the camera stands off the thing, and the person walks up to it
const VIEWS = {
  all: ['All', 'The whole clearing.', () => { orbit.lookFrom([5.6, 3.6, 9.4], [0.2, 0.9, -1]); }],
  crate: ['Crate', 'Up close at the crate: the person walks up to it and its hologram rises.', () => { const [x, z] = SPOT.crate; walk.goTo(x + 1.15, z + 0.75, SPOT.crate); lookAt(x, z, 0.34, 3.5, 1.35, 1.75); }],
  tree: ['Tree', 'Beside the nearest tree that can be felled.', () => { const t = nearestTree(); if (!t) return; walk.goTo(t.x - 0.25, t.z + 0.85, [t.x, t.z]); lookAt(t.x + 0.35, t.z, 0.5, 4.6, 1.45, 1.9); }],
  fire: ['Fire pit', 'The fire pit, where hunger shows.', () => { const [x, z] = SPOT.fire; walk.goTo(x - 1.5, z + 0.9, SPOT.fire); lookAt(x, z, 0.15, 4.6, 1.2, 1.9); }],
};
function lookAt(x, z, a, d, h, up) { const y = heightAt(x, z), k = A.W < A.H ? 1.45 : 1; orbit.lookFrom([x + Math.sin(a) * d * k, y + up, z + Math.cos(a) * d * k], [x, y + h, z]); }
const nearestTree = () => A.stage.trees.filter((t) => t.state === 'up').sort((a, b) => Math.hypot(a.x - A.people.you.x, a.z - A.people.you.z) - Math.hypot(b.x - A.people.you.x, b.z - A.people.you.z))[0];
function setView(k) { if (k === 'walk' || k === 'plan') { setMode(k); return; } setMode('orbit'); map.show(false); VIEWS[k][2](); sync(); }

// ── what the person can use from where they stand ──
let target = null; const V = new THREE.Vector3();
function findTarget() {
  const y = A.people.you; let best = null, bd = 9; const see = (d, o) => { if (d < bd) { bd = d; best = o; } };
  for (const t of A.stage.trees) if (t.state === 'up') { const d = Math.hypot(t.x - y.x, t.z - y.z); if (d < 1.75) see(d, { kind: 'tree', word: 'Chop', t, at: t.at, up: 1.3 }); }
  for (const t of A.stage.things) if (t.state === 'up') { const d = Math.hypot(t.x - y.x, t.z - y.z); if (d < 1.5 + t.wide * 0.6) see(d - t.wide * 0.6, { kind: t.kind, word: t.word, t, at: t.at, up: t.high + 0.18 }); }
  for (const p of piles.list) { const d = Math.hypot(p.x - y.x, p.z - y.z); if (d < 1.6) see(d, { kind: 'pile', word: 'Take', t: p, at: { x: p.x, y: heightAt(p.x, p.z), z: p.z }, up: 0.62 }); }
  return making.aim(best);
}
function use() { if (making.use(own.open || chop.cardOpen || chop.busy ? null : target)) return; if (chop.cardOpen || chop.busy || own.open || map.open || mode === 'plan' || !target) return; if (target.kind === 'pile') piles.take(target.t); else chop.begin(target.t); }

// ── the keys ──
const typing = (e) => { const t = e.target; return t && ((t.tagName === 'INPUT' && t.type !== 'range') || t.tagName === 'TEXTAREA'); };
let holdPtr = false;
function press(code) {
  if (making.press(code)) return true;
  if (code === 'Escape') { if (map.open) map.show(false); else if (own.open) own.show(false); else if (chop.cardOpen) chop.back(); else if (mode === 'plan') A.go('walk'); return true; }
  if (code === 'KeyM') { own.show(false); map.show(!map.open); return true; }
  if (code === 'KeyI' || code === 'Tab') { if (mode === 'plan') return true; map.show(false); if (A.on.own) own.show(!own.open); return true; }
  if (code === 'KeyP') { if (mode === 'plan') A.go('walk'); else A.go('plan'); return true; }
  if (code === 'KeyV' && mode === 'walk') { walk.first = !walk.first; A.people.you.root.visible = !walk.first; sync(); return true; }
  if (code === 'KeyE') { use(); return true; } if (code === 'KeyH' && chop.cardOpen) { chop.help(); return true; }
  const n = /^(?:Digit|Numpad)([1-5])$/.exec(code); if (n) { if (chop.cardOpen) chop.answer(+n[1] - 1); else { const id = A.row()[+n[1] - 1]; if (id) A.pick(id); rowFor = 1.5; } return true; } return false;
}
addEventListener('keydown', (e) => { if (board0 || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape' && chop.cardOpen) e.stopImmediatePropagation(); /* (Esc is the card's while one is up, not the window's behind it) */ if (e.code.startsWith('Shift')) { if (mode === 'plan') plan.shift = true; } keys.add(e.code); walk.keys.add(e.code); if (e.repeat) { if (e.code === 'Tab') e.preventDefault(); return; } if (press(e.code) && e.code === 'Tab') e.preventDefault(); if (e.code.startsWith('Arrow') && mode === 'walk') e.preventDefault(); });
addEventListener('keyup', (e) => { if (board0) return; if (e.code.startsWith('Shift')) plan.shift = false; keys.delete(e.code); walk.keys.delete(e.code); }); addEventListener('blur', () => { if (board0) return; keys.clear(); walk.keys.clear(); plan.shift = false; holdPtr = false; });

// ── the pointer: the holograms first, then the way of looking that is on ──
const RC = new THREE.Raycaster(), ndc = new THREE.Vector2();
function find(cx, cy, pad = 0) {
  ndc.set(cx / A.W * 2 - 1, 1 - cy / A.H * 2); const tests = board0 ? [[board.P, hudCam, 'board']] : [[board.P, hudCam, 'board'], [map.big, hudCam, 'map'], [plan.panel, hudCam, 'plan'], ...own.panels.map((p) => [p, camera, 'own']), [chop.card, camera, 'card'], [chop.prompt, camera, 'prompt'], [chop.ring, camera, 'ring'], ...making.panels.map(([P, c, k]) => [P, c === 'hud' ? hudCam : camera, k]), [row, hudCam, 'row'], [bag, hudCam, 'bag'], [map.rim, hudCam, 'rim'], [crate.P, camera, 'crate']];
  for (const [P, c, kind] of tests) { if (!P.group.visible || (kind === 'crate' && own.open)) continue; RC.setFromCamera(ndc, c); const m = P.meet(RC); if (!m) continue; const r = P.at(m.x, m.y, kind === 'prompt' ? Math.max(8, pad) : pad); if (r || kind === 'ring' || (m.x > 0 && m.y > 0 && m.x < P.w && m.y < P.h && kind !== 'rim' && kind !== 'prompt')) return { P, r, kind }; } return null;
}
let hotP = null; const setHot = (h) => { const id = h && h.r ? h.r.id : null; if (hotP && (!h || hotP !== h.P)) hotP.setHot(null); hotP = h ? h.P : null; if (hotP) hotP.setHot(id); canvas.style.cursor = id ? 'pointer' : mode === 'plan' ? 'crosshair' : ''; };
function act(h) {
  const r = h.r; if (!r) return; if (h.kind === 'plan') plan.press(r.act); else if (h.kind === 'map') map.show(false); else if (h.kind === 'rim') map.show(true); else if (h.kind === 'own') own.click(r); else if (h.kind === 'card') chop.cardClick(r); else if (h.kind === 'crate') crate.click(r); else if (h.kind === 'row') { if (r.tool) { A.pick(r.tool); rowFor = 1.5; } } else if (h.kind === 'bag') { own.show(!own.open); } else if (h.kind === 'making') making.click(r);
}
const ground = (cx, cy) => { ndc.set(cx / A.W * 2 - 1, 1 - cy / A.H * 2); RC.setFromCamera(ndc, camera); const o = RC.ray.origin, d = RC.ray.direction; if (d.y > -0.02) return null; let y = 0; for (let i = 0; i < 6; i++) { const t = (y - o.y) / d.y; y = heightAt(o.x + d.x * t, o.z + d.z * t); } const t = (y - o.y) / d.y; return [o.x + d.x * t, o.z + d.z * t]; };
// a click on a thing in the world (any view): the person goes to it and uses it
function worldClick(cx, cy) {
  ndc.set(cx / A.W * 2 - 1, 1 - cy / A.H * 2); RC.setFromCamera(ndc, camera); const R = RC.ray, S0 = new THREE.Vector3(), S1 = new THREE.Vector3(), PR = new THREE.Vector3(); let best = null, bd = 1e9; const see = (x, y0, y1, z, r, o) => { const q = R.distanceSqToSegment(S0.set(x, y0, z), S1.set(x, y1, z), PR); const d = PR.distanceTo(R.origin); if (q < r * r && d < bd) { bd = d; best = o; } };
  for (const t of A.stage.trees) if (t.state === 'up') see(t.x, t.y, t.y + t.high * 0.75, t.z, 0.34, { x: t.x, z: t.z, r: 0.85, then: () => chop.begin(t) }); for (const t of A.stage.things) if (t.state === 'up') see(t.x, t.y + 0.1, t.y + t.high * 0.8, t.z, t.wide, { x: t.x, z: t.z, r: t.wide + 0.5, then: () => chop.begin(t) }); for (const p of piles.list) see(p.x, heightAt(p.x, p.z), heightAt(p.x, p.z) + 0.4, p.z, 0.6, { x: p.x, z: p.z, r: 0.95, then: () => piles.take(p) }); for (const p of making.things()) see(p.x, p.y - 0.05, p.y + 0.15, p.z, 0.3, { x: p.x, z: p.z, r: 0.5, then: () => making.pick(p) }); const c = A.stage.crate.position; see(c.x, c.y, c.y + 0.7, c.z, 0.65, { x: c.x, z: c.z, r: 1.25 }); see(SPOT.fire[0], 0, 0.7, SPOT.fire[1], 0.7, { x: SPOT.fire[0], z: SPOT.fire[1], r: 1.6 });
  if (!best) return false; const y = A.people.you, d = Math.hypot(best.x - y.x, best.z - y.z) || 1; chop.shut(); if (d <= best.r + 0.75 && best.then) { best.then(); return true; } walk.goTo(best.x + (y.x - best.x) / d * best.r, best.z + (y.z - best.z) / d * best.r, [best.x, best.z], best.then); return true;
}
let P0 = null; const fingers = new Map(); let pinch = 0;
const stickAt = () => { const p = stick.group.position; return [p.x + A.W / 2, A.H / 2 - p.y]; };
canvas.addEventListener('pointerdown', (e) => {
  A.touch = e.pointerType === 'touch' || (coarse && e.pointerType !== 'mouse'); const [cx, cy] = overAt(e, canvas); fingers.set(e.pointerId, [cx, cy]);
  if (stick && stick.group.visible) { const [sx, sy] = stickAt(); if (Math.hypot(cx - sx, cy - sy) < 78) { P0 = { ...(P0 || {}), stick: e.pointerId }; moveStick(cx, cy); e.stopImmediatePropagation(); try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* a made-up pointer */ } return; } }
  const h = e.button ? null : find(cx, cy, A.touch ? 6 : 0); const own2 = P0 && P0.stick != null ? { stick: P0.stick } : {};
  if (h) { setHot(h); P0 = { ...own2, id: e.pointerId, h, x: cx, y: cy, moved: 0 }; if (h.kind === 'prompt') { use(); holdPtr = true; } if (h.kind === 'ring') holdPtr = true; if (h.kind === 'card' && !A.math) holdPtr = true; if (making.grab(h.r)) holdPtr = true; e.stopImmediatePropagation(); try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* a made-up pointer */ } return; }
  P0 = { ...own2, id: e.pointerId, h: null, x: cx, y: cy, lx: cx, ly: cy, moved: 0, right: e.button === 2 || e.button === 1 };
  if (mode !== 'orbit' || map?.open || board0) { e.stopImmediatePropagation(); try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* a made-up pointer */ } }
}, true);
function moveStick(cx, cy) { const [sx, sy] = stickAt(); let dx = (cx - sx) / 46, dy = (sy - cy) / 46; const L = Math.hypot(dx, dy); if (L > 1) { dx /= L; dy /= L; } walk.stick.x = dx; walk.stick.y = dy; }
canvas.addEventListener('pointermove', (e) => {
  const [cx, cy] = overAt(e, canvas); if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [cx, cy]); if (P0 && P0.stick === e.pointerId) { moveStick(cx, cy); e.stopImmediatePropagation(); return; }
  if (P0 && P0.id === e.pointerId) {
    P0.moved = Math.max(P0.moved, Math.hypot(cx - P0.x, cy - P0.y)); const dx = cx - (P0.lx ?? P0.x), dy = cy - (P0.ly ?? P0.y); P0.lx = cx; P0.ly = cy; const free = [...fingers.keys()].filter((id) => id !== P0.stick);
    if (map?.open) { map.drag(dx); e.stopImmediatePropagation(); return; } if (P0.h && (P0.h.r || mode === 'orbit')) { setHot(find(cx, cy, A.touch ? 6 : 0)); e.stopImmediatePropagation(); return; }
    if (mode === 'walk') { walk.look(dx * UNIT.k, dy * UNIT.k, A.touch ? 0.006 : 0.0042); e.stopImmediatePropagation(); return; }
    if (mode === 'plan') { if (free.length > 1) { const [a, b] = free.map((id) => fingers.get(id)), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) walk.zoom(pinch / d); pinch = d; P0.moved = 99; } else if (P0.moved > 6) walk.slide(dx, dy, A.H); e.stopImmediatePropagation(); return; }
    return;
  }
  if (P0 && P0.id != null) { e.stopImmediatePropagation(); return; } if (e.pointerType === 'touch') return; const h = find(cx, cy); setHot(h); if (mode === 'plan') { const g = h ? null : ground(cx, cy); if (g) plan.point(...g); else plan.point(null); }
}, true);
const lift = (e) => {
  fingers.delete(e.pointerId); pinch = 0; if (P0 && P0.stick === e.pointerId) { walk.stick.x = walk.stick.y = 0; P0 = P0.id != null ? { ...P0, stick: null } : null; e.stopImmediatePropagation(); return; } if (!P0 || P0.id !== e.pointerId) return; const p = P0; P0 = p.stick != null ? { stick: p.stick } : null; holdPtr = false; const still = p.moved < (A.touch ? 12 : 6) && e.type !== 'pointercancel';
  if (p.h) { const h = find(...overAt(e, canvas), A.touch ? 6 : 0); if (still && p.h.r && h && h.r && h.r.id === p.h.r.id && p.h.kind !== 'prompt') act(p.h); if (A.touch) setTimeout(() => { if (!P0) setHot(null); }, 700); e.stopImmediatePropagation(); return; }
  if (board0) return; if (!p.right && still) { if (map.open) { e.stopImmediatePropagation(); return; } if (mode === 'plan') { const g = ground(...overAt(e, canvas)); if (g) { plan.point(...g); plan.click(...g); } } else if (own.open) own.show(false); else worldClick(...overAt(e, canvas)); } if (mode !== 'orbit') e.stopImmediatePropagation();
};
canvas.addEventListener('pointerup', lift, true); canvas.addEventListener('pointercancel', lift, true); canvas.addEventListener('pointerleave', () => { if (!P0) setHot(null); });
canvas.addEventListener('wheel', (e) => { if (mode === 'orbit' && !board0) return; e.preventDefault(); e.stopImmediatePropagation(); if (mode === 'walk') walk.back *= Math.exp(e.deltaY * 0.001); if (mode === 'plan') walk.zoom(Math.exp(e.deltaY * 0.001)); }, { capture: true, passive: false });
canvas.addEventListener('dblclick', (e) => { if (mode !== 'orbit' || find(...overAt(e, canvas))) e.stopImmediatePropagation(); }, true); canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ── the size of the window ──
function resize() {
  const [W, H] = sized(innerWidth, innerHeight) /* (points: unit.js. In a large window what is written is larger too) */, tall = A.tall = W < 700; A.W = W; A.H = H; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, DIALS.sharpness.value)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = W / H; camera.fov = W < H ? 62 : 50; camera.updateProjectionMatrix(); A.hudFar = fitHud(hudCam, W, H, board0 ? 0.06 : undefined);
  const b = board.P; b.group.scale.setScalar(Math.min((W - 40) / b.w, (H - (board0 ? 60 : 150)) / b.h, 1.6)); if (board0) return; b.group.position.y = W < 900 ? 0 : Math.min(0, b.h * b.group.scale.y / 2 + 56 - H / 2); const top = studio ? 0 : $('top').getBoundingClientRect().bottom / UNIT.k, foot = studio ? 0 : 26; A.top = tall && !studio ? top + 50 : top;
  crate.layout(tall); own.layout(tall); beam.layout(W, A.top); const k = tall ? 0.82 : 1; map.layout(W, H, tall ? [W / 2 - 84 * k - 10, -H / 2 + 76 * k + 62 + foot] : [-W / 2 + 84 + 18, -H / 2 + 74 + 14 + foot]); plan.layout(W, H, tall ? 0 : 44); row.group.position.set(0, -H / 2 + 46 + 14 + foot, 0); row.group.scale.setScalar(Math.min(1, (W - 30) / row.w)); stick.group.position.set(-W / 2 + 84, -H / 2 + 92 + foot, 0); bag.group.position.set(W / 2 - 66, -H / 2 + 30 + foot, 0);
}

// ── the menus ──
const PIECES = [['crate', 'Crate hologram', 'Walk up to the crate and what is in it rises out of its lid.'], ['own', 'Your own', 'What you carry, from the emitter on your wrist (I or Tab).'], ['prompt', 'Prompts', 'The small sign of light at a thing you can use.'], ['bar', 'Storage bar', 'The bar and the beam as something is picked up. Off: it goes in without a show.'], ['partner', 'Partner marker', 'The marker over ' + PARTNER + ', who and what they are doing.'], ['hunger', 'Hunger sign', 'Food asked for over the fire pit when you are hungry.'], ['mini', 'Mini map', 'The small round map in the corner while walking.'], ['row', 'Tools always', 'The row of tools on the screen all the time, not only when a number key is pressed.']];
const wins = {};
function chips(label, tip, list, get, set) { const r = el('div', 'cw-slider'); r.title = tip; r.append(el('span', 'kl-label', label)); const box = el('div', 'cw-row'); r.append(box); const bs = list.map(([v, text, t]) => { const b = el('button', 'chip', text); b.title = t || tip; b.onclick = () => { set(v); sync(); }; box.append(b); return [v, b]; }); return { row: r, sync: () => { const v = get(); for (const [k, b] of bs) { b.classList.toggle('on', k === v); b.setAttribute('aria-pressed', String(k === v)); } } }; }
function slider(label, tip, lo, hi, get, set) { const r = el('div', 'cw-slider'); r.title = tip; const i = el('input'), v = el('span', 'kl-val'); i.type = 'range'; i.min = lo; i.max = hi; i.setAttribute('aria-label', label); i.oninput = () => { set(+i.value); v.textContent = i.value; }; r.append(el('span', 'kl-label', label), i, v); return { row: r, sync: () => { i.value = get(); v.textContent = String(Math.round(get())); } }; }
const buttons = (...list) => { const r = el('div', 'cw-row'); for (const [t, tip, fn] of list) { const b = el('button', 'chip', t); b.title = tip; b.onclick = () => { fn(); sync(); }; r.append(b); } return r; };
const again = () => { for (const t of A.stage.trees) if (t.state !== 'falling') t.stand(); for (const t of A.stage.things) if (t.state !== 'going') t.stand(); };
const reset = () => { making.empty(); A.inv = store(100, 12, making.on ? [] : YOU); A.box = store(400, 12, BOX); Object.assign(A.vital, { health: 92, drink: 71, food: 64 }); for (const p of piles.list.splice(0)) scene.remove(p.group); piles.put('wood', 6, ...SPOT.pile); again(); A.people.hold(null); A.changed(); };
function openWin(id, on) {
  if (!on || wins[id]) { sync(); return; } const body = menus.body(id), W = wins[id] = [], add = (...cs) => { const s = el('div', 'cw-sec'); for (const c of cs) { s.append(c.row || c); if (c.sync) W.push(c); } body.append(s); }, note = (t) => el('div', 'cw-note', t);
  if (id === 'screens') { const box = el('div', 'cw-row'); for (const [k, t, tip] of PIECES) { const b = el('button', 'chip', t); b.title = tip; b.onclick = () => { A.on[k] = !A.on[k]; if (k === 'own' && !A.on.own) own.show(false); sync(); }; box.append(b); W.push({ sync: () => { b.classList.toggle('on', A.on[k]); b.setAttribute('aria-pressed', String(A.on[k])); } }); } add(el('div', 'cw-h', 'Shown'), box); add(el('div', 'cw-h', 'Open'), buttons(['What you carry', 'The same as I or Tab.', () => press('KeyI')], ['Map', 'The same as M.', () => press('KeyM')], ['Plan', 'From above, everything stopped (P).', () => press('KeyP')])); add(el('div', 'cw-h', 'Try'), buttons(['All ten things', 'Every thing side by side, each a wireframe at rest: point at one.', () => { A.on.board = !A.on.board; board.P.show(A.on.board); }], ['Send some wood', 'Six logs by the trees, beamed into storage from where they lie (put back first if they are gone).', () => { if (beam.busy) return; const p = piles.list.find((q) => q.id === 'wood') || piles.put('wood', 6, ...SPOT.pile); piles.take(p); }])); }
  if (id === 'game') { add(chips('Math', 'On: a question on a card beside the tree. Off: hold E while a ring fills. The same tree falls and the same wood comes.', [[true, 'On'], [false, 'Off']], () => A.math, (v) => { chop.shut(); A.math = v; }), slider('Food', 'Below 40 you are hungry: the word stands beside the number with what you carry, and a sign shows over the fire pit. Below 25 you walk slower.', 0, 100, () => A.vital.food, (v) => { A.vital.food = v; own.dirty(); crate.P.dirty = true; }), slider('Drink', 'Below 40 you are thirsty: the word stands beside the number with what you carry. Below 25 you walk slower, as when hungry.', 0, 100, () => A.vital.drink, (v) => { A.vital.drink = v; own.dirty(); crate.P.dirty = true; }), slider('Health', 'Shown with what you carry.', 0, 100, () => A.vital.health, (v) => { A.vital.health = v; own.dirty(); crate.P.dirty = true; })); add(chips('Walking view', 'Behind the shoulder or through your own eyes (V).', [[false, 'Behind'], [true, 'Own eyes']], () => walk.first, (v) => { walk.first = v; A.people.you.root.visible = !(mode === 'walk' && v); })); add(buttons(['Stand the trees up', 'The felled trees stand again, and the boulder and the bush are whole.', again], ['Start over', 'Everything back as it was at the start.', reset])); }
  if (id === 'ask') A.asks.window({ el, add, chips, buttons, note, push: (c) => W.push(c), sync });
  if (id === 'make') making.window({ el, add, chips, slider, buttons, note });
  if (id === 'dials') { add(chips('Quality', 'Potato for a slow computer, gaming for a fast one. Each is only a setting for every dial below. The plants and bark change when the page is loaded again.', TIERS.map((t) => [t, t[0].toUpperCase() + t.slice(1)]), () => tier, (t) => { tier = t; saveTier(t); setTier(t); resize(); }), note('Each costly effect hangs on a dial that a frame-rate governor can turn.')); add(...Object.values(DIALS).map((d) => chips(d.label, d.about, d.steps.map((s, i) => [i, s]), () => d.step, (i) => { d.set(i); if (d.name === 'sharpness') resize(); }))); }
  if (id === 'keys') { add(...[['W A S D', 'walk (Shift: run)'], ['Drag', 'look round'], ['E', 'use what is before you'], ['I or Tab', 'what you carry'], ['1 to 5', 'take a tool in hand'], ['M', 'the map'], ['P', 'plan, from above'], ['V', 'behind you, or your own eyes'], ['1 to 4, H', 'answer, Help'], ['Esc', 'close Help, then the card']].map(([k, t]) => { const r = el('div', 'cw-keys'); r.append(el('b', '', k), el('span', '', t)); return r; })); add(note('By touch: tap for E, the stick to walk, drag to look, tap a thing to go to it.')); }
  sync();
}
if (!studio) {
  menus = makeMenus({ title: 'Hologram UI', items: [{ id: 'screens', label: 'Screens', title: 'Switch each piece on and off, open one, and try the things and the beam.' }, { id: 'game', label: 'Game', title: 'Math on or off, how hungry you are, and putting things back.' }, { id: 'ask', label: 'Questions', title: 'Every gathering question and its Help, step by step, and how a child\'s level moves.' }, { id: 'make', label: 'Making', title: 'Making a thing yourself: what lies on the ground, what the first axe is made of, and three ways of making it.' }, { id: 'dials', label: 'Dials', title: 'Quality, and every costly effect on its own dial.' }, { id: 'keys', label: 'Keys', title: 'Every key.' }], strip: () => $('top'), onOpen: openWin });
}
const viewB = {}; if (!board0) for (const [k, [label, tip]] of Object.entries({ all: VIEWS.all, walk: ['Walk', 'On foot: WASD, drag to look, E to use.'], crate: VIEWS.crate, tree: VIEWS.tree, fire: VIEWS.fire, plan: ['Plan', 'From above, everything stopped: draw a fence (P).'] })) { const b = el('button', 'chip', label); b.title = tip; b.onclick = () => { setView(k); document.activeElement?.blur?.(); $('top').classList.remove('open'); }; $('views').append(b); viewB[k] = b; }
$('more').onclick = () => { $('top').classList.toggle('open'); resize(); };
const hintEl = $('hint'); function hint() { if (mode === 'walk') hintEl.textContent = 'WASD to walk · drag to look · E to use · I what you carry · M map'; else if (mode === 'plan') hintEl.textContent = 'Click post to post · hold Shift for the grid · drag to slide · wheel to zoom'; else hintEl.textContent = 'Drag to turn · wheel to zoom · click the crate, a tree or the logs'; }
sync = () => { for (const W of Object.values(wins)) for (const c of W) c.sync(); for (const k in viewB) viewB[k].classList.toggle('on', k === mode); };

if (!board0) {
  orbit = makeCamera({ canvas, cam, axes: 'three', fov: () => camera.fov * Math.PI / 180, ground: heightAt, clear: 0.3, near: 1.2, far: 60, reach: 9, speed: 5, store: 'holouilab.camera', menus, fly: { fast: 3, look: () => 0.0042, floor: true } }); orbit.lookFrom([5.6, 3.6, 9.4], [0.2, 0.9, -1]);
  document.querySelectorAll('.cm-cam .cm-b').forEach((b) => b.addEventListener('click', () => setMode('orbit')));
}
resize(); addEventListener('resize', resize); hint();

// ── each frame ──
let last = 0, frames = 0, spent = 0, fps = 0; const status = $('status');
function step(dt) {
  A.t += dt; HU.uTime.value += dt; if (board0) { board.P.update(dt); return; } const paused = mode === 'plan', gdt = paused ? 0 : dt;
  // the crate's hologram: up as you come within reach, down again as you go
  const y = A.people.you, dC = Math.hypot(y.x - SPOT.crate[0], y.z - SPOT.crate[1]), wasNear = near.crate; near.crate = A.on.crate && !paused && (near.crate ? dC < 2.15 : dC < 1.75); if (near.crate !== wasNear) { crate.P.dirty = true; crate.P.show(near.crate); if (near.crate && mode === 'walk') walk.aimAt(...SPOT.crate, walk.first || A.tall ? 0 : 0.06); }
  const blocked = paused || (chop.busy && !chop.loose) || map.open || making.busy; if (!blocked) walk.move(dt, mode === 'walk' && !own.open && !chop.cardOpen); else if (paused) walk.stop(); else y.stand(0.25);
  // (walking off, or walking away by the keys, puts the card away)
  if (chop.cardOpen && chop.tree && mode === 'walk' && ['KeyS', 'KeyA', 'KeyD', 'KeyW'].some((k) => keys.has(k))) { chop.shut(); }
  making.before(gdt); A.people.update(gdt, paused); making.after(gdt); if (mode === 'orbit') { orbit.update(dt); camera.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ'); } else if (mode === 'walk') walk.see(dt, near.crate || chop.cardOpen); else walk.above(dt); making.look(dt, camera); camera.updateMatrixWorld();
  target = own.open || map.open || paused || walk.going ? null : findTarget(); chop.update(gdt, camera, A.on.prompt || chop.busy || chop.cardOpen ? target : null, keys.has('KeyE') || holdPtr, A.H, A.tall); beam.update(beam.busy ? gdt : dt, camera); marks.update(dt, camera, A.H, { partner: A.on.partner && !own.open && !map.open, hunger: A.on.hunger && !paused && !own.open && !map.open, close: paused }); crate.P.alpha += ((own.open || map.open ? 0 : 1) - crate.P.alpha) * (1 - Math.exp(-dt * 9)); crate.update(dt, camera); own.update(dt, camera); making.update(gdt, camera, keys.has('KeyE') || holdPtr);
  if (rowFor > 0) rowFor -= dt; row.show((A.on.row || rowFor > 0) && !paused && !own.open && !map.open); row.update(dt); const thumb = A.touch && mode === 'walk' && !own.open && !map.open && !chop.cardOpen; stick.show(thumb); knob.show(thumb); bag.show(A.touch && mode === 'walk' && !map.open && !chop.cardOpen); stick.update(dt); knob.update(dt); bag.update(dt); knob.group.position.set(stick.group.position.x + walk.stick.x * 40, stick.group.position.y + walk.stick.y * 40, 1);
  map.update(dt, camera, mode === 'orbit' ? cam.yaw : walk.yaw, A.on.mini && mode === 'walk' && !own.open && !(A.tall && chop.cardOpen), renderer.getPixelRatio() * UNIT.k); plan.update(dt, camera, A.H); if (A.on.board) board.P.update(dt); else if (board.P.group.visible) board.P.update(dt); A.stage.update(paused ? stopT : (stopT = A.t), gdt, camera);
  makeRoom();
}
let stopT = 0, shrunk = false;
// (the lab's own menu steps down to its bar while a screen of light is open, so that neither covers the other)
function makeRoom() { if (!menus) return; const want = own.open || map.open || chop.cardOpen || mode === 'plan'; if (want && !shrunk && !menus.isSmall()) { menus.minimise(true, false); menus.tidy(); shrunk = true; } else if (!want && shrunk) { shrunk = false; menus.minimise(false, false); menus.tidy(); } }
renderer.info.autoReset = false;
function draw() { renderer.info.reset(); renderer.clear(); if (!board0) { renderer.render(scene, camera); renderer.clearDepth(); renderer.render(front, camera); } renderer.clearDepth(); renderer.render(hud, hudCam); }
function say() { if (studio) return; const w = [hungerWord(A.vital.food), thirstWord(A.vital.drink)].filter(Boolean).join(', '); status.textContent = `${fps} frames a second` + (mode === 'plan' ? ' · paused' : w ? ' · ' + w.toLowerCase() : ''); }
if (board0) { renderer.setClearColor(0x0b1a28); scene.background = null; }
let hold = false; function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (hold) return; step(dt); draw(); frames++; spent += dt; if (spent > 0.5) { fps = Math.round(frames / spent); frames = 0; spent = 0; say(); if (wins.game && menus.isOpen('game')) for (const c of wins.game) if (!c.row?.contains(document.activeElement)) c.sync(); } }

// ---- hover tips: every control's description shows as soon as the pointer rests on it; on a touch screen, tapping a
// control's name shows it (the Wormhole Lab's) ----
{
  const tip = el('div', 'el-tip'); document.body.append(tip); let shown = null, timer = 0; const place = (x, y) => { const r = tip.getBoundingClientRect(); let l = x + 14, t = y + 16; if (l + r.width > innerWidth - 8) l = Math.max(8, x - r.width - 10); if (t + r.height > innerHeight - 8) t = Math.max(8, y - r.height - 12); tip.style.left = l + 'px'; tip.style.top = t + 'px'; };
  const show = (t, x, y) => { const s = t.dataset.tip; if (!s) return; tip.textContent = s; tip.classList.add('on'); shown = t; place(x, y); }, hide = () => { clearTimeout(timer); tip.classList.remove('on'); shown = null; }, adopt = (root) => root.querySelectorAll('[title]').forEach((n) => { if (n.title) { n.dataset.tip = n.title; n.removeAttribute('title'); } });
  adopt(document); new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.title) { n.dataset.tip = n.title; n.removeAttribute('title'); } adopt(n); } }))).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; const t = e.target.closest?.('[data-tip]'); if (t === shown) return; clearTimeout(timer); if (!t) { hide(); return; } timer = setTimeout(() => show(t, e.clientX, e.clientY), 250); }); document.addEventListener('pointermove', (e) => { if (shown && e.pointerType !== 'touch') place(e.clientX, e.clientY); });
  document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') { hide(); return; } const t = e.target.closest?.('.kl-label')?.closest('[data-tip]'); if (t && t !== shown) show(t, e.clientX, e.clientY); else hide(); });
}
if (!board0) { const v = Q.get('view'); if (v === 'walk' || v === 'plan') setMode(v); else if (VIEWS[v]) setView(v); sync(); say(); }
if (Q.has('make') && making) { making.loose.show = { A: 'sign', B: 'glint', C: 'wire' }[Q.get('show')] || making.loose.show; making.loose.take = { A: 'hand', B: 'light' }[Q.get('take')] || making.loose.take; if ('ABC'.includes(Q.get('set') || 'x')) making.set = Q.get('set'); if ('ABC'.includes(Q.get('make') || 'x')) making.way = Q.get('make'); if (Q.get('step')) making.step = +Q.get('step'); making.switch(true); reset(); if (Q.has('parts')) making.give(); }
if (menus && A.W < 700) menus.minimise(true, true);
$('loading').remove();
// (for the tests and the pictures: everything above, and where a region of a panel is on the screen)
const spotOf = (P, id) => { const r = P.regions.find((q) => q.id === id); if (!r) return null; P.group.updateWorldMatrix(true, false); const c = [map?.big, map?.rim, plan?.panel, row, bag, board.P, beam?.bar].includes(P) ? hudCam : camera, v = P.group.localToWorld(P.spot(r.x + r.w / 2, r.y + r.h / 2)).project(c); return [(v.x + 1) / 2 * A.W * UNIT.k, (1 - v.y) / 2 * A.H * UNIT.k]; };
window.__hu = { A, THREE, renderer, scene, camera, hud, orbit, walk, crate, own, chop, beam, piles, marks, map, plan, board, making, use, row, bag, stick, DIALS, setMode, setView, press, keys, find, spotOf, step, draw, get mode() { return mode; }, get target() { return target; }, hold(v) { hold = v; }, project: (x, y, z) => { V.set(x, y, z).project(camera); return [(V.x + 1) / 2 * A.W, (1 - V.y) / 2 * A.H]; }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, fps }), weight: () => weight(A.inv), ready: true };
requestAnimationFrame(frame);
