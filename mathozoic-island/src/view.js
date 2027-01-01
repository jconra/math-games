// HOW YOU SEE: from straight behind you, and past your shoulder only while you take aim (pi-nebula/src/chase.js turns it and follows you; how far behind is this game's own, behind.js: it
// never jumps), or through your own eyes. V changes it at any time, indoors and out, and so does the
// wheel (or a pinch): on in past the nearest place behind you, and out again, as in Mathwood Valley; the change is a short glide.
import * as THREE from 'three';
import { makeChase, CAM } from '../../pi-nebula/src/chase.js';
import { pastThings, pastWalls, pastGround, pastFence, riseBy, FENCE, BACK, makeEase } from './behind.js?v=3';
// eye: over the feet, metres; side: while you take aim (V.aside), to the right of you (or to the left, where there is no room), near and far: the closer behind you it has to
// stand, as in a small room, the further to the side and the higher, so that you are never in the way of your own view; close: how near and far
// that is; gone: you are drawn whole down to the first of these distances and not at all at the second; tilt, turn: radians a dragged point;
// sky: how much further up you can look from behind you, past where the view behind you ends near the ground, radians (2027-01-01, the game's maker, over a shadow going by on the ground: "It could be for a flying dinosaur, but I can't look up"); it comes
// down again by itself as you walk on; glide: seconds; lean: how far your eyes are before your feet while you are bent over a swing (V.over), or your own shoulder comes up between them and the cut
export const VIEW = { eye: 1.62, side: [0.58, 0.4], lift: [0.16, 0], close: [0.5, 1.7], turn: 0.0044, tilt: 0.0038, up: 1.35, down: -1.35, sky: 0.85, glide: 0.35, lean: 0.2, gone: [0.62, 0.4] };
const mix = (a, b, k) => a + (b - a) * k, clamp = (v) => Math.max(0, Math.min(1, v));

// (does the wheel, `zoom` steps of it, in under 0, change between behind you and your own eyes? at: how near behind you the view is set to stand)
export const wheelTurns = (own, at, zoom) => (own ? zoom > 0 : zoom < 0 && at <= CAM.zoomMin * 1.001);

// what a drag of dy points makes of how far up you look from behind (0 to VIEW.sky), and what of it is left for the view behind you, which has to be at its lowest first
export function skyward(up, dy, lowest) { if (dy < 0 ? !lowest : up <= 0) return [up, dy]; const to = up - dy * CAM.tilt; return to < 0 ? [0, -to / CAM.tilt] : [Math.min(VIEW.sky, to), 0]; }

export function makeView({ camera, ways }) {
  // (it follows and turns as the station's does, and thinks there are no walls; only put down somewhere new it looks for a clear side)
  let looking = false; const none = { reach: (a, b, l) => (looking ? ways.reach(a, b, l) : l), solidAt: (x, y, z) => looking && ways.solidAt(x, y, z) };
  const chase = makeChase(camera, none), ease = makeEase(CAM.dist), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), eye = new THREE.Vector3(), p1 = new THREE.Vector3(), to = new THREE.Vector3(), right = new THREE.Vector3(), head = new THREE.Vector3(), back = new THREE.Vector3(), m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), around = [], fences = [], rise = makeEase(0);
  const V = { chase, own: false, over: false, lean: 0, k: 0, pitch: 0, sky: 0, side: 0, aside: 0, fixed: false, hand: 1, near: CAM.dist, body: 1, get yaw() { return chase.yaw; }, set yaw(v) { chase.yaw = v; }, get back() { return ease.at; }, get bodyShown() { return V.body > 0; }, eye };
  let fresh = true, left = 0, gaze = 0;
  V.snap = (feet, heading) => { looking = true; chase.snap(feet, heading); looking = false; chase.yaw = heading; V.pitch = V.sky = 0; V.k = V.own ? 1 : 0; V.side = 0; fresh = true; };
  V.turnTo = (own) => { if (own === V.own) return; V.own = own; if (own) { V.pitch = Math.min(VIEW.up, V.sky ? V.sky - CAM.pitchMin : 0); V.sky = 0; } else { chase.pitch = CAM.pitch; } };
  // feet: where you stand; y: the height you are drawn at (steps eased); look: { dx, dy } dragged; zoom: the wheel; people: the others, whom the
  // view does not stand inside; limit(head, dir, want): one more thing it stays before (a door about to shut), or null
  // (V.aside: 0 to 1, how far past your shoulder: weapons.js; V.fixed: the wheel changes nothing, a page is up before your eyes: powerboard.js)
  V.update = (dt, { feet, y, heading, speed, look, zoom, people = [], limit = null }) => {
    if (zoom && V.fixed) zoom = 0; else if (wheelTurns(V.own, chase.zoom, zoom)) { V.turnTo(!V.own); chase.zoom = CAM.zoomMin; zoom = 0; }
    if (V.own) { V.pitch = Math.max(VIEW.down, Math.min(VIEW.up, V.pitch - look.dy * VIEW.tilt)); }
    else { const [s, dy] = skyward(V.sky, look.dy, chase.pitch <= CAM.pitchMin + 1e-3); if (dy !== look.dy) look = { dx: look.dx, dy }; gaze = s !== V.sky ? 0 : gaze + dt; V.sky = speed > 0.5 && gaze > CAM.swingAfter ? s * Math.exp(-dt * CAM.swing) : s; if (V.sky < 1e-3) V.sky = 0; }
    // (through your own eyes the camera behind goes on following out of sight, turned as you turn, so changing back is no jump)
    chase.update(dt, { feet, heading: V.own ? chase.yaw : heading, speed: V.own ? 0 : speed, look: V.own ? { dx: look.dx * VIEW.turn / CAM.turn, dy: 0 } : look, zoom: V.own ? 0 : zoom });
    // how far behind: from the head it follows, along the way it looks, past what stands there
    const usual = CAM.dist * chase.zoom * (V.far || 1);          // (far: how much farther back than on foot, on an animal's back: mount.js)
    back.set(0, 0, 1).applyQuaternion(camera.quaternion); q1.copy(camera.quaternion); head.copy(camera.position).addScaledVector(back, -chase.near);
    const want = ways.beyond && !V.own ? ways.beyond(head, back, usual) : usual; around.length = fences.length = 0; for (const s of ways.behind?.(head.x, head.z, want > CAM.dist * 1.6 ? Math.ceil(want) : 0) || []) (s.wall ? fences : around).push(s); for (const p of people) around.push({ x: p.x, z: p.z, r: 0.25, thin: true, top: p.y + 1.75 });
    let room = Math.min(pastWalls(ways.wallsOnly || ways.reach, head, back, want, ways.solidAt), pastThings(around, head, back, want)); if (ways.ground) room = Math.min(room, pastGround(ways.ground, head, back, want)); if (limit) room = Math.max(0.2, Math.min(room, limit(head, back, want)));
    const solid = room; left = want > usual ? 0.9 : left - dt; if (want > usual && room < want - 0.2) room = Math.min(room, usual); if (ways.past) room = Math.min(room, ways.past(head, back, room));
    // (a wall of logs or stones close behind you: the view stays on your side of it, and goes up over your head where there is no room behind it: behind.js)
    const fence = pastFence(fences, head, back, want), up = fence < room ? riseBy(fence) : 0; room = Math.min(room, fence);
    if (fresh) { fresh = false; ease.set(room); rise.set(up); } const r = ease.step(dt, room, left > 0 && Math.min(solid, fence) > want - 0.02 ? BACK.soft : BACK.in) /* (you walk away from your own animal, beyond which the view stood: it comes in past it without a rush; before anything solid it is as quick as ever) */, c = clamp((r - VIEW.close[0]) / (VIEW.close[1] - VIEW.close[0]));
    // the shoulder: moved to the right as far as there is room for it, or to the left where there is more there
    p1.copy(head).addScaledVector(back, r); const high = rise.step(dt, up); p1.y += mix(...VIEW.lift, c) + (V.lift || 0) /* (on an animal's back: mount.js) */ + FENCE.up * high; if (high > 1e-3) q1.multiply(q0.setFromAxisAngle(to.set(1, 0, 0), -FENCE.tilt * high * clamp(1 - 2 * Math.max(0, back.y)))); if (V.sky) q1.multiply(q0.setFromAxisAngle(to.set(1, 0, 0), V.sky)); right.set(1, 0, 0).applyQuaternion(q1).setY(0).normalize(); const side = mix(...VIEW.side, c) * V.aside, free = (s) => { to.copy(p1).addScaledVector(right, s * (side + 0.2)).sub(head); const l = to.length(); to.divideScalar(l); if (ways.reach(head, to, l) < l - 1e-3) return 0; back.copy(right).multiplyScalar(s); return Math.max(0, Math.min(side, ways.reach(p1, back, side + 0.24) - 0.24)); };
    if (!V.aside && Math.abs(V.side) < 0.01) V.hand = 1; let a = free(V.hand); if (a < side * 0.6) { const b = free(-V.hand); if (b > a + 0.15) { V.hand = -V.hand; a = b; } } else if (V.hand < 0 && free(1) > side * 0.95) { V.hand = 1; a = side; }
    a *= V.hand; const d = a - V.side; V.side += Math.sign(d) * Math.min(Math.abs(d), (Math.abs(a) < Math.abs(V.side) ? 4 : 1.8) * dt, Math.abs(d) * (1 - Math.exp(-(Math.abs(a) < Math.abs(V.side) ? 14 : 4) * dt))); p1.addScaledVector(right, V.side);
    V.lean += ((V.over ? VIEW.lean : 0) - V.lean) * (1 - Math.exp(-dt * 7)); eye.set(feet.x + Math.sin(chase.yaw) * V.lean, y + VIEW.eye, feet.z + Math.cos(chase.yaw) * V.lean); V.k = Math.max(0, Math.min(1, V.k + (V.own ? 1 : -1) * dt / VIEW.glide)); const k = V.k * V.k * (3 - 2 * V.k);
    to.set(Math.sin(chase.yaw) * Math.cos(V.pitch), Math.sin(V.pitch), Math.cos(chase.yaw) * Math.cos(V.pitch)).add(eye); q0.setFromRotationMatrix(m.lookAt(eye, to, UP));
    head.set(feet.x, y + chase.eye, feet.z); camera.position.lerpVectors(p1, eye, k); camera.quaternion.slerpQuaternions(q1, q0, k); V.near = camera.position.distanceTo(head); V.body = clamp((V.near - VIEW.gone[1]) / (VIEW.gone[0] - VIEW.gone[1]));
  };
  // the way you look, level: [x, z]
  V.ahead = () => [Math.sin(chase.yaw), Math.cos(chase.yaw)];
  return V;
}
