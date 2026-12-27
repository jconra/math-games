// WHERE THE VIEW GOES TO SOMEONE AT THE TABLE, on the slides that ask who you are: near enough to see their face well, the projector's big screen beside it
// (on a screen held upright, above it), both whole in the picture and nobody before either. Worked out for whatever shape the window has, from
// where people sit, so there is no list of cameras to keep. Plain numbers in the lab's plan (x right, z down the page to the door, y up), no page
// (tests/who.test.mjs); table.js says where the heads are, start.js moves the camera.
//   viewOf({ who, others, aspect }) -> { eye: [x, y, z], yaw, pitch, fov, side: 'left' | 'right' | 'under', out: [ids] }     who: { head: [x, y, z], faces: heading, low: how far down their body reaches }; others: the same, whoever else is there
//        yaw: 0 looks along -z, at the screen's wall, more is to the right; pitch: up; fov: up and down, degrees; side: on which side of the screen's picture they are;
//        out: held upright only: who has to be left out of the picture (not drawn), because the eye is where they sit or they would be before the face or the screen
//   viewOfAll({ heads, aspect }), screenFrom(eye, aspect), fromSeat({ who, others, aspect }) -> { eye, yaw, pitch, fov }     everyone together; the screen alone, from a place; from someone's own chair
//   wayTo(from, to, bodies) -> a way for the eye between two places that comes near nobody: at(k) -> [x, y, z], k 0 to 1; .long
import { PICTURE } from './screen.js?v=2';
const R = Math.PI / 180;
// near, far: metres from the eye to the face; head: what of a person has to be whole in the picture (metres to each side of the middle of the head, over it, under it: the collar);
// crowd: what it costs that other people's backs fill the picture; rise: how far up the one looked at can look without a stiff neck, radians, and what each more costs; left: what each one left out costs; leaves: what a plant right behind the head costs;
// face: how much of the picture's height a head would like to fill; round: how far to the side of the way they sit they can be looked at from (the window wide, and held upright): they turn on their seat, `turns` radians at most (turnOf; `further` where the window is held upright and the view has to stand almost behind them), and then their head
export const LOOKS_BEST = { near: 1.05, far: 3.4, head: [0.17, 0.2, 0.3], tall: 0.27, face: [0.4, 0.27], round: [88 * R, 117 * R], turns: 0.5, further: 0.8, over: 1.02, crowd: [2, 1], rise: [26 * R, 2.5], left: 0.25, leaves: 0.5, room: { x: [-3.2, 3.6], y: [1.0, 1.95], z: [-18.4, -10.35] }, keep: 0.42, margin: 0.03 };
const { x: PX, y: PY, z: PZ } = PICTURE, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// HOW MUCH OF SOMEONE IS DRAWN, by how far the eye is from their head (table.js draws them so, dot by dot). gone: metres: whole from there on, and not at all (an eye may be
// where someone else's head is); own: the same for the one whose own eyes the view has just been, so that it is well out of their head before they are seen. That gives
// way within `mine` seconds of the view having left their chair: a view of them may come to rest nearer than own[0] (held upright it does, and from their own chair it
// goes straight there), and resting, they have to be whole.
export const SEEN = { gone: [0.75, 0.5], own: [1.18, 0.95], mine: 0.6 };
//   seenFrom(metres, mine) -> 0 (not drawn) to 1 (whole)        mine: 1 as the view leaves their chair, 0 once SEEN.mine seconds have gone by
export const seenFrom = (d, mine = 0) => { const far = SEEN.gone[0] + (SEEN.own[0] - SEEN.gone[0]) * mine, close = SEEN.gone[1] + (SEEN.own[1] - SEEN.gone[1]) * mine; return clamp((d - close) / (far - close), 0, 1); };
// someone's body, as an upright post with a head on it: how near a line from a to b comes to it, less its own size (under nought: it goes through them)
// (chair: an empty chair, no more than its back is high)
const POST = { r: 0.27, head: 0.15, chair: [0.32, 1.04] };
export function clearOf(a, b, p) {
  // (looked at each hand's breadth of the way, half a metre either side of where the line passes them: nowhere else can it be nearer)
  const dx = b[0] - a[0], dz = b[2] - a[2], long = Math.hypot(dx, b[1] - a[1], dz) || 1e-6, by = clamp(((p.head[0] - a[0]) * dx + (p.head[2] - a[2]) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1), h = 0.09 / long;
  const past = Math.hypot(a[0] + dx * by - p.head[0], a[2] + dz * by - p.head[2]); if (past > 0.7) return past - POST.chair[0];       // (well clear of them, whatever the height: the least it can be)
  let least = Infinity; for (let i = -6; i <= 6; i++) { const t = clamp(by + i * h, 0, 1), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t, flat = Math.hypot(x - p.head[0], z - p.head[2]), up = p.head[1] - 0.2; if (p.chair) { least = Math.min(least, Math.hypot(Math.max(0, flat - POST.chair[0]), Math.max(0, y - POST.chair[1]))); continue; }
    least = Math.min(least, Math.hypot(flat, y - p.head[1]) - POST.head, y < up ? (y > (p.low ?? 0.4) ? flat - POST.r : Infinity) : Math.hypot(Math.max(0, flat - POST.r + 0.1), y - up)); } return least;
}
// what of the screen's picture has something written on it, all but its very rim: points nearer each other than a head is wide
export const WRITTEN = []; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 5; j++) WRITTEN.push([PX[0] + (PX[1] - PX[0]) * (0.04 + 0.92 * i / 8), PY[0] + (PY[1] - PY[0]) * (0.05 + 0.9 * j / 5), PZ]);
const angles = (e, p) => { const dx = p[0] - e[0], dy = p[1] - e[1], dz = p[2] - e[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
// how far someone turns on their seat toward an eye beside them: signed, as `heading` has it
export const turnOf = (who, e, most = LOOKS_BEST.turns) => { const d = wrap(Math.atan2(e[0] - who.head[0], e[2] - who.head[2]) - who.faces); return Math.sign(d) * clamp(Math.abs(d) - 25 * R, 0, most); };
// how much of the picture's area other people's bodies fill, those of them that are drawn (each a flat board half a metre wide)
export function crowdOf(V, others, aspect) {
  const e = V.eye, half = Math.tan(V.fov * R / 2), cy = Math.cos(V.yaw), sy = Math.sin(V.yaw), cp = Math.cos(V.pitch), sp = Math.sin(V.pitch), c = (v) => clamp(v, -1, 1); let sum = 0;
  for (const o of others) { if (o.chair) continue; const dx = o.head[0] - e[0], dz = o.head[2] - e[2], f = -dz * cy + dx * sy, r = dx * cy + dz * sy; if (f < 0.35 || Math.hypot(dx, dz) < SEEN.gone[1]) continue; const up = (y) => { const dy = y - e[1]; return (dy * cp - f * sp) / (f * cp + dy * sp) / half; };
    sum += Math.max(0, c((r + 0.25) / f / half / aspect) - c((r - 0.25) / f / half / aspect)) * Math.max(0, c(up(o.head[1] + 0.12)) - c(up(o.low ?? 0.4))) / 4; }
  return sum;
}
// where someone's head really is as they sit: they lean back in the chair, a hand's breadth behind the place the seat's plan gives (measured on all five, 2026-12-27); who stands, or leans in over the table, is where it says
export const leansBack = (C, head, faces) => (C.stand || C.hands === 'one' ? head : [head[0] - Math.sin(faces) * 0.1, head[1], head[2] - Math.cos(faces) * 0.1]);
// THE TWO PLANTS at the screen's wall (labs/wormhole/rooms/conf.js: the middle of each on the plan, how far its leaves reach, how high): a leaf right behind a head looks as if it grew out of the hair.
//   leavesAt(eye, head) -> 0 (well beside the head, or wholly hidden by it) to 1 (right behind it, and to be seen over it or beside it)
export const PLANTS = [{ at: [-4.9, -19.0], r: 0.35, top: 1.76 }, { at: [4.9, -19.2], r: 0.36, top: 1.29 }];
export function leavesAt(e, H) {
  const [ha, hb] = angles(e, H), d = Math.hypot(H[0] - e[0], H[1] - e[1], H[2] - e[2]), hw = Math.atan(0.13 / d); let most = 0;
  for (const P of PLANTS) { const far = Math.hypot(P.at[0] - e[0], P.at[1] - e[2]); if (far < d) continue; const [pa] = angles(e, [P.at[0], e[1], P.at[1]]), pw = Math.atan(P.r / far), top = Math.atan2(P.top - e[1], far), off = Math.abs(wrap(pa - ha)); if (top < hb - Math.atan(0.12 / d) || (off + pw < hw && top < hb + Math.atan(0.11 / d))) continue; most = Math.max(most, clamp((hw + pw + 0.035 - off) / 0.07, 0, 1)); }
  return most;
}
const memo = new Map();
export function viewOf({ who, others = [], aspect = 16 / 9 }) {
  const key = JSON.stringify([who.head, who.faces, +aspect.toFixed(2), others.map((o) => o.head)]); if (memo.has(key)) return memo.get(key);
  const L = LOOKS_BEST, upright = aspect < 1, H = who.head, corners = [[PX[0], PY[0], PZ], [PX[1], PY[0], PZ], [PX[0], PY[1], PZ], [PX[1], PY[1], PZ]]; let best = null;
  const see = WRITTEN;      // (closer together than a head is wide)
  // (every place an eye could be, by how good the picture from there is; then, from the best down, the first with nobody in the way of it. On a screen held upright the
  // eye may be where someone else's is, or behind them: they are not drawn then)
  const all = []; for (let x = L.room.x[0]; x <= L.room.x[1]; x += 0.1) for (let z = Math.max(H[2] + 0.35, L.room.z[0]); z <= L.room.z[1]; z += 0.1) for (const y of upright ? [1.45, 1.6, 1.75, 1.9, 2.05, 2.2] : [1.12, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9]) {
    const e = [x, y, z], d = Math.hypot(H[0] - x, H[1] - y, H[2] - z); if (d < L.near || d > L.far) continue; if (Math.abs(x) < 0.8 && y < 1.1) continue;
    const off = Math.abs(wrap(Math.atan2(x - H[0], z - H[2]) - who.faces)); if (off > L.round[upright ? 1 : 0] || Math.hypot(H[0] - x, H[2] - z) < L.keep + 0.5) continue; const at = others.filter((o) => Math.hypot(o.head[0] - x, o.head[2] - z) < (o.chair ? L.keep : upright ? 0.5 : L.keep)); if (at.length && (!upright || at.some((o) => o.chair))) continue;
    const v = framed(e, H, corners, aspect, upright); if (!v) continue;
    // (a big face, a big screen, looked at more from the front than from the side)
    all.push({ ...v, eye: e, off, at, score: (upright ? 2.2 : 1.2) * Math.min(1, v.face / L.face[upright ? 1 : 0]) + 1.3 * v.wide - (upright ? 0.8 : 0.55) * Math.max(0, off - L.turns - 20 * R) - 0.5 * Math.abs(v.pitch) - 0.35 * v.covers - (upright ? 0 : 0.6 * Math.abs(v.faceAt - 0.48)) - 0.12 * at.length });
  }
  // (other people's backs, a plant's leaves round the head, and an eye so high that the one looked at has to crane their neck, make it worse)
  for (const v of all) v.score -= L.crowd[upright ? 1 : 0] * crowdOf(v, others, aspect) + L.leaves * leavesAt(v.eye, H) + (upright ? L.rise[1] * Math.max(0, Math.atan2(v.eye[1] - H[1], Math.hypot(H[0] - v.eye[0], H[2] - v.eye[2])) - L.rise[0]) : 0);
  all.sort((a, b) => b.score - a.score); const before = ({ eye: e, at }, o) => !at.includes(o) && (clearOf(e, [H[0], H[1] + 0.05, H[2]], o) < 0.02 || clearOf(e, [H[0], H[1] - 0.25, H[2]], o) < 0 || see.some((p) => clearOf(e, p, o) < 0.03));
  if (!upright) best = all.find((v) => !others.some((o) => before(v, o))) || null;
  else for (const v of all) { if (best && v.score <= best.score) break; const out = others.filter((o) => before(v, o)); if (out.some((o) => o.chair)) continue; const score = v.score - L.left * out.length; if (!best || score > best.score) best = { ...v, score, out: [...out, ...v.at].map((o) => o.id) }; }
  memo.set(key, best); return best;
}
// the way to look, and how wide, so that the screen's whole picture and the head are in it, the middle of them in its middle
function framed(e, H, corners, aspect, upright) {
  const L = LOOKS_BEST, d = Math.hypot(H[0] - e[0], H[1] - e[1], H[2] - e[2]), [ha, hb] = angles(e, H), hw = Math.atan(L.head[0] / d), C = corners.map((c) => angles(e, c)), x0 = Math.min(...C.map((c) => c[0])), x1 = Math.max(...C.map((c) => c[0])), y0 = Math.min(...C.map((c) => c[1])), y1 = Math.max(...C.map((c) => c[1]));
  const hx = [ha - hw, ha + hw], hy = [hb - Math.atan(L.head[2] / d), hb + Math.atan(L.head[1] / d)]; let side = ha < (x0 + x1) / 2 ? 'left' : 'right';
  // (how much of the screen's picture the head stands before: upright it must stay under it, else at most the empty end of it)
  const covers = Math.max(0, Math.min(hx[1], x1) - Math.max(hx[0], x0)) / (x1 - x0); if (upright) { if (hy[1] > y0 - 0.02) return null; side = 'under'; } else { const inside = side === 'left' ? hx[1] - x0 : x1 - hx[0]; if (inside / (x1 - x0) > 0.3) return null; }
  const ax = [Math.min(hx[0], x0), Math.max(hx[1], x1)], ay = [Math.min(hy[0], y0), Math.max(hy[1], y1)], yaw = (ax[0] + ax[1]) / 2, pitch = (ay[0] + ay[1]) / 2;
  // (measured on the flat picture, as a lens lays it: every corner, seen from the middle)
  let mx = 0, my = 0; const on = (p) => { const dx = p[0] - e[0], dy = p[1] - e[1], dz = p[2] - e[2], cy = Math.cos(yaw), sy = Math.sin(yaw), f = -dz * cy + dx * sy, r = dx * cy + dz * sy, cp = Math.cos(pitch), sp = Math.sin(pitch), ff = f * cp + dy * sp, u = dy * cp - f * sp; return [r / ff, u / ff, ff]; };
  const rx = Math.cos(ha), rz = Math.sin(ha), pts = [...corners, ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, t]) => [H[0] + rx * s * L.head[0], H[1] + (t > 0 ? L.head[1] : -L.head[2]), H[2] + rz * s * L.head[0]])].map(on); if (pts.some((p) => p[2] < 0.2)) return null;
  const X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]), cx = (Math.min(...X) + Math.max(...X)) / 2, cyy = (Math.min(...Y) + Math.max(...Y)) / 2; mx = (Math.max(...X) - Math.min(...X)) / 2 + Math.abs(cx); my = (Math.max(...Y) - Math.min(...Y)) / 2 + Math.abs(cyy);
  const half = Math.max(my, mx / aspect) * (1 + L.margin * 2), fov = 2 * Math.atan(half) / R; if (fov > (upright ? 86 : 62)) return null;
  const h = on(H), wide = (Math.max(...pts.slice(0, 4).map((p) => p[0])) - Math.min(...pts.slice(0, 4).map((p) => p[0]))) / (2 * half * aspect);
  return { yaw, pitch, fov: Math.max(12, fov), side, covers, wide, face: L.tall / d / (2 * half), faceAt: 0.5 - h[1] / (2 * half), faceX: 0.5 + h[0] / (2 * half * aspect) };
}
// THE SCREEN FROM SOMEWHERE: looked at from `eye`, as near as shows all of its picture whatever the window's shape (as the first slide is seen: start.js); part: only from here to there across it, 0 to 1
const MIDDLE = [-0.07, 1.86, -19.7];
export function screenFrom(eye, aspect, part = null) {
  const px = part ? part.map((k) => PX[0] + (PX[1] - PX[0]) * k) : PX, [yaw, pitch] = angles(eye, part ? [(px[0] + px[1]) / 2, MIDDLE[1], MIDDLE[2]] : MIDDLE); let a = 0, b = 0; for (const x of px) for (const y of PY) { const p = [x, y, PZ], dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2], f = -dz * Math.cos(yaw) + dx * Math.sin(yaw), r = dx * Math.cos(yaw) + dz * Math.sin(yaw), ff = f * Math.cos(pitch) + dy * Math.sin(pitch), u = dy * Math.cos(pitch) - f * Math.sin(pitch); a = Math.max(a, Math.abs(r / ff)); b = Math.max(b, Math.abs(u / ff)); }
  return { eye, yaw, pitch, fov: clamp(2 * Math.atan(Math.max(a * 1.045 / aspect, b * 1.38)) / R, 30, 100) };
}
// ...and from someone's own chair: from their eyes, or where they would lean to if a head is in the way of it
export function fromSeat({ who, others = [], aspect = 16 / 9 }) {
  const H = who.head, see = WRITTEN, tries = [];
  for (let dx = -0.8; dx <= 0.81; dx += 0.1) for (let dz = -0.4; dz <= 0.41; dz += 0.2) for (const dy of [0.02, 0.14, 0.28, 0.42, 0.56, 0.7]) { const e = [H[0] + dx, H[1] + dy, H[2] + dz]; if (!others.some((o) => Math.hypot(o.head[0] - e[0], o.head[2] - e[2]) < LOOKS_BEST.keep)) tries.push({ e, off: Math.hypot(dx, dy, dz) }); }
  // (the nearest to their own eyes from which nobody is before any of the screen, with a little to spare)
  const spare = 0.06; let best = null; for (const t of tries.sort((a, b) => a.off - b.off)) { let near = Infinity; for (const o of others) for (const p of see) near = Math.min(near, clearOf(t.e, p, o)); const score = Math.min(near, spare) * 20 - t.off; if (!best || score > best.score) best = { e: t.e, near, score }; if (near >= spare) break; }
  return { ...screenFrom(best.e, aspect), near: best.near };
}
// EVERYONE TOGETHER: from over the door's end of the table, the screen in the middle and all of `heads` round it, as large as the window's shape allows
export const ALL_FROM = [0.12, 1.92, -10.75];
export function viewOfAll({ heads, aspect = 16 / 9 }) {
  const eye = ALL_FROM, pts = [...heads.flatMap((h) => [[h[0] - 0.3, h[1] + 0.42, h[2]], [h[0] + 0.3, h[1] - 0.45, h[2]]])]; for (const x of PX) for (const y of PY) pts.push([x, y, PZ]);
  let yaw = 0, pitch = -0.12, fov = 60; for (let n = 0; n < 6; n++) { const q = pts.map((p) => { const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2], f = -dz * Math.cos(yaw) + dx * Math.sin(yaw), ff = f * Math.cos(pitch) + dy * Math.sin(pitch); return [(dx * Math.cos(yaw) + dz * Math.sin(yaw)) / ff, (dy * Math.cos(pitch) - f * Math.sin(pitch)) / ff]; }), X = q.map((p) => p[0]), Y = q.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); yaw += Math.atan((x0 + x1) / 2); pitch += Math.atan((y0 + y1) / 2); fov = clamp(2 * Math.atan(Math.max((x1 - x0) / 2 / aspect, (y1 - y0) / 2) * 1.04) / R, 24, 86); }
  return { eye, yaw, pitch, fov };
}
// THE WAY THERE: up a little and over, by the first of a few arcs that keeps clear of everyone; the longer the way the higher
export function wayTo(a, b, bodies = []) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), make = (up, side) => { const mx = (a[0] + b[0]) / 2 * (1 - side), mz = (a[2] + b[2]) / 2, my = Math.max(a[1], b[1]) + up, c = [2 * mx - (a[0] + b[0]) / 2, 2 * my - (a[1] + b[1]) / 2, 2 * mz - (a[2] + b[2]) / 2]; return (k) => { const u = 1 - k; return [0, 1, 2].map((i) => u * u * a[i] + 2 * u * k * c[i] + k * k * b[i]); }; };
  let best = null; for (const up of [0, 0.12, 0.25, 0.4, 0.55, 0.7]) for (const side of [0, 0.5, 1]) { const at = make(up, side); let near = Infinity; for (let i = 0; i < 24; i++) { const p = at(i / 24), q = at((i + 1) / 24); for (const o of bodies) near = Math.min(near, clearOf(p, q, o)); } const got = Math.min(near, 0.2) - up * 0.08 - side * 0.03; if (!best || got > best.got + 1e-9) best = { at, got, near }; }
  return { at: best.at, near: best.near, long };
}
export { clamp };
