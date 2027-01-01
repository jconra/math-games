// The question that goes with an order (src/ordersum.js): true to what they then do, one right answer, a true word on each wrong one, for every step of the child.
import test from 'node:test'; import assert from 'node:assert/strict';
import { askTrips, wanted } from '../src/ordersum.js?v=11'; import { ORDERS } from '../src/rules_orders.js?v=7';
const rand = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), ids = ['wood', 'stone', 'stick', 'berries', 'ore'];
test('how many are asked for: whole trips a small child can share out, never more than is needed by more than a trip, and any number for the biggest', () => {
  for (const id of ids) { const load = ORDERS.load[id], most = ORDERS.most[id]; for (const g of [0, 10, 20, 30, 40, 50]) for (const need of [0, 3, 12, 47, 120, 400]) { const w = wanted({ need, load, most }, g); assert.ok(Number.isInteger(w) && w > 0); const trips = Math.ceil(w / load); assert.ok(trips <= (g < 20 ? 2 : g < 30 ? 5 : g < 40 ? 10 : 12), `${id} ${g} ${need}: ${trips} trips`); if (g < 40) assert.equal(w % load, 0); if (need && g < 40) assert.ok(w <= Math.max(need + load, load * 2)); } }
});
test('every question has one right answer among four different ones, a word on each wrong one, and the answer is the number of trips they make', () => {
  const kinds = new Set(); for (const id of ids) for (const g of [0, 10, 20, 30, 40, 50]) for (let s = 1; s < 30; s++) { const load = ORDERS.load[id], need = (s * 13) % 130, want = wanted({ need, load, most: ORDERS.most[id] }, g), q = askTrips({ name: 'Sam', id, want, load }, { grade: g, rand: rand(s * 31 + g) }); kinds.add(q.id);
    assert.equal(q.answers.length, 4); assert.equal(new Set(q.answers).size, 4); assert.equal(q.answers.filter((a) => a === q.right).length, 1); q.answers.forEach((a, i) => { assert.ok(a > 0 && Number.isInteger(a)); assert.equal(q.whys[i] == null, a === q.right); }); assert.ok(q.help.length && q.help[q.help.length - 1].last && /\?/.test(q.help[q.help.length - 1].sum)); assert.ok(!q.lines.join(' ').includes('undefined'));
    const trips = Math.ceil(want / load), is = { count: load, two: load * 2, trips, over: trips, pounds: trips, last: want - (trips - 1) * load }[q.id]; assert.equal(q.right, is, q.id); if (q.id === 'trips') assert.equal(want % load, 0); }
  for (const k of ['count', 'two', 'trips', 'over', 'last', 'pounds']) assert.ok(kinds.has(k), k + ' never came');
});
test('the smallest child is never asked past twenty, and only to count', () => { for (const id of ids) { const load = ORDERS.load[id], q = askTrips({ name: 'Mara', id, want: load, load }, { grade: 0, rand: rand(3) }); assert.equal(q.id, 'count'); assert.ok(q.right <= 20); } });
