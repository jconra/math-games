// Its feet as they are heard (src/tread.js): each once a round of the clip, at the place where the clip sets it down, whatever the speed and the frames
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { landed, makeTread, FALLS } from '../src/tread.js?v=1';
test('walking and trotting, on four legs and on two: every foot once a round, on the first frame it is down', () => {
  for (const clip of ['Walk', 'Run']) for (const four of [true, false]) for (const fps of [144, 60, 24]) for (const len of [0.35, 1.5]) {
    const F = FALLS[clip][four ? 'four' : 'two'], step = 1 / fps / len; let was = 0.9, n = 0; const heard = []; for (let i = 1; i <= Math.round(10 / step); i++) { const now = (0.9 + i * step) % 1; for (const k of landed(clip, was, now, four)) { n++; heard.push([now, k]); } was = now; }
    assert.ok(Math.abs(n - 10 * F.length) <= 1, `${clip} ${four} ${fps} ${len}: ${n}`); for (const [now, k] of heard) assert.ok(F.some(([at, w]) => w === k && (((now - at) % 1) + 1) % 1 <= step + 1e-9));
  }
  assert.deepEqual(landed('Walk', 0.3, 0.3, true), []); assert.deepEqual(landed('Idle', 0.1, 0.4, true), []); assert.deepEqual(landed('Walk', 0.9, 0.7, true), [], 'the clip set to another place is no step');
});
test('of a body as it is drawn: by its own feet and its own clip; none as it stands, none as it goes over from one clip to the other', () => {
  const body = (feet) => { const w = { Walk: 0, Run: 0, Idle: 1 }, at = { Walk: 0, Run: 0, Idle: 0 }; return { w, at, M: { clips: { Walk: { duration: 1 }, Run: { duration: 0.5 }, Idle: { duration: 3 } } }, o: { getObjectByName: (n) => (feet === 4 && n === 'LF_foot' ? {} : undefined) }, actions: new Map(Object.keys(w).map((n) => [n, { get enabled() { return w[n] > 0; }, get time() { return at[n]; }, getEffectiveWeight: () => w[n] }])) }; };
  for (const feet of [4, 2]) { const b = body(feet), T = makeTread(); assert.deepEqual(T(b), []); b.w.Idle = 0; b.w.Walk = 1; let n = 0; for (let i = 0; i <= 200; i++) { b.at.Walk = (i * 0.01) % 1; n += T(b).length; } assert.equal(n, 2 * feet); b.w.Walk = 0.4; b.w.Run = 0.6; b.at.Run = 0.3; assert.deepEqual(T(b), []); b.at.Run = 0.32; assert.deepEqual(T(b), []); }
  assert.deepEqual(makeTread()(null), []);
});
test('the ride and the baby are heard by it', () => { for (const f of ['mount', 'babies']) assert.match(fs.readFileSync(new URL('../src/' + f + '.js', import.meta.url), 'utf8'), /makeTread\(\)\)\(/); });
