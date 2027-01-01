// THE POWER SUMS: what is made, what is used, what goes off when it is too little and what comes back; and the board's questions, every one with the numbers of the board it is asked at.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBudget, ask, alike, needs, shown, shortOf, FULL, wound, ran, dark } from '../src/powersum.js';
import { BUILDINGS, LAB, ELECTRIC, RECIPES } from '../src/rules_things.js';
import { POWER } from '../src/rules_power.js';

const set = (made = {}, use = {}, on = []) => { const B = makeBudget(); for (const [id, n] of Object.entries(made)) B.makes(id, { name: { crank: 'Hand crank', wheel: 'Water wheel', goodwheel: 'Sawn water wheel', solar: 'Solar panel' }[id.replace(/\d+$/, '')], kind: id.replace(/\d+$/, ''), makes: n }); for (const [id, n] of Object.entries(use)) B.uses(id, { name: LAB[id]?.name || id, uses: n }); for (const id of on) assert.ok(B.want(id), id + ' did not go on'); return B; };
const LABS = Object.fromEntries(Object.entries(LAB).map(([k, v]) => [k, v.uses]));

test('what fits goes on, what does not says how much is missing and is left alone', () => {
  const B = set({ wheel: 4 }, LABS); assert.equal(B.left, 4); assert.ok(B.want('fabricator')); assert.equal(B.left, 1); assert.equal(B.why('message'), 19); assert.equal(B.want('message'), false); assert.ok(!B.wants('message')); assert.equal(needs(B.why('message')), 'Needs 19 more');
  assert.ok(B.want('lamps')); assert.equal(B.left, 0); assert.equal(B.why('radio'), 1); assert.equal(B.want('fabricator', false), true); assert.equal(B.left, 3); assert.ok(!B.on('fabricator'));
  assert.equal(B.why('nothing at all'), 'none'); assert.equal(B.want('nothing at all'), false);
});
// (2026-12-27: twenty made, the lights and the desk on, and the board said "Needs 2 more" while the radio desk itself would have sent the message)
test('a message goes when the base MAKES enough, whatever else is on; everything else must fit beside what is on', () => {
  const D = { ...LABS, message: LABS.message }, B = set({ wheel: 4, wheel2: 4, wheel3: 4, wheel4: 4 }, D, ['lamps', 'radio']); B.uses('message', { name: 'Wormhole: a message', uses: 20, desk: true }); assert.equal(shortOf(B, 'message'), 4); B.makes('wheel5', { kind: 'wheel', name: 'Water wheel', makes: 4 }); assert.equal(B.left, 18); assert.equal(shortOf(B, 'message'), 0);
  B.uses('home', { name: 'Wormhole: the way home', uses: 50, desk: true }); assert.equal(shortOf(B, 'home'), 30); B.uses('turret', { name: 'Sonic turret', uses: 19 }); assert.equal(shortOf(B, 'turret'), 1); assert.equal(shortOf(B, 'lamps'), 0, 'it is on'); assert.equal(shortOf(B, 'nothing at all'), 0);
});
test('too little: one at a time, the last switched on first, and never more than it must', () => {
  const B = set({ wheel: 4, solar: 2, solar2: 2 }, { lamps: 1, fabricator: 3, incubator: 1, turret: 3 }, ['lamps', 'fabricator', 'incubator', 'turret']); assert.equal(B.left, 0); assert.equal(B.step(), null);
  B.makes('solar', { makes: 0 }); B.makes('solar2', { makes: 0 }); assert.deepEqual(B.step(), { id: 'turret', on: false }); assert.deepEqual(B.step(), { id: 'incubator', on: false }); assert.equal(B.step(), null); assert.ok(B.on('lamps') && B.on('fabricator')); assert.ok(B.wants('turret') && !B.on('turret'));
});
test('back again by itself, the first switched on first; what runs is never put out for it', () => {
  const B = set({ solar: 2, solar2: 2, crank: 1 }, { lamps: 1, fabricator: 3, alarm: 1 }, ['fabricator', 'lamps', 'alarm']); B.makes('solar', { makes: 0 }); B.makes('solar2', { makes: 0 });
  assert.deepEqual([B.step(), B.step(), B.step()], [{ id: 'alarm', on: false }, { id: 'lamps', on: false }, { id: 'fabricator', on: false }]);
  // (one is left of five: the fabricator does not fit in it, the lights do)
  assert.deepEqual(B.step(), { id: 'lamps', on: true }); assert.equal(B.step(), null); B.makes('solar', { makes: 2 }); assert.deepEqual(B.step(), { id: 'alarm', on: true }); assert.equal(B.step(), null); assert.equal(B.left, 1, 'the fabricator needs three and one is free: nothing is put out for it'); B.makes('solar2', { makes: 2 }); assert.deepEqual(B.step(), { id: 'fabricator', on: true }); assert.equal(B.left, 0);
});
test('never over what is made, whatever comes and goes', () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, B = makeBudget(); for (let i = 0; i < 12; i++) B.uses('u' + i, { name: 'u', uses: 1 + Math.floor(r() * 4) });
  for (let i = 0; i < 4000; i++) { const k = r(); if (k < 0.3) B.makes('m' + Math.floor(r() * 6), { name: 'm', kind: 'm', makes: Math.floor(r() * 7) }); else if (k < 0.7) B.want('u' + Math.floor(r() * 12), r() < 0.7); else if (k < 0.75) B.uses('u' + Math.floor(r() * 12), null); else if (k < 0.8) B.uses('u' + Math.floor(r() * 12), { name: 'u', uses: 1 + Math.floor(r() * 4) }); B.settle(); assert.ok(B.used <= B.made); assert.equal(B.left, B.made - B.used); for (const id of B.order) assert.ok(B.on(id) || B.users.get(id).uses > B.left, 'one waits that would fit'); }
});
test('saved: what was on is on again; at night, with the panels dark, what they carried waits for the sun', () => {
  const B = set({ solar: 2, solar2: 2, crank: 1 }, { lamps: 1, fabricator: 3 }, ['lamps', 'fabricator']), kept = JSON.parse(JSON.stringify(B.plain()));
  const C = set({ solar: 0, solar2: 0, crank: 1 }, { lamps: 1, fabricator: 3 }); C.load(kept); C.settle(); assert.ok(C.on('lamps')); assert.ok(C.wants('fabricator') && !C.on('fabricator')); C.makes('solar', { makes: 2 }); C.makes('solar2', { makes: 2 }); C.settle(); assert.ok(C.on('fabricator'));
  // (a building that comes after the save was read, as they do: in its old place in the order; and one that never comes is still in the next save)
  const D = makeBudget(); D.makes('wheel', { name: 'w', kind: 'wheel', makes: 3 }); D.load({ on: ['turret:4', 'lamps', 'gone:9'] }); D.uses('lamps', { name: 'l', uses: 1 }); D.settle(); assert.ok(D.on('lamps')); D.uses('turret:4', { name: 't', uses: 3 }); assert.deepEqual(D.order, ['turret:4', 'lamps']); D.settle(); assert.ok(D.on('lamps') && !D.on('turret:4')); assert.deepEqual(D.plain().on, ['turret:4', 'lamps', 'gone:9']);
  for (const bad of [null, undefined, {}, { on: 3 }, { on: [4, null] }]) { const E = makeBudget(); E.load(bad); assert.deepEqual(E.plain(), { on: [] }); }
});
test('alike ones together; older ones see watts', () => {
  const B = set({ wheel: 4, wheel2: 4, crank: 0 }); assert.deepEqual(alike(B.makers).map((g) => [g.kind, g.n, g.each, g.makes, g.all]), [['wheel', 2, 4, 8, 2], ['crank', 0, 0, 0, 1]]);
  assert.equal(shown(14, 20), '14'); assert.equal(shown(14, 30), '1,400'); assert.equal(needs(2, 40), 'Needs 200 more');
});

// ---- the questions ----
const BOARDS = [];
for (const m of [{ crank: 1 }, { wheel: 4 }, { wheel: 4, crank: 1 }, { wheel: 4, wheel2: 4 }, { wheel: 4, wheel2: 4, solar: 2 }, { goodwheel: 10, wheel: 4 }, { goodwheel: 10, goodwheel2: 10, wheel: 4, solar: 2, solar2: 2 }]) for (const on of [[], ['lamps'], ['lamps', 'fabricator'], ['lamps', 'fabricator', 'incubator', 'turret']]) { const B = set(m, { ...LABS, incubator: 1, turret: 3 }); if (on.every((id) => B.want(id))) BOARDS.push(B); }
const KINDS = ['free', 'needs', 'makes', 'left', 'then', 'all', 'groups', 'watts', 'more', 'wattsleft', 'part', 'toward', 'towatts'];
test('every question at every board: right, four whole answers, and a Help that ends at the question mark', () => {
  const had = new Set(); for (const B of BOARDS) for (const id of B.users.keys()) { if (B.why(id) != null) continue; const n = B.users.get(id).uses, W = POWER.watts;
    for (const kind of KINDS) { const q = ask(B, id, { kind }); if (!q) continue; had.add(kind); const say = JSON.stringify(q.lines);
      const real = { free: B.left, needs: n, makes: B.made, left: B.made - n, then: B.left - n, all: B.left - n, watts: n * W, wattsleft: (B.left - n) * W, part: B.left * W }[kind]; if (real != null) assert.equal(q.right, real, kind + say);
      assert.equal(q.answers.length, 4, say); assert.equal(new Set(q.answers).size, 4); assert.ok(q.answers.every((v) => Number.isInteger(v) && v >= 0), say + q.answers); const i = q.answers.indexOf(q.right); assert.ok(i >= 0); assert.equal(q.whys[i], null); q.whys.forEach((w, j) => j === i || assert.ok(w && w.length < 80, say + w));
      assert.ok(q.help.length >= 1 && q.help[q.help.length - 1].last && /\?$/.test(q.help[q.help.length - 1].sum), say); assert.ok(q.help.slice(0, -1).every((h) => !h.last)); assert.ok(q.lines.every((l) => l.length < 125), say + q.lines.map((l) => l.length)); assert.ok(q.pic.type); } }
  assert.deepEqual([...had].sort(), [...KINDS].sort());
});
test('the numbers of the board stand in the question, in plain words', () => {
  assert.deepEqual(ask(set({ wheel: 4 }, LABS), 'fabricator', { grade: 10 }).lines, ['The water wheel makes 4 power. The fabricator needs 3.', 'How much power is left?']);
  const two = set({ wheel: 4, wheel2: 4 }, LABS, ['lamps']); assert.equal(ask(two, 'fabricator', { kind: 'groups' }).right, 8); assert.deepEqual(ask(two, 'fabricator', { kind: 'more' }).lines, ['"Wormhole: a message" needs 20 power. You make 8. Each water wheel makes 4.', 'How many more water wheels do you need?']); assert.equal(ask(two, 'fabricator', { kind: 'more' }).right, 3);
  assert.match(ask(two, 'fabricator', { grade: 40 }).lines[0], /^You make 800 watts\. You are using 100 of them\. The fabricator needs 300 more\.$/);
  assert.match(ask(two, 'lamps', { kind: 'watts' }) ? '' : 'none', /none/); assert.match(ask(set({ wheel: 4 }, LABS), 'lamps', { grade: 10 }).lines[0], /The lab lights need 1/);
});
test('never twice the same in a day, and in the end none at all: then it is just the switch', () => {
  for (const grade of [0, 10, 20, 30, 40, 50]) { const B = set({ wheel: 4, wheel2: 4, solar: 2 }, LABS, ['lamps']), seen = new Set(), texts = []; for (let i = 0; i < 12; i++) { const q = ask(B, 'fabricator', { grade, seen }); if (!q) break; texts.push(q.text); } assert.ok(texts.length > 0 && texts.length < 8, `${grade}: ${texts.length}`); assert.equal(new Set(texts).size, texts.length); assert.equal(ask(B, 'fabricator', { grade, seen }), null); }
});
test('no harder than the child\'s step', () => {
  const B = set({ goodwheel: 10, wheel: 4, solar: 2 }, LABS, ['lamps', 'fabricator']); for (const [grade, never] of [[0, /watts|Each|in use/], [10, /watts|Each/], [20, /watts/], [30, /\d\/\d/], [40, /\d\/\d/]]) { const seen = new Set(); for (let q; (q = ask(B, 'radio', { grade, seen }));) assert.doesNotMatch(q.text, never, grade + ': ' + q.text); }
});
test('the table: the lab can be brought to life with the crank and the wheels in it', () => {
  assert.ok(BUILDINGS.crank.makes >= LAB.lamps.uses, 'the crank carries the lights'); assert.ok(BUILDINGS.wheel.makes >= LAB.fabricator.uses, 'one wheel carries the fabricator'); assert.ok(ELECTRIC > 0); for (const b of Object.values(BUILDINGS)) for (const k of ['makes', 'uses']) assert.ok(b[k] == null || (Number.isInteger(b[k]) && b[k] > 0));
});
test('the crank runs down and stops at nothing, and is never wound over full', () => {
  assert.equal(FULL, POWER.crank.minutes * 60); let s = wound(undefined, 40); assert.equal(s, 40); assert.equal(wound(s, 1e6), FULL); s = ran(s, 39.5); assert.equal(s, 0.5); assert.equal(ran(s, 3), 0); assert.equal(ran(undefined, 1), 0);
  let n = 0; for (s = FULL; s > 0; s = ran(s, 1)) n++; assert.equal(n, FULL); for (s = 0, n = 0; s < FULL; s = wound(s, FULL / POWER.crank.wind)) n++; assert.equal(n, POWER.crank.wind);
});
test('the lab lights the ground round it by night and in a storm, and not by day', () => {
  for (const h of [9, 12, 15]) assert.equal(dark(h), 0, h + ' o\'clock'); for (const h of [0, 3, 19.5, 23]) assert.equal(dark(h), 1, h + ' o\'clock'); assert.ok(dark(6) > 0.3 && dark(6) < 0.9); assert.ok(dark(12, 0) > 0.5); assert.equal(dark(12, 1), 0);
});
test('from small to big: the crank comes first, out of what lies about and the workbench, then the wheel, then the panels', () => {
  const logs = (of) => (of.wood || 0) + (of.board || 0) / RECIPES.find((r) => r.id === 'board').gives, melted = (of) => Object.keys(of).some((id) => RECIPES.find((r) => r.id === id)?.at === 'smelter'), { crank, wheel, solar } = BUILDINGS;
  assert.ok(!melted(crank.of) && !melted(wheel.of), 'no metal in either'); assert.ok(logs(crank.of) < logs(wheel.of) && crank.of.rope < wheel.of.rope, 'the crank is the smaller job'); assert.equal(crank.after, 'bench'); assert.ok(melted(RECIPES.find((r) => r.id === 'solar').of) && solar.after === 'fabricator');
});
