// FROM WHERE A HATCHING IS SEEN, and to which side the baby is set down: plain sums, no page (tests/hatchview.test.mjs). Four places, gone between: close before the egg, as low as it lies; back a little, as it lies there whole;
// beside you both as you hold it; low and close to it on the ground, with you crouching behind. The side is the open one: no trunk, no stone and nobody between the eye and what it looks at.
//   pickSide({ yaw, front: { x, z }, shapes, own })  -> { side: 1 | -1, turn, dir: [x, z], heading, spot: [x, z], eye: [x, z], cost }      yaw: the way the incubator's front looks; front: where you stand; own: { x, z, r } the incubator (not in its own way)
//     ahead: the incubator's own front, where you stand at its side: rather set down on that side of it
//   closeBy({ at: [x, y, z], ahead, you, side, shapes, tall })  -> { yaw, eyes: [a, b] }     the first two places' ways, and the way the egg's hole looks: always in over the incubator's own front (ahead), since its lamps stand behind the egg;
//     you: the way from it to you (at its front the hole is toward you; at its side, halfway); round a trunk where one is there
//   places(P, { at: [x, y, z], ground, tall, eyes })     -> [{ eye, to }, ...four]
//   along(t, CUE)                                  -> [a, b, c], how far on from each to the next
import { inside } from '../../labs/dino/walk.js?v=5';

// how far to the side of straight ahead the eye goes for the last two, nearest to the best first; metres: the spot before you, the eye from there
// (most: radians the first two are off the incubator's front at most)
export const VIEW = { turns: [0.5, 0.25, 0.8, 0, 1.1, -0.3], spot: 0.5, wide: 1.55, close: 0.95, egg: 0.5, whole: 0.64, most: 1.1 };
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, part = (t, a, b) => (t - a) / (b - a), turned = (o, s, b) => [o[0] * Math.cos(b) + s[0] * Math.sin(b), o[1] * Math.cos(b) + s[1] * Math.sin(b)];
export function pickSide({ yaw, front, shapes = [], own = null, ahead = yaw }) {
  const o = [Math.sin(yaw), Math.cos(yaw)], L = shapes.filter((s) => !s.low && !(own && Math.hypot(s.x - own.x, s.z - own.z) < own.r)), hit = (x, z, r) => L.reduce((n, s) => Math.max(n, inside(s, x, z, r)[0]), 0);
  const line = (a, b) => { let n = 0; for (let i = 0; i <= 12; i++) { const k = i / 12; if (hit(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0.16) > 0) n++; } return n; }; let best = null;
  for (const side of [1, -1]) { const s = [o[1] * side, -o[0] * side], spot = [front.x + s[0] * VIEW.spot, front.z + s[1] * VIEW.spot]; VIEW.turns.forEach((turn, i) => { const dir = turned(o, s, turn), eye = [spot[0] + dir[0] * VIEW.wide, spot[1] + dir[1] * VIEW.wide], cost = line(eye, spot) + line(eye, [front.x, front.z]) + (hit(...spot, 0.3) > 0 ? 6 : 0) + i * 0.3 + (side < 0 ? 0.05 : 0) + (s[0] * Math.sin(ahead) + s[1] * Math.cos(ahead) < -0.3 ? 1.5 : 0); if (!best || cost < best.cost - 1e-9) best = { side, turn, dir, s, o, heading: Math.atan2(s[0], s[1]), spot, eye, cost, front: [front.x, front.z] }; }); }
  return best;
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function closeBy({ at, ahead, you = ahead, side = 1, shapes = [], tall = 1 }) {
  const off = wrap(you - ahead), beside = Math.abs(off) > 0.7, yaw = wrap(ahead + Math.max(-0.5, Math.min(0.5, off))), to = beside ? -Math.sign(off) : side, L = shapes.filter((s) => !s.low && Math.hypot(s.x - at[0], s.z - at[2]) > 0.6);
  const free = (a, r) => { for (let i = 1; i <= 8; i++) if (L.some((s) => inside(s, at[0] + Math.sin(a) * r * i / 8, at[2] + Math.cos(a) * r * i / 8, 0.12)[0] > 0)) return false; return true; };
  const eyes = [[0.28, VIEW.egg * tall], [0.55, VIEW.whole * (tall > 1 ? 1.15 : 1)]].map(([a, r]) => { const w = yaw + to * a; for (const d of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9]) { const q = w + d; if (Math.abs(wrap(q - ahead)) < VIEW.most && free(q, r)) return wrap(q); } return Math.abs(wrap(w - ahead)) < VIEW.most ? wrap(w) : ahead; });
  return { yaw, eyes };
}
export function places(P, { at, ground, tall = 1, eyes }) {
  const [a, b] = eyes.map((q) => [Math.sin(q), Math.cos(q)]), T3 = tall > 1 ? 1.25 : 1, up = (d, r, y) => [at[0] + d[0] * r, at[1] + y, at[2] + d[1] * r], from = (r, y) => [P.spot[0] + P.dir[0] * r, ground + y, P.spot[1] + P.dir[1] * r];
  return [{ eye: up(a, VIEW.egg * tall, 0.15 * tall), to: [at[0], at[1] + 0.005, at[2]] }, { eye: up(b, VIEW.whole * (tall > 1 ? 1.15 : 1), 0.36), to: [at[0], at[1] + 0.03, at[2]] },
    { eye: from(VIEW.wide * T3, 1.05), to: [P.front[0] + P.s[0] * 0.3, ground + 0.98, P.front[1] + P.s[1] * 0.3] }, { eye: from(VIEW.close * T3, 0.5), to: [P.spot[0] - P.s[0] * 0.05, ground + 0.24, P.spot[1] - P.s[1] * 0.05] }];
}
export const along = (t, C) => [smooth(part(t, C.burst + 0.1, C.burst + 1.8)), smooth(part(t, C.lift - 0.3, C.up + 0.5)), smooth(part(t, C.down, C.ground + 0.8))];
