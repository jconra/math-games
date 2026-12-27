// THE SUMS OF A NET, plain, no page (tests/net.test.mjs): a round net of rope, thrown and open in the air, fallen over whatever is there, lying.
//   const N = makeNet({ n, r })       n: places along a side (the finer its meshes); r: how far its rim is from its middle, metres, laid flat
//   N.p                               its places, x, y, z after another;  N.edges: [a, b] after another: the ropes between them, the rim's first (N.rim of them)
//   N.open(c, way, t, turn)           in the air: its middle, the way it flies ([x, y, z]), seconds since it left the hand
//   N.let(way), N.above(caps)         let go there: it falls by itself; and nothing of it lower than the back it comes down on
//   N.stout(cap)                      a round thing thinner than its meshes, made thick enough to hold it up
//   N.lay(x, z, ground)               lying flat about there, a little ruffled
//   N.step(dt, { ground(x, z), caps, hold, push, wind }) -> how far it moved, metres a second at the most        caps: round things it lies on and never goes through: { a, b, ra, rb } (moving: it goes along with them)
//                                     hold: where its middle is kept ([x, y, z], the top of a back: no lower than that), or null;  push: [x, z] metres a second a second, off what it lies on
//   N.middle(out)                     its middle
export const NET = { r: 2.3, thick: 0.0105, rim: 0.019 };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function makeNet({ n = 17, r = NET.r } = {}) {
  const N = n * n, p = new Float64Array(N * 3), q = new Float64Array(N * 3), flat = new Float64Array(N * 2), hi = new Float64Array(N), hx = new Float64Array(N).fill(1e9), hz = new Float64Array(N), tops = new Uint8Array(N).fill(1), rim = [], net = [], mid = (N - 1) / 2; const H = 1 / 90; let rest = 0, seed = 1, base = [], calm = 0; const core = [];
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // (a square of meshes drawn out round: no mesh much larger than the next, and a rim that is a ring)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, v = j / (n - 1) * 2 - 1, k = j * n + i; flat[k * 2] = u * Math.sqrt(1 - v * v / 2) * r; flat[k * 2 + 1] = v * Math.sqrt(1 - u * u / 2) * r; }
  for (let k = 0; k < N; k++) if (Math.hypot(flat[k * 2], flat[k * 2 + 1]) < 0.75) core.push(k);
  for (let i = 0; i + 1 < n; i++) rim.push(i, i + 1, (n - 1) * n + i, (n - 1) * n + i + 1, i * n, (i + 1) * n, i * n + n - 1, (i + 1) * n + n - 1);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (i + 1 < n && j > 0 && j < n - 1) net.push(k, k + 1); if (j + 1 < n && i > 0 && i < n - 1) net.push(k, k + n); }
  const edges = Uint16Array.from([...rim, ...net]), E = edges.length / 2, long = new Float64Array(E), heavy = new Float64Array(N).fill(1); for (let e = 0; e < E; e++) { const a = edges[e * 2] * 2, b = edges[e * 2 + 1] * 2; long[e] = Math.hypot(flat[a] - flat[b], flat[a + 1] - flat[b + 1]); } for (const k of rim) heavy[k] = 0.45;          // (its rim is the heavier rope: moved less by the rest of it than it moves them)
  // out of what it lies on, and off the ground; last: once a step, and there it rubs against it
  let around = []; function solid(u, steps, push, tug, last) {
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      for (const c of around) {
        const ax = c.a0[0] + (c.a[0] - c.a0[0]) * u, ay = c.a0[1] + (c.a[1] - c.a0[1]) * u, az = c.a0[2] + (c.a[2] - c.a0[2]) * u, bx = c.b0[0] + (c.b[0] - c.b0[0]) * u - ax, by = c.b0[1] + (c.b[1] - c.b0[1]) * u - ay, bz = c.b0[2] + (c.b[2] - c.b0[2]) * u - az, L = bx * bx + by * by + bz * bz, t = L > 1e-9 ? clamp(((p[j] - ax) * bx + (p[j + 1] - ay) * by + (p[j + 2] - az) * bz) / L) : 0, rr = c.ra + (c.rb - c.ra) * t; let x = p[j] - ax - bx * t, y = p[j + 1] - ay - by * t, z = p[j + 2] - az - bz * t, d = x * x + y * y + z * z; if (d >= rr * rr) { if (last && d < rr * rr * 2.2) tops[i] = y > 0.35 * rr ? 1 : 0; continue; } d = Math.sqrt(d) || 1e-6;
        // (nothing of it is ever under the belly: what was above goes out above, and the rest at the side)
        if (y < 0.1 * rr) { y = tops[i] ? 0.1 * rr : Math.max(0, y); d = Math.hypot(x, y, z) || 1e-6; } const k = rr / d - 1; p[j] += x * k; p[j + 1] += y * k; p[j + 2] += z * k;
        if (!last) continue;
        // (rope on a hide holds: it goes along with what it lies on)
        const mx = ((c.a[0] - c.a0[0]) * (1 - t) + (c.b[0] - c.b0[0]) * t) / steps, my = ((c.a[1] - c.a0[1]) * (1 - t) + (c.b[1] - c.b0[1]) * t) / steps, mz = ((c.a[2] - c.a0[2]) * (1 - t) + (c.b[2] - c.b0[2]) * t) / steps, slow = Math.hypot(p[j] - mx - q[j], p[j + 1] - my - q[j + 1], p[j + 2] - mz - q[j + 2]) < 0.004, f = push ? 0.05 : slow ? 1 : 0.6; q[j] += (p[j] - mx - q[j]) * f; q[j + 1] += (p[j + 1] - my - q[j + 1]) * f; q[j + 2] += (p[j + 2] - mz - q[j + 2]) * f; if (tug) q[j + 1] -= tug * H;
      }
      if (last && p[j + 1] < hi[i]) { p[j + 1] = hi[i]; q[j] += (p[j] - q[j]) * 0.8; q[j + 2] += (p[j + 2] - q[j + 2]) * 0.8; q[j + 1] = p[j + 1]; if (Math.abs(p[j] - q[j]) + Math.abs(p[j + 2] - q[j + 2]) < 0.001) { q[j] = p[j]; q[j + 2] = p[j + 2]; } }
    }
  }
  const S = {
    p, edges, rim: rim.length / 2, n, r, count: N,
    open(c, way, t, turn = 0) {
      const l = Math.hypot(...way) || 1, k = clamp(t / 0.55), o = k * k * (3 - 2 * k), out = 0.1 + 0.9 * (0.35 * k + 0.65 * o) * (1 + 0.05 * Math.sin(k * Math.PI)), f = [way[0] / l, way[1] / l, way[2] / l];
      // (it flies all but flat, its fore edge a little up, turning round as it opens; its rim hangs behind, in waves)
      const flatWay = Math.hypot(f[0], f[2]) || 1, fx = f[0] / flatWay, fz = f[2] / flatWay, tilt = 0.3 * (1 - k * 0.6), ct = Math.cos(tilt), st = Math.sin(tilt), co = Math.cos(turn), si = Math.sin(turn);
      for (let i = 0; i < N; i++) {
        const u0 = flat[i * 2], v0 = flat[i * 2 + 1], u = (u0 * co - v0 * si) * out, v = (u0 * si + v0 * co) * out, d = Math.hypot(u0, v0) / r, a = Math.atan2(v0, u0), sag = -0.34 * d * d * r * (0.35 + 0.65 * (1 - k)) * Math.min(1, out * 1.5) - (1 - out) * d * 0.28 + 0.1 * d * Math.sin(a * 4 + t * 13) * out, j = i * 3, x = c[0] + (fx * ct * u - fz * v), y = c[1] + st * u + sag, z = c[2] + (fz * ct * u + fx * v);
        q[j] = p[j]; q[j + 1] = p[j + 1]; q[j + 2] = p[j + 2]; p[j] = x - way[0] * 0.05 * d * (1 - k); p[j + 1] = y; p[j + 2] = z - way[2] * 0.05 * d * (1 - k);
      }
    },
    // (from here on it falls by itself, as fast as it flew)
    let(way) { for (let j = 0; j < N; j++) for (let k = 0; k < 3; k++) q[j * 3 + k] = p[j * 3 + k] - way[k] * (k === 1 ? 0.5 : 0.35) * H; rest = calm = 0; },
    // (a small body would slip between its places, which are all that is felt: what holds it up is never thinner than its meshes, and its top is where the body's own is)
    stout(c) { for (const [e, k] of [[c.a, 'ra'], [c.b, 'rb']]) { const least = 1.5 * r / (n - 1); if (c[k] < least) { e[1] -= least - c[k]; c[k] = least; } } return c; },
    // (nothing of it lower than what is under it: it comes down from above, whole)
    above(caps) { for (let i = 0; i < N; i++) { const j = i * 3; for (const c of caps) { const bx = c.b[0] - c.a[0], bz = c.b[2] - c.a[2], L = bx * bx + bz * bz, t = L > 1e-9 ? clamp(((p[j] - c.a[0]) * bx + (p[j + 2] - c.a[2]) * bz) / L) : 0, rr = c.ra + (c.rb - c.ra) * t + 0.02, x = p[j] - c.a[0] - bx * t, z = p[j + 2] - c.a[2] - bz * t, d = rr * rr - x * x - z * z; if (d <= 0) continue; const y = c.a[1] + (c.b[1] - c.a[1]) * t + Math.sqrt(d), up = y - p[j + 1]; if (up > 0) { p[j + 1] += up; q[j + 1] += up; } } tops[i] = 1; } },
    lay(x, z, ground) { seed = 7 + Math.abs(Math.round(x * 31 + z * 17)); for (let i = 0; i < N; i++) { const j = i * 3, X = x + flat[i * 2] * 0.8 + (rnd() - 0.5) * 0.12, Z = z + flat[i * 2 + 1] * 0.8 + (rnd() - 0.5) * 0.12; p[j] = q[j] = X; p[j + 2] = q[j + 2] = Z; p[j + 1] = q[j + 1] = ground(X, Z) + 0.03 + rnd() * 0.09; } },
    middle: (o = [0, 0, 0]) => { const j = mid * 3; o[0] = p[j]; o[1] = p[j + 1]; o[2] = p[j + 2]; return o; },
    // (its rim, as it lies: how high over the ground its places are, the middle one of them)
    step(dt, { ground, caps = [], hold = null, push = null, tug = 0 } = {}) {
      rest += Math.min(dt, 0.06); let m = Math.min(5, Math.floor(rest / H)); if (m <= 0) return S.v; rest -= m * H; if (m === 5) rest = 0; const steps = m; let far = 0; around = caps; for (const c of caps) if (!c.a0) { c.a0 = c.a; c.b0 = c.b; }
      // (once what it lies on lies still, it comes to rest too: rope is limp, and does not go on shaking)
      let stir = tug || push ? 1 : 0; for (const c of caps) stir = Math.max(stir, Math.hypot(c.a[0] - c.a0[0], c.a[1] - c.a0[1], c.a[2] - c.a0[2]) / Math.max(0.001, dt)); calm = stir > 0.12 ? 0 : Math.min(1.6, calm + dt); const damp = 0.965 - 0.27 * clamp(calm - 0.6);
      for (let i = 0; i < N; i++) { const j = i * 3; if (Math.abs(p[j] - hx[i]) + Math.abs(p[j + 2] - hz[i]) > 0.05) { hx[i] = p[j]; hz[i] = p[j + 2]; hi[i] = ground(p[j], p[j + 2]) + 0.018; } }
      for (; m > 0; m--) {
        const u = 1 - (m - 1) / steps;
        for (let j = 0; j < N * 3; j++) { const g = j % 3 === 1, v = clamp((p[j] - q[j]) * damp, -0.11, 0.11); q[j] = p[j]; p[j] += v - (g ? 9.8 * H * H : 0) + (push && !g ? push[j % 3 ? 1 : 0] * H * H : 0); }
        if (hold) { for (let k = 0; k < 3; k += 2) p[mid * 3 + k] += clamp((hold[k] - p[mid * 3 + k]) * 0.3, -0.02, 0.02); for (const i of core) tops[i] = 1; }
        for (let it = 0; it < 7; it++) { if (caps.length && (it === 2 || it === 4)) solid(u, steps, push, tug, false); for (let e = 0; e < E; e++) { const a = edges[e * 2], b = edges[e * 2 + 1], A = a * 3, B = b * 3, x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], l = Math.hypot(x, y, z) || 1e-9, d = l - long[e]; if (d < 0 && d > -long[e] * 0.45) continue; /* (rope: it does not stretch; pushed together it only slackens) */ const k = (d < 0 ? (d + long[e] * 0.45) * 0.3 : d) / l / (heavy[a] + heavy[b]), wa = k * heavy[a], wb = k * heavy[b]; p[A] += x * wa; p[A + 1] += y * wa; p[A + 2] += z * wa; p[B] -= x * wb; p[B + 1] -= y * wb; p[B + 2] -= z * wb; } }
        solid(u, steps, push, tug, true);
        // (its middle never slips in beside the body and draws the rest after it)
        if (hold && p[mid * 3 + 1] < hold[1]) { const up = Math.min(0.03, hold[1] - p[mid * 3 + 1]); p[mid * 3 + 1] += up; q[mid * 3 + 1] += up; }
      }
      for (const c of caps) { c.a0 = [...c.a]; c.b0 = [...c.b]; } for (let j = 0; j < N * 3; j++) far = Math.max(far, Math.abs(p[j] - q[j])); return (S.v = far / H);
    }, v: 1,
    // (gathered in toward a hand: k 0..1; take() first)
    gather(at, k) { for (let i = 0; i < N; i++) { const j = i * 3, d = Math.hypot(flat[i * 2], flat[i * 2 + 1]) / r, w = clamp(k * 1.7 - d * 0.7); for (let a = 0; a < 3; a++) p[j + a] = (base[j + a] ?? p[j + a]) * (1 - w) + (at[a] + (a === 1 ? -0.1 : 0) * (1 - d)) * w; q[j] = p[j]; q[j + 1] = p[j + 1]; q[j + 2] = p[j + 2]; } },
    take() { base = Float64Array.from(p); },
  };
  return S;
}
