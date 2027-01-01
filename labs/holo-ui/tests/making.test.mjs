// What the first tools are made of (recipes.js) and the draft ladder of making questions (making.js, makepics.js): node --test labs/holo-ui/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, ORDER, HANDY, store, count, weight, bestTool } from '../logic.js?v=9';
import { SETS, NEW, units, total, lack, canMake, there, takeOut, giveBack } from '../recipes.js?v=7';
import { has, wrap, widthOf } from '../type.js?v=4';
import { STRAND_IDS, maxOf } from '../../../mathwood-valley/src/math/skill.js';
import { seeded, workOf } from '../../../mathwood-valley/src/math/longwork.js';
import { PLACES } from '../../../mathwood-valley/src/levels/places.js';
globalThis.Path2D = class { constructor() { this.p = []; } moveTo(x, y) { this.p.push([x, y]); } lineTo(x, y) { this.p.push([x, y]); } };
const { LADDER, STEPS, recipe, all, fits, build, make } = await import('../making.js?v=10');
await import('../makepics.js?v=11');
const { drawPic, heightOf, isWide, flow } = await import('../askpics.js?v=6');

// ── what a thing is made of ──
test('every part and everything made is a thing of the lab: a name, a weight, a place on the bar, a letter for each letter', () => {
  for (const S of Object.values(SETS)) { assert.ok(S.of[S.first], S.name); for (const [id, of] of Object.entries(S.of)) { assert.ok(ITEMS[id], id); for (const [p, n] of of) { assert.ok(ITEMS[p], p); assert.ok(Number.isInteger(n) && n > 0); } assert.equal(new Set(of.map((q) => q[0])).size, of.length, 'a part listed twice'); } }
  for (const id in NEW) { assert.ok(ORDER.includes(id)); assert.equal(HANDY.includes(id), !!ITEMS[id].tool); for (const c of ITEMS[id].name + ITEMS[id].does) assert.ok(has(c), c); } assert.equal(new Set(ORDER).size, ORDER.length);
});
test('what can be made follows from what is carried: missing parts are counted, taken out one by one, and given back whole', () => {
  const R = SETS.C.of.vineaxe, s = store(100, 12, [['stone', 3], ['vine', 1]]); assert.equal(total(R), 4); assert.deepEqual(units(R), ['stone', 'stick', 'vine', 'vine']);
  assert.deepEqual(lack(s, R).map((q) => q.more), [0, 1, 1]); assert.ok(!canMake(s, R)); assert.deepEqual(there(s, R), [true, false, true, false]);
  giveBack(s, ['stick', 'vine']); assert.ok(canMake(s, R)); const w = weight(s); for (const id of units(R)) assert.ok(takeOut(s, id)); assert.equal(takeOut(s, 'stick'), false); assert.equal(count(s, 'stone'), 2); giveBack(s, units(R)); assert.equal(weight(s), w);
});
test('nothing is made heavier than what went into it, and the first axe is an axe to the lab', () => {
  for (const S of Object.values(SETS)) for (const [id, of] of Object.entries(S.of)) assert.ok(ITEMS[id].lb <= of.reduce((a, [p, n]) => a + n * ITEMS[p].lb, 0) + 1e-9, id);
  for (const id of ['wedgeaxe', 'vineaxe']) assert.equal(bestTool(store(100, 12, [[id, 1]]), 'axe'), id); assert.equal(bestTool(store(100, 12, [['handaxe', 1]]), 'axe'), null, 'a sharp stone fells no tree');
});

// ── the ladder ──
const step = (id) => LADDER.findIndex((l) => l.id === id) + 1;
const PAIRS = Object.entries(SETS).flatMap(([k, S]) => Object.keys(S.of).map((id) => [k + ' ' + id, ...recipe(k, id)]));
const every = function* () { for (const [what, R, P] of PAIRS) for (let s = 1; s <= STEPS; s++) for (const n of all(s, R, P)) yield [build(s, n, R, P, () => 0.4), R, P, what]; };
const val = (t) => Function('"use strict"; return (' + t.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-') + ')')();
test('the ladder climbs, on real strands, and the axe of sets A and C can be asked every step of it', () => {
  LADDER.forEach((l, i) => { assert.ok(STRAND_IDS.includes(l.strand) && l.grade <= maxOf(l.strand), l.id); if (i) assert.ok(l.grade > LADDER[i - 1].grade, l.id); for (const [s, g] of l.also) assert.ok(STRAND_IDS.includes(s) && g <= maxOf(s)); }); assert.equal(new Set(LADDER.map((l) => l.id)).size, STEPS);
  const [R, P] = recipe('C', 'vineaxe'); for (let s = 1; s <= STEPS; s++) assert.ok(fits(s, R, P), LADDER[s - 1].id); for (const [what, r, p] of PAIRS) assert.ok(fits(1, r, p), what);
  assert.ok(!PLACES.some((p) => /mak/i.test(p.id)), 'a draft joins no place');
});
test('four different answers, one of them right, the right one moving about; whole numbers and no nought', () => {
  let n = 0; for (const [q, , , what] of every()) { n++; assert.equal(q.answers.length, 4); assert.equal(new Set(q.answers).size, 4, q.text); assert.ok(q.answers.includes(q.right)); assert.ok(q.answers.every((v) => Number.isInteger(v) && v > 0), q.text); assert.ok(!/NaN|undefined|null|\b0\b|\d\.\d/.test(q.text), what + ': ' + q.text); assert.equal(q.lines.length, 2); } assert.ok(n > 200, String(n));
  const [R, P] = recipe('C', 'vineaxe'); for (let s = 1; s <= STEPS; s++) { const at = new Set(), rand = seeded(s * 7); for (let i = 0; i < 60; i++) { const q = make(s, R, P, { rand }); at.add(q.answers.indexOf(q.right)); assert.equal(q.step, s); } assert.equal(at.size, 4, LADDER[s - 1].id); }
});
test('what a question says of a thing is its recipe, as it stands on the screen', () => {
  for (const [q, R, P] of every()) { const t = q.text; for (const [T, w] of [[R, { handaxe: 'sharp stone', wedgeaxe: 'axe', vineaxe: 'axe', spear: 'spear' }[R.id]]]) { const said = new RegExp(`^An? ${w} takes ([^.]*)`).exec(t); if (!said) continue; const parts = said[1]; let k = 0; for (const [id, n] of T.of) { const one = { stone: 'stone', stick: 'stick', vine: 'vine', handaxe: 'sharp stone' }[id], m = new RegExp(`(\\d+) ${one}s?\\b`).exec(parts); if (m) { k++; assert.equal(+m[1], n, t); } } const m = /^(\d+) parts/.exec(parts); if (m) { k++; assert.equal(+m[1], total(T.of), t); } assert.ok(k > 0 || /one stone to shape/.test(parts), t); }
    if (P) { const m = / a spear takes (\d+)/.exec(t); if (m) assert.ok(P.of.some(([, n]) => n === +m[1]), t); } const f = /1\/(\d+) of/.exec(t); if (f) assert.equal(+f[1], total(R.of)); }
});
test('the answers are right, worked out another way', () => {
  const [R, P] = recipe('C', 'vineaxe'), at = (id, n) => build(step(id), n, R, P).right; assert.equal(at('parts', {}), 4); assert.equal(at('parts', { i: 0, j: 1 }), 2, 'the stone and the stick'); assert.equal(at('parts', { i: 1, j: 2 }), 3, 'the stick and the vines'); assert.equal(at('left', { k: 2 }), 2); assert.equal(at('batch', { n: 3 }), 6); assert.equal(at('all', { n: 5 }), 20); assert.equal(at('share', { v: 12 }), 6); assert.equal(at('oneIn', { n: 24 }), 6); assert.equal(at('both', { x: 4, y: 3 }), 17); assert.equal(at('ratio', { n: 28 }), 14); assert.equal(at('back', { v: 18 }), 36); assert.equal(at('mixed', { n: 8, s: 3 }), 3);
  for (const [what, r, p] of PAIRS) for (const n of all(step('least'), r, p)) { const pile = store(1e6, 12, r.of.map(([id], i) => [id, n.pile[i]])); let k = 0; while (canMake(pile, r.of)) { for (const id of units(r.of)) takeOut(pile, id); k++; } assert.equal(build(step('least'), n, r, p).right, k, what); }
  // (what is still missing: with it there are just enough; what is left over: too few for one more)
  for (const [what, r, p] of PAIRS) { const per = Math.max(...r.of.map((q) => q[1])); for (const n of all(step('short'), r, p)) { const right = build(step('short'), n, r, p).right; assert.equal((n.h + right) / per, n.n, what); assert.ok(n.h % per, 'what is there is no whole number of them'); } for (const n of all(step('over'), r, p)) { const v = +/You have (\d+)/.exec(build(step('over'), n, r, p).text)[1]; assert.equal(build(step('over'), n, r, p).right, Math.floor(v / per), what); assert.ok(v % per > 0); } }
  for (const n of all(step('mixed'), R, P)) { let found = []; for (let s = 0; s <= n.n; s++) if ((n.n - s) * 2 + s * 3 === (n.n - n.s) * 2 + n.s * 3) found.push(s); assert.deepEqual(found, [n.s]); }
});
test('every wrong answer says what was done to get it, short enough for its place on the card', () => {
  for (const [q] of every()) q.answers.forEach((v, i) => { if (v === q.right) assert.equal(q.whys[i], null); else { assert.ok(q.whys[i], q.text + ' ' + v); assert.ok(wrap(q.whys[i], 10.8, 214).length <= 2 || wrap(q.whys[i], 9.6, 216).length <= 3, q.whys[i]); } });
});
test('Help is right: each sum true, the last one left open and worth the right answer, and nothing in it says that answer', () => {
  let sums = 0; for (const [q] of every()) q.help.forEach((s, i) => { const last = i === q.help.length - 1; assert.equal(!!s.last, last, q.text + ' ' + s.sum); assert.ok(s.say && s.sum && s.pic && s.parts >= 1, q.text); const m = /^(.*?[+×÷−].*?) = (\?|\d+)(.*)$/.exec(s.sum); if (!m) { assert.ok(!last, s.sum); return; } sums++; if (last) { assert.equal(m[2], '?'); assert.equal(val(m[1]), q.right, q.text + ' | ' + s.sum); assert.ok(!(s.says || []).some((t) => new RegExp(`= ${q.right}\\b`).test(t)) || q.right < 10, q.text); } else assert.equal(val(m[1]), +m[2], s.sum); if (s.pic.type === 'board') assert.equal(s.says.length, workOf(s.pic.sum).steps.length); }); assert.ok(sums > 300, String(sums));
});
test('the words read well, every letter has been drawn, and every line fits its box', () => {
  for (const [q] of every()) { for (const t of [q.title, q.text, ...q.whys.filter(Boolean), ...q.help.flatMap((s) => [s.say, s.sum, ...(s.says || [])])]) { for (const c of t) assert.ok(has(c), 'no "' + c + '" in ' + t); assert.doesNotMatch(t, /(^|[^\d\/])1 (stones|sticks|vines|parts|axes|spears|sharp stones)\b/, t); assert.doesNotMatch(t, /\ba [aeiou]|\ban [^aeiou]/, t); assert.doesNotMatch(t, /\d\. \d/, t); }
    for (const s of q.help) { assert.ok(widthOf(s.sum, 13.5) < 306, s.sum); assert.ok(wrap(s.say, 10.8, 290).length <= 3, s.say); } assert.ok(flow(q.lines[0], 12.5, 324).length <= 4 && flow(q.lines[1], 13.3, 324).length <= 4, q.text); }
});
const pen = () => { const at = []; let k = [1, 0, 0]; const kept = []; const go = (x, y) => { assert.ok(Number.isFinite(x) && Number.isFinite(y), 'the pen went nowhere'); at.push([x * k[0] + k[1], y + k[2]]); }; return new Proxy({ at, globalAlpha: 1, moveTo: go, lineTo: go, rect: (x, y, w, h) => { go(x, y); go(x + w, y + h); }, arc: (x, y, r) => { go(x, y - r); go(x, y + r); }, save: () => kept.push([...k]), restore: () => { k = kept.pop(); }, translate: (x, y) => { k = [k[0], k[1] + x * k[0], k[2] + y]; }, scale: (x) => { k = [k[0] * x, k[1], k[2]]; }, stroke: (p) => { if (p && p.p) for (const q of p.p) go(...q); } }, { get: (o, n) => (n in o ? o[n] : () => {}), set: (o, n, v) => { o[n] = v; return true; } }); };
test('every picture of every question and every step of its Help stays in its box', () => {
  const out = {}; for (const [q, , , what] of every()) { const look = (p, w, h, k, where) => { const g = pen(); drawPic(g, p, 0, 0, w, h, k); assert.ok(g.at.length, 'an empty picture'); for (const [x, y] of g.at) { const off = Math.max(-x, x - w, -y, y - h); if (off > 9) { const key = `${what} ${q.id} ${where} ${p.type}`; if (!(out[key]?.[0] > off)) out[key] = [Math.round(off), q.text]; } } }; assert.ok(isWide(q.pic)); look(q.pic, 324, 78, null, 'card'); for (const s of q.help) for (const k of new Set([1, s.parts])) look(s.pic, 320, heightOf(s.pic), k, 'help'); }
  assert.deepEqual(out, {});
});
