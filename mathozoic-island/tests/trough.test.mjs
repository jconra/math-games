// The feeding trough (trough.js) with the island's own keeping of it behind (labs/dino/taming.js), and no page: no berry is ever lost: node --test mathozoic-island/tests/trough.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { joinTrough, inIt } from '../src/trough.js';
import { FARM } from '../src/rules_farm.js?v=1';
import { makeTaming } from '../../labs/dino/taming.js?v=10'; import { loadLand } from '../../labs/ecosystem-rt/island.js?v=34'; import { SPECIES } from '../../labs/ecosystem-rt/species.js?v=39';

const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url)));
// (a page: the pack, the island's part, one trough at a place; what flies is held here till `land` is called: a page shut before that never calls it)
function page({ berries = 0, meat = 0, saved = null } = {}) {
  const T = makeTaming({ L, SPECIES, nameOf: (a) => a.sp.name, saved, heightAt: () => 5, post() {}, bodyOf: () => null, mouth: { at: () => [0, 1, 0], out: () => 0, high: () => 1, to() {} } }), pack = { berries, meat }, air = []; let K = null, saves = 0;
  const S = { recs: new Map(), G: { isle: { tame: T.api } }, all: () => [], kind: (id, k) => { K = k; }, stores: { have: (g) => pack[g] || 0 }, spend(of) { const [g, n] = Object.entries(of)[0]; if (pack[g] < n) return null; pack[g] -= n; return [{ id: g, n, from: null }]; }, fly: (list, to, o) => air.push(o), saved: () => saves++, play() {} };
  joinTrough(S, { tall: 0.5 }); const b = { x: 20, z: 30, turn: 1, to: () => ({}) }, obj = { visible: true };
  return { T, S, get K() { return K; }, b, obj, pack, in: () => inIt(S.G.isle), stands: () => K.at(b, obj), press: () => K.use(b), land() { for (const o of air.splice(0)) o.done(); }, get saves() { return saves; }, sign: () => K.sign(b, {}).text, shut: () => ({ berries: pack.berries, saved: JSON.parse(JSON.stringify(T.saved())).tame || null }) };
}
test('opened again, what was left in the trough is still in it, however often', () => {
  let P = page({ berries: 40 }); P.stands(); P.press(); P.land(); assert.equal(P.in(), 40); for (let i = 0; i < 3; i++) { P = page(P.shut()); assert.equal(P.in(), 40, 'the save itself'); P.stands(); assert.equal(P.in(), 40, 'the building is drawn: its berries are gone'); assert.equal(P.T.api.foods().filter((f) => f.kind === 'trough').length, 1); } assert.equal(P.obj.visible, false);
});
test('taken away, what is in it comes back with it', () => {
  const P = page({ berries: 30 }); P.stands(); assert.deepEqual(P.K.empty(P.b), {}); P.press(); const back = P.K.empty(P.b); P.K.gone(P.b); assert.deepEqual(back, { berries: 30 }); assert.equal(P.in(), 0); assert.deepEqual(P.T.api.foods(), []);
});
test('the page shut while the berries are still in the air: they are in the trough, in the same step as they left the pack; landing adds none', () => {
  const P = page({ berries: 25 }); P.stands(); const was = P.saves; P.press(); assert.equal(P.pack.berries + P.in(), 25); assert.ok(P.saves > was, 'and it is saved'); const again = page(P.shut()); again.stands(); assert.equal(again.pack.berries + again.in(), 25); P.land(); assert.equal(P.in(), 25);
});
test('two presses one after the other pay once for each berry, and it never takes more than it holds', () => {
  const P = page({ berries: 90 }); P.stands(); assert.match(P.sign(), /^Fill it\nIt is empty/); P.press(); P.press(); P.press(); assert.equal(P.in(), FARM.trough); assert.equal(P.pack.berries, 90 - FARM.trough); P.land(); assert.equal(P.in(), FARM.trough); assert.equal(P.sign(), 'Trough\nIt is full'); P.T.api.fill(-10); assert.equal(P.sign(), 'Fill it\n50 in it'); const none = page(); none.stands(); assert.equal(none.sign(), 'Trough\nNeeds berries'); none.press(); assert.equal(none.in(), 0);
});
test('one trough only: a second is refused while the first is still light; and one the island does not have is never paid into, nor does it take the other one along', () => {
  const P = page({ berries: 200 }), light = { id: 'b1', kind: 'trough', built: false }; assert.equal(P.K.can({}, null), null); P.S.recs.set('b1', light); assert.equal(P.K.can({}, null), 'You have a trough'); assert.equal(P.K.can({}, 'b1'), null, 'the light itself may be moved'); light.built = true; assert.equal(P.K.can({}, null), 'You have a trough');
  P.stands(); P.press(); const other = { x: 25, z: 30, turn: 0, to: () => ({}) }, was = P.pack.berries; P.K.use(other); assert.equal(P.pack.berries, was, 'berries gone into a trough that is not there'); assert.deepEqual(P.K.empty(other), {}); P.K.gone(other); assert.equal(P.in(), 60, 'the other one went with it'); P.T.api.trough(null); for (let i = 0; i < 3; i++) P.K.use(P.b); assert.equal(P.pack.berries, was, 'paid for nothing, press after press');
});
test('filled between a bite and the picture of it: what was poured in is in it, less that bite, and so in the save', () => {
  const P = page({ berries: 200 }); P.stands(); P.T.api.fill(12); const id = P.T.api.foods()[0].id; P.T.told({ log: [{ n: 1, what: 'ate', id: 7, food: id, berries: 6, left: 6, tick: 10 }], mine: [], foods: [], lost: [] }, 10); P.press(); assert.equal(P.pack.berries, 152); assert.equal(P.in(), 60); P.T.before([], 10, 0.5); assert.equal(P.in(), 54); assert.equal(P.pack.berries + P.in() + 6, 200 + 12); const again = page(P.shut()); again.stands(); assert.equal(again.in(), 54);
});
test('meat goes in it beside the berries, for a hunter of yours; opened again both are there, and taken away both come back', () => {
  const P = page({ berries: 10, meat: 5 }); P.stands(); P.press(); assert.equal(P.in(), 10); assert.equal(P.sign(), 'Put in meat'); P.press(); assert.equal(P.pack.meat, 0); assert.equal(inIt(P.S.G.isle, 'meat'), 5); const Q = page(P.shut()); Q.stands(); assert.equal(Q.in(), 10); assert.equal(inIt(Q.S.G.isle, 'meat'), 5); assert.deepEqual(Q.K.empty(Q.b), { berries: 10, meat: 5 }); Q.K.gone(Q.b); assert.deepEqual(Q.T.api.foods(), []);
});
