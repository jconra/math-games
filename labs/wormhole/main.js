// THE WORMHOLE LAB (a shared tool for the dinosaur game, not part of either game): a futuristic research lab, made from
// Pi Nebula's station kit to the floor plan the game's maker picked (plan.js, building.js), and the wormhole's perfect
// ball cut out of it in the shader (cut.js). Before the experiment: the whole building. After: only what was inside the
// ball, standing on the island's grass (world.js). Three machines to pick from (machines.js). A walk through it at eye
// height, from the conference room round the hallway to the control room's window, and out of its door.
//   ?when=before|after  ?machine=A|B|C  ?view=above|side|control|door|machine|cut|lift|walk  ?r= ?x= ?y= ?z= (the ball)
//   ?roof=0  ?top=1 (things on the roof)  ?power=0  ?q=potato|normal|gaming  ?bake=live (work the light out instead of loading lab.bake)  ?studio (no menus)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
// (the kit's modules carry no ?v=: they import each other without one, and a second spelling would load a second kit)
import { buildRoom, updateDoors, setDoors } from '../../pi-nebula/kit/layout.js';
import { makeMaterials, U as KU } from '../../pi-nebula/kit/materials.js';
import { loadBake, packBake } from '../../pi-nebula/kit/bakefile.js';
import './parts.js?v=1';
import { PLAN, walkAt, walkTimes, radiusAt, floorShare, whole, roomOf } from './plan.js?v=1';
import { building, machineRoom, roofThings } from './building.js?v=1';
import { MACHINES } from './machines.js?v=1';
import { makeCutter, cutMaterial, calm, stampPieces, BALL } from './cut.js?v=1';
import { makeWorld, SUN } from './world.js?v=1';
import { chooseTier, saveTier, TIERS } from './quality.js?v=1';
import { makeMenus } from './windows.js?v=1';
import { makeCamera } from './orbit.js?v=1';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const studio = Q.has('studio'); if (studio) document.body.classList.add('studio');
const canvas = $('c');

// ── what is on show ──
const num = (k, d) => (Q.get(k) != null && isFinite(+Q.get(k)) ? +Q.get(k) : d);
const S = { after: Q.get('when') !== 'before', machine: MACHINES[Q.get('machine')] ? Q.get('machine') : 'A', roof: Q.get('roof') !== '0', top: Q.get('top') === '1', power: Q.get('power') !== '0', lift: false, doors: 'auto',
  ball: { r: num('r', PLAN.sphere.r), x: num('x', PLAN.sphere.x), y: num('y', PLAN.sphere.y), z: num('z', PLAN.sphere.z) } };

// ── the renderer and its tiers ──
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!navigator.webdriver });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.74;
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false;
const LOOK = { potato: { ratio: 1, shadow: 1024, soft: false, probe: 64, bloom: false }, normal: { ratio: 1.5, shadow: 2048, soft: true, probe: 128, bloom: false }, gaming: { ratio: 2, shadow: 4096, soft: true, probe: 256, bloom: true } };
let pick = chooseTier(renderer), tier = pick.tier;
renderer.shadowMap.type = LOOK[tier].soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1500);
const world = makeWorld(); scene.add(world.group);
const fill = new THREE.HemisphereLight(0xdde2e8, 0x5d6065, 0.75); scene.add(fill);
KU.aoDirect.value = 0.6; KU.bakeGain.value = 1;
world.sun.shadow.mapSize.setScalar(LOOK[tier].shadow);

// ── the building, its light, its materials: a set for the machine room, one for the other rooms, one for the outside ──
const SETS = {}, CUTS = {};
for (const k of ['machine', 'rooms', 'out']) {
  const lit = (set) => { for (const n of ['solid', 'floor', 'decal', 'solidInst', 'floorInst', 'decalInst']) calm(set[n]); return set; };
  SETS[k] = lit(makeMaterials()); CUTS[k] = {};
  const M = lit(makeMaterials()); for (const n of ['solid', 'floor', 'decal', 'screen', 'glow', 'glass']) CUTS[k][n] = n === 'solid' ? M[n] : cutMaterial(M[n]);
  if (k === 'rooms') CUTS.leaf = Object.fromEntries(['solid', 'decal', 'glass', 'glow', 'screen'].map((n) => { const m = M[n + 'Inst']; return [n, m === M[n] ? CUTS[k][n] : cutMaterial(m, { caps: n === 'solid' })]; }));
}
for (const set of Object.values(SETS)) for (const m of [set.solid, set.floor, set.solidInst]) m.shadowSide = THREE.DoubleSide;      // (the kit's panels have no backs)
const setOf = (zone) => (zone === 'machine' || zone.startsWith('mach') ? 'machine' : ['skin', 'roof', 'under', 'top'].includes(zone) ? 'out' : 'rooms');
const plan = building(), machineRooms = Object.keys(MACHINES).map(machineRoom), topRoom = roofThings();
stampPieces([...plan.rooms, ...machineRooms, topRoom]);
const saved = Q.get('bake') === 'live' ? null : await loadBake('lab.bake?v=1');
const bake = tier === 'potato' ? { voxel: 0.1, rays: 16, shadows: true } : { voxel: 0.08, rays: 28, shadows: true };
if (Q.get('bake') === 'live') Object.assign(bake, { voxel: num('voxel', 0.08), rays: num('rays', 28) });
const tick0 = () => new Promise((go) => setTimeout(go, 0));
await tick0();
const opts = { bake, saved, zoneMats: (id) => SETS[setOf(id)] };
const built = buildRoom({ name: plan.name, grid: plan.grid, rooms: plan.rooms }, SETS.rooms, opts); scene.add(built.group);
const machines = {}; for (const r of machineRooms) { await tick0(); machines[r.id.at(-1)] = buildRoom({ name: r.name, rooms: [r] }, SETS.machine, opts); scene.add(machines[r.id.at(-1)].group); }
const onTop = buildRoom({ name: topRoom.name, rooms: [topRoom] }, SETS.out, opts); scene.add(onTop.group);
const all = [built, ...Object.values(machines), onTop];
for (const b of all) if (b.stats.problems.length) console.warn('wormhole lab: ' + b.stats.problems.join('; '));
const cutter = makeCutter();
for (const k of ['machine', 'rooms', 'out']) { CUTS[k].solid.userData.parts = cutter.parted; cutMaterial(CUTS[k].solid, { caps: true }); }
for (const b of all) cutter.add(b, (id) => (id === 'leaf' ? CUTS.leaf : CUTS[setOf(id)]));
scene.add(cutter.group);
for (const b of all) b.group.traverse((o) => { o.updateMatrixWorld(); });

// ── light from all round: a picture taken in the machine room, one in the hallway, and the open sky for the outside ──
const pmrem = new THREE.PMREMGenerator(renderer);
function probes() {
  const size = LOOK[tier].probe, matsOf = (k) => [...Object.values(SETS[k]), ...Object.values(CUTS[k]), ...(k === 'rooms' ? Object.values(CUTS.leaf) : [])];
  const give = (k, t, gain) => { for (const m of matsOf(k)) if ('envMapIntensity' in m) { m.envMap = t; m.envMapIntensity = m.transparent ? 0.35 : gain; m.userData.gain = m.envMapIntensity; m.needsUpdate = true; } };
  // (the sky, for the outside; the ground's bounce from its own colour)
  const sc = new THREE.Scene(), dome = world.sky.mesh; world.sky.update(camera, 0); const was = dome.position.clone(); dome.position.set(0, 0, 0); sc.add(dome);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(700, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x59604a })); floor.position.y = -2; sc.add(floor);
  const out = pmrem.fromScene(sc, 0, 0.1, 1200).texture; world.group.add(dome); dome.position.copy(was); give('out', out, 0.85); cutter.capMat.envMap = out; cutter.capMat.envMapIntensity = 0.5;
  world.ground.material.envMap = world.soil.material.envMap = out; world.ground.material.envMapIntensity = world.soil.material.envMapIntensity = 0.5;
  const lamps = S.power; S.power = true; show(null, true); S.power = lamps; const seen = [world.sky.mesh, world.sun]; for (const o of seen) o.visible = false;
  for (const [k, at] of [['machine', [3.4, 2.2, 4.6]], ['rooms', [12, 1.7, 12]]]) {
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.05, 60, rt); cc.position.set(...at); scene.add(cc); give(k, null, 1);
    for (let i = 0; i < 2; i++) { cc.update(renderer, scene); give(k, pmrem.fromCubemap(rt.texture).texture, 1.25); }
    scene.remove(cc); rt.dispose();
  }
  for (const o of seen) o.visible = true;
}

// the power: on, or failed (after the experiment the only light is the day coming in at the cut sides)
function power(on) {
  KU.bakeGain.value = on ? 1 : 0.035; fill.intensity = on ? 0.75 : 0.6;
  for (const set of [...Object.values(SETS), ...Object.values(CUTS)]) for (const [k, m] of Object.entries(set)) { if (k.startsWith('glow') || k.startsWith('screen')) m.color.setScalar(on ? 1 : k.startsWith('glow') ? 0.035 : 0.05); if (m.userData.gain != null) m.envMapIntensity = m.userData.gain * (on || set === SETS.out || set === CUTS.out ? 1 : 0.16); }
}

// ── show: the machine picked, whole or cut, the roof on or off, on the ground or lifted out ──
const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); ghost.shadowSide = THREE.DoubleSide;
const OFF = new Set(['ceil', 'roof']);
function show(ball = S.after ? S.ball : null, roof = S.roof) {
  for (const [k, b] of Object.entries(machines)) { const on = k === S.machine; b.group.visible = on; for (const z of b.zones) z.group.visible = on; }
  // (what is under the floor shows only with the ball lifted out: on the ground, the floor and the earth cover it)
  for (const z of built.zones) if (z.id === 'under') z.group.visible = S.lift && !!ball;
  onTop.group.visible = S.top && roof; for (const z of onTop.zones) z.group.visible = onTop.group.visible;
  power(S.power);
  cutter.apply(ball, (id) => !roof && OFF.has(id));
  // (the roof off: not drawn, but it still keeps the sun out, so the rooms look as they do with it on)
  for (const M of cutter.meshes) if (OFF.has(M.z.id)) { M.own ||= [M.m.material, M.cm.material]; M.m.material = roof ? M.own[0] : ghost; M.cm.material = roof ? M.own[1] : ghost; if (M.m.name === 'glow' || M.m.name === 'glass' || M.m.name === 'decal') { if (!roof) M.m.visible = M.cm.visible = false; } }
  if (ball) { BALL.c.value.set(ball.x, ball.y, ball.z); BALL.r.value = ball.r; }
  world.set(!!ball, S.lift && !!ball);
  renderer.shadowMap.needsUpdate = true;
}

// ── the picture: straight to the screen, or (gaming) with the strips' bloom ──
let composer = null, sceneCalls = 0, sceneTris = 0;
function setup() {
  const L = LOOK[tier]; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, L.ratio));
  renderer.shadowMap.type = L.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  if (world.sun.shadow.mapSize.x !== L.shadow) { world.sun.shadow.mapSize.setScalar(L.shadow); world.sun.shadow.map?.dispose(); world.sun.shadow.map = null; }
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); renderer.shadowMap.needsUpdate = true;
  composer?.dispose(); composer = null;
  if (L.bloom) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    const rp = new RenderPass(scene, camera), was = rp.render.bind(rp); rp.render = (...a) => { renderer.info.reset(); was(...a); sceneCalls = renderer.info.render.calls; sceneTris = renderer.info.render.triangles; };
    composer.addPass(rp); composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.32, 2.2)); composer.addPass(new OutputPass());
  }
  resize();
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer?.setPixelRatio(renderer.getPixelRatio()); composer?.setSize(w, h); camera.aspect = w / h; lens(); }
let baseFov = 48;
function lens() { camera.fov = camera.aspect < 1 ? Math.min(82, baseFov * (baseFov > 55 ? 1.18 : 1.0)) : baseFov; const P = cam.pos, inside = P.y < 9 && Math.abs(P.x) < 24 && P.z > -26 && P.z < 24; camera.near = inside ? 0.05 : 0.4; camera.updateProjectionMatrix(); }
function draw() {
  lens(); camera.position.copy(cam.pos); camera.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ'); camera.updateMatrixWorld();
  world.sun.shadow.updateMatrices?.(world.sun); BALL.sun.value = world.sun.shadow.matrix;
  if (composer) composer.render(); else { renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, camera); sceneCalls = renderer.info.render.calls; sceneTris = renderer.info.render.triangles; }
}

// ── the camera and the views ──
const cam = { pos: new THREE.Vector3(27, 21, 30), yaw: 0, pitch: 0 };
const cutX = () => S.ball.x + radiusAt({ ...S.ball }, 1.5);
const VIEWS = {
  above: ['Above', 'The whole of it from high up, from the control room\'s side.', () => [[23, 17, 32], [0, 1, 0.5], S.after ? 34 : 50]],
  side: ['Level', 'From the ground outside, the control room\'s door ahead.', () => [[7.5, 1.7, 25], [0, 3.1, 0], 50]],
  machine: ['Machine', 'In the machine room.', () => [[3.1, 1.7, 5.3], [0, 3.2, 0], 74]],
  control: ['Window', 'In the control room, at the window onto the machine.', () => [[0.6, 1.65, 8.0], [0, 2.6, 0], 66]],
  door: ['Door', 'In the control room, looking out of its open door.', () => [[-0.35, 1.65, 8.0], [0.1, 1.5, 14], 66]],
  cut: ['Cut', 'The cut, close to: a wall sliced through, seen from outside the ball.', () => [[-14.6, 2.2, 9.6], [-10.6, 1.5, 6.2], 50]],
};
let view = 'above', CAM = null, walk = null;
function lookFrom(from, at) { cam.pos.set(...from); const d = [at[0] - from[0], at[1] - from[1], at[2] - from[2]]; cam.yaw = Math.atan2(-d[0], -d[2]); cam.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])); CAM?.lookFrom(from, at); }
function setView(v) {
  if (v === 'lift') { S.lift = true; S.after = true; show(); sync(); baseFov = 40; view = v; lookFrom([24, 3, 30], [0, 2.6, 0]); }
  else { const [, , f] = VIEWS[v] || VIEWS.above; let [from, at, fov] = f(); if (S.lift && v !== 'above') { S.lift = false; show(); sync(); } if (camera.aspect < 1 && fov < 60) from = from.map((q, i) => at[i] + (q - at[i]) * Math.min(2.6, 1.15 / camera.aspect)); baseFov = fov; view = v; lookFrom(from, at); }
  walk = null; syncWalk(); for (const b of $('views').children) b.classList.toggle('on', b.dataset.v === view);
}
for (const [k, [label, tip]] of Object.entries(VIEWS)) { const b = el('button', 'chip sub', label); b.dataset.v = k; b.title = tip; b.onclick = () => setView(k); $('views').append(b); }
{ const b = el('button', 'chip sub', 'Walk it'); b.dataset.v = 'walk'; b.title = 'Walk from the conference room round the hallway to the control room\'s window, then out of its door.'; b.onclick = () => startWalk(); $('views').append(b); }
const whenBtns = {};
for (const [k, label, tip] of [['before', 'Before the experiment', 'The whole building, as it stood.'], ['after', 'After', 'Only what was inside the ball, on the island\'s ground.']]) { const b = el('button', 'chip', label); b.title = tip; b.onclick = () => setWhen(k === 'after'); $('when').append(b); whenBtns[k] = b; }
function setWhen(after) { S.after = after; if (!after) S.lift = false; const w = walk; show(); if (w) w.t = Math.min(w.t, walkTimes(after).end); sync(); }

// ── the walk ──
function startWalk(t = 0) { walk = { t, on: true }; view = 'walk'; for (const b of $('views').children) b.classList.toggle('on', b.dataset.v === 'walk'); if (S.lift) { S.lift = false; show(); sync(); } baseFov = 66; poseWalk(); syncWalk(); }
function poseWalk() { const p = walkAt(walk.t, S.after); cam.pos.set(...p.pos); cam.yaw = p.yaw; cam.pitch = p.pitch; baseFov = 66; return p; }
canvas.addEventListener('pointerdown', () => { if (walk) { walk = null; syncWalk(); view = ''; for (const b of $('views').children) b.classList.remove('on'); } });

// ── the menus ──
const MENU = [
  { id: 'cut', label: 'The ball', title: 'The ball the wormhole cut: before or after, how big, where its middle is, the roof, lifting it out' },
  { id: 'machine', label: 'Machine', title: 'Three wormhole machines to pick from' }, { id: 'walk', label: 'Walk it', title: 'Walk through the lab at eye height' },
  { id: 'view', label: 'View', title: 'Doors, and how much the picture asks of the computer' }, { id: 'numbers', label: 'Numbers', title: 'What comes through, and what it costs to draw' },
];
const wins = {}, menus = studio ? null : makeMenus({ items: MENU, title: 'Wormhole', store: 'wormholelab.windows.v1', onOpen: (id, on) => { if (on) openWin(id); }, top: () => $('top').getBoundingClientRect().bottom });
function chipsRow(label, tip, choices, get, set) {
  const row = el('div', 'cw-slider'); row.title = tip; row.append(el('span', 'kl-label', label)); const box = el('div', 'cw-row'); row.append(box);
  const bs = choices.map(([v, text, t]) => { const b = el('button', 'chip', text); b.title = t || tip; b.onclick = () => { set(v); sync(); }; box.append(b); return [v, b]; });
  return { row, sync: () => { const v = get(); for (const [k, b] of bs) b.classList.toggle('on', k === v); } };
}
function slider(label, tip, lo, hi, step, get, set, say = (v) => v.toFixed(1) + ' m') {
  const row = el('div', 'cw-slider'); row.title = tip; const inp = el('input'), val = el('span', 'kl-val'); inp.type = 'range'; inp.min = lo; inp.max = hi; inp.step = step; inp.setAttribute('aria-label', label);
  inp.oninput = () => { set(+inp.value); val.textContent = say(+inp.value); }; row.append(el('span', 'kl-label', label), inp, val);
  return { row, sync: () => { const v = get(); if (document.activeElement !== inp || +inp.value !== v) inp.value = v; val.textContent = say(v); } };
}
let ballDue = false;                                     // (a slider being dragged: the cut is worked out once a frame at most)
const ballSet = (k) => (v) => { S.ball[k] = v; if (!S.after) { S.after = true; sync(); } ballDue = true; };
function openWin(id) {
  if (!wins[id]) {
    const body = menus.body(id), W = wins[id] = [], add = (...cs) => { const s = el('div', 'cw-sec'); for (const c of cs) { s.append(c.row || c); if (c.sync) W.push(c); } body.append(s); };
    if (id === 'cut') {
      add(chipsRow('When', 'Before the experiment the building is whole; after it only what was inside the ball is here.', [['b', 'Before'], ['a', 'After']], () => (S.after ? 'a' : 'b'), (v) => setWhen(v === 'a')));
      add(slider('Size', 'From the ball\'s middle to its edge.', 8, 17, 0.1, () => S.ball.r, ballSet('r')), slider('Side to side', 'The ball\'s middle, left or right of the machine.', -6, 6, 0.1, () => S.ball.x, ballSet('x')),
        slider('Front to back', 'The ball\'s middle, toward the conference room (less) or the control room\'s door (more).', -6, 6, 0.1, () => S.ball.z, ballSet('z')), slider('Height', 'How high the ball\'s middle is over the floor.', 0, 7, 0.1, () => S.ball.y, ballSet('y')),
        chipsRow('', 'Put the ball back as the plan has it.', [['r', 'As the plan has it']], () => null, () => { Object.assign(S.ball, PLAN.sphere); show(); }));
      add(chipsRow('Roof', 'Take the roof and ceilings off to look in.', [[true, 'On'], [false, 'Off']], () => S.roof, (v) => { S.roof = v; show(); }), chipsRow('On the roof', 'Air units, tanks, a stair hut and a mast on the roof, so the ball has more to cut up there.', [[false, 'Bare'], [true, 'Things on it']], () => S.top, (v) => { S.top = v; show(); }), chipsRow('Lift it out', 'The whole cut ball by itself, with the earth and pipes that came with it.', [[false, 'On the ground'], [true, 'Lifted out']], () => S.lift, (v) => { if (v) setView('lift'); else { S.lift = false; show(); } }));
    } else if (id === 'machine') add(chipsRow('Machine', 'Which machine stands in the middle.', Object.entries(MACHINES).map(([k, m]) => [k, k + ' · ' + m.name, m.about]), () => S.machine, (v) => { S.machine = v; show(); }), el('div', 'cw-note', Object.entries(MACHINES).map(([k, m]) => k + ': ' + m.about).join(' ')));
    else if (id === 'walk') { const go = chipsRow('Walk', 'From the conference room, round the hallway, to the control room\'s window, then out of its door.', [['go', 'Start'], ['hold', 'Hold / go on'], ['stop', 'Stop']], () => (walk ? (walk.on ? 'go' : 'hold') : null), (v) => { if (v === 'go') startWalk(); else if (v === 'hold' && walk) walk.on = !walk.on; else if (v === 'stop') { walk = null; sync(); } });
      add(go, slider('How far', 'Drag to go anywhere along the walk.', 0, 1, 0.002, () => (walk ? walk.t / walkTimes(S.after).end : 0), (v) => { if (!walk) startWalk(); walk.on = false; walk.t = v * walkTimes(S.after).end; }, (v) => Math.round(v * walkTimes(S.after).end) + ' s'), el('div', 'cw-note', 'Do it before and after: the way there is the same, and in the after the hallway is gone where the ball ended.')); }
    else if (id === 'view') add(chipsRow('Power', 'The lab\'s own lights: on, or out, as when the power fails.', [[true, 'On'], [false, 'Out']], () => S.power, (v) => { S.power = v; show(); }), chipsRow('Doors', 'They open as you come near, or stay open or shut.', [['auto', 'By themselves'], ['open', 'Open'], ['shut', 'Shut']], () => S.doors, (v) => { S.doors = v; }), chipsRow('Quality', 'How much the picture asks of the computer.', TIERS.map((t) => [t, t[0].toUpperCase() + t.slice(1)]), () => tier, (v) => { tier = v; saveTier(v); probes(); show(); setup(); }));
    else { const box = el('div', 'cw-sum'); add(box); W.push({ sync: () => { box.innerHTML = ''; for (const s of numbers()) box.append(el('div', '', s)); } }); }
  }
  for (const c of wins[id]) c.sync();
}
function numbers() {
  const st = cutter.stats, out = [`Ball: ${S.ball.r.toFixed(1)} m from middle to edge, its middle ${S.ball.y.toFixed(1)} m up`];
  for (const r of PLAN.rooms) out.push(`${r.name}: ${whole(S.ball, r, 0.2) ? 'whole' : Math.round(floorShare(S.ball, r, 40) * 100) + '% of its floor comes through'}`);
  out.push(`${sceneTris.toLocaleString()} triangles in ${sceneCalls} draws`); if (S.after) out.push(`${st.cut.toLocaleString()} parts cut, ${st.inside.toLocaleString()} whole, ${st.gone.toLocaleString()} left behind; worked out in ${st.ms.toFixed(0)} ms`);
  return out;
}
function sync() { whenBtns.before.classList.toggle('on', !S.after); whenBtns.after.classList.toggle('on', S.after); if (menus) for (const id in wins) if (menus.isOpen(id)) for (const c of wins[id]) c.sync(); }
function syncWalk() { if (menus && wins.walk && menus.isOpen('walk')) for (const c of wins.walk) c.sync(); }

const RAY = new THREE.Raycaster();
function pickAt(cx, cy, ray) {
  RAY.set(new THREE.Vector3(...ray.o), new THREE.Vector3(...ray.d)); const list = []; for (const M of cutter.meshes) if (M.z.group.visible && (S.roof || !OFF.has(M.z.id))) { if (M.m.visible) list.push(M.m); if (M.cm.visible) list.push(M.cm); }
  const b = S.ball, h = RAY.intersectObjects(list, false).find((q) => !S.after || q.point.distanceTo(new THREE.Vector3(b.x, b.y, b.z)) <= b.r); if (h) return h.point.toArray();
  return ray.d[1] < -1e-3 ? [0, 1, 2].map((i) => ray.o[i] - ray.d[i] * ray.o[1] / ray.d[1]) : null;
}
CAM = makeCamera({ canvas, cam, axes: 'three', fov: () => camera.fov * Math.PI / 180, ground: () => (S.lift ? null : 0), pick: null, clear: 0.12, near: 0.5, far: 140, reach: () => (baseFov > 55 ? 3 : 34), speed: () => (baseFov > 55 ? 2.4 : 9), store: 'wormholelab.camera', menus, hint: $('hint'), fly: { fast: 3, wheel: 0.01, pinch: 0.03, slide: 0.02 } });
canvas.addEventListener('dblclick', (e) => { if (CAM.mode === 'orbit') { const p = pickAt(e.clientX, e.clientY, CAM.ray(e.clientX, e.clientY)); if (p) CAM.aim(p); } });

// ── each frame ──
const status = $('status'); let last = performance.now(), shown = 0, frames = 0, fps = 0; const held = Q.has('hold');
function step(dt) {
  if (ballDue) { ballDue = false; show(); }
  if (walk && walk.on) { walk.t += dt; const T = walkTimes(S.after); if (walk.t >= T.end) { walk.t = T.end; walk.on = false; } }
  if (walk) poseWalk(); else CAM.update(dt);
  KU.time.value += dt; world.sky.update({ position: cam.pos }, dt);
  if (updateDoors(built.doors, cam.pos, dt, S.doors)) renderer.shadowMap.needsUpdate = true;
}
function frame(now) {
  requestAnimationFrame(frame); if (held) return;
  const dt = Math.min(0.1, (now - last) / 1000); last = now; frames++; step(dt); draw();
  if (now - shown > 500) { fps = frames * 1000 / (now - shown); frames = 0; shown = now; status.textContent = (walk ? walkAt(walk.t, S.after).stage + ' · ' : '') + `${S.after ? 'after' : 'before'} · machine ${S.machine} · ${fps.toFixed(0)} fps`; if (menus && menus.isOpen('numbers')) for (const c of wins.numbers || []) c.sync(); if (walk) syncWalk(); }
}
probes(); show(); setup(); addEventListener('resize', resize);
const v0 = Q.get('view'); if (v0 === 'walk') startWalk(num('t', 0)); else setView(v0 === 'lift' || VIEWS[v0] ? v0 : 'above');
// (a first visit: on a wide screen the ball's window open, on a phone the menu shrunk to its bar)
{ let fresh = true; try { fresh = !sessionStorage.getItem('wormholelab.windows.v1'); } catch (_) { /* not kept */ } if (menus && fresh) requestAnimationFrame(() => { if (phone) menus.minimise(true); else if (innerWidth > 1000) menus.open('cut', true); }); }
sync(); draw(); $('loading').remove(); requestAnimationFrame(frame);

// (the pictures' and tests' hook)
window.__wh = { S, cam, camera, renderer, scene, world, built, machines, cutter, THREE, show, setView, setWhen, startWalk, lookFrom, walkTimes, sync, numbers, setDoors: (t) => { setDoors(built.doors, t); renderer.shadowMap.needsUpdate = true; },
  get walk() { return walk; }, set walk(w) { walk = w; }, step, draw, fov: (f) => { baseFov = f; }, tier: (t) => { tier = t; probes(); show(); setup(); }, get tierNow() { return tier; }, why: pick.why, info: () => ({ calls: sceneCalls, tris: sceneTris, ...cutter.stats, bake: all.map((b) => b.stats.bake), problems: all.flatMap((b) => b.stats.problems) }),
  bake: async () => { const b = await packBake(all.flatMap((q) => q.zones).map((z) => ({ id: z.id, meshes: Object.fromEntries(['solid', 'floor', 'decal'].filter((k) => z.merged[k]).map((k) => [k, z.merged[k]])) })), { lab: 'wormhole' }); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }, ready: true };
// ---- hover tips: every control's description shows as soon as the pointer rests on it (the browser's own tooltip only
// appears after holding still for a second or two, so it went unseen); on a touch screen, tapping a control's name shows it
{
  const tip = el('div', 'el-tip'); document.body.append(tip);
  let shown = null, timer = 0;
  const textOf = (t) => t.dataset.tip || '';
  const place = (x, y) => {
    const r = tip.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    let left = x + 14, top = y + 16;
    if (left + r.width > W - 8) left = Math.max(8, x - r.width - 10);
    if (top + r.height > H - 8) top = Math.max(8, y - r.height - 12);
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  };
  const show = (t, x, y) => { const s = textOf(t); if (!s) return; tip.textContent = s; tip.classList.add('on'); shown = t; place(x, y); };
  const hide = () => { clearTimeout(timer); tip.classList.remove('on'); shown = null; };
  // move each title into data-tip once, so the slow browser tooltip does not appear on top of ours
  const adopt = (root) => root.querySelectorAll('[title]').forEach((n) => { if (n.title) { n.dataset.tip = n.title; n.removeAttribute('title'); } });
  adopt(document); new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.title) { n.dataset.tip = n.title; n.removeAttribute('title'); } adopt(n); } })))
    .observe(document.body, { childList: true, subtree: true });
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const t = e.target.closest && e.target.closest('[data-tip]'); if (t === shown) return;
    clearTimeout(timer); if (!t) { hide(); return; }
    timer = setTimeout(() => show(t, e.clientX, e.clientY), 250);
  });
  document.addEventListener('pointermove', (e) => { if (shown && e.pointerType !== 'touch') place(e.clientX, e.clientY); });
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') { hide(); return; }
    const lab = e.target.closest && e.target.closest('.kl-label'); const t = lab && lab.closest('[data-tip]');
    if (t && t !== shown) show(t, e.clientX, e.clientY); else hide();
  });
}
