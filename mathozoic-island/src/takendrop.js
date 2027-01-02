// THE SCARY START, the other way it could end (only to be looked at: ?at=out&scare=scary&boss=2, and the question of it): after a few steps it lets go of him over a bush, he falls into it, gets up, and runs to the lab.
//   dropAt({ planted, way, along, nose }) -> { s, x, z }     how far along its way it lets go, and the bush
//   const F = makeDrop({ THREE, c, moves, ground, spot, door, v })     from then on he is his own: F.step(dt), F.done
import { makeHurtPose } from './hurtpose.js?v=12';
import { limbs } from './taken.js?v=2';

const BUSHES = ['groundFern', 'elephantEar', 'figBush', 'berry', 'cycad'], ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
export function dropAt({ planted, way, along, nose, from = 4.5, to = 15 }) {
  let best = { s: 8, x: 0, z: 0, d: 1e9 }; for (let s = from; s <= to; s += 0.5) { const [x, z, h] = along(way, s), tx = x + Math.sin(h) * nose, tz = z + Math.cos(h) * nose; for (const k of BUSHES) { const a = planted[k]; if (a) for (let i = 0; i < a.length; i += 4) { if (a[i + 3] < 0.6 || a[i + 3] > 2.4) continue; const d = Math.hypot(a[i] - tx, a[i + 2] - tz); if (d < best.d) best = { s, x: a[i], z: a[i + 2], d }; } } if (best.d > 1e8) Object.assign(best, { x: tx, z: tz }); }
  if (best.d > 1.6) { const [x, z, h] = along(way, best.s), tx = x + Math.sin(h) * nose, tz = z + Math.cos(h) * nose, k = 1.6 / best.d; best.x = tx + (best.x - tx) * k; best.z = tz + (best.z - tz) * k; } return best;
}
export function makeDrop({ THREE, c, moves, ground, spot, door, v }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), toDoor = Math.atan2(door.x - spot.x, door.z - spot.z), P = { pos: V(spot.x, 0, spot.z), heading: toDoor, drawnY: ground(spot.x, spot.z), c, moves, speed: 0 }, hurt = makeHurtPose(P, ground), q0 = c.root.quaternion.clone(), q1 = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), toDoor), p0 = V(), hips = V(), left = V(), up = V(), ahead = V(), a = V();
  const B = c.bones; hips.addVectors(B.UpperLegL.getWorldPosition(V()), B.UpperLegR.getWorldPosition(V())).multiplyScalar(0.5); p0.copy(hips); const y1 = P.drawnY + 0.42, secs = Math.sqrt(2 * Math.max(0.2, p0.y - y1) / 9.81); let ph = 'falls', t = 0, all = 0; const bed = moves.bed;
  const F = { P, done: false, get ph() { return ph; }, step(dt) {
    t += dt; all += dt; if (ph === 'falls') {
      const k = Math.min(1, t / secs); hips.set(p0.x + (spot.x - p0.x) * k, p0.y - 4.905 * t * t, p0.z + (spot.z - p0.z) * k); if (hips.y < y1) hips.y = y1; c.root.quaternion.copy(q0).slerp(q1, ease(k)); left.set(1, 0, 0).applyQuaternion(c.root.quaternion); up.set(0, 1, 0).applyQuaternion(c.root.quaternion); ahead.set(0, 0, 1).applyQuaternion(c.root.quaternion);
      const W = limbs(all * 1.4, 1, moves.body), put = (w, [l, h, f], from) => w.copy(from).addScaledVector(left, l).addScaledVector(up, h).addScaledVector(ahead, f); bed.hips.copy(hips); bed.pole.copy(ahead); bed.ahead.copy(ahead); for (const i of [0, 1]) { const sg = i ? -1 : 1; put(bed.feet[i], W.legs[i], hips); bed.feet[i].y = Math.max(bed.feet[i].y, P.drawnY + 0.1); a.copy(hips).addScaledVector(up, 0.47).addScaledVector(left, sg * 0.18); put(bed.hands[i], [sg * 0.24, 0.3, 0.2 + 0.1 * Math.sin(all * 12 + i * 2)], a); }
      c.update(dt); if (k >= 1) { ph = 'down'; t = 0; moves.bed = null; moves.look = null; }
    } else {
      if (ph === 'down' && t > 1) { ph = 'runs'; t = 0; } const go = ph === 'runs' && t > 0.45; if (go) { const d = Math.hypot(door.x - P.pos.x, door.z - P.pos.z); P.speed += Math.max(-9 * dt, Math.min(7 * dt, (d < 1.4 ? 0 : 5) - P.speed)); P.pos.x += Math.sin(toDoor) * P.speed * dt; P.pos.z += Math.cos(toDoor) * P.speed * dt; if (d < 1.6 && P.speed < 0.2) ph = 'there'; }
      P.drawnY = ground(P.pos.x, P.pos.z); if (P.speed > 0.4) { c.play('Run', { fade: 0.15, speed: P.speed / c.stride.Run }); } else c.play('Stand_Listen', { fade: 0.25 }); c.root.position.set(P.pos.x, P.drawnY, P.pos.z); c.root.rotation.set(0, P.heading, 0); hurt.update(dt, ph === 'down'); c.update(dt);
    }
  } }; return F;
}
