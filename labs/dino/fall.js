// HOW A TREE FALLS (Mathozoic Island, slice 2): plain arithmetic, no three.js (tests/gather.test.mjs). It tips slowly on the edge of its cut,
// faster and faster as a long rod does, is slowed as its crown comes into the ground, strikes, gives a little hop, and its butt slides off
// the stump on to the ground, where it lies along the land it fell on: up a rise it stops early, down one it goes on past level.
//   const F = planFall({ trunk, cut, way, ground, height, crown })
//     trunk: the standing trunk from the cut up, [[x, y, z, r], ...] in the world; cut: [x, y, z, r] the middle of the cut; way: [dx, dz];
//     ground(x, z): the drawn ground; height: the tree's, metres; crown: { r, from, lift }: its half width, how high up it starts, and how much
//     of its half width it holds the trunk's end off the ground by
//   F.step(dt)      F.state 'falling' | 'landing' | 'down'; F.angle; F.hit true once it has struck
//   F.matrix(out)   16 numbers, column by column: how the standing tree has been moved (the same for every part of it)
//   F.lies()        where the trunk lies: { from, to, r0, r1, long } (the middle of the butt, the middle of the trunk's top, metres)
// The ground along the way it falls is read once at STATIONS places, with its lean across: the shader that presses the crown on the
// ground (kinds.js) has the very same numbers.
export const STATIONS = 14, G = 13;          // (G: a little over the earth's 9.8, so a tall tree is down in about three and a half seconds)
const START = 0.015, PUSH = 0.1;          // (leaning when it is cut through, and how fast it is going then: radians, radians a second)
const SETTLE = 0.34, HOP = 0.16;
export function planFall({ trunk, cut, way, ground, height, crown = { r: 0, from: 1e9, lift: 0 } }) {
  const l = Math.hypot(way[0], way[1]) || 1, dx = way[0] / l, dz = way[1] / l, [cx, cy, cz, cr] = cut;
  // the ground: heights along the way it falls, from a little behind the stump to beyond its top, and how it leans across
  const s0 = -Math.max(3, crown.r * 0.8), step = (height * 1.12 + Math.max(2, crown.r * 0.5) - s0) / (STATIONS - 1), wide = Math.max(1.5, crown.r * 0.5), high = new Float32Array(STATIONS * 2);
  for (let i = 0; i < STATIONS; i++) { const s = s0 + step * i, x = cx + dx * s, z = cz + dz * s; high[i * 2] = ground(x, z); high[i * 2 + 1] = (ground(x - dz * wide, z + dx * wide) - ground(x + dz * wide, z - dx * wide)) / (2 * wide); }
  const under = (x, z) => { const ox = x - cx, oz = z - cz, s = ox * dx + oz * dz, c = -ox * dz + oz * dx, f = Math.max(0, Math.min(STATIONS - 1.001, (s - s0) / step)), i = Math.floor(f), t = f - i; return high[i * 2] * (1 - t) + high[i * 2 + 2] * t + c * (high[i * 2 + 1] * (1 - t) + high[i * 2 + 3] * t); };
  // it turns about P, on the edge of the cut toward the way it falls; `B` is where P is now
  const P = [cx + dx * cr * 0.6, cy, cz + dz * cr * 0.6];
  const turn = (v, a) => { const s = v[0] * dx + v[2] * dz, c = Math.cos(a), n = Math.sin(a), s2 = s * c + v[1] * n; return [v[0] + (s2 - s) * dx, v[1] * c - s * n, v[2] + (s2 - s) * dz]; };
  const at = (p, a, B) => { const q = turn([p[0] - P[0], p[1] - P[1], p[2] - P[2]], a); return [B[0] + q[0], B[1] + q[1], B[2] + q[2]]; };
  const top = trunk[trunk.length - 1], tall = Math.max(1e-3, top[1] - cy), foot = under(cx, cz);
  const lift = (h) => { const t = Math.max(0, Math.min(1, (h - crown.from) / Math.max(0.5, tall + cy - foot - crown.from))); return crown.lift * crown.r * t * t; };
  // (how far the lowest place of the trunk is off the ground at an angle: under 0 it is in it. The butt's own end is left out)
  const clear = (a, B) => { let m = Infinity; for (const p of trunk) { if (p[1] - cy < 0.3 * tall) continue; const q = at(p, a, B); m = Math.min(m, q[1] - under(q[0], q[2]) - p[3] * 0.92 - lift(p[1] - foot)); } return m; };
  const touch = (B, from) => { let a = from; if (clear(a, B) <= 0) { while (a > 0.1 && clear(a, B) <= 0) a -= 0.01; return a; } while (a < 2.3 && clear(a, B) > 0) a += 0.01; let lo = a - 0.01, hi = a; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (clear(m, B) > 0) lo = m; else hi = m; } return lo; };
  const strike = touch(P, 0.25);
  // (where it comes to rest: its butt on the ground just beyond the stump)
  const off = cr * 1.15 + 0.1, rest = (() => { let a = strike, B = P; for (let i = 0; i < 6; i++) { const q = turn([cx - P[0], cy - P[1], cz - P[2]], a), x = cx + dx * off, z = cz + dz * off; B = [x - q[0], under(x, z) + cr * 0.95 * Math.abs(Math.sin(a)) + 0.02 - q[1], z - q[2]]; a = touch(B, Math.max(0.2, a - 0.3)); } return { a, B }; })();
  let a = START, w = PUSH, t = 0, state = 'falling', hop = 0, hv = 0, B = P, hit = false;
  const k2 = 1.5 * G / Math.max(3, height);
  const F = {
    dx, dz, s0, step1: step, high, strike, rest: rest.a, under, foot: [cx, foot, cz], get angle() { return a - hop; }, get speed() { return state === 'falling' ? w : 0; }, get state() { return state; }, get hit() { return hit; }, get since() { return t; },
    step(dt) {
      for (let left = dt; left > 1e-9; left -= 1 / 120) {
        const d = Math.min(left, 1 / 120);
        if (state === 'falling') {
          // (the crown coming into the ground slows it)
          let press = 0; if (crown.r > 0) { const q = at([cx, cy + Math.max(0, crown.from - (cy - foot)) + 0.6 * crown.r, cz], a, P); press = Math.max(0, 1 - (q[1] - under(q[0], q[2])) / (0.9 * crown.r)); }
          w += (k2 * Math.sin(a) - 2.2 * Math.min(1.2, press) * w) * d; a += w * d;
          if (a >= strike) { a = strike; state = 'landing'; hit = true; t = 0; hv = HOP * w; }
        } else if (state === 'landing') {
          t += d; const u = Math.min(1, t / SETTLE), e = u * u * (3 - 2 * u); a = strike + (rest.a - strike) * e; B = P.map((v, i) => v + (rest.B[i] - v) * e);
          hv -= 3.2 * d; hop += hv * d; if (hop < 0) { hop = 0; hv = hv < -0.03 ? -hv * 0.35 : 0; }
          if (u >= 1 && hop === 0 && hv === 0) state = 'down';
        }
      }
      return state;
    },
    end() { a = rest.a; B = rest.B; hop = 0; state = 'down'; hit = true; },
    at: (p) => at(p, a - hop, B),
    matrix(out = new Float32Array(16)) { for (let c = 0; c < 3; c++) { const v = turn([c === 0 ? 1 : 0, c === 1 ? 1 : 0, c === 2 ? 1 : 0], a - hop); out[c * 4] = v[0]; out[c * 4 + 1] = v[1]; out[c * 4 + 2] = v[2]; out[c * 4 + 3] = 0; } const o = turn([-P[0], -P[1], -P[2]], a - hop); out[12] = B[0] + o[0]; out[13] = B[1] + o[1]; out[14] = B[2] + o[2]; out[15] = 1; return out; },
    lies() { const p = at([cx, cy, cz], rest.a, rest.B), q = at(top, rest.a, rest.B); return { from: p, to: q, r0: cr, r1: top[3], long: Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) }; },
  };
  return F;
}
