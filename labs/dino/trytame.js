// FEEDING A PLANT EATER ON THE TRY PAGE (Mathozoic Island, slice 5): the game's own person (Pi Nebula's crew kit, in the explorer's clothes) walked about at the game's own camera, with
// berries to hold out, to put down, or to put in a trough; and the Taming window: every way of giving, of telling, of how long it takes and of what a tame one does first, each to be tried
// beside the others. What the island does about it is isle.tame (taming.js); this is only a lab's way of asking. He is loaded when the window is first opened (or ?tame=1).
//   const TL = makeTameLab({ THREE, isle, scene, camera, canvas, C, me, keys, menus, renderer })
//   each frame TL.frame(dt, free) -> null: the page's own walker and camera (free: the lab's camera is out on its own);   else what isle.frame's `person` is to be: this file has walked and looked
//   E: what the sign at the animal says (TL.use() -> true: it was used);   V: through his own eyes, or from behind his shoulder
import { things, step } from './walk.js?v=3';

// THE GAME'S CAMERA, as mathozoic-island/src/view.js has it (over Pi Nebula's chase.js): eyes' height; how far to the side behind the shoulder; radians a dragged point; its field of view, and a tall screen's
const VIEW = { eye: 1.62, side: 0.4, turn: 0.0044, tilt: 0.0038, up: 1.35, down: -1.35, glide: 0.35, ahead: -0.16, fov: 66, tall: 80 };
const WHO = { suit: 'fieldResearcherMan', head: 't2', hair: 'crop', colours: { job: 'explorer' } };          // (mathozoic-island/src/cast.js sam)
// where the palm is held: metres to his right of the middle of him; the least and the most height it goes to for a low or a high mouth; how far from his shoulder his wrist is then (his arm is
// 0.58 m: never quite straight); wrist to palm; how high his shoulder is; how he leans; seconds till it is out;   near: how near its nose is for the sign to come;  set: metres before him berries are put
export const HELD = { side: 0.35, high: [0.98, 1.2], arm: 0.53, palm: 0.085, shoulder: 1.4, lean: 0.17, out: 0.8, near: 11, set: 0.62, more: 1.1 };
const ahead = (h) => 0.09 + Math.sqrt(Math.max(0.03, HELD.arm ** 2 - (HELD.shoulder - h) ** 2)) + HELD.palm;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (t) => t * t * (3 - 2 * t);
export const GIVES = { hand: ['From your hand', 'Stand before it and hold berries out: it comes and eats from your hand'], heap: ['Put down', 'Put berries on the ground and step back: it comes when you are far enough, nearer each time'], trough: ['A trough', 'Fill a trough by the lab: those that eat there get used to you'] };
export const TELLS = { nothing: ['Only what it does', 'Nothing is drawn: it stops further off and longer while it is shy, and comes straight to you when it trusts you'], light: ['A mark of light', 'A small ring over the one you look at, filling as it trusts you more'], page: ['A page of your animals', 'Nothing in the world: a list of the animals you have fed (here in this window; in the game it would be a page of the inventory)'] };
export const LONGS = { sitting: ['One sitting', 'Five feedings, one after another'], days: ['Over days', 'One feeding a day counts, on three days'], size: ['By its size', 'A small one two or three feedings, the biggest twelve'] };
export const FIRSTS = { follow: ['Comes with you', 'It goes where you walk'], home: ['Keeps about the lab', 'It lives by the lab, inside the fence if there is one, and comes up to you there'], sign: ['Come and Stay', 'It stays, and its sign says Come; come along, it says Stay'] };
const WHYS = { full: 'It is full', afraid: 'It is afraid', asleep: 'Asleep', busy: 'Busy just now', meat: 'It eats meat', other: 'It does not eat berries', swims: 'It lives in the water', flies: 'It flies', water: 'It is in the water', far: 'Too far off' };

export function makeTameLab({ THREE, isle, scene, camera, canvas, C, me, keys, menus, renderer = null }) {
  const T = isle.tame, S = { on: false, have: 60, give: 'hand', tell: 'nothing', first: 'follow', held: false, target: 0, k: 0, own: false, ownK: 0, pitch: 0, fill: 0, said: '', high: 1.1, ext: null, sign: null, down: null, trough: null, moves: true };
  let wrist = null, P = null, V = null, arms = null, bend = null, sign = null, coming = null, env = null; const pos = new THREE.Vector3(), eye = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(), p1 = new THREE.Vector3(), p1w = new THREE.Vector3(), aim = new THREE.Vector3(), aim2 = new THREE.Vector3(), look = { dx: 0, dy: 0 };
  // ---- him, and the ground as his walking knows it ----
  const walls = { floorAt: (x, z) => isle.heightAt(x, z), free: (x, y, z) => isle.waterDepthAt(x, z) < 1.1, radius: () => 1, reach: (a, b, l) => l, solidAt: () => false,
    move(p, dx, dz) { const [x, z] = step(p.x, p.z, dx, dz, things(isle.near(p.x, p.z, 4))), y = isle.heightAt(x, z), far = Math.hypot(x - p.x, z - p.z); if (isle.waterDepthAt(x, z) >= 1.1 || (far > 1e-6 && y - p.y > far * 1.2 + 0.02) || inTheWay(p.x, p.z, x, z)) return 0; p.x = x; p.z = z; p.y = y; return far; } };
  // (no walking into an animal, or into the trough: from where he stands he may only go away from it)
  function inTheWay(x0, z0, x, z) {
    const near = (px, pz, ax, az, bx, bz) => { const u = bx - ax, v = bz - az, t = clamp(((px - ax) * u + (pz - az) * v) / (u * u + v * v || 1)); return Math.hypot(px - ax - u * t, pz - az - v * t); }; const hit = (ax, az, bx, bz, r) => { const d = near(x, z, ax, az, bx, bz); return d < r && d < near(x0, z0, ax, az, bx, bz); };
    for (const a of isle.near(x, z, 8).animals) { if (a.swims || a.flies) continue; const s = Math.sin(a.heading), c = Math.cos(a.heading), l = a.long; if (hit(a.x - s * l * 0.22, a.z - c * l * 0.22, a.x + s * l * 0.22, a.z + c * l * 0.22, l * 0.13 + 0.3)) return true; }
    if (S.trough) { const s = Math.sin(S.trough.heading), c = Math.cos(S.trough.heading); if (hit(S.trough.x - c * 0.85, S.trough.z + s * 0.85, S.trough.x + c * 0.85, S.trough.z - s * 0.85, 0.62)) return true; } return false;
  }
  async function person() {
    const [{ loadCrew }, { makePlayer }, { setHold }, { makeChase, CAM }, { RoomEnvironment }, body, { makePrompt }] = await Promise.all([import('../../pi-nebula/kit/crew.js'), import('../../pi-nebula/src/player.js'), import('../../pi-nebula/src/moves.js'), import('../../pi-nebula/src/chase.js'), import('three/addons/environments/RoomEnvironment.js'), import('./trybody.js?v=1'), import('../holo-ui/prompt.js?v=3')]);
    const lib = await loadCrew(), him = await makePlayer({ lib, recipe: WHO, walls, scene }); him.c.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } }); him.setHold = setHold; wrist = him.c.root.getObjectByName('WristR'); him.CAM = CAM;
    // (something for his clothes to catch the light from, weak, as outdoors in the game: light.js)
    if (renderer) { const g = new THREE.PMREMGenerator(renderer); env = g.fromScene(new RoomEnvironment(), 0.04).texture; g.dispose(); him.c.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && 'envMapIntensity' in m) { m.envMap = env; m.envMapIntensity *= 0.35; } }); }
    arms = body.makeArms(him.c); bend = body.makeBend(him, (x, z) => isle.heightAt(x, z)); sign = makePrompt(scene); V = makeChase(camera, walls); P = him; stand(me.x, me.z, me.yaw + Math.PI);
  }
  const stand = (x, z, heading) => { pos.set(x, isle.heightAt(x, z), z); P.place(pos, heading); V.snap(pos, heading); me.x = x; me.z = z; };
  const show = (on = true) => { if (on && !coming) { me.behind = true; coming = person().then(() => { S.on = true; }).catch((e) => { window.__oops?.('The person could not be made: ' + (e.message || e)); }); } S.on = on && !!P; if (!on && P) { P.c.root.visible = false; sign.panel.show(false); } return coming; };

  // ---- giving ----
  const fwd = () => [Math.sin(P.heading), Math.cos(P.heading)], bodyOf = (id) => isle.bodies.get(id)?.body || null, mouthOf = (id) => { const B = bodyOf(id); return B && B.o.visible ? isle.taming.mouth.at(B) : null; };
  const plan = () => { const [fx, fz] = fwd(), n = ahead(S.high); return { x: P.pos.x + fx * n - fz * HELD.side, y: P.drawnY + S.high, z: P.pos.z + fz * n + fx * HELD.side, wx: fx, wz: fz }; };
  // (what lies in the hand lies in the hand as it is drawn, not where it was meant to be)
  function palm() { const p = plan(); if (S.k > 0 && wrist) { wrist.getWorldPosition(p1w); p.x = p1w.x + p.wx * HELD.palm; p.y = p1w.y + 0.02; p.z = p1w.z + p.wz * HELD.palm; } return p; }
  // (those before him, the likeliest first: the nearer, and the less he is turned from it; off: from him to its nose, about)
  function before(r = HELD.near) { const [fx, fz] = fwd(), at = Math.atan2(fx, fz); return T.offers(P.pos.x, P.pos.z, r).map((o) => { const m = mouthOf(o.id), off = m ? Math.hypot(m[0] - P.pos.x, m[2] - P.pos.z) : o.off; return { ...o, off, mouth: m, turn: Math.abs(wrap(Math.atan2(o.x - P.pos.x, o.z - P.pos.z) - at)) }; }).filter((o) => o.off < r && (o.turn < 0.9 || o.off < 1.5)).sort((a, b) => a.off * (1 + a.turn) - b.off * (1 + b.turn)); }
  function holdOut(id) { const n = Math.min(T.rules.mouthful, S.have); if (n < 1) { S.said = 'You have no berries left.'; return 0; } const B = bodyOf(id), h = B ? isle.taming.mouth.high(B) : 1.1; S.high = clamp(h * 0.92, ...HELD.high); S.held = true; S.target = id; T.hold({ id, berries: n, at: palm }); return id; }
  function letGo() { S.held = false; S.target = 0; S.fill = 0; T.letGo(); }
  function setDown(id = 0) { const n = Math.min(T.rules.mouthful, S.have); if (n < 1 || bend.on) { S.said = n < 1 ? 'You have no berries left.' : S.said; return false; } const [fx, fz] = fwd(), x = P.pos.x + fx * HELD.set + fz * 0.12, z = P.pos.z + fz * HELD.set - fx * 0.12; S.down = { id, n, x, z }; bend.start('put', { x, y: isle.heightAt(x, z) + 0.1, z }, { times: 1 }); return true; }
  // (a trough stands beside the lab's door, on the flattest open ground there)
  function putTrough() { const c = C || { x: me.x, z: me.z, r: 6, door: null }, d0 = C && C.heading !== undefined ? C.heading : 0; let best = null; for (let i = 0; i < 40; i++) { const a = d0 + (i % 2 ? -1 : 1) * (0.25 + 0.05 * i), r = c.r + 3.5 + (i % 5), x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, hs = [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].map(([u, v]) => isle.heightAt(x + u, z + v)), un = Math.max(...hs) - Math.min(...hs), N = isle.near(x, z, 4), bad = N.trunks.length + N.boulders.length + N.bushes.length + (isle.waterDepthAt(x, z) > 0 ? 5 : 0); if (!best || un + bad < best.v) best = { v: un + bad, x, z, heading: a }; } S.trough = best; T.trough({ x: best.x, z: best.z, heading: best.heading, berries: 0 }); return best; }
  const pour = () => { const n = Math.min(24, S.have); if (n < 1 || bend.on) { S.said = n < 1 ? 'You have no berries left.' : S.said; return false; } if (!S.trough) putTrough(); const dx = S.trough.x - P.pos.x, dz = S.trough.z - P.pos.z, d = Math.hypot(dx, dz) || 1, r = Math.min(d, 0.72); P.heading = Math.atan2(dx, dz); S.down = { pour: n }; bend.start('put', { x: P.pos.x + dx / d * r, y: isle.heightAt(S.trough.x, S.trough.z) + 0.52, z: P.pos.z + dz / d * r }, { times: 2 }); return true; };

  // ---- the sign at the animal, and its key ----
  function wants() {
    if (S.held || (bend && bend.on)) return null; if (S.give === 'trough' && S.trough && Math.hypot(S.trough.x - P.pos.x, S.trough.z - P.pos.z) < 1.7) return { at: [S.trough.x, isle.heightAt(S.trough.x, S.trough.z) + 0.6, S.trough.z], text: S.have ? 'Fill the trough' : 'No berries', dull: !S.have, act: pour };
    const L = before(), o = L.find((q) => q.may || q.tame) || L.find((q) => ['full', 'afraid', 'asleep'].includes(q.why)); if (!o || !o.mouth) return null; const m = T.of(o.id);
    if (m && m.tame && S.first === 'sign') return { at: o.mouth, text: m.order === 'follow' ? 'Stay' : 'Come', act: () => T.order(o.id, m.order === 'follow' ? 'stay' : 'follow') };
    if (S.give === 'trough') return null; if (!o.may) return o.off < 7 ? { at: o.mouth, text: WHYS[o.why], dull: true } : null; return S.give === 'hand' ? { at: o.mouth, text: 'Offer berries', act: () => holdOut(o.id), id: o.id } : { at: o.mouth, text: 'Put berries down', act: () => setDown(o.id), id: o.id };
  }
  function use() { if (!S.on) return false; if (S.held) { letGo(); return true; } const w = wants(); if (!w || w.dull) return !!w; w.act(); show2(); return true; }
  const firstOf = (id) => { if (S.first === 'home') T.order(id, 'home', { x: (C || me).x, z: (C || me).z }); else T.order(id, S.first === 'follow' ? 'follow' : 'stay'); };
  T.on((e) => { if (e.what === 'ate' && e.food === 'hand') { S.have = Math.max(0, S.have - e.berries); S.fill = HELD.more; } if (e.what === 'tame') { S.said = 'It trusts you.'; firstOf(e.id); } if (e.what === 'startled') S.said = 'You startled it.'; });

  // ---- each frame ----
  let drag = null, zoom = 0; canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { drag = null; }); canvas.addEventListener('pointermove', (e) => { if (!drag || !S.on) return; look.dx += e.clientX - drag[0]; look.dy += e.clientY - drag[1]; drag = [e.clientX, e.clientY]; }); canvas.addEventListener('wheel', (e) => { if (S.on) zoom += Math.sign(e.deltaY); }, { passive: true });
  const HOLDS = { hands: [null, null], palms: [null, [0, 1, 0]], fingers: [null, [0, 0, 1]], share: [0, 0] }, NONE = { x: 0, y: 0, mag: 0 };
  function frame(dt, free = false) {
    if (!S.on && menus && menus.isOpen('tame')) show(); if ((S.since = (S.since || 0) + dt) > 0.3) { S.since = 0; show2(); } if (!S.on || !P) return null; const ext = S.ext, seenOwn = S.own && S.ownK > 0.9 && !free; S.own = !me.behind;
    const on = (...k) => (k.some((c) => keys.has(c)) ? 1 : 0), move = free ? { ...NONE } : ext?.move || { x: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), y: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') }; move.mag = Math.min(1, Math.hypot(move.x, move.y)); const run = ext?.run ?? !!on('ShiftLeft', 'ShiftRight');
    // (berries going to the ground: he bends down with them and stands up again; walking off ends it)
    if (bend.on) { if (move.mag > 0.1) bend.stop(); const said = bend.update(dt); if (said === 'dip' && S.down && S.down.pour) { const n = Math.ceil(S.down.pour / 2); T.fill(n); S.have -= n; S.down.pour -= n; if (!(S.down.pour > 0)) S.down = null; } else if (said === 'dip' && S.down) { const d = S.down; S.down = null; S.have -= d.n; S.lies = T.putDown({ x: d.x, z: d.z, berries: d.n, id: d.id }); } if (said === 'done') S.down = null; }
    const m = S.target ? T.of(S.target) : null, face = S.target ? mouthOf(S.target) : null;
    // (standing with his hand out he turns with the one he holds it out to; walking he goes on holding it; it goes too far off, or is tame and asked elsewhere: his hand comes back)
    if (S.held && face && move.mag < 0.08) { const B = bodyOf(S.target).o.position, to = Math.atan2(B.x - P.pos.x, B.z - P.pos.z), d = wrap(to - P.heading), idle = m && ['eat', 'chew', 'ask'].includes(m.ph) ? 0.5 : 0.05; if (Math.abs(d) > idle) P.heading = wrap(P.heading + Math.sign(d) * Math.min(Math.abs(d) - idle, 1.6 * dt * clamp(Math.abs(d) * 3, 0.05, 1))); } else if (S.own && move.mag < 0.08 && !free) P.heading = V.yaw;
    if (S.held && !bodyOf(S.target)) letGo(); if (S.fill > 0 && S.held && (S.fill -= dt) <= 0) { if (S.have > 0 && !(m && (m.wants === 0 || (m.tame && !S.moves)))) { T.hold({ id: S.target, berries: Math.min(T.rules.mouthful, S.have), at: palm }); } else letGo(); if (m && m.tame) letGo(); }
    // the arm: out with the palm up, eased; his head to the animal's
    S.k = clamp(S.k + (S.held ? dt : -dt) / HELD.out); const k = smooth(S.k), M = P.moves; if (!bend.on) { if (k > 0.001) { const p = plan(); HOLDS.hands[1] = [p.x - p.wx * HELD.palm, p.y - 0.02 - 0.3 * (1 - k), p.z - p.wz * HELD.palm]; HOLDS.fingers[1] = [p.wx, 0.08, p.wz]; HOLDS.share[1] = k; P.setHold(M, HOLDS); } else M.hold = null; M.bow = HELD.lean * k; if (face) { aim.set(...face); M.look = aim; } else M.look = null; }
    P.update(dt, { move, run: run && !S.held, yaw: V.yaw }); P.c.root.visible = !seenOwn; if (arms) { if (seenOwn && (k > 0.02 || bend.on)) { P.c.root.visible = true; arms.show(true); for (const o of bodyMeshes()) o.visible = false; } else { arms.show(false); for (const o of bodyMeshes()) o.visible = true; } }
    me.x = P.pos.x; me.z = P.pos.z; me.y = P.pos.y; me.yaw = V.yaw - Math.PI; const s = wants(); S.sign = s; T.tell(S.tell === 'light' ? 'light' : 'nothing'); T.look(S.held ? S.target : (before(14)[0] || {}).id || 0); if (free) { sign.panel.show(false); sign.panel.update(dt); return null; }
    // the camera
    const L = ext?.look || { dx: look.dx, dy: look.dy }, tall = innerHeight > innerWidth, fov = tall ? VIEW.tall : VIEW.fov; look.dx = look.dy = 0; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } if (S.own) S.pitch = clamp(S.pitch - L.dy * VIEW.tilt, VIEW.down, VIEW.up); V.update(dt, { feet: P.pos, heading: S.own ? V.yaw : P.heading, speed: S.own ? 0 : P.speed, look: S.own ? { dx: L.dx * VIEW.turn / P.CAM.turn, dy: 0 } : L, zoom: S.own ? 0 : zoom }); zoom = 0;
    q1.copy(camera.quaternion); right.set(1, 0, 0).applyQuaternion(q1).setY(0).normalize(); p1.copy(camera.position).addScaledVector(right, VIEW.side); const low = isle.heightAt(p1.x, p1.z) + 0.35; if (p1.y < low) p1.y = low;
    S.ownK = clamp(S.ownK + (S.own ? dt : -dt) / VIEW.glide); const g = smooth(S.ownK); eye.set(P.pos.x + Math.sin(V.yaw) * VIEW.ahead * k, P.drawnY + VIEW.eye, P.pos.z + Math.cos(V.yaw) * VIEW.ahead * k); aim2.set(Math.sin(V.yaw) * Math.cos(S.pitch), Math.sin(S.pitch), Math.cos(V.yaw) * Math.cos(S.pitch)).add(eye); q0.setFromRotationMatrix(M4.lookAt(eye, aim2, UP)); camera.position.lerpVectors(p1, eye, g); camera.quaternion.slerpQuaternions(q1, q0, g);
    camera.updateMatrixWorld(); if (s) { sign.set(s.dull ? '' : 'E', s.text, !!s.dull); sign.hang(camera, { x: s.at[0], y: s.at[1], z: s.at[2] }, 0.32, innerHeight, 26); } sign.panel.show(!!s); sign.panel.update(dt);
    return S.own ? true : [P.pos.x, P.pos.y + 1.1, P.pos.z];
  }
  let meshes = null; const bodyMeshes = () => { if (!meshes) { meshes = []; const own = new Set((arms ? arms.list : []).map((q) => q.q)); P.c.root.traverse((o) => { if (o.isMesh && !own.has(o) && o.name !== 'own arms') meshes.push(o); }); } return meshes; };

  // ---- the window ----
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, all = [];
  const chip = (text, tip, fn, on = null) => { const b = el('button', 'chip', text); b.type = 'button'; b.title = tip; b.onclick = () => { fn(b); show2(); }; if (on) all.push([b, on]); return b; };
  const sec = (head, ...rows) => { const s = el('div', 'cw-sec'); s.append(el('div', 'cw-h', head), ...rows.map((r) => { if (!Array.isArray(r)) return r; const q = el('div', 'cw-row'); q.append(...r); return q; })); menus.body('tame').append(s); };
  const note = el('div', 'cw-sum', ''), nearest = el('div', 'cw-sum', ''), page = el('div', 'cw-sum', ''); page.style.whiteSpace = 'pre-line'; nearest.style.whiteSpace = 'pre-line'; const pick = (list, get, set) => Object.entries(list).map(([k, [name, tip]]) => chip(name, tip, () => set(k), () => get() === k));
  if (menus) {
    sec('Berries', note, [chip('Take 30 berries', 'Berries on you, out of nowhere', () => { S.have += 30; }), chip('Stand by one', 'Puts you before the nearest plant eater that would come', () => standBy()), chip('Offer', 'What the sign says: hold out, put down, or fill. Or press E', () => use())]); sec('The nearest animal', nearest);
    sec('How you give them', pick(GIVES, () => S.give, (k) => give(k))); sec('How you can tell', pick(TELLS, () => S.tell, (k) => { S.tell = k; }), page); sec('How long it takes', pick(LONGS, () => T.way(), (k) => T.way(k))); sec('What a tame one does first', pick(FIRSTS, () => S.first, (k) => { S.first = k; for (const m of T.list()) if (m.tame) firstOf(m.id); }));
  }
  function give(k) { if (S.held) letGo(); S.give = k; if (k === 'trough' && !S.trough) putTrough(); }
  function standBy(kind = null, off = 6, id = 0) { if (!P) return null; const o = T.offers(P.pos.x, P.pos.z, 400).find((q) => (id ? q.id === id : (q.may || q.why === 'far') && (!kind || q.kind === kind))); if (!o) { S.said = 'None about just now.'; return null; } const a = isle.near(o.x, o.z, 3).animals.find((q) => q.id === o.id); if (!a) return null; const far = a.long / 2 + off; for (const t of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 3]) { const h = a.heading + t, x = a.x + Math.sin(h) * far, z = a.z + Math.cos(h) * far; if (isle.waterDepthAt(x, z) > 0.2 || things(isle.near(x, z, 1.5)).length) continue; stand(x, z, Math.atan2(a.x - x, a.z - z)); return o.id; } return null; }
  const pct = (v) => Math.round(v * 100) + ' of 100';
  function show2() {
    if (!menus || !menus.isOpen('tame')) return; for (const [b, on] of all) b.classList.toggle('on', !!on()); note.textContent = !P ? 'The person is on his way ...' : `${S.have} berries on you.` + (S.said ? ' ' + S.said : ''); if (!P) return;
    const o = T.offers(P.pos.x, P.pos.z, 60).find((q) => q.may || ['full', 'afraid', 'asleep', 'far', 'busy', 'water'].includes(q.why)), m = o && T.of(o.id); nearest.textContent = !o ? 'No plant eater within 60 metres.' : `${o.name}, ${Math.round(o.off)} metres off. ` + (o.may ? `It would come, and eat ${o.wants} berries now.` : (WHYS[o.why] || '') + '.') + `\nTrust: ${pct(o.trust)}${o.tame ? ', tame' : ''}.` + (m ? ` It is ${m.doing || 'at its own life'}.` + (m.tame ? `\nFood ${m.food}, water ${m.water}, health ${m.health}.` + (m.need ? ' It needs ' + (m.need === 'food' ? 'food' : 'water') + '.' : '') : '') : '');
    page.textContent = S.tell !== 'page' ? '' : T.list().filter((q) => q.trust > 0).map((q) => `${q.name}: trust ${Math.round(q.trust * 100)}${q.tame ? `, tame; food ${q.food}, water ${q.water}, health ${q.health}` : ''}`).join('\n') || 'None yet.'; page.style.display = S.tell === 'page' ? '' : 'none';
  }
  return { S, T, show, frame, holdOut, letGo, setDown, putTrough, pour, use, give, standBy, stand, before, palm, wants, get bend() { return bend; }, get P() { return P; }, get V() { return V; }, get arms() { return arms; }, get coming() { return coming; } };
}
