// WHERE THE NAMES GO, over the heads of everyone at the table (nametags.js draws them): each over its own person, and moved aside or up, with a thin line down to them, where it would lie on
// another name, on the projector's screen or on somebody's face. The same places whoever is lit, so nothing jumps as you go from one to the next. Plain numbers, no page (tests/tags.test.mjs).
//   placeTags({ tags: [{ id, head: [x, y, z], w, h }], faces: [[x, y, z], ...], view: { eye, yaw, pitch, fov }, W, H, up }) -> { id: { dx, dy, line } }
//        w, h: how large a name is, pixels (the middle of its lower edge stands `up` metres over the head); faces: everybody's; dx, dy: pixels to the right and up from there; line: it stands so far off that a line has to lead down
import { PICTURE } from './screen.js?v=1';
export const PLACES = { air: 7, edge: 8, step: 9, wide: 0.26, high: 0.3, line: 20 };
// a place in the plan -> [x, y from the top, metres before the eye], pixels
export function onGlass(p, { eye, yaw, pitch, fov }, W, H) { const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2], f = -dz * Math.cos(yaw) + dx * Math.sin(yaw), r = dx * Math.cos(yaw) + dz * Math.sin(yaw), ff = f * Math.cos(pitch) + dy * Math.sin(pitch), u = dy * Math.cos(pitch) - f * Math.sin(pitch), k = H / 2 / Math.tan(fov * Math.PI / 360) / ff; return [W / 2 + r * k, H / 2 - u * k, ff]; }
const over = (a, b, air = 0) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + air) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + air);
export const boxOf = (t, p) => [t.x + p.dx - t.w / 2, t.y - p.dy - t.h, t.x + p.dx + t.w / 2, t.y - p.dy];
// (how much of a line from a to b lies in a box: looked at in a few places)
const through = (a, b, q) => { let n = 0; for (let i = 1; i < 8; i++) { const x = a[0] + (b[0] - a[0]) * i / 8, y = a[1] + (b[1] - a[1]) * i / 8; if (x > q[0] && x < q[2] && y > q[1] && y < q[3]) n++; } return n; };
export function placeTags({ tags, faces = [], view, W, H, up = 0.2 }) {
  const K = PLACES, T = tags.map((t) => { const [x, y] = onGlass([t.head[0], t.head[1] + up, t.head[2]], view, W, H); return { ...t, x, y }; }), at = T.map(() => ({ dx: 0, dy: 0 }));
  const corners = [0, 1].flatMap((i) => [0, 1].map((j) => onGlass([PICTURE.x[i], PICTURE.y[j], PICTURE.z], view, W, H))), screen = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))];
  const heads = faces.map((p) => { const [x, y, d] = onGlass(p, view, W, H), k = H / 2 / Math.tan(view.fov * Math.PI / 360) / d; return [x - 0.12 * k, y - 0.16 * k, x + 0.12 * k, y + 0.14 * k]; });
  const cost = (i, p) => { const t = T[i], b = boxOf(t, p), a = t.w * t.h; let c = Math.abs(p.dx) / H * 2.2 + p.dy / H * 1.6 + (Math.abs(p.dx) > t.w / 2 ? 0.05 : 0); if (b[0] < K.edge || b[2] > W - K.edge) c += 0.6 + Math.max(K.edge - b[0], b[2] - W + K.edge) / t.w * 4; if (b[1] < 4 || b[0] < 2 || b[2] > W - 2) c += 9; c += over(b, screen, K.air) / a * 40 + (over(b, screen, K.air) > 0 ? 2 : 0); for (const h of heads) c += over(b, h) / a * 20 + (over(b, h) > 0 ? 1.2 : 0);
    const foot = [t.x + Math.max(-t.w / 2 + 12, Math.min(t.w / 2 - 12, -p.dx)) + p.dx, t.y - p.dy], down = [t.x, t.y]; for (let j = 0; j < T.length; j++) if (j !== i) { const q = boxOf(T[j], at[j]), o = over(b, q, K.air); if (o > 0) c += 3 + o / a * 40; c += 0.5 * through(foot, down, q); } for (const h of heads) c += 0.3 * through(foot, down, h); return c; };
  const tries = [], nx = Math.ceil(W * K.wide / K.step), ny = Math.ceil(H * K.high / K.step); for (let i = -nx; i <= nx; i++) for (let j = 0; j <= ny; j++) tries.push({ dx: i * K.step, dy: j * K.step }); tries.sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy));
  for (let round = 0; round < 6; round++) { let moved = false; for (let i = 0; i < T.length; i++) { let best = at[i], c = cost(i, best) - 1e-6; for (const p of tries) { const q = Math.abs(p.dx) / H * 2.2 + p.dy / H * 1.6; if (q >= c) continue; const k = cost(i, p); if (k < c) { c = k; best = p; } } if (best !== at[i]) { at[i] = best; moved = true; } } if (!moved) break; }
  return Object.fromEntries(T.map((t, i) => [t.id, { ...at[i], line: Math.hypot(at[i].dx, at[i].dy) > K.line, box: boxOf(t, at[i]), foot: [t.x, t.y] }]));
}
