// THE MEDIC'S RAMP, FOLDING (polish 1; the game's maker, 2026-12-02: "the medic ramp goes through itself during it's
// animation ... It's like it's starting and ending points are good, but it doesn't rotate from the hinge point you would
// expect"): the foot section is carried by the main section's own turn, exactly, so its joint never leaves the main
// section's end; it unfolds only once the main section is well out, never past in line; the start and the end as they were.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { smooth, mainTurn, footTurns } from '../kit/ships/rampfold.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const KIT = read('kit/ships/medic-built.js'), LAYOUT = read('kit/layout.js');
// (the ramp's own numbers, from the kit: its sill, its head, its two sections' lengths, its swing)
const num = (k) => +KIT.match(new RegExp('\\b' + k + ' = ([0-9.]+)'))[1];
const sill = num('sill'), head = num('head'), LA = head - sill, LB = num('B');
const swing = Math.PI / 2 + Math.asin(sill / (LA + LB));
const T = Array.from({ length: 201 }, (_, i) => i / 200);

test('the main section\'s turn is the kit\'s own door code\'s: a heavy door\'s t smoothed, then eased as each hinge turns', () => {
  assert.ok(LAYOUT.includes('leafMatrix(leaf, leaf.door?.heavy ? t * t * (3 - 2 * t) : t, _m)'), 'kit/layout.js setLeaf smooths a heavy door\'s t');
  assert.ok(/H\.angle \* ease\(t\)/.test(LAYOUT), 'kit/layout.js leafMatrix eases each hinge\'s turn');
  for (const t of T) assert.ok(Math.abs(mainTurn(t) - smooth(smooth(t))) < 1e-12);
  // (and the Medic's ramp is a heavy door, its foot section posed by these numbers wherever its ramp is moved)
  assert.ok(/p\.door\('ramp', \[[^\]]+\], 0, R\.speed, true\)/.test(KIT), 'the ramp a heavy door');
  assert.ok(KIT.includes('C.poseLeaf(L, footTurns(D.t, { heavy: !!D.heavy, unfold: RAMP.unfold }))'), 'rampFoot poses the foot section by footTurns');
});

test('the foot section stays on the main section\'s end all the way: its joint where the main section carries it, to the millimetre', () => {
  let worst = 0, at = 0;
  for (const t of T) {
    const [b0] = footTurns(t), a = mainTurn(t);
    // (the joint, at the main section's top, LA from the hinge: carried by A's turn and by B's first hinge)
    const gap = 2 * LA * Math.sin(swing * Math.abs(a - b0) / 2);
    if (gap > worst) { worst = gap; at = t; }
  }
  assert.ok(worst < 0.001, `the joint ${worst.toFixed(3)} m off the main section's end at t ${at}`);
});

test('the foot section unfolds only once the main section is well out, never past in line, its start and end as they were', () => {
  assert.deepEqual(footTurns(0), [0, 0], 'up: both stowed');
  assert.deepEqual(footTurns(1), [1, 1], 'down: in one line, its foot on the ground');
  let last = 0;
  for (const t of T) {
    const [a, u] = footTurns(t);
    assert.ok(u >= 0 && u <= 1, 'never past in line (a turn of more than its half circle) nor back past folded');
    assert.ok(u >= last - 1e-12, 'unfolding one way only'); last = u;
    if (a < 0.4) assert.equal(u, 0, 'folded on the main section until it has turned 0.4 of its swing (its top well outside the hull)');
  }
});
