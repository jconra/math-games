// THE SUMS OF A ROPE, plain, no page (tests/ropes.test.mjs): how a rope hangs between two things that move, how an animal goes along on one, and how one that is tied goes about its post.
//   const R = makeStrand({ n, long })          n places along it, long metres of it;  `tail`: the last so many hang free from the hand, which holds the one before them
//   R.step(dt, a, b, { ground(x, z), clear: [round things] })     a and b: where its two ends are held, [x, y, z]      R.p: its places, one after another      R.pull: 0 slack .. 1 stretched straight
//      clear: { a: [x, y, z], b: [x, y, z], ra, rb }  a thing it lies against and never goes through: from a to b, so thick at each
//   const W = makeLed({ x, z, h, long, half, r, walk, top, turn })          W.step(dt, { you: { x, z, speed }, shapes, gap }) -> { x, z, h, v }          where an animal on a rope goes: behind you on the way you went
//   const K = makeTether({ x, z, h, ... , knot: { x, z, r }, reach })       K.step(dt, { shapes, can, foe }) -> { x, z, h, v, eats }                      one that is tied
import { inside } from '../../labs/dino/walk.js?v=6';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ── the rope ── places on a string (each keeps on as it went, gravity on it, and the length between them is made right again a few times): it swings, it lies on the ground, and it is straight when it is pulled
export function makeStrand({ n = 24, long = 3, tail = 0 } = {}) {
  const p = new Float64Array(n * 3), q = new Float64Array(n * 3), hand = n - 1 - tail; let laid = false, rest = 0, was = null;
  const S = { p, n, hand, pull: 0, get long() { return long; }, set long(v) { long = v; }, lay(a, b) {
    // (laid afresh: along the way from one to the other, hanging about as deep as it will)
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), deep = 0.61 * Math.sqrt(Math.max(0, long * long - d * d)) * 0.8; for (let i = 0; i < n; i++) { const t = Math.min(1, i / hand); for (let k = 0; k < 3; k++) p[i * 3 + k] = a[k] + (b[k] - a[k]) * t; p[i * 3 + 1] -= 4 * t * (1 - t) * deep + Math.max(0, i - hand) * long / hand; } q.set(p); laid = true; was = [...a, ...b]; rest = 0;
  }, step(dt, a, b, { ground = null, clear = [], g = 9.8 } = {}) {
    if (!laid || !was || Math.hypot(a[0] - was[0], a[1] - was[1], a[2] - was[2]) > 1.5 || Math.hypot(b[0] - was[3], b[1] - was[4], b[2] - was[5]) > 1.5) S.lay(a, b); const from = was; was = [...a, ...b];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), seg = Math.max(long, d) / hand; S.pull = clamp((d / long - 0.82) / 0.18); rest += Math.min(dt, 0.1); const h = 1 / 120; let m = Math.min(12, Math.floor(rest / h)); rest -= m * h; const steps = m;
    for (; m > 0; m--) {
      const u = 1 - (m - 1) / steps, at = (k) => from[k] + (was[k] - from[k]) * u;
      for (let i = 0; i < n; i++) { const j = i * 3; for (let k = 0; k < 3; k++) { const v = (p[j + k] - q[j + k]) * 0.985; q[j + k] = p[j + k]; p[j + k] += clamp(v, -0.05, 0.05) - (k === 1 ? g * h * h : 0); } }
      for (let it = 0; it < 14; it++) {
        for (let k = 0; k < 3; k++) { p[k] = at(k); p[hand * 3 + k] = at(k + 3); }
        for (let i = 0; i + 1 < n; i++) { const A = i * 3, B = A + 3, x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], l = Math.hypot(x, y, z) || 1e-9, held0 = i === 0 || i === hand, held1 = i + 1 === hand, e = (l - seg) / l; if (l < seg && i < hand && it > 6) continue; const wa = held0 ? 0 : held1 ? 1 : 0.5, wb = held1 ? 0 : held0 ? 1 : 0.5; p[A] += x * e * wa; p[A + 1] += y * e * wa; p[A + 2] += z * e * wa; p[B] -= x * e * wb; p[B + 1] -= y * e * wb; p[B + 2] -= z * e * wb; }
      }
      // (pulled, it is as good as straight)
      if (S.pull > 0.5) { const w = (S.pull - 0.5) * 0.5; for (let i = 1; i < hand; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] += (at(k) + (at(k + 3) - at(k)) * i / hand - p[i * 3 + k]) * w; }
      settle();
    }
    if (!steps) for (let k = 0; k < 3; k++) { p[k] = a[k]; p[hand * 3 + k] = b[k]; }
    function settle() {
      for (let i = 1; i < n; i++) { if (i === hand) continue; const j = i * 3;
        for (const c of clear) { const ex = c.b[0] - c.a[0], ey = c.b[1] - c.a[1], ez = c.b[2] - c.a[2], L2 = ex * ex + ey * ey + ez * ez || 1e-9, t = clamp(((p[j] - c.a[0]) * ex + (p[j + 1] - c.a[1]) * ey + (p[j + 2] - c.a[2]) * ez) / L2), r = c.ra + (c.rb - c.ra) * t, x = p[j] - c.a[0] - ex * t, y = p[j + 1] - c.a[1] - ey * t, z = p[j + 2] - c.a[2] - ez * t, l = Math.hypot(x, y, z); if (l < r && l > 1e-6) { const f = r / l - 1; p[j] += x * f; p[j + 1] += y * f; p[j + 2] += z * f; } }
        // (on the ground it lies, and slides no further)
        if (ground) { const y = ground(p[j], p[j + 2]) + 0.015; if (p[j + 1] < y) { p[j + 1] = y; for (const k of [0, 2]) q[j + k] += (p[j + k] - q[j + k]) * 0.4; } } }
    }
  } };
  return S;
}

// ── an animal's body in among what stands ── three rounds along it, pushed out of what they are in; `thin` (0..1): how far it draws itself in to get through
const rounds = (o, x, z, h) => [-1, 0, 1].map((k) => [x + Math.sin(h) * o.half * k, z + Math.cos(h) * o.half * k]);
export function pushed(o, x, z, h, shapes, thin = 0, most = 0.1) {
  const r = o.r + (Math.min(o.r, 0.3) - o.r) * thin; let dx = 0, dz = 0; for (const [px, pz] of rounds(o, x, z, h)) for (const s of shapes) { const [m, ux, uz] = inside(s, px, pz, r); if (m > 1e-6) { if (Math.abs(ux * m) > Math.abs(dx)) dx = ux * m; if (Math.abs(uz * m) > Math.abs(dz)) dz = uz * m; } }
  const l = Math.hypot(dx, dz); if (l > most) { dx *= most / l; dz *= most / l; } return [x + dx, z + dz, l];
}
// is the way from a to b free for a body that wide
const freeWay = (shapes, ax, az, bx, bz, r) => { const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.4)); for (let i = 1; i <= n; i++) for (const s of shapes) if (inside(s, ax + (bx - ax) * i / n, az + (bz - az) * i / n, r)[0] > 0.02) return false; return true; };

// ── led ── it comes along the way you went, at your pace, and is never left: held up between trunks it draws itself in, and where you got through, it gets through
export function makeLed({ x, z, h = 0, long = 4, half = 1, r = 0.5, walk = 1.2, top = 5, turn = 1, nose = 1.5 }) {
  const S = { x, z, h, v: 0, w: 0, gap: 0, thin: 0, going: false }, trail = [], o = { half: half * 0.8, r }, keep = long / 2 + nose;
  return { get at() { return S; }, keep, leap(px, pz, ph = S.h) { S.x = px; S.z = pz; S.h = ph; S.v = 0; trail.length = 0; },
    step(dt, { you, shapes = [], wait = false }) {
      const l = trail[trail.length - 1]; if (!l || Math.hypot(l[0] - you.x, l[1] - you.z) > 0.35) { trail.push([you.x, you.z]); if (trail.length > 90) trail.shift(); } if (!(dt > 0)) return S;
      const far = Math.hypot(you.x - S.x, you.z - S.z); S.gap = far - keep; if (wait) { S.going = false; } else if (S.going ? S.gap < 0.06 && you.speed < 0.3 : S.gap > (you.speed > 0.3 ? 0.12 : 0.5)) S.going = !S.going;
      // (straight to you where the way is free; else to the last place you went by that it has a free way to)
      let tx = you.x, tz = you.z, wide = Math.min(o.r, 0.45); if (S.going && !freeWay(shapes, S.x, S.z, you.x, you.z, wide)) { let k = trail.length - 1; for (; k > 0; k--) if (freeWay(shapes, S.x, S.z, trail[k][0], trail[k][1], wide * 0.8)) break; if (k > 0 && Math.hypot(trail[k][0] - S.x, trail[k][1] - S.z) < 0.7 && k + 1 < trail.length) k++; if (k > 0) { tx = trail[k][0]; tz = trail[k][1]; } }
      const need = Math.max(Math.min(top, you.speed * 1.5 + 1.2), you.speed * 1.35 + 0.6), lag = 0.15 * Math.max(0, you.speed - 1.5) /* (at a run the rope is nearly straight between you: it has room to stop in) */, g = S.gap - lag, want = S.going ? clamp(you.speed * (g < 0 ? clamp(1 + g * 1.5) : 1) + g * 1.3, 0, need) : 0, dh = Math.hypot(tx - S.x, tz - S.z) > 0.2 && S.going ? wrap(Math.atan2(tx - S.x, tz - S.z) - S.h) : 0, most = Math.max(turn * 1.3, 1.1) + clamp(S.gap) * 1.2;
      S.w += clamp(clamp(dh * 3, -most, most) - S.w, -most * 5 * dt, most * 5 * dt); if (!S.going) S.w *= Math.exp(-dt * 6); S.h = wrap(S.h + S.w * dt); const slow = Math.abs(dh) > 1.3 ? 0.3 : Math.abs(dh) > 0.7 ? 0.65 : 1;
      S.v += clamp(want * slow - S.v, (S.gap < 0 ? -11 : -7) * dt, (3 + 3 * clamp(S.gap)) * dt); if (!S.going && S.v < 0.05) S.v = 0; const x0 = S.x, z0 = S.z; let nx = S.x + Math.sin(S.h) * S.v * dt, nz = S.z + Math.cos(S.h) * S.v * dt; const [px, pz, deep] = pushed(o, nx, nz, S.h, shapes, S.thin, (0.6 + S.v * 0.6) * dt); S.x = px; S.z = pz;
      // (falling behind, or in something: it draws itself in, all the way within a second; with room round it again it is itself)
      S.thin = clamp(S.thin + (S.gap > 0.7 && (deep > 0.02 || S.gap > 1.4) ? dt * 1.2 : S.gap < 0.5 ? -dt * 0.5 : 0)); const made = Math.hypot(S.x - x0, S.z - z0) / dt;
      // (and at the very end of its rope it is brought along, whatever is in its way)
      if (S.gap > 2.2) { const u = Math.min(1, (S.gap - 2.2) * 2 * dt), d = Math.hypot(tx - S.x, tz - S.z) || 1; S.x += (tx - S.x) / d * u * 1.6; S.z += (tz - S.z) / d * u * 1.6; }
      S.made = Math.min(made, S.v + 0.5); return S;
    } };
}

// ── tied ── it goes about its post as far as the rope lets it, a few steps now and then, and eats; from a hunter it pulls away, and the rope holds
export function makeTether({ x, z, h = 0, long = 4, half = 1, r = 0.5, walk = 1.2, knot, reach = 4, neck = null, rand = Math.random }) {
  const S = { x, z, h, v: 0, w: 0, eats: false, pulls: false }, o = { half: half * 0.8, r }, ahead = neck ?? long * 0.25; let spot = null, t = 2 + 3 * rand(), stuck = 0;
  // (as far as its neck gets, so far may the middle of it be)
  const tight = () => { const nx = S.x + Math.sin(S.h) * ahead, nz = S.z + Math.cos(S.h) * ahead, d = Math.hypot(nx - knot.x, nz - knot.z), over = d - (reach * 0.93 + knot.r); if (over > 0) { S.x -= (nx - knot.x) / d * over; S.z -= (nz - knot.z) / d * over; } return over; };
  return { get at() { return S; }, step(dt, { shapes = [], can = () => true, foe = null } = {}) {
    if (!(dt > 0)) return S; t -= dt; S.pulls = !!foe; const x0 = S.x, z0 = S.z;
    if (foe) { const d = Math.hypot(knot.x - foe.x, knot.z - foe.z) || 1; spot = [knot.x + (knot.x - foe.x) / d * (reach + long), knot.z + (knot.z - foe.z) / d * (reach + long)]; t = 1; }
    else if (t <= 0 && !spot) { for (let k = 0; k < 8 && !spot; k++) { const a = rand() * Math.PI * 2, m = knot.r + half + r * 0.5 + 0.4 + rand() * Math.max(0.2, reach * 0.8 - half * 0.4), X = knot.x + Math.sin(a) * m, Z = knot.z + Math.cos(a) * m; if (can(X, Z) && Math.hypot(X - S.x, Z - S.z) > 0.8 && !shapes.some((s) => inside(s, X, Z, r * 0.8)[0] > 0) && freeWay(shapes, S.x, S.z, X, Z, Math.min(r, 0.5) * 0.8)) spot = [X, Z]; } t = spot ? 9 : 2; stuck = 0; }
    else if (spot && (Math.hypot(spot[0] - S.x, spot[1] - S.z) < 0.35 || t <= 0 || stuck > 0.8)) { spot = null; t = 7 + 10 * rand(); }
    const dh = spot ? wrap(Math.atan2(spot[0] - S.x, spot[1] - S.z) - S.h) : 0, want = spot ? (foe ? walk * 1.8 : walk * 0.55) * (Math.abs(dh) > 1 ? 0.2 : 1) : 0; S.w += clamp(clamp(dh * 2, -0.8, 0.8) * (spot ? 1 : 0) - S.w, -2.5 * dt, 2.5 * dt); S.h = wrap(S.h + S.w * dt); S.v += clamp(want - S.v, -4 * dt, 2 * dt); if (!spot && S.v < 0.04) S.v = 0;
    const nx = S.x + Math.sin(S.h) * S.v * dt, nz = S.z + Math.cos(S.h) * S.v * dt; if (can(nx, nz) || !can(S.x, S.z)) { S.x = nx; S.z = nz; } [S.x, S.z] = pushed(o, S.x, S.z, S.h, shapes, 0.3, (0.4 + S.v) * dt); const over = tight(); S.made = Math.hypot(S.x - x0, S.z - z0) / dt; if (spot && S.made < want * 0.3) stuck += dt; else stuck = 0; if (over > 0 && !foe) { spot = null; t = Math.max(t, 5); }
    S.eats = !spot && !foe && S.v < 0.05; return S;
  } };
}
