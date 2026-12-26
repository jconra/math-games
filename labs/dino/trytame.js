// FEEDING A PLANT EATER ON THE TRY PAGE (Mathozoic Island, slice 5): the game's own person (Pi Nebula's crew kit, in the explorer's clothes) walked about at the game's own camera,
// with berries to hold out, to put down, or to put in a trough; and the Taming window, with every way there is to be tried beside the others. What the island does about it is
// isle.tame (taming.js); this is only a lab's way of asking.
//   const TL = makeTameLab({ THREE, isle, scene, camera, canvas, C, me, keys, menus, line })
//   each frame TL.frame(dt) -> null: the page's own walker and camera;   else what isle.frame's `person` is to be: this file has walked and looked
//   F: hold out, or put down, berries (by the way that is chosen);   V: through his own eyes, or from behind his shoulder
import { things, step } from './walk.js?v=3';

// THE GAME'S CAMERA, as mathozoic-island/src/view.js has it (over Pi Nebula's chase.js): eyes' height; how far to the side and up behind the shoulder; radians a dragged point
const VIEW = { eye: 1.62, side: 0.4, lift: 0, turn: 0.0044, tilt: 0.0038, up: 1.35, down: -1.35, glide: 0.35 }, FOV = 66;
const WHO = { suit: 'fieldResearcherMan', head: 't2', hair: 'crop', colours: { job: 'explorer' } };          // (mathozoic-island/src/cast.js sam)
// where the palm is held: metres to his right of the middle of him; the least and the most height it goes to for a low or a high mouth; how far from his shoulder his wrist is then (his arm is
// 0.58 m: never quite straight); wrist to palm; how high his shoulder is; how he leans; seconds till it is out
export const HELD = { side: 0.3, high: [0.98, 1.2], arm: 0.5, palm: 0.085, shoulder: 1.4, lean: 0.12, out: 0.8 };
const ahead = (h) => 0.05 + Math.sqrt(Math.max(0.03, HELD.arm ** 2 - (HELD.shoulder - h) ** 2)) + HELD.palm;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (t) => t * t * (3 - 2 * t);

export function makeTameLab({ THREE, isle, scene, camera, canvas, C, me, keys, menus, line }) {
  const T = isle.tame, S = { on: false, have: 60, give: 'hand', held: false, target: 0, k: 0, own: false, ownK: 0, pitch: 0, fill: 0, said: '', high: 1.1, first: 'stay', ext: null };
  let wrist = null, P = null, V = null, coming = null, env = null; const pos = new THREE.Vector3(), eye = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(), p1 = new THREE.Vector3(), p1w = new THREE.Vector3(), aim = new THREE.Vector3(), look = { dx: 0, dy: 0 };
  // ---- him, and the ground as his walking knows it ----
  const walls = { floorAt: (x, z) => isle.heightAt(x, z), free: (x, y, z) => isle.waterDepthAt(x, z) < 1.1, radius: () => 1, reach: (a, b, l) => l, solidAt: () => false,
    move(p, dx, dz) { const [x, z] = step(p.x, p.z, dx, dz, things(isle.near(p.x, p.z, 4))), y = isle.heightAt(x, z), far = Math.hypot(x - p.x, z - p.z); if (isle.waterDepthAt(x, z) >= 1.1 || (far > 1e-6 && y - p.y > far * 1.2 + 0.02)) return 0; p.x = x; p.z = z; p.y = y; return far; } };
  async function person() {
    const [{ loadCrew }, { makePlayer, shine }, { setHold }, { makeChase, CAM }, { RoomEnvironment }] = await Promise.all([import('../../pi-nebula/kit/crew.js'), import('../../pi-nebula/src/player.js'), import('../../pi-nebula/src/moves.js'), import('../../pi-nebula/src/chase.js'), import('three/addons/environments/RoomEnvironment.js')]);
    const lib = await loadCrew(), him = await makePlayer({ lib, recipe: WHO, walls, scene }); him.c.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } }); him.setHold = setHold; wrist = him.c.root.getObjectByName('WristR'); him.CAM = CAM;
    // (something for his clothes to catch the light from, weak, as outdoors in the game: light.js)
    if (S.renderer) { const g = new THREE.PMREMGenerator(S.renderer); env = g.fromScene(new RoomEnvironment(), 0.04).texture; g.dispose(); him.c.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && 'envMapIntensity' in m) { m.envMap = env; m.envMapIntensity *= 0.35; } }); }
    V = makeChase(camera, walls); pos.set(me.x, isle.heightAt(me.x, me.z), me.z); him.place(pos, me.yaw + Math.PI); V.snap(pos, me.yaw + Math.PI); P = him;
  }
  const show = (on = true) => { S.on = on; if (on && !coming) coming = person().catch((e) => { S.on = false; window.__oops?.('The person could not be made: ' + (e.message || e)); }); if (!on && P) P.c.root.visible = false; return coming; };

  // ---- holding food out ----
  const fwd = () => [Math.sin(P.heading), Math.cos(P.heading)];
  const plan = () => { const [fx, fz] = fwd(), n = ahead(S.high); return { x: P.pos.x + fx * n - fz * HELD.side, y: P.drawnY + S.high, z: P.pos.z + fz * n + fx * HELD.side, wx: fx, wz: fz }; };
  // (what lies in the hand lies in the hand as it is drawn, not where it was meant to be)
  function palm() { const p = plan(); if (S.k > 0 && wrist) { wrist.getWorldPosition(p1w); p.x = p1w.x + p.wx * HELD.palm; p.y = p1w.y + 0.02; p.z = p1w.z + p.wz * HELD.palm; } return p; }
  // (the one before him that would come: the nearest, by how far he is turned from it)
  function before(r = 24) { const [fx, fz] = fwd(); return T.offers(P.pos.x, P.pos.z, r).map((o) => ({ ...o, turn: Math.abs(wrap(Math.atan2(o.x - P.pos.x, o.z - P.pos.z) - Math.atan2(fx, fz))) })).filter((o) => o.turn < 1.1).sort((a, b) => a.off * (1 + a.turn) - b.off * (1 + b.turn)); }
  function holdOut(id = 0) {
    const list = before(), o = id ? list.find((q) => q.id === id) || { id } : list.find((q) => q.may); if (!o || S.have < 1) { S.said = !o ? 'Nothing before you would come for berries just now.' : 'You have no berries left.'; return null; }
    const h = highOf(o.id); S.high = clamp(h ? h * 0.92 : 1.1, ...HELD.high); S.held = true; S.target = o.id; const n = Math.min(T.rules.mouthful, S.have); S.inHand = n; T.hold({ id: o.id, berries: n, at: palm }); return o.id;
  }
  const highOf = (id) => { const r = isle.bodies.get(id); return r && r.body ? isle.taming.mouth.high(r.body) : null; };
  function letGo() { S.held = false; S.target = 0; S.fill = 0; T.letGo(); }
  const use = () => (S.held ? (letGo(), null) : holdOut());
  T.on((e) => { if (e.what === 'ate' && e.food === 'hand') { S.have = Math.max(0, S.have - e.berries); S.fill = 1.1; } if (e.what === 'tame') { S.said = 'It trusts you.'; T.order(e.id, S.first); } });

  // ---- each frame ----
  let drag = null; canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { drag = null; }); canvas.addEventListener('pointermove', (e) => { if (!drag || !S.on) return; look.dx += e.clientX - drag[0]; look.dy += e.clientY - drag[1]; drag = [e.clientX, e.clientY]; }); let zoom = 0; canvas.addEventListener('wheel', (e) => { if (S.on) zoom += Math.sign(e.deltaY); }, { passive: true });
  const HOLDS = { hands: [null, null], palms: [null, [0, 1, 0]], fingers: [null, [0, 0, 1]], share: [0, 0] };
  function frame(dt, ext = S.ext) {
    if (!S.on || !P) return null; P.c.root.visible = !(S.own && S.ownK > 0.9); if (camera.fov !== FOV) { S.fov = camera.fov; camera.fov = FOV; camera.updateProjectionMatrix(); }
    const on = (...k) => (k.some((c) => keys.has(c)) ? 1 : 0), move = ext?.move || { x: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), y: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') }; move.mag = Math.min(1, Math.hypot(move.x, move.y)); const run = ext?.run ?? !!on('ShiftLeft', 'ShiftRight');
    const m = S.target ? T.of(S.target) : null, a = S.target ? isle.near(P.pos.x, P.pos.z, 60).animals.find((q) => q.id === S.target) : null;
    // (standing with his hand out he turns with the one he holds it out to; walking he goes on holding it)
    if (S.held && a && move.mag < 0.08) { const to = Math.atan2(a.x - P.pos.x, a.z - P.pos.z), d = wrap(to - P.heading); P.heading = wrap(P.heading + Math.sign(d) * Math.min(Math.abs(d), 1.6 * dt * clamp(Math.abs(d) * 4, 0.05, 1))); } else if (S.own && move.mag < 0.08) P.heading = V.yaw;
    if (S.fill > 0 && S.held && (S.fill -= dt) <= 0) { if (S.have > 0 && !(m && m.wants === 0)) { S.inHand = Math.min(T.rules.mouthful, S.have); T.hold({ id: S.target, berries: S.inHand, at: palm }); } else letGo(); }
    // the arm: out with the palm up, eased; his head to the animal's
    S.k = clamp(S.k + (S.held ? dt : -dt) / HELD.out); const k = smooth(S.k), M = P.moves;
    if (k > 0.001) { const p = plan(); HOLDS.hands[1] = [p.x - p.wx * HELD.palm, p.y - 0.02 - 0.3 * (1 - k), p.z - p.wz * HELD.palm]; HOLDS.fingers[1] = [p.wx, 0.08, p.wz]; HOLDS.share[1] = k; P.setHold(M, HOLDS); } else M.hold = null; M.bow = HELD.lean * k;
    const face = a ? isle.taming.mouth.at(isle.bodies.get(a.id)?.body || null) : null; if (face) { aim.set(...face); M.look = aim; P.c.lookAt?.(aim); } else M.look = null;
    P.update(dt, { move, run: run && !S.held, yaw: V.yaw }); me.x = P.pos.x; me.z = P.pos.z; me.y = P.pos.y; me.yaw = V.yaw - Math.PI;
    // the camera
    const L = ext?.look || { dx: look.dx, dy: look.dy }; look.dx = look.dy = 0; if (S.own) S.pitch = clamp(S.pitch - L.dy * VIEW.tilt, VIEW.down, VIEW.up); V.update(dt, { feet: P.pos, heading: S.own ? V.yaw : P.heading, speed: S.own ? 0 : P.speed, look: S.own ? { dx: L.dx * VIEW.turn / P.CAM.turn, dy: 0 } : L, zoom: S.own ? 0 : zoom }); zoom = 0;
    q1.copy(camera.quaternion); right.set(1, 0, 0).applyQuaternion(q1).setY(0).normalize(); p1.copy(camera.position).addScaledVector(right, VIEW.side); const low = isle.heightAt(p1.x, p1.z) + 0.35; if (p1.y < low) p1.y = low;
    S.ownK = clamp(S.ownK + (S.own ? dt : -dt) / VIEW.glide); const g = smooth(S.ownK); eye.set(P.pos.x, P.drawnY + VIEW.eye, P.pos.z); aim2.set(Math.sin(V.yaw) * Math.cos(S.pitch), Math.sin(S.pitch), Math.cos(V.yaw) * Math.cos(S.pitch)).add(eye); q0.setFromRotationMatrix(M4.lookAt(eye, aim2, UP)); camera.position.lerpVectors(p1, eye, g); camera.quaternion.slerpQuaternions(q1, q0, g);
    return S.own ? true : [P.pos.x, P.pos.y + 1.1, P.pos.z];
  }
  const aim2 = new THREE.Vector3();
  return { S, T, show, frame, holdOut, letGo, use, before, palm, get P() { return P; }, get V() { return V; }, get coming() { return coming; } };
}
