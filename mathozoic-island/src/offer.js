// WHERE YOU STAND TO HOLD FOOD OUT TO AN ANIMAL, and how you get there from wherever you are beside it: a step before its mouth, round its body, never through it. It eats at its mouth's reach before
// its middle; a hand held out at its flank is far inside that, and it would wait there for you to step back, for ever. Plain arithmetic, no page (tests/offer.test.mjs).
//   standAt(a, { out, gap, reach, side, me, ok }) -> { x, z, yaw, palm: { x, z, wx, wz } } or null     a: { x, z, heading }; out: how far before its middle its mouth is as it feeds; gap: metres
//                        from there to the palm; reach, side: the palm before you and to your right; ok(x, z): is there room for you. A little to the side you are on, if there is; or else farther round
//   wayRound(a, from, to, clear) -> [[x, z], ...] or null     a: { x, z, heading, half, wide }; clear(ax, az, bx, bz): could you walk straight there. The last one is `to`
//   lengthOf(from, way)
export const OFFER = { sides: [0.35, 0, 0.7, -0.35, 1.05, -0.7, 1.4, -1.05, -1.4], off: [0.55, 1.2], steps: 28 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function standAt(a, { out, gap = 0.5, reach = 0.65, side = 0.35, me, ok = () => true }) {
  const s = wrap(Math.atan2(me.x - a.x, me.z - a.z) - a.heading) < 0 ? -1 : 1;
  for (const q of OFFER.sides) {
    const w = a.heading + q * s, px = a.x + Math.sin(w) * (out + gap), pz = a.z + Math.cos(w) * (out + gap), fx = -Math.sin(w), fz = -Math.cos(w), x = px - (fx * reach - fz * side), z = pz - (fz * reach + fx * side);
    if (ok(x, z)) return { x, z, yaw: Math.atan2(fx, fz), palm: { x: px, z: pz, wx: fx, wz: fz } };
  }
  return null;
}
// (two rings of places round its body, near and a little farther out, and the shortest way along them that is free. Which side of it: whichever is shorter)
export function wayRound(a, from, to, clear) {
  if (clear(from[0], from[1], to[0], to[1])) return [to];
  const n = OFFER.steps, fx = Math.sin(a.heading), fz = Math.cos(a.heading), P = [from, to];
  for (const off of OFFER.off) { const r = a.wide / 2 + 0.3 + off, L = 4 * a.half + 2 * Math.PI * r; for (let i = 0; i < n; i++) { let l = i / n * L, u, v; const H = 2 * a.half, A = Math.PI * r; if (l < H) { u = l - a.half; v = r; } else if ((l -= H) < A) { u = a.half + Math.sin(l / r) * r; v = Math.cos(l / r) * r; } else if ((l -= A) < H) { u = a.half - l; v = -r; } else { l -= H; u = -a.half - Math.sin(l / r) * r; v = -Math.cos(l / r) * r; } P.push([a.x + fx * u + fz * v, a.z + fz * u - fx * v]); } }
  // (who is next to whom: along a ring, across to the other, and from where you are and where you are going to the nearest few)
  const d = (i, j) => Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]), ends = [0, 1].map((e) => P.map((_, i) => i).slice(2).sort((i, j) => d(e, i) - d(e, j)).slice(0, 14));
  const next = (i) => { if (i < 2) return ends[i]; const k = (i - 2) % n, o = i - 2 - k, L = []; for (const s of [1, -1, 2, -2]) L.push(2 + o + (k + s + n) % n); L.push(2 + (o ? 0 : n) + k); for (const e of [0, 1]) if (ends[e].includes(i)) L.push(e); return L; };
  const far = P.map(() => Infinity), was = P.map(() => -1), done = P.map(() => false), free = new Map(), open = (i, j) => { const k = i < j ? i * 1000 + j : j * 1000 + i; if (!free.has(k)) free.set(k, clear(P[i][0], P[i][1], P[j][0], P[j][1])); return free.get(k); }; far[0] = 0;
  for (;;) { let i = -1; for (let k = 0; k < P.length; k++) if (!done[k] && far[k] < Infinity && (i < 0 || far[k] < far[i])) i = k; if (i < 0) return null; if (i === 1) break; done[i] = true; for (const j of next(i)) if (!done[j] && far[i] + d(i, j) < far[j] && open(i, j)) { far[j] = far[i] + d(i, j); was[j] = i; } }
  const way = []; for (let i = 1; i > 0; i = was[i]) way.unshift(P[i]);
  // (straight on where one can: no walking from place to place along a ring)
  const out = []; let at = from; for (let i = 0; i < way.length;) { let j = way.length - 1; while (j > i && !clear(at[0], at[1], way[j][0], way[j][1])) j--; out.push(way[j]); at = way[j]; i = j + 1; } return out;
}
export const lengthOf = (from, way) => { let l = 0, p = from; for (const q of way) { l += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } return l; };
