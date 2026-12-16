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
  assert.ok(held.downFrames > 40 && held.lifts >= 3, 'it does step');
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
