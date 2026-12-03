// POLISH 2 (the game's maker, 2026-12-02, his answer on the questions page: "C: Say which to take out (by the numbers on
// the plan)." "Take out 1-5"): the five doors in or between the station's hallways stand open for good, as the junction's
// north, south and east hatches have since round two: their leaves held in their pockets, no door in their openings, so
// they never move and are never heard. The junction's west hatch (K, toward the terminal) and every other door as they
// were.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const station = JSON.parse(fs.readFileSync(new URL('../kit/rooms/station.json', import.meta.url), 'utf8'));
const LAYOUT = fs.readFileSync(new URL('../kit/layout.js', import.meta.url), 'utf8');
const room = (id) => station.rooms.find((r) => r.id === id);
const portal = (a, b) => station.portals.find((P) => (P.a === a && P.b === b) || (P.a === b && P.b === a));

// (the plan's numbers: shots/cull-1/q1_hallway_doors_plan.png)
const OUT = {
  1: ['hatch-miner', 'spine-n', 'stub-miner'],
  2: ['hatch-loop-w', 'qc', 'loop'],
  3: ['hatch-loop-e', 'loop', 'spine-n'],
  4: ['hatch-1', 'qc', 'c1'],
  5: ['hatch-medic', 'spine-s', 'stub-medic'],
};

test('doors 1 to 5 stand open for good: held in their pockets, no door in their openings', () => {
  for (const [n, [id, a, b]] of Object.entries(OUT)) {
    const r = room(id);
    assert.deepEqual(r.with, [a, b], n + ': ' + id + ' between ' + a + ' and ' + b);
    assert.equal(r.pieces.length, 1);
    assert.equal(r.pieces[0].piece, 'hatch'); assert.equal(r.pieces[0].hold, 1, n + ': ' + id + ' held open');
    assert.equal(portal(a, b).door, undefined, n + ': no door in its opening (the rooms past it are seen through it)');
  }
  // (a held door stands where it is held: the kit's door code never moves it, so it is never heard)
  assert.ok(LAYOUT.includes('D.target = D.hold != null ? D.hold :'), 'updateDoors keeps a held door at its hold');
  assert.ok(LAYOUT.includes('const v = D.hold ?? t;'), 'setDoors puts it there');
});

test('K, the junction\'s west hatch, and every other door as they were', () => {
  const K = room('hatch-jw').pieces[0];
  assert.equal(K.piece, 'hatch'); assert.equal(K.hold, undefined, 'K still a door');
  assert.deepEqual(portal('c2', 'junction').door, [13, 25], 'and the culling still stops at it while it is shut');
  // (every opening that still has a door: the quarters' own door, the arena's, K, the smelter's and the medical centre's
  // doors, the lift's)
  assert.deepEqual(station.portals.filter((P) => P.door).map((P) => P.a + '/' + P.b).sort(), [
    'c2/junction', 'hangar-medic/medical', 'hangar-miner/smelter-lobby', 'med-lab/med-booth', 'med-scanner/med-equip', 'medical/med-lab',
    'medical/med-pharmacy', 'medical/med-scanner', 'medical/med-ward', 'quarters/qc', 'smelter-hall/smelter-store', 'smelter-lobby/smelter-control',
    'smelter-lobby/smelter-hall', 'spine-s/lift', 'terminal/arena',
  ]);
  // (and of the hatches held open: the junction's three since round two, and the five now; nothing else)
  const held = station.rooms.filter((r) => (r.pieces || []).some((p) => p.piece === 'hatch' && p.hold != null)).map((r) => r.id).sort();
  assert.deepEqual(held, ['hatch-1', 'hatch-je', 'hatch-jn', 'hatch-js', 'hatch-loop-e', 'hatch-loop-w', 'hatch-medic', 'hatch-miner']);
});
