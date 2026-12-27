// WHAT YOUR PARTNER KEEPS CLEAR OF as they come with you: the way from the eye to you (they neither stand in it nor walk through it), and the big animal you ride, its legs and its rope ladder. Both are a line with
// room round it, seen from above: whoever is in it steps out by the nearer side, and a way that would lead through it goes round its end. Plain numbers, no page (tests/roundus.test.mjs).
//   freeView(me, go, { sight: { eye: [x, z] }, you, clear, keep: {} }) -> go as it should be: { x, z, v } or null (stand)          me: { x, z, heading }; go: where they meant to walk, or null
//   beside(F, dt, { you, me, by, clear }) -> { x, z, v } or null          by: the animal: { x, z, heading, half, r, v, gets (you are getting up or down), side (the side you do that on: 1 its left), at: [x, z] (where you stand for it) }
// view: metres to each side of the way from the eye to you, and what is added to that where they walk past it; from so far behind the eye to so far before you; nearer than `least` the eye is your own; you: so far from you they stand then; v: how fast they step out of it, at least
// beast: metres off its side where they walk, and how far back along it (a share of half its length); near: nearer than this to its side they step away; ladder: off its side and back while you get up or down, and how far round the ladder nobody stands
export const ROUND = { view: { wide: 1.2, by: 0.3, back: 0.2, before: 0.9, least: 1.1, you: 1.35, v: 1.8 }, beast: { off: 1.2, along: -0.3, near: 0.4, by: 0.25, ladder: { off: 2.5, along: -1, room: 1.35 }, walk: 1.45, most: 4.7, late: [7, 5.8] } };
const hyp = Math.hypot, sin = Math.sin, cos = Math.cos;
// (a line from a to b: how far off it a place is, how far along it, and on which side: 1 left of the way from a to b)
const line = (a, b) => { const l = hyp(b[0] - a[0], b[1] - a[1]) || 1e-6, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { a, b, l, u, at: (on, side) => [a[0] + u[0] * on + u[1] * side, a[1] + u[1] * on - u[0] * side], of(x, z) { const dx = x - a[0], dz = z - a[1], on = dx * u[0] + dz * u[1], side = dx * u[1] - dz * u[0], k = Math.max(0, Math.min(l, on)); return { on, side, k, d: hyp(on - k, side) }; } }; };
const through = (Z, p, q, wide) => { for (let i = 0; i <= 14; i++) { const k = i / 14; if (Z.of(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k).d < wide - 0.02) return true; } return false; };
// (the nearest place just out of the room round Z; k: by its other side)
const outOf = (Z, m, w, s, k = 1) => { const on = m.on < 0 ? m.on : m.on > Z.l ? m.on - Z.l : 0, d = Math.max(m.d, 1e-3); return k > 0 && m.d > 0.05 ? Z.at(m.k + on / d * w, m.side / d * w) : Z.at(m.k, s * k * w); };
// (from p to q round Z: the next place to walk to, by the shorter way; ahead: what it costs besides to go round its far end)
export function round(Z, p, q, wide, by, ahead = 0, clear = () => true) {
  if (!through(Z, p, q, wide)) return q; const w = wide + Math.max(by, wide * 0.1), e = w * Math.SQRT1_2, P = [[-w, 0], [-e, e], [0, w], [Z.l, w], [Z.l + e, e], [Z.l + w, 0], [Z.l + e, -e], [Z.l, -w], [0, -w], [-e, -e]].map(([a, b]) => Z.at(a, b)), n = P.length, ends = P.map((v) => !through(Z, v, q, wide)); let best = null, least = Infinity;
  for (let i = 0; i < n; i++) { const l = hyp(P[i][0] - p[0], P[i][1] - p[1]); if (l < 0.12 || through(Z, p, P[i], wide) || !clear(...p, ...P[i])) continue; for (const d of [1, -1]) { let c = l, k = i; for (let g = 0; g < n && !ends[k]; g++) { const a = P[k]; k = (k + d + n) % n; c += hyp(P[k][0] - a[0], P[k][1] - a[1]) + (k === 5 ? ahead : 0); } if (i === 5) c += ahead; c += hyp(P[k][0] - q[0], P[k][1] - q[1]); if (c < least) { least = c; best = P[i]; } } }
  return best || q;
}
export function freeView(me, go, { sight = null, you, clear = () => true, keep = {} } = {}) {
  const V = ROUND.view; if (!sight?.eye) return go; const far = hyp(you.x - sight.eye[0], you.z - sight.eye[1]); if (far < V.least) return go;
  const u = [(you.x - sight.eye[0]) / far, (you.z - sight.eye[1]) / far], Z = line([sight.eye[0] - u[0] * V.back, sight.eye[1] - u[1] * V.back], [you.x - u[0] * V.before, you.z - u[1] * V.before]), p = [me.x, me.z], m = Z.of(...p), w = V.wide + V.by, s = m.side < 0 ? -1 : 1;
  // (in it: out of it by the quickest way there is: near, not much of a turn, not close by the eye, not up against you; and once they do, all the way: keep, theirs to remember it by)
  if ((keep.steps = m.d < (keep.steps ? w - 0.06 : V.wide))) {
    let best = null, least = Infinity; const eye = (x, z) => hyp(x - sight.eye[0], z - sight.eye[1]), near = Math.min(hyp(p[0] - you.x, p[1] - you.z), 0.95) - 0.02;
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + (me.heading ?? Math.atan2(Z.u[0], Z.u[1])), at = (d) => [p[0] + sin(a) * d, p[1] + cos(a) * d]; let d = 0.1, by = Infinity, ok = true; while (d < 3.2 && (Z.of(...at(d)).d < w || hyp(at(d)[0] - you.x, at(d)[1] - you.z) < V.you)) { by = Math.min(by, eye(...at(d))); if (hyp(at(d)[0] - you.x, at(d)[1] - you.z) < near) ok = false; d += 0.1; } if (!ok || d >= 3.2) continue; const cost = d / V.v + Math.min(i, 16 - i) * (me.heading == null ? 0 : 0.11) + Math.max(0, 1.6 - by) * 1.2 + (keep.way != null && Math.abs(Math.sin((a - keep.way) / 2)) < 0.2 ? -0.35 : 0); if (cost < least && clear(...p, ...at(d))) { least = cost; best = { to: at(d), a }; } }
    if (best) { keep.way = best.a; return { x: best.to[0], z: best.to[1], v: Math.max(go?.v || 0, V.v) }; } return go;
  }
  keep.way = null;
  const off = (e) => { const d = hyp(e[0] - you.x, e[1] - you.z); return d > 1e-3 && d < V.you ? [you.x + (e[0] - you.x) / d * V.you, you.z + (e[1] - you.z) / d * V.you] : e; };          // (and not right against you there)
  if (!go) return null; let to = [go.x, go.z]; const q = Z.of(...to); if (q.d < V.wide) { const e = off(outOf(Z, { ...q, side: Math.abs(q.side) * s || s * 1e-3 }, w, s)); if (!clear(...p, ...e)) return go; to = e; if (hyp(to[0] - p[0], to[1] - p[1]) < 0.2) return null; }
  // (across it: behind the eye rather than before you)
  to = round(Z, p, to, V.wide, V.by, 3, clear); return to[0] === go.x && to[1] === go.z ? go : { x: to[0], z: to[1], v: go.v };
}
export function beside(F, dt, { you, me, by, clear = () => true }) {
  const B = ROUND.beast, u = [sin(by.heading), cos(by.heading)], Z = line([by.x - u[0] * by.half, by.z - u[1] * by.half], [by.x + u[0] * by.half, by.z + u[1] * by.half]), p = [me.x, me.z], m = Z.of(...p), wide = by.r + B.near, still = by.v < 0.3;
  const go = (to, v) => { F.v += Math.max(-7 * dt, Math.min(5 * dt, v - F.v)); return { x: to[0], z: to[1], v: F.v }; }; F.track(you); if (Math.abs(m.side) > by.r * 0.6) F.by = Math.sign(m.side); const s = F.by || (m.side < 0 ? -1 : 1);
  // (it has come round onto them: away from its side first)
  if (m.d < wide) { F.going = true; return go(outOf(Z, m, wide + B.by, s), Math.max(1.9, by.v + 0.8)); }
  // (you are getting up, or down: nobody on the ladder, nor between it and you)
  const foot = by.gets && by.at ? Z.of(...by.at) : null, L = foot && line(by.at, Z.at(foot.k, 0)), n = L && L.of(...p), room = B.ladder.room; if (L && n.d < room) { F.going = true; return go(outOf(L, n, room + B.by, n.side < 0 ? -1 : 1), 1.9); }
  const spot = (k) => (by.gets ? Z.at(by.half + by.half * B.ladder.along, k * (by.r + B.ladder.off)) : Z.at(by.half + by.half * B.along, k * (by.r + B.off)));
  let to = null; for (const k of [s, -s]) { const q = spot(k), w0 = round(Z, p, q, wide, B.by, 1, clear), w = L ? round(L, p, w0, room, B.by, 99, clear) : w0; if (clear(...p, ...w)) { to = w; F.by = k; break; } }
  // (no room at its side: after it, on the way it has come, well behind its tail)
  const T = F.tracks; if (!to) for (let i = T.length - 1; i >= 0; i--) if (Z.of(...T[i]).d > wide + 0.6 && clear(...p, ...T[i])) { to = T[i]; T.splice(0, Math.max(0, i - 1)); break; } if (!to) { F.lost += dt; F.going = false; F.v = 0; return null; } F.lost = 0;
  const left = hyp(to[0] - p[0], to[1] - p[1]), whole = hyp(spot(F.by)[0] - p[0], spot(F.by)[1] - p[1]); if (F.going ? still && whole < 0.3 : whole > (still ? 1.1 : 0.5)) F.going = !F.going; if (!F.going) { F.v = 0; return null; }
  return go(to, Math.min(whole > B.late[0] && by.v > 1 ? B.late[1] : B.most, Math.max(by.v + (whole - 0.4) * 0.8, Math.min(B.walk, left * 1.8))));
}
