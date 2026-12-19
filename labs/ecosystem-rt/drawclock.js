// THE DRAWING CLOCK (DINO SOUND 2): the run's time a page draws its animals at, and where each animal is then. Both the
// Real-time Ecosystem Lab's map and the Dino Lab use it. Pure: no page, no three.js; tests/drawclock.test.mjs checks it.
//
// WHY. The engine steps an animal at tick T: it sets where it stands (x0, y0, slot 0 and 1), its speed (2, 3) and the
// stretch it walks, from `last` = T to `next` (slots 22, 23), and moves it to the stretch's end; then the run's tick is
// T + 1. A frame message carries that tick. Drawing from the frame's own tick put every stretch begun on the last tick
// already behind the clock: an animal stepped every tick stood still and hopped each tick. And the old clock restarted
// on every frame message, also the ones sent again with no new tick, so it ran a quarter second, went back, ran again.
//
// WHAT IT DOES.
//   - It trails the newest tick by a little more than the gap between frames (lag), so each stretch is drawn while it is
//     being walked, at any speed. It never draws past the newest tick, where nothing is known yet.
//   - It never goes back. A frame with no new tick changes nothing. It runs at the run's own speed (measured from the
//     frames, so a run slower than asked is followed as it is), and takes up slack smoothly: ahead of where it should be it
//     slows, behind it hurries a little; a frame that comes late slows it down to a stop at the newest tick, never a jump.
//   - Paused, it holds. A skip or a speed it cannot follow (far behind) jumps once; a new run (the tick going back) starts
//     it again. Those are the only jumps.
//   - Where an animal is (makeTracks): the frames' stretches are kept a few frames back, so the drawn time can be in an
//     older frame's stretch than the newest; between two stretches that do not meet (a frame brought several ticks, or the
//     next stretch begins somewhere else) it goes in a straight line from the one's end to the other's start.
//   - A stretch that does not start where the one before had the animal then (another body shoved it as its step began, or
//     shoved it in the middle of a stretch: up to most of a metre, measured) is MENDED: the difference is taken up over
//     the next MEND ticks, eased, so it slides there instead of jumping.
//
//   const C = makeDrawClock()      C.frame(m, wallMs) for each frame message (m: { tick, tps, paused, rate })
//                                   -> 'start' | 'jump' | 'tick' | 'same' (after 'start' or 'jump', call T.forget())
//   C.now(wallMs)  the drawing time in ticks, each drawn frame    C.lag()  how far behind the newest tick it means to be
//   C.reset()     a new run       C.state()  for the rigs
//   const T = makeTracks({ stride, tick })   T.take(buf, n, tick, tNow) for each frame message's animals (tNow: the drawing
//                                   time then, so a stretch that starts off where the last one had it is mended smoothly)
//   T.at(b, o, t) -> [x, y] (the same array each call: read it at once); T.v its speed then (m/s), T.h its heading
//   T.forget()   keep only the newest frame
export const CLOCK = {
  room: 1.25,   // (it means to trail the newest tick by this many times the largest gap between frames lately, in ticks)
  soft: 0.2,    // (within this share of a gap from the newest tick it slows down to stop there, not past it)
  ease: 800,    // (ms: how fast it closes the distance to where it means to be; at most `most` times the run's speed)
  most: 2.5, least: 0.25,
  forget: 3000, // (ms: the largest gap lately is forgotten over about this long)
  far: 2000,    // (ms of the run: further behind than this, or than four lags, and it jumps)
};

export function makeDrawClock(K = CLOCK) {
  let S = null, wS = 0, c = 0, wLast = 0, r = 0, G = 1, paused = false, tps = -1, sumS = 0, sumW = 0;
  const lagT = () => K.room * G;
  const C = {
    frame(m, w) {
      const nominal = m.tps > 0 ? m.tps : m.rate > 0 ? m.rate : 0, p = !!m.paused, tick = m.tick;
      if (S === null || tick < S) {
        S = tick; wS = w; wLast = w; paused = p; tps = nominal; r = nominal / 1000; G = Math.max(1, r * 40); c = S - lagT(); sumS = sumW = 0;
        return 'start';
      }
      let changed = false;
      if (nominal !== tps) { tps = nominal; if (nominal > 0) r = nominal / 1000; G = Math.max(1, r * 40); sumS = sumW = 0; changed = true; }
      if (p !== paused) { paused = p; changed = true; }
      if (changed) wS = w;   // (no measure across a pause or a change of speed)
      if (tick === S) return 'same';
      const dS = tick - S, dw = w - wS;
      if (dS > Math.max(4 * lagT(), r * K.far, 64)) { S = tick; wS = w; c = S - lagT(); return 'jump'; }
      if (!changed && dw > 0) {
        // (the run's speed: ticks over wall time across the last few seconds, so one late frame and the quick one after it even out)
        const keep = Math.exp(-dw / K.forget); sumS = sumS * keep + dS; sumW = sumW * keep + dw; if (sumW > 400) r = sumS / sumW;
        G = Math.max(1, dw * r, dS, G * Math.exp(-dw / K.forget));
      }
      S = tick; wS = w;
      return 'tick';
    },
    now(w) {
      if (S === null) return 0;
      const dt = w > wLast ? w - wLast : 0; if (w > wLast) wLast = w;
      if (paused || !(r > 0) || !dt) return c;
      const L = lagT();
      let ahead = (w - wS) * r; if (ahead > L) ahead = L;
      const err = S - L + ahead - c;
      if (err > Math.max(4 * L, r * K.far)) { c = S - L + ahead; return c; }
      let k = 1 + err / (r * K.ease); if (k > K.most) k = K.most; if (k < K.least) k = K.least;
      // (within `zone` of the newest tick it slows as it nears it, so it comes to rest there and never passes it)
      const dc = r * dt * k, room = S - c, zone = K.soft * G, free = room - zone;
      if (room <= 0) return c;
      if (dc <= free) c += dc;
      else { const pre = free > 0 ? free : 0, left = room - pre; c += pre + left * (1 - Math.exp(-(dc - pre) / zone)); }
      return c;
    },
    lag: lagT,
    reset() { S = null; },
    state: () => ({ tick: S, t: c, rate: r * 1000, gap: G, lag: lagT(), paused }),
  };
  return C;
}

// where each animal is at a drawing time, from the newest frame's stretches and a few before it
export const MEND = 2;   // (ticks over which a stretch that starts off the last one is mended)
export function makeTracks({ stride = 27, tick: TICK = 0.5, keep = 4 } = {}) {
  const snaps = [];   // newest first: { b, n, tick, ix (id -> offset, made when first needed) }
  const fixes = new Map();   // (id -> { x, y, t0, t1 }: the part of a jump still being mended, all of it at t0, none by t1)
  const out = [0, 0];
  const T = { v: 0, h: 0, out };
  const indexOf = (s) => { if (!s.ix) { s.ix = new Map(); for (let i = 0, o = 0; i < s.n; i++, o += stride) s.ix.set(s.b[o + 17], o); } return s.ix; };
  T.take = (b, n, tick, tNow = null) => {
    if (snaps.length && tick < snaps[0].tick) { snaps.length = 0; fixes.clear(); }   // (a new run)
    if (tNow !== null && snaps.length) mend(b, n, tNow);
    if (snaps.length && tick === snaps[0].tick) { snaps[0] = { b, n, tick, ix: null }; return; }
    snaps.unshift({ b, n, tick, ix: null }); if (snaps.length > keep) snaps.length = keep;
  };
  T.forget = () => { if (snaps.length > 1) snaps.length = 1; fixes.clear(); };
  // (one stretch at time t, held at its ends)
  const on = (b, o, t) => {
    let f = t - b[o + 22]; const e = b[o + 23] - b[o + 22]; if (f < 0) f = 0; if (f > e) f = e; f *= TICK;
    out[0] = b[o] + b[o + 2] * f; out[1] = b[o + 1] + b[o + 3] * f; T.v = Math.hypot(b[o + 2], b[o + 3]); T.h = b[o + 4];
    if (t > b[o + 23] || t < b[o + 22]) T.v = 0;
    return out;
  };
  // (each animal of a new frame whose stretch differs from the newest it had: where it is drawn when the new stretch takes
  // over against where the new one has it then; a gap between two stretches is already drawn as a straight line)
  function mend(b, n, tNow) {
    const s = snaps[0], ob = s.b;
    for (const [id, f] of fixes) if (f.t1 <= tNow) fixes.delete(id);
    for (let i = 0, o = 0; i < n; i++, o += stride) {
      const id = b[o + 17]; let po = o;
      if (o >= s.n * stride || ob[po + 17] !== id) { po = indexOf(s).get(id); if (po === undefined) continue; }
      const last = b[o + 22];
      if (ob[po] === b[o] && ob[po + 1] === b[o + 1] && ob[po + 22] === last && ob[po + 2] === b[o + 2] && ob[po + 3] === b[o + 3]) continue;
      if (ob[po + 23] < last) continue;
      const tr = last > tNow ? last : tNow;
      const p = T.at(ob, po, tr), px = p[0], py = p[1], q = on(b, o, tr), dx = q[0] - px, dy = q[1] - py;
      if (dx * dx + dy * dy < 1e-4) { fixes.delete(id); continue; }
      fixes.set(id, { x: dx, y: dy, t0: tr, t1: tr + MEND });
    }
  }
  T.at = (b, o, t) => {
    const p = place(b, o, t);
    if (fixes.size) { const f = fixes.get(b[o + 17]); if (f && t >= f.t0 && t < f.t1) { const u = (t - f.t0) / (f.t1 - f.t0), k = 1 - u * u * (3 - 2 * u); p[0] -= f.x * k; p[1] -= f.y * k; } }
    return p;
  };
  const place = (b, o, t) => {
    if (t >= b[o + 22] || snaps.length < 2 || b !== snaps[0].b) return on(b, o, t);
    const id = b[o + 17];
    let nb = b, no = o;   // (the newer stretch, the one after the older found)
    for (let k = 1; k < snaps.length; k++) {
      const s = snaps[k], po = indexOf(s).get(id);
      if (po === undefined) break;
      const pb = s.b, last = pb[po + 22], next = pb[po + 23];
      if (t <= next) { if (t >= last) return on(pb, po, t); nb = pb; no = po; continue; }
      // (between the older stretch's end and the newer one's start: a straight line from one to the other)
      const f = (next - last) * TICK, x1 = pb[po] + pb[po + 2] * f, y1 = pb[po + 1] + pb[po + 3] * f, x2 = nb[no], y2 = nb[no + 1], t2 = nb[no + 22];
      const u = (t - next) / (t2 - next);
      out[0] = x1 + (x2 - x1) * u; out[1] = y1 + (y2 - y1) * u;
      T.v = Math.hypot(x2 - x1, y2 - y1) / ((t2 - next) * TICK); T.h = nb[no + 4];
      return out;
    }
    return on(nb, no, t);
  };
  T.count = () => snaps.length;
  T.mending = () => fixes.size;
  return T;
}
