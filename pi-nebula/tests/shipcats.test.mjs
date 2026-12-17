// THE SHIPS' CATS (PETS 5): one on the Explorer and one on the Medic, the same on that ship every time, never one of the
// station's own pets, only in rooms without jobs (never the airlock or the cockpit), asleep on a lower bunk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shipCats, shipCatOptions, SHIP_CATS } from '../src/pets/shipcats.js';
import { pickPets } from '../src/pets/petlife.js';
import { PET } from '../src/pets/kinds.js';
import { placesOf } from '../src/aboardplan.js';

const bp = (name) => JSON.parse(readFileSync(new URL('../kit/ships/' + name + '.blueprint.json', import.meta.url), 'utf8'));
const BP = { explorer: 'explorer-c-row', medic: 'medic-open-bench' };   // (src/boarding.js SHIPS: the blueprints the game builds)

test('a cat on the Explorer and one on the Medic, cats, never one of the station\'s, the same every time', () => {
  for (const seed of [0, 1, 7, 42, 'station', 12345]) {
    const st = pickPets(seed), a = shipCats(st), b = shipCats(pickPets(seed));
    assert.deepEqual(a.map((c) => c.ship), ['explorer', 'medic']);
    assert.deepEqual(a, b, 'the same every time');
    for (const c of a) { assert.equal(PET[c.picks[0].id].kind, 'cat', c.picks[0].id); assert.ok(!st.some((p) => p.id === c.picks[0].id), 'not a station pet'); }
    assert.notEqual(a[0].picks[0].id, a[1].picks[0].id);
  }
});

test('their rooms: real rooms of the ship with no airlock, cockpit or job in them; their bunks real lower bunks', () => {
  for (const S of SHIP_CATS) {
    const B = bp(BP[S.ship]), rooms = new Map(B.rooms.map((r) => [r.id, r]));
    for (const r of S.rooms) {
      assert.ok(rooms.has(r), S.ship + ' has ' + r);
      assert.ok(!['airlock', 'cockpit', 'engineering', 'science', 'lab', 'medbay'].includes(rooms.get(r).kind), S.ship + '/' + r + ' is ' + rooms.get(r).kind);
    }
    const bed = placesOf(B, { deck: 0 }).find((p) => p.id === S.bed || p.item === S.bed);
    assert.ok(bed && bed.kind === 'lie' && S.rooms.includes(bed.room), S.ship + ': its bunk in its rooms');
    assert.ok(bed.y > 0.3 && bed.y < 0.6, 'a lower bunk: ' + bed.y);
  }
});

test('the options read the boarding: rooms only its own, nothing while the cabin is not built, asleep unless parked', () => {
  const s = { id: 'explorer', state: 'out', cabin: null };
  const B = { ships: [s], where: (p) => (p.x < 0 ? 'explorer/airlock' : p.x < 1 ? 'explorer/mess' : 'medic/crew'), places: () => [{ id: 'bunk-s', item: 'bunk-s', kind: 'lie', x: 1, y: 0.42, z: 2, heading: 0, stand: [1, 1] }] };
  const C = shipCats([])[0], o = shipCatOptions(B, C);
  assert.equal(o.rooms(0.5, 0, 0), 'explorer/mess'); assert.equal(o.rooms(-1, 0, 0), null, 'never the airlock'); assert.equal(o.rooms(2, 0, 0), null, 'never another ship');
  assert.equal(o.frame(), null); assert.equal(o.parked(), false);
  s.state = 'in'; s.cabin = { group: { matrixWorld: 'M' } };
  assert.equal(o.frame(), 'M'); assert.equal(o.parked(), true);
  s.flown = {}; assert.equal(o.parked(), false, 'flown'); s.flown = null; s.noRide = true; assert.equal(o.parked(), false, 'out on a run');
  assert.deepEqual(o.bed(), { x: 1, y: 0.42, z: 2, heading: 0, stand: [1, 1], deck: 0 });
});
