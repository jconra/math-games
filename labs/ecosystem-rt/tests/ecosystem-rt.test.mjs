// The Real-time Ecosystem Lab's rules, checked without a browser.   nice -n 10 node --test labs/ecosystem-rt/tests/*.test.mjs
// Round one: the three clocks, real units, the step scheduler, mouthfuls counting the day's multiple, the island, the armour
// rule, families by weight, and a few of the old lab's staged scenes moved to real seconds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from '../sim.js?v=1';
import { TPD, TPY, DAY_SECS, TICK, CELL, LAND, LOW, SHRUB, setClock, secs } from '../world.js?v=1';
import { SPECIES, genesOf, kindIndex } from '../species.js?v=1';
import { G } from '../traits.js?v=1';
import * as C from '../costs.js?v=1';
import { makeAnimal, FLEE, FIGHT, STALK, CHASE, GRAZE, REST, DRINK, TO_WATER, IDLE } from '../animals.js?v=1';
import { CAUSES, wake } from '../behaviour.js?v=1';
import { readLand } from '../../erosion/landfile.js';

const nobody = Object.fromEntries(SPECIES.map((s) => [s.id, { on: false, n: 0 }]));
// (a staged scene on the lab's own land, no seasons, nobody but who is put there)
const stage = (over = {}) => makeSim({ seed: 9, species: nobody, ...over, costs: { breedSeason: 0, handDeath: 0, handEggs: 0, handCrowd: 0, ...(over.costs || {}) }, world: { land: 'lab', w: 96, river: false, lakes: 1, ponds: 0, seasons: 0, scale: 0.05, ...(over.world || {}) } });
function put(sim, id, x, y, grow = 1, set) {
  const k = kindIndex(id); let lin = sim.lines.findIndex((l) => l.k === k); if (lin < 0) lin = sim.addLine(k, -1);
  const a = makeAnimal(sim, k, lin, genesOf(SPECIES[k]), x, y, grow); a.lastBred = sim.tick; if (set) Object.assign(a, set);
  sim.animals.push(a); sim.nextDue = Math.min(sim.nextDue, a.next); return a;
}
// (run on for `s` seconds, or until `until` holds, looked at every two seconds)
const run = (sim, s, until) => { const end = sim.tick + secs(s); while (sim.tick < end) { sim.runTo(Math.min(end, sim.tick + (until ? 4 : 600))); if (until && until()) return true; } return false; };
function landSpot(sim, cells) { const w = sim.world; for (let c = 0; c < w.N; c++) if (w.type[c] === LAND && Math.abs(w.dry.d[c] - cells) < 0.6 && c % w.W > 8 && c % w.W < w.W - 8 && c > w.W * 8 && c < w.N - w.W * 8) return [(c % w.W + 0.5) * CELL, (Math.floor(c / w.W) + 0.5) * CELL]; throw new Error('no such spot'); }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const LANDS = ['../lands', '/home/bitwizard/pw/space-math/rigs/island-1/bakes'].map((d) => d.startsWith('.') ? fileURLToPath(new URL(d, import.meta.url)) : d);
const landFile = (name) => { for (const d of LANDS) { const f = d + '/' + name + '.land'; if (fs.existsSync(f)) { const b = fs.readFileSync(f); return readLand(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); } } return null; };

// ---------------------------------------------------------------- the clocks ----
test('the three clocks: a tick is half a second, a day 30 minutes (48 times real), a year 4 days; other lengths by setting', () => {
  makeSim({ seed: 1, species: nobody, world: { land: 'lab' } });
  assert.equal(TICK, 0.5); assert.equal(DAY_SECS, 1800); assert.equal(TPD, 3600); assert.equal(TPY, 14400);
  makeSim({ seed: 1, species: nobody, world: { land: 'lab' }, clock: { dayMin: 20, dpy: 6 } });
  assert.equal(DAY_SECS, 1200); assert.equal(TPY, 2400 * 6);
  setClock(30, 4);
});
test('the same seed gives the same run tick by tick (1x) and skipped through (the fastest), watched or not', () => {
  const go = (byTick, watch) => {
    const sim = makeSim({ seed: 3, world: { land: 'lab' } });
    if (byTick) { for (let t = 0; t < TPD / 3; t++) { sim.step(); if (watch && t % 7 === 0) sim.pack(); } } else sim.runTo(TPD / 3);
    return sim.animals.map((a) => [a.id, a.x.toFixed(6), a.y.toFixed(6), a.energy.toFixed(6), a.state].join()).join('|');
  };
  const a = go(true, false), b = go(false, false), c = go(true, true);
  assert.equal(a, b, 'tick by tick and skipped through are the same run'); assert.equal(a, c, 'watching changes nothing');
});
test('a resting tyrant burns its day\'s food at rest in one day, at 20, 30 and 40-minute days alike', () => {
  for (const dayMin of [20, 30, 40]) {
    const sim = stage({ clock: { dayMin }, costs: { coldFood: 0 } }), [x, y] = landSpot(sim, 3), a = put(sim, 'tyrant', x, y, 1, { water: 1, energy: 1e9 });
    a.energy = a.eMax; a.state = REST; a.thinkAt = 1e15; const e0 = a.energy, t0 = a.last;
    sim.runTo(sim.tick + TPD); sim.runTo(a.next + 1);   // (to the end of the step it was on, so its body has caught up)
    const burnt = (e0 - a.energy) * TPD / (a.last - t0), rest = C.restFoodOf(a.m, a.g, sim.T, true);   // (round two: a meat eater burns "Hunters burn less" of it)
    assert.ok(Math.abs(burnt - rest) / rest < 0.01, dayMin + '-minute day: burnt ' + burnt.toFixed(0) + ' kcal a day against ' + rest.toFixed(0));
  }
  setClock(30, 4);
});
test('long steps and half-second steps give the same hunger and thirst over a day (within 1%)', () => {
  const day = (force) => {
    const sim = stage({ costs: { coldFood: 0 } }), [x, y] = landSpot(sim, 3), a = put(sim, 'horned', x, y, 1, { water: 1 }); a.energy = a.eMax * 0.98; a.state = REST; a.thinkAt = 1e15;
    if (force) sim.forceL = force; sim.runTo(sim.tick + TPD); return [a.energy, a.water];
  };
  const s = day(1), l = day(128), n = day(0);
  assert.ok(Math.abs(s[0] - l[0]) / s[0] < 0.01 && Math.abs(s[1] - l[1]) < 0.01, `half-second ${s.map((v) => v.toFixed(3))}, minute ${l.map((v) => v.toFixed(3))}`);
  assert.ok(Math.abs(s[0] - n[0]) / s[0] < 0.01, 'and its own steps');
});
test('a lone sleeper takes long steps; a chase takes half-second steps', () => {
  const sim = stage(), [x, y] = landSpot(sim, 4), a = put(sim, 'tyrant', x, y, 1, { water: 1, tired: 1 }); a.energy = a.eMax;
  run(sim, 120); assert.equal(a.state, REST); assert.ok(a.next - a.last >= secs(32), 'asleep alone: a step of ' + ((a.next - a.last) * TICK) + ' s');
  const rap = put(sim, 'raptor', x + 200, y, 1, { water: 1 }), kid = put(sim, 'runner', x + 240, y, 0.1); rap.energy = rap.eMax * 0.2;
  assert.ok(run(sim, 60, () => rap.state === CHASE), 'the raptor chases'); assert.equal(rap.next - rap.last, 1, 'in half-second steps');
});
// ---------------------------------------------------------------- real values ----
test('a tyrant walks at a real 1.28 m a second and could cover about 2.3 km in a 30-minute day; it is 12 m long', () => {
  const sim = stage(), [x, y] = landSpot(sim, 4), a = put(sim, 'tyrant', x, y);
  assert.ok(Math.abs(a.walk - 1.28) < 0.05, 'walk ' + a.walk.toFixed(2) + ' m/s');
  assert.ok(Math.abs(a.walk * DAY_SECS / 1000 - 2.3) < 0.15, 'a day of walking ' + (a.walk * DAY_SECS / 1000).toFixed(2) + ' km');
  const b = C.bodyOf(genesOf(SPECIES[kindIndex('tyrant')]), sim.T); assert.ok(b.kmh > 17 && b.kmh < 28, 'top speed ' + b.kmh.toFixed(0) + ' km/h');
  assert.ok(Math.abs(a.len - a.len) < 1e-9 && put(sim, 'tyrant', x, y).len > 10.5 && put(sim, 'tyrant', x, y).len < 13, 'a grown tyrant is about 12 m');
});
test('a tyrant grows up in about 4 1/2 hours and lives about 25; a raptor and a runner grow up in about an hour', () => {
  const sim = stage(), h = (ticks) => ticks * TICK / 3600;
  const t = put(sim, 'tyrant', 500, 500, 0.5), r = put(sim, 'raptor', 500, 500, 0.5), n = put(sim, 'runner', 500, 500, 0.5);
  assert.ok(Math.abs(h(t.growSteps) - 4.5) < 0.8, 'tyrant grows up in ' + h(t.growSteps).toFixed(1) + ' h'); assert.ok(h(t.lifeSteps) > 20 && h(t.lifeSteps) < 32, 'lives ' + h(t.lifeSteps).toFixed(1) + ' h');
  assert.ok(h(r.growSteps) > 0.7 && h(r.growSteps) < 1.8, 'raptor ' + h(r.growSteps).toFixed(2) + ' h'); assert.ok(h(n.growSteps) > 0.6 && h(n.growSteps) < 1.6, 'runner ' + h(n.growSteps).toFixed(2) + ' h');
});
test('a grazer spends most of its day eating, at real mouthfuls counted the day\'s multiple', () => {
  const sim = stage({ world: { scale: 1 } }), [x, y] = landSpot(sim, 3), a = put(sim, 'horned', x, y, 1, { water: 1 }); a.energy = a.eMax * 0.6;
  let eat = 0, n = 0; const end = sim.tick + TPD;
  while (sim.tick < end) { sim.runTo(sim.tick + 20); n++; if (a.state === GRAZE) eat++; }
  const share = eat / n; assert.ok(share > 0.35 && share < 0.85, 'eats ' + Math.round(share * 100) + '% of its day (a real elephant 60 to 70%)');
});
test('a drink: gulps at a real rate, counted the day\'s multiple: a tyrant drinks a day\'s water in about 9 seconds', () => {
  const sim = stage(), T = sim.T, perDay = T.waterUse, rate = C.drinkRate(T);
  assert.ok(Math.abs(perDay / rate - 9) < 2, 'a day\'s water in ' + (perDay / rate).toFixed(1) + ' s');
  const [x, y] = landSpot(sim, 1), a = put(sim, 'tyrant', x, y, 1, { water: 0.3 }); a.energy = a.eMax;
  assert.ok(run(sim, 240, () => a.water > 0.95), 'it drinks its fill'); assert.ok(sim.world.dry.d[a.cell] <= 2, 'at the water');
});
test('his armour rule: a hatchling stops nothing, a small grown dinosaur 15%, a three-horn 80% on its front, a club-tail about 70% all round', () => {
  const sim = stage(), stops = (a) => 1 - Math.pow(a.m, 0.67) / a.tough;
  const run1 = put(sim, 'runner', 500, 500), baby = put(sim, 'runner', 500, 500, 0), horn = put(sim, 'horned', 500, 500), club = put(sim, 'clubtail', 500, 500);
  assert.ok(Math.abs(stops(run1) - 0.15) < 0.02, 'runner ' + stops(run1).toFixed(2)); assert.ok(stops(baby) < 0.01, 'hatchling ' + stops(baby).toFixed(3));
  assert.ok(Math.abs(1 - (1 - stops(horn)) * horn.frontK - 0.8) < 0.01 && horn.frontArc === 100, 'three-horn front ' + (1 - (1 - stops(horn)) * horn.frontK).toFixed(2));
  assert.ok(stops(club) > 0.6 && stops(club) < 0.8, 'club-tail ' + stops(club).toFixed(2));
});
test('families by weight: big kinds have smaller families (his examples: 3-4 tyrants, 5-15 runners)', () => {
  const T = C.tableWith(), f = (id) => C.familyOf(C.adultMass(genesOf(SPECIES[kindIndex(id)]), T), T);
  assert.ok(f('tyrant') >= 3 && f('tyrant') <= 5); assert.ok(f('runner') >= 5 && f('runner') <= 15); assert.ok(f('raptor') >= 4 && f('raptor') <= 10);
  assert.ok(f('tyrant') < f('duckbill') && f('duckbill') < f('domehead'));
  const sim = makeSim({ seed: 2, world: { land: 'lab' } }), n = (id) => sim.animals.filter((a) => a.k === kindIndex(id)).length;
  assert.equal(n('tyrant'), f('tyrant')); assert.equal(n('runner'), f('runner'));
  const total = ['tyrant', 'horned', 'duckbill', 'domehead', 'raptor', 'runner'].reduce((s, id) => s + n(id), 0); assert.ok(total >= 28 && total <= 45, 'about his total: ' + total);
});
test('many means fewer eggs: a kind at twice its usual numbers lays about half as many; with the switch off as many as ever', () => {
  const eggs = (crowd) => {
    const sim = stage({ costs: { handCrowd: crowd } }), [x, y] = landSpot(sim, 3), k = kindIndex('runner');
    for (let i = 0; i < 20; i++) put(sim, 'runner', x + 50 + (i % 5) * 20, y + 60 + Math.floor(i / 5) * 20, 1, { water: 1 });
    const mum = put(sim, 'runner', x, y, 1, { sex: 1, water: 1 }), dad = put(sim, 'runner', x + 10, y, 1, { sex: 0, water: 1 }); mum.lastBred = -1e9; mum.energy = mum.eMax; dad.energy = dad.eMax;
    sim.S.species.runner.n = 10; sim.runTo(sim.tick + 2);
    let laid = 0; const before = sim.lines.map((l) => l.eggs); run(sim, DAY_SECS * 2, () => (laid = sim.lines.reduce((s, l, i) => s + l.eggs - before[i], 0)) > 0 || mum.gravid === 0 && mum.lastBred > 0 && sim.tally[k].crowdNoClutch > 0);
    return laid;
  };
  const off = eggs(0), on = eggs(1); assert.ok(off > 0, 'eggs laid with the switch off: ' + off); assert.ok(on < off, `fewer with it on: ${on} against ${off}`);
});
// ---------------------------------------------------------------- the old lab's scenes, in real seconds ----
test('a thirsty animal walks to water and drinks', () => {
  const sim = stage(), [x, y] = landSpot(sim, 7), a = put(sim, 'runner', x, y, 1, { water: 0.15 }); a.energy = a.eMax;
  assert.ok(run(sim, 600, () => a.water > 0.8), 'it drank: ' + a.water.toFixed(2)); assert.ok(sim.world.dry.d[a.cell] <= 2, 'at the water');
});
test('a hungry plant eater eats: its reserves rise and the plants go down', () => {
  const sim = stage({ world: { scale: 1 } }), [x, y] = landSpot(sim, 3), a = put(sim, 'runner', x, y, 1, { water: 1 });
  a.energy = a.eMax * 0.3; const before = a.energy, total = () => sim.world.amt[LOW].reduce((s, v) => s + v, 0) + sim.world.amt[SHRUB].reduce((s, v) => s + v, 0), t0 = total();
  sim.S.world.growth = 0; run(sim, DAY_SECS * 0.6);
  assert.ok(a.energy > before * 1.15, `reserves ${before.toFixed(0)} -> ${a.energy.toFixed(0)}`); assert.ok(total() < t0, 'plants eaten');
});
test('with no food an animal starves; at the end of its span it dies of old age', () => {
  let sim = stage({ world: { plants: 0 } }), [x, y] = landSpot(sim, 2), a = put(sim, 'runner', x, y, 1, { water: 1 });
  run(sim, DAY_SECS * 40, () => !a.alive); assert.equal(a.alive, false); assert.equal(CAUSES[a.cause], 'hunger');
  sim = stage(); [x, y] = landSpot(sim, 2); a = put(sim, 'runner', x, y); a.born = sim.tick - Math.round(a.lifeSteps * 1.4); run(sim, DAY_SECS * 30, () => !a.alive); assert.equal(CAUSES[a.cause], 'old age');
});
test('the hunted runs from a hunter it notices; a bold armed animal that cannot outrun it stands its ground', () => {
  // (with "Danger whatever it is doing" off, as the old lab's scene had it: else a runner only keeps clear of a raptor that cannot take it)
  let sim = stage({ costs: { dangerAlways: 0 } }), [x, y] = landSpot(sim, 6);
  const prey = put(sim, 'runner', x, y, 1, { water: 1 }), hunter = put(sim, 'raptor', x + 70, y, 1, { water: 1 }); hunter.energy = hunter.eMax * 0.2; prey.energy = prey.eMax;
  assert.ok(run(sim, 30, () => prey.state === FLEE), 'the runner flees');
  sim = stage({ costs: { dangerAlways: 0 } }); [x, y] = landSpot(sim, 6);
  const horn = put(sim, 'horned', x, y, 1, { water: 1 }), rex = put(sim, 'tyrant', x + 12, y, 1, { water: 1 }); horn.energy = horn.eMax; rex.energy = rex.eMax;
  assert.ok(run(sim, 30, () => horn.state === FIGHT), 'the three-horn stands');
});
test('a kill leaves a carcass that feeds the hunter (each mouthful counted the day\'s multiple), and what is left rots away', () => {
  const sim = stage(), [x, y] = landSpot(sim, 6);
  const rap = put(sim, 'raptor', x, y, 1, { water: 1 }), young = put(sim, 'runner', x + 30, y, 0.1); rap.energy = rap.eMax * 0.2; const e0 = rap.energy;
  assert.ok(run(sim, 300, () => !young.alive), 'caught'); assert.equal(CAUSES[young.cause], 'a hunter');
  run(sim, 120); assert.ok(rap.energy > e0, 'the raptor fed');
  run(sim, DAY_SECS * 14); assert.equal(sim.carcasses.filter((c) => c.lin === young.lin).length, 0, 'the carcass is gone');
});
test('woken part way through a long step (a blow, a call, a hunter starting on it), it is where it would be by now and steps at the next half-second', () => {
  const sim = stage(), [x, y] = landSpot(sim, 6), a = put(sim, 'horned', x, y, 1, { water: 1 }); a.energy = a.eMax;
  a.state = 1; a.tx = x + 400; a.ty = y; a.pace = 1; a.thinkAt = 1e15;   // (walking somewhere, and not thinking again)
  for (let i = 0; i < 400 && !(a.next - a.last >= 16 && a.v > 0.05); i++) sim.runTo(a.next + 1);
  assert.ok(a.next - a.last >= 16, 'on a long step'); const mid = a.last + 5, at = [a.x0 + a.vx * 5 * TICK, a.y0 + a.vy * 5 * TICK];
  sim.runTo(mid); wake(sim, a);
  assert.equal(a.next, mid + 1); assert.ok(Math.hypot(a.x - (a.x0 + a.vx * 6 * TICK), a.y - (a.y0 + a.vy * 6 * TICK)) < 1e-6 && at.length === 2, 'where it would be by then');
});
test('two fed adults breed: eggs, then young, within a year of the life clock', () => {
  const sim = stage(), [x, y] = landSpot(sim, 3);
  const mum = put(sim, 'runner', x, y, 1, { sex: 1, water: 1 }), dad = put(sim, 'runner', x + 20, y, 1, { sex: 0, water: 1 }); mum.lastBred = -1e9; mum.energy = mum.eMax; dad.energy = dad.eMax;
  run(sim, TPY * TICK, () => sim.lines[0].hatched > 0);
  assert.ok(sim.lines[0].eggs > 0, 'eggs laid'); assert.ok(sim.lines[0].hatched > 0, 'young hatched');
});
// ---------------------------------------------------------------- the island ----
const L = landFile('island-cliffs-seed7');
test('the island: the sea and ground too steep cannot be walked; drinking is at rivers and lakes, never the sea; a flier goes anywhere', { skip: !L && 'no land file here' }, () => {
  const sim = makeSim({ seed: 1, species: nobody, world: { land: 'island-cliffs-seed7' } }, { land: L }), w = sim.world;
  assert.equal(w.island, true); assert.equal(w.width, Math.ceil(L.world / CELL) * CELL);
  const big = { m: 7000 }, fly = { m: 30, flies: true };
  assert.equal(w.canWalk(30, 30, big), false, 'the sea'); assert.equal(w.canWalk(30, 30, fly), true, 'a flier over the sea');
  let steep = -1; for (let f = 0; f < L.n * L.n && steep < 0; f++) if (L.kind[f] === 4) steep = f;
  assert.ok(steep >= 0); const sx = (steep % L.n + 0.5) * L.cell, sy = (Math.floor(steep / L.n) + 0.5) * L.cell; assert.equal(w.canWalk(sx, sy, big), false, 'a cliff');
  let sea = 0; for (let c = 0; c < w.N; c++) if (w.nod[c] === 1) { sea++; assert.equal(w.isWater(c), false, 'sea is no drink'); }
  assert.ok(sea > w.N * 0.2, 'the sea is round it');
});
test('on the island animals find a way round cliffs and the shore: few get stuck, and a thirsty one reaches water on foot', { skip: !L && 'no land file here' }, () => {
  const sim = makeSim({ seed: 2, world: { land: 'island-cliffs-seed7' } }, { land: L });
  for (const a of sim.animals) assert.ok(sim.world.canWalk(a.x, a.y, a), 'everyone starts on ground it can walk');
  const last = new Map(); let blocked = 0, looks = 0;
  for (let t = 0; t < 8; t++) { sim.runTo(sim.tick + secs(240)); for (const a of sim.animals) { const p = last.get(a); if (p && (a.state === TO_WATER) && Math.hypot(a.x - p[0], a.y - p[1]) < 3) blocked++; if (a.state === TO_WATER) looks++; last.set(a, [a.x, a.y]); } }
  assert.ok(blocked <= Math.max(2, looks * 0.1), `going to water and not moving: ${blocked} of ${looks}`);
});
