// THE FIRST SIGHT (Mathozoic Island, slice 1): a herd of plant eaters in plain sight from a door as it opens. Plain JavaScript, no three.js
// (tested headless). Asked for by makeIsland's `firstSight`; asked for nothing, nothing is any different.
// It chooses only WHERE a run's own herd begins: spots that can really be seen from the door past the ground, trunks, bushes and boulders. The
// simulation sets its own animals down on them as the run starts (labs/ecosystem-rt/firstherd.js, settings.world.first); from then on they live as
// every other animal does and go where they like.
//   const first = herdSpots({ L, planted, ground, door })     (herdSteps: the same a piece at a time, for steps.js)
//     L: the land, its clearing in it (clearing.js inClearing); planted: the plants as they stand (plants.planted: { kind: [x, y, z, height, ...] });
//     ground(x, z): the ground's height; door: { x, z, heading, y }: the middle of the doorway, the way it faces, its floor's level
//     -> { kind, spots: [[x, z, h], ...], seen: [0..1, ...] }: the best first; h: the way it faces, as the simulation has it (0 along +x, a
//        quarter turn along +z); seen: how much of a grown one there shows from the door
import { SIZES } from '../dino-models/sizes.js?v=1';
import { MODELS } from './models.js?v=3';
import { drain } from './steps.js?v=1';

// THE STAND-IN, until the game's maker has chosen: WHICH HERD (a kind of plant eater of the run, ecosystem-rt/species.js: 'plateback' Stegosaurus,
// 'horned' Triceratops, 'longneck' Brachiosaurus, 'duckbill', 'clubtail', 'domehead', 'runner') AND HOW NEAR the nearest of them stands to the
// door, metres (further where nothing nearer can be seen whole). How many: the family as the run has it (3 to 8 of a kind).
export const FIRST = { kind: 'horned', near: 16 };

// the rest of the rule, metres and degrees
export const SIGHT = {
  far: 75,          // none is set down further from the door than this
  eye: 1.62, out: 4.5,          // looked for from the doorway, and from this far out of it
  ahead: 17, aside: 36,          // the first stands wholly within this of straight ahead (a phone held upright sees 21 to each side); the rest within this
  apart: 1.25, together: 3.6,          // two are no nearer than this many of their own lengths, and none further than this many from another of them
  slope: 16, trunk: 0.6,          // gentle ground; a trunk's edge no nearer its middle than this share of half its length
  step: 1.5,          // how finely the ground is gone over
};
// each plant as it hides what is behind it: [half its width, where its leaves begin, where they end, half its stem], shares of its height
const HIDES = { fig: [0.55, 0.3, 1, 0.055], crown: [0.45, 0.42, 1, 0.045], tall: [0.3, 0.68, 1, 0.02], tallDark: [0.35, 0.55, 1, 0.017], tallIvy: [0.33, 0.72, 1, 0.024], palm: [0.4, 0.75, 1, 0.025], palmTall: [0.35, 0.8, 1, 0.018], treeFern: [0.55, 0.55, 1, 0.045], banana: [0.4, 0.35, 1, 0.08],
  bamboo: [0.2, 0.1, 1, 0.1], figBush: [0.55, 0, 1, 0], cycad: [0.6, 0.1, 0.9, 0.1], horsetail: [0.2, 0, 1, 0.1], groundFern: [0.6, 0, 0.75, 0], elephantEar: [0.6, 0, 0.9, 0], longGrass: [0.6, 0, 0.8, 0], berry: [0.55, 0, 1, 0] };
const THIN = 1.2;          // (a plant lower than this lets half the light through where it does stand before something, a bigger one a fifth)

// a body's outline from the side as a few points: [along it from its middle, forward +, up], metres
export function outlineOf(form) {
  const S = SIZES[form], top = S.top || S.head, out = [];
  if (S.head > 1.6 * S.hip) { for (const a of [-0.1, 0, 0.1]) for (const b of [0.45, 0.8, 1.1]) out.push([a * S.len, b * S.hip]); for (const t of [0.25, 0.5, 0.75, 1]) out.push([(0.14 + 0.16 * t) * S.len, S.hip * 1.1 + (S.head - S.hip * 1.1) * t]); }
  else for (const a of [-0.32, -0.16, 0, 0.16, 0.32]) for (const b of [0.2, 0.45, 0.7, 0.95]) out.push([a * S.len, b * top]);
  return { len: S.len, points: out };
}
// what stands between a door and the ground before it
export function hiders({ L, planted, door, far = SIGHT.far }) {
  const out = [], fx = Math.sin(door.heading), fz = Math.cos(door.heading), add = (x, y, z, w, lo, hi, stem, pass) => { const dx = x - door.x, dz = z - door.z, f = dx * fx + dz * fz, s = Math.abs(dz * fx - dx * fz); if (f > -2 && f < far + w && s < f + 8 + w) out.push({ x, y, z, w, lo, hi, stem, pass }); };
  for (const k in HIDES) { const a = planted[k], S = HIDES[k]; if (a) for (let i = 0; i < a.length; i += 4) { const h = a[i + 3]; add(a[i], a[i + 1], a[i + 2], S[0] * h, a[i + 1] + S[1] * h, a[i + 1] + S[2] * h, S[3] * h, h < THIN ? 0.45 : 0.2); } }
  const B = L.boulders || []; for (let i = 0; i < B.length; i += 5) { const y = L.heightAt(B[i], B[i + 1]), r = B[i + 3] * 0.42; if (!L.clearing || L.clearing.plantAt(B[i], B[i + 1])) add(B[i], y, B[i + 1], r, y, y + B[i + 3] * 0.6, r, 0); }
  return out;
}
// how much light comes from a point to an eye: 0 behind the ground, a trunk or a boulder, less through leaves
export function lightFrom(H, ground, ex, ey, ez, qx, qy, qz) {
  const dx = qx - ex, dy = qy - ey, dz = qz - ez, d2 = dx * dx + dz * dz, d = Math.sqrt(d2); let t = 1;
  for (let s = 2; s < d - 1; s += 2) { const f = s / d; if (ground(ex + dx * f, ez + dz * f) > ey + dy * f) return 0; }
  for (const p of H) {
    const f = ((p.x - ex) * dx + (p.z - ez) * dz) / d2; if (f < 0 || f > 1) continue; const off = Math.hypot(ex + dx * f - p.x, ez + dz * f - p.z); if (off > p.w && off > p.stem) continue;
    const h = ey + dy * f; if (h < p.y - 0.2 || h > p.hi) continue; if (p.stem && off < p.stem && h < p.lo + 0.2) return 0; if (h < p.lo) continue;
    // (a crown is a ball; what grows from the ground is half of one)
    const u = off / p.w, v = p.lo <= p.y + 0.01 ? (h - p.y) / (p.hi - p.y) : Math.abs(2 * h - p.lo - p.hi) / (p.hi - p.lo); if (u * u + v * v < 1) { t *= p.pass; if (t < 0.02) return 0; }
  }
  return t;
}
// the share of a body seen from an eye [x, y, z], standing at x, z and facing h (as the simulation has it)
export function shareSeen(H, ground, eye, body, x, z, h) {
  const g = ground(x, z), c = Math.cos(h), s = Math.sin(h), dx = x - eye[0], dz = z - eye[2], d = Math.hypot(dx, dz) || 1, half = body.len / 2; let t = 0;
  // (only what stands on the way to it)
  const by = H.filter((p) => { const f = ((p.x - eye[0]) * dx + (p.z - eye[2]) * dz) / d; return f > -p.w && f < d + half && Math.abs((p.z - eye[2]) * dx - (p.x - eye[0]) * dz) / d < half + p.w; });
  for (const [a, b] of body.points) t += lightFrom(by, ground, eye[0], eye[1], eye[2], x + c * a, g + b, z + s * a); return t / body.points.length;
}

export const herdSpots = (o) => drain(herdSteps(o));
export function* herdSteps({ L, planted, ground, door, first = FIRST, rule = SIGHT, many = 10 }) {
  const R = rule, forms = MODELS[first.kind], body = outlineOf(Object.keys(forms)[0]), half = body.len / 2, fx = Math.sin(door.heading), fz = Math.cos(door.heading), DEG = Math.PI / 180;
  const at = (f, s) => [door.x + fx * f - fz * s, door.z + fz * f + fx * s], o = at(R.out, 0), eyes = [[door.x, door.y + R.eye, door.z], [o[0], ground(o[0], o[1]) + R.eye, o[1]]];
  const H = hiders({ L, planted, door, far: R.far + half }), trunks = H.filter((p) => p.stem > 0.02), spots = []; yield;
  const wild = 13.5 + half - (L.clearing ? Math.hypot(door.x - L.clearing.x, door.z - L.clearing.z) : 0);          // (never in the clearing: the simulation walks none in there)
  for (let f = Math.max(first.near, wild); f <= R.far; f += R.step) for (let s = -f; s <= f; s += R.step) {
    const ang = Math.atan2(s, f) / DEG, d = Math.hypot(f, s); if (Math.abs(ang) > R.aside || d > R.far) continue; const [x, z] = at(f, s), c = L.cellAt(x, z); if (!L.walk[c] || L.slope[c] > R.slope) continue;
    if (trunks.some((p) => Math.hypot(p.x - x, p.z - z) < p.stem + half * R.trunk)) continue;
    // (side on to the door, turned a little one way or the other, no two the same: a number of its own from where it is)
    const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453, r = n - Math.floor(n), side = r < 0.5 ? 1 : -1, turn = (r * 2 % 1 - 0.5) * 1.4, look = Math.atan2(z - door.z, x - door.x), h = look + side * Math.PI / 2 + turn;
    let seen = 1; for (const e of eyes) if (seen > 0.05) seen = Math.min(seen, shareSeen(H, ground, e, body, x, z, h)); if (seen > 0.05) spots.push({ x, z, h, seen, ang, d, side: Math.cos(turn), wide: Math.atan2(half * Math.abs(Math.cos(turn)), d) / DEG }); yield;
  }
  // the first: the most of it seen, side on, wholly before the door, near rather than far. Then the rest, each where it shows best beside those already
  // chosen, half as far again as the first and more or less, so they stand about and not in a row
  const got = [], take = (score) => { let best = null, bs = 0; for (const p of spots) { const v = score(p); if (v > bs) { bs = v; best = p; } } if (best) got.push(best); return best; };
  const near = (p) => 1 - 0.45 * (p.d - first.near) / (R.far - first.near); take((p) => (Math.abs(p.ang) + p.wide > R.ahead ? 0 : p.seen * p.seen * near(p) * p.side * (1 - 0.3 * Math.abs(p.ang) / R.ahead))); if (!got.length) take((p) => p.seen * near(p)); yield;
  while (got.length && got.length < many) {
    if (!take((p) => { let gap = 1e9, clear = 1; for (const q of got) { const e = Math.hypot(p.x - q.x, p.z - q.z); if (e < body.len * R.apart) return 0; gap = Math.min(gap, e); const over = (p.wide + q.wide - Math.abs(p.ang - q.ang)) / (2 * Math.min(p.wide, q.wide)); if (over > 0) clear *= 1 - 0.8 * Math.min(1, over); } return gap > R.together * body.len ? 0 : p.seen * clear * (1 - 0.5 * Math.abs(p.ang) / R.aside) * (1 - 0.6 * Math.min(1, Math.abs(p.d - 1.5 * first.near) / first.near)); })) break; yield;
  }
  // (never three running with their heads the same way: a herd feeds facing about)
  got.forEach((p, i) => { p.to = Math.sign(-(Math.cos(p.h) * fz) + Math.sin(p.h) * fx); if (i > 1 && p.to === got[i - 1].to && p.to === got[i - 2].to) { p.h += Math.PI; p.to = -p.to; } });
  return { kind: first.kind, spots: got.map((p) => [p.x, p.z, p.h]), seen: got.map((p) => p.seen) };
}
