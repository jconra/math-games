// THE BREATH ON THE PICTURE (DINO SOUND 4): a sea animal's breath is heard on the frame its drawn body breaks the water's
// surface, once each time it does.
//
// The game's maker, 2026-12-20, on a film of a mosasaur coming up for air: "The volume is okay, but the sound doesn't really
// match the animation very well. It rises first, then after a second you hear the sound, which sounds like 2 parts, then the
// animation comes up again with no corresponding sound. It would be nice if the sounds matched the breach exactly and played
// twice if it breaches twice."
//
// WHY IT WAS LATE AND ONCE. The breath came from the run (sea.js BREATHE: the tick its depth came within 0.4 m of its breathing
// depth), but what is drawn is the Surface clip, begun by the lab when the run says it is up for air and less than 1.6 m down,
// at a random point in its loop. In that film the drawn back broke the surface 25 frames before the run's moment was heard.
// And the clip goes on looping (7 s: up, two breaths, back down) while the animal stays at the top: its second rise had no
// moment in the run at all (one moment for each time the run brings it up), and the 5 s rule for one animal's cries would have
// held one back anyway.
//
// WHAT THIS DOES. Each breathing swimmer's Surface clip is measured once, as the lab draws it (measureTop: the clip posed 30 times
// a second, the highest point of the skinned body each time, at its own size); then each frame the lab knows how high the top of
// that animal's drawn body is against the sea's surface from its drawn height, its size and the time in its Surface clip
// (topNow), and a breath is made on the frame that goes from under the water to above it (makeBreaches). The driver begins
// Surface from its start, under the water, so the rise is seen and the break comes in the clip, not in its fade.
//
//   const curve = measureTop(body, clip)       -> { dt, dur, top: Float32Array, x, z }   (body at its model's own size, scale 1; x, z:
//                                                 where that highest point is, so the rings (stir.js) start where the water is broken)
//   topAt(curve, t)                            -> the clip's top at its time t (model units over the body's own origin)
//   const B = makeBreaches()
//   each frame: B.step(id, top)                -> true on the frame top goes from at or under 0 to over it (top: metres over
//                                                 the sea's surface, or null when not in its Surface clip: then it forgets)
//   B.forget(id)
import { drain } from './steps.js?v=1';
export const SURFACE = 'Surface';
export const LEAST_W = 0.5;   // (the Surface clip at least this much of the pose: in its fade-in the clip before still rules)

// the highest point of a posed body over its own origin, every `every`th point of its skinned meshes (the body at scale 1,
// unturned): the body is posed by the caller
export function topOf(body, every = 1, at = {}) {
  const o = body.o; o.updateMatrixWorld(true);
  const inv = o.matrixWorld.clone().invert(), v = o.position.clone(); let m = -Infinity; at.x = at.z = 0;
  for (const mesh of body.meshes) {
    if (!mesh.isSkinnedMesh) continue;
    mesh.skeleton.update();
    const n = mesh.geometry.attributes.position.count;
    for (let k = 0; k < n; k += every) { mesh.getVertexPosition(k, v); v.applyMatrix4(mesh.matrixWorld).applyMatrix4(inv); if (v.y > m) { m = v.y; at.x = v.x; at.z = v.z; } }
  }
  return m;
}
// a body's Surface clip, measured: its top at each 1/fps s
// (topSteps: the same a moment of the clip at a time, steps.js)
export const measureTop = (body, clip, how) => drain(topSteps(body, clip, how));
export function* topSteps(body, clip, { fps = 30, most = 1500 } = {}) {
  const dur = clip.duration, n = Math.max(2, Math.round(dur * fps) + 1), top = new Float32Array(n), x = new Float32Array(n), z = new Float32Array(n), at = {};
  let pts = 0; for (const m of body.meshes) if (m.isSkinnedMesh) pts += m.geometry.attributes.position.count;
  const every = Math.max(1, Math.ceil(pts / most));
  const s0 = body.o.scale.x; body.o.scale.setScalar(1); body.o.position.set(0, 0, 0); body.o.rotation.set(0, 0, 0);
  for (let i = 0; i < n; i++) { body.pose({ a: { clip: clip.name, t: Math.min(dur, i / fps), w: 1 } }); top[i] = topOf(body, every, at); x[i] = at.x; z[i] = at.z; yield; }
  body.o.scale.setScalar(s0);
  return { dt: 1 / fps, dur, top, x, z };
}
export function topAt(curve, t) {
  const x = Math.max(0, Math.min(curve.dur, t)) / curve.dt, i = Math.floor(x), f = x - i, T = curve.top;
  if (i >= T.length - 1) return T[T.length - 1];
  return T[i] + (T[i + 1] - T[i]) * f;
}
// how high the top of a swimmer's drawn body is over the sea's surface now (metres), from its pose, or null when its Surface
// clip is not what it shows (not in it, or still fading in)
export function topNow(curve, pose, y, scale, sea) {
  if (!curve || !pose || !pose.a || pose.a.clip !== SURFACE || pose.a.w < LEAST_W) return null;
  return y + scale * topAt(curve, pose.a.t) - sea;
}
// where on the sea the top of that body is now: from its drawn place, turn and size: [x, z]
export function topPlace(curve, pose, x, z, yaw, scale) {
  const i = Math.max(0, Math.min(curve.top.length - 1, Math.round(pose.a.t / curve.dt))), a = curve.x[i] * scale, b = curve.z[i] * scale, c = Math.cos(yaw), s = Math.sin(yaw);
  return [x + c * a + s * b, z - s * a + c * b];
}
export function makeBreaches() {
  const last = new Map();
  return {
    step(id, top) {
      if (top === null || top === undefined) { last.delete(id); return false; }
      const was = last.get(id); last.set(id, top);
      return was !== undefined && was <= 0 && top > 0;
    },
    forget: (id) => last.delete(id),
  };
}
