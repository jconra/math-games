import { readdirSync, readFileSync } from 'fs';
// The sawmill as plain sums: where its log is, what it makes, what it asks, what comes back of it (src/millpose.js, batch.js, stationsum.js): node --test mathozoic-island/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/goods.js?v=11';
import { pose, down, CUTS, LONG, FAR } from '../src/millpose.js?v=1';
import { recipe, takes, works, coming, lying, holding, undone, rowsFor, saysOf } from '../src/batch.js?v=11';
import { askBatch } from '../src/stationsum.js?v=11';
import { BUILDINGS } from '../src/rules_things.js?v=10';
import { STATIONS as R } from '../src/rules_stations.js?v=2';

const M = 'sawmill', saw = recipe('board', M), SECS = R.sawmill.secs, near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} and ${b}`);
test('a log gives three boards at the sawmill and two at the bench, and each station knows its own', () => {
  assert.equal(saw.gives, 3); assert.equal(recipe('board', 'bench').gives, 2); assert.equal(recipe('board').at, 'bench'); assert.equal(rowsFor(M).length, 1); assert.equal(saysOf(saw).line, '1 log makes 3 boards'); assert.deepEqual(takes(saw, 5), { wood: 5 });
  const d = { q: [['board', 2, 2]] }; assert.equal(coming(d, M), 6); works(d, SECS, SECS, M); assert.deepEqual(d.out, { board: 3 }); assert.equal(coming(d, M), 3); works(d, SECS * 5, SECS, M); assert.deepEqual(d, { out: { board: 6 } }); assert.equal(lying(d), 6);
});
test('without power its seconds stand still, and it goes on where it was', () => {
  const a = { q: [['board', 3, 3]] }, b = structuredClone(a); works(a, 11, SECS, M); works(b, 5, SECS, M); /* (no power: works is not asked) */ const at = structuredClone(b), p = pose(b.t, SECS); assert.deepEqual(b, at); assert.deepEqual(pose(b.t, SECS), p); works(b, 6, SECS, M); near(a.t, b.t); assert.deepEqual(a.out, b.out);
});
test('taken down with logs in it nothing is lost and nothing comes twice', () => {
  for (let t = 0; t < 45; t += 1.7) { const d = { q: [['board', 5, 5]], dust: 0.4 }; works(d, t, SECS, M); const back = holding(d, M), done = Math.min(5, Math.floor(t / SECS + 1e-9)); assert.equal(back.board || 0, 3 * done); assert.equal(back.wood || 0, 5 - done); assert.deepEqual(Object.keys(back).filter((k) => !['board', 'wood'].includes(k)), []); }
});
test('a sawmill of an old save, with less written down, opens and goes on', () => { const d = { q: [['board', 2]] }; assert.deepEqual(undone(d, M), { wood: 2 }); works(d, SECS * 2, SECS, M); assert.deepEqual(d.out, { board: 6 }); assert.deepEqual(holding({}, M), {}); });
test('the log goes past the blade three times and never jumps; it is cut only while the blade is in it', () => {
  let was = null; for (let t = 0; t < SECS; t += 0.01) { const p = pose(t, SECS); assert.ok(p.x >= -FAR - 1e-9 && p.x <= FAR + 1e-9); assert.ok(p.i >= 0 && p.i < CUTS); if (p.cuts) assert.ok(Math.abs(p.x) < LONG / 2 && p.board === null && p.load === 1); if (was) assert.ok(Math.abs(p.x - was.x) < 0.05, `at ${t.toFixed(2)} s from ${was.x} to ${p.x}`); if (was && p.i === was.i && was.board !== null) assert.ok(p.board >= was.board); was = p; }
  near(pose(0, SECS).x, -FAR); near(pose(SECS, SECS).x, -FAR, 1e-3); assert.equal(pose(SECS - 1e-4, SECS).i, 2); assert.ok(pose(SECS - 1e-4, SECS).slab > 0.99); for (const i of [1, 2]) { assert.equal(pose(SECS * i / 3 - 1e-3, SECS).board, 1); assert.equal(pose(SECS * i / 3 + 1e-3, SECS).board, null); }
});
test('one sound for each down-stroke, however long a frame', () => { let n = 0, a = 0.6; for (let i = 0; i < 1000; i++) { const b = a + 0.0777; n += down(a, b); a = b; } assert.equal(n, Math.floor((a - Math.PI / 2) / (Math.PI * 2)) + 1); assert.equal(down(0, Math.PI * 6), 3); assert.equal(down(2, 2), 0); });
test('its question: whole logs from boards wanted, true whatever is wanted, and one log more for what is left over', () => {
  let odd = 0; for (let n = 2; n <= 20; n++) for (const r of [0, 0.4, 0.99]) { const q = askBatch({ ...saw, n, have: () => 30 }, { grade: 30, rand: () => r, kind: 'logs' }), want = +q.text.match(/want (\d+)/)[1]; assert.equal(q.right, Math.ceil(want / 3)); if (want % 3) odd++; assert.ok(q.answers.includes(q.right)); assert.equal(new Set(q.answers).size, 4); assert.ok(q.right <= n && want > 3); }
  assert.ok(odd > 20); assert.equal(askBatch({ ...saw, n: 9, have: () => 30 }, { grade: 30 }).id, 'logs'); assert.notEqual(askBatch({ ...recipe('board', 'bench'), n: 9, have: () => 30 }, { grade: 30 }).id, 'logs');
});
test('it is worth building: more boards from a log than the bench, and what it takes can be had before it stands', () => { assert.ok(saw.gives > recipe('board', 'bench').gives); assert.equal(BUILDINGS.sawmill.of.board, undefined); assert.equal(BUILDINGS.sawmill.after, 'bench'); assert.ok(BUILDINGS.sawmill.uses <= BUILDINGS.wheel.makes); });

// (two numbers for one file are two copies of it in the page, each with its own state: the lab's saw was fetched into the one and looked for in the other, 2026-12-27. A merge does it without a sign)
test('no file of the game is asked for with two different numbers', () => {
  const src = new URL('../src/', import.meta.url), asked = {};
  for (const f of readdirSync(src).filter((n) => n.endsWith('.js'))) for (const [, m, v] of readFileSync(new URL(f, src), 'utf8').matchAll(/['"]((?:\.{1,2}\/)[\w./-]+\.js)\?v=(\d+)/g)) ((asked[new URL(m, src).pathname.split('/').slice(-2).join('/')] ??= {})[v] ??= []).push(f);
  assert.ok(Object.keys(asked).length > 40, 'the files were read');
  assert.deepEqual(Object.entries(asked).filter(([, v]) => Object.keys(v).length > 1), []);
});
