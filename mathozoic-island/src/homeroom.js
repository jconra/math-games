// THE WAY HOME, AND HOME: once the machine has power enough it makes the whole ball again. What was sliced away is filled in with light, room by room; and where the conference room was cut there is
// the ball's own skin to walk through. On the other side is that same room, whole, the lamps on, everyone getting up out of their chairs, and the big screen. The way stays open: one walks through
// it to and fro as often as one likes, and nothing on the island is touched by it (the same lab, labs/wormhole/lab.js setAfter, before and after). He: "I like the way everything is sliced around the sphere."
//   const R = makeRoom({ G, S, world, front, fill })      fill(text): the words' {me}, {mate}, ... filled in
//   R.grow(k)   0..1: the light goes out from the gap and fills in what is gone (home.js, while the machine runs)      R.open(fresh)   from now on it is there
//   R.inside    you are at home      R.busy      a step through it, just now      R.before, R.mate   as gather.js asks      R.step(dt), R.keys()
import * as THREE from 'three';
import { EXPOSURE } from '../../labs/wormhole/stand.js?v=1';
import { setDoors } from '../../pi-nebula/kit/layout.js';
import { makeCrew } from '../../pi-nebula/kit/crew.js';
import { STAND } from '../../pi-nebula/src/player.js';
import { SIT, leanOf } from '../../pi-nebula/src/seatsteps.js';
import { setHold } from '../../pi-nebula/src/moves.js';
import { settle } from './people.js?v=18';
import { EVERYONE, CAST, recipeOf } from './cast.js?v=8';
import { ghost, makeShade, partOf } from './light.js?v=4';
import { LOOKS, SHEET } from './slidepaint.js?v=10';
import { HOME } from './rules_home.js?v=13';
import { WAY } from './quality.js?v=20';
import { welcome, sideOf, across as mayCross } from './homeplain.js?v=15';
import { makeFill, makeFilm, makeShell } from './homelight.js?v=14';
import { Panel } from '../../labs/holo-ui/holo.js?v=10';
import { drawFrame } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf } from '../../labs/holo-ui/type.js?v=4';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export function makeRoom({ G, S, world, front, fill }) {
  const { scene, camera, renderer, me, partner, people, view, sounds, carry, isle, building: lab, gather } = G, R = HOME.way, P3 = G.worldOf, B = lab.S.ball, V = new THREE.Vector3();
  const inPlan = new THREE.Group(); inPlan.matrixAutoUpdate = false; inPlan.matrix.copy(lab.root.matrixWorld); world.add(inPlan); let made = null, light = 0, lit = 0, reach = 0, busy = null, veil = 0, was = null, home = null, on = false, slidesAt = -1, slideT = 0, cards = null, base = null, idle = 0, shone = false;
  function make() { if (made) return made; const F = makeFill(lab.shapes.before.shade, B), box = { x: [-5.96, 5.96], y: [0.02, R.high] }, S1 = makeFilm(B, { ...box, side: -1 }, false); const shell = makeShell(); shell.mesh.position.set(B.x, B.y, B.z); inPlan.add(F.mesh, S1.mesh, shell.mesh); return made = { F, film: S1, shell, names: [sign('Home', 1), sign('The island', -1)] }; }
  // (what is through there, in letters of light before it: on the island's side and on home's)
  function sign(text, side) { const size = 30, w = Math.ceil(widthOf(text, size)) + 40, h = 58, p = new Panel({ w, h, order: 30, items: false, draw: (g) => { drawFrame(g, 0, 0, w, h, { cut: [12, 0, 12, 0], inner: 0, grid: 0, film: 0.5 }); write(g, text, w / 2, 41, size, { align: 'center', colour: '#ffffff' }); } }); p.group.scale.setScalar(0.0048); for (const x of [2.3]) p.group.position.set(x, 2.35, B.z - Math.sqrt(B.r ** 2 - x * x - (2.35 - B.y) ** 2) + side * 0.35); p.group.rotation.y = side > 0 ? 0 : Math.PI; inPlan.add(p.group); return p; }
  // (a soft light over everything while one goes through: the lab's own pale blue, never white)
  const over = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 }, uT: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main() { vU = position.xy; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: 'varying vec2 vU; uniform float uK, uT; void main() { float r = length( vU ), ring = pow( 0.5 + 0.5 * sin( 26.0 * pow( r + 0.05, 0.6 ) - uT * 9.0 ), 3.0 ); vec3 c = mix( vec3( 0.20, 0.45, 0.72 ), vec3( 0.62, 0.86, 1.0 ), 0.35 * ring + 0.5 * exp( - r * 1.7 ) ); gl_FragColor = vec4( c, uK * ( 0.9 + 0.1 * ring ) ); }' })); over.frustumCulled = false; over.renderOrder = 90; over.visible = false; front.add(over);

  // ── everyone ── the five who stayed at home: made one at a time while the way opens, in the chairs they sat in, and up out of them as you come in
  const crowd = []; let making = null; const places = lab.places(), at = P3, heading = lab.heading;
  function gatherCrowd() {
    return making ||= (async () => { const ids = EVERYONE.filter((id) => id !== people.two.me.id && id !== people.two.partner.id), floor = places.way[0].y; for (const id of ids) { const c = await makeCrew(people.lib, recipeOf(id)); c.root.visible = false; scene.add(c.root); const s = settle(c, id, EVERYONE.indexOf(id), { seats: places.seats, floor, at, heading }); s.floor = floor; s.wait = 0.5 + crowd.length * 0.42 + Math.random() * 0.2; const sh = makeShade(c, lab.lit); sh.set(partOf({ inside: true, power: true }), { env: 3, secs: 0 }); crowd.push(s); for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r)); } })().catch((e) => console.error(e));
  }
  // (up on their feet they clap, each at a pace of their own; every clap is heard as those two hands meet)
  const CLAP = { after: 0.35, secs: [2, 2.9], pace: [3.2, 4.5], opens: 0.13, meet: 0.034, high: 1.2, ahead: 0.27 }, HANDS = { hands: [[0, 0, 0], [0, 0, 0]], palms: [[-1, 0, 0], [1, 0, 0]], fingers: [[-0.12, 0.72, 0.68], [0.12, 0.72, 0.68]], elbows: [[0.55, -0.75, -0.3], [-0.55, -0.75, -0.3]], share: [1, 1], local: true };
  function claps(s, dt) {
    const U = s.up2, M = s.moves, t = U.t - SIT.rise - CLAP.after; U.pace ||= CLAP.pace[0] + Math.random() * (CLAP.pace[1] - CLAP.pace[0]); U.claps ||= CLAP.secs[0] + Math.random() * (CLAP.secs[1] - CLAP.secs[0]); if (t < -CLAP.after || U.done) return;
    if (t > U.claps) { M.hold = null; U.done = true; return; } const was = U.beat || 0, size = s.c.size || 1; if (t > 0) U.beat = was + dt * U.pace * (1 + 0.12 * Math.sin(U.t * 5 + U.pace * 9)); const f = (U.beat || 0) % 1, gap = (CLAP.meet + CLAP.opens * (t > 0 ? Math.sin(Math.PI * f) : 0.7)) * size;
    for (const i of [0, 1]) { const h = HANDS.hands[i]; h[0] = i ? -gap : gap; h[1] = (CLAP.high - (i ? 0.02 : 0)) * size; h[2] = CLAP.ahead * size; } setHold(M, HANDS);
    if (t > 0 && Math.floor(U.beat) > Math.floor(was)) sounds.play('claps', { at: V.set(0, CLAP.high * size, CLAP.ahead * size).applyQuaternion(s.c.root.quaternion).add(s.c.root.position).clone(), k: 0.75 + Math.random() * 0.35 });
  }
  const step = { move: 'rise', secs: SIT.rise }; function person(s, dt, eyes) {
    const M = s.moves; s.t2 = (s.t2 || 0) + dt; if (!s.sits || s.t2 < s.wait) { if (s.sits || !s.up2) return s.step(dt, { look: eyes, do: !s.sits && s.t2 > 1.2 && s.t2 < 6 ? 'speak' : null }); }
    if (!s.up2) { s.up2 = { t: 0, from: s.at.clone().setY(s.floor), h: s.heading + s.turned }; sounds.play('chair', { at: s.up2.from.clone() }); { const [, pz] = G.planOf(V.set(s.at.x + Math.cos(s.heading), 0, s.at.z - Math.sin(s.heading))), k = pz < G.planOf(s.at)[1] ? 0.46 : -0.46; s.to = s.up2.from.clone().add(V.set(Math.sin(s.heading) * 0.16 + Math.cos(s.heading) * k, 0, Math.cos(s.heading) * 0.16 - Math.sin(s.heading) * k)); } s.aim = s.look.clone(); M.sitting = false; M.talk = null; M.hold = null; M.bow = 0; s.c.play(STAND, { fade: SIT.rise * 0.8, speed: 0.84 + (s.id.charCodeAt(1) % 5) * 0.05 }); }
    // (up over their feet and out beside the chair, on the side away from the skin, then round toward you, a little each)
    const U = s.up2; U.t += dt; const u = Math.min(1, U.t / SIT.rise), e = ss(u), want = Math.atan2(eyes.x - s.to.x, eyes.z - s.to.z), d = Math.atan2(Math.sin(want - U.h), Math.cos(want - U.h)); s.c.root.position.lerpVectors(U.from, s.to, e); M.lean = u < 1 ? leanOf(step, u) : 0; if (M.bed) { M.bed.legs = M.bed.footK = 1 - ss(u / 0.8); if (u >= 0.8) M.bed = null; }
    if (u > 0.7 && Math.abs(d) > 0.5) U.h += Math.sign(d) * Math.min(Math.abs(d) - 0.5, dt * 1.6); s.c.root.rotation.set(0, U.h, 0); s.aim.lerp(eyes, 1 - Math.exp(-dt * 6)); M.look = s.aim; s.c.lookAt?.(s.aim); M.stand = u; claps(s, dt); M.talk = U.done && U.t > 1.4 + s.wait && U.t < 6 ? 'speak' : null; s.c.update(dt);
  }

  // ── the big screen ── the opening's own look: deep blue, the wormhole's rings behind white letters
  const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif'; let back = null; const sheets = [0, 1].map(() => null);
  function paint(s, secs = 0.6) {
    const [w, h] = SHEET, i = slidesAt % 2, q = sheets[i] ||= (() => { const c = document.createElement('canvas'); [c.width, c.height] = SHEET; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, t }; })(), g = q.c.getContext('2d'), L = LOOKS.A; if (!back) { back = document.createElement('canvas'); [back.width, back.height] = SHEET; L.back(back.getContext('2d')); } g.drawImage(back, 0, 0);
    const put = (t, x, y, px, c, bold, wide) => { g.font = `${bold ? 600 : 400} ${px}px ${FONT}`; const m = g.measureText(t).width; if (m > wide) g.font = `${bold ? 600 : 400} ${px * wide / m}px ${FONT}`; g.fillStyle = c; g.textAlign = 'left'; g.fillText(t, x, y); }, pic = s.picture && base, wide = pic ? 560 : 1040, lines = (s.lines || []).map(fill), y0 = pic ? 380 : 400 - lines.length * (lines.length > 3 ? 42 : 34); put(fill(s.big), 96, y0, pic ? 100 : 176, L.ink, true, wide); const M = lines.length > 3 ? 66 : 96; lines.forEach((t, k) => put(t, 104, y0 + 112 + k * M * 1.2, M, L.soft, false, wide));
    if (pic) { g.save(); g.translate(1130, 392); g.rotate(0.02); g.fillStyle = '#eef6fb'; g.fillRect(-378, -245, 756, 520); g.drawImage(base, -360, -227, 720, 450); g.restore(); } q.t.needsUpdate = true; lab.slide(q.t, secs);
  }
  function next() { if (!cards) return; if (slidesAt < cards.length - 1) { slidesAt++; slideT = 0; paint(cards[slidesAt]); sounds.play('card opens'); } }

  // ── pictures through the skin ── home as it is seen from here, and the island as it is seen from there; and one of all you have built, from outside, for the big screen
  const eye = new THREE.PerspectiveCamera(60, 1.75, 0.1, 400), pics = {}; const owed = []; let wash = 0, homeSeen = false, faced = 0, first = null; const mid = P3([B.x, B.y, B.z]).clone(), hd = new THREE.Vector3();
  // (drawn on the screen's own canvas and copied off it, before the frame itself is drawn over it: into a texture of its own every shader there is would have had to be made a second time, a stop of
  // seconds. So what is kept is just as the screen shows it, and is not lit again by the skin)
  const size = new THREE.Vector2(), corner = new THREE.Vector2(), port = new THREE.Vector4(); function shoot(name) {
    renderer.getDrawingBufferSize(size); const w = Math.min(1024, size.x), h = Math.min(size.y, Math.round(w * 0.41)), pr = renderer.getPixelRatio(); let T = pics[name]; if (!T || T.image.width !== w || T.image.height !== h) { T?.dispose(); T = pics[name] = new THREE.FramebufferTexture(w, h); T.minFilter = T.magFilter = THREE.LinearFilter; T.generateMipmaps = false; }
    eye.aspect = w / h; eye.updateProjectionMatrix(); eye.updateMatrixWorld(); const s = G.signs.group.visible, au = renderer.shadowMap.autoUpdate; world.visible = false; G.signs.group.visible = false; renderer.shadowMap.autoUpdate = false; renderer.getViewport(port); renderer.setViewport(0, 0, w / pr, h / pr); renderer.setScissor(0, 0, w / pr, h / pr); renderer.setScissorTest(true);
    // (without the two of you: your partner's head was as large as a tree in the one of the island, and in the one of home you both stood there already)
    const both = [me.c.root, partner.c.root], was = both.map((o) => o.visible); for (const o of both) o.visible = false; renderer.render(scene, eye); both.forEach((o, i) => { o.visible = was[i]; });
    renderer.copyFramebufferToTexture(corner, T); renderer.setScissorTest(false); renderer.setViewport(port); renderer.shadowMap.autoUpdate = au; world.visible = true; G.signs.group.visible = s; return T;
  }
  // (the picture for the big screen is the screen's own, taken as the view stands out there: no letters of light on it; kept small in the save, for whoever comes home another day)
  function outside() {
    const f = G.signs.group.visible; world.visible = false; G.signs.group.visible = false; renderer.render(scene, camera); world.visible = true; G.signs.group.visible = f; const src = renderer.domElement, c = document.createElement('canvas'), a = 1.6, cut = src.width / src.height > a ? [src.height * a, src.height] : [src.width, src.width / a]; c.width = 480; c.height = 300; c.getContext('2d').drawImage(src, (src.width - cut[0]) / 2, (src.height - cut[1]) / 2, ...cut, 0, 0, 480, 300); base = c;
    c.toBlob((b) => { const r = new FileReader(); r.onload = () => { S.base = r.result; G.saved(); }; r.readAsDataURL(b); }, 'image/jpeg', 0.6);
  }
  function had() { if (base || !S.base) return; const im = new Image(); im.onload = () => { base ||= im; }; im.src = S.base; }
  // (what stands outside, seen from a little way off, up in the air: the lab and everything round it)
  function pose() {
    const L = G.lab, near = isle.near(L.x, L.z, 45), built = near.pieces || [], c = [0, 0]; for (const p of built) { c[0] += p.x / built.length; c[1] += p.z / built.length; } const out = built.length ? Math.atan2(c[0] - L.x, c[1] - L.z) : L.heading, d = 30; let best = null;
    // (of all the ways round it the one with the fewest trees before it; what you have built in the foreground, if it can be)
    for (let k = 0; k < 24; k++) { const a = out + 0.62 + k / 24 * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a), x = L.x + sx * d, z = L.z + sz * d; let bad = 0.8 * (1 - Math.cos(a - out)); for (const t of near.trunks) { const u = (t.x - L.x) * sx + (t.z - L.z) * sz, v = Math.abs((t.x - L.x) * sz - (t.z - L.z) * sx); if (u > 8 && u < d + 6) bad += Math.max(0, 1 - v / (7 + u * 0.12)) * (t.height > 5 ? 1.6 : 0.5); } if (!best || bad < best.bad) best = { bad, x, z }; }
    return { pos: new THREE.Vector3(best.x, Math.max(isle.heightAt(best.x, best.z) + 9, L.y + 11), best.z), look: new THREE.Vector3(L.x, L.y + 1.6, L.z) };
  }
  const from = (p, q, fov, near, far) => { eye.fov = fov; eye.near = near; eye.far = far; eye.position.copy(p); eye.lookAt(q); eye.updateMatrixWorld(); };
  // (the lab as it was before the experiment, or after it. Each change puts its lamps out: back on the island they are as the power board has them)
  function before(yes) { lab.setAfter(!yes); if (!yes && G.of.power?.on('lamps')) lab.power(true, { now: true }); }
  // HOME MADE READY A LITTLE AT A TIME, while the machine climbs: the shaders of what stands only there (whoever goes on from a save has never seen it), its pictures and its people, one thing a frame.
  // Drawn all new at once it was a stop of three and a half seconds
  let warm = null, isWarm = false; const frame = () => new Promise((r) => requestAnimationFrame(r));
  function ready() {
    return warm ||= (async () => {
      await lab.whole?.();          // (a saved game: the building as it was before the ball, main.js OVER)
      const seen = new Set(), done = new Set(); async function all(root) {
        const ones = []; root.traverse((o) => { if (!o.isMesh && !o.isPoints && !o.isLine) return; const k = [].concat(o.material).map((m) => m.uuid).join() + (o.isInstancedMesh ? 'i' : '') + (o.isSkinnedMesh ? 's' : ''); if (!seen.has(k)) { seen.add(k); ones.push(o); } });
        for (const o of ones) {
          const kids = o.children; o.children = []; let got; try { got = renderer.compileAsync(o, camera, scene); } finally { o.children = kids; } await got; await frame();
          for (const m of [].concat(o.material)) { const g = renderer.properties.get(m).currentProgram; if (g && !done.has(g)) { done.add(g); g.getUniforms(); } for (const k in m) { const t = m[k]; if (t && t.isTexture && t.image && !t.isRenderTargetTexture && !done.has(t)) { done.add(t); renderer.initTexture(t); await frame(); } } }
        }
      }
      await all(lab.root); await gatherCrowd(); for (const c of crowd) await all(c.c.root); isWarm = true;
    })().catch((e) => { console.error(e); isWarm = true; });
  }
  // the two sides of the skin, each as it is seen through it from the other: the jungle past the cut, and the whole room at home with everyone in it
  function ofIsle() { from(P3([0.6, 1.6, -10.4]), P3([0.2, 1.55, -19]), 62, 0.1, isle.far); isle.show(true); lab.look(eye); shoot('isle'); }
  function ofHome() { const e = [renderer.toneMappingExposure], doors = lab.built.doors.map((d) => d.t), seen = crowd.map((s) => s.c.root.visible), out = !on; if (out) { timed(() => before(true), 'to before'); lab.exposure(EXPOSURE); renderer.toneMappingExposure = EXPOSURE; for (const s of crowd) s.c.root.visible = true; if (!cards) { slidesAt = 0; paint(welcome({ days: 1 })[0], 0.001); slidesAt = -1; lab.projector.step?.(0.1); } } from(P3([1.5, 1.6, -10.6]), P3([0.7, 1.5, -19]), 62, 1.9, 60); isle.show(false); lab.look(eye); timed(() => shoot('home'), 'home drawn'); if (out) { timed(() => before(false), 'to after'); lab.openDoor('machine', true); lab.openDoor('conf', true); lab.built.doors.forEach((d, i) => setDoors([d], doors[i])); if (!cards) lab.slide(null); lab.exposure(e[0]); renderer.toneMappingExposure = e[0]; crowd.forEach((s, i) => { s.c.root.visible = seen[i]; }); } }
  const took = [], timed = (f, name = f.name) => { const t = performance.now(); f(); took.push([name, Math.round(performance.now() - t)]); }; function shots() { const i = owed.findIndex((f) => f !== ofHome || isWarm || on); if (i >= 0) timed(owed.splice(i, 1)[0]); }

  const seenThrough = () => ({ picture: (on ? pics.isle : pics.home) || null });
  const humAt = P3([2.2, 1.4, -12.2]).clone();
  // ── through it ──
  const across = () => { const [x, z] = G.planOf(me.pos); return { x, z, zAt: made ? made.film.zAt(clamp(x, -5.9, 5.9), 1.1) : -12.5 }; };
  function go() { busy = { t: 0, to: on ? 'isle' : 'home', x: across().x }; sounds.play('charge', { k: 0.35 }); if (!on) ready(); G.saved(); }
  function swap() {
    const to = busy.to, x0 = across().x, s = Math.sign(x0) || 1, x = s * clamp(Math.abs(x0), to === 'home' ? 2.6 : 2.2, 4.4), z = made.film.zAt(x, 1.1); on = to === 'home'; S.home = on; before(on);
    const set = (P, a, b) => { const q = P3([a, 0, b]); P.pos.copy(q); P.drawnY = q.y; }; if (on) { set(me, x, z - 1.3); set(partner, x + s * 0.8, z - 1.9); lab.keepShut('conf', true); arrive(); } else { set(me, x, z + 1.1); set(partner, x - s * 0.9, z + 1.2); lab.openDoor('machine', true); lab.openDoor('conf', true); leave(); }
    // (the view is put down in the room you are in now, behind you on your side of the skin: at home toward the table and the screen, on the island toward the door)
    const ahead = on ? [-s * 0.4 - x, -17.6 - z] : [-x, -9.4 - z]; view.snap(me.pos, heading(Math.atan2(ahead[0], ahead[1]))); first = on ? { t: 0, s } : null;
    faced = 0; G.saved();
  }
  function arrive() { S.trips++; for (const s of crowd) { s.c.root.visible = true; } if (S.trips === 1 || !cards) { cards = welcome({ days: Math.max(1, carry.needs.day), pets: names(), picture: !!base }); slidesAt = -1; next(); } else { slidesAt = cards.length - 1; paint(cards[slidesAt]); } }
  function leave() { for (const s of crowd) s.c.root.visible = false; lab.slide(null); }
  // (your own animals, by the names they were given: the island's list of tame ones)
  const names = () => { try { return (isle.tame?.list?.() || []).filter((m) => m.tame && m.called).map((m) => m.called); } catch { return []; } };

  // THE VIEW NEVER DRIFTS BACK THROUGH THE SKIN: behind you it comes only as near to it as `keep`, on the side you are on; and where that is close behind your head it goes up a little, over you
  function hold() {
    const [x, z] = G.planOf(me.pos), here = on || (S.way && Math.abs(x) < 6 && z < -8.5 && Math.abs(me.pos.y - G.lab.y) < 0.6 && lab.indoors(me.pos)); if (!here) return; hd.set(me.pos.x, (me.drawnY ?? me.pos.y) + 1.6, me.pos.z); const l = camera.position.distanceTo(hd); if (l < 0.05) return;
    const k = sideOf(hd.toArray(), camera.position.toArray(), mid.toArray(), B.r, on ? -1 : 1, R.keep); if (k >= 1) return; camera.position.lerpVectors(hd, camera.position, k); const far = l * k; camera.position.y += 0.4 * clamp(1.4 - far, 0, 1) * clamp(l); camera.updateMatrixWorld(); if (!view.own) ghost(me.c, Math.min(view.body, clamp((camera.position.distanceTo(hd) - 0.4) / 0.22)));
  }
  // where the view stands as you come in, for the first moments: { pos, look, fresh }, or null (home.js moves it there and lets go of it again)
  const S1 = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fresh: false }; function firstView() { if (!first) return null; const F = R.first; S1.pos.copy(P3([F.at[0] * first.s, F.at[1], F.at[2]])); S1.look.copy(P3([F.look[0] * first.s, F.look[1], F.look[2]])); S1.fresh = !first.seen; first.seen = true; return S1; }

  let opened = false; const M = {   // (opened: the way stands open in this session: made alone does not say so, the skin is measured before it is lit when a game saved at home is opened)
    firstView, let() { first = null; }, get inside() { return on; }, get busy() { return !!busy; }, get cards() { return cards; }, get at() { return slidesAt; }, crowd, next, shots, make, pics, took, get base() { return base; }, get warm() { return isWarm; }, prepare: ready,
    pose, outside: () => owed.push(outside), sees: (what) => { if (what === 'home') homeSeen = true; owed.push(what === 'home' ? ofHome : ofIsle); }, wash(k) { wash = k; },
    grow(t) { const m = make(); lit = 1; light = 0.62; reach = t < 1 ? 0 : B.r + ss((t - 1) / (R.grows - 1)) * 17; const r = 0.3 + 15 * Math.max(0, t / 1.6) ** 1.5; m.shell.set({ r, k: 0.42 * clamp(t * 4) * (1 - ss((r - B.r) / 1.5)) }); m.F.set({ r: reach, k: light }); m.film.set({ k: clamp((t - 1.2) * 2) }); },
    open(fresh) { make(); opened = S.way = true; lit = 1; reach = 40; if (!fresh) light = 0.3; lab.openDoor('conf', true); lab.openDoor('machine', true); made.shell.set({ r: 0, k: 0 }); if (!fresh) { had(); owed.push(ofIsle); } },
    // the islanders' save while at home: they are put back before the skin, on the island's side of it
    back() { const x = 2.2, z = make().film.zAt(x, 1.1); for (const [P, a, b] of [[me, x, z + 0.9], [partner, x + 0.7, z + 0.7]]) { const q = P3([a, 0, b]); P.pos.copy(q); P.drawnY = q.y; } S.home = false; },
    before(dt, o) { if (!busy) return null; return { ...o, move: { x: 0, y: 1, mag: busy.done || busy.t < 0.45 ? 0.5 : 0 }, run: false, yaw: heading(busy.to === 'home' ? Math.PI : 0) }; },
    mate(dt) { if (busy) return { to: null, v: 0, face: heading(busy.to === 'home' ? Math.PI : 0), look: null }; if (!on) return null; const [x, z] = G.planOf(me.pos), s = Math.sign(x) || 1, q = P3([clamp(x + (Math.abs(x) > 4 ? -s : s) * 0.95, -5.4, 5.4), 0, clamp(z - 0.7, -18.2, -13.4)]), d = Math.hypot(q.x - partner.pos.x, q.z - partner.pos.z); return { to: d > 0.5 ? [q.x, q.z] : null, v: d > 0.5 ? Math.min(1.9, 0.4 + d) : 0, face: heading(Math.PI + 0.1), look: at([0, 1.7, -19.5]) }; },
    step(dt) {
      if (S.way && !opened) M.open(false); if (!made) return; if (first && (first.t += dt) > R.first.secs) first = null; const { x, z, zAt } = across(), d = Math.abs(z - zAt), room = Math.hypot(me.pos.x - G.lab.x, me.pos.z - G.lab.z) < 60; if (lit && !busy) light += ((on ? 1 : 0.3) - light) * (1 - Math.exp(-dt * 0.7));
      // (the skin and its letters only for an eye on the same side of it as you are: just through it the view is still behind it, and would see nothing but its back)
      const [cx, cz] = G.planOf(camera.position), inner = cz > made.film.zAt(clamp(cx, -5.9, 5.9), 1.4); faced += ((inner !== on ? 1 : 0) - faced) * (1 - Math.exp(-dt * 14));
      hold(dt); if (S.way) made.F.set({ r: on ? 0 : Math.min(reach, WAY.value), k: room ? light : 0 }); if (S.way || on) made.film.set({ k: room ? clamp(light * 3.4) * faced : 0, ...seenThrough(), push: busy ? ss(busy.t / 0.4) * 0.8 : 0.25 * clamp(1 - d / 2.5) });
      if (S.way && !busy && was && Math.abs(x) < 5.95 && Math.abs(me.pos.y - G.lab.y) < 0.6) { const side = on ? -1 : 1; if ((on ? z > zAt - 0.42 : z < zAt + 0.42) && (was[1] - zAt) * side > 0.3) go(); if (!on && d < 9) ready(); } was = busy ? null : [x, z];
      // (home is bright: by night, with the lamps off, its light comes in here by the way and lies on the room)
      const L = G.of.defence?.lamps, shine = !!(L && S.way && room && !on); if (shine) { const q = P3([0, 1.7, made.film.zAt(0, 1.7) + 0.6]); L.put('way', { x: q.x, y: q.y, z: q.z, ...R.shine, power: R.shine.power * clamp(light * 3.4) }); } else if (shone) L?.take('way'); shone = shine;
      if (S.way && room && !on) sounds.keep('home way', 'lab hums', { at: humAt, k: 0.5 });
      if (busy) { busy.t += dt; veil = busy.done ? 1 - ss((busy.t - busy.done) / 0.9) : ss(busy.t / 0.38); if (!busy.done && mayCross({ t: busy.t, to: busy.to, warm: isWarm })) { timed(swap); busy.done = busy.t; } if (busy.done && busy.t - busy.done > 0.9) { busy = null; veil = 0; } } over.material.uniforms.uK.value = veil; over.material.uniforms.uT.value += dt; const w = Math.max(veil, wash); over.material.uniforms.uK.value = w; over.visible = w > 0.002; 
      // (letters are never seen from behind: from there they are not drawn at all)
      made.names.forEach((p, i) => { const own = i === 1; p.show(!busy && lit && S.way && own === on && d < 9); p.update(dt); if ((cz - p.group.position.z) * (own ? -1 : 1) < 0.05) p.group.visible = false; });
      if (on) { const E = people.headOf(me, V).clone(); for (const s of crowd) person(s, dt, E); if (!busy || busy.done) { slideT += dt; if (slidesAt >= 0 && slidesAt < cards.length - 1 && slideT > R.slide) next(); if (slideT > 2 && !homeSeen) { homeSeen = true; owed.push(ofHome); } }
        // (nobody walks through anybody)
        for (const P of [me, partner]) for (const s of crowd) { const q = s.c.root.position, dx = P.pos.x - q.x, dz = P.pos.z - q.z, d = Math.hypot(dx, dz); if (d < 0.52 && d > 1e-3) { P.pos.x += dx / d * (0.52 - d); P.pos.z += dz / d * (0.52 - d); } } }
      else if (S.way && !busy && d < 9 && isWarm && !homeSeen) { homeSeen = true; owed.push(ofHome); }
    },
    veiled: () => veil > 0.002,
  };
  if (S.home) M.back(); return M;
}
