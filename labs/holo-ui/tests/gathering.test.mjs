// The gathering questions (mathwood-valley/src/math/gathering.js) and the card's pictures of them: node --test labs/holo-ui/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PLACES } from '../../../mathwood-valley/src/levels/places.js';
const BEFORE = PLACES.map((p) => p.id);
const { KINDS, PLACE_OF, OWN, all, build, make, deal, answer, fix } = await import('../../../mathwood-valley/src/math/gathering.js');
import { STRAND_IDS, MAPS, maxOf } from '../../../mathwood-valley/src/math/skill.js';
import { seeded, workOf } from '../../../mathwood-valley/src/math/longwork.js';
import { setLevelAt, stateOf } from '../../../mathwood-valley/src/levels/model.js';
import { makeStore } from '../../../shared/players.js';
import { has, wrap, widthOf } from '../type.js';
globalThis.Path2D = class { constructor() { this.p = []; } moveTo(x, y) { this.p.push([x, y]); } lineTo(x, y) { this.p.push([x, y]); } };
const { drawPic, heightOf, isWide, flow } = await import('../askpics.js');

const steps = KINDS.flatMap((k) => PLACE_OF[k].levels.map((l, i) => [k, i + 1, l]));
const every = function* () { for (const [k, i] of steps) for (const n of all(k, i)) yield build(k, i, n, () => 0.4); };

test('the game\'s maker\'s own questions, and the ones in the design he approved, come out word for word', () => {
  for (const [kind, id, words] of OWN) { const q = make(kind, id, { first: true, rand: seeded(3) }); assert.equal(q.text, words); assert.equal(PLACE_OF[kind].levels[q.step - 1].line, words, 'and are the example shown for their step'); }
  const right = { radius: 12, across: 12, squares: 6, rows: 12, eatsBig: 12, bushes: 10, parts: 15, half: 5 }; for (const [kind, id] of OWN) assert.equal(make(kind, id, { first: true }).right, right[id]);
  assert.equal(OWN[0][2], 'It takes 3 chops for every inch of diameter. The tree\'s radius is 2 inches. How many chops does it take?');
});
test('a thousand seeds a step: whole, sensible numbers, four different answers, the right one among them exactly once', () => {
  for (const [kind, i, l] of steps) { const rand = seeded(kind.length * 100 + i), places = new Set(); let last = null;
    for (let n = 0; n < 1000; n++) { const q = make(kind, i, { rand, last }); assert.notEqual(q.key, last, 'the same question twice running'); last = q.key;
      assert.equal(q.answers.length, 4, q.text); assert.equal(new Set(q.answers).size, 4, q.text); assert.equal(q.answers.filter((a) => a === q.right).length, 1, q.text); for (const a of q.answers) assert.ok(Number.isInteger(a) && a > 0 && a < 3000, q.text + ' ' + a); places.add(q.answers.indexOf(q.right));
      assert.ok(!/NaN|undefined|null|\b0\b|\d\.\d/.test(q.text), q.text); for (const t of q.text.match(/\d+/g) || []) assert.ok(+t > 0); if (kind === 'tree') assert.ok(Number.isInteger(q.chops) && q.chops >= 2, q.text); else assert.equal(q.chops, null); }
    assert.equal(places.size, 4, l.id + ': the right answer is not always in the same place'); }
});
test('every wrong answer says what was done to get it, in one plain line that fits its two lines on the card', () => {
  for (const q of every()) q.answers.forEach((a, i) => { if (a === q.right) assert.equal(q.whys[i], null); else { assert.ok(q.whys[i], q.text + ' ' + a); assert.ok(wrap(q.whys[i], 10.8, 214).length <= 2 || wrap(q.whys[i], 9.6, 216).length <= 3, q.whys[i]); assert.ok(!new RegExp(`(^|\\D)${q.right}(\\D|$)`).test(q.whys[i]) || q.text.includes(String(q.right)) , q.whys[i]); } });
});
// a sum as it is written on the card -> its value ('4 1/2' is four and a half)
const val = (t) => Function('"use strict"; return (' + t.replace(/%/g, '').replace(/(\d+) 1\/2/g, '($1+0.5)').replace(/(^|[^\d+(])1\/2/g, '$10.5').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-') + ')')();
test('Help is right for every question every step can ask: each sum true, the last one left open and worth the right answer', () => {
  let sums = 0; for (const q of every()) { q.help.forEach((s, i) => {
    const last = i === q.help.length - 1; if (!s.pic.last || !last) assert.equal(s.last, last, q.text + ' ' + s.sum); assert.ok(s.say && s.sum && s.pic && s.parts >= 1); if (/^(\d+, )+\?$/.test(s.sum)) { assert.equal(s.sum.split(', ').length, q.right); return; }
    const m = /^(.*?[+×÷−].*?) = (\?|\d+( 1\/2)?%?)(.*)$/.exec(s.sum); if (!m) { assert.ok(!last, s.sum); return; } sums++;
    if (last) { assert.equal(m[2], '?'); assert.equal(val(m[1]), q.right, q.text + ' | ' + s.sum); } else { const over = /, ([\d /]+) ft over/.exec(m[4]); if (over) { const [a, b] = m[1].split(' ÷ ').map(val); assert.ok(Math.abs(val(m[2]) * b + val(over[1]) - a) < 1e-9 && val(over[1]) < b, s.sum); } else assert.equal(val(m[1]), val(m[2]), s.sum); } }); }
  assert.ok(sums > 2000, 'only ' + sums);
});
test('Help uses the question\'s own numbers, and never says the answer itself', () => {
  for (const q of every()) { const said = q.help.map((s) => s.say + ' ' + s.sum).join(' '), nums = (q.text.match(/\d+/g) || []); assert.ok(nums.some((n) => new RegExp(`(^|\\D)${n}(\\D|$)`).test(said)) || q.id.startsWith('count'), q.text);
    const s = q.help[q.help.length - 1]; assert.ok(!new RegExp(`= ${q.right}\\b`).test([s.sum, ...(s.says || [])].join(' ')) || q.right < 10 && s.pic.type === 'board', q.text + ' ' + JSON.stringify(s.says)); }
});
test('a worked sum is Mathwood\'s own, and each of its steps is said as it is shown', () => {
  let n = 0; for (const q of every()) for (const s of q.help) if (s.pic.type === 'board') { n++; const W = workOf(s.pic.sum); assert.equal(s.parts, W.steps.length); assert.equal(s.says.length, W.steps.length); if (s.last) assert.match(s.says[s.says.length - 1], /\?$/); const got = val(`${s.pic.sum.a} ${{ mul: '*', div: '/', add: '+', sub: '-' }[s.pic.sum.op]} ${s.pic.sum.b}`); assert.ok(Number.isInteger(got)); if (s.last) assert.equal(got, q.right); } assert.ok(n > 500);
});
test('every letter of every question, Help and "why" has been drawn', () => {
  const seen = new Set(); for (const q of every()) for (const t of [q.title, q.text, ...q.whys.filter(Boolean), ...q.help.flatMap((s) => [s.say, s.sum, ...(s.says || [])])]) for (const c of t) seen.add(c); for (const c of seen) assert.ok(has(c), 'no "' + c + '"');
});
test('the words read well: no "1 rows", no two numbers with only a full stop between them, no number parted from its unit', () => {
  for (const q of every()) for (const t of [q.text, ...q.whys.filter(Boolean), ...q.help.flatMap((s) => [s.say, s.sum, ...(s.says || [])])]) { assert.doesNotMatch(t, /(^|[^\d\/])1 (rows|blocks|berries|bushes|chops|parts|layers|baskets|inches|squares)\b/, t); assert.doesNotMatch(t, /\d\. \d/, t); }
  for (const w of [150, 190, 230, 290]) for (const q of every()) for (const t of [...q.lines, ...q.help.map((s) => s.say)]) { const L = flow(t, 12.5, w); assert.equal(L.join(' '), t); for (const l of L) { assert.ok(widthOf(l, 12.5) <= w, l); assert.doesNotMatch(l, /^(ft|lb|in|\d+\/\d+)\b(?! )/, t); } if (L.length > 1) assert.ok(L.at(-1).length > 4, t); }
});
test('no line of Help is wider than its box', () => { for (const q of every()) for (const s of q.help) { assert.ok(widthOf(s.sum, 13.5) < 306, s.sum); for (const t of s.says || []) for (const w of wrap(t, 10.5, 190)) assert.ok(widthOf(w, 10.5) < 200, t); assert.ok(wrap(s.say, 10.8, 290).length <= 3, s.say); } });

// ── the ladders on the engine ──
test('each ladder climbs: every step on a real strand, inside what the engine can measure, harder than the one before', () => {
  for (const k of KINDS) { const L = PLACE_OF[k].levels; assert.ok(L.length >= 3 && new Set(L.map((l) => l.id)).size === L.length); L.forEach((l, i) => { assert.ok(STRAND_IDS.includes(l.strand), l.strand); assert.ok(l.grade >= 0 && l.grade <= maxOf(l.strand), `${k} ${l.id} ${l.strand} ${l.grade}`); if (i) assert.ok(l.grade > L[i - 1].grade, l.id); for (const a of l.also) assert.ok(STRAND_IDS.includes(a.strand) && a.grade <= maxOf(a.strand)); }); }
  assert.equal(PLACE_OF.tree.levels.find((l) => l.id === 'radius').strand, 'geo');
});
test('the other two games never see these places: only this file adds them', () => {
  assert.ok(!BEFORE.some((id) => id.startsWith('island-'))); assert.equal(PLACES.filter((p) => p.id.startsWith('island-')).length, KINDS.length); assert.ok(!Object.keys(MAPS).some((m) => /island|gather/.test(m)));
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === 'node_modules' ? [] : e.isDirectory() ? walk(new URL(e.name + '/', d)) : /\.(js|html)$/.test(e.name) ? [new URL(e.name, d)] : []));
  for (const dir of ['../../../mathwood-valley/src/', '../../../pi-nebula/src/']) for (const f of walk(new URL(dir, import.meta.url))) if (!f.href.endsWith('/math/gathering.js')) assert.ok(!/gathering\.js/.test(readFileSync(f, 'utf8')), f.href);
});
const kid = (start, o = {}) => fix({ name: 'x', start, skill: {}, levels: {}, ...o });
// answers n questions as a child who can do what is at `can` on the guide and under it, and slips now and then
const play = (p, kind, can, n, seed) => { const rand = seeded(seed), at = []; let now = 1.8e12; for (let i = 0; i < n; i++) { now += 60000; const q = deal(p, kind, { rand, now }), g = PLACE_OF[kind].levels[q.step - 1].grade, chance = 1 / (1 + Math.exp((g - can) / 5)) * 0.96, right = rand() < chance; answer(p, q, q.answers.findIndex((v) => (v === q.right) === right), { ms: 9000, now }); at.push(q.step); } return at; };
test('the engine finds the step for the child in front of it, and moves it up and down', () => {
  for (const kind of ['tree', 'stone', 'berries']) { const L = PLACE_OF[kind].levels, mean = (can, start) => { let s = 0; for (let k = 1; k <= 5; k++) s += play(kid(start), kind, can, 60, 97 * k).slice(-20).reduce((a, b) => a + b, 0) / 20; return s / 5; };
    const low = mean(12, 'easy'), mid = mean(40, 'medium'), high = mean(80, 'hard'); assert.ok(low < mid && mid < high, [kind, low, mid, high].join(' ')); assert.ok(L[Math.round(low) - 1].grade <= 24, kind + ' ' + low); assert.ok(L[Math.round(mid) - 1].grade >= 22 && L[Math.round(mid) - 1].grade <= 52, kind + ' ' + mid); assert.ok(high > L.length - 3.5, kind + ' ' + high); }
  const p = kid('medium'); setLevelAt(p, 'island-tree', 'radius'); const s0 = stateOf(p, 'island-tree').id; for (let i = 0; i < 14; i++) { const q = deal(p, 'tree', { seed: i }); answer(p, q, q.answers.findIndex((v) => v !== q.right)); } const down = PLACE_OF.tree.levels.findIndex((l) => l.id === stateOf(p, 'island-tree').id); assert.ok(down < PLACE_OF.tree.levels.findIndex((l) => l.id === s0), 'wrong answers bring it down');
});
test('the first question of a step is the one it was written with; after it, never the same one twice running', () => {
  const p = kid('medium'); setLevelAt(p, 'island-tree', 'radius'); const L = stateOf(p, 'island-tree').id, own = OWN.find((o) => o[1] === L); const q = deal(p, 'tree', { seed: 5 }); if (own) assert.equal(q.text, own[2]); let last = q.key; answer(p, q, q.answers.indexOf(q.right));
  for (let i = 0; i < 200; i++) { const r = deal(p, 'tree', { seed: i }); assert.notEqual(r.key, last); last = r.key; }
});
test('an answer is recorded as the other games record theirs: the first pick, in the ladder and in its kinds of math; Help costs nothing', () => {
  const p = kid('medium'), q = deal(p, 'tree', { seed: 1 }), L = PLACE_OF.tree.levels[q.step - 1], bad = q.answers.findIndex((v) => v !== q.right), n0 = p.skill.strands[L.strand]?.n || 0;
  const a = answer(p, q, bad, { ms: 8000 }); assert.deepEqual([a.right, a.first], [false, true]); assert.ok(a.why); const h = stateOf(p, 'island-tree').h.length, n1 = p.skill.strands[L.strand].n; assert.ok(n1 > n0); assert.equal(h, 1);
  const b = answer(p, q, q.answers.indexOf(q.right), {}); assert.deepEqual([b.right, b.first], [true, false]); assert.equal(stateOf(p, 'island-tree').h.length, 1); assert.equal(p.skill.strands[L.strand].n, n1); assert.equal(answer(p, q, 0), null, 'done is done');
  const now = 1.8e12, A = kid('medium'), B = kid('medium'), qa = deal(A, 'tree', { seed: 4, now }), qb = deal(B, 'tree', { seed: 4, now });   // (both meet the place at the same moment: the clock's own would differ by a millisecond now and then) answer(A, qa, qa.answers.indexOf(qa.right), { now }); answer(B, qb, qb.answers.indexOf(qb.right), { helped: true, ms: 90000, now }); assert.deepEqual(A.skill, B.skill); assert.deepEqual(A.levels, B.levels);
});
test('a player saved by shared/players.js keeps their levels, and an older one without any gets them', () => {
  const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; }, removeItem: (k) => { delete box[k]; } };
  const store = makeStore({ key: 'test.gathering', version: 1, fix }); let all1 = store.load(); const made = store.make ? store.make('Ada', { start: 'easy' }) : null; const p = made && made.player ? made.player : made || fix({ name: 'Ada' }); const q = deal(p, 'stone', { seed: 2 }); answer(p, q, q.answers.indexOf(q.right)); const again = fix(JSON.parse(JSON.stringify(p))); assert.equal(stateOf(again, 'island-stone').id, stateOf(p, 'island-stone').id); assert.equal(stateOf(again, 'island-stone').h.length, 1); assert.ok(fix({ name: 'old' }).skill); delete globalThis.localStorage; assert.ok(all1 !== undefined);
});
test('the lab\'s pretend child climbs its ladder where it can be seen: the step shown is the step asked', async () => {
  const { makeAsks } = await import('../questions.js'); const S = makeAsks({}); S.fresh('easy'); assert.equal(S.where('stone').step, 0);
  for (let i = 0; i < 4; i++) S.pretend('stone', true); const a = S.where('stone'); assert.ok(a.step >= 1 && a.of === 13); assert.equal(S.next('stone').step, S.where('stone').step);
  for (let i = 0; i < 60; i++) S.pretend('stone', true); const b = S.where('stone'); assert.ok(b.step > a.step, 'right answers climb'); for (let i = 0; i < 30; i++) S.pretend('stone', false); assert.ok(S.where('stone').step < b.step, 'wrong ones come down'); assert.equal(S.where('tree').step, 0);
});
test('the numbers come from the level and the seed alone: the same seed, the same question', () => { const a = deal(kid('medium'), 'berries', { seed: 9 }), b = deal(kid('medium'), 'berries', { seed: 9 }); assert.equal(a.text, b.text); assert.deepEqual(a.answers, b.answers); });

// ── the pictures ── (drawn on a sheet that only notes where the pen goes)
const pen = () => { const at = []; let k = [1, 0, 0, 0]; const kept = []; const go = (x, y) => { assert.ok(Number.isFinite(x) && Number.isFinite(y), 'the pen went nowhere'); if (!k[3]) at.push([x * k[0] + k[1], y + k[2]]); }; return new Proxy({ at, globalAlpha: 1, moveTo: go, lineTo: go, rect: (x, y, w, h) => { go(x, y); go(x + w, y + h); }, arc: (x, y, r) => { go(x, y - r); go(x, y + r); }, save: () => kept.push([...k]), restore: () => { k = kept.pop(); }, translate: (x, y) => { k = [k[0], k[1] + x * k[0], k[2] + y, k[3]]; }, scale: (x) => { k = [k[0] * x, k[1], k[2], k[3]]; }, clip: () => { k[3] = 1; }, stroke: (p) => { if (p && p.p) for (const q of p.p) go(...q); } }, { get: (o, n) => (n in o ? o[n] : () => {}), set: (o, n, v) => { o[n] = v; return true; } }); };
test('every picture of every question and every step of its Help stays in its box', () => {
  const out = {}; for (const q of every()) { const look = (p, w, h, k, what) => { const g = pen(); drawPic(g, p, 0, 0, w, h, k); for (const [x, y] of g.at) { const off = Math.max(-x, x - w, -y, y - h); if (off > 9) { const key = `${q.kind} ${q.id} ${what} ${p.type}`; if (!(out[key]?.[0] > off)) out[key] = [Math.round(off), q.text]; } } };
    const box = isWide(q.pic) ? [324, 78] : ['slab', 'cubes'].includes(q.pic.type) ? [142, 104] : [106, 100]; look(q.pic, ...box, null, 'card'); for (const s of q.help) for (const k of new Set([1, s.parts])) look(s.pic, 320, heightOf(s.pic), k, 'help'); }
  assert.deepEqual(out, {});
});
