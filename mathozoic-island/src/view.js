// HOW YOU SEE: from behind your shoulder (pi-nebula/src/chase.js, moved a little to the right of you where there is room, so you are not in
// the way of what you walk toward), or through your own eyes. V changes it at any time, indoors and out; the change is a short glide.
import * as THREE from 'three';
import { makeChase, CAM } from '../../pi-nebula/src/chase.js';
// eye: over the feet, metres; side: to the right of you; tilt, turn: radians a dragged point; glide: seconds
export const VIEW = { eye: 1.62, side: 0.4, turn: 0.0044, tilt: 0.0038, up: 1.35, down: -1.35, glide: 0.35, hide: 0.62 };

export function makeView({ camera, ways }) {
  const chase = makeChase(camera, ways), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), eye = new THREE.Vector3(), p1 = new THREE.Vector3(), to = new THREE.Vector3(), right = new THREE.Vector3(), head = new THREE.Vector3(), m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  const V = { chase, own: false, k: 0, pitch: 0, side: 0, get yaw() { return chase.yaw; }, set yaw(v) { chase.yaw = v; }, bodyShown: true, eye };
  V.snap = (feet, heading) => { chase.snap(feet, heading); chase.yaw = heading; V.pitch = 0; V.k = V.own ? 1 : 0; V.side = 0; };
  V.turnTo = (own) => { if (own === V.own) return; V.own = own; if (own) V.pitch = 0; else { chase.pitch = CAM.pitch; } };
  // feet: where you stand; y: the height you are drawn at (steps eased); look: { dx, dy } dragged; zoom: the wheel
  V.update = (dt, { feet, y, heading, speed, look, zoom }) => {
    if (V.own) { V.pitch = Math.max(VIEW.down, Math.min(VIEW.up, V.pitch - look.dy * VIEW.tilt)); }
    // (through your own eyes the camera behind goes on following out of sight, turned as you turn, so changing back is no jump)
    chase.update(dt, { feet, heading: V.own ? chase.yaw : heading, speed: V.own ? 0 : speed, look: V.own ? { dx: look.dx * VIEW.turn / CAM.turn, dy: 0 } : look, zoom: V.own ? 0 : zoom });
    // the shoulder: moved to the right as far as there is room for it, at once in, slowly out again
    p1.copy(camera.position); q1.copy(camera.quaternion); right.set(1, 0, 0).applyQuaternion(q1).setY(0).normalize(); head.set(feet.x, y + chase.eye, feet.z);
    const want = VIEW.side * Math.min(1, Math.max(0, (chase.near - 0.7) / 1.1)); let room = 0;
    if (want > 0.01) { to.copy(p1).addScaledVector(right, want + 0.2).sub(head); const l = to.length(); to.divideScalar(l); room = ways.reach(head, to, l) >= l - 1e-3 ? ways.reach(p1, right, want + 0.24) - 0.24 : 0; }
    room = Math.max(0, Math.min(want, room)); V.side = room < V.side ? Math.max(room, V.side - 4 * dt) : V.side + (room - V.side) * (1 - Math.exp(-3 * dt)); p1.addScaledVector(right, V.side);
    eye.set(feet.x, y + VIEW.eye, feet.z); V.k = Math.max(0, Math.min(1, V.k + (V.own ? 1 : -1) * dt / VIEW.glide)); const k = V.k * V.k * (3 - 2 * V.k);
    to.set(Math.sin(chase.yaw) * Math.cos(V.pitch), Math.sin(V.pitch), Math.cos(chase.yaw) * Math.cos(V.pitch)).add(eye); q0.setFromRotationMatrix(m.lookAt(eye, to, UP));
    camera.position.lerpVectors(p1, eye, k); camera.quaternion.slerpQuaternions(q1, q0, k); V.near = camera.position.distanceTo(head); V.bodyShown = V.near > VIEW.hide;
  };
  // the way you look, level: [x, z]
  V.ahead = () => [Math.sin(chase.yaw), Math.cos(chase.yaw)];
  return V;
}
