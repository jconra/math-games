// Taking turns (src/turns.js): the hardest a child is ready for has every other turn, two a little easier share the rest, and no numbers come again while others were not asked: node --test mathozoic-island/tests/*.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { makeTurns, TURNS } from '../src/turns.js?v=1'; import { askBuild, askBatch, kindFor } from '../src/stationsum.js?v=8'; import { BUILDINGS, RECIPES } from '../src/rules_things.js?v=8'; import { makeSum } from '../src/makesum.js?v=8'; import '../src/parts.js?v=8';
const K = [[0, 'count', true], [10, 'more', true], [20, 'trips', true], [30, 'pounds', true], [40, 'weight', false], [50, 'part', true]], seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), run = (n, f) => Array.from({ length: n }, f), tally = (L) => L.reduce((M, v) => M.set(v, (M.get(v) || 0) + 1), new Map());

test('the hardest has every other turn, no kind comes twice running, nothing is far too easy and nothing over the step', () => {
  const T = makeTurns(), L = run(24, () => T.kind('a', K, 52)), M = tally(L); assert.equal(L[0], 'part', 'the first is the hardest'); assert.equal(M.get('part'), 12); assert.deepEqual([...M.keys()].sort(), ['part', 'pounds'], 'only what lies near enough under it: ' + TURNS.under);
  for (const [g, want] of [[0, ['count']], [12, ['count', 'more']], [35, ['more', 'pounds', 'trips']]]) { const T = makeTurns(), L = run(30, () => T.kind('a', K, g)), M = tally(L); assert.deepEqual([...M.keys()].sort(), want, String(g)); assert.ok(K.every(([at, id]) => at <= g || !M.has(id))); if (want.length > 1) { L.forEach((v, i) => i && assert.notEqual(v, L[i - 1])); assert.equal(M.get(kindFor(K, g)), 15); } }
  // (nothing near under it: the next one below, whatever it is)
  { const T = makeTurns(), L = run(10, () => T.kind('c', [[0, 'count', true], [10, 'more', true], [50, 'part', true]], 55)); assert.deepEqual(tally(L), new Map([['part', 5], ['more', 5]])); }
  // (what fits changes from one to the next, as with the buildings: still something that fits)
  const U = makeTurns(); for (let i = 0; i < 60; i++) { const L = K.map(([at, id], j) => [at, id, j === 0 || (i * 7 + j * 3) % 4 > 0]), k = U.kind('b', L, 60); assert.ok(L.find((q) => q[1] === k)[2], k); }
});
test('each has its own turns, and of the numbers those come that were asked least', () => {
  const T = makeTurns(); assert.equal(T.kind('a', K, 52), 'part'); assert.equal(T.kind('b', K, 52), 'part'); const L = run(12, () => T.one('n', [1, 2, 3, 4], String, seeded(3))); for (let i = 0; i < 12; i += 4) assert.equal(new Set(L.slice(i, i + 4)).size, 4);
});
test('five wheels one after another, and twenty ropes: not the same question again and again', () => {
  const wheel = BUILDINGS.wheel, seen = (grade) => { const T = makeTurns(), r = seeded(11); return run(5, () => askBuild({ name: wheel.name, of: wheel.of, have: () => 0 }, { grade, turns: T, rand: r }).text); }; for (const g of [30, 40, 50]) assert.ok(new Set(seen(g)).size >= 4, `${g}: ${seen(g).join(' | ')}`);
  for (const g of [27, 36, 50, 60]) { const S = makeSum({ grade: () => g, rand: seeded(g) }), L = run(20, () => { const q = S.q('C', 'rope'); S.done('rope'); S.made('rope'); return q.text; }); assert.ok(Math.max(...tally(L).values()) <= 2, `${g}: ${Math.max(...tally(L).values())}`); }
});
test('with turns or without them: true, four answers, and never over the child\'s step', () => {
  const T = makeTurns(), r = seeded(5), parts = new Set(); for (const grade of [0, 10, 20, 30, 40, 50, 60]) for (let i = 0; i < 6; i++) { for (const b of Object.values(BUILDINGS)) if (b.of) for (const h of [0, 3, 14]) { const q = askBuild({ name: b.name, of: b.of, have: () => h }, { grade, turns: T, rand: r }); assert.equal(new Set(q.answers).size, 4, q.text); assert.ok(q.answers.includes(q.right) && Number.isInteger(q.right) && q.right > 0, q.text); assert.doesNotMatch(q.text + q.help.map((s) => s.say).join(' '), /\b1 parts\b|undefined|NaN/); const m = /takes (\d+) .*Say (\d)\/(\d) of/.exec(q.text); if (m) { parts.add(m[2] + '/' + m[3]); assert.equal(q.right, m[1] - m[1] * m[2] / m[3], q.text); const last = q.help.at(-1).sum.replace('?', q.right); assert.match(last, /=/); const [x, op, y] = last.split(' '); assert.equal(op === '×' ? x * y : x - y, q.right, last); } }
    for (const R of RECIPES) for (const n of [1, 2, 6, 24]) { const q = askBatch({ ...R, n, have: () => 9 }, { grade, turns: T, rand: r }); assert.equal(new Set(q.answers).size, 4, q.text); assert.ok(q.answers.includes(q.right), q.text); } }
  assert.ok(parts.size >= 6, [...parts].join(' '));
});
test('whoever asks by the kinds\' table hands the game\'s turns on', () => { const dir = new URL('../src/', import.meta.url); let n = 0; for (const f of readdirSync(dir).filter((f) => f.endsWith('.js'))) for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/ask(?:Build|Batch|Planting|Take|Wire|Trips)\(\{[^;]*?grade: G\.grade\(\)([^}]*)\}/g)) { n++; assert.match(m[1], /turns: G\.turns/, f); } assert.equal(n, 6); });
