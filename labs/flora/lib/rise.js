// THE RISE, apart from three.js (plain JavaScript: the labs' tests and rigs read the same sums) and its shader lines.
// THE RISE (DINO VIEW 1, the game's maker's standing rule for every project: a plant never switches on or off in view; it
// rises from the ground as it comes into reach and sinks back as it leaves). A copy drawn with a rise is grown up from its
// root by how far it is from the eye: whole from "from" in, nothing from "to" out, smoothly between, each copy by its own
// distance (never a block at once), in metres (by: 'm') or in its own heights (by: 'h', so a tall tree reaches further
// than a small one, as it stands taller on the screen). The same numbers in the plant shader and the picture's, so a
// copy handing over from whole to picture rises and sinks alike. uRise = (from, to, by 'h' 1 / 'm' 0, the plant's height).
//   flora.rise(fieldOrMesh, { from, to, by }) a field's or a plant's; stand.rise = { from, to, by } or { px: [gone, whole] }
//   riseAt(d, size, R): the same sum in JavaScript (tests, rigs)
export function riseVec(rise, height, out = [0, 0, 0, 0]) {
  if (!rise || !(rise.to > rise.from)) { out[0] = out[1] = out[2] = out[3] = 0; return out; }
  out[0] = rise.from; out[1] = rise.to; out[2] = rise.by === 'h' ? 1 : 0; out[3] = height || 1; return out;
}
export function riseAt(d, size, R) {
  if (!R || !(R[1] > 0)) return 1;
  const m = R[2] > 0.5 ? d / (R[3] * size) : d, t = Math.min(1, Math.max(0, (m - R[0]) / (R[1] - R[0])));
  return 1 - t * t * (3 - 2 * t);
}
export const RISE_GLSL = /* glsl */`
float floraRise(float d, float sc) { float m = uRise.z > 0.5 ? d / (uRise.w * sc) : d; return 1.0 - smoothstep(uRise.x, uRise.y, m); }`;

