// THE SCARY START, as it is seen and heard: the Tyrannosaurus before the door with the head researcher hung up in its front teeth by the back of his coat (taken.js: when, where, which way it goes, how he swings).
//   const K = await makeTakenView({ THREE, renderer, scene, isle, lib, sounds, camera, door, day, say, dress })      made under the white, as you land
//      door: { x, y, z, heading }: the middle of the doorway, its floor, the way out of it; day(): how light it is out, 0..1; say(line): your partner says one of theirs; dress(c): the room's light put on a person as on the others
//   K.frames(dt, look, move)      before the view moves: through your own eyes as the door opens, for the doorway would hide it from behind you, and round to it; yours from your first look round, and from behind you again a few steps on
//   K.step(dt, { door, you, eye })      once a frame, after the view has moved (it shakes the picture a little as its feet come down)      K.done: it is over, and everything of it let go
//   K.leave(): gone at once, behind a blink      K.solid: what of it stops a walker (stops.js W.also)      K.lends: the view is through your own eyes only because of this
//   K.quiet: nothing of ours in the picture yet (the small map, the signs): till it has gone into the trees
// It is the page's own, not the simulation's: nothing on the island can get at it, nor it at anybody. It is let go only far off, or out of sight behind the trees.
// HOW HE HANGS. The cloth is drawn up to between its teeth from the back of his collar: the coat's own corners there, each by how near it is, moved in the coat's own rest (so his shadow and the light on it
// are right), and put back by nobody: the coat is this one's alone. Where the teeth are is asked each time of the head and the jaw as they are drawn (biteOf below: the front of its
// mouth, found in the model's own skin), and its neck is bent to hold him lower by labs/dino/mouthto.js; never a place worked out beforehand.
import { Body } from '../../labs/dino/bodies.js?v=22';
import { makeStance } from '../../labs/dino/keepclear.js?v=4';
import { makeMouth } from '../../labs/dino/mouthto.js?v=3';
import { drawScale } from '../../labs/dino/models.js?v=4';
import { makeCrew } from '../../pi-nebula/kit/crew.js';
import { addMoves } from '../../pi-nebula/src/moves.js';
import { recipeOf } from './cast.js?v=8';
import { makeShade } from './light.js?v=4';
import { felt } from './bigone.js?v=10';
import { makeTread } from './tread.js?v=1';
import { TAKEN, WAY, makeTaken, whereStands, wayOff, wayOn, along, makeSwing, limbs, hardAt, frightFrom, paceOf, makeGone, solidOf, closerBy } from './taken.js?v=2';

// (the bite: how far in behind the tip of its jaw the cloth is held, and how far up over the lip, behind the upper teeth, how far before the snout's tip he hangs down, how far under the teeth his collar is; the coat: how wide what is held is, how far
// round it the cloth is drawn up, and how much of his shoulders goes with it; metres. hung: how far his shoulders are pulled up and his head pushed forward, rad. shake: how much the picture shivers right beside it)
const BITE = { in: 0.01, up: 0.07, out: 0.16, drop: 0.3 }, COAT = { hold: 0.08, tent: 0.17, yoke: 0.42, share: 0.3 }, HUNG = { shoulders: 0.38, head: 0.2 }, SHAKE = { far: 60, much: 0.035 };
const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

export async function makeTakenView({ THREE, renderer, scene, isle, lib, sounds, camera, view, door, wait = 0, day = () => 1, say = () => null, dress = () => {}, drops = false }) {
  await isle.loaded; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), L = isle.L, ground = (x, z) => isle.heightAt(x, z), planted = isle.plants.planted, group = new THREE.Group(); group.name = 'taken';
  const at = whereStands({ L, ground, planted, door }), way = wayOff({ L, ground, planted, door, from: at });
  const other = drops ? await import('./takendrop.js?v=7') : null, lets = other && other.dropAt({ planted, way, along, nose: 5.9 }); let own = null;          // (the other way it could end, for looking at)
  // ── it ──
  const M = isle.models.get(TAKEN.model), walks = isle.clipsOf(TAKEN.model).Walk[1], runs = isle.clipsOf(TAKEN.model).Run[1], big = 12.3 / M.len, B = new Body(M, big), stance = makeStance({ L, ground, bed: ground }), mouth = makeMouth(stance), skull = B.o.getObjectByName('head'), tread = makeTread(); group.add(B.o); let bite = null;
  const high = Math.max(3, Math.min(TAKEN.high, door.y + TAKEN.under - ground(at.nose[0], at.nose[1])));
  const X = { x: at.x, z: at.z, yaw: at.yaw, s: 0, v: 0, t: 0, turn: 0, low: 1 }, clip = { idle: 0.7, go: 0 };
  // ── him ──
  const c = await makeCrew(lib, recipeOf(TAKEN.who)), moves = addMoves(c); dress(c); const shade = makeShade(c); c.play('Stand_Listen', { fade: 0 }); c.setExpression('surprised'); c.root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); group.add(c.root); c.update(0); c.root.updateMatrixWorld(true);
  const slung = ['ShoulderL', 'ShoulderR', 'Neck'].map((k) => { let o = null; c.root.traverse((p) => { if (p.isBone && p.name.replace(/[._]/g, '') === k) o = p; }); return o && { o, k, q: o.quaternion.clone(), on: false }; }).filter(Boolean);          // (hung by his coat: his shoulders up at his ears, his head pushed forward)
  const sling = () => { for (const s of slung) { s.q.copy(s.o.quaternion); s.on = true; const by = s.k === 'Neck' ? HUNG.head : s.k === 'ShoulderL' ? HUNG.shoulders : -HUNG.shoulders; s.o.parent.getWorldQuaternion(q1); s.o.getWorldQuaternion(q2).premultiply(Q.setFromAxisAngle(s.k === 'Neck' ? left : ahead, by)); s.o.quaternion.copy(q1.invert().multiply(q2)); s.o.updateMatrixWorld(true); } }, unsling = () => { for (const s of slung) if (s.on) { s.o.quaternion.copy(s.q); s.on = false; } };
  const coat = coatOf(THREE, c), swing = makeSwing(), sum = { t: 0 };
  moves.bed = { hips: V(0, 1, 0), feet: [V(), V()], pole: V(), ahead: V(), legs: 1, flat: 0, point: 0.35, hands: [V(), V()], elbows: [V(), V()], fingers: [V(), V()], palms: [V(), V()], arms: 1 };
  const T = makeTaken(), Q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = V(), b = V(), tip = V(), teeth = V(), face = V(), hang = V(), left = V(), up = V(), ahead = V(), hips = V(0, 1, 0), DOWN = V(0, -1, 0); let eyeAt = null, amp = 0, since = 9, wet = 0, unsaid = -1, stood = null, comes = 0, roar = null; const gone = makeGone();
  const K = { group, B, c, at, way, T, X, swing, coat, frames, open: 0, done: false, quiet: true, tip, teeth, get shake() { return amp * Math.exp(-since * 7) * SHAKE.much; }, step, dispose, leave,
    get solid() { return K.done || !group.visible ? [] : solidOf(X, B.o.position.y, own ? null : hips); }, get lends() { return G.mine && !G.over && !K.done; } };
  group.visible = false; isle.group.add(group); pose(0, null); pose(0.02, null);
  // (its pictures and its programs sent to the graphics card while the power is out, a few at a time, and only then in anyone's sight: else the first look at it stands still for a second or two)
  { const maps = new Set(), turn = () => new Promise((r) => setTimeout(r, 30)); group.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k in m) if (m[k] && m[k].isTexture && m[k].image && !m[k].isRenderTargetTexture) maps.add(m[k]); }); for (const t of maps) { renderer.initTexture(t); await turn(); }
    try { await renderer.compileAsync(group, camera, scene); } catch (e) { console.warn('the scary start: not made ready ahead', e); } for (const p of [...renderer.info.programs]) p.getUniforms(); group.visible = true; }
  // (the animals about it have seen it long before you do: they run now, while the power is out, and the door opens on an empty clearing, with their heads up further off)
  const scared = new Map(), scare = (from, r) => { for (const q of isle.near(from.x, from.z, r).animals) if (!q.young && (scared.has(q.id) ? X.t - scared.get(q.id) > TAKEN.herd.again && Math.hypot(q.x - from.x, q.z - from.z) < TAKEN.herd.close : scared.size < 40)) { scared.set(q.id, X.t); isle.scareOff(q.id, frightFrom(q, from), '', TAKEN.herd.secs); } }; let soon = 0.4;

  function bodyAt(dt, look) {
    const go = ease(X.s > 0 || X.v > 0 ? X.v / 1.2 : 0), run = ease((X.v - 4.5) / 3); clip.idle += dt * 0.85; clip.go += dt * (X.v / big) / (walks + (runs - walks) * run) / 1;
    const wn = M.clips.Walk.duration, rn = M.clips.Run.duration, idle = { clip: 'Idle', t: clip.idle % M.clips.Idle.duration, w: 1 - go }, u = clip.go / (wn + (rn - wn) * run) % 1, w = { clip: 'Walk', t: u * wn, w: go * (1 - run) }, r = { clip: 'Run', t: u * rn, w: go * run };
    const p = go < 0.001 ? { a: idle } : run < 0.001 ? { a: w, b: idle } : { a: r, b: w, c: idle }; if (go > 0.999 && p.b === idle) delete p.b;
    B.o.position.set(X.x, L.heightAt(X.x, X.z), X.z); B.o.rotation.set(0, X.yaw, 0); B.pose(p); if (!bite) { B.o.updateMatrixWorld(true); bite = biteOf(THREE, B); } stance.hold(B, { id: 7, x: X.x, y: L.heightAt(X.x, X.z), z: X.z, v: X.v }, X.yaw, p, X.t, look);
    // (held up till it goes, air under his shoes: its neck bent to it, from wherever the clip has it. Less so as it looks at you: a neck bent up takes the head with it, and it would look over you)
    B.o.updateMatrixWorld(true); if (X.low > 0.002) { const m = mouth.at(B); bite.at(tip, teeth, face); mouth.to(B, { x: m[0], y: m[1] - (tip.y - ground(tip.x, tip.z) - high) * ease(X.low) * (1 - 0.8 * ease(X.turn)), z: m[2] }, 1); B.o.updateMatrixWorld(true); } bite.at(tip, teeth, face);
  }
  function pose(dt, look) {
    bodyAt(dt, look); sum.t += dt; const hard = hardAt(sum.t), yaw = Math.atan2(face.x, face.z); left.set(face.z, 0, -face.x).normalize(); teeth.addScaledVector(face, -BITE.in); teeth.y += BITE.up; hang.copy(tip).addScaledVector(face, BITE.out);
    const u = sum.t * 2 * Math.PI, S = swing.step(dt, [hang.x, hang.y, hang.z], yaw, [Math.sin(u * 0.87) * hard, Math.sin(u * 0.71 + 1) * hard * 0.8], (Math.sin(u * 0.29) + 0.7 * Math.sin(u * 0.71 + 2)) * hard);
    unsling(); if (own) { own.step(dt); coat.draw(null); return; }
    // (his weight under where he is held: leaning forward in his coat, swung out as the line is, turned as he has turned)
    Q.setFromUnitVectors(DOWN, a.fromArray(S.d)).multiply(q1.setFromAxisAngle(b.set(0, 1, 0), S.yaw)).multiply(q2.setFromAxisAngle(b.set(1, 0, 0), S.lean)); c.root.quaternion.copy(Q); left.set(1, 0, 0).applyQuaternion(Q); up.set(0, 1, 0).applyQuaternion(Q); ahead.set(0, 0, 1).applyQuaternion(Q);
    const D = moves.bed, W = limbs(sum.t, hard, moves.body), put = (v, [l, h, f], from) => v.copy(from).addScaledVector(left, l).addScaledVector(up, h).addScaledVector(ahead, f); D.hips.copy(hips); D.pole.copy(ahead); D.ahead.copy(ahead);
    for (const i of [0, 1]) { const sg = i ? -1 : 1; put(D.feet[i], W.legs[i], hips); a.copy(hips).addScaledVector(up, 0.47).addScaledVector(left, sg * 0.18); put(D.hands[i], [W.arms[i][0] - sg * 0.18, W.arms[i][1], W.arms[i][2]], a); D.elbows[i].copy(left).multiplyScalar(sg).addScaledVector(up, -0.7).addScaledVector(ahead, -0.35); D.fingers[i].copy(ahead).addScaledVector(left, sg * 0.35).addScaledVector(up, 0.3).normalize(); D.palms[i].copy(up).negate(); const g = W.grab[i]; if (g > 0) { D.elbows[i].lerp(a.copy(left).multiplyScalar(sg * 0.8).addScaledVector(up, 0.75).addScaledVector(ahead, 0.45), g); D.fingers[i].lerp(a.copy(up).addScaledVector(left, -sg * 0.5).addScaledVector(ahead, -0.5), g).normalize(); D.palms[i].lerp(a.copy(left).multiplyScalar(-sg).addScaledVector(ahead, 0.2), g).normalize(); } }
    moves.look = eyeAt; if (eyeAt) c.lookAt?.(eyeAt); c.update(dt); c.root.updateMatrixWorld(true); sling(); c.root.updateMatrixWorld(true);
    // (and all of him moved so that his collar is where it is held: as far under the teeth as the cloth is drawn)
    coat.collar(a); b.copy(hang).addScaledVector(b.clone().fromArray(S.d), BITE.drop).sub(a); c.root.position.add(b); hips.add(b); c.root.updateMatrixWorld(true); coat.draw(teeth, left);
  }
  // (flat: the pack, a page or the plan lies before the picture; above: the plan, seen from over it all)
  function step(dt, { door: open = 0, you, eye = null, flat = false, above = false }) {
    if (K.done) return; nearer(dt, flat, above); const off = Math.hypot(you.x - tip.x, you.z - tip.z), all = Math.hypot(you.x - X.x, you.z - X.z); if (stood && dt > 0) { const l = all || 1, v = ((you.x - stood[0]) * (X.x - you.x) + (you.z - stood[1]) * (X.z - you.z)) / l / dt; comes += (Math.min(9, v) - comes) * (1 - Math.exp(-dt * 8)); } stood = [you.x, you.z]; X.t += dt; since += dt; K.open = open;
    for (const e of T.step(dt, { door: X.t < wait ? 0 : open, near: Math.min(off, all) })) { if (e === 'rumbles') roar = sounds.play('big hunter rumbles', { at: () => tip, k: 0.8 }); if (e === 'goes') unsaid = 0; }
    if (T.state === 'goes') { X.v = paceOf(X.v, dt, { all, comes }); X.s += X.v * dt; if (X.s > (way.length - 1) * WAY.step - 9) wayOn({ L, ground, planted, way, eye: camera.position }); const [x, z, h] = along(way, X.s); X.x = x; X.z = z; X.yaw = h; if (lets && !own && X.s >= lets.s) own = K.own = other.makeDrop({ THREE, c, moves, ground, spot: lets, door }); }
    X.low = Math.max(0, X.low - (T.state === 'goes' ? dt / 2.5 : 0)); X.turn = Math.max(0, Math.min(1, X.turn + (T.look ? dt : -dt) / TAKEN.comes)); eyeAt = eye || you; let see = null;
    // (its head comes round slowly, and goes back so: what it looks at is brought round to you)
    if (X.turn > 0) { const k = ease(X.turn), d = Math.hypot(you.x - X.x, you.z - X.z), w = Math.atan2(you.x - X.x, you.z - X.z) - X.yaw, h = X.yaw + Math.atan2(Math.sin(w), Math.cos(w)) * k; see = { x: X.x + Math.sin(h) * d, y: tip.y + (you.y + 1.5 - tip.y) * k, z: X.z + Math.cos(h) * d, up: 1 }; } pose(dt, see); shade.set({ share: 1, dark: 0 }, { env: 0.25 + 0.55 * day(), dt });
    // its feet: heard, felt, and seen in the puddles
    for (const k of tread(B)) { const d = Math.hypot(camera.position.x - X.x, camera.position.z - X.z), f = felt(d, SHAKE.far) * k; sounds.play('big step', { at: { x: X.x, y: B.o.position.y, z: X.z }, k: 0.9 * k }); if (f > amp * Math.exp(-since * 7)) { amp = f; since = 0; } }
    const s = above ? 0 : K.shake; if (s > 0.0004) { camera.position.y += s * Math.sin(since * 46); camera.position.x += s * 0.4 * Math.sin(since * 31 + 1); camera.updateMatrixWorld(); } const w = Math.min(1, amp * Math.exp(-since * 2.6) * 1.6); if (isle.weather?.shiver && (w > 0.01 || wet)) isle.weather.shiver(wet = w > 0.01 ? w : 0);
    // the animals it comes by
    soon -= dt; if (soon < 0) { soon = 1.2; scare(X, T.state === 'waits' ? TAKEN.herd.near : 24); const [x, z] = along(way, X.s + TAKEN.herd.ahead); scare({ x, z }, TAKEN.herd.close); }          // (one that has come too near again goes again, and none stands in its way)
    // (your partner, when it has its back to you. The line may still be on its way here: asked for till it comes, a few seconds)
    if (unsaid >= 0) { unsaid += dt; if (unsaid > 1.6 && (say('what was that') || unsaid > 8)) unsaid = -1; }
    // over: out of sight a while, all of it, from where you look
    if (K.quiet && T.state === 'goes' && ((T.t > 3 && !seen()) || T.t > TAKEN.quiet)) K.quiet = false;
    if (T.state === 'goes') { const d = Math.hypot(camera.position.x - X.x, camera.position.z - X.z); if (gone(dt, { d, seen: seen() })) dispose(); }
  }
  // the view, as the door goes open on it: from behind you the door's own frame and your back would hide it, so it is seen through your eyes, turned a little to it; and from behind you again as you walk, or as it goes
  const G = { begun: null, looked: 0, mine: false, over: false };
  function frames(dt, look, me) {
    if (G.over || K.done) return; if (!G.begun) { if (X.t < wait || !(K.open > 0.02)) return; G.begun = { x: me.x, z: me.z }; if (!view.own) { G.mine = true; view.turnTo(true); } }
    if (G.mine && !view.own) { G.mine = false; G.looked = 1e9; }          // (you have changed it yourself)
    G.wide = Math.max(G.wide || 0, K.open);          // (and from behind you again when the door is shut on it)
    if ((G.wide > 0.9 && K.open < 0.3) || Math.hypot(me.x - G.begun.x, me.z - G.begun.z) > TAKEN.view.steps || (T.state === 'goes' && T.t > TAKEN.view.after)) { G.over = true; if (G.mine) view.turnTo(false); return; }
    const part = camera.aspect > 1 ? 0.3 : 0.12;          // (how far from what is in its mouth to the middle of it: an upright picture has room for its head and him)
    G.looked += Math.abs(look.dx) + Math.abs(look.dy); if (G.looked > TAKEN.view.looks) return; const q = 1 - Math.exp(-dt * 2.6), w = Math.atan2(tip.x + (X.x - tip.x) * part - me.x, tip.z + (X.z - tip.z) * part - me.z) - view.yaw; view.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * q; if (view.own) view.pitch += (TAKEN.view.pitch - view.pitch) * q;
  }
  // (is any of it in the picture, past the ground and the trunks: a few points of it, asked five times a second)
  let asked = 0, was = true; const P = new THREE.Frustum(), m4 = new THREE.Matrix4();
  function seen() { if (X.t - asked < 0.2) return was; asked = X.t; P.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); return (was = [[0.45, 3.5], [0.2, 3], [0, 3.4], [-0.2, 2.6], [-0.42, 2.6], [0.47, 2.2]].some(([l, h]) => { a.set(X.x + Math.sin(X.yaw) * 12.3 * l, B.o.position.y + h, X.z + Math.cos(X.yaw) * 12.3 * l); return P.containsPoint(a) && clear(camera.position, a); })); }
  function clear(p, q) { const d = p.distanceTo(q); for (let s = 3; s < d - 1; s += 3) { const f = s / d, x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f; if (ground(x, z) > p.y + (q.y - p.y) * f) return false; } const r = d / 2 + 1; return !isle.plants.trunksNear((p.x + q.x) / 2, (p.z + q.z) / 2, r).some((t) => { const u = ((t.x - p.x) * (q.x - p.x) + (t.z - p.z) * (q.z - p.z)) / (d * d); return u > 0.05 && u < 0.97 && Math.hypot(p.x + (q.x - p.x) * u - t.x, p.z + (q.z - p.z) * u - t.z) < t.r; }); }
  let closer = 1; function nearer(dt, flat, above) { const want = G.begun && !G.over && view.own && G.looked <= TAKEN.view.looks ? TAKEN.view.closer[camera.aspect > 1 ? 0 : 1] : 1; if (closer === 1 && (want === 1 || flat || above)) return; closer = above ? 1 : closerBy(closer, want, dt, flat); camera.zoom = closer; camera.updateProjectionMatrix(); }
  // GONE AT ONCE: the island made Friendly while it stands there. Behind a short blink, dark on this very frame and light again in a moment; nothing more is heard of it
  function leave() {
    if (K.done) return; if (roar) sounds.stop?.(roar); if (K.open > 0.02) { const el = document.createElement('div'); el.className = 'mi-blink'; el.style.cssText = 'position:fixed;inset:0;z-index:4;background:#05070a;pointer-events:none;opacity:1;transition:opacity .4s ease-out'; document.body.appendChild(el); setTimeout(() => { el.style.opacity = '0'; }, 160); setTimeout(() => el.remove(), 700); } dispose();
  }
  function dispose() { if (K.done) return; if (closer !== 1) { closer = camera.zoom = 1; camera.updateProjectionMatrix(); } K.done = true; K.quiet = false; if (G.mine && !G.over) view.turnTo(false); if (wet) isle.weather?.shiver?.(0); group.removeFromParent(); B.dispose(); coat.dispose(); c.dispose?.(); }
  return K;
}

// THE FRONT OF ITS MOUTH: where the cloth is held. Found once in the model's own skin as it stands with its mouth shut: the furthest forward of the jaw, and the lowest of the head's front teeth just there; from
// then on wherever the head and the jaw have them.      at(tip, teeth, face)  tip: the lip, between the two; teeth: the same (moved in by who asks); face: the way it points
function biteOf(THREE, B) {
  const mesh = B.meshes.find((o) => o.isSkinnedMesh), bones = mesh.skeleton.bones, head = bones.findIndex((o) => o.name === 'head'), jaw = bones.findIndex((o) => o.name === 'jaw'), g = mesh.geometry, P = g.attributes.position, v = new THREE.Vector3(), all = [[], []];
  // (all of it in the head's own frame, as it was made, looking straight ahead: the clip may have it turned to one side at this moment. u: how much of the model's length one of its own numbers is)
  const M = new THREE.Matrix4().multiplyMatrices(bones[head].matrixWorld, mesh.skeleton.boneInverses[head]).multiply(mesh.bindMatrix), inv = M.clone().invert(), u = B.o.matrixWorld.getMaxScaleOnAxis() / M.getMaxScaleOnAxis();
  for (let i = 0; i < P.count; i++) { let w = 0, of = -1; for (let k = 0; k < 4; k++) { const q = part(g.attributes.skinWeight, i, k); if (q > w) { w = q; of = part(g.attributes.skinIndex, i, k); } } if (of !== head && of !== jaw) continue; v.fromBufferAttribute(P, i); mesh.applyBoneTransform(i, v); v.applyMatrix4(mesh.matrixWorld).applyMatrix4(inv); all[of === jaw ? 1 : 0].push([v.x, v.y, v.z]); }
  // (the middle of its jaw at the very front: its head was not made quite in the middle)
  const tipz = Math.max(...all[1].map((q) => q[2])), xs = all[1].filter((q) => q[2] > tipz - 0.03 * u).map((q) => q[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2, [H, J] = all.map((l) => l.filter((q) => Math.abs(q[0] - mid) < 0.02 * u)), end = Math.max(...J.map((q) => q[2])), low = J.filter((q) => q[2] > end - 0.012 * u), top = H.filter((q) => q[2] > end - 0.02 * u && q[2] < end + 0.01 * u);
  const y = (Math.max(...low.map((q) => q[1])) + Math.min(...top.map((q) => q[1]))) / 2, at = new THREE.Vector3(mid, y, end).applyMatrix4(M), a = bones[head].worldToLocal(at.clone()), b = bones[jaw].worldToLocal(at.clone()), ahead = new THREE.Vector3(0, 0, 1).transformDirection(M).applyQuaternion(bones[head].getWorldQuaternion(new THREE.Quaternion()).invert()), q = new THREE.Quaternion(), w = new THREE.Vector3();
  return { found: [mid / u, y / u, end / u], at(tip, teeth, face) { tip.copy(a).applyMatrix4(bones[head].matrixWorld).add(w.copy(b).applyMatrix4(bones[jaw].matrixWorld)).multiplyScalar(0.5); teeth.copy(tip); face.copy(ahead).applyQuaternion(bones[head].getWorldQuaternion(q)).normalize(); } };
}

// HIS COAT, held at the back of its collar. The one point of it that is held (the back's own, a hand under the collar's edge) is looked for as he stands; round it every corner goes along by how near it is.
//   collar(out) -> where that point is now, in the world, as if nobody held it       draw(teeth, left)  the cloth up to there (left: his own left, along which it lies between them)
const part = (A, i, k) => (k === 0 ? A.getX(i) : k === 1 ? A.getY(i) : k === 2 ? A.getZ(i) : A.getW(i));
function coatOf(THREE, c) {
  let mesh = null; c.root.traverse((o) => { if (o.isSkinnedMesh && (o.userData.part || 'suit') === 'suit' && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  const g0 = mesh.geometry, g = mesh.geometry = g0.clone(), P0 = g0.attributes.position, n = P0.count, pos = new Float32Array(n * 3), v = new THREE.Vector3(), q = new THREE.Vector3(), here = new Float32Array(n * 3), inv = new THREE.Matrix4(), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(P0, i).toArray(pos, i * 3); } const P = new THREE.BufferAttribute(pos, 3); P.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', P); const N = g.attributes.normal = new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => part(g0.attributes.normal, i / 3 | 0, i % 3)), 3); g.setAttribute('normal', N);
  c.root.updateMatrixWorld(true); inv.copy(c.root.matrixWorld).invert(); const bones = mesh.skeleton.bones, neck = bones.find((o) => o.name === 'Neck'), chest = bones.findIndex((o) => o.name === 'Chest'), ny = v.setFromMatrixPosition(neck.matrixWorld).applyMatrix4(inv).y;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P0, i); mesh.applyBoneTransform(i, v); v.applyMatrix4(mesh.matrixWorld).applyMatrix4(inv).toArray(here, i * 3); }
  // (the furthest back of the coat's own corners in a hand's breadth under the neck's joint, near the middle)
  let held = 0, bs = 1e9; for (let i = 0; i < n; i++) { const [x, y, z] = [here[i * 3], here[i * 3 + 1], here[i * 3 + 2]], s = z + Math.abs(y - (ny - 0.02)) * 1.2 + Math.abs(x) * 1.5; if (Math.abs(x) < 0.06 && y > ny - 0.12 && y < ny + 0.05 && s < bs) { bs = s; held = i; } }
  const hx = here[held * 3], hy = here[held * 3 + 1], hz = here[held * 3 + 2], own = [], at0 = new THREE.Vector3().fromBufferAttribute(P0, held), SI = g0.attributes.skinIndex, SW = g0.attributes.skinWeight;
  for (let i = 0; i < n; i++) {
    const x = here[i * 3] - hx, y = here[i * 3 + 1] - hy, z = here[i * 3 + 2] - hz, along = Math.max(-COAT.hold, Math.min(COAT.hold, x)), d = Math.hypot(x - along, y * (y > 0 ? 1.5 : 0.8), z), w = Math.exp(-((d / COAT.tent) ** 2)), yoke = COAT.share * Math.exp(-((Math.hypot(x * 0.8, y, z) / COAT.yoke) ** 2)); let arm = 0; for (let k = 0; k < 4; k++) if (/Arm|Wrist|Shoulder|Hand/.test(bones[part(SI, i, k)].name)) arm += part(SW, i, k);
    const all = Math.min(1, Math.max(w, yoke) * (1 - 0.5 * arm)); if (all > 0.012) own.push([i, all, along]);
  }
  // (the faces that are drawn up enough to see it, whose light is worked out anew each time; corners at one place as one)
  own.sort((p, q) => q[1] - p[1]); const lit = own.findIndex((q) => q[1] < 0.05), mine = new Set(own.slice(0, lit < 0 ? own.length : lit).map(([i]) => i)), weld = new Map(), of = new Int32Array(n), near = []; for (let i = 0; i < n; i++) { const k = `${Math.round(here[i * 3] * 2e3)},${Math.round(here[i * 3 + 1] * 2e3)},${Math.round(here[i * 3 + 2] * 2e3)}`; if (!weld.has(k)) weld.set(k, i); of[i] = weld.get(k); } const ix = g0.index; for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (t.some((j) => mine.has(j))) near.push(t); }
  const back = new THREE.Matrix4(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), l = new THREE.Vector3(), to = new THREE.Vector3(), sums = new Map(), base = P0; for (const t of near) for (const j of t) sums.set(of[j], new THREE.Vector3());
  const theirs = own.slice(0, mine.size), N0 = theirs.map(([i]) => new THREE.Vector3().fromBufferAttribute(g0.attributes.normal, i)), flat = theirs.map(() => new THREE.Vector3()), work = (first) => {
    for (const s of sums.values()) s.set(0, 0, 0); for (const [i, j, k] of near) { v.fromArray(pos, i * 3); e1.fromArray(pos, j * 3).sub(v); e2.fromArray(pos, k * 3).sub(v); e1.cross(e2); sums.get(of[i]).add(e1); sums.get(of[j]).add(e1); sums.get(of[k]).add(e1); }
    theirs.forEach(([i, w], k) => { const s = e1.copy(sums.get(of[i])).normalize(); if (first) { flat[k].copy(s); return; } const t = Math.min(1, (w - 0.05) * 6); e2.copy(N0[k]).add(q.subVectors(s, flat[k]).multiplyScalar(t)).normalize().toArray(N.array, i * 3); }); if (!first) N.needsUpdate = true;
  }; work(true);
  let loose = false; return { mesh, held, own, collar(out) { out.copy(at0); return mesh.applyBoneTransform(held, out).applyMatrix4(mesh.matrixWorld); },
    draw(teeth, left) {
      if (!teeth) { if (!loose) { loose = true; for (const [i] of own) v.fromBufferAttribute(base, i).toArray(pos, i * 3); P.needsUpdate = true; work(false); } return; }
      // (the teeth's place brought into the coat's own rest, by the bone the back of it hangs on)
      m.multiplyMatrices(bones[chest].matrixWorld, mesh.skeleton.boneInverses[chest]).multiply(mesh.bindMatrix); back.copy(m).invert(); to.copy(teeth).applyMatrix4(back); l.copy(left).transformDirection(back).multiplyScalar(at0.distanceTo(to) > 0 ? 1 / m.getMaxScaleOnAxis() : 1);
      for (const [i, w, x] of own) { v.fromBufferAttribute(base, i); q.copy(to).addScaledVector(l, x * 0.8); v.lerp(q, w).toArray(pos, i * 3); } P.needsUpdate = true; work(false);
    }, dispose() { g.dispose(); } };
}
