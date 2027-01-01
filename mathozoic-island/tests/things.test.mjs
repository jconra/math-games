// The upgrade tree (rules_things.js) walked from empty hands to the way home, and the systems' list (systems.js): node --test mathozoic-island/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOODS, FROM, RECIPES, BUILDINGS, FENCES, LAB, WORTH } from '../src/rules_things.js';
import { ITEMS } from '../src/goods.js?v=12';
import { ORDER, HANDY, bestTool, store } from '../../labs/holo-ui/logic.js?v=9';
import { LIST, makeSystems } from '../src/systems.js';

const lb = (of) => Object.entries(of).reduce((a, [id, n]) => a + ITEMS[id].lb * n, 0);
test('every thing named is a thing the pack knows, and the new ones have their place along the bar and behind the keys', () => {
  for (const q of [...RECIPES, ...Object.values(BUILDINGS)]) for (const id of Object.keys(q.of)) assert.ok(ITEMS[id], id); for (const f of Object.values(FENCES)) for (const id of Object.keys(f)) assert.ok(ITEMS[id], id); for (const r of RECIPES) assert.ok(ITEMS[r.id], r.id);
  for (const id of Object.keys(GOODS)) { assert.ok(ORDER.includes(id), id + ' has no place along the bar'); if (GOODS[id].tool) assert.ok(HANDY.includes(id), id); } assert.equal(new Set(ORDER).size, ORDER.length); assert.equal(bestTool(store(100, 12, [['pick', 1], ['ironpick', 1]]), 'pick'), 'ironpick');
});
test('from empty hands everything can be reached, in the order of the machines', () => {
  const have = new Set(), stands = new Set(), can = (of) => Object.keys(of).every((id) => have.has(id)), tool = (t) => !t || [...have].some((id) => ITEMS[id].tool === t), order = [];
  for (let was = -1; was !== have.size + stands.size;) { was = have.size + stands.size; for (const [id, f] of Object.entries(FROM)) if (tool(f.tool)) have.add(id); for (const r of RECIPES) if (r.at === 'hand' || stands.has(r.at)) if (can(r.of) && (!r.burns || have.has(r.burns[0]))) have.add(r.id);
    for (const [id, b] of Object.entries(BUILDINGS)) if (!stands.has(id) && can(b.of) && (!b.after || stands.has(b.after))) { stands.add(id); order.push(id); } if (Object.entries(BUILDINGS).some(([id, b]) => stands.has(id) && b.makes >= 1)) if (Object.values(BUILDINGS).filter((b) => stands.has(b.name)).length >= 0 && stands.has('wheel')) stands.add('fabricator'); }
  for (const id of [...Object.keys(FROM), ...RECIPES.map((r) => r.id), ...Object.keys(GOODS)]) assert.ok(have.has(id), id + ' can never be had'); for (const id of Object.keys(BUILDINGS)) assert.ok(stands.has(id), id + ' can never be built'); assert.ok(order.indexOf('bench') < order.indexOf('crank'));
});
test('everything there is to gather or make is needed for something', () => {
  const used = new Set([...RECIPES, ...Object.values(BUILDINGS)].flatMap((q) => Object.keys(q.of))); for (const f of Object.values(FENCES)) for (const id of Object.keys(f)) used.add(id); for (const id of [...Object.keys(FROM), ...Object.keys(GOODS)]) assert.ok(used.has(id) || ITEMS[id].use || /arrow|round|dart|saddle|circsaw/.test(id), id + ' is of no use');
  // (an ore is only ever melted: it is as useful as its bar)
  for (const id of [...Object.keys(FROM).filter((k) => !['sulfur', 'berries', 'fig', 'meat', 'ore', 'copperore', 'fish', 'circsaw'].includes(k)), 'iron', 'copper', 'board', 'rope']) assert.ok([...RECIPES, ...Object.values(BUILDINGS), ...Object.values(FENCES).map((of) => ({ of }))].filter((q) => q.of[id]).length >= 2, id + ' is needed for one thing only');
});
test('weights add up: nothing weighs more made than its parts did, and a big stone is worth its three small ones', () => {
  for (const r of RECIPES) assert.ok(ITEMS[r.id].lb * r.gives <= lb(r.of) * 1.34 + 0.01, `${r.id}: ${ITEMS[r.id].lb * r.gives} lb out of ${lb(r.of)} lb`); assert.equal(ITEMS.rock.lb, WORTH.rock.stone * ITEMS.stone.lb);
});
test('the power there can be reaches the message and the way home, and the fabricator runs on the first wheel', () => {
  assert.ok(BUILDINGS.wheel.makes >= LAB.fabricator.uses + LAB.lamps.uses); assert.ok(LAB.message.uses <= 2 * BUILDINGS.goodwheel.makes); assert.ok(LAB.home.uses > LAB.message.uses);
});
test('the systems: each is handed its own part of the save, one that throws is left out loudly and keeps what it had, one nobody knows is kept', async () => {
  const said = [], was = console.error; console.error = (e) => said.push(String(e.message || e)); let steps = 0;
  const good = { make: async (G) => ({ step() { steps++; }, plain: () => ({ n: (G.had?.n || 0) + 1 }), get busy() { return false; } }) }, bad = { make: async () => ({ step() { throw new Error('no'); }, plain: () => ({ gone: 1 }) }) };
  const S = makeSystems({ had: { good: { n: 4 }, bad: { kept: 7 }, later: { x: 1 } }, oops: (t) => said.push(t) }, [['good', async () => good], ['bad', async () => bad], ['none', async () => { throw new Error('no file'); }]]);
  try { assert.deepEqual(S.plain(), { good: { n: 4 }, bad: { kept: 7 }, later: { x: 1 } }); await S.load(); assert.deepEqual(S.on, ['good', 'bad']); for (let i = 0; i < 4; i++) S.step(0.1); assert.equal(steps, 4); assert.deepEqual(S.on, ['good']); assert.equal(said.filter((t) => /stumbled/.test(t)).length, 1); assert.deepEqual(S.plain(), { good: { n: 5 }, bad: { kept: 7 }, later: { x: 1 } }); assert.equal(S.busy, false); assert.ok(said.some((t) => /"bad" stopped/.test(t)) && said.some((t) => /"none" stopped/.test(t))); } finally { console.error = was; }
});
// (2026-12-27: one bad frame in the fabricator's work, and every bench and crate was out of the game until the page was opened again)
test('a part that throws once says so and goes on; only one that goes on throwing is left out', async () => {
  const said = [], was = console.error; console.error = () => {}; let n = 0; const once = { make: async () => ({ step() { if (++n === 2) throw new Error('one frame'); } }) }, S = makeSystems({ oops: (t) => said.push(t) }, [['once', async () => once]]);
  try { await S.load(); for (let i = 0; i < 9; i++) S.step(0.1); assert.equal(n, 9); assert.deepEqual(S.on, ['once']); assert.deepEqual(said, ['"once" stumbled: one frame']); } finally { console.error = was; }
});
test('the view from above is wanted: every part puts away what it has open, says if there was something, and one that is somewhere else entirely says no', async () => {
  let page = true, home = false; const was = console.error; console.error = () => {};
  const desk = { make: async () => ({ aside() { const had = page; page = false; return had; }, get busy() { return page; }, get holds() { return home; } }) }, plain = { make: async () => ({ step() {} }) }, bad = { make: async () => ({ aside() { throw new Error('no'); } }) }, SOME = ['desk', 'plain'];
  const S = makeSystems({ oops() {} }, [['bad', async () => bad], ['desk', async () => desk], ['plain', async () => plain]]); assert.equal(S.aside(), false); assert.equal(S.holds, false);
  try { await S.load(); assert.equal(S.busy, true); assert.equal(S.aside(), true); assert.equal(S.busy, false); assert.equal(S.aside(), false); S.aside(); assert.deepEqual(S.on, SOME); assert.equal(S.holds, false); home = true; assert.equal(S.holds, true); } finally { console.error = was; }
});
test('a part whose own number has the name of something that is called (the partner\'s "above": who outranks whom) says so at once, and goes on', async () => {
  const said = [], was = console.error; console.error = (t) => said.push(String(t)); let steps = 0;
  try {
    const S = makeSystems({ oops() {} }, [['orders', async () => ({ make: async () => ({ above: 1, step() { steps++; } }) })], ['good', async () => ({ make: async () => ({ above() { steps += 10; }, plain: () => 3 }) })]]);
    await S.load(); assert.equal(said.length, 1); assert.match(said[0], /"orders" has a "above"/); S.above(0.1); S.step(0.1); assert.deepEqual(S.on, ['orders', 'good']); assert.equal(steps, 11); assert.equal(S.plain().good, 3); assert.equal(said.length, 1);
  } finally { console.error = was; }
});
test('the list of systems: each once, and the settings page last (Escape is everybody else\'s first)', () => {
  const names = LIST.map(([n]) => n); assert.equal(new Set(names).size, names.length, names.join(' ')); assert.equal(names.at(-1), 'settings', 'after a merge: move the line of the settings page to the end of LIST');
});
test('every thing that can lie in the pack has its colour in the bar of weight: one without it, and a saved game with it in the pack did not open', async () => {
  const { readFileSync } = await import('node:fs'), { ITEMS: ALL } = await import('../src/goods.js?v=12'), has = new Set(); for (const f of ['../../labs/holo-ui/inventory.js', '../../labs/holo-ui/things.js', '../src/goodslook.js']) { const m = /(?:SHADE = |assign\(SHADE, )\{([^}]*)\}/.exec(readFileSync(new URL(f, import.meta.url), 'utf8')); assert.ok(m, f); for (const [, id] of m[1].matchAll(/(\w+): '#[0-9a-f]{6}'/g)) has.add(id); }
  assert.deepEqual(Object.keys(ALL).filter((id) => !has.has(id)), []);
});
