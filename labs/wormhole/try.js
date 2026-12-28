// A TRY PAGE, the example for a game that loads the lab (README.md, "The lab as one piece"): the piece put down in this page's own
// world at x 500, z -300, turned 30 degrees, on uneven ground, and walked with Pi Nebula's own walking. This page owns the renderer,
// the one sun, the sky, the haze, the exposure, the land and the camera, as the game will; nothing here reaches into the lab.
// Numbered as a game does it. For tests: ?hold (no loop: __try.step(dt)), ?after, ?hour=, ?behind, ?exp= (this exposure whatever the hour),
// ?near=, ?air=0, ?tier=, ?middle (the lab at the world's middle, not turned), ?flat=1 (the land level at the ball's edge)
import * as THREE from 'three';
import { makeWalls } from '../../pi-nebula/src/walls.js';
import { loadCrew } from '../../pi-nebula/kit/crew.js';
import { recipeOf } from '../../pi-nebula/src/looks.js';
import { makePlayer } from '../../pi-nebula/src/player.js';
import { makeChase } from '../../pi-nebula/src/chase.js';
import { makeCloudSky } from '../../pi-nebula/src/planet/cloudSky.js';
import { makeInput } from '../../shared/input.js';
import { installAir, setAir } from '../dino/air.js?v=3';
import { sunDirection, moonDirection, elevationOf, daylightAt, newDaylight } from '../dino/daylight.js?v=1';
import { makeLab, EXPOSURE } from './lab.js?v=10';
import { PLAN, radiusAt } from './plan.js?v=5';
import { CHARGE } from './charge.js?v=4';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), num = (k, d) => (Q.has(k) ? +Q.get(k) : d);
// 1. the haze first, before any material is made
if (Q.get('air') !== '0') installAir(THREE);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!navigator.webdriver });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const tier = Q.get('tier') || 'normal'; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xa9c8e4, 1500, 9000);
const camera = new THREE.PerspectiveCamera(66, 1, num('near', 0.05), 40000);

// 2. the page's own world: one sun (its shadow map drawn every frame, its box round the eye), the sky's light, a dome, the land
const sun = new THREE.DirectionalLight(0xffffff, 2.4), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(sun, sun.target, hemi); sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
{ const c = sun.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 1; c.far = 400; }
const AT = Q.has('middle') ? { x: 0, y: 0, z: 0, heading: 0 } : { x: 500, y: 14, z: -300, heading: Math.PI / 6 }, R = radiusAt(PLAN.sphere, 0), island = new THREE.Group(); scene.add(island);
const sky = makeCloudSky({ radius: 30000 }); island.add(sky.mesh);
// THE LAND: hills; round the lab eased to the floor's height at the ball's edge (up to 0.3 m off it either way), sunk inside the ball
const STEP = 0.5, N = 240, ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function hills(x, z) {
  const d = Math.hypot(x - AT.x, z - AT.z), a = Math.atan2(z - AT.z, x - AT.x), wild = AT.y + 1.5 * Math.sin(x * 0.11) * Math.cos(z * 0.09) + 0.5 * Math.sin(x * 0.43 + z * 0.31) + 0.16 * Math.sin(x * 1.3) * Math.sin(z * 1.1);
  const edge = AT.y + (Q.has('flat') ? 0 : 0.22 * Math.sin(a * 3 + 0.4) + 0.08 * Math.sin(a * 11)); return d < R ? edge - 0.6 * ease(R - 0.3, R - 1.6, d) : edge + (wild - edge) * ease(R + 0.4, R + 6, d);
}
const H = new Float32Array((N + 1) ** 2), X0 = AT.x - N * STEP / 2, Z0 = AT.z - N * STEP / 2; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = hills(X0 + i * STEP, Z0 + j * STEP);
// (the height of the land AS DRAWN, triangle by triangle: what the lab is told, or its edge would dip into the grass between two corners)
function landAt(x, z) {
  const u = Math.max(0, Math.min(N - 1e-6, (x - X0) / STEP)), v = Math.max(0, Math.min(N - 1e-6, (z - Z0) / STEP)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * (N + 1) + i, h00 = H[k], h10 = H[k + 1], h01 = H[k + N + 1], h11 = H[k + N + 2];
  return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
const land = (() => {
  const g = new THREE.PlaneGeometry(N * STEP, N * STEP, N, N).rotateX(-Math.PI / 2), P = g.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const x = P.getX(i) + AT.x, z = P.getZ(i) + AT.z; P.setXYZ(i, x, H[i], z); const k = 0.85 + 0.15 * Math.sin(x * 2.3 + z) * Math.sin(z * 1.7); C.set([0.17 * k, 0.24 * k, 0.07 * k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.receiveShadow = true; m.castShadow = true; m.name = 'land'; island.add(m); return m;
})();
// (some posts, for size and for shadows)
const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 5, 7).translate(0, 2.4, 0), new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), 60); post.castShadow = post.receiveShadow = true; island.add(post);
for (let i = 0; i < 60; i++) { const a = i * 2.399, d = R + 5 + (i * 7.3) % 34, x = AT.x + Math.cos(a) * d, z = AT.z + Math.sin(a) * d; post.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, landAt(x, z), z)); }

// 3. the lab, at its place on the island from the start: before the experiment its own yard is round it and the island is hidden, so
// at the change nobody is moved
const t0 = performance.now();
const lab = await makeLab({ renderer, scene, tier, sun, at: AT, ground: landAt, around: (after) => { island.visible = after; } }); island.visible = false;
const loadMs = Math.round(performance.now() - t0); lab.openGround(land.material);

// 4. walked: the lab is one part of the page's walls, and changes itself at the experiment
const walls = makeWalls({ zones: [], doors: [] }, { ground: lab.groundAt }); lab.join(walls);
const crew = await loadCrew(), P = await makePlayer({ lib: crew, recipe: recipeOf({ id: 'lena' }, crew), walls, scene });
P.c.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
const places = lab.places(), way = places.way; P.place(way[0].clone(), Math.atan2(way[1].x - way[0].x, way[1].z - way[0].z));
const chase = makeChase(camera, walls); chase.snap(P.pos, P.heading); let behind = Q.has('behind'), pitch = 0;

// 5. the light of the hour: before the experiment the yard's, by the lab; after it the island's own, and the lab told of it
const DL = newDaylight(), SUN = new THREE.Vector3(0, 1, 0), MOON = new THREE.Vector3(), way1 = new THREE.Vector3(); let hour = num('hour', 10), running = true;
function light() {
  let e = EXPOSURE; sunDirection(hour, { lat: 16, season: 0.3, turn: 35 }, SUN); const up = elevationOf(SUN), bySun = up > -3; daylightAt(up, DL); moonDirection(SUN, MOON);
  way1.copy(bySun ? SUN : MOON); sun.target.position.copy(camera.position); sun.position.copy(camera.position).addScaledVector(way1, 200);
  if (!lab.S.after) { lab.exposure(e); lab.dress(hemi); renderer.toneMappingExposure = e; return; }
  sun.color.copy(bySun ? DL.sun : new THREE.Color(0x9fb2e0)); sun.intensity = bySun ? DL.sunI : DL.moonI; hemi.color.copy(DL.hemiSky); hemi.groundColor.copy(DL.hemiGround); hemi.intensity = DL.hemiI; e = num('exp', DL.exposure); scene.fog.color.copy(DL.horizon);
  const u = sky.uniforms; u.skyHorizon.value.copy(DL.horizon); u.skyToward.value.copy(DL.toward); u.skyZenith.value.copy(DL.zenith); u.cloudLit.value.copy(DL.cloud); u.cloudLitAway.value.copy(DL.cloudAway); u.sunDirSky.value.copy(SUN); u.glowCol.value.copy(DL.sun).multiplyScalar(DL.glow); u.sunDisc.value.copy(DL.sun).multiplyScalar(up > -1.5 ? 8 : 0); u.starAmt.value = DL.stars; u.moonDir.value.copy(MOON); u.moonAmt.value = Math.min(1, DL.moonI / 0.4);
  if (Q.has('exp')) { const k = DL.exposure / e; sun.intensity *= k; hemi.intensity *= k; }      // (for the picture at other exposures: the island as bright on the screen as ever)
  renderer.toneMappingExposure = e; lab.exposure(e); lab.day({ sun: SUN, colour: DL.hemiSky }); setAir({ DL, SUN, eyeY: camera.position.y });
}

// 6. what a person can do: start the experiment at the window; after it open the door
const input = makeInput($('c'), { camera }), near = (p, d) => Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < d; let doorOpen = false, toGo = null;       // (toGo: seconds still to the flash, while the machine charges)
const act = () => { if (lab.experiment.stage === 'before') { if (near(places.window.at, 1.6) && toGo == null) toGo = CHARGE.secs + CHARGE.spin; } else if (lab.S.after && near(places.door.at, 2)) doorOpen = lab.openDoor('control', !doorOpen) && !doorOpen; };
const later = () => { hour = (hour + 3) % 24; light(); }, eyes = () => { behind = !behind; $('eyes').textContent = behind ? 'Through their eyes' : 'From behind'; };
$('act').onclick = act; $('hour').onclick = later; $('eyes').onclick = eyes;
function says() {
  const st = lab.experiment.stage, w = near(places.window.at, 1.6), d = near(places.door.at, 2), b = $('act'); b.hidden = !(st === 'before' && w && toGo == null) && !(lab.S.after && d); b.textContent = st === 'before' ? 'Start the experiment (E)' : doorOpen ? 'Shut the door (E)' : 'Open the door (E)';
  $('says').textContent = st === 'before' ? (w ? 'At the window.' : 'Go round the hallway to the control room\'s window. WASD to walk, Shift to run, drag to look.') : `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor(hour % 1 * 60)).padStart(2, '0')} on the island. ${lab.indoors(P.pos) ? 'The power is out.' : ''}`;
}

// 7. a frame: walk, the camera, the lab's own things, the light, which rooms are drawn, the picture
function step(dt, move = null, run = false) {
  if (input.tap('KeyE')) act(); if (input.tap('KeyH')) later(); if (input.tap('KeyV')) eyes(); const look = input.takeLook(), zoom = input.takeZoom();
  if (lab.S.after && running) hour = (hour + dt * 24 / 1800) % 24;                 // (a day in half an hour)
  P.update(dt, { move: move || input.move, run: run || input.run, yaw: chase.yaw });
  if (behind) { chase.update(dt, { feet: P.pos, heading: P.heading, speed: P.speed, look, zoom }); }
  else { chase.yaw -= look.dx * 0.0042; pitch = Math.max(-1.3, Math.min(1.3, pitch - look.dy * 0.0038)); camera.position.set(P.pos.x, P.drawnY + 1.62, P.pos.z); way1.set(Math.sin(chase.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(chase.yaw) * Math.cos(pitch)).add(camera.position); camera.lookAt(way1); }
  P.c.root.visible = behind && chase.near > 0.5;
  if (toGo != null) { toGo -= dt; lab.charge(Math.max(0, toGo)); if (toGo <= 0) { toGo = null; lab.experiment.start(); } }
  const white = lab.update(dt, { eye: camera.position, people: [P.pos] }); $('flash').style.display = white ? 'block' : 'none'; $('flash').style.opacity = white; says();
}
function draw() { light(); camera.updateMatrixWorld(); if (lab.S.after) sky.update(camera, 0.016); lab.look(camera); renderer.render(scene, camera); }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 80 : 66; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize(); $('c').style.cssText = 'width:100%;height:100%;display:block';

// 8. everything drawn once behind a notice, so that nothing is made ready in the middle of the walk
const t1 = performance.now(); lab.warm(() => { light(); renderer.render(scene, camera); }); const warmMs = Math.round(performance.now() - t1);
if (Q.has('after')) { lab.experiment.reset(true); lab.setAfter(true); P.place(places.window.at.clone(), places.window.heading); chase.snap(P.pos, P.heading); }
if (behind) $('eyes').textContent = 'Through their eyes';
window.__try = { THREE, lab, walls, P, chase, camera, renderer, scene, sun, hemi, land, landAt, places, input, step, draw, light, AT, R, loadMs, warmMs, set hour(h) { hour = h; running = false; }, get hour() { return hour; }, set behind(b) { if (b !== behind) eyes(); }, set pitch(p) { pitch = p; }, act, ready: true };
// (a frame's own time can be earlier than the clock read just before it, after a long load: never a step back in time, which the walking
// would take as a great shove)
let last = performance.now(); function loop(now) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); window.__try.first ??= now - last; last = now; step(dt); draw(); requestAnimationFrame(loop); }
step(0); draw(); if (!Q.has('hold')) requestAnimationFrame(loop);
