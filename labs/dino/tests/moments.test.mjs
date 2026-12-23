// DINO SOUND 3: the run's two new moments for the Dino Lab's sound, checked without a browser:
//   nice -n 10 node --test labs/dino/tests/moments.test.mjs
// An animal struck that lived (behaviour.js strike) and a sea animal come up for air (sea.js BREATHE) are kept in sim.hurtLog
// and sim.breathLog only when the engine asks for them; nothing in the run reads them, so the run is the same with them as
// without. The engine sends each once, in the next frame (momentsOf empties the list).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { makeSim } from '../../ecosystem-rt/sim.js?v=31';
import { TPD } from '../../ecosystem-rt/world.js?v=31';
import { SPECIES } from '../../ecosystem-rt/species.js?v=31';
import { BREATHE } from '../../ecosystem-rt/animals.js?v=31';
import { loadLand } from '../../ecosystem-rt/island.js?v=31';
import { momentsOf, MOMENT_STRIDE as ENGINE_MOMENT, MOST_MOMENTS } from '../../ecosystem-rt/engine.js?v=31';
import { MOMENT_STRIDE } from '../sound.js';

const LANDS = fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url));
const seaOnly = Object.fromEntries(SPECIES.map((s) => [s.id, { on: !!s.sea, n: s.sea ? s.start * 2 : 0 }]));
const BREATHERS = ['mosasaur', 'plesio', 'turtle'];
// (a list the run pushes to that checks each moment as it is pushed: `look(x, y, k, kg, id)`)
const watcher = (look) => { const L = []; L.push = (...v) => { look(...v); return Array.prototype.push.apply(L, v); }; return L; };
// (where everything in a run stands: every animal's place, health, state and food, the sea's too, and the dice)
const print = (sim) => JSON.stringify([sim.tick, sim.rng.next(), sim.animals.map((a) => [a.id, a.x, a.y, a.health, a.state, a.energy]), sim.sea ? sim.sea.animals.map((a) => [a.id, a.x, a.y, a.z, a.air, a.state]) : 0, sim.carcasses.length, sim.calls.length]);

test('an animal struck that lives is told at the blow (where, its kind, its weight, who); one killed by it is not', () => {
  const sim = makeSim({ seed: 2, world: { land: 'lab' } });
  let told = 0; const byId = () => new Map(sim.animals.map((a) => [a.id, a]));
  sim.hurtLog = watcher((x, y, k, kg, id) => {
    const a = byId().get(id); told++;
    assert.ok(a, 'a living animal of the run');
    assert.ok(a.alive && a.health > 0, 'it lived');
    assert.ok(!SPECIES[k].sea && a.k === k && a.m === kg && a.x === x && a.y === y, 'its kind, weight and place as it is now');
  });
  while (sim.tick < TPD && told < 40) sim.runTo(sim.tick + 20);
  assert.ok(told >= 20, 'blows that were lived through: ' + told);
});

test('a sea animal that breathes air is told once as it comes up for air; never the shark', async () => {
  const L = await loadLand('island-cliffs-seed7', LANDS);
  const sim = makeSim({ seed: 2, species: seaOnly, world: { land: 'island-cliffs-seed7' } }, { land: L });
  const kinds = {}, last = new Map();
  sim.breathLog = watcher((x, y, k, kg, id) => {
    const a = sim.sea.animals.find((b) => b.id === id);
    assert.ok(a && a.alive && a.sea, 'a living swimmer');
    assert.ok(BREATHERS.includes(SPECIES[k].id) && a.k === k, 'a mosasaur, plesiosaur or giant turtle, never the shark: ' + SPECIES[k].id);
    assert.equal(a.state, BREATHE); assert.equal(a.atAir, 0, 'the first moment at the air');
    assert.ok(a.m === kg && a.x === x && a.y === y);
    assert.ok(!last.has(id) || sim.tick - last.get(id) > 8 / 0.5, 'not twice in one stay at the surface');
    last.set(id, sim.tick); kinds[SPECIES[k].id] = (kinds[SPECIES[k].id] || 0) + 1;
  });
  while (sim.tick < TPD / 2) sim.runTo(sim.tick + 50);
  for (const id of BREATHERS) assert.ok(kinds[id] > 0, id + ' came up: ' + JSON.stringify(kinds));
});

test('keeping the moments changes nothing in the run: the same seed with and without them stands the same', async () => {
  const a = makeSim({ seed: 5, world: { land: 'lab' } }), b = makeSim({ seed: 5, world: { land: 'lab' } });
  b.hurtLog = []; let n = 0;
  while (a.tick < TPD) { a.runTo(a.tick + 7); b.runTo(b.tick + 7); n += b.hurtLog.length / 5; b.hurtLog.length = 0; }
  assert.ok(n > 10, 'it kept ' + n);
  assert.equal(print(a), print(b));
  const L = await loadLand('island-cliffs-seed7', LANDS);
  const c = makeSim({ seed: 3, species: seaOnly, world: { land: 'island-cliffs-seed7' } }, { land: L }), d = makeSim({ seed: 3, species: seaOnly, world: { land: 'island-cliffs-seed7' } }, { land: L });
  d.breathLog = []; d.hurtLog = []; let m = 0;
  while (c.tick < TPD / 3) { c.runTo(c.tick + 5); d.runTo(d.tick + 5); m += d.breathLog.length / 5; d.breathLog.length = 0; }
  assert.ok(m > 5, 'it kept ' + m);
  assert.equal(print(c), print(d));
});

test('the engine sends each moment once: the newest, in the next frame, and the list is emptied', () => {
  assert.equal(ENGINE_MOMENT, MOMENT_STRIDE, 'the page reads the numbers the engine sends');
  const L = [1, 2, 3, 400, 7, 10, 20, 3, 50, 8];
  const f = momentsOf(L);
  assert.deepEqual([...f], [1, 2, 3, 400, 7, 10, 20, 3, 50, 8]);
  assert.equal(L.length, 0);
  assert.equal(momentsOf(L).length, 0, 'a frame sent again carries none');
  const many = []; for (let i = 0; i < MOST_MOMENTS + 5; i++) many.push(i, 0, 1, 10, i);
  const g = momentsOf(many);
  assert.equal(g.length, MOST_MOMENTS * MOMENT_STRIDE);
  assert.equal(g[0], 5, 'the newest kept');
});
