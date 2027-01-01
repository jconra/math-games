// THE ISLAND ON ITS OWN (Mathozoic Island, slice 1): island.js in a bare page, as a game would have it: the page's own renderer, scene, camera
// and sun, a clearing cut where the lab lands, and a walk along the ground at eye height that stops at trunks and animals.
//   arrows or WASD: walk and turn; Shift: run; drag: look about; V: from behind a plain figure, or from its eyes
//   E, or a tap on the picture: gather what stands in front of him (slice 2), then what is left of it is taken away; T, or its button: the
//   island's days go by fast, to see it come back; K: kept and loaded again (the browser's own storage), as a game would keep it
//   ?q=potato|normal|gaming  ?hour=8  ?place=0, 1, 2 ... (clearing.js LANDING): he stands before the lab's door as a game has it, the herd in sight and a few families about (firstsight.js; ?around=0 the herd alone)  ?clearing=0 none  ?behind=1  ?ring=1 the clearing's edge drawn
//   the Fence window lays a line by clicks and builds it (tryfence.js); G: the gate before him; Walk, Orbit and Fly at the foot of the menu
//   the Loose things window: how thick the stones, sticks and vines on the ground lie, the glint on them, what is within reach (tryloose.js); E takes the one before him. ?loose=0 none, ?glint=1
//   ?quick=1 loads all at once  ?worker=0 and window.TRY for the rigs
import * as THREE from 'three';
import { makeIsland, prepare, setScene, LANDING } from './island.js?v=34';
import { chooseTier } from './quality.js?v=1';
import { things, step, inside as into } from './walk.js?v=6';
import { makeFenceLab } from './tryfence.js?v=9';          // (slice 3: a fence laid, built and walked round; its windows and its camera)
import { makeLooseLab } from './tryloose.js?v=6';          // (slice 4: the window for what lies loose on the ground)
import { makeTameLab } from './trytame.js?v=13';            // (slice 5: a plant eater fed until it trusts him: ?tame=1, or its window)
const Q = new URLSearchParams(location.search), canvas = document.getElementById('c'), line = document.getElementById('line'), EYE = 1.65, R = 12.5;
// what a page does before anything is drawn: the haze into three.js, and the scene's haze and lights
prepare(THREE);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: navigator.webdriver === true }), tier = Q.get('q') || chooseTier(renderer).tier;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = tier !== 'potato'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 40000), lights = setScene(scene, { shadows: renderer.shadowMap.enabled, size: tier === 'gaming' ? 2048 : 1024 });
let sharp = 1; const fit = () => { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, sharp)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', fit); fit();

// ---- a plain box turning, on the screen while the island loads (its worst frames are the loading's: TRY.loading; TRY.first: the island's own first) ----
const wait = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x8fb3a0 })), lamp = new THREE.PointLight(0xffffff, 12); scene.add(wait, lamp);
wait.position.set(0, -500, 0); lamp.position.set(2, -498, 3);
let isle = null, lab = null, tame = null, inside = false, last = performance.now(), share = 0; const loading = [], first = [];

// ---- the walker: his place on the ground, the way he looks ----
const PLACED = Q.get('place') !== null, C = Q.get('clearing') === '0' ? null : { ...(LANDING[+Q.get('place')] || LANDING[0]), r: R }, DOOR = PLACED && C ? C.heading : null, at = DOOR !== null ? { x: C.x + Math.sin(DOOR) * (R + 4), z: C.z + Math.cos(DOOR) * (R + 4) } : C ? { x: C.x, z: C.z + R + 6 } : { x: LANDING[0].x, z: LANDING[0].z }, me = { ...at, y: 0, yaw: DOOR === null ? 0 : DOOR + Math.PI, pitch: 0, behind: Q.get('behind') === '1' };
const keys = new Set(); addEventListener('keydown', (e) => { if (inside && !e.repeat && e.code === 'KeyE' && !(tame && tame.use())) use(); if (inside && !e.repeat && e.code === 'KeyT') fast(); if (inside && !e.repeat && e.code === 'KeyK') keep(); if (inside && !e.repeat && e.code === 'KeyG') lab.gate(); keys.add(e.code); if (e.code === 'KeyV') me.behind = !me.behind; if (e.code.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let drag = null, went = 0; canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; went = 0; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointerup', (e) => { if (drag && went < 8 && inside && !lab.tap(e) && !(tame && tame.use())) use(); drag = null; }); canvas.addEventListener('pointermove', (e) => { if (!drag) return; went += Math.abs(drag[0] - e.clientX) + Math.abs(drag[1] - e.clientY); if (!lab || !lab.orbiting) { me.yaw += (drag[0] - e.clientX) * 0.004; me.pitch = Math.max(-1.3, Math.min(1.3, me.pitch + (drag[1] - e.clientY) * 0.004)); } drag = [e.clientX, e.clientY]; });
const figure = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.2, 6, 16), new THREE.MeshStandardMaterial({ color: 0x8a5a3a })); figure.castShadow = figure.receiveShadow = true; figure.visible = false; scene.add(figure);
function walk(dt) {
  const on = (...k) => (k.some((c) => keys.has(c)) ? 1 : 0), v = on('ShiftLeft', 'ShiftRight') ? 5 : 1.6; me.yaw += (on('ArrowLeft') - on('ArrowRight')) * 1.6 * dt;
  const f = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), s = on('KeyD') - on('KeyA'), l = Math.hypot(f, s) || 1, k = v * dt / l, dx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) * k, dz = (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) * k;
  // (an animal that walks up to him moves him aside: a step of nothing still ends outside it. Deep water and the steepest ground stop him)
  const [x, z] = step(me.x, me.z, dx, dz, things(isle.near(me.x, me.z, 4))), y = isle.heightAt(x, z), up = Math.hypot(x - me.x, z - me.z);
  if (isle.waterDepthAt(x, z) < 1.1 && (up < 1e-6 || y - me.y < up * 1.2 + 0.02)) { me.x = x; me.z = z; }
  const g = isle.heightAt(me.x, me.z); me.y += (g - me.y) * Math.min(1, dt * 12);
}
function look() {
  const eye = [me.x, me.y + EYE, me.z]; camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); figure.visible = me.behind; figure.position.set(me.x, me.y + 0.85, me.z);
  if (!me.behind) { camera.position.set(...eye); return true; }
  const c = Math.cos(me.pitch), x = me.x + Math.sin(me.yaw) * 4 * c, z = me.z + Math.cos(me.yaw) * 4 * c; camera.position.set(x, Math.max(isle.heightAt(x, z) + 0.4, eye[1] + 0.5 - Math.sin(me.pitch) * 4), z); return [me.x, me.y + 1.1, me.z];
}
// ---- gathering (slice 2): what stands in front of him, and what is done with it: README.md, "What can be gathered" ----
const hand = { last: null, said: '' }, SPEEDS = [1, 60, 600];
const ahead = (s) => { const [m, ux, uz] = into({ r: 0, ...s }, me.x, me.z, 0); return { off: -m, way: [-ux, -uz], turn: Math.acos(Math.max(-1, Math.min(1, ux * Math.sin(me.yaw) + uz * Math.cos(me.yaw)))) }; };
function front() {
  const n = isle.near(me.x, me.z, 4); let best = null; const look = (what, list) => { for (const s of list) { const a = ahead(s); if (a.off > 2.6 || a.turn > 0.7) continue; const w = a.off + a.turn * 2; if (!best || w < best.w) best = { what, s, w, ...a }; } };
  look('tree', n.trunks.filter((t) => t.wood)); look('bush', n.bushes.filter((b) => b.berries)); look('boulder', n.boulders); if (best) return best;
  const l = lab.loose && lab.loose.before(); if (l) return { what: 'loose', s: l };
  const w = isle.waterAt(me.x - Math.sin(me.yaw), me.z - Math.cos(me.yaw), 1.2); return w && { what: 'water', s: w };
}
const LEFT = () => (hand.last && hand.last.state === 'down' ? hand.last : null);
function prompt() { if (LEFT()) return hand.last.what === 'boulder' ? 'take the pieces away' : 'take the tree away'; const f = front(); return !f ? '' : f.what === 'loose' ? 'take the ' + f.s.kind : f.what === 'water' ? 'taste the water' : f.what === 'bush' ? 'pick the berries' : f.what === 'boulder' ? 'split the boulder' : 'fell the ' + (f.s.kind.startsWith('palm') ? 'palm' : 'tree'); }
function use() {
  if (LEFT()) { isle.clearFallen(hand.last.id); return hand.last; } const f = front(); if (!f) return null;
  if (f.what === 'water') { hand.said = f.s.fresh ? 'Fresh water: a ' + f.s.kind : 'Salt water: the sea'; hand.until = performance.now() + 4000; return f.s; }
  if (f.what === 'loose') return lab.loose.take(f.s.id); if (f.what === 'bush') return isle.pick(f.s.id); if (f.what === 'boulder') { const b = isle.split(f.s.id); if (b) { b.what = 'boulder'; hand.last = b; } return b; }
  const h = isle.fell(f.s.id, f.way); if (h) { h.what = 'tree'; hand.last = h; } return h;
}
function fast(v) { const i = SPEEDS.indexOf(isle.speed); isle.setSpeed(v ?? SPEEDS[(i + 1) % SPEEDS.length]); }
const KEPT = 'mathozoic-try-island'; function keep() { localStorage.setItem(KEPT, JSON.stringify(isle.saved())); location.reload(); }
const bar = document.getElementById('bar'), doB = document.createElement('button'), fastB = document.createElement('button'), keepB = document.createElement('button'); bar.append(doB, fastB, keepB); doB.onclick = () => use(); fastB.onclick = () => fast(); keepB.textContent = 'Keep it and load again'; keepB.onclick = keep;
function buttons() { const w = prompt(); doB.hidden = !w; doB.textContent = w ? w[0].toUpperCase() + w.slice(1) : ''; fastB.textContent = isle.speed === 1 ? 'Let the days go by' : 'The days go by ' + isle.speed + ' times as fast'; bar.hidden = false; }
// ---- each frame: what a page does with the island (README.md) ----
function draw(dt) {
  const free = lab && lab.frame(dt); if (lab && lab.loose) lab.loose.frame(dt); const his = tame ? tame.frame(dt, free) : null; if (!free && !his) walk(dt); const him = free ? null : his || look(); if (his) figure.visible = false; if (free) { figure.visible = true; figure.position.set(me.x, me.y + 0.85, me.z); }
  camera.near = isle.nearFor(camera.position); camera.far = isle.far; camera.updateProjectionMatrix();
  isle.people([me]); isle.frame(dt, { person: him }); renderer.toneMappingExposure = isle.exposure; renderer.render(scene, camera);
}
let running = true, said = 0;
function loop(now) {
  requestAnimationFrame(loop); const gap = now - last; last = now; if (!running) return; if (inside && first.length < 90) first.push(+gap.toFixed(1));
  if (inside) { draw(Math.min(0.1, gap / 1000)); if (now - said > 250) { said = now; buttons(); const h = isle.hour, n = isle.near(me.x, me.z, 60).animals.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; line.textContent = (hand.said && now < hand.until ? hand.said + ' · ' : '') + String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 60)).padStart(2, '0') + (n ? ' · nearest animal: ' + n.name + ', ' + Math.round(Math.hypot(n.x - me.x, n.z - me.z)) + ' m, ' + n.doing : '') + (lab.orbiting ? '' : ' · arrows or WASD walk, Shift runs, drag looks, V from behind' + (lab.gateNear() ? ', G the gate' : '')); } return; }
  loading.push([+gap.toFixed(1), line.textContent]); wait.rotation.set(now / 900, now / 700, 0); camera.position.set(0, -499.4, 3); camera.rotation.set(-0.2, 0, 0, 'YXZ'); renderer.toneMappingExposure = 1; renderer.render(scene, camera);
}
requestAnimationFrame(loop);

// ---- the island, made beside the turning box ----
const eyeCam = new THREE.PerspectiveCamera(60, camera.aspect, 0.1, 40000); eyeCam.position.set(at.x, (C ? C.y : 30) + EYE, at.z); eyeCam.rotation.set(0, me.yaw, 0, 'YXZ');
let savedNow = null; try { if (Q.get('fresh') !== '1') savedNow = JSON.parse(localStorage.getItem(KEPT) || 'null'); } catch (e) { /* (no storage here: a fresh island) */ }
if (window.__saved) savedNow = window.__saved;
isle = await makeIsland({ renderer, scene, camera, eye: eyeCam, tier, ...lights, clearing: C && { x: C.x, z: C.z, y: C.y, r: C.r }, firstSight: DOOR === null ? null : { heading: DOOR, out: 10, around: Q.get('around') === '0' ? false : undefined }, saved: savedNow, hour: +(Q.get('hour') || 8), person: true, loose: Q.get('loose') !== '0' && { glint: Q.get('glint') === '1' }, gentle: Q.get('quick') !== '1', worker: Q.get('worker') !== '0', onProgress: (f, words) => { share = f; line.textContent = words + ' ' + Math.round(f * 100) + ' %'; }, onTrouble: (t) => window.__oops(t) });
isle.dials.on('sharpness', (v) => { sharp = v; fit(); });
await isle.loaded; me.y = isle.heightAt(me.x, me.z); scene.remove(wait); lamp.intensity = 0; lab = makeFenceLab({ THREE, isle, scene, camera, canvas, C, me, tier }); if (isle.loose) lab.loose = makeLooseLab({ isle, lab, me }); tame = makeTameLab({ THREE, isle, scene, camera, canvas, C, me, keys, menus: lab.menus, renderer }); if (Q.get('tame') === '1') await tame.show(); inside = true;
if (C && Q.get('ring') === '1') { const p = []; for (let i = 0; i <= 256; i++) { const a = i / 256 * 2 * Math.PI, x = C.x + Math.cos(a) * R, z = C.z + Math.sin(a) * R; p.push(new THREE.Vector3(x, isle.heightAt(x, z) + 0.06, z)); } const ring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 512, 0.05, 6), new THREE.MeshBasicMaterial({ color: 0xffe27a })); scene.add(ring); }
window.TRY = { THREE, isle, lab, tame, me, front, use, fast, hand, prompt, C, scene, camera, renderer, loading, first, keys, draw, run(on) { running = on; }, get inside() { return inside; } };
