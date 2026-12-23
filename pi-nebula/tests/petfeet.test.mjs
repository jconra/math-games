// A PET'S PAWS HOLD THE FLOOR (src/pets/feet.js, PETS 2): a paw the clip has down is held where it was put down while the
// body turns over it, let go when the clip lifts it, stepped across (lifted, never slid) when it is left too far behind.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFoot, footStep, FEET } from '../src/pets/feet.js';

// a straight walk clip's paw, seen in the world while the body walks round a tight circle (as the Boston Terrier turning
// round in the hallway did: 0.68 radians a second at 24 cm a second)
function walkRound({ secs = 4, w = 0.68, v = 0.24, side = 0.06, ahead = 0.12, stride = 0.24, period = 0.8, held = true }) {
  const F = makeFoot(), dt = 1 / 30, leg = 0.22, lo = 0.01, hi = 0.07; let x = 0, z = 0, h = 0, slid = 0, downFrames = 0, last = null, lastDown = false, lifts = 0;
  for (let i = 0; i < secs / dt; i++) {
    const t = i * dt, ph = (t / period) % 1;
    // (the clip: down for the first 60% of its step, the paw going back under the body at the walking speed; then it swings forward)
    const down = ph < 0.6, back = down ? stride * (0.5 - ph / 0.6) : stride * (-0.5 + (ph - 0.6) / 0.4), y = down ? lo : lo + (hi - lo) * Math.sin(Math.PI * (ph - 0.6) / 0.4);
    h += w * dt; x += Math.sin(h) * v * dt; z += Math.cos(h) * v * dt;
    const fa = ahead + back, toe = [x + Math.sin(h) * fa + Math.cos(h) * side, y, z + Math.cos(h) * fa - Math.sin(h) * side];
    const at = held ? footStep(F, toe, { h: y, lo, hi, leg, dt }) : toe;
    if (down && lastDown && last && (!held || F.held)) { slid += Math.hypot(at[0] - last[0], at[2] - last[2]); downFrames++; }
    if (lastDown && !down) lifts++;
    last = at; lastDown = down;
  }
  return { cmPerSec: slid / Math.max(1, downFrames) * 30 * 100, downFrames, lifts };
}

test('turning round: a paw that is down stays where it was put (it slides without the hold)', () => {
  const free = walkRound({ held: false }), held = walkRound({});
  assert.ok(free.cmPerSec > 5, 'the clip alone slides: ' + free.cmPerSec.toFixed(1));
  assert.ok(held.cmPerSec < 0.5, 'held: ' + held.cmPerSec.toFixed(2) + ' cm/s');
  // (held most of each step, with more, shorter steps in a turn: some paws stepped across early)
  assert.ok(held.downFrames > 25 && held.lifts >= 3, 'it does step');
});

test('a paw left too far behind is stepped across, lifted, never dragged along the floor', () => {
  const F = makeFoot(), leg = 0.2, dt = 1 / 30; let toe = [0, 0.01, 0];
  footStep(F, toe, { h: 0.01, lo: 0.01, hi: 0.07, leg, dt });
  assert.ok(F.held);
  // (the body shoved sideways while the clip keeps the paw down)
  const seen = [];
  for (let i = 0; i < 20; i++) { toe = [i * 0.012, 0.01, 0]; seen.push(footStep(F, toe, { h: 0.01, lo: 0.01, hi: 0.07, leg, dt })); }
  const off = seen.findIndex((p) => p[0] > 1e-6);
  assert.ok(off > 0, 'held at first');
  assert.ok(seen[off - 1][0] === 0 && 0.012 * off > FEET.far * leg * 0.9, 'let go only once far behind');
  const lifted = seen.slice(off).some((p) => p[1] > 0.012);
  assert.ok(lifted, 'lifted as it goes across');
});

test('lying down, or not drawn: every hold let go', () => {
  const F = makeFoot(); footStep(F, [1, 0.01, 1], { h: 0.01, lo: 0.01, hi: 0.07, leg: 0.2, dt: 1 / 30 });
  assert.ok(F.held);
  const at = footStep(F, [2, 0.01, 2], { on: false });
  assert.deepEqual(at, [2, 0.01, 2]); assert.ok(!F.held && !F.lock);
});

test('a held paw that strays across the body is stepped across early (no splayed or crossed legs in a turn)', () => {
  const leg = 0.3, F = makeFoot(), dt = 1 / 30, side = [1, 0];
  footStep(F, [0, 0, 0], { h: 0, lo: 0, hi: 0.06, leg, dt, side });
  assert.ok(F.held);
  // (the clip's paw moves sideways under the body; along the body it stays)
  let stepped = -1;
  for (let i = 1; i < 30 && stepped < 0; i++) { footStep(F, [i * 0.004, 0, 0], { h: 0, lo: 0, hi: 0.06, leg, dt, side }); if (!F.held) stepped = i * 0.004; }
  assert.ok(stepped > 0 && stepped <= FEET.side * leg + 0.005, 'stepped once ' + (stepped * 100).toFixed(1) + ' cm across');
  // (without the body's sideways way given, only the overall limit applies: held further)
  const G = makeFoot(); footStep(G, [0, 0, 0], { h: 0, lo: 0, hi: 0.06, leg, dt });
  footStep(G, [FEET.side * leg + 0.008, 0, 0], { h: 0, lo: 0, hi: 0.06, leg, dt });
  assert.ok(G.held);
});

test('a held paw left trailing behind the body is stepped on (no lunge); one ahead of the clip waits', () => {
  const leg = 0.3, dt = 1 / 30, side = [1, 0];   // (heading 0: forward is +z)
  const F = makeFoot(); footStep(F, [0, 0, 0], { h: 0, lo: 0, hi: 0.06, leg, dt, side });
  // (the body runs on ahead faster than the clip sweeps the paw back: the clip's paw is ahead of the hold)
  footStep(F, [0, 0, FEET.trail * leg - 0.005], { h: 0, lo: 0, hi: 0.06, leg, dt, side }); assert.ok(F.held, 'held a little behind');
  footStep(F, [0, 0, FEET.trail * leg + 0.005], { h: 0, lo: 0, hi: 0.06, leg, dt, side }); assert.ok(!F.held, 'stepped once trailing');
  const G = makeFoot(); footStep(G, [0, 0, 0], { h: 0, lo: 0, hi: 0.06, leg, dt, side });
  footStep(G, [0, 0, -(FEET.trail * leg + 0.005)], { h: 0, lo: 0, hi: 0.06, leg, dt, side }); assert.ok(G.held, 'ahead: held');
});

test('turning, the clip\'s steps are drawn shorter and nearer under the body (no lunge in a turn)', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/pets/legs.js', import.meta.url), 'utf8');
  const { SHORT } = await import('../src/pets/legs.js').catch(() => ({ SHORT: null }));
  // (legs.js needs three.js: read its numbers from the source when it cannot load here)
  const most = SHORT ? SHORT.most : +/most:\s*([\d.]+)/.exec(src.slice(src.indexOf('export const SHORT')))[1];
  assert.ok(most >= 0.25 && most <= 0.5, 'steps up to ' + most * 100 + '% shorter turning');
  assert.match(src, /plant\(B, floorY, dt, on, heading = null, turn = 0, stay = false\)/);
  const game = (await import('node:fs')).readFileSync(new URL('../src/pets/pets.js', import.meta.url), 'utf8');
  assert.match(game, /plant\(B, [^;]*P\.heading, P\.turnRate/);
});

// PETS 13 (the game's maker of a dog's front leg, 2026-12-23: "it seems like it slows down, and then it jerks back a bit more
// really quickly and rushes forwards"): a paw the clip lifts goes with the clip at once
test('a held paw the clip lifts leaves the floor gently and goes with the clip: no trailing on behind, no fling forward', () => {
  // (a walk straight ahead at 1 m/s, a step of 0.56 s, paw down two thirds of it; the clip's paw goes 4% slower than the floor, as a clip
  // played at a not quite matching speed does)
  const T = 0.56, B = 0.66, V = 1, dt = 1 / 60, leg = 0.45, E = V * T * B * 0.96, F = makeFoot(), rows = [];
  for (let i = 0; i < 200; i++) {
    const t = i * dt, u = (t / T) % 1; let z, y;
    if (u < B) { z = E / 2 - E * u / B; y = 0; }
    else { const q = (u - B) / (1 - B), m = -E / B * (1 - B); z = -E / 2 * (2 * q ** 3 - 3 * q * q + 1) + E / 2 * (3 * q * q - 2 * q ** 3) + m * (q ** 3 - 2 * q * q + q) + m * (q ** 3 - q * q); y = 0.06 * Math.sin(Math.PI * q) ** 2; }
    const body = V * t, at = footStep(F, [0, y, body + z], { h: y, lo: 0, hi: 0.06, leg, dt });
    rows.push({ clip: z, at: at[2] - body, y: at[1], held: F.held });
  }
  const R = rows.slice(70); let steps = 0;
  const v = (k) => R.map((r, i) => i ? (r[k] - R[i - 1][k]) / dt : 0).slice(1), top = (k) => Math.max(...v(k));
  // forward no faster than a little over the clip's own paw (it was flung at four times that here), back no faster than the floor goes
  assert.ok(top('at') < top('clip') * 1.3, 'forward at ' + top('at').toFixed(2) + ' m/s, the clip\'s ' + top('clip').toFixed(2));
  assert.ok(Math.min(...v('at')) > -V * 1.02, 'never drawn back faster than the floor: ' + Math.min(...v('at')).toFixed(2));
  for (let i = 1; i < R.length; i++) if (R[i - 1].held && !R[i].held) {
    steps++; assert.ok(Math.abs(R[i].at - R[i - 1].at + V * dt) < 0.02, 'the first moment off the floor: from where it was held');
    // (halfway through its swing it is nearly where the clip has it, not still well behind)
    const k = i + 5; if (R[k]) assert.ok(Math.abs(R[k].at - R[k].clip) < 0.04, 'with the clip ' + (R[k].at - R[k].clip).toFixed(3));
  }
  // put down: held only once it is right down on the floor (it was held a little above it), and from there on it does not move
  for (let i = 1; i < R.length; i++) if (R[i].held && !R[i - 1].held) assert.ok(R[i].y < 0.06 * 0.05, 'held at ' + (R[i].y * 1000).toFixed(1) + ' mm');
  assert.ok(steps >= 3, 'steps ' + steps);
});
