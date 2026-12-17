// THE HAND REACHING DOWN (PETS 5): the pose planned to bring the wrist to the pet: as little bending as reaches it, the
// cat by crouching, the big dog by a bow, the small dog up on the leg by a bow with the legs nearly straight; balanced
// (the hips back as the body leans over the feet).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planPose, balance, REACH } from '../src/pets/petpose.js';

// a 1.75 m crew member (the crew kit's measures, roughly): hips 0.92 m up, shoulders 0.5 m over them and 0.18 out
const body = { hs: 0.92, sh: 0.5, sx: 0.18, a: 0.44, b: 0.44, u: 0.29, f: 0.27, ft: 0.04 };
const arm = body.u + body.f;
// (the shoulder on the reaching side: bowed `lean` about the hips, leaned sideways `roll` toward the pet, the hips moved `away`)
const shoulder = (p) => { const r = p.roll || 0, cl = Math.cos(p.lean); return { x: body.sx * Math.cos(r) + body.sh * cl * Math.sin(r) - (p.away || 0), y: body.hs - p.drop - body.sx * Math.sin(r) + body.sh * cl * Math.cos(r), z: -p.back + body.sh * Math.sin(p.lean) }; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('a place in easy reach needs no bending', () => {
  const p = planPose(body, { x: 0.25, y: 1.0, z: 0.25 }, 'rub');
  assert.ok(p.lean < 0.05 && p.drop < 0.01, JSON.stringify(p));
});

test('a big dog\'s back (0.62 m): a bow, the hips barely down, and in reach', () => {
  const T = { x: 0.3, y: 0.66, z: 0.2 }, p = planPose(body, T, 'rub');
  assert.ok(p.lean > 0.2, 'bowed: ' + p.lean);
  assert.ok(p.drop <= REACH.rub.drop[1] + 1e-9, 'legs nearly straight');
  assert.ok(dist(shoulder(p), T) <= arm * REACH.margin + 0.02, 'reached: ' + dist(shoulder(p), T).toFixed(3));
});

test('a cat\'s back (0.25 m): down into a crouch, and in reach', () => {
  const T = { x: 0.25, y: 0.3, z: 0.15 }, p = planPose(body, T, 'cat');
  assert.ok(p.drop > 0.3, 'crouched: ' + p.drop);
  assert.ok(dist(shoulder(p), T) <= arm * REACH.margin + 0.02, 'reached: ' + dist(shoulder(p), T).toFixed(3));
});

test('a small dog up on the leg: a bow from the hips, the legs kept near straight', () => {
  const T = { x: 0.15, y: 0.55, z: 0.35 }, p = planPose(body, T, 'paws');
  assert.ok(p.lean > 0.3 && p.drop <= REACH.paws.drop[1] + 1e-9, JSON.stringify(p));
});

test('a big dog right beside the hips: leaned sideways toward it as well, the hips the other way', () => {
  const p = planPose(body, { x: 0.3, y: 0.62, z: 0.0 }, 'rub');
  assert.ok(p.roll > 0.1 && p.away > 0, JSON.stringify(p));
});

test('balanced: the further the body leans, the further back the hips go; upright, they stay over the feet', () => {
  assert.ok(balance(body, 0, 0) < 0.03);
  const a = balance(body, 0.4, 0), b = balance(body, 0.9, 0);
  assert.ok(a > 0.01 && b > a + 0.03, a + ' then ' + b);
  assert.ok(balance(body, 0.6, 0.4) > balance(body, 0.6, 0) - 0.05, 'crouched, still back');
});

test('lower places never ask for less bending than higher ones', () => {
  let last = -1;
  for (const y of [0.9, 0.75, 0.6, 0.45, 0.3]) { const p = planPose(body, { x: 0.25, y, z: 0.2 }, 'cat'); const bend = p.lean + p.drop * 2; assert.ok(bend >= last - 1e-6, y + ': ' + bend); last = bend; }
});
