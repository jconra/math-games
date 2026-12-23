// DINO VIEW 4: a sea animal stirs the water as it comes up (stir.js, spray.js, breath.js), checked without a browser:
//   nice -n 10 node --test labs/dino/tests/stir.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeStirs, MOST, BIG, FAR, bigness, ringOf, speedOf, STIR_GLSL } from '../stir.js?v=1';
import { makeBreaches, topPlace } from '../breath.js?v=2';
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8'), DT = 1 / 60;
// (an animal as the page plays it: its top over the water by the breath's own watcher, the page's own lines)
const run = (tops, len = 12) => { const S = makeStirs('normal'), B = makeBreaches(), rings = [], outs = []; tops.forEach((top, f) => { const n = S.list.length, had = new Set(S.list), up = B.step(1, top); if (up) outs.push(f); if (top !== null && top > 0) { if (up) S.up(1, 0, 0, len, 30); else S.at(1, 0, 0, len, 30); } for (const s of S.list) if (!had.has(s)) rings.push([f, s.amp, s.white]); S.step(DT); }); return { S, rings, outs }; };

test('a ring on the very frame the body is out, from the breath\'s own moment and no other', () => {
  const { rings, outs } = run([-1, -0.5, -0.1, 0.05, 0.4, 0.6, 0.3, -0.2, -0.4]);
  assert.deepEqual(outs, [3]); assert.deepEqual(rings.map((r) => r[0]), [3]);
  // (the page: one watcher's answer starts the breath's sound and the ring, in the same frame, and the rings are stepped before it is drawn)
  const s = read('../main.js'); assert.equal((s.match(/breaches\.step\(/g) || []).length, 1); assert.equal((s.match(/stirUp\(/g) || []).length, 1);
  const a = s.indexOf('up = breaches.step('), b = s.indexOf('if (up) (br || (br = [])).push('), c = s.indexOf('if (up) land.water.stirUp('), d = s.indexOf('land.water.stirStep(simDt)'), e = s.indexOf('seaLook.update(eye'); assert.ok(a > 0 && a < b && b < c && c < d && d < e);
  // (and no animal is posed before the clips\' list is there: one so met never played Surface at all)
  assert.ok(s.includes('!clipInfo ? [] : items.filter((a) => a.model)'));
});

test('it stays up: a faint ring now and then, not one a frame; it dives: nothing more, and the rings die out', () => {
  const up = 10 * 60, { rings, S } = run([-0.1, ...Array(up).fill(0.5)]);
  assert.ok(rings.length >= 3 && rings.length <= 5, rings.length + ' rings in ten seconds up'); assert.ok(rings.slice(1).every((r) => r[1] < 0.5 && r[2] === 0), 'fainter, and no white water');
  const n = rings.length; for (let f = 0; f < 60 * 14; f++) { S.at(1, 0, 0, 12, 1e9); S.step(DT); } assert.equal(S.list.length, 0); assert.ok(n > 0);
  // (its Surface clip goes round and it breaks the water again: fainter each time; after a long while down, whole again)
  const R = makeStirs('normal'), k = []; for (let i = 0; i < 4; i++) { k.push(R.up(5, 0, 0, 12, 20)); R.step(7); } R.step(60); k.push(R.up(5, 0, 0, 12, 20));
  assert.ok(k[0] === 1 && k[1] < 0.7 && k[2] < k[1] && k[3] < k[2] && k[4] === 1, k.join(' '));
});

test('the budget: never more than MOST at once, whatever comes up; the near and fresh ones are the ones kept', () => {
  for (const q in MOST) {
    const S = makeStirs(q), A = new Float32Array(MOST.gaming * 4), B = new Float32Array(MOST.gaming * 4); assert.equal(S.most, MOST[q]);
    for (let f = 0; f < 600; f++) { for (let id = 0; id < 40; id++) if ((f + id * 7) % 60 === 0) S.up(id, id * 9, 0, 3 + id % 11, 40 + id * 8); else S.at(id, id * 9, 0, 3 + id % 11, 40 + id * 8); S.step(DT); assert.ok(S.fill(A, B) <= MOST[q], q + ' ' + S.list.length); }
    const T = makeStirs(q); T.up(99, 5, 5, 12, 20); T.step(0.5); for (let id = 0; id < 40; id++) T.up(id, 0, 0, 12, 400); assert.equal(T.list.length, MOST[q]); assert.ok(T.list.some((s) => s.x === 5), 'the near one is not pushed out by far ones');
    T.setMost('potato'); assert.ok(T.list.length <= MOST.potato);
  }
  const S = makeStirs('gaming'); S.up(1, 0, 0, 12, FAR + 1); assert.equal(S.list.length, 0, 'too far to be seen: none');
  // (the shader goes round only for those there are, and has room for as many as the list may hold)
  assert.match(STIR_GLSL, /if \(float\(i\) >= wStirs\) break;/); const w = read('../water.js'); assert.ok(w.includes('WATER_STIRS: MOST[TIERS[t]]') && w.includes('length: MOST[TIERS[t]]'));
  assert.ok(MOST.potato < MOST.normal && MOST.normal < MOST.gaming);
});

test('how big is big: by the drawn length, gradually; a small one makes no white water, and shorter waves', () => {
  assert.equal(bigness(BIG[0]), 0); assert.equal(bigness(BIG[1]), 1); let was = 0; for (let l = 0; l < 16; l += 0.1) { const b = bigness(l); assert.ok(b >= was && b - was < 0.03); was = b; }
  assert.equal(bigness(4), 0, 'a grown turtle'); assert.equal(bigness(3.1), 0, 'a plesiosaur here'); assert.equal(bigness(12.2), 1, 'a grown mosasaur');
  assert.ok(ringOf(12).wave > 2 * ringOf(4).wave && ringOf(1).wave >= 0.5); assert.ok(speedOf(3) > speedOf(1)); assert.ok(ringOf(12).life > ringOf(3).life);
});

test('the rings go by the animals\' clock: paused, they stand still; they fade and end', () => {
  const S = makeStirs('normal'), A = new Float32Array(32), B = new Float32Array(32); S.up(1, 3, 4, 12, 10); S.step(1); S.fill(A, B); const a = [...A.subarray(0, 4)]; for (let i = 0; i < 100; i++) S.step(0); S.fill(A, B); assert.deepEqual([...A.subarray(0, 4)], a);
  let last = a[3]; for (let i = 0; i < 100; i++) { S.step(0.1); if (!S.fill(A, B)) break; assert.ok(A[3] <= last + 1e-6); last = A[3]; } S.step(3); assert.equal(S.list.length, 0); assert.ok(last < 0.12, 'gone softly, at ' + last);
});

test('the rings start where the water is broken: over the head, whichever way the animal is turned', () => {
  const c = { dt: 0.1, dur: 0.2, top: [0, 1, 2], x: [0, 0, 0.1], z: [0, 0.4, 0.5] }, p = { a: { t: 0.1 } }, near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, a + ' ' + b));
  near(topPlace(c, p, 10, 20, 0, 10), [10, 24]); near(topPlace(c, p, 10, 20, Math.PI / 2, 10), [14, 20]); near(topPlace(c, { a: { t: 9 } }, 0, 0, 0, 1), [0.1, 0.5]);
});
