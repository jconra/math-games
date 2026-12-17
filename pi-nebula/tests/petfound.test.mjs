// PETS 6: a pet found on a world with air on an exploring run (src/pets/found.js): the odds, which pets can be found,
// where the treats lie, keeping it with the crew member (and old saves, which have none), and its bunk aboard each ship.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FOUND, foundPick, treatSpots, petOf, adopt, OWN_ABOARD, OWN_NO, NOW, forcedPick } from '../src/pets/found.js';
import { PETS, PET } from '../src/pets/kinds.js';
import { SHIP_CATS } from '../src/pets/shipcats.js';
// (the ships and their room plans, read from src/boarding.js's text: it needs three.js, which the tests have not)
const SHIPS = [...readFileSync(new URL('../src/boarding.js', import.meta.url), 'utf8').matchAll(/\{ id: '(\w+)',[^\n]*?bp: '([\w-]+)'/g)].map((m) => ({ id: m[1], bp: m[2] }));

const N = 4000, seeds = Array.from({ length: N }, (_, i) => 1 + i * 7919);

test('found: about one world with air in three has a pet waiting (FOUND.chance), dogs and cats about evenly', () => {
  const got = seeds.map((s) => foundPick(s));
  const n = got.filter(Boolean).length, dogs = got.filter((p) => p && p.kind === 'dog').length;
  assert.ok(Math.abs(n / N - FOUND.chance) < 0.03, `found on ${n} of ${N}`);
  assert.ok(Math.abs(dogs / n - 0.5) < 0.05, `${dogs} dogs of ${n}`);
});

test('found: the same world gives the same answer; every pick is one of the 24 of its own kind', () => {
  for (const s of seeds.slice(0, 400)) {
    const a = foundPick(s), b = foundPick(s);
    assert.deepEqual(a, b);
    if (a) { assert.ok(PET[a.id], a.id); assert.equal(PET[a.id].kind, a.kind); }
  }
});

test('found: never one of the station\'s pets or a ship\'s cat (taken); every other one can turn up', () => {
  const taken = ['Labrador', 'Beagle', 'GreyTabbyCat', 'TuxedoCat', ...SHIP_CATS.map((c) => c.id)];
  const seen = new Set();
  for (const s of seeds) { const p = foundPick(s, { taken }); if (p) { assert.ok(!taken.includes(p.id), p.id); seen.add(p.id); } }
  const free = PETS.filter((p) => !taken.includes(p.id)).length;
  assert.equal(seen.size, free, `seen ${seen.size} of ${free}`);
});

test('found: never for someone who has a pet, never on a world with no air', () => {
  for (const s of seeds.slice(0, 300)) { assert.equal(foundPick(s, { has: true }), null); assert.equal(foundPick(s, { air: false }), null); }
});

test('found: the treats lie between the ship\'s foot and the pet, nearer each in turn, a little to either side', () => {
  const foot = [10, -4], to = [10 + 30, -4];
  for (const s of seeds.slice(0, 50)) {
    const T = treatSpots(s, foot, to);
    assert.equal(T.length, FOUND.treats);
    T.forEach(([x, z], i) => {
      assert.ok(Math.abs((x - foot[0]) - (FOUND.near + (FOUND.far - FOUND.near) * i / (T.length - 1))) < 1e-9);
      assert.ok(Math.abs(z - foot[1]) <= FOUND.side + 1e-9 && Math.abs(z - foot[1]) >= FOUND.side * 0.4 - 1e-9);
    });
    assert.ok(Math.sign(T[0][1] - foot[1]) !== Math.sign(T[1][1] - foot[1]), 'to either side in turn');
  }
});

test('found: kept with the crew member; one at a time; an old save (no pet) still loads, and a saved one round-trips', () => {
  const old = JSON.parse('{"id":"p1","name":"Maya","look":{"id":"zuri"},"credits":500}');
  assert.equal(petOf(old), null);
  assert.equal(adopt(old, { id: 'Corgi', kind: 'dog' }, 1234), true);
  assert.deepEqual(old.pet, { id: 'Corgi', kind: 'dog', found: 1234 });
  assert.equal(adopt(old, { id: 'SpottedCat', kind: 'cat' }), false, 'one at a time');
  const back = JSON.parse(JSON.stringify(old));
  assert.deepEqual(petOf(back), { id: 'Corgi', kind: 'dog', found: 1234 });
  // (a save with something odd where the pet goes: no pet, nothing thrown)
  for (const bad of [null, 3, 'Corgi', { id: 'NoSuchDog' }, {}]) assert.equal(petOf({ pet: bad }), null);
  assert.equal(adopt({}, { id: 'NoSuchDog' }), false);
});

test('found: the save module keeps an unknown field such as the pet (save.js fix tidies only the look)', () => {
  const src = readFileSync(new URL('../src/save.js', import.meta.url), 'utf8');
  assert.ok(!/delete\s+\w+\.pet\b/.test(src));
});

test('found: aboard on a run it has a bunk of its own, not the ship\'s cat\'s, in a room its ship has', () => {
  assert.deepEqual(SHIPS.map((S) => S.id).sort(), ['explorer', 'hauler', 'medic', 'miner']);
  for (const S of SHIPS) {
    const A = OWN_ABOARD[S.id]; assert.ok(A, S.id);
    const bp = JSON.parse(readFileSync(new URL(`../kit/ships/${S.bp}.blueprint.json`, import.meta.url), 'utf8'));
    const rooms = bp.rooms.map((r) => r.id), text = JSON.stringify(bp);
    for (const r of A.rooms) assert.ok(rooms.includes(r), `${S.id}: no room ${r}`);
    assert.ok(text.includes(`"${A.bed}"`), `${S.id}: no ${A.bed}`);
    const cat = SHIP_CATS.find((c) => c.ship === S.id);
    if (cat) assert.notEqual(cat.bed, A.bed, `${S.id}: the ship's cat's bunk`);
  }
  const H = OWN_ABOARD.hauler; assert.ok(H && H.bed === 'bunk-s');
});

test('found: its numbers apart from the station\'s pets and the ships\' cats; the rigs\' forced pick', () => {
  const used = [1, 2, 3, 4, 5, 6, ...SHIP_CATS.map((c) => c.no)];
  for (const n of Object.values(OWN_NO)) assert.ok(!used.includes(n), n);
  assert.deepEqual(NOW, { out: false, taken: [] });
  assert.equal(forcedPick('Labrador').kind, 'dog');
  assert.equal(forcedPick('cat', PETS.filter((p) => p.kind === 'cat').slice(0, 2).map((p) => p.id)).kind, 'cat');
});
