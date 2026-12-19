// THE DRAWING CLOCK (DINO SOUND 2), checked without a browser:   nice -n 10 node --test labs/ecosystem-rt/tests/drawclock.test.mjs
// A stand-in engine sends frames as the real one does (a new tick each 1/tps s, the same frame again a quarter second later
// when no tick was done) with two walkers: one stepped every tick, one every four. A stand-in page draws at its own rate
// and reads where each walker is. The clock must never go back, an every-tick walker must move on every drawn frame at its
// own speed, a frame sent again must change nothing, and a late frame must be eased, never a freeze and a leap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDrawClock, makeTracks, MEND } from '../drawclock.js';

const STRIDE = 27, TICK = 0.5, SPEED = 1.2;   // (m/s: both walkers walk along x at this speed)
// (the frame after tick S-1 was worked: walker 1 stepped every tick, walker 2 every `every` ticks; both started at x 0)
function buf(S, every = 4) {
  const b = new Float32Array(2 * STRIDE);
  const put = (o, id, L) => { const last = Math.floor((S - 1) / L) * L; b[o] = SPEED * last * TICK; b[o + 1] = 5; b[o + 2] = SPEED; b[o + 3] = 0; b[o + 4] = 0; b[o + 17] = id; b[o + 22] = last; b[o + 23] = last + L; };
  put(0, 1, 1); put(STRIDE, 2, every);
  return b;
}
// (the tracks, keeping the buffer they took last, so a test hands T.at the same one as the page does)
const wrap = (T) => { const t = T.take; T.take = (b, n, tick) => { T._b = b; t(b, n, tick); }; return T; };
function go(o) {
  const C = makeDrawClock(), T = wrap(makeTracks({ stride: STRIDE, tick: TICK }));
  return runWith(C, T, o);
}
// a run: frames from the stand-in engine and drawn frames from the stand-in page, by the wall clock (ms)
//   tps ticks a second; draw ms between drawn frames; secs long; late(i) ms the i-th new-tick frame comes late; resend:
//   the engine's own quarter-second frame with no new tick; perFrame: ticks a frame brings (the engine at high speed)
function runWith(C, T, { tps = 2, draw = 1000 / 60, secs = 20, late = () => 0, resend = true, perFrame = 1, pauseAt = -1, pauseFor = 0, skipAt = -1, wobble = () => 0, every = 4 } = {}) {
  const events = [], tickMs = 1000 / tps;
  let S = 1, i = 0, paused = false, resumed = false, skipped = false;
  for (let w = 0; w < secs * 1000; w += tickMs * perFrame) {
    if (pauseAt >= 0 && !paused && w >= pauseAt) { paused = true; events.push({ w, m: { tick: S, tps, paused: true } }); }
    if (paused && !resumed) { if (w < pauseAt + pauseFor) continue; resumed = true; events.push({ w, m: { tick: S, tps, paused: false } }); }
    if (skipAt >= 0 && !skipped && w >= skipAt) { S += 2400; skipped = true; } else S += perFrame;
    const at = w + late(i++);
    events.push({ w: at, m: { tick: S, tps, paused: false } });
    if (resend) events.push({ w: at + 250, m: { tick: S, tps, paused: false }, again: S });
  }
  events.sort((a, b) => a.w - b.w);
  const out = []; let e = 0, cur = null, sent = 0;
  for (let f = 0, w = 0; w < secs * 1000; f++, w = f * draw + wobble(f)) {
    while (e < events.length && events[e].w <= w) {
      const ev = events[e++];
      if (ev.again !== undefined && cur && cur.tick !== ev.again) continue;
      const r = C.frame(ev.m, ev.w); T.take(buf(ev.m.tick, every), 2, ev.m.tick); if (r === 'jump' || r === 'start') T.forget(); cur = ev.m; sent++;
    }
    if (!cur) continue;
    const t = C.now(w);
    const x1 = T.at(T._b, 0, t)[0], v1 = T.v, x2 = T.at(T._b, STRIDE, t)[0];
    out.push({ w, t, x1, v1, x2, paused: cur.paused, S: cur.tick });
  }
  return { out, sent };
}
// (each drawn frame's move against what the walker's speed allows for the run time it covers)
function moves(out, from = 3000) {
  const r = [];
  for (let i = 1; i < out.length; i++) { const a = out[i - 1], b = out[i]; if (a.w < from) continue; r.push({ w: b.w, dt: (b.t - a.t) * TICK, d1: b.x1 - a.x1, d2: b.x2 - a.x2, wall: (b.w - a.w) / 1000 }); }
  return r;
}

test('at 1x the clock never goes back, and a walker stepped every tick moves on every drawn frame at its own speed', () => {
  const { out } = go({ tps: 2 });
  for (let i = 1; i < out.length; i++) assert.ok(out[i].t >= out[i - 1].t, 'the clock went back at ' + out[i].w + ' ms');
  for (const m of moves(out)) {
    const want = SPEED * m.wall;   // (at 1x a drawn frame covers its own wall time of the run)
    assert.ok(m.d1 > 0, 'the every-tick walker stood still on a drawn frame at ' + m.w + ' ms');
    assert.ok(Math.abs(m.d1 - want) < 0.12 * want, 'the every-tick walker moved ' + m.d1.toFixed(4) + ' m, not ' + want.toFixed(4) + ' at ' + m.w + ' ms');
    assert.ok(Math.abs(m.d2 - want) < 0.12 * want, 'the four-tick walker moved ' + m.d2.toFixed(4) + ' m, not ' + want.toFixed(4) + ' at ' + m.w + ' ms');
  }
});

test('a frame sent again with no new tick changes nothing', () => {
  const a = go({ tps: 2, resend: true }), b = go({ tps: 2, resend: false });
  assert.ok(a.sent > b.sent * 1.5, 'the engine\'s own frames sent again were in the run');
  assert.equal(a.out.length, b.out.length);
  for (let i = 0; i < a.out.length; i++) { assert.equal(a.out[i].t, b.out[i].t); assert.equal(a.out[i].x1, b.out[i].x1); }
});

test('at 10x, with frames 100 ms apart on a slow machine and drawn frames that come unevenly, it still glides', () => {
  const R = (s) => { let x = s; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; };
  for (const o of [{ tps: 20 }, { tps: 20, perFrame: 2 }, { tps: 20, draw: 100 }, { tps: 2, draw: 100 }, { tps: 20, wobble: ((r) => () => (r() - 0.5) * 8)(R(3)), late: ((r) => () => r() * 12)(R(5)) }]) {
    const { out } = go({ secs: 12, ...o });
    for (let i = 1; i < out.length; i++) assert.ok(out[i].t >= out[i - 1].t);
    for (const m of moves(out)) {
      const want = SPEED * m.wall * o.tps / 2;
      assert.ok(m.d1 > 0.3 * want && m.d1 < 1.8 * want, JSON.stringify(o) + ': the every-tick walker moved ' + m.d1.toFixed(3) + ' m on a drawn frame, its speed allows ' + want.toFixed(3));
    }
  }
});

test('at 60x and 600x (several ticks a frame) an every-tick walker still moves on every drawn frame', () => {
  for (const [tps, per] of [[120, 4], [1200, 40]]) {
    const { out } = go({ tps, perFrame: per, secs: 8 });
    for (let i = 1; i < out.length; i++) assert.ok(out[i].t >= out[i - 1].t);
    for (const m of moves(out, 2000)) { const want = SPEED * m.wall * tps / 2; assert.ok(m.d1 > 0.5 * want && m.d1 < 1.6 * want, tps + ' ticks a second: moved ' + m.d1.toFixed(3) + ', allows ' + want.toFixed(3)); }
  }
});

test('a late frame is eased: the walker slows, never stands and leaps, and the clock never passes the newest tick', () => {
  const { out } = go({ tps: 2, late: (i) => (i === 20 ? 300 : 0), secs: 16 });
  let most = 0;
  for (const m of moves(out)) { const want = SPEED * m.wall; most = Math.max(most, m.d1 / want); assert.ok(m.d1 >= 0); }
  assert.ok(most < 2.6, 'a drawn frame moved ' + most.toFixed(2) + ' times what the speed allows');
  // (frames late again and again: it falls back a little each time and makes it up, so it never ends far behind the run)
  const many = go({ tps: 2, late: (i) => (i % 10 === 9 ? 300 : 0), secs: 60 }).out, behind = many.filter((f) => f.w > 50000).map((f) => f.S - f.t);
  assert.ok(Math.max(...behind) < 2.2, 'after many late frames it is ' + Math.max(...behind).toFixed(2) + ' ticks behind the newest');
  // (and never drawn past what is known: the clock stays behind the newest frame's tick)
  const C = makeDrawClock(); C.frame({ tick: 10, tps: 2 }, 0); let t = 0; for (let w = 0; w < 5000; w += 16) t = C.now(w);
  assert.ok(t <= 10 && t > 9.5, 'with no new frame for five seconds it stops at the newest tick (' + t + ')');
});

test('paused it holds, resumed it goes on from there; a skip jumps once and glides after', () => {
  const p = go({ tps: 2, pauseAt: 6000, pauseFor: 3000, secs: 16 }).out;
  const held = p.filter((f) => f.paused);
  assert.ok(held.length > 100 && held.every((f) => f.t === held[0].t), 'paused, the clock held');
  for (let i = 1; i < p.length; i++) assert.ok(p[i].t >= p[i - 1].t);
  for (const m of moves(p)) assert.ok(m.d1 < 2.6 * SPEED * m.wall + 1e-6, 'after the pause no leap (' + m.d1 + ')');
  const s = go({ tps: 2, skipAt: 8000, secs: 16 }).out;
  const big = moves(s).filter((m) => m.d1 > 5 * SPEED * m.wall);
  assert.equal(big.length, 1, 'the skip is one jump');
  for (const m of moves(s, 9500)) assert.ok(Math.abs(m.d1 - SPEED * m.wall) < 0.12 * SPEED * m.wall, 'after the skip it glides again');
});

test('from 60x down to 1x it falls back to just behind the newest tick at the new speed, smoothly', () => {
  const C = makeDrawClock(); let S = 1, w = 0, last = -1, most = 0; const steps = [];
  const draw = (until) => { for (; w < until; w += 1000 / 60) { const t = C.now(w); assert.ok(t <= S, 'drawn past the newest tick'); if (last >= 0) { assert.ok(t >= last); most = Math.max(most, t - last); steps.push(t - last); } last = t; } };
  for (let f = 0; f < 90; f++) { S += 4; C.frame({ tick: S, tps: 120 }, w); draw(w + 1000 / 30); }
  for (let f = 0; f < 20; f++) { S += 1; C.frame({ tick: S, tps: 2 }, w); draw(w + 500); }
  assert.ok(S - last < 1.4, 'ten seconds after the change it is ' + (S - last).toFixed(2) + ' ticks behind the newest');
  assert.ok(most < 2.1, 'no drawn frame leaps (' + most.toFixed(2) + ' ticks)');
  // (and by then evenly at the new speed: each drawn frame a sixtieth of a second of the run, not slowing at each tick's end)
  for (const d of steps.slice(-300)) assert.ok(Math.abs(d - 2 / 60) < 0.1 * 2 / 60, 'a drawn frame moved the clock ' + d.toFixed(4) + ' ticks, not ' + (2 / 60).toFixed(4));
});

test('between two stretches that do not meet, it goes straight from one end to the other start; a new run starts again', () => {
  const T = makeTracks({ stride: STRIDE, tick: TICK });
  const mk = (x0, last, next, vx) => { const b = new Float32Array(STRIDE); b[0] = x0; b[2] = vx; b[17] = 9; b[22] = last; b[23] = next; return b; };
  const b1 = mk(0, 10, 11, 2), b2 = mk(3, 14, 15, 2);   // (it walked to x 1 by tick 11; the frame after next has it at x 3 at tick 14)
  T.take(b1, 1, 11); T.take(b2, 1, 15);
  assert.equal(T.at(b2, 0, 10.5)[0], 0.5);
  assert.equal(T.at(b2, 0, 11)[0], 1);
  assert.ok(Math.abs(T.at(b2, 0, 12.5)[0] - 2) < 1e-6);
  assert.ok(Math.abs(T.v - 2 / 1.5) < 1e-6);
  assert.equal(T.at(b2, 0, 14.5)[0], 3.5);
  const C = makeDrawClock(); C.frame({ tick: 500, tps: 2 }, 0); C.now(100);
  assert.equal(C.frame({ tick: 3, tps: 2 }, 200), 'start');
  assert.ok(C.now(216) < 3);
});

test('a stretch that starts off where the last one had it (another body shoved it) is mended: a slide, never a jump', () => {
  const mk = (x0, last, next, vx, id = 4) => { const b = new Float32Array(STRIDE); b[0] = x0; b[2] = vx; b[17] = id; b[22] = last; b[23] = next; return b; };
  for (const [name, b1, b2] of [['a new stretch shoved as it began', mk(0, 10, 11, 1.2), mk(1.2, 11, 12, 1.2)], ['shoved in the middle of its stretch', mk(0, 10, 14, 1.2), mk(0.7, 10, 14, 1.2)]]) {
    const T = makeTracks({ stride: STRIDE, tick: TICK });
    T.take(b1, 1, 11, 9.8); let x = T.at(b1, 0, 10.4)[0];
    T.take(b2, 1, 12, 10.4);
    let most = 0;
    for (let t = 10.45; t < 16; t += 0.05) { const nx = T.at(b2, 0, t)[0]; most = Math.max(most, Math.abs(nx - x)); x = nx; }
    // (walking: 0.03 m a step of 0.05 ticks; the mending adds at most 1.5 x 0.6 m over MEND ticks)
    assert.ok(most < 0.03 + 1.5 * 0.7 / MEND * 0.05 + 1e-6, name + ': a drawn step of ' + most.toFixed(3) + ' m');
    assert.ok(Math.abs(x - (b2[0] + 1.2 * (b2[23] - b2[22]) * TICK)) < 1e-6, name + ': it ends where the engine has it');
    assert.equal(T.mending(), 1);
  }
});
