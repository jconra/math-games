// a wild animal inside when the wall closes: on the map while it is inside, said once, gone from the map when it is out
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeShutIn, words } from '../src/shutin.js?v=1';
import { free, about } from '../src/free.js?v=1';
import { readFileSync } from 'node:fs';
import { DEFENCE } from '../src/rules_defence.js?v=3';
const R = DEFENCE.shut;
function page() {
  const map = new Map(), said = []; const w = { L: [], may: true, heard: false, map, said }; const G = { isle: { minds: { list: () => w.L } }, may: () => w.may, of: { orders: { calls: (line, o) => { said.push([line, o.text]); return w.heard; } } }, sounds: { saying: null }, carry: { open: false, map: { mark: (id, q) => map.set(id, q), unmark: (id) => map.delete(id) } } };
  w.G = G; w.S = makeShutIn({ G }); w.run = (s) => { for (let i = 0; i < s * 10; i++) w.S.step(0.1); }; return w;
}
const one = (id, name, ph = 'shut') => ({ id, name, ph, x: 3, z: 4 });
test('it is on the map while it is inside, on its way out too, and not after; others with something in mind are not', () => {
  const w = page(); w.L = [one(7, 'Raptor'), one(9, 'Raptor', 'stalk')]; w.run(2); assert.deepEqual([...w.map.keys()], ['shut 7']); assert.equal(w.map.get('shut 7').name, 'Raptor shut in'); assert.equal(w.map.get('shut 7').quiet, true); assert.equal(w.map.get('shut 7').kind, 'tame'); w.L = [one(7, 'Raptor', 'out')]; w.run(2); assert.equal(w.map.size, 1); w.L = []; w.run(2); assert.equal(w.map.size, 0);
});
test('your partner says so once, after a while, not at once, and not while you are busy; again only for another, or when it is shut in anew', () => {
  const w = page(); w.L = [one(7, 'Raptor')]; w.run(R.after - 3); assert.equal(w.said.length, 0); w.G.carry.open = true; w.run(10); assert.equal(w.said.length, 0); w.G.carry.open = false; w.G.sounds.saying = 'okay'; w.run(5); assert.equal(w.said.length, 0); w.G.sounds.saying = null; w.run(200); assert.deepEqual(w.said, [['check the map', 'A raptor is shut in']]);
  w.L = [one(7, 'Raptor'), one(8, 'Egg thief')]; w.run(200); assert.deepEqual(w.said[1], ['check the map', 'An egg thief is shut in']); assert.equal(w.said.length, 2); w.L = [one(7, 'Raptor', 'out')]; w.run(3); w.L = []; w.run(3); w.L = [one(7, 'Raptor')]; w.run(200); assert.equal(w.said.length, 3);
});
test('one that gets out in time is not spoken of; several at once are one line', () => { const w = page(); w.L = [one(1, 'Runner')]; w.run(20); w.L = [one(1, 'Runner', 'out')]; w.run(60); assert.equal(w.said.length, 0); assert.equal(words([one(1, 'A'), one(2, 'B')]), '2 animals are shut in'); });
test('one that hunts for a while, or runs from something, and is at its wall again has been spoken of already; one of a pack that got away and is walled in another night has not', () => {
  const w = page(); w.L = [one(7, 'Raptor')]; w.run(R.after + 5); assert.equal(w.said.length, 1); for (const ph of ['stalk', 'flinch', 'giveway']) { w.L = [one(7, 'Raptor', ph)]; w.run(100); w.L = [one(7, 'Raptor')]; w.run(R.after + 100); } w.L = []; w.run(20); w.L = [one(7, 'Raptor')]; w.run(R.after + 100); assert.equal(w.said.length, 1, 'once');
  w.L = [one(7, 'Raptor', 'leave')]; w.run(3); w.L = []; w.run(500); w.L = [one(7, 'Raptor')]; w.run(R.after + 5); assert.equal(w.said.length, 2);
});
test('a hunter that is free: not one shut in, asleep of a dart, or yours; and whoever counts hunters counts these', () => {
  const T = { 3: { asleep: true }, 4: { tame: true }, 5: { tame: false, asleep: false } }, isle = { tame: { of: (id) => T[id] || null } }, L = [{ id: 1, mind: 'stalking' }, { id: 2, mind: 'shut in' }, { id: 3, mind: 'watching' }, { id: 4, mind: 'watching' }, { id: 5, mind: 'leaving' }];
  assert.deepEqual(free(isle, L).map((m) => m.id), [1, 5]); assert.deepEqual(about(isle, L).map((m) => m.id), [1]); assert.deepEqual(free({}, undefined), []); assert.deepEqual(free({}, L).length, 4);
  for (const n of ['danger', 'lookout', 'campfire', 'lights', 'turret']) assert.match(readFileSync(new URL('../src/' + n + '.js', import.meta.url), 'utf8'), /(free|about)\(isle, /, n);
});
