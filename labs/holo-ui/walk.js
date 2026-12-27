// WALKING THE CLEARING: the person moved by the keys, by a stick of light on a phone, or by themselves to a thing that was
// clicked; the camera behind their shoulder or at their eyes; the view from above for planning. Drag to look round (the
// pointer is never locked: it is needed for the holograms).
import * as THREE from 'three';
import { heightAt, SPOT } from './stage.js?v=5';
import { paceOf } from './logic.js?v=7';

const WALK = 1.75, RUN = 4.0, EDGE = 24, clamp = THREE.MathUtils.clamp, turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export function makeWalk(A) {
  const you = A.people.you, camera = A.camera, keys = new Set(), stick = { x: 0, y: 0 }; let yaw = 0, pitch = -0.12, aim = null, course = null, first = false, going = null, back = 2.7, side = 0.6, up = 1.62, tight = 0, eyes = 0; const B = new THREE.Vector3(), GLIDE = 0.35, P = new THREE.Vector3(), T = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ');
  const plan = { x: 0.4, z: -0.4, d: 17, want: 17 };
  // solid things: rings round them that a walk slides along
  const solid = () => [[...SPOT.crate, 0.72], [...SPOT.fire, 0.95], [...SPOT.stump, 0.42], ...A.stage.trees.map((t) => [t.x, t.z, 0.34]), ...A.stage.things.filter((t) => t.state !== 'down' || t.kind !== 'stone').map((t) => [t.x, t.z, t.wide]), ...A.stage.big.map((b) => [b.x, b.z, 0.55]), [A.people.partner.x, A.people.partner.z, 0.38]];
  function push() { for (const [x, z, r] of solid()) { const dx = you.x - x, dz = you.z - z, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { const nx = dx / d, nz = dz / d; you.x = x + nx * r; you.z = z + nz * r; if (going) { you.x += -nz * 0.02; you.z += nx * 0.02; } } } const far = Math.hypot(you.x, you.z); if (far > EDGE) { you.x *= EDGE / far; you.z *= EDGE / far; } }
  return { keys, stick, plan, get first() { return first; }, set first(v) { first = v; }, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, get pitch() { return pitch; }, set pitch(v) { pitch = v; }, get going() { return !!going; }, get back() { return back; }, set back(v) { back = clamp(v, 1.4, 6); },
    // (turn the view so that a point stands `at` across the screen, -1 .. 1: once, unless the hand turns it first)
    aimAt(x, z, at) { aim = { x, z, at, t: 0 }; course = yaw; },
    look(dx, dy, k = 0.0042) { aim = null; course = null; yaw -= dx * k; pitch = clamp(pitch - dy * k, -1.25, 0.9); },
    // is there room to stand here?
    free: (x, z) => Math.hypot(x, z) < EDGE && solid().every(([a, b, r]) => Math.hypot(x - a, z - b) > r),
    // walk there by yourself, turn to `face`, then do `then`
    goTo(x, z, face, then) { going = { x, z, face, then, t: 0 }; }, stop() { going = null; },
    zoom(k) { plan.want = clamp(plan.want * k, 8, 34); }, slide(dx, dy, H) { const m = 2 * plan.d * Math.tan(camera.fov * Math.PI / 360) / H; plan.x = clamp(plan.x - dx * m, -14, 14); plan.z = clamp(plan.z - dy * m * 1.05, -14, 14); },
    // the person, for dt seconds; free: the keys move them (else they stand, or go where they were sent)
    move(dt, free) {
      const on = (k) => (keys.has(k) ? 1 : 0); let fx = 0, fz = 0; if (free) { fx = on('KeyD') + on('ArrowRight') - on('KeyA') - on('ArrowLeft') + stick.x; fz = on('KeyW') + on('ArrowUp') - on('KeyS') - on('ArrowDown') + stick.y; } let L = Math.hypot(fx, fz), run = (keys.has('ShiftLeft') || keys.has('ShiftRight')) || Math.hypot(stick.x, stick.y) > 0.97; const slow = paceOf(A.vital);
      if (L <= 0.12) course = null;
      if (L > 0.12) { going = null; const k = Math.min(1, L), v = (run ? RUN : WALK) * slow * k; const to = course ?? yaw, s = Math.sin(to), c = Math.cos(to), dx = (fx * c - fz * s) / L, dz = (-fx * s - fz * c) / L; you.x += dx * v * dt; you.z += dz * v * dt; you.yaw = turnTo(you.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 11)); push(); you.play(v > 2.6 ? 'Run' : 'Walk', 0.2, v); return true; }
      if (going) {
        const g = going, dx = g.x - you.x, dz = g.z - you.z, d = Math.hypot(dx, dz); g.t += dt;
        if (d > 0.1 && g.t < 9) { const v = Math.min((d > 4 ? RUN * 0.8 : WALK) * slow, d * 4 + 0.35); you.x += dx / d * v * dt; you.z += dz / d * v * dt; you.yaw = turnTo(you.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 10)); push(); you.play(v > 2.6 ? 'Run' : 'Walk', 0.2, v); }
        else { const want = Math.atan2(g.face[0] - you.x, g.face[1] - you.z), off = Math.abs(Math.atan2(Math.sin(want - you.yaw), Math.cos(want - you.yaw))); you.yaw = turnTo(you.yaw, want, 1 - Math.exp(-dt * 10)); you.stand(0.25); if (off < 0.12) { going = null; g.then?.(); } }
        return true;
      }
      you.stand(0.25); return false;
    },
    // the camera behind the shoulder (closer, and further to the side, while a hologram is open) or at the eyes
    see(dt, open, snap) {
      if (aim) { aim.t += dt; let want = Math.atan2(you.x - aim.x, you.z - aim.z); const wide = Math.tan(camera.fov * Math.PI / 360) * camera.aspect; for (let i = 0; i < 10; i++) { const s = first ? 0 : (A.W < A.H ? 0.66 : side + 0.62), b = first ? 0 : back + (A.W < A.H ? 1.1 : 0) - 0.35, cx = you.x + Math.cos(want) * s + Math.sin(want) * b, cz = you.z - Math.sin(want) * s + Math.cos(want) * b; want = turnTo(want, Math.atan2(cx - aim.x, cz - aim.z) + Math.atan(aim.at * wide), 0.7); } { const d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)), k = d * (1 - Math.exp(-dt * Math.min(3, aim.t * 6))), most = 1.05 * dt; yaw += clamp(k, -most, most); } pitch += (-0.13 - pitch) * (1 - Math.exp(-dt * 4)); if (aim.t > 2.4) aim = null; }
      tight += ((open ? 1 : 0) - tight) * (1 - Math.exp(-dt * 4)); const y0 = heightAt(you.x, you.z), was = eyes; eyes = snap ? (first ? 1 : 0) : clamp(eyes + (first ? dt : -dt) / GLIDE, 0, 1); if (was || eyes) you.root.visible = eyes < 0.6;
      if (eyes >= 1) { P.set(you.x + Math.sin(you.yaw) * 0.0, y0 + 1.66, you.z); camera.position.copy(P); camera.rotation.set(pitch, yaw, 0, 'YXZ'); return; }
      const tall = A.W < A.H, b = back + (tall ? 1.1 : 0) - tight * 0.35, s = (tall ? 0.5 : side) + tight * (tall ? 0.16 : 0.62), h = up + tight * 0.1; T.set(you.x, y0 + h, you.z); E.set(pitch, yaw, 0); const r = P.set(1, 0, 0).applyEuler(E).multiplyScalar(s); T.add(r); P.set(0, 0, 1).applyEuler(E).multiplyScalar(b).add(T); const g = heightAt(P.x, P.z) + 0.25; if (P.y < g) P.y = g;
      // (into your own eyes and out of them the view glides: between the two places)
      if (eyes > 0) { B.lerp(P, was >= 1 ? 1 : 1 - Math.exp(-dt * 16)); const k = eyes * eyes * (3 - 2 * eyes); camera.position.lerpVectors(B, T.set(you.x, y0 + 1.66, you.z), k); camera.rotation.copy(E); return; }
      camera.position.lerp(P, snap ? 1 : 1 - Math.exp(-dt * 16)); B.copy(camera.position); camera.rotation.copy(E);
    },
    above(dt, snap) { plan.d += (plan.want - plan.d) * (snap ? 1 : 1 - Math.exp(-dt * 8)); const p = -1.22, y = heightAt(plan.x, plan.z); P.set(plan.x, y + Math.sin(-p) * plan.d, plan.z + Math.cos(p) * plan.d); const k = snap ? 1 : 1 - Math.exp(-dt * 5); camera.position.lerp(P, k); const q = new THREE.Quaternion().setFromEuler(E.set(p, 0, 0)); camera.quaternion.slerp(q, k); },
  };
}
