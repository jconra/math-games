// THE WORMHOLE LAB (a shared tool for the dinosaur game, not part of either game): a futuristic research lab, made from
// Pi Nebula's station kit to the floor plan the game's maker picked (plan.js, building.js), and the wormhole's perfect
// ball cut out of it in the shader (cut.js). Before the experiment: the whole building. After: only what was inside the
// ball, standing on the island's grass (world.js), its power out: dark but for the day coming in where the ball opened it
// (daylight.js). One walk through it at eye height tells it all: from the conference room round the hallway to the control
// room's window, where the experiment happens, and out of the door into the open. Kept light for phones: lighter shapes
// (lean.js), and only the rooms that can be seen drawn (see.js). THE LAB ITSELF IS ONE PIECE, lab.js, the very one a game loads;
// this file is only what is this page's own: its views, windows and sliders, the filmed walk, orbit and fly.
//   ?when=before|after  ?view=above|side|control|door|machine|cut|fab|table|lift|lobby|front|walk  ?r= ?x= ?y= ?z= (the ball)
//   ?roof=0  ?lights=1 (the lab's lights on after the experiment, to look around)  ?q=potato|normal|gaming
//   ?bake=live, or ?bake=fab,conf (work the light out, of all or of those rooms, instead of loading it)  ?studio (no menus)
// Each room's own things, parts and view button are in its file, rooms/*.js; how to add to one, and how the saved light is
// remade: README.md.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { packBake } from '../../pi-nebula/kit/bakefile.js';
import { makeLab, lid, EXPOSURE } from './lab.js?v=12';
import { MODEL_MATS } from './models.js?v=2';
import { PLAN, FLASH, walkAt, walkTimes, flashAt, radiusAt, floorShare, whole } from './plan.js?v=5';
import { ROOMS } from './rooms/index.js?v=10';
import { LIGHTS, lightOf } from './light.js?v=4';
import { setTier } from './dials.js?v=3';
import { CHARGE } from './charge.js?v=4';
import { chooseTier, saveTier, TIERS } from './quality.js?v=1';
import { makeMenus } from './windows.js?v=2';
import { makeCamera } from './orbit.js?v=1';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const studio = Q.has('studio'); if (studio) document.body.classList.add('studio');
const canvas = $('c');
// (a control's description: `title` until the hover tips at the end of this file take it over, then theirs)
const describe = (e, text) => { if (e.dataset.tip != null) e.dataset.tip = text; else e.title = text; };

// ── what is on show ──
const num = (k, d) => (Q.get(k) != null && isFinite(+Q.get(k)) ? +Q.get(k) : d);
const S = { after: Q.get('when') !== 'before', roof: Q.get('roof') !== '0', lights: Q.get('lights') === '1', lift: false, doors: 'auto',
  ball: { r: num('r', PLAN.sphere.r), x: num('x', PLAN.sphere.x), y: num('y', PLAN.sphere.y), z: num('z', PLAN.sphere.z) } };

// ── the renderer and its tiers ──
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!navigator.webdriver });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = EXPOSURE;
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false;
// (what each quality costs of the picture itself; what it costs of the lab is its dials: dials.js)
const LOOK = { potato: { ratio: 1, soft: false, bloom: false }, normal: { ratio: 1.5, soft: true, bloom: false }, gaming: { ratio: 2, soft: true, bloom: true } };
let pick = chooseTier(renderer), tier = pick.tier;
renderer.shadowMap.type = LOOK[tier].soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1500);

// ── the lab (lab.js), told what is on show by this page's S ──
const baking = Q.get('bake') === 'live' ? LIGHTS : (Q.get('bake') || '').split(',').filter((id) => LIGHTS.includes(id));
const lab = await makeLab({ renderer, scene, tier, state: S, baking, bakeOpts: baking.length ? { voxel: num('voxel', 0.08), rays: num('rays', 28) } : null });
const { world, built, plan, cutter, show } = lab;

// ── the picture: straight to the screen, or (gaming) with the strips' bloom ──
let composer = null, sceneCalls = 0, sceneTris = 0;
function setup() {
  const L = LOOK[tier]; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, L.ratio));
  renderer.shadowMap.type = L.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); lab.shadowsDue();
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
  lab.look(camera, Q.has('all')); paint();
}
function paint() {
  if (composer) composer.render(); else { renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, camera); sceneCalls = renderer.info.render.calls; sceneTris = renderer.info.render.triangles; }
}

// ── the camera and the views ──
const cam = { pos: new THREE.Vector3(27, 21, 30), yaw: 0, pitch: 0 };
const cutX = () => S.ball.x + radiusAt({ ...S.ball }, 1.5);
// (each room's own are in its file)
function viewsOf(ids) { return Object.fromEntries(ids.flatMap((id) => Object.entries(ROOMS[id].views || {})).map(([k, v]) => [k, [v.label, v.tip, () => v.from(S.after)]])); }
const VIEWS = {
  above: ['Above', 'The whole of it from high up, from the control room\'s side.', () => [[23, 17, 32], [0, 1, 0.5], S.after ? 34 : 50]],
  // (before the experiment far enough off to see the whole building, not the blank wall of its near side)
  side: ['Level', 'From the ground outside, the control room\'s side ahead.', () => (S.after ? [[7.5, 1.7, 25], [0, 3.1, 0], 50] : [[30, 1.7, 44], [0, 3.6, 0], 50])],
  ...viewsOf(['machine', 'control']),
  cut: ['Cut', 'The cut, close to: walls sliced through, seen from outside the ball.', () => [[10.9, 1.7, 11.4], [7.4, 1.6, 8.4], 46]],
  ...viewsOf(Object.keys(ROOMS).filter((id) => id !== 'machine' && id !== 'control')),
};
let view = 'above', CAM = null, walk = null, afoot = false, walkBtn = null;
const WALK_TIP = 'From the conference room round the hallway to the control room\'s window; the experiment, seen from there; then out of the door. Drag the picture to stop and look round from where you stand.';
function lookFrom(from, at) { cam.pos.set(...from); const d = [at[0] - from[0], at[1] - from[1], at[2] - from[2]]; cam.yaw = Math.atan2(-d[0], -d[2]); cam.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])); CAM?.lookFrom(from, at); }
function setView(v) {
  walk = null; onFoot(false);
  if (v === 'lift') { S.lift = true; S.after = true; show(); sync(); baseFov = 40; view = v; lookFrom([24, 3, 30], [0, 2.6, 0]); }
  else { const [, , f] = VIEWS[v] || VIEWS.above; let [from, at, fov] = f(); if (S.lift && v !== 'above') { S.lift = false; show(); sync(); } if (camera.aspect < 1 && fov < 60) from = from.map((q, i) => at[i] + (q - at[i]) * Math.min(2.6, 1.15 / camera.aspect)); baseFov = fov; view = v; lookFrom(from, at); }
  syncWalk(); for (const b of $('views').children) b.classList.toggle('on', b.dataset.v === view);
}
for (const [k, [label, tip]] of Object.entries(VIEWS)) { const b = el('button', 'chip sub', label); b.dataset.v = k; b.title = tip; b.onclick = () => setView(k); $('views').append(b); }
{ const b = el('button', 'chip sub', 'Walk it'); b.dataset.v = 'walk'; b.title = WALK_TIP; b.onclick = () => (resting() ? goOn() : startWalk()); $('views').append(b); walkBtn = b; }
// (a phone, or a narrow window: the views folded behind one button, so that the strip leaves the picture room)
{ const b = el('button', 'chip sub sl-more', 'Look from'); b.title = 'Show or hide the ready-made views and the walk.'; b.setAttribute('aria-expanded', 'false'); const fold = (open) => { $('top').classList.toggle('open', open); b.setAttribute('aria-expanded', String(open)); };
  b.onclick = () => fold(!$('top').classList.contains('open')); $('views').addEventListener('click', () => fold(false)); $('views').before(b); }
const whenBtns = {};
for (const [k, label, tip] of [['before', 'Before', 'Before the experiment: the whole building, as it stood.'], ['after', 'After', 'After the experiment: only what was inside the ball, on the island\'s ground.']]) { const b = el('button', 'chip', label); b.title = tip; b.onclick = () => setWhen(k === 'after'); $('when').append(b); whenBtns[k] = b; }
// (pressed in the middle of the walk: it stops there, to see that place before or after; going on puts the walk's own time back)
function setWhen(after) { S.after = after; if (!after) S.lift = false; if (walk) { walk.on = false; walk.other = true; } show(); sync(); }

// ── the walk: one, from before the experiment to after it (plan.js) ──
// (it starts with the lights as the experiment leaves them: a lab still lit from looking around would not go dark)
function startWalk(t = 0) { walk = { t, on: true }; head.yaw = head.pitch = 0; view = 'walk'; for (const b of $('views').children) b.classList.toggle('on', b.dataset.v === 'walk'); if (S.lift || S.lights) { S.lift = S.lights = false; show(); } onFoot(true); poseWalk(); sync(); syncWalk(); }
// head: how far the head is turned from the walk's own way of looking; back: going on, it comes round again in this many seconds
const head = { yaw: 0, pitch: 0, from: null, t: 0 }, BACK = 1.2;
function poseWalk() {
  const p = walkAt(walk.t); cam.pos.set(...p.pos); cam.yaw = p.yaw + head.yaw; cam.pitch = Math.max(-1.4, Math.min(1.4, p.pitch + head.pitch)); baseFov = 66;
  if (!walk.other && p.after !== S.after) { S.after = p.after; show(); sync(); } return p;
}
const resting = () => !!walk && !walk.on && walk.t < walkTimes().end;
function goOn() { if (!resting()) return; walk.on = true; walk.other = false; head.yaw = Math.atan2(Math.sin(head.yaw), Math.cos(head.yaw)); head.from = [head.yaw, head.pitch]; head.t = 0; syncWalk(); }
function rest() { if (walk) walk.on = false; head.from = null; syncWalk(); }
function walkOn(dt) {
  const T = walkTimes(); walk.t += dt; if (walk.t >= T.end) { walk.t = T.end; walk.on = false; syncWalk(); }
  if (head.from) { head.t = Math.min(1, head.t + dt / BACK); const k = 1 - head.t * head.t * (3 - 2 * head.t); head.yaw = head.from[0] * k; head.pitch = head.from[1] * k; if (head.t === 1) head.from = null; }
}
// the flash that hides the change: over the picture, under the menus
const flash = el('div', 'sl-flash'); let white = 0; $('c').after(flash);
function flashTo(v) { if (v === white) return; white = v; flash.style.opacity = v; flash.style.display = v ? 'block' : 'none'; }
// ON FOOT: from the walk's start until a view, Orbit or Fly is chosen, walking or standing, the eye stays where the walker is and
// a drag turns the head (it stops the walk first); none of it reaches the orbit camera, which would swing the eye away
const hintNow = () => (walk && walk.on ? 'Drag to stop and look round from where you stand' : `Drag to look round · ${resting() ? 'Go on walks on' : 'Walk it starts the walk'} · Orbit, Fly or a view leaves it`);
function onFoot(on) { if (afoot === on) return; afoot = on; document.body.classList.toggle('afoot', on); if (!on) CAM?.setMode(CAM.mode); }
{ let g = null; const mine = (f) => (e) => { if (!afoot) return; e.stopImmediatePropagation(); f(e); }, on = (k, f, o = true) => canvas.addEventListener(k, mine(f), o);
  on('pointerdown', (e) => { if (g) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* a synthetic pointer */ } });
  on('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; g.far += Math.abs(dx) + Math.abs(dy); g.x = e.clientX; g.y = e.clientY; if (g.far < 5) return;      // (a tap is not a drag)
    if (!walk || walk.on) rest(); const k = 0.0045, was = cam.pitch; cam.yaw -= dx * k; cam.pitch = Math.max(-1.4, Math.min(1.4, was - dy * k)); head.yaw -= dx * k; head.pitch += cam.pitch - was;
  });
  const up = (e) => { if (g && e.pointerId === g.id) g = null; }; on('pointerup', up); on('pointercancel', up); on('dblclick', () => {}); on('wheel', (e) => e.preventDefault(), { capture: true, passive: false }); }

// ── the menus ──
const MENU = [
  { id: 'cut', label: 'The ball', title: 'The ball the wormhole cut: before or after, how big, where its middle is, the lights, the roof, lifting it out' },
  { id: 'walk', label: 'Walk it', title: 'Walk through the lab at eye height, stop and look round' },
  { id: 'view', label: 'View', title: 'Doors, and how much the picture asks of the computer' }, { id: 'numbers', label: 'Numbers', title: 'How much of each room came through, and how much there is to draw' },
];
const wins = {}, menus = studio ? null : makeMenus({ items: MENU, title: 'Wormhole', store: 'wormholelab.windows.v2', onOpen: (id, on) => { if (on) openWin(id); }, strip: () => $('top') });
// off(value): why a choice can do nothing just now (it is greyed, and its description says so), or null
function chipsRow(label, tip, choices, get, set, off = () => null) {
  const row = el('div', 'cw-slider'); row.title = tip; row.append(el('span', 'kl-label', label)); const box = el('div', 'cw-row'); row.append(box);
  const bs = choices.map(([v, text, t]) => { const b = el('button', 'chip', text); b.title = t || tip; b.onclick = () => { if (off(v)) return; set(v); sync(); }; box.append(b); return [v, b, t || tip]; });
  return { row, sync: () => { const v = get(); let all = null; for (const [k, b, t] of bs) { const why = off(k); all = all !== '' && why ? why : ''; b.classList.toggle('on', k === v); b.classList.toggle('off', !!why); b.setAttribute('aria-disabled', String(!!why)); describe(b, why || t); } describe(row, all || tip); } };
}
// where along the walk a share of it is, in words
const placeAt = (v) => { const s = walkAt(v * walkTimes().end).stage; return `${s[0].toUpperCase() + s.slice(1)}, ${Math.round(v * 100)}% of the way`; };
function slider(label, tip, lo, hi, step, get, set, say = (v) => v.toFixed(1) + ' m', cls = '') {
  const row = el('div', 'cw-slider'); row.title = tip; const inp = el('input'), val = el('span', 'kl-val ' + cls); inp.type = 'range'; inp.min = lo; inp.max = hi; inp.step = step; inp.setAttribute('aria-label', label);
  inp.oninput = () => { set(+inp.value); val.textContent = say(+inp.value); }; row.append(el('span', 'kl-label', label), inp, val);
  return { row, sync: () => { const v = get(); if (document.activeElement !== inp || +inp.value !== v) inp.value = v; val.textContent = say(v); } };
}
let ballDue = false;                                     // (a slider being dragged: the cut is worked out once a frame at most)
const ballSet = (k) => (v) => { S.ball[k] = v; if (!S.after) { S.after = true; if (walk) { walk.on = false; walk.other = true; } sync(); } ballDue = true; };
function openWin(id) {
  if (!wins[id]) {
    const body = menus.body(id), W = wins[id] = [], add = (...cs) => { const s = el('div', 'cw-sec'); for (const c of cs) { s.append(c.row || c); if (c.sync) W.push(c); } body.append(s); };
    if (id === 'cut') {
      add(chipsRow('When', 'Before the experiment the building is whole; after it only what was inside the ball is here.', [['b', 'Before'], ['a', 'After']], () => (S.after ? 'a' : 'b'), (v) => setWhen(v === 'a')),
        chipsRow('Lights', 'The power fails in the experiment, so after it the lab is dark. Lights on, to look around.', [[false, 'Out'], [true, 'On (to look around)']], () => !S.after || S.lights, (v) => { S.lights = v; show(); }, () => (S.after ? null : 'Before the experiment the power is on, so the lights are always on. Choose After to use this.')));
      add(slider('Size', 'From the ball\'s middle to its edge.', 8, 17, 0.1, () => S.ball.r, ballSet('r')), slider('Side to side', 'The ball\'s middle, left or right of the machine.', -6, 6, 0.1, () => S.ball.x, ballSet('x')),
        slider('Front to back', 'The ball\'s middle, toward the conference room (less) or the control room\'s door (more).', -6, 6, 0.1, () => S.ball.z, ballSet('z')), slider('Height', 'How high the ball\'s middle is over the floor.', 0, 7, 0.1, () => S.ball.y, ballSet('y')),
        chipsRow('', 'Put the ball back as the plan has it.', [['r', 'As the plan has it']], () => null, () => { Object.assign(S.ball, PLAN.sphere); show(); }));
      add(chipsRow('Roof', 'Take the roof and ceilings off to look in.', [[true, 'On'], [false, 'Off']], () => S.roof, (v) => { S.roof = v; show(); }), chipsRow('Lift it out', 'The whole cut ball by itself, with the earth and pipes that came with it.', [[false, 'On the ground'], [true, 'Lifted out']], () => S.lift, (v) => { if (v) setView('lift'); else { S.lift = false; show(); } }));
    }
    else if (id === 'walk') {
      const go = chipsRow('Walk', WALK_TIP, [['go', 'Start', 'From the beginning, in the conference room, before the experiment.'], ['hold', 'Hold / go on', 'Stand still, or walk on. While you stand, drag the picture to look round from there.'], ['stop', 'Stop', 'End the walk and stay where you are: drag the picture to look round. A view, Orbit or Fly takes you away.']], () => (walk ? (walk.on ? 'go' : 'hold') : null),
        (v) => { if (v === 'go') startWalk(); else if (v === 'hold' && walk) { if (walk.on) rest(); else goOn(); } else if (v === 'stop') { walk = null; syncWalk(); } }, (v) => (v === 'go' || walk ? null : 'Nobody is walking: press Start first.'));
      add(go, slider('How far', 'Drag to go anywhere along the walk.', 0, 1, 0.002, () => (walk ? walk.t / walkTimes().end : 0), (v) => { if (!walk) startWalk(); rest(); walk.other = false; head.yaw = head.pitch = 0; walk.t = v * walkTimes().end; }, placeAt, 'kl-place'),
        el('div', 'cw-note', 'One walk, from before the experiment to after it: it happens while you stand at the window. Drag the picture at any time to stop and look round from where you stand.')); }
    else if (id === 'view') add(chipsRow('Doors', 'They open as you come near, or stay open or shut.', [['auto', 'By themselves'], ['open', 'Open'], ['shut', 'Shut']], () => S.doors, (v) => { S.doors = v; }), chipsRow('Quality', 'How much the picture asks of the computer.', TIERS.map((t) => [t, t[0].toUpperCase() + t.slice(1)]), () => tier, (v) => { tier = v; saveTier(v); setTier(v); show(); setup(); }));
    else { const box = el('div', 'cw-sum'); add(box); W.push({ sync: () => { box.innerHTML = ''; for (const s of numbers()) box.append(el('div', '', s)); } }); }
  }
  for (const c of wins[id]) c.sync();
}
function numbers() {
  const st = cutter.stats, n = (v) => v.toLocaleString('en'), out = [`The ball is ${(S.ball.r * 2).toFixed(1)} m across. ${S.after ? 'What it kept of each floor:' : 'What it will keep of each floor:'}`];
  for (const r of PLAN.rooms) { const k = Math.round(floorShare(S.ball, r, 40) * 100); out.push(`${r.name}: ${whole(S.ball, r, 0.2) ? 'the whole room' : k ? k + '%' : 'nothing'}`); }
  if (S.after) out.push(`Of the building's ${n(st.cut + st.inside + st.gone)} parts, ${n(st.inside)} came through whole, ${n(st.cut)} were cut and ${n(st.gone)} were left behind.`);
  out.push(`This picture is drawn from ${n(sceneTris)} small triangles.`);
  return out;
}
function sync() { whenBtns.before.classList.toggle('on', !S.after); whenBtns.after.classList.toggle('on', S.after); if (menus) for (const id in wins) if (menus.isOpen(id)) for (const c of wins[id]) c.sync(); }
function syncWalk() {
  if (afoot) $('hint').textContent = hintNow();
  if (walkBtn) { const text = resting() ? 'Go on' : 'Walk it'; if (walkBtn.textContent !== text) { walkBtn.textContent = text; describe(walkBtn, resting() ? 'Walk on from where you stopped. To begin again: Start, in the Walk it window.' : WALK_TIP); } }
  if (menus && wins.walk && menus.isOpen('walk')) for (const c of wins.walk) c.sync();
}

const RAY = new THREE.Raycaster();
function pickAt(cx, cy, ray) {
  RAY.set(new THREE.Vector3(...ray.o), new THREE.Vector3(...ray.d)); const list = []; for (const M of cutter.meshes) if (M.z.group.visible && (S.roof || !lid(M.z.id))) { if (M.m.visible) list.push(M.m); if (M.cm.visible) list.push(M.cm); }
  const b = S.ball, h = RAY.intersectObjects(list, false).find((q) => !S.after || q.point.distanceTo(new THREE.Vector3(b.x, b.y, b.z)) <= b.r); if (h) return h.point.toArray();
  return ray.d[1] < -1e-3 ? [0, 1, 2].map((i) => ray.o[i] - ray.d[i] * ray.o[1] / ray.d[1]) : null;
}
CAM = makeCamera({ canvas, cam, axes: 'three', fov: () => camera.fov * Math.PI / 180, ground: () => (S.lift ? null : 0), pick: null, clear: 0.12, near: 0.5, far: 140, reach: () => (baseFov > 55 ? 3 : 34), speed: () => (baseFov > 55 ? 2.4 : 9), store: 'wormholelab.camera', menus, hint: $('hint'), fly: { fast: 3, wheel: 0.01, pinch: 0.03, slide: 0.02 } });
menus?.master.addEventListener('click', (e) => { if (afoot && e.target.closest('.cm-cam button')) { walk = null; view = ''; walkBtn.classList.remove('on'); onFoot(false); syncWalk(); } });
canvas.addEventListener('dblclick', (e) => { if (CAM.mode === 'orbit') { const p = pickAt(e.clientX, e.clientY, CAM.ray(e.clientX, e.clientY)); if (p) CAM.aim(p); } });

// ── each frame ──
// (where the hint line has no room, wormhole.css: the status line says how to look round)
const noHint = matchMedia('(pointer: coarse), (max-width: 899px)'), status = $('status'); let last = performance.now(), shown = 0, frames = 0, fps = 0; const held = Q.has('hold');
function step(dt) {
  if (ballDue) { ballDue = false; show(); }
  if (walk && walk.on) walkOn(dt);
  if (walk) poseWalk(); else if (!afoot) CAM.update(dt);
  flashTo(walk && walk.on ? flashAt(walk.t) : 0);
  // (the walk stands at the window while the machine charges, and is there for the flash: charge.js)
  { const left = walk && walk.on && !S.after ? walkTimes().swap - FLASH.up - walk.t : null; lab.charge(left != null && left < CHARGE.secs + CHARGE.spin ? Math.max(0, left) : null); }
  lab.clock(dt, cam.pos); lab.moveDoors([cam.pos], dt, S.doors);
}
function frame(now) {
  requestAnimationFrame(frame); if (held) return;
  const dt = Math.min(0.1, (now - last) / 1000); last = now; frames++; step(dt); draw();
  if (now - shown > 500) { fps = frames * 1000 / (now - shown); frames = 0; shown = now; status.textContent = (walk ? walkAt(walk.t).stage + ' · ' : '') + (afoot && !walk?.on && noHint.matches ? 'drag to look round' : `${S.after ? 'after' : 'before'} · ${fps.toFixed(0)} fps`); if (menus && menus.isOpen('numbers')) for (const c of wins.numbers || []) c.sync(); if (walk) syncWalk(); }
}
setup(); warm(); addEventListener('resize', resize);
// (every room drawn once behind the loading notice, whole and cut, so that none has to be sent to the graphics card, nor any
// material made ready, in the middle of a walk; to the page itself, since a material is made ready for where it is drawn)
function warm() { camera.position.set(0, 30, 40); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); lab.warm(paint); }
const v0 = Q.get('view'); if (v0 === 'walk') startWalk(num('t', 0)); else setView(v0 === 'lift' || VIEWS[v0] ? v0 : 'above');
// (a first visit: on a wide screen the ball's window open, on a phone the menu shrunk to its bar)
{ let fresh = true; try { fresh = !sessionStorage.getItem('wormholelab.windows.v2'); } catch (_) { /* not kept */ } if (menus && fresh) requestAnimationFrame(() => { if (phone) menus.minimise(true); else if (innerWidth > 1000) menus.open('cut', true); }); }
sync(); draw(); $('loading').remove(); requestAnimationFrame(frame);

// (the pictures' and tests' hook)
window.__wh = { S, lab, cam, camera, renderer, scene, world, built, plan, cutter, look: () => lab.look(camera, Q.has('all')), get drawn() { return lab.drawn; }, shadowsDue: () => lab.shadowsDue(), THREE, show, setView, setWhen, startWalk, lookFrom, walkTimes, sync, numbers, setDoors: (t) => lab.setDoors(t),
  get walk() { return walk; }, set walk(w) { walk = w; }, get afoot() { return afoot; }, get white() { return white; }, goOn, step, draw, fov: (f) => { baseFov = f; }, tier: (t) => { tier = t; setTier(t); show(); setup(); }, get tierNow() { return tier; }, why: pick.why, info: () => ({ calls: sceneCalls, tris: sceneTris, ...cutter.stats, bake: [built.stats.bake], problems: built.stats.problems }),
  bake: async (file) => { const b = await packBake(built.zones.filter((z) => lightOf(z.id) === file).map((z) => ({ id: z.id, meshes: Object.fromEntries(['solid', 'floor', 'decal', ...MODEL_MATS].filter((k) => z.merged[k]).map((k) => [k, z.merged[k]])) })), { lab: 'wormhole', room: file }); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); },
  // (the conference room as seen from one seat, for a start that shows it before the lab is made: oneroom.js; whole: from anywhere in it)
  room: async (whole = false) => { const [P, R] = await Promise.all([import('./packroom.js?v=2'), import('./roomfile.js?v=2')]), { eye, at } = R.SEAT, l = Math.hypot(...eye.map((v, i) => at[i] - v)), b = await P.packRoom({ THREE, renderer, built, env: lab.sets.rooms.solid.envMap, zones: R.ZONES, eye, look: eye.map((v, i) => (at[i] - v) / l), sway: whole ? 99 : undefined, info: { room: 'conf', whole } }); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }, ready: true };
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
    // (a greyed choice says why when it is tapped)
    const lab = e.target.closest && e.target.closest('.kl-label, [aria-disabled="true"]'); const t = lab && lab.closest('[data-tip]');
    if (t && t !== shown) show(t, e.clientX, e.clientY); else hide();
  });
}
