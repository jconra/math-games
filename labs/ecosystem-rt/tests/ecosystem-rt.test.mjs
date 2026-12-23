// The Real-time Ecosystem Lab's rules, checked without a browser.   nice -n 10 node --test labs/ecosystem-rt/tests/*.test.mjs
// Round one: the three clocks, real units, the step scheduler, mouthfuls counting the day's multiple, the island, the armour
// rule, families by weight, and a few of the old lab's staged scenes moved to real seconds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from '../sim.js?v=32';
import { TPD, TPY, DAY_SECS, TICK, CELL, LAND, LOW, SHRUB, LAYER_CAP, setClock, secs } from '../world.js?v=32';
import { SPECIES, genesOf, kindIndex } from '../species.js?v=32';
import { G } from '../traits.js?v=32';
import * as C from '../costs.js?v=32';
import { makeAnimal, FLEE, FIGHT, STALK, CHASE, GRAZE, REST, DRINK, TO_WATER, IDLE, WANDER as WANDER0 } from '../animals.js?v=32';
import { CAUSES, wake } from '../behaviour.js?v=32';
import { readLand } from '../../erosion/landfile.js';
import { groupsNow } from '../herds.js?v=32';
import * as PH from '../physics.js?v=32';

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
    const burnt = (e0 - a.energy) * TPD / (a.last - t0), rest = C.restFoodOf(a.m, a.g, sim.T, C.meatShare(sim.T, SPECIES[a.k]));   // (round two: a meat eater burns "Hunters burn less" of it; round nine: the tyrant's own number)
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

// ---------------------------------------------------------------- round two ----
test('round two: clutches from real numbers by body size; hunters burn less (a tyrant about 25 kg of meat a day)', () => {
  // (round nine: the tyrant's own share at round eight's 0.6; at the new default 0.7 it eats a sixth more)
  const sim = stage({ costs: { restTyrant: 0.6 } }), T = sim.T, eggs = (id) => { const g = genesOf(SPECIES[kindIndex(id)]); return C.clutchOf(C.adultMass(g, T), g, T).n; };
  assert.ok(eggs('raptor') >= 8 && eggs('raptor') <= 14, 'a raptor lays ' + eggs('raptor'));
  assert.ok(eggs('tyrant') >= 15 && eggs('tyrant') <= 22 && eggs('tyrant') > eggs('raptor'), 'a tyrant lays ' + eggs('tyrant'));
  const g = genesOf(SPECIES[kindIndex('tyrant')]), kg = C.adultMass(g, T), meat = C.restFoodOf(kg, g, T, C.meatShare(T, SPECIES[kindIndex('tyrant')])) / (T.meatValue * C.PLANT_KCAL * 0.8);
  // (round three: "Food at rest" 55 by default, so a tyrant eats about 31 kg; at round two's 45 about 25)
  assert.ok(meat > 27 && meat < 35, 'a tyrant at rest eats ' + meat.toFixed(1) + ' kg of meat a day');
  const T45 = C.tableWith({ restFood: 45, restTyrant: 0.6 }), m45 = C.restFoodOf(kg, g, T45, C.meatShare(T45, SPECIES[kindIndex('tyrant')])) / (T45.meatValue * C.PLANT_KCAL * 0.8); assert.ok(m45 > 21 && m45 < 29, 'at 45, ' + m45.toFixed(1) + ' kg');
  assert.ok(Math.abs(C.restFoodOf(kg, g, T, true) / C.restFoodOf(kg, g, T, false) - T.restMeat) < 1e-9);
  assert.ok(Math.abs(C.restFoodOf(kg, g, T, C.meatShare(T, SPECIES[kindIndex('tyrant')])) / C.restFoodOf(kg, g, T, false) - T.restTyrant) < 1e-9, 'a tyrant burns its own share');
});
test('round two: woken in the dark: a hunter charging a sleeping herd wakes it, its herd mates too', () => {
  for (const on of [1]) {
    const sim = stage({ costs: { rouse: on } }); sim.runTo(Math.round(TPD * 0.7)); const [x, y] = landSpot(sim, 4);
    const herd = [0, 1, 2].map((i) => put(sim, 'duckbill', x + i * 9, y, 1, { water: 1, tired: 0.6, state: REST, why: 4, energy: 1e9 }));
    for (const a of herd) { a.energy = a.eMax; a.thinkAt = sim.tick; }
    run(sim, 30);   // (they settle to sleep)
    assert.ok(herd.every((a) => a.state === REST), 'asleep');
    const rex = put(sim, 'tyrant', x - 40, y, 1, { water: 1, tired: 0, wind: 1 }); rex.energy = rex.eMax * 0.3;
    rex.state = STALK; rex.target = herd[0]; rex.why = 11; rex.until = sim.tick + 1e6; rex.thinkAt = sim.tick + 1e6;
    const woke = run(sim, 20, () => herd.every((a) => a.state !== REST));
    assert.ok(woke, 'every sleeper woke: ' + herd.map((a) => a.state).join(','));
  }
});
test('round two: a ready female with no male in reach calls, and a male a kilometre off goes to her', () => {
  const sim = stage(), [x, y] = landSpot(sim, 3);
  const f = put(sim, 'horned', x, y, 1, { sex: 1, water: 1 }), m = put(sim, 'horned', x + 1000 > sim.world.width - 20 ? x - 1000 : x + 1000, y, 1, { sex: 0, water: 1 }); f.lastBred = -1e9; f.energy = f.eMax; m.energy = m.eMax; m.dependents = 0;
  const d0 = Math.hypot(m.x - f.x, m.y - f.y);
  assert.ok(run(sim, DAY_SECS, () => m.fcaller === f), 'he heard her call');
  run(sim, 300); assert.ok(Math.hypot(m.x - f.x, m.y - f.y) < d0 - 150, 'and walks to her');
});
test('round two: raptors dodge a big plant eater\'s blows while going for it, never a hunter\'s bite', async () => {
  const { dodgeOf } = await import('../behaviour.js?v=32');
  const sim = stage(), T = sim.T, [x, y] = landSpot(sim, 4), horn = put(sim, 'horned', x, y), rap = put(sim, 'raptor', x + 8, y), rex = put(sim, 'tyrant', x - 20, y);
  rap.state = FIGHT; rap.target = horn; assert.ok(Math.abs(dodgeOf(T, rap, horn) - T.dodge) < 1e-9, 'it dodges the three-horn');
  rap.target = rex; assert.equal(dodgeOf(T, rap, rex), 0, 'never the tyrant'); rap.state = FLEE; rap.target = horn; assert.equal(dodgeOf(T, rap, horn), 0, 'nor while running from it');
});
test('round two: bodies take up room: two bodies put one inside the other are pushed apart, the lighter moved more', async () => {
  const P = await import('../physics.js?v=32');
  const sim = stage(), [x, y] = landSpot(sim, 4), big = put(sim, 'horned', x, y, 1, { water: 1, h: 0 }), small = put(sim, 'runner', x + 1, y + 0.5, 1, { water: 1, h: 0 }); big.energy = big.eMax; small.energy = small.eMax;
  big.state = small.state = REST; big.thinkAt = small.thinkAt = 1e15; const bx = big.x, sx = small.x;
  run(sim, 10);
  assert.equal(P.overlap(big.x, big.y, big.h, big.bodyS, big.bodyR, small.x, small.y, small.h, small.bodyS, small.bodyR) > 0.05, false, 'apart');
  assert.ok(Math.hypot(small.x - sx, small.y - y - 0.5) > 5 * Math.hypot(big.x - bx, big.y - y), 'the lighter moved more');
  const off = stage({ costs: { bodies: 0 } }), b2 = put(off, 'horned', x, y, 1, { water: 1, h: 0, state: REST, thinkAt: 1e15 }), s2 = put(off, 'runner', x + 1, y + 0.5, 1, { water: 1, h: 0, state: REST, thinkAt: 1e15 });
  run(off, 10); assert.ok(P.overlap(b2.x, b2.y, b2.h, b2.bodyS, b2.bodyR, s2.x, s2.y, s2.h, s2.bodyS, s2.bodyR) > 0.5, 'with it off they stand in each other');
});
test('round two: on the island nothing stands inside a tree, a boulder or another body, and the way round is on the fine cells (round three: the shove asks the trees too)', { skip: !landFile('dino-island-seed7') && 'no land file here' }, async () => {
  const P = await import('../physics.js?v=32'), L2 = landFile('dino-island-seed7'), sim = makeSim({ seed: 3, world: { land: 'dino-island-seed7' }, costs: { trees: 1 } }, { land: L2 }), O = sim.world.obstacles;
  assert.ok(O && O.n > 50000, 'the trees and boulders are there (switched on here: off by default for now)');
  // (round three, on the joined island: a body held fast for a few steps squeezes past a trunk, bending it (behaviour.js steer), and
  // is inside it for a moment; that is told apart from one stuck inside: a squeeze is marked on the body (a.squeezeT), only ever
  // in a trunk (never a boulder), and the body is out of that trunk by the next look. Anything else inside is a fault)
  let stuck = 0, squeezing = 0, looks = 0; let was = [];
  const inWhich = (a, x, y) => { for (let i = 0; i < O.n; i++) if (Math.abs(O.x[i] - x) < 25 && Math.abs(O.y[i] - y) < 25 && P.blocks(O, i, a.m, sim.T) && P.overlapCircle(x, y, a.h, a.bodyS, a.bodyR, O.x[i], O.y[i], O.r[i]) > 0.3) return i; return -1; };
  for (let k = 0; k < 24; k++) { sim.runTo(sim.tick + TPD / 24);
    for (const [a, i] of was) if (a.alive && inWhich(a, a.x, a.y) === i) stuck++;   // (still in the same trunk a look later)
    was = [];
    // (round eleven: a flyer perches where it likes, among the trees too; only bodies on foot are asked)
    for (const a of sim.animals) { if (a.flies) continue; const f = Math.min(sim.tick - a.last, a.next - a.last) * TICK, x = a.x0 + a.vx * f, y = a.y0 + a.vy * f; looks++;
      const i = inWhich(a, x, y); if (i < 0) continue;
      if (O.kind[i] === 0 && sim.tick - a.squeezeT < secs(30)) { squeezing++; was.push([a, i]); } else stuck++; } }
  assert.equal(stuck, 0, 'inside a trunk or boulder and not squeezing past it, of ' + looks + ' looks');
  assert.ok(squeezing <= looks / 200, 'squeezing past a trunk, ' + squeezing + ' of ' + looks + ' looks');
  const a = sim.animals.find((b) => b.m > 1000) || sim.animals[0], p = sim.world.findPath(a.x, a.y, a.x + 300, a.y + 200, a.m);
  // (each leg from the way's first point: where it stands may be a little off the open cells, beside a trunk)
  assert.ok(p && p.length > 0, 'a way'); let at = p[0]; for (const q of p.slice(1)) { assert.ok(sim.world.clearLine(at[0], at[1], q[0], q[1], a.m) || Math.hypot(q[0] - at[0], q[1] - at[1]) < 6, 'each leg is open for its body'); at = q; }
});
test('round two: the packed land file (.land.gz) reads the same as the plain one', { skip: !fs.existsSync(fileURLToPath(new URL('../lands/dino-island-seed7.land', import.meta.url))) && 'no land file here' }, async () => {
  const zlib = await import('node:zlib'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'land-')), src = fileURLToPath(new URL('../lands/dino-island-seed7.land', import.meta.url));
  fs.writeFileSync(path.join(dir, 'packed-test.land.gz'), zlib.gzipSync(fs.readFileSync(src)));
  const { loadLand } = await import('../island.js?v=32'), A = await loadLand('packed-test', dir), B = landFile('dino-island-seed7');
  assert.equal(A.n, B.n); assert.equal(A.trees.length, B.trees.length); assert.equal(A.height[12345], B.height[12345]);
  fs.rmSync(dir, { recursive: true });
});

// ---------------------------------------------------------------- round three ----
test('round three: each sex its own half: a kind at its maximum with one male left lays males; counted as one it lays none', () => {
  const laid = (crowdSex) => {
    const sim = stage({ costs: { handCrowd: 2, crowdSex, fullNoMate: 0 } }), [x, y] = landSpot(sim, 3), k = kindIndex('runner');
    sim.S.species.runner.n = 4;   // (a family of 4: a maximum of 6, 3 of each sex)
    for (let i = 0; i < 4; i++) put(sim, 'runner', x + 50 + i * 20, y + 60, 1, { sex: 1, water: 1, born: sim.tick });
    const mum = put(sim, 'runner', x, y, 1, { sex: 1, water: 1 }), dad = put(sim, 'runner', x + 10, y, 1, { sex: 0, water: 1 }); mum.lastBred = -1e9; mum.energy = mum.eMax; dad.energy = dad.eMax; mum.born = dad.born = sim.tick;
    sim.runTo(sim.tick + 2);
    run(sim, DAY_SECS * 3, () => sim.nests.some((n) => n.alive) || (mum.gravid === 0 && mum.lastBred > 0 && sim.tally[k].crowdNoClutch > 0));
    const nest = sim.nests.find((n) => n.alive); return nest ? nest.sexes || [] : [];
  };
  const on = laid(1), off = laid(0);
  assert.ok(on.length >= 1 && on.every((s) => s === 0), 'five females and one male at the maximum: the eggs are all males (' + on.join(',') + ')');
  assert.equal(off.length, 0, 'counted as one, a kind at its maximum lays nothing');
});
test('round three: no mating when full: a female whose kind is at its maximum does not mate; with room she does', () => {
  const mated = (full) => {
    const sim = stage({ costs: { handCrowd: 2, crowdSex: 1, fullNoMate: 1 } }), [x, y] = landSpot(sim, 3), k = kindIndex('runner');
    sim.S.species.runner.n = 4;
    const extra = full ? 4 : 0; for (let i = 0; i < extra; i++) put(sim, 'runner', x + 50 + i * 20, y + 60, 1, { sex: i % 2, water: 1, born: sim.tick });
    const mum = put(sim, 'runner', x, y, 1, { sex: 1, water: 1 }), dad = put(sim, 'runner', x + 10, y, 1, { sex: 0, water: 1 }); mum.lastBred = -1e9; mum.energy = mum.eMax; dad.energy = dad.eMax; mum.born = dad.born = sim.tick;
    sim.runTo(sim.tick + TPD + 2);   // (a day: the room is counted once a day)
    run(sim, DAY_SECS * 2, () => mum.lastBred > 0);
    return mum.lastBred > 0;
  };
  assert.equal(mated(true), false, 'at the maximum (3 females and 3 males) she does not mate');
  assert.equal(mated(false), true, 'with room she mates');
});
test('round three: on the island a herd setting out to feed goes only for plants on its own stretch of ground', { skip: !landFile('dino-island-seed7') && 'no land file here' }, () => {
  // (round two's duck-bills on seed 2004 stood for years at the foot of a steep band, asking for plants beyond it. The place is
  // searched for on whatever island is loaded: open ground on the main stretch with land it cannot reach close by on one side
  // and land it can on another)
  const L2 = landFile('dino-island-seed7'), sim = makeSim({ seed: 2004, species: nobody, world: { land: 'dino-island-seed7' }, costs: { handDeath: 0 } }, { land: L2 }), w = sim.world, kg = 4000;
  let spot = null;
  for (let k = 0; k < w.N && !spot; k++) { const c = (k * 7919 + 101) % w.N, x = (c % w.W + 0.5) * CELL, y = (Math.floor(c / w.W) + 0.5) * CELL; if (w.type[c] !== LAND || !w.canWalk(x, y, { m: kg }) || !w.onMain(x, y, kg)) continue;
    let near = 0, far = 0; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const r = Math.max(Math.abs(dx), Math.abs(dy)); if (r < 4) continue; const nx = (c % w.W) + dx, ny = Math.floor(c / w.W) + dy; if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue; const nc = ny * w.W + nx; if (w.type[nc] !== LAND) continue; if (w.reachIn(nc, x, y, kg)) near++; else far++; }
    if (far >= 10 && near >= 10) spot = [x, y]; }
  assert.ok(spot, 'such a place');
  const own = (a, x, y) => w.stretchAt(x, y, a.m) === w.stretchAt(a.x, a.y, a.m);
  const herd = []; for (let i = 0; i < 4; i++) herd.push(put(sim, 'duckbill', spot[0] + i, spot[1], 1, { water: 1 }));
  // (the plants where they stand eaten bare, so they set out)
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const c = w.cellAt(spot[0] + dx * 20, spot[1] + dy * 20); for (let l = 0; l < 3; l++) w.amt[l][c] = 0; }
  for (const a of herd) a.energy = a.eMax * 0.5;
  let asked = 0, wrong = 0; const x0 = herd.map((a) => [a.x, a.y]);
  for (let t = 0; t < 40; t++) { run(sim, 15); for (const a of herd) if (a.alive && a.state === 15 && a.food === null) { asked++; if (!own(a, a.tx, a.ty)) wrong++; } }
  assert.ok(asked > 0, 'they set out for plants (at ' + spot.map(Math.round) + ')');
  assert.equal(wrong, 0, 'plants across ground it cannot climb, of ' + asked + ' looks');
  const moved = herd.filter((a, i) => Math.hypot(a.x - x0[i][0], a.y - x0[i][1]) > 40).length; assert.ok(moved >= 2, 'they went off to feed: ' + moved + ' of 4');
});
test('round three: among trees nobody is locked fast: four thirsty tyrants in the thickest trees 40 to 90 m from water reach it and drink', { skip: !landFile('dino-island-seed7') && 'no land file here' }, async () => {
  // (a tyrant family once died of thirst 50 m from water, locked fast among trunks. The place is searched for on whatever island is
  // loaded: the 20 m square with the most trunks that stop a tyrant, on its main stretch, 40 to 90 m on foot from water)
  const P = await import('../physics.js?v=32'), L2 = landFile('dino-island-seed7'), sim = makeSim({ seed: 1006, species: nobody, world: { land: 'dino-island-seed7' }, costs: { handDeath: 0, trees: 1 } }, { land: L2 }), w = sim.world, O = w.obstacles, kg = 7000;
  const cnt = new Map(); for (let i = 0; i < O.n; i++) if (O.kind[i] === 0 && P.blocks(O, i, kg, sim.T)) { const c = w.cellAt(O.x[i], O.y[i]); cnt.set(c, (cnt.get(c) || 0) + 1); }
  let spot = null, bn = 0; for (const [c, n] of cnt) { if (n <= bn) continue; const x = (c % w.W + 0.5) * CELL, y = (Math.floor(c / w.W) + 0.5) * CELL, d = w.drinkD(x, y, kg); if (d < 40 || d > 90 || !w.canWalk(x, y, { m: kg }) || !w.onMain(x, y, kg)) continue; bn = n; spot = [x, y]; }
  assert.ok(spot, 'such a place');
  // (each where a tyrant may stand, clear of trunks and boulders, as a run's own animals are placed)
  const T = []; for (const [dx, dy] of [[0, 0], [4, 2], [-3, 4], [2, -4]]) { let x = spot[0] + dx, y = spot[1] + dy;
    for (let k = 0; k < 200; k++) { const r = 0.5 * k, an = k * 2.39996, px = spot[0] + dx + Math.cos(an) * r, py = spot[1] + dy + Math.sin(an) * r; if (w.canWalk(px, py, { m: kg }) && !P.inObstacle(O, sim.T, px, py, 0, 2.7, 1.3, kg)) { x = px; y = py; break; } }
    const a = put(sim, 'tyrant', x, y, 1, { water: 0.15, tired: 0 }); a.h = 0; T.push(a); }
  for (const a of T) a.energy = a.eMax;
  run(sim, 900);
  assert.equal(T.filter((a) => a.alive && a.water > 0.5).length, 4, 'drank, at ' + spot.map(Math.round) + ' (' + bn + ' trunks in its square): ' + T.map((a) => a.water.toFixed(2)).join(' '));
});
test('round three: a body standing on ground too steep for it (grown past a tonne on a lighter body\'s slope) scrambles off', { skip: !landFile('dino-island-seed7') && 'no land file here' }, () => {
  const L2 = landFile('dino-island-seed7'), sim = makeSim({ seed: 5, species: nobody, world: { land: 'dino-island-seed7' }, costs: { handDeath: 0 } }, { land: L2 }), w = sim.world;
  // (searched for on whatever island is loaded: a spot a 100 kg body may stand on and an 8-tonne one may not, between 35 and 38
  // degrees, whose nearest ground for the big body is a few metres off and on its main stretch)
  let spot = null; for (let i = 0; i < 400000 && !spot; i++) { const x = 400 + (i * 7919 % 2400), y = 400 + (i * 104729 % 2400); if (w.canWalk(x, y, { m: 8000 }) || !w.canWalk(x, y, { m: 100 }) || w.slopeAt(x, y) <= 35 || w.slopeAt(x, y) > 38) continue; const p = w.nearOpen(x, y, 8000); if (p && Math.hypot(p[0] - x, p[1] - y) < 12 && w.onMain(p[0], p[1], 8000)) spot = [x, y]; }
  assert.ok(spot, 'such a spot');
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const c = w.cellAt(spot[0] + dx * 20, spot[1] + dy * 20); for (let l = 0; l < 3; l++) w.amt[l][c] = 0; }   // (nothing to eat there: it must walk)
  const a = put(sim, 'horned', spot[0], spot[1], 1, { water: 1 }); a.energy = a.eMax * 0.4;
  run(sim, 600);
  assert.ok(w.canWalk(a.x, a.y, a) && w.onMain(a.x, a.y, a.m), 'on its own ground again after ten minutes: at ' + a.x.toFixed(0) + ', ' + a.y.toFixed(0) + ' from ' + spot.map(Math.round));
});

// ---------------------------------------------------------------- round four: the hunters hunt ----
test('round four: bodies rot sooner: about a third of a carcass\'s meat is still fit after "Days a carcass lasts", and by twice that it is gone', async () => {
  const { die } = await import('../behaviour.js?v=32');
  const sim = stage(), [x, y] = landSpot(sim, 6), a = put(sim, 'duckbill', x, y);
  assert.equal(sim.T.rotDays, 2, 'two days on a hot island');
  const c = die(sim, a, 0); assert.ok(c && c.meat > 1000, 'a carcass of ' + (c && c.meat.toFixed(0)) + ' kg');
  run(sim, DAY_SECS * sim.T.rotDays); const left = c.meat / c.kg0; assert.ok(left > 0.3 && left < 0.42, 'a third left: ' + left.toFixed(2));
  run(sim, DAY_SECS * sim.T.rotDays + 60); assert.equal(sim.carcasses.includes(c), false, 'gone');
});
test('round four: the old are frail: slower, weaker, easier to hurt and shorter of breath; at 0 only speed and strength fall', async () => {
  const A = await import('../animals.js?v=32');
  for (const frail of [0.5, 0]) {
    // (round five's failing days off, so only round four's rule is weighed here)
    const sim = stage({ costs: { oldFrail: frail, oldShare: 0, oldFail: 0 } }), [x, y] = landSpot(sim, 6), prime = put(sim, 'runner', x, y), old = put(sim, 'runner', x + 5, y);
    old.g.set(prime.g); prime.born = sim.tick - Math.round(0.5 * prime.lifeSteps); old.born = sim.tick - Math.round(0.99 * old.lifeSteps); old.lifeSteps = prime.lifeSteps;
    A.fitMass(sim, prime); A.fitMass(sim, old);
    assert.ok(old.vtop < prime.vtop * 0.6 && old.strike < prime.strike * 0.6, 'slower and weaker');
    if (frail) { assert.ok(old.tough < prime.tough * 0.6 && old.windSecs < prime.windSecs * 0.6, 'easier to hurt and shorter of breath: ' + (old.tough / prime.tough).toFixed(2)); }
    else { assert.ok(Math.abs(old.tough / prime.tough - 1) < 0.01 && Math.abs(old.windSecs / prime.windSecs - 1) < 0.01, 'as round three'); }
  }
});
test('round four: a hunter weighing a herd picks out its old one', async () => {
  const A = await import('../animals.js?v=32'); let oldFirst = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const sim = stage({ seed }), [x, y] = landSpot(sim, 6), herd = [];
    for (let i = 0; i < 5; i++) { const b = put(sim, 'duckbill', x + (i % 3) * 8, y + Math.floor(i / 3) * 8, 1, { water: 1 }); b.energy = b.eMax; herd.push(b); }
    // (its body as the old one's age gives it)
    const old = herd[4]; old.born = sim.tick - Math.round(0.93 * old.lifeSteps); A.fitMass(sim, old);
    const t = put(sim, 'tyrant', x - 120, y, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax * 0.3;
    const end = sim.tick + secs(600); let first = null; while (sim.tick < end && !first) { sim.runTo(sim.tick + 2); if ((t.state === STALK || t.state === CHASE) && herd.includes(t.target)) first = t.target; }
    if (first === old) oldFirst++;
  }
  assert.ok(oldFirst >= 5, 'the old one first in ' + oldFirst + ' of 6');
});
test('round four: easiest worth having: a hungry raptor pack takes a lone grown three-horn by its sides only when nothing easier is in reach; fed, it lets it be', () => {
  const scene = (fed, easier, choice = 1) => {
    const sim = stage({ seed: 3, costs: { preyChoice: choice } }), [x, y] = landSpot(sim, 6), horn = put(sim, 'horned', x, y, 1, { water: 1, sex: 0 }); horn.energy = horn.eMax;
    const other = easier ? put(sim, 'domehead', x - 195, y, 0.3, { water: 1 }) : null; if (other) other.energy = other.eMax;
    const R = []; for (let i = 0; i < 5; i++) { const r = put(sim, 'raptor', x - 125 + i * 2, y + i, 1, { water: 1, tired: 0, wind: 1 }); r.energy = r.eMax * fed; R.push(r); }
    const end = sim.tick + secs(240); let first = null; while (sim.tick < end && !first) { sim.runTo(sim.tick + 2); const h = R.find((r) => (r.state === STALK || r.state === CHASE) && r.target); if (h) first = h.target; }
    run(sim, 240, () => !horn.alive);
    return { first, horn, side: sim.tally[R[0].k].sideBlows, big: sim.tally[R[0].k].bigHunts };
  };
  const hungry = scene(0.3, false); assert.equal(hungry.first, hungry.horn, 'starving with nothing else in reach, they go for it'); assert.ok(hungry.big >= 1 && hungry.side > 0, 'by its sides: ' + hungry.side + ' blows from the side');
  const fed = scene(0.75, false); assert.equal(fed.first, null, 'a quarter empty, they let it be');
  const choice = scene(0.3, true); assert.ok(choice.first && choice.first !== choice.horn, 'with a young dome-head in reach they take that first');
  const before = scene(0.3, false, 0); assert.notEqual(before.first, before.horn, 'round three (0): never');
});
test('round four: on the island each family starts on one stretch of ground', { skip: !landFile('dino-island-seed7') && 'no land file here' }, () => {
  const L2 = landFile('dino-island-seed7');
  for (const seed of [1005, 2004, 3003]) { const sim = makeSim({ seed, world: { land: 'dino-island-seed7' } }, { land: L2 }), w = sim.world;
    for (const k of new Set(sim.animals.map((a) => a.k))) { const fam = sim.animals.filter((a) => a.k === k), kg = Math.max(...fam.map((a) => a.adult)); const s = new Set(fam.map((a) => w.stretchAt(a.x, a.y, kg))); assert.equal(s.size, 1, SPECIES[k].id + ' on seed ' + seed + ' starts on ' + s.size + ' stretches'); } }
});
test('round four: the run log\'s columns and rows line up, with the hunting counted by age', () => {
  const sim = stage({ species: { ...nobody, raptor: { on: true, n: 4 }, runner: { on: true, n: 8 } } }); run(sim, DAY_SECS * 4 + 5);
  assert.ok(sim.log.rows.length > 0, 'a year logged');
  for (const r of sim.log.rows) assert.equal(r.length, sim.log.cols.length);
  for (const k of ['a_day_kills_of_young', 'a_day_kills_of_grown', 'a_day_kills_of_old', 'own_kill_share', 'a_day_big_hunts', 'killed_runner_old']) assert.ok(sim.log.cols.some((c) => c[0] === k), k);
});

// ---------------------------------------------------------------- round five: the very old fall to hunters ----
test('round five: each animal\'s time runs out at its own age, on the old daily roll\'s odds', async () => {
  const A = await import('../animals.js?v=32'), N = 20000, ends = [];
  for (let i = 0; i < N; i++) ends.push(A.endShare((i + 0.5) / N));
  const by = (t) => ends.filter((e) => e <= t).length / N;
  // (the daily roll leaves alive at t a share e^-(e^((t-1)/0.1) - e^-2.5) of those that reached three-quarters of the span)
  for (const t of [0.85, 0.9, 1, 1.1]) { const want = 1 - Math.exp(-(Math.exp((t - 1) / 0.1) - Math.exp(-2.5))); assert.ok(Math.abs(by(t) - want) < 0.01, 'gone by ' + t + ': ' + by(t).toFixed(3) + ' against ' + want.toFixed(3)); }
  assert.ok(Math.min(...ends) >= 0.75, 'none before three-quarters of the span');
  // (and its own: drawn from its number and the run's seed, the same every time, without the run's random numbers)
  const sim = stage(), [x, y] = landSpot(sim, 6), a = put(sim, 'runner', x, y), b = put(sim, 'runner', x + 5, y), st = sim.rng.state;
  A.fitGenes(sim, a); assert.equal(sim.rng.state, st, 'no random number drawn'); assert.notEqual(a.endK, b.endK);
  const again = stage(), a2 = put(again, 'runner', x, y); assert.equal(a2.endK, a.endK, 'same seed, same number, same end');
});
test('round five: the very old fail: in its last days it grows slow, weak, short of breath and easy to hurt; at 0 nothing more fails', async () => {
  const A = await import('../animals.js?v=32');
  for (const days of [3, 0]) {
    const sim = stage({ costs: { oldShare: 0, oldFail: days, oldLate: 0 } }), [x, y] = landSpot(sim, 6), a = put(sim, 'duckbill', x, y), L = a.lifeSteps;
    const at = (left) => { a.born = sim.tick - Math.round(a.endK * L - left); A.fitMass(sim, a); return { v: a.vtop, s: a.strike, t: a.tough, w: a.windSecs }; };
    const before = at(TPD * 3.5), start = at(TPD * 3), end = at(1);
    if (days) {
      assert.ok(Math.abs(start.v / before.v - 1) < 0.15, 'not yet failing three days out: ' + (start.v / before.v).toFixed(2));
      for (const q of ['v', 's', 't', 'w']) assert.ok(end[q] < start[q] * 0.45, q + ' at the end against the start of its failing days: ' + (end[q] / start[q]).toFixed(2));
      assert.ok(a.walk > 0.3, 'it still walks: ' + a.walk.toFixed(2) + ' m a second');
    } else { const off = stage({ costs: { oldShare: 0, oldFail: 0, oldFailBy: 0 } }), b = put(off, 'duckbill', x, y); b.g.set(a.g); b.born = a.born; b.lifeSteps = L; A.fitMass(off, b); assert.equal(b.vtop, end.v, 'round four'); assert.equal(b.tough, end.t); }
  }
});
test('round five: one not taken dies of old age when its time runs out, not before', () => {
  const sim = stage({ costs: { oldShare: 0, oldFail: 3, oldLate: 0 } }), [x, y] = landSpot(sim, 6), a = put(sim, 'runner', x, y, 1, { water: 1 }); a.energy = a.eMax;
  a.born = sim.tick - Math.round(a.endK * a.lifeSteps - TPD * 1.5);
  run(sim, DAY_SECS * 1.2); assert.ok(a.alive, 'alive with half a day left');
  run(sim, DAY_SECS * 1.4); assert.ok(!a.alive, 'gone once its time ran out'); assert.equal(a.cause, 0, 'of old age');
  assert.equal(sim.tally[a.k].veryOld[0], 1, 'counted as a very old one that died of old age');
});
// (round seventeen: at the raptors' old speed as before, then at the new: a faster pack can catch a healthy runner too, so it goes for
// the old one first less often, 26 of 40 against 38, still far more than the 10 of 40 of no choosing, and takes it as surely)
for (const [raptorSpeed, seeds, firstLeast, takenLeast] of [[1, 4, 3, 3], [1.2, 20, 9, 18]]) test('round five: a hunter takes a very old plant eater in its failing days, and goes for it first (raptors\' speed ' + raptorSpeed + ')', async () => {
  const A = await import('../animals.js?v=32'); let taken = 0, firstOld = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const sim = stage({ seed, costs: { oldShare: 0, oldFail: 3, oldLate: 0, raptorSpeed } }), [x, y] = landSpot(sim, 6), herd = [];
    for (let i = 0; i < 4; i++) { const b = put(sim, 'runner', x + (i % 2) * 8, y + Math.floor(i / 2) * 8, 1, { water: 1 }); b.energy = b.eMax; herd.push(b); }
    // (a day and a fifth before its time runs out: well into its failing days)
    const old = herd[3]; old.born = sim.tick - Math.round(old.endK * old.lifeSteps - TPD * 1.2); A.fitMass(sim, old);
    const R = []; for (let i = 0; i < 3; i++) { const r = put(sim, 'raptor', x - 120 + i * 3, y + i, 1, { water: 1, tired: 0, wind: 1 }); r.energy = r.eMax * 0.4; R.push(r); }
    let first = null;
    run(sim, 900, () => { if (!first) { const h = R.find((r) => (r.state === STALK || r.state === CHASE) && herd.includes(r.target)); if (h) first = h.target; } return !old.alive; });
    if (first === old) firstOld++; if (!old.alive && old.cause === 3) taken++;
  }
  assert.ok(firstOld >= firstLeast, 'the pack went for it first in ' + firstOld + ' of ' + seeds); assert.ok(taken >= takenLeast, 'taken by the pack in ' + taken + ' of ' + seeds);
});
test('round five: the run log counts how the very old died', () => {
  const sim = stage({ species: { ...nobody, raptor: { on: true, n: 4 }, runner: { on: true, n: 8 } } }); run(sim, DAY_SECS * 4 + 5);
  for (const r of sim.log.rows) assert.equal(r.length, sim.log.cols.length);
  for (const k of ['very_old_died_old_age', 'very_old_died_hunter', 'very_old_died_other']) assert.ok(sim.log.cols.some((c) => c[0] === k), k);
});
test('round five: a sure kill is sure meat: with it on, hungry raptors take a very old runner near them over a carcass farther off; off, the carcass', async () => {
  const A = await import('../animals.js?v=32'), { die } = await import('../behaviour.js?v=32');
  const scene = (sure) => {
    const sim = stage({ seed: 4, costs: { oldShare: 0, oldFail: 3, oldLate: 0, sureKill: sure, bodyFirst: 0, packSize: 0, packGather: 0, cutOut: 0 } }), [x, y] = landSpot(sim, 6);
    // (round eleven: a body of the 3 t the scene was made with; a real-sized 3.8 t duck-bill is past what three raptors open)
    const body = put(sim, 'duckbill', x + 220, y); body.m = 2955; die(sim, body, 0);
    const old = put(sim, 'runner', x - 50, y, 1, { water: 1 }); old.energy = old.eMax; old.born = sim.tick - Math.round(old.endK * old.lifeSteps - TPD * 0.5); A.fitMass(sim, old);
    // (fed for their first looks, so they know each other as a pack; then hungry)
    const R = []; for (let i = 0; i < 3; i++) { const r = put(sim, 'raptor', x + i * 3, y + i, 1, { water: 1, tired: 0, wind: 1 }); r.energy = r.eMax; R.push(r); }
    run(sim, 12); for (const r of R) { r.energy = r.eMax * 0.6; r.thinkAt = sim.tick; wake(sim, r); }
    let first = null; run(sim, 120, () => { const h = R.find((r) => ((r.state === STALK || r.state === CHASE) && r.target === old) || r.food); if (h) first = h.food ? 'carcass' : 'kill'; return first !== null; });
    return first;
  };
  assert.equal(scene(0.85), 'kill', 'on: the sure kill'); assert.equal(scene(0), 'carcass', 'off (round four): the carcass');
});

// ---------------------------------------------------------------- round six: a tougher world, tried several ways ----
test('round six: the very old live on: with "The very old live on" its end comes that many days later, and its failing with it', async () => {
  const A = await import('../animals.js?v=32');
  const sim = stage({ costs: { oldShare: 0, oldFail: 6, oldLate: 2 } }), [x, y] = landSpot(sim, 6), a = put(sim, 'runner', x, y, 1, { water: 1 }); a.energy = a.eMax;
  const drawn = a.endK * a.lifeSteps;
  assert.equal(A.endTick(sim, a), drawn + 2 * TPD, 'two days after the end drawn at birth');
  a.born = sim.tick - Math.round(drawn); assert.ok(Math.abs(A.failOf(sim, a) - 4 / 6) < 0.01, 'at the drawn end it is four of its six failing days in: ' + A.failOf(sim, a).toFixed(3));
  a.born = sim.tick - Math.round(drawn - 3.5 * TPD); assert.ok(A.failOf(sim, a) > 0, 'its failing starts earlier: three and a half days before the drawn end');
  a.born = sim.tick - Math.round(drawn + TPD * 0.5); A.fitMass(sim, a);
  run(sim, DAY_SECS * 1.2); assert.ok(a.alive, 'alive past the drawn end, with half a day of its two left');
  run(sim, DAY_SECS * 1.4); assert.ok(!a.alive, 'gone once the later end came'); assert.equal(a.cause, 0, 'of old age');
});
test('round six: no death of old age: past its end it lives on at its weakest, still walking at a walk, until something kills it', async () => {
  const A = await import('../animals.js?v=32');
  for (const k of ['runner', 'horned']) {
    const sim = stage({ costs: { oldShare: 0, oldFail: 3, oldNever: 1 } }), [x, y] = landSpot(sim, 6), a = put(sim, k, x, y, 1, { water: 1 }); a.energy = a.eMax;
    const walk0 = a.walk, v0 = a.vtop;
    a.born = sim.tick - Math.round(A.endTick(sim, a) + TPD * 0.5); A.fitMass(sim, a);
    assert.equal(A.failOf(sim, a), 1, 'at its weakest');
    assert.ok(a.vtop < v0 * 0.6, k + ': much slower than in its prime: ' + (a.vtop / v0).toFixed(2));
    assert.ok(a.walk >= walk0 * 0.97, k + ': still walks at a walk: ' + a.walk.toFixed(2) + ' against ' + walk0.toFixed(2));
    run(sim, DAY_SECS * 3); assert.ok(a.alive, k + ': alive three days past its end'); assert.equal(sim.tally[a.k].veryOld[0], 0, 'none died of old age');
  }
  // (off: its time runs out as in round five)
  const sim = stage({ costs: { oldShare: 0, oldFail: 3, oldNever: 0 } }), [x, y] = landSpot(sim, 6), b = put(sim, 'runner', x, y, 1, { water: 1 }); b.energy = b.eMax;
  b.born = sim.tick - Math.round(A.endTick(sim, b) - TPD * 0.2); run(sim, DAY_SECS * 1.2); assert.ok(!b.alive && b.cause === 0, 'off: dies of old age');
});
test('round six: the run log says how far animals roam and what hunters have near them', () => {
  const sim = stage({ species: { ...nobody, raptor: { on: true, n: 4 }, runner: { on: true, n: 8 } } }); run(sim, DAY_SECS * 4 + 5);
  for (const r of sim.log.rows) assert.equal(r.length, sim.log.cols.length);
  const col = (n) => sim.log.cols.findIndex((c) => c[0] === n), rap = sim.log.rows.find((r) => r[1] === 'raptor');
  for (const n of ['roam_day', 'roam_day_hungry', 'roam_home', 'near_prey_share', 'near_very_old_share']) assert.ok(col(n) >= 0, n);
  assert.ok(rap[col('roam_day')] > 0, 'raptors moved between their looks: ' + rap[col('roam_day')]);
  assert.ok(rap[col('near_prey_share')] >= 0 && rap[col('near_prey_share')] <= 1);
});

// ---------------------------------------------------------------- round eight: the Little scavenger ----
test('round eight: a nest raider eats at its own rate: a little scavenger at a big nest breaks one egg at a time and eats only what it can bite (round eleven: it raids no nests now, so here it is given eggs)', async () => {
  const { DAYX } = await import('../world.js?v=32');
  const S = SPECIES[kindIndex('scavenger')], was = S.eats; S.eats = { ...was, eggs: 0.7 }; let sim, a, x, y;
  try { sim = stage(); [x, y] = landSpot(sim, 6); a = put(sim, 'scavenger', x, y, 1, { water: 1 }); } finally { S.eats = was; } a.energy = 0.3 * a.eMax;
  const each = 4.7, nest = { sexes: null, x: x + 2, y, cell: sim.world.cellAt(x + 2, y), bank: a.bank, lin: 99, k: kindIndex('duckbill'), n: 20, each, momG: a.g, dadG: a.g, mom: null, mother: null, momId: 0, dadId: 0, laid: sim.tick, hatchAt: sim.tick + TPY, lossAt: sim.tick + TPY, gen: 1, alive: true, atGround: false };
  sim.nests.push(nest); const e0 = a.energy; let t0 = -1, t1 = -1;
  // (looked at every half second: when it first took a mouthful, and when it was full)
  const end = sim.tick + secs(300); while (sim.tick < end && t1 < 0) { sim.runTo(sim.tick + 1); if (t0 < 0 && a.energy > e0 + 1) t0 = sim.tick; if (a.energy >= a.eMax * 0.97) t1 = sim.tick; }
  const ateKcal = a.energy - e0, per = sim.T.eggFood * a.eff[7] * 0.8, ateKg = ateKcal / per;
  assert.ok(t0 >= 0 && t1 >= 0, 'it raided the nest and filled up');
  // (filling up took at least as long as its bite allows: the old rule swallowed a whole egg in one step)
  const need = ateKg * 0.9 / (a.meatBite / 60 * DAYX) - 20; assert.ok((t1 - t0) * TICK >= need, `full in ${((t1 - t0) * TICK).toFixed(1)} s, its bite needs about ${need.toFixed(0)} s or more`);
  assert.ok(ateKcal > 0, 'it raided the nest');
  assert.ok(20 - nest.n <= Math.ceil(ateKg / each) + 1, `eggs broken ${20 - nest.n} for ${ateKg.toFixed(2)} kg eaten (an egg is ${each} kg)`);
  assert.ok(a.energy <= a.eMax + 1e-6, 'never past full');
});
test('round eight: the Little scavenger, about 3 kg, a family by the family rule, a meat eater that lives on insects and carcasses (round twelve: on by default, with its buffs)', () => {
  const S = SPECIES[kindIndex('scavenger')]; assert.ok(S.on && S.small, 'on by default, one of the small kinds (round twelve)');
  const T = C.tableWith(), b = C.bodyOf(genesOf(S), T, null, true);
  assert.ok(b.adult > 2 && b.adult < 4, 'about 3 kg grown, like Compsognathus: ' + b.adult.toFixed(2));
  assert.ok(C.familyOf(b.adult, T) >= 10, 'small kinds have bigger families');
  const sim = stage({ species: { ...nobody, scavenger: { on: true } } }), a = sim.animals.find((q) => q.k === kindIndex('scavenger'));
  for (const f of [3, 5, 6]) assert.ok((a.eats & (1 << f)) !== 0, 'eats food ' + f);
  for (const f of [0, 1, 2, 7]) assert.ok((a.eats & (1 << f)) === 0, 'no plants, no eggs ' + f);
});

// ---------------------------------------------------------------- round nine: the Club-tail and the Plate-back ----
test('round nine: the Club-tail and the Plate-back, on by default, with real weights, families by the family rule, armour by his rule, plant eaters with tail weapons', () => {
  const T = C.tableWith(), club = SPECIES[kindIndex('clubtail')], plate = SPECIES[kindIndex('plateback')];
  assert.ok(club.on && plate.on, 'both on by default');
  const bc = C.bodyOf(genesOf(club), T), bp = C.bodyOf(genesOf(plate), T);
  assert.ok(bc.adult > 4800 && bc.adult < 8000, 'a club-tail weighs what a real Ankylosaurus did (4.8 to 8 t): ' + bc.adult.toFixed(0));
  assert.ok(bp.adult > 3500 && bp.adult < 7000, 'a plate-back weighs what a real Stegosaurus did (3.5 to 7 t): ' + bp.adult.toFixed(0));
  for (const b of [bc, bp]) assert.ok(C.familyOf(b.adult, T) >= 4 && C.familyOf(b.adult, T) <= 5, 'a big kind\'s small family');
  const sim = stage({ species: { ...nobody, clubtail: { on: true }, plateback: { on: true } } });
  const ct = sim.animals.find((q) => q.k === kindIndex('clubtail') && q.grow >= 1), pb = sim.animals.find((q) => q.k === kindIndex('plateback') && q.grow >= 1);
  // (a grown club-tail stops about 70% of a blow from any side, a plate-back about 28%: toughness against a plain body of its weight)
  const stops = (a) => 1 - Math.pow(a.m, 0.67) / a.tough;
  assert.ok(Math.abs(stops(ct) - 0.7) < 0.04, 'the club-tail stops about 70% all round: ' + stops(ct).toFixed(2));
  assert.ok(Math.abs(stops(pb) - 0.28) < 0.04, 'the plate-back about 28%: ' + stops(pb).toFixed(2));
  for (const a of [ct, pb]) { assert.equal(a.frontK, 1, 'no guarded front'); assert.ok((a.eats & 7) !== 0 && (a.eats & (64 | 32 | 128)) === 0, 'plants only'); }
});
test('round nine: tail weapons strike behind: a club-tail standing its ground turns its back on a tyrant and clubs it; at 0 it faces it', () => {
  for (const on of [1, 0]) {
    const sim = stage({ costs: { tailBlow: on } }), [x, y] = landSpot(sim, 6);
    const ct = put(sim, 'clubtail', x, y, 1, { water: 1 }), rex = put(sim, 'tyrant', x + 9, y, 1, { water: 1 }); ct.energy = ct.eMax; rex.energy = rex.eMax;
    rex.state = REST; rex.thinkAt = 1e15; rex.next = 1e15; ct.state = FIGHT; ct.target = rex; ct.why = 8; ct.thinkAt = 1e15; ct.h = 0;
    // (looked at every half second until the first blow lands: which way it faces as it strikes)
    const h0 = rex.health, end = sim.tick + secs(12); while (sim.tick < end && rex.health >= h0) sim.runTo(sim.tick + 1);
    const toRex = Math.atan2(rex.y - ct.y, rex.x - ct.x), c = Math.cos(ct.h - toRex);
    assert.ok(rex.health < h0, (on ? 'tail first' : 'head first') + ': the tyrant was struck: ' + rex.health.toFixed(2));
    if (on) assert.ok(c < -0.7, 'its back to the tyrant: ' + c.toFixed(2)); else assert.ok(c > 0.7, 'facing the tyrant: ' + c.toFixed(2));
    if (on) assert.ok(sim.tally[ct.k].tailBlows > 0, 'counted as blows tail first');
  }
});
test('round nine: each hunter its own share of food at rest: "Tyrants burn less" changes the tyrants\' food alone, "Raptors burn less" the raptors\'', () => {
  const at = (over) => { const sim = stage({ species: { ...nobody, tyrant: { on: true }, raptor: { on: true } }, costs: over }); const r = (id) => sim.animals.find((q) => q.k === kindIndex(id) && q.grow >= 1); return { t: r('tyrant'), r: r('raptor') }; };
  const a = at({ restTyrant: 0.6, restRaptor: 0.6 }), b = at({ restTyrant: 0.8, restRaptor: 0.6 }), c = at({ restTyrant: 0.6, restRaptor: 0.8 });
  assert.ok(Math.abs(b.t.restSec / a.t.restSec - 0.8 / 0.6) < 1e-6 && Math.abs(b.t.moveK / a.t.moveK - 0.8 / 0.6) < 1e-6, 'the tyrant burns a third more, at rest and moving');
  assert.ok(Math.abs(b.r.restSec / a.r.restSec - 1) < 1e-9, 'the raptor as before');
  assert.ok(Math.abs(c.r.restSec / a.r.restSec - 0.8 / 0.6) < 1e-6 && Math.abs(c.t.restSec / a.t.restSec - 1) < 1e-9, 'and the other way about');
});

// ---------------------------------------------------------------- round ten: old age as a share of life, hiding, the easier meal ----
// (round twelve: the round-ten scenes test round ten's numbers, so the round-twelve buffs of the small kinds are off in them)
const R12SMALL0 = { smallBreed: 0, smallHide: 0, smallWary: 0, shunRaptors: 0, scavSpeed: 1, raptorSpeed: 1, smallAway: 0, smallLeave: 0, smallSpread: 0 };   // (round seventeen: the little scavenger and the raptors at their old speeds, so rounds ten and twelve are tested as they were; round eighteen: and the small kinds' ways of getting away off)
const HIDE = { smallFind: 0.5, brushHide: 0.7, grassHide: 0.6, lieLow: 0.6, toCover: 1, ...R12SMALL0 };
// (all of round ten's hiding and meal numbers at 0: as round nine)
const R10OFF = { smallFind: 0, brushHide: 0, grassHide: 0, lieLow: 0, toCover: 0, bodyFirst: 0, mealOK: 0, hardLast: 0, backOff: 0, ...R12SMALL0 };
test('round ten: old age is a share of each kind\'s life: with "Old age, a share of life" at a half, failing starts half way through and deepens to the end, long-lived kinds failing longer', async () => {
  const A = await import('../animals.js?v=32');
  const sim = stage({ costs: { oldShare: 0.5, oldLate: 0 } }), [x, y] = landSpot(sim, 6);
  for (const id of ['runner', 'tyrant']) {
    const a = put(sim, id, x, y), end = A.endTick(sim, a), at = (f) => { a.born = sim.tick - Math.round(end * f); return A.failOf(sim, a); };
    assert.equal(at(0.45), 0, id + ': not failing before half its life'); assert.ok(Math.abs(at(0.75) - 0.5) < 0.01, id + ': half way through its failing at three quarters of its life');
    assert.ok(at(0.99) > 0.97, id + ': all but fully failed at the end');
    // (slower and weaker gradually, the further in)
    const vAt = (f) => { at(f); A.fitMass(sim, a); return a.vtop; }; const v1 = vAt(0.4), v2 = vAt(0.6), v3 = vAt(0.8), v4 = vAt(0.98);
    assert.ok(v1 > v2 && v2 > v3 && v3 > v4, id + ': top speed falls step by step: ' + [v1, v2, v3, v4].map((v) => v.toFixed(1)).join(' '));
  }
  const r = put(sim, 'runner', x, y), t = put(sim, 'tyrant', x, y);
  assert.ok(A.endTick(sim, t) * 0.5 > A.endTick(sim, r) * 0.5 * 1.5, 'a tyrant\'s failing years are longer than a runner\'s, as its life is');
  const off = stage({ costs: { oldShare: 0, oldFail: 0 } }), b = put(off, 'runner', x, y); b.born = off.tick - Math.round(A.endTick(off, b) * 0.9); assert.equal(A.failOf(off, b), 0, 'both off: no failing');
});
test('round ten: small bodies are hard to find: a raptor finds a scavenger lying still 45 m off with the hiding numbers at 0, and not with them on', () => {
  for (const on of [0, 1]) { let found = 0;
    for (let seed = 1; seed <= 4; seed++) { const sim = stage({ seed, costs: on ? HIDE : R10OFF }), [x, y] = landSpot(sim, 6);
      const s = put(sim, 'scavenger', x, y, 1, { water: 1 }); s.state = REST; s.thinkAt = 1e15; s.next = 1e15; s.energy = s.eMax;
      const r = put(sim, 'raptor', x - 45, y, 1, { water: 1, tired: 0, wind: 1 }); r.energy = r.eMax * 0.3;
      // (round eleven: found means found from afar; a raptor that wanders on until it all but treads on it (3 m off, seed 1 with
      // the real-sized bodies) has not found it by nose or eye from 45 m)
      run(sim, 120, () => r.target === s && (r.state === STALK || r.state === CHASE)); if (r.target === s && Math.hypot(r.x - s.x, r.y - s.y) > 10) found++;
      if (on) assert.ok(s.findK < 0.25, 'a scavenger is found from under a quarter as far: ' + s.findK.toFixed(2)); }
    if (on) assert.equal(found, 0, 'on: found in ' + found + ' of 4'); else assert.equal(found, 4, 'off: found in ' + found + ' of 4');
  }
  const sim = stage({ costs: HIDE }), [x, y] = landSpot(sim, 6), t = put(sim, 'tyrant', x, y);
  assert.equal(t.findK, 1, 'a big body is found as before');
});
test('round ten: brush hides the small: thick brush hides a scavenger to under two fifths, a raptor less, a runner (taller than the brush) not at all', async () => {
  const { hideAt } = await import('../behaviour.js?v=32'), { LAYER_CAP: LC } = await import('../world.js?v=32');
  const sim = stage({ costs: HIDE }), [x, y] = landSpot(sim, 6), w = sim.world, c = w.cellAt(x, y), ps = w.plantScale * (sim.S.world.plants || 1);
  w.amt[SHRUB][c] = LC[SHRUB] * ps; w.amt[LOW][c] = 0; w.forest[c] = 0;
  const sc = put(sim, 'scavenger', x, y), ru = put(sim, 'raptor', x, y), ty = put(sim, 'runner', x, y);
  const h = (a) => hideAt(sim, a, c);
  assert.ok(h(sc) < 0.4, 'scavenger ' + h(sc).toFixed(2)); assert.ok(h(ru) > h(sc) && h(ru) < 1, 'raptor ' + h(ru).toFixed(2)); assert.equal(h(ty), 1, 'runner');
  w.amt[SHRUB][c] = 0; assert.equal(h(sc), 1, 'no brush, no hiding');
});
test('round ten: run for cover: a scavenger with raptors coming runs to thick brush near by and lies low there; at 0 it runs off in the open', async () => {
  const { WHY_TO_COVER, WHY_LIE_LOW } = await import('../behaviour.js?v=32');
  for (const on of [0, 1]) { const seen = { cover: 0, flee: 0 };
    for (const seed of [1, 2, 5]) { const sim = stage({ seed, costs: on ? HIDE : R10OFF }), [x, y] = landSpot(sim, 6), w = sim.world, ps = w.plantScale * (sim.S.world.plants || 1);
      // (a strip of thick brush 40 m off, on the far side from the hunters)
      const cx = Math.floor((x + 40) / CELL), cy = Math.floor(y / CELL); for (let dy = -1; dy <= 1; dy++) { const c = (cy + dy) * w.W + cx; w.cap[SHRUB][c] = 700; w.amt[SHRUB][c] = 700 * ps; }
      const s = put(sim, 'scavenger', x, y, 1, { water: 1 }); s.energy = s.eMax;
      for (let i = 0; i < 3; i++) { const r = put(sim, 'raptor', x - 70 + i * 3, y + i * 3, 1, { water: 1, tired: 0, wind: 1 }); r.energy = r.eMax * 0.3; }
      let first = null; run(sim, 120, () => { if (s.why === WHY_TO_COVER || s.why === WHY_LIE_LOW) first = 'cover'; else if (s.state === FLEE) first = 'flee'; return !s.alive || first !== null; });
      if (first) seen[first]++;
      if (on && first === 'cover') { run(sim, 20); assert.ok(!s.alive || Math.abs(s.x - (cx + 0.5) * CELL) < 16, 'it reached the brush: ' + Math.abs(s.x - (cx + 0.5) * CELL).toFixed(0) + ' m off'); } }
    if (on) assert.ok(seen.cover >= 2 && seen.flee === 0, 'on: ' + JSON.stringify(seen)); else assert.ok(seen.cover === 0 && seen.flee >= 1, 'off: ' + JSON.stringify(seen));
  }
});
test('round ten: only the small run for cover: a grown raptor with a tyrant coming does not go to the brush, as a scavenger does', async () => {
  const { WHY_TO_COVER, WHY_LIE_LOW } = await import('../behaviour.js?v=32');
  const seen = { scavenger: 0, raptor: 0 };
  for (const id of ['scavenger', 'raptor']) for (const seed of [1, 2, 5]) { const sim = stage({ seed, costs: HIDE }), [x, y] = landSpot(sim, 6), w = sim.world, ps = w.plantScale * (sim.S.world.plants || 1);
    const cx = Math.floor((x + 40) / CELL), cy = Math.floor(y / CELL); for (let dy = -1; dy <= 1; dy++) { const c = (cy + dy) * w.W + cx; w.cap[SHRUB][c] = 700; w.amt[SHRUB][c] = 700 * ps; }
    const s = put(sim, id, x, y, 1, { water: 1 }); s.energy = s.eMax;
    const t = put(sim, 'tyrant', x - 70, y, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax * 0.3;
    let hid = false; run(sim, 120, () => { if (s.why === WHY_TO_COVER || s.why === WHY_LIE_LOW) hid = true; return !s.alive || hid; });
    if (hid) seen[id]++; }
  assert.ok(seen.scavenger >= 2 && seen.raptor === 0, JSON.stringify(seen));
});
test('round ten: free meat first: hungry raptors take a body over a very old runner they are sure to catch; at 0 (round five) the sure kill', async () => {
  const A = await import('../animals.js?v=32'), { die } = await import('../behaviour.js?v=32');
  const scene = (first1) => {
    const sim = stage({ seed: 4, costs: { oldShare: 0, oldFail: 3, oldLate: 0, sureKill: 0.85, bodyFirst: first1, packSize: 0, packGather: 0, cutOut: 0 } }), [x, y] = landSpot(sim, 6);
    // (round eleven: a body of the 3 t the scene was made with; a real-sized 3.8 t duck-bill is past what three raptors open)
    const body = put(sim, 'duckbill', x + 220, y); body.m = 2955; die(sim, body, 0);
    const old = put(sim, 'runner', x - 50, y, 1, { water: 1 }); old.energy = old.eMax; old.born = sim.tick - Math.round(old.endK * old.lifeSteps - TPD * 0.5); A.fitMass(sim, old);
    const R = []; for (let i = 0; i < 3; i++) { const r = put(sim, 'raptor', x + i * 3, y + i, 1, { water: 1, tired: 0, wind: 1 }); r.energy = r.eMax; R.push(r); }
    run(sim, 12); for (const r of R) { r.energy = r.eMax * 0.6; r.thinkAt = sim.tick; wake(sim, r); }
    let first = null; run(sim, 120, () => { const h = R.find((r) => ((r.state === STALK || r.state === CHASE) && r.target === old) || r.food); if (h) first = h.food ? 'carcass' : 'kill'; return first !== null; });
    return [first, sim.tally[R[0].k].bodyFirst];
  };
  const on = scene(1), off = scene(0);
  assert.equal(on[0], 'carcass', 'on: the body'); assert.ok(on[1] > 0, 'counted'); assert.equal(off[0], 'kill', 'off: the sure kill');
});
test('round ten: a meal worth the chase: a raptor pack goes for a grown runner over a scavenger near by; at 0 mostly the scavenger', () => {
  const tally = (over) => { const out = { scavenger: 0, runner: 0 };
    // (round eighteen: the pack waits its first 12 seconds full, so with "Full hunters lie up" it would stroll off to a place to lie up first
    // and the scene's distances would change; this scene is about the weighing, so they wait where they are put, as before)
    for (let seed = 1; seed <= 8; seed++) { const sim = stage({ seed, costs: { ...over, fullLie: 0, smallAway: 0, smallLeave: 0, smallSpread: 0, packSize: 0, packGather: 0, cutOut: 0 } }), [x, y] = landSpot(sim, 6);
      const sc = put(sim, 'scavenger', x - 30, y + 5, 1, { water: 1 }), ru = put(sim, 'runner', x + 80, y - 5, 1, { water: 1 }); sc.energy = sc.eMax; ru.energy = ru.eMax;
      // (round fourteen: one pack, so one species: with "Species keep to their own" a Deinonychus and a Coelophysis do not hunt as one)
      const R = []; for (let i = 0; i < 3; i++) { const r = put(sim, 'raptor', x + i * 3, y + i, 1, { water: 1, tired: 0, wind: 1, form: 0 }); r.energy = r.eMax; R.push(r); }
      run(sim, 12); for (const r of R) { r.energy = r.eMax * 0.5; r.thinkAt = sim.tick; wake(sim, r); }
      run(sim, 120, () => { const h = R.find((r) => (r.state === STALK || r.state === CHASE) && (r.target === sc || r.target === ru)); if (h) out[h.target === sc ? 'scavenger' : 'runner']++; return !!h; }); }
    return out; };
  // (round eleven made the scavenger harder to see and warier; this scene is about the pack's weighing, so the round-ten scavenger)
  const S = SPECIES[kindIndex('scavenger')], was = [S.g[G.camouflage], S.g[G.caution]]; S.g[G.camouflage] = 0.55; S.g[G.caution] = 0.7;
  let on, off; try { on = tally({ ...R10OFF, mealOK: 0.25 }); off = tally(R10OFF); } finally { [S.g[G.camouflage], S.g[G.caution]] = was; }
  assert.ok(on.runner >= 6, 'on: ' + JSON.stringify(on)); assert.ok(off.scavenger >= 5, 'off: ' + JSON.stringify(off));
});
test('round ten: hard prey last: a tyrant passes over a grown plate-back for a young three-horn when the plate-back counts as hard; alone, it takes the plate-back', () => {
  const scene = (hl, young) => { const out = { hard: 0, easy: 0 };
    for (let seed = 1; seed <= 6; seed++) { const sim = stage({ seed, costs: { hardLast: hl } }), [x, y] = landSpot(sim, 6);
      const pb = put(sim, 'plateback', x - 40, y + 5, 1, { water: 1 }); pb.energy = pb.eMax;
      const yg = young ? put(sim, 'horned', x + 90, y - 5, 0.5, { water: 1 }) : null; if (yg) yg.energy = yg.eMax;
      const t = put(sim, 'tyrant', x, y, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax;
      run(sim, 12); t.energy = t.eMax * 0.3; t.thinkAt = sim.tick; wake(sim, t);
      run(sim, 300, () => { if ((t.state === STALK || t.state === CHASE) && (t.target === pb || (yg && t.target === yg))) { out[t.target === pb ? 'hard' : 'easy']++; return true; } return false; }); }
    return out; };
  const off = scene(0, true), on = scene(0.95, true), alone = scene(0.95, false);
  assert.equal(off.easy, 0, 'off: the plate-back: ' + JSON.stringify(off)); assert.ok(on.easy >= 2, 'on: the young one: ' + JSON.stringify(on)); assert.ok(alone.hard >= 5, 'nothing easier: the plate-back: ' + JSON.stringify(alone));
});
test('round ten: not the same one again soon: a tyrant that just backed off a plate-back leaves it be unless it is starving; at 0 it goes again', () => {
  const scene = (bo, e) => { let again = 0;
    for (let seed = 1; seed <= 4; seed++) { const sim = stage({ seed, costs: { backOff: bo } }), [x, y] = landSpot(sim, 6);
      const pb = put(sim, 'plateback', x - 40, y + 5, 1, { water: 1 }); pb.energy = pb.eMax;
      const t = put(sim, 'tyrant', x, y, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax;
      run(sim, 12); t.energy = t.eMax * e; t.boffRef = pb; t.boffT = sim.tick; t.thinkAt = sim.tick; wake(sim, t);
      if (run(sim, 120, () => (t.state === STALK || t.state === CHASE) && t.target === pb)) again++; }
    return again; };
  assert.equal(scene(1, 0.6), 0, 'on, a little hungry: left be'); assert.equal(scene(1, 0.05), 4, 'on, starving: goes again'); assert.equal(scene(0, 0.6), 4, 'off: goes again');
});
test('round ten: the run log has the new columns: bodies lying about, ran to cover, lay low, lost to hiding, body before a hunt, hard prey passed, backed off', () => {
  const sim = stage({ species: { ...nobody, raptor: { on: true, n: 4 }, runner: { on: true, n: 8 } }, costs: HIDE }); run(sim, DAY_SECS * 4 + 5);
  for (const r of sim.log.rows) assert.equal(r.length, sim.log.cols.length);
  for (const k of ['bodies_lying', 'a_day_ran_to_cover', 'a_day_lay_low', 'a_day_lost_hidden', 'a_day_body_before_hunt', 'a_day_hard_passed', 'a_day_backed_off']) assert.ok(sim.log.cols.some((c) => c[0] === k), k);
});

// ---------------------------------------------------------------- round eleven ----
// (the game's maker: "We should try to use the most accurate sizes for the dino lab and the game also")
import { weightOf, realLen, WEIGHTS } from '../real.js?v=32';
import { formFor, kindAdult, kindLen } from '../animals.js?v=32';
test('round eleven: every kind grows to its real weight and length (real.js, the Dino Models Lab\'s sizes.js)', () => {
  const T = C.tableWith();
  for (const sp of SPECIES) {
    const kg = C.adultMass(genesOf(sp), T), want = weightOf(sp.real);
    assert.ok(Math.abs(kg / want - 1) < 0.01, sp.id + ' grows to ' + kg.toFixed(0) + ' kg, the real ' + sp.real + ' ' + want + ' kg');
    assert.ok(Math.abs(kindAdult(sp, T) / kg - 1) < 1e-6);
    const len = kindLen(sp, kg, T); assert.ok(Math.abs(len - realLen(sp.real)) < 0.01, sp.id + ' is ' + len.toFixed(2) + ' m long grown');
    assert.ok(Math.abs(kindLen(sp, kg / 8, T) - len / 2) < 0.01, 'an eighth of the weight, half the length');
    assert.ok(WEIGHTS[sp.real] && WEIGHTS[sp.real].src, sp.real + ' has its weight\'s source');
  }
  assert.ok(Math.abs(realLen('Ankylosaurus') - 6.25) < 0.5 && realLen('Tyrannosaurus') > 11 && realLen('Compsognathus') < 1.5);
});
test('round eleven: species within a kind: each founder\'s by its id and the shares, the same every run; a hatchling is its mother\'s', () => {
  for (const sp of SPECIES) {
    const n = sp.forms.length, got = new Array(n).fill(0);
    for (let id = 1; id <= 4000; id++) { const f = formFor(sp, id); assert.ok(f >= 0 && f < n); got[f]++; assert.equal(formFor(sp, id), f); }
    sp.forms.forEach(([name, share], i) => assert.ok(Math.abs(got[i] / 4000 - share / sp.forms.reduce((s, x) => s + x[1], 0)) < 0.04, sp.id + ' ' + name + ' ' + got[i]));
  }
  // (the pack's slot 24 carries it to the Dino Lab; a mother's nest passes hers on)
  const sim = stage(), mum = put(sim, 'duckbill', 600, 600, 1, { sex: 1 }); mum.form = 2;
  const buf = sim.pack(); assert.equal(buf[24], 2);
  const src = fs.readFileSync(fileURLToPath(new URL('../behaviour.js', import.meta.url)), 'utf8');
  assert.ok(/form: a\.form/.test(src) && /a\.form = nest\.form/.test(src), 'the nest keeps the mother\'s species for the hatchlings');
});
const L11 = landFile('island-cliffs-seed7');
test('round eleven: on the island a fisher fishes at the water\'s edge, and a flyer goes far by air and fishes over the water', { skip: !L11 && 'no land file here' }, () => {
  // (round thirteen: with "The fisher and the flyers fish the sea" off, as round eleven made it; on, the flyer may skim the sea instead)
  const sim = makeSim({ seed: 3, species: nobody, costs: { breedSeason: 0, seaFish: 0 }, world: { land: 'island-cliffs-seed7' } }, { land: L11 }), w = sim.world;
  // (a spot on foot 150-250 m from water, on the main island)
  let spot = null; for (let c = 0; c < w.N && !spot; c += 7) { const x = (c % w.W + 0.5) * CELL, y = ((c / w.W | 0) + 0.5) * CELL, d = w.drinkD(x, y, 7000); if (d > 150 && d < 250 && w.canWalk(x, y, { m: 7000, flies: false }) && w.waterRoute(x, y, 7000)) spot = [x, y]; }
  assert.ok(spot, 'a spot away from the water');
  const f = put(sim, 'fisher', spot[0], spot[1], 1, { energy: 0 }); f.energy = f.eMax * 0.3;
  const fished = run(sim, 3600, () => f.state === 19);
  assert.ok(fished, 'the fisher went fishing within the hour (doing ' + f.state + ', ' + w.drinkD(f.x, f.y, f.m).toFixed(0) + ' m from water)');
  assert.ok(w.drinkD(f.x, f.y, f.m) <= 0.4 * CELL + 1, 'at the edge: ' + w.drinkD(f.x, f.y, f.m).toFixed(1) + ' m from the water');
  const b = put(sim, 'flyer', spot[0], spot[1], 1); b.energy = b.eMax * 0.3; let fast = 0;
  const ok = run(sim, 3600, () => { if (b.v > 5) fast++; return b.state === 19; });
  assert.ok(ok, 'the flyer went fishing'); assert.ok(fast > 0, 'it went by air, soaring');
  assert.ok(w.water().d[b.cell] < 0.5, 'over the water itself');
});

// ---------------------------------------------------------------- round twelve: the sea ----
const LSEA = landFile('dino-island-seed7');
const seaOff = { mosasaur: { on: false }, plesio: { on: false }, turtle: { on: false }, shark: { on: false } };
const OFF13 = { seaHunt: 0, turtleNest: 0, seaFish: 0 };
const landSig = (sim) => sim.animals.map((a) => a.id + ':' + a.x.toFixed(4) + ',' + a.y.toFixed(4) + ',' + a.energy.toFixed(3)).join('|');
test('round twelve: the sea\'s four kinds swim only in the sea, and the land\'s run is the same with them or without them', { skip: !LSEA && 'no land file here' }, () => {
  // (round thirteen: with its three switches off, the sea and the land never meet, as in round twelve)
  const a = makeSim({ seed: 12, costs: OFF13 }, { land: LSEA }), b = makeSim({ seed: 12, species: seaOff, costs: OFF13 }, { land: LSEA });
  assert.ok(a.sea && a.sea.animals.length >= 16, 'four families in the sea: ' + (a.sea && a.sea.animals.length));
  assert.equal(b.sea.animals.length, 0, 'none with the four turned off');
  const kinds = new Set(a.sea.animals.map((x) => SPECIES[x.k].id)); for (const k of ['mosasaur', 'plesio', 'turtle', 'shark']) assert.ok(kinds.has(k), k + ' in the sea');
  let shallow = 0, worst = 1e9;
  for (let i = 0; i < 12; i++) { a.runTo(a.tick + TPD / 4); b.runTo(b.tick + TPD / 4); for (const x of a.sea.animals) { const f = a.sea.floorAt(x.x, x.y); if (f < worst) worst = f; if (f < x.need * 0.5) shallow++; } }
  assert.equal(landSig(a), landSig(b), 'the land\'s animals are where they would be without the sea, to the last bite');
  assert.equal(shallow, 0, 'never on ground too shallow for it (shallowest water under one: ' + worst.toFixed(1) + ' m)'); assert.equal(a.sea.beached, 0, 'the engine\'s own alarm says the same');
  for (const x of a.sea.animals) assert.ok(a.sea.floorAt(x.x, x.y) > 0 && x.z >= 0 && x.z <= a.sea.floorAt(x.x, x.y), 'in the water, between the surface and the floor');
});
test('round twelve: the reptiles come up to breathe and never run out of air; the shark never stops swimming', { skip: !LSEA && 'no land file here' }, () => {
  const sim = makeSim({ seed: 5 }, { land: LSEA }), S = sim.sea, breathed = new Set(), sharkSlow = [];
  for (let t = 0; t < TPD; t += 8) { sim.runTo(sim.tick + 8); for (const x of S.animals) { if (x.state === 23 || x.z <= Math.max(0.25, x.bodyD * 0.5) + 0.4) breathed.add(x.id); if (x.diveS === 0 && sim.tick - x.last < 2 && x.next > x.last && x.v < 0.3) sharkSlow.push(x.v.toFixed(2)); } }
  const reptiles = S.animals.filter((x) => x.diveS > 0 && sim.tick - x.born > TPD);
  assert.ok(reptiles.length > 8, 'reptiles to look at');
  for (const x of reptiles) assert.ok(breathed.has(x.id), SPECIES[x.k].name + ' #' + x.id + ' came up to breathe in a day (or rested at the top)');
  assert.equal(S.noAir, 0, 'none ran out of air');
  assert.ok(sharkSlow.length < 3, 'a shark keeps moving: slower than 0.3 m/s ' + sharkSlow.length + ' times');
});
test('round twelve: each sea kind eats: fish, jellyfish or the sea floor\'s food; the sea\'s fish are the fisher\'s stock, in the sea\'s cells', { skip: !LSEA && 'no land file here' }, () => {
  const sim = makeSim({ seed: 8 }, { land: LSEA }), S = sim.sea, w = sim.world;
  let seaFish = 0; for (let c = 0; c < w.N; c++) if (w.nod[c] === 1) seaFish += w.amt[4][c];
  assert.ok(seaFish > 1e5, 'fish in the sea at the start: ' + Math.round(seaFish) + ' kg');
  sim.runTo(sim.tick + 2 * TPD);
  for (const k of S.kinds) assert.ok(sim.tally[k].food > 0, SPECIES[k].name + ' ate in two days');
  const jelly = S.jelly.reduce((s, v) => s + v, 0), weed = S.weed.reduce((s, v) => s + v, 0);
  assert.ok(jelly > 0 && weed > 0, 'the turtle\'s food is there');
});
test('round twelve: whom a sea hunter may take: the mosasaur any other swimmer up to half its weight, the shark only the young, hurt or very old', async () => {
  const { canTake } = await import('../sea.js?v=32'), k = (id) => kindIndex(id);
  const mosa = { k: k('mosasaur'), m: 10000 }, shark = { k: k('shark'), m: 2100 }, ples = { k: k('plesio'), m: 350, grow: 1, health: 1, failing: 0, alive: true };
  assert.ok(canTake(mosa, ples), 'the mosasaur takes a grown plesiosaur');
  assert.ok(!canTake(shark, ples), 'the shark leaves a grown, healthy one alone');
  assert.ok(canTake(shark, { ...ples, grow: 0.3, m: 60 }), 'the shark takes a young one'); assert.ok(canTake(shark, { ...ples, health: 0.4 }), 'and a hurt one');
  assert.ok(!canTake(mosa, { k: k('turtle'), m: 6000, grow: 1, health: 1, alive: true }), 'nothing over half its weight');
  assert.ok(!canTake(ples, { ...ples, k: k('turtle'), grow: 0.1, m: 1 }), 'the plesiosaur hunts no swimmer');
  assert.ok(!canTake(mosa, { ...mosa, grow: 0.2, m: 500, alive: true }), 'never its own kind');
  // (the giant turtle's shell: a grown one, whole, is too hard; its young, or a hurt or failing one, is not)
  const tg = genesOf(SPECIES[k('turtle')]), turt = { k: k('turtle'), g: tg, m: 2200, grow: 1, health: 1, failing: 0, alive: true };
  assert.ok(tg[G.armour] >= 0.8, 'the turtle is in a shell');
  assert.ok(!canTake({ ...mosa, m: 10000 }, turt), 'a whole grown turtle is too hard for the mosasaur');
  assert.ok(canTake(mosa, { ...turt, grow: 0.2, m: 100 }), 'its young is not'); assert.ok(canTake(mosa, { ...turt, health: 0.4 }), 'nor a hurt one');
});
test('round twelve: the giant turtle\'s own usual family, and every land kind still by the weight rule', async () => {
  const { DEFAULTS } = await import('../settings.js?v=32');
  assert.equal(DEFAULTS.species.turtle.n, 10);
  for (const sp of SPECIES) if (!sp.sea) assert.equal(DEFAULTS.species[sp.id].n, 0, sp.id);
});
test('round twelve: the sea runs the same stepped every tick or skipped through, and a swimmer\'s depth goes to the page', { skip: !LSEA && 'no land file here' }, () => {
  const a = makeSim({ seed: 21 }, { land: LSEA }), b = makeSim({ seed: 21 }, { land: LSEA }), end = a.tick + 1500;
  while (a.tick < end) a.step(); b.runTo(end);
  const sig = (s) => s.sea.animals.map((x) => x.id + ':' + x.x.toFixed(3) + ',' + x.y.toFixed(3) + ',' + x.z.toFixed(3)).join('|');
  assert.equal(sig(a), sig(b));
  const buf = a.pack(), n = a.animals.length, x = a.sea.animals[0];
  assert.equal(buf.length, (n + a.sea.animals.length) * 27);
  assert.equal(buf[n * 27 + 17], x.id); assert.ok(Math.abs(buf[n * 27 + 25] - x.z0) < 1e-3, 'its depth');
});

// ---------------------------------------------------------------- round twelve: walking, the hunters' fights, the small kinds ----
test('round twelve: a metre walked costs what the cost table says ("Food to move", counted the day\'s multiple, times "Walking cost"); at 0 walking is free', () => {
  const used = {};
  for (const wc of [0, 1, 2]) {
    const sim = stage({ costs: { walkCost: wc, coldFood: 0, sprintExtra: 0 } }), [x, y] = landSpot(sim, 3), a = put(sim, 'runner', x, y, 1, { water: 1 });
    a.energy = a.eMax * 0.9; a.state = 1; a.tx = x + 150; a.ty = y; a.pace = 1; a.thinkAt = 1e15; a.climb = 0;
    // (the table's own figure for this body: kcal a metre, the day's multiple counted, by its weight carried to the table's power)
    const per = sim.T.moveFood * (86400 / DAY_SECS) * wc * Math.pow(a.m * (1 + a.load + a.fatS * a.energy / a.eMax), sim.T.movePower);
    assert.ok(Math.abs(a.moveK - per) <= 1e-9 + per * 0.02, 'walking cost ' + wc + ': ' + a.moveK + ' kcal a metre against the table\'s ' + per);
    const e0 = a.energy, t0 = a.last; run(sim, 120); sim.runTo(a.next + 1);
    const walked = a.walkE + 0, rest = a.restSec * (a.last - t0) * TICK, metres = a.odo;
    assert.ok(metres > 50, 'it walked: ' + metres.toFixed(0) + ' m');
    assert.ok(Math.abs((e0 - a.energy - rest) - walked) <= 1 + walked * 0.02, 'what it burned past resting is its walking: ' + (e0 - a.energy - rest).toFixed(0) + ' against ' + walked.toFixed(0));
    used[wc] = walked / metres;
    if (wc === 0) assert.ok(walked < 1e-6, 'walking free at 0'); else assert.ok(Math.abs(used[wc] / per - 1) < 0.15, 'kcal a metre ' + used[wc].toFixed(2) + ' against the table\'s ' + per.toFixed(2));
  }
  assert.ok(Math.abs(used[2] / used[1] - 2) < 0.3, 'twice the cost at 2: ' + (used[2] / used[1]).toFixed(2));
});
test('round twelve: the sea\'s swimmers keep their old cost of moving ("Walking cost" is for the land)', () => {
  const sp = SPECIES[kindIndex('shark')]; assert.ok(sp.sea);
  const T1 = C.tableWith({ walkCost: 1 }), T5 = C.tableWith({ walkCost: 5 });
  assert.equal(T1.walkCost, 1); assert.equal(T5.walkCost, 5);
});
test('round twelve: give way to a stronger hunter: a mid hunter leaves a body a tyrant is going to (and is never driven off it or hurt); at 0 it goes on and is driven off', () => {
  const driven = { 0: 0, 1: 0 }, ateAfter = { 0: 0, 1: 0 }, hurt = { 0: 0, 1: 0 };
  for (const gw of [0, 1]) for (const seed of [1, 2, 3]) {
    // (round twenty-one: "Mid hunters keep from tyrants about to hunt" at 0, as when this was written: with it on the mid hunter keeps off the body the tyrant is going to whatever "Give way" says)
    const sim = stage({ seed, costs: { giveWay: gw, midKeep: 0 } }), [x, y] = landSpot(sim, 6);
    const m = put(sim, 'midhunter', x - 30, y, 1, { water: 1, tired: 0, wind: 1 }); m.energy = m.eMax * 0.8; m.g[G.boldness] = 0.95; m.g[G.caution] = 0.1;
    const t = put(sim, 'tyrant', x + 50, y + 5, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax * 0.8;
    const body = put(sim, 'duckbill', x, y, 1); sim.animals = sim.animals.filter((q) => q !== body);
    const c = { x, y, bank: m.bank, meat: 1500, kg0: 3000, lin: body.lin, k: body.k, born: sim.tick, sick: false, len: 8, by: -1, open: true }; sim.carcasses.push(c);
    let tyrantAte = false;
    run(sim, 90, () => { if (m.why === 42) driven[gw]++; if (t.state === 10) tyrantAte = true; if (tyrantAte && t.state !== 10 && m.state === 10 && m.food === c) { ateAfter[gw]++; return true; } return m.why === 42; });
    if (m.health < 0.99) hurt[gw]++;
  }
  assert.ok(driven[1] === 0, 'at 1 never driven off: ' + JSON.stringify({ driven, ateAfter }));
  assert.ok(driven[0] >= 2, 'at 0 it went on and was driven off: ' + JSON.stringify(driven));
  assert.equal(hurt[1], 0, 'unhurt at 1');
});
test('round twelve: a taste for safe prey is an inherited gene, each hunter kind its own, shown with the traits', async () => {
  const { TRAITS } = await import('../traits.js?v=32'), { inherit } = await import('../genetics.js?v=32');
  assert.ok(TRAITS.some((t) => t[0] === 'safePrey'), 'in the traits list');
  const g = (id) => genesOf(SPECIES[kindIndex(id)])[G.safePrey];
  assert.ok(g('midhunter') > g('tyrant') && g('fisher') > g('tyrant'), 'the mid hunter and the fisher are warier of dangerous prey than the tyrant');
  const sim = stage(), a = genesOf(SPECIES[kindIndex('midhunter')]), b = a.slice(); a[G.safePrey] = 0.2; b[G.safePrey] = 0.8;
  let lo = 1, hi = 0; for (let i = 0; i < 200; i++) { const c = inherit(a, b, sim.rng, 0.02)[G.safePrey]; lo = Math.min(lo, c); hi = Math.max(hi, c); }
  assert.ok(lo > 0.1 && hi < 0.9 && hi - lo > 0.4, 'young take it from their parents with a small change: ' + lo.toFixed(2) + ' to ' + hi.toFixed(2));
});
test('round twelve: with a taste for safe prey a hungry mid hunter takes a young runner over a grown three-horn more often', () => {
  const horn = { 0: 0, 1: 0 };
  for (const on of [0, 1]) for (let seed = 1; seed <= 8; seed++) {
    const sim = stage({ seed, costs: { preyTaste: on ? 3 : 0, hardLast: 0 } }), [x, y] = landSpot(sim, 6);
    const m = put(sim, 'midhunter', x, y, 1, { water: 1, tired: 0, wind: 1 }); m.energy = m.eMax * 0.35; m.g[G.safePrey] = on; m.g[G.boldness] = 0.9;
    const h = put(sim, 'horned', x + 45, y + 10, 1, { water: 1 }); h.state = REST; h.thinkAt = 1e15;
    const r = put(sim, 'runner', x - 45, y - 10, 0.5, { water: 1 }); r.state = REST; r.thinkAt = 1e15;
    run(sim, 30, () => m.target !== null && (m.state === STALK || m.state === CHASE)); if (m.target === h) horn[on]++;
  }
  assert.ok(horn[1] < horn[0] || horn[0] === 0, 'the grown three-horn picked ' + horn[0] + ' times of 8 without the taste, ' + horn[1] + ' with it');
});
test('round twelve: the small kinds hide more easily: found from nearer, and cover hides them more', async () => {
  const { hideAt } = await import('../behaviour.js?v=32'), { LAYER_CAP: LC } = await import('../world.js?v=32');
  const f = {}, h = {};
  for (const on of [0, 1]) { const sim = stage({ costs: { smallHide: on } }), [x, y] = landSpot(sim, 6), w = sim.world, c = w.cellAt(x, y), ps = w.plantScale * (sim.S.world.plants || 1);
    w.amt[SHRUB][c] = LC[SHRUB] * ps * 0.4; w.forest[c] = 0; const s = put(sim, 'scavenger', x, y), e = put(sim, 'eggthief', x, y), r = put(sim, 'raptor', x, y);
    f[on] = [s.findK, e.findK, r.findK]; h[on] = [hideAt(sim, s, c), hideAt(sim, e, c), hideAt(sim, r, c)]; }
  assert.ok(f[1][0] < f[0][0] && f[1][1] < f[0][1], 'smelt and heard from nearer: ' + JSON.stringify(f));
  assert.ok(h[1][0] < h[0][0] && h[1][1] <= h[0][1], 'cover hides them more: ' + JSON.stringify(h));
  assert.equal(f[1][2], f[0][2], 'a raptor is found as before'); assert.equal(h[1][2], h[0][2], 'and hidden as before');
});
test('round twelve: the small kinds breed faster and cheaper: a fed pair lays again within a third of a year, and not at 0; two eggs a clutch at 1', () => {
  const laid = {}, eggs = [];
  for (const on of [0, 1]) { let n = 0;
    for (const seed of [1, 2, 3]) { const sim = stage({ seed, costs: { smallBreed: on } }), [x, y] = landSpot(sim, 3);
      const f = put(sim, 'scavenger', x, y, 1, { water: 1, sex: 1 }), m = put(sim, 'scavenger', x + 2, y, 1, { water: 1, sex: 0 }); f.energy = f.eMax; m.energy = m.eMax;
      f.lastBred = sim.tick - Math.round(0.3 * TPY); m.lastBred = f.lastBred;
      run(sim, 0.25 * TPY * TICK, () => sim.nests.length > 0); if (sim.nests.length > 0) { n++; if (on) eggs.push(sim.nests[0].n); } }
    laid[on] = n; }
  assert.ok(laid[1] >= 2 && laid[0] === 0, 'pairs that laid within the time: at 1 ' + laid[1] + ' of 3, at 0 ' + laid[0]);
  assert.ok(eggs.every((n) => n >= 2), 'eggs a clutch at 1 (one more than the size rule gives): ' + eggs);
});
test('round twelve: the small kinds avoid raptors: a scavenger that saw raptors by one body goes to another away from them', () => {
  const pick = { 0: 0, 1: 0 };
  for (const on of [0, 1]) for (const seed of [1, 2, 3, 4]) {
    const sim = stage({ seed, costs: { shunRaptors: on, smallWary: 0 } }), [x, y] = landSpot(sim, 6);
    const s = put(sim, 'scavenger', x, y, 1, { water: 1 }); s.energy = s.eMax * 0.4;
    // (where it saw raptors a little while ago: by the near body)
    s.rX = x + 60; s.rY = y; s.rT = sim.tick - 10;
    const near = put(sim, 'runner', x + 60, y, 1), far = put(sim, 'runner', x - 120, y, 1);
    for (const b of [near, far]) { b.m = 200; b.alive = true; }
    sim.carcasses.push({ x: x + 60, y, bank: s.bank, meat: 60, kg0: 120, lin: near.lin, k: near.k, born: sim.tick, sick: false, len: 4, by: -1, open: true });
    sim.carcasses.push({ x: x - 120, y, bank: s.bank, meat: 60, kg0: 120, lin: far.lin, k: far.k, born: sim.tick, sick: false, len: 4, by: -1, open: true });
    sim.animals = sim.animals.filter((q) => q !== near && q !== far);
    run(sim, 20, () => s.food !== null && s.food.kg0 !== undefined); if (s.food && s.food.x < x) pick[on]++;
  }
  assert.ok(pick[1] > pick[0] && pick[1] >= 3, 'chose the body away from where it saw raptors: at 1 ' + pick[1] + ' of 4, at 0 ' + pick[0]);
});

test('round twelve: give way: a fisher with young (living on fish alone) gives way to a tyrant only passing by; at 0 it stands and makes a show at it', () => {
  const warned = { 0: 0, 1: 0 }, far = { 0: 0, 1: 0 };
  for (const gw of [0, 1]) for (const seed of [1, 2, 3]) {
    const sim = stage({ seed, costs: { giveWay: gw, fisherWary: 0 } }), [x, y] = landSpot(sim, 6);   // (round nineteen's "Fishers wary of hunters" off: it would walk off before either)
    const m = put(sim, 'fisher', x, y, 1, { water: 1, tired: 0, wind: 1, sex: 1 }); m.energy = m.eMax * 0.9; m.g[G.boldness] = 0.95; m.g[G.defence] = 0.9; m.dependents = 1; m.eats &= ~64;   // (no meat in its diet: most fishers)
    const t = put(sim, 'tyrant', x - 50, y + 12, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax * 0.95; t.state = 1; t.tx = x + 120; t.ty = y + 12; t.pace = 1; t.thinkAt = 1e15;
    run(sim, 80, () => { if (m.why === 49) warned[gw]++; return false; });
    if (Math.hypot(m.x - t.x, m.y - t.y) > 40) far[gw]++;
  }
  assert.ok(warned[0] >= 10 && warned[1] <= 3, 'shows made: ' + JSON.stringify(warned));
  assert.ok(far[1] >= 2, 'at 1 it ended well away: ' + JSON.stringify(far));
});

test('round twelve: give way: a hurt, hungry mid hunter never hunts a timid grown tyrant as prey that will not fight; at 0 it does', () => {
  const went = { 0: 0, 1: 0 };
  for (const gw of [0, 1]) for (const seed of [1, 2, 3, 4]) {
    const sim = stage({ seed, costs: { giveWay: gw } }), [x, y] = landSpot(sim, 6);
    const m = put(sim, 'midhunter', x, y, 1, { water: 1, tired: 0, wind: 1 }); m.energy = m.eMax * 0.3; m.health = 0.3; m.g[G.boldness] = 0.9; m.adult = 2200;   // (a big one: under a quarter of the tyrant's grown weight)
    const t = put(sim, 'tyrant', x + 30, y, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax * 0.95; t.health = 1; t.g[G.boldness] = 0.2; t.state = 5; t.thinkAt = 1e15;
    run(sim, 40, () => { if (m.target === t && (m.state === 7 || m.state === 8)) { went[gw]++; return true; } return false; });
  }
  assert.ok(went[1] === 0 && went[0] >= 1, 'went after the tyrant: ' + JSON.stringify(went));
});

test('round twelve: small kinds more cautious: a pack of little scavengers never sets out to bring down a raptor; at 0 it does', () => {
  const went = { 0: 0, 1: 0 };
  for (const sw of [0, 1]) for (const seed of [1, 2, 3, 4]) {
    const sim = stage({ seed, costs: { smallWary: sw, shunRaptors: 0, smallHide: 0 } }), [x, y] = landSpot(sim, 6);
    const S = []; for (let i = 0; i < 14; i++) { const m = put(sim, 'scavenger', x + (i % 5) * 3, y + Math.floor(i / 5) * 3, 1, { water: 1, tired: 0, wind: 1 }); m.energy = m.eMax * 0.35; m.g[G.boldness] = 0.9; m.g[G.herding] = 0.9; S.push(m); }
    const t = put(sim, 'raptor', x + 40, y, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax * 0.95; t.health = 0.5; t.state = 5; t.thinkAt = 1e15;
    run(sim, 60, () => { if (S.some((m) => m.alive && m.target === t && (m.state === STALK || m.state === CHASE))) { went[sw]++; return true; } return false; });
  }
  assert.ok(went[1] === 0 && went[0] >= 2, 'packs that went after the raptor: ' + JSON.stringify(went));
});

// ---------------------------------------------------------------- round thirteen: the sea and the land ----
const kindN = (sim, id) => sim.animals.filter((x) => SPECIES[x.k].id === id);
const moveTo = (sim, a, x, y) => { a.x = a.x0 = x; a.y = a.y0 = y; a.cell = sim.world.cellAt(x, y); a.bank = sim.world.bank[a.cell]; a.vx = a.vy = 0; a.thinkAt = sim.tick; a.next = sim.tick + 1; sim.nextDue = Math.min(sim.nextDue, a.next); };
test('round thirteen: the three switches are in the Costs window, on, each with the game\'s maker\'s words', () => {
  for (const key of ['seaHunt', 'turtleNest', 'seaFish']) { const it = C.TABLE.flatMap((g) => g.items).find((i) => i[0] === key); assert.ok(it, key); assert.equal(it[1], 1); assert.equal(it[2], 0); assert.equal(it[3], 1); assert.equal(it[4], 1); assert.ok(it[6].includes('The game\'s maker'), key + ' hover text'); }
});
test('round thirteen: with the three switches off the land runs the same with the sea or without; with only "Sea hunters take land animals" on too (nothing of the land goes in the sea then)', { skip: !LSEA && 'no land file here' }, () => {
  const a = makeSim({ seed: 31, costs: OFF13 }, { land: LSEA }), b = makeSim({ seed: 31, species: seaOff, costs: OFF13 }, { land: LSEA }), c = makeSim({ seed: 31, costs: { ...OFF13, seaHunt: 1 } }, { land: LSEA });
  for (let i = 0; i < 6; i++) { a.runTo(a.tick + TPD / 2); b.runTo(b.tick + TPD / 2); c.runTo(c.tick + TPD / 2); }
  assert.equal(landSig(a), landSig(b)); assert.equal(landSig(a), landSig(c));
  for (const x of a.animals) assert.equal(a.world.seaDepth(x.x, x.y) > 0 && !x.flies, false, 'none in the sea with the switches off');
});
test('round thirteen: whom a sea hunter may take of the land: an animal in the sea no more than half its weight; the shark only a young, hurt or very old one; never one on land or in the air', { skip: !LSEA && 'no land file here' }, async () => {
  const { canTakeLand } = await import('../sea.js?v=32'), sim = makeSim({ seed: 3, costs: OFF13 }, { land: LSEA }), S = sim.sea, w = sim.world;
  let sx = -1, sy = 0, lx = -1, ly = 0; for (let y = 100; y < w.height - 100 && (sx < 0 || lx < 0); y += 8) for (let x = 100; x < w.width - 100; x += 8) { const d = w.seaDepth(x, y); if (sx < 0 && d > 0.5 && d < 1.5) { sx = x; sy = y; } if (lx < 0 && w.canWalk(x, y, { m: 1000 })) { lx = x; ly = y; } }
  const mosa = { k: kindIndex('mosasaur'), m: 10000 }, shark = { k: kindIndex('shark'), m: 2100 }, fisher = { k: kindIndex('fisher'), m: 4000, grow: 1, health: 1, failing: 0, alive: true, x: sx, y: sy, flies: false };
  assert.ok(canTakeLand(S, mosa, fisher), 'the mosasaur takes a 4 t fisher standing in the sea');
  assert.ok(!canTakeLand(S, mosa, { ...fisher, m: 7000 }), 'not a 7 t one: over half its weight');
  assert.ok(!canTakeLand(S, mosa, { ...fisher, x: lx, y: ly }), 'not one on land');
  assert.ok(!canTakeLand(S, mosa, { ...fisher, flies: true }), 'not a flyer');
  assert.ok(!canTakeLand(S, shark, { ...fisher, m: 900 }), 'the shark leaves a grown, healthy one alone');
  assert.ok(canTakeLand(S, shark, { ...fisher, m: 900, grow: 0.5 }), 'the shark takes a young one'); assert.ok(canTakeLand(S, shark, { ...fisher, m: 900, health: 0.4 }), 'and a hurt one');
  assert.ok(!canTakeLand(S, shark, { ...fisher, m: 1500, grow: 0.8 }), 'but nothing over half its weight');
});
test('round thirteen: the turtle crawls up the sand, digs her nest 8 to 24 m from the water and goes back; the land\'s egg eater digs it up; her hatchlings run down to the sea', { skip: !LSEA && 'no land file here' }, () => {
  // (round eighteen: the small kinds' ways of getting away off, so the egg eater's walk to the beach is as this scene was set up)
  const sim = makeSim({ seed: 12, costs: { handCrowd: 0, handEggs: 0, handDeath: 0, smallAway: 0, smallLeave: 0, smallSpread: 0 } }, { land: LSEA }), S = sim.sea, w = sim.world;
  const t = S.animals.find((x) => SPECIES[x.k].id === 'turtle' && x.sex === 1 && x.grow >= 1); assert.ok(t, 'a grown female turtle');
  const bc = S.beach.find((c) => S.floorAt((c % S.W + 0.5) * CELL, (((c / S.W) | 0) + 0.5) * CELL) >= t.need + 0.5); assert.ok(bc !== undefined, 'a beach');
  t.x = t.x0 = (bc % S.W + 0.5) * CELL; t.y = t.y0 = (((bc / S.W) | 0) + 0.5) * CELL; t.z = t.z0 = t.tz = 1; t.energy = t.eMax; t.laying = true; t.layAt = null; t.gravid = 0; t.thinkAt = sim.tick; t.next = sim.tick + 1; S.due = sim.tick + 1;
  let phases = new Set(), dryZ = 0;
  const done = run(sim, 2 * DAY_SECS, () => { if (t.shore > 0) { phases.add(t.shore); if (t.z !== 0) dryZ++; } return phases.has(5) && t.shore === 0; });
  assert.ok(done, 'she went ashore and came back (phases ' + [...phases] + ')'); assert.deepEqual([...phases].sort(), [1, 2, 3, 4, 5]);
  assert.equal(dryZ, 0, 'on the sand, on the ground'); assert.ok(S.floorAt(t.x, t.y) > 0, 'back in the sea');
  const q = sim.nests.find((n) => n.sea === true); assert.ok(q, 'her nest is in the land\'s list of nests'); assert.ok(S.nests.includes(q), 'and the sea\'s');
  const fn = S.fn, f = Math.floor(q.y / S.fc) * fn + Math.floor(q.x / S.fc); assert.equal(S.K[f], 1, 'on the sand');
  let near = 1e9; for (let dj = -8; dj <= 8; dj++) for (let di = -8; di <= 8; di++) { const g = f + dj * fn + di; if (S.K[g] === 0) near = Math.min(near, Math.hypot(di, dj) * S.fc); }
  assert.ok(near >= 6 && near <= 28, 'up from the water: ' + near.toFixed(0) + ' m');
  assert.ok(q.n >= 1 && sim.tally[t.k].beachNests === 1);
  // (an egg eater, hungry, by the nest: it smells it and digs it up, by the land's rules for nests)
  const n0 = q.n + 1; q.n = n0; const e = kindN(sim, 'eggthief')[0]; assert.ok(e, 'an egg thief');
  const ex = e.x, ey = e.y; e.energy = e.eMax * 0.4; moveTo(sim, e, q.x + 3, q.y); run(sim, 120, () => q.n < n0);
  assert.ok(q.n < n0, 'the egg thief dug into it'); assert.ok(sim.tally[e.k].turtleEggs >= 1, 'counted as turtle eggs dug');
  e.energy = e.eMax; moveTo(sim, e, ex, ey);   // (and goes home, fed)
  // (her hatchlings dig out, run down the sand and reach the water)
  q.n = Math.max(2, q.n); const nH = q.n; q.hatchAt = sim.tick; q.lossAt = sim.tick + TPD; const before = new Set(S.animals.map((x) => x.id));
  sim.runTo(Math.ceil((sim.tick + 1) / (TPD / 10)) * (TPD / 10) + 1);
  const kids = S.animals.filter((x) => !before.has(x.id)); assert.equal(kids.length, nH, 'all hatched');
  for (const k of kids) { assert.equal(k.shore, 6, 'running'); assert.ok(Math.hypot(k.x - q.x, k.y - q.y) < 3, 'at the nest'); }
  run(sim, 600, () => kids.every((k) => !k.alive || k.shore === 0));
  const made = kids.filter((k) => k.alive && k.shore === 0);
  assert.equal(sim.tally[t.k].ranToSea, nH); assert.equal(sim.tally[t.k].reachedSea, made.length); assert.ok(made.length >= 1, 'hatchlings reached the sea');
  for (const k of made) assert.ok(S.floorAt(k.x, k.y) > 0, 'in the water');
});
test('round thirteen: off, the turtle lays at the water\'s edge as in round twelve', { skip: !LSEA && 'no land file here' }, () => {
  const sim = makeSim({ seed: 12, costs: { ...OFF13, handCrowd: 0 } }, { land: LSEA }), S = sim.sea;
  const t = S.animals.find((x) => SPECIES[x.k].id === 'turtle' && x.sex === 1 && x.grow >= 1); t.energy = t.eMax; t.laying = true; t.layAt = null; t.thinkAt = sim.tick;
  let up = 0; run(sim, DAY_SECS, () => { if (t.shore > 0) up++; return !t.laying; });
  assert.equal(up, 0, 'never on the sand'); assert.equal(sim.nests.filter((n) => n.sea).length, 0, 'no nest on the land');
});
test('round thirteen: the fisher wades into the shallow sea to fish, no deeper than its belly, and eats the sea\'s fish; off, it never does', { skip: !LSEA && 'no land file here' }, () => {
  const out = {};
  for (const on of [1, 0]) {
    const sim = makeSim({ seed: 3, costs: { seaFish: on } }, { land: LSEA }), S = sim.sea, w = sim.world, a = kindN(sim, 'fisher').find((x) => x.grow >= 1);
    a.wade = S.wadeOf(a); assert.ok(a.wade > 1.2 && a.wade < 2.2, 'a grown fisher wades to about 1.6 m: ' + a.wade.toFixed(2));
    // (by the shore, far from fresh water, hungry)
    S.bestSpot(a, 1); const P = S.spots; let i = -1, far = 0; for (let j = 0; j < P.n; j++) { if (P.d[j] > a.wade) continue; const d = w.drinkD(P.sx[j], P.sy[j], a.m); if (d > far) { far = d; i = j; } }
    if (!on) a.wade = 0;
    moveTo(sim, a, P.sx[i], P.sy[i]); a.energy = a.eMax * 0.3; a.state = 0;
    let deepest = 0; run(sim, 240, () => { const d = w.seaDepth(a.x, a.y); if (d > deepest) deepest = d; return false; });
    out[on] = { deepest, ate: sim.tally[a.k].seaFishFood, wade: S.wadeOf(a) };
  }
  assert.ok(out[1].deepest > 0.3 && out[1].deepest <= out[1].wade + 0.05, 'it waded in: ' + out[1].deepest.toFixed(2) + ' m of its ' + out[1].wade.toFixed(2));
  assert.ok(out[1].ate > 0, 'and ate the sea\'s fish');
  assert.equal(out[0].deepest, 0, 'off: never in the sea'); assert.equal(out[0].ate, 0);
});
test('round thirteen: a flyer skims the sea near the shore for its fish; off, it never fishes the sea', { skip: !LSEA && 'no land file here' }, () => {
  const out = {};
  for (const on of [1, 0]) {
    const sim = makeSim({ seed: 3, costs: { seaFish: on } }, { land: LSEA }), S = sim.sea, w = sim.world, a = kindN(sim, 'flyer').find((x) => x.grow >= 1);
    let c = -1, far = 0; for (let k = 0; k < w.N; k++) if (S.skim[k] && w.water().d[k] > far) { far = w.water().d[k]; c = k; }
    moveTo(sim, a, (c % w.W + 0.5) * CELL, (((c / w.W) | 0) + 0.5) * CELL); a.energy = a.eMax * 0.3; a.state = 0;
    run(sim, 120); out[on] = sim.tally[a.k].seaFishFood;
  }
  assert.ok(out[1] > 0, 'it fished the sea: ' + out[1].toFixed(0)); assert.equal(out[0], 0, 'off: never');
});
test('round thirteen: a mosasaur lunges at a land animal standing in the shallows and takes it into the sea; its body is the sea\'s', { skip: !LSEA && 'no land file here' }, () => {
  const sim = makeSim({ seed: 3, costs: { handDeath: 0 } }, { land: LSEA }), S = sim.sea, w = sim.world;
  const b = kindN(sim, 'fisher').find((x) => x.grow < 1 && x.m < 4000) || kindN(sim, 'fisher')[0]; b.grow = 0.6; b.m = Math.min(b.m, 3000);
  const m = S.animals.find((x) => SPECIES[x.k].id === 'mosasaur' && x.grow >= 1); m.energy = m.eMax * 0.2;
  // (a spot 1 m deep with water deep enough for the mosasaur close by)
  let px = -1, py = 0, mx = 0, my = 0;
  for (let y = 150; y < w.height - 150 && px < 0; y += 6) for (let x = 150; x < w.width - 150 && px < 0; x += 6) { const d = w.seaDepth(x, y); if (d < 0.8 || d > 1.3) continue;
    for (let k = 0; k < 16; k++) { const ax = x + Math.cos(k * 0.39) * 14, ay = y + Math.sin(k * 0.39) * 14; if (S.floorAt(ax, ay) >= m.need + 1) { px = x; py = y; mx = ax; my = ay; break; } } }
  assert.ok(px >= 0, 'a place in the shallows');
  moveTo(sim, b, px, py); b.state = 0; b.thinkAt = 1e15; b.next = 1e15;   // (it stands there: a staged scene)
  m.x = m.x0 = mx; m.y = m.y0 = my; m.z = m.z0 = m.tz = 1; m.thinkAt = sim.tick; m.next = sim.tick + 1; S.due = sim.tick + 1;
  // (no fish near it, and no other meal: fish within its reach are a surer meal, and it takes them first)
  for (let c = 0; c < w.N; c++) if (Math.hypot((c % w.W + 0.5) * CELL - mx, (((c / w.W) | 0) + 0.5) * CELL - my) < 400) { w.amt[4][c] = 0; S.jelly[c] = 0; S.weed[c] = 0; }
  for (const o of S.animals) if (o !== m && Math.hypot(o.x - mx, o.y - my) < 400) o.alive = false;
  S.carcasses.length = 0;
  const ok = run(sim, 120, () => !b.alive || b.seaFleeT > 0);
  assert.ok(ok, 'the mosasaur bit it'); assert.ok(m.z > 0 && S.floorAt(m.x, m.y) > 0, 'from the water');
  if (!b.alive) { assert.ok(S.carcasses.some((c) => c.land && c.id === b.id), 'its body in the sea'); assert.ok(!sim.carcasses.some((c) => c.k === b.k && c.born === sim.tick), 'not on the land'); }
});
test('round thirteen: on the sand a healthy grown turtle is too hard for a land hunter (the shell rule); a hatchling running down the sand is in the land\'s world', { skip: !LSEA && 'no land file here' }, () => {
  const sim = makeSim({ seed: 12 }, { land: LSEA }), S = sim.sea, w = sim.world, fn = S.fn;
  const t = S.animals.find((x) => SPECIES[x.k].id === 'turtle' && x.grow >= 1);
  let f = -1; for (let g = 0; g < fn * fn; g++) if (S.K[g] === 1 && S.slope[g] < 10 && w.canWalk((g % fn + 0.5) * S.fc, ((g / fn | 0) + 0.5) * S.fc, { m: 7000 }) && w.onMain((g % fn + 0.5) * S.fc, ((g / fn | 0) + 0.5) * S.fc, 7000)) { f = g; break; }
  const x = (f % fn + 0.5) * S.fc, y = ((f / fn | 0) + 0.5) * S.fc;
  t.x = t.x0 = x; t.y = t.y0 = y; t.z = t.z0 = t.tz = 0; t.shore = 2; t.dry = true; t.until = 1e15; t.next = sim.tick + 1; S.due = sim.tick + 1;
  const h = kindN(sim, 'tyrant').find((q) => q.grow >= 1); moveTo(sim, h, x + 25, y); h.energy = h.eMax * 0.3;
  let went = 0; run(sim, 90, () => { if (h.target === t) went++; return false; });
  assert.equal(went, 0, 'the tyrant never went for the whole grown turtle'); assert.ok(t.alive);
});

// ---------------------------------------------------------------- round fourteen: every species keeps to its own ----
// (the game's maker: "I'd like them to each have their own families and only mate with the same species if we can manage that.
// It's totally fine if they hang out near each other. It's also fine if you group them together for reporting information")
const MIXED = SPECIES.filter((s) => s.forms && s.forms.length > 1).map((s) => s.id);
const formsOf = (sim, id) => { const k = kindIndex(id), F = SPECIES[k].forms, out = F.map(() => ({ F: 0, M: 0 })); for (const a of sim.animals) if (a.k === k) out[a.form][a.sex ? 'F' : 'M']++; return out; };
test('round fourteen: "Species keep to their own" is in the Costs window, on, with the game\'s maker\'s words', () => {
  const it = C.TABLE.flatMap((g) => g.items).find((i) => i[0] === 'ownSpecies'); assert.ok(it);
  assert.equal(it[1], 1); assert.equal(it[2], 0); assert.equal(it[3], 1); assert.equal(it[4], 1); assert.equal(it[5], 'Species keep to their own');
  assert.ok(it[6].includes('The game\'s maker: "I\'d like them to each have their own families and only mate with the same species'), 'hover text in his words');
  assert.deepEqual(MIXED, ['raptor', 'tyrant', 'longneck', 'duckbill', 'midhunter']);
});
test('round fourteen: the starting animals are dealt so each species that starts has a female and a male, most common first; off, each takes its species from its number as before (no dice either way)', { skip: !LSEA && 'no land file here' }, async () => {
  const { formFor } = await import('../animals.js?v=32');
  // (round fifteen: "most common first" is round fourteen's deal, with "A room for each species" off)
  const on = makeSim({ seed: 5, costs: { speciesRoom: 0, allSpecies: 0 } }, { land: LSEA }), off = makeSim({ seed: 5, costs: { ownSpecies: 0 } }, { land: LSEA });
  for (const a of off.animals) assert.equal(a.form, formFor(SPECIES[a.k], a.id), 'off: the species from its number, as main');
  // (the same animals, the same sexes and grown or not; only the species and where a young one stands may differ)
  assert.deepEqual(on.animals.map((a) => [a.id, a.k, a.sex, a.grow]), off.animals.map((a) => [a.id, a.k, a.sex, a.grow]));
  // (on the island the duck-bill and the mid hunter start 5 animals, 3 females and 2 males: room for 2 of their 4 species)
  const want = { raptor: 2, tyrant: 2, longneck: 2, duckbill: 2, midhunter: 2 };
  for (const id of MIXED) {
    const f = formsOf(on, id), started = f.filter((c) => c.F + c.M > 0).length;
    assert.equal(started, want[id], id + ': ' + JSON.stringify(f));
    for (let i = 0; i < f.length; i++) { const c = f[i]; if (c.F + c.M > 0) { assert.ok(c.F >= 1 && c.M >= 1, id + ' species ' + i + ' has both sexes'); } else assert.ok(i >= started, id + ': the least common go without, not the most'); }
  }
  // (a young starting animal at the side of a female of its own species, or of none)
  for (const a of on.animals) if (a.momRef) assert.equal(a.momRef.form, a.form);
});
test('round fourteen: no pair across species, ever, and young are their parents\' species; a ground, a partner and a mother and her young are one species; off, species mix as before', { skip: !LSEA && 'no land file here' }, () => {
  const tally = (sim) => { const L = sim.log, ci = L.cols.findIndex((c) => c[0] === 'cross_matings'), mi = L.cols.findIndex((c) => c[0] === 'matings'); let x = 0, m = 0; for (const r of L.rows) if (MIXED.includes(r[1])) { x += r[ci]; if (mi >= 0) m += r[mi]; } return { x, m }; };
  const on = makeSim({ seed: 8 }, { land: LSEA }), off = makeSim({ seed: 8, costs: { ownSpecies: 0 } }, { land: LSEA });
  const nests = []; let checks = 0;
  for (let i = 0; i < 12; i++) { on.runTo(on.tick + TPY / 4); off.runTo(off.tick + TPY / 4);
    for (const q of on.nests) if (q.alive && MIXED.includes(SPECIES[q.k].id) && !nests.includes(q)) nests.push(q);
    for (const a of on.animals) {
      if (a.momRef) { assert.equal(a.momRef.form, a.form, 'with its mother'); checks++; }
      if (a.partner && a.partner.alive) { assert.equal(a.partner.form, a.form, 'partners'); checks++; }
      if (a.grp && a.grp.male && a.grp.male.alive) { assert.equal(a.grp.male.form, a.form, 'in his ground'); checks++; }
      if (a.ground) { assert.equal(a.ground.form, a.form, 'his ground'); checks++; }
    } }
  const t = tally(on), u = tally(off);
  assert.ok(t.m > 0 || nests.length > 0, 'matings happened in the mixed kinds'); assert.equal(t.x, 0, 'no mating across species with it on');
  assert.ok(u.x > 0, 'with it off, species of a kind mate with one another (' + u.x + ')');
  for (const q of nests) { const mom = on.animals.find((a) => a.id === q.momId); if (mom) assert.equal(q.form, mom.form); const dad = on.animals.find((a) => a.id === q.dadId); if (dad) assert.equal(dad.form, q.form, 'the father is of her species'); }
  assert.ok(checks > 20, 'families looked at: ' + checks);
  // (the labs' herds and packs are of one species each; the run log still counts by kind)
  const g = groupsNow(on, true), form = new Map(); for (const a of on.animals) { const id = g.id.get(a.id), k = a.k * 4 + a.form; if (form.has(id)) assert.equal(form.get(id), k, 'one species to a group'); else form.set(id, k); }
});
test('round fourteen: with it off, a kind\'s species are only looks: the run is the same as with one species to every kind', { skip: !LSEA && 'no land file here' }, () => {
  const off = makeSim({ seed: 21, costs: { ownSpecies: 0 } }, { land: LSEA }); for (let i = 0; i < 6; i++) off.runTo(off.tick + TPD / 2);
  const kept = SPECIES.map((s) => s.forms); for (const s of SPECIES) if (s.forms && s.forms.length > 1) s.forms = [s.forms[0]];
  try { const one = makeSim({ seed: 21, costs: { ownSpecies: 0 } }, { land: LSEA }); for (let i = 0; i < 6; i++) one.runTo(one.tick + TPD / 2); assert.equal(landSig(off), landSig(one)); }
  finally { SPECIES.forEach((s, i) => { s.forms = kept[i]; }); }
});
test('round fourteen: a herd keeps to its own species, but the kind\'s other species are company: they are counted near it as company', () => {
  const sim = stage(), [x, y] = landSpot(sim, 3);
  const a = put(sim, 'duckbill', x, y, 1, { form: 0 }), b = put(sim, 'duckbill', x + 10, y, 1, { form: 1 }), c = put(sim, 'duckbill', x - 10, y, 1, { form: 0 });
  sim.runTo(sim.tick + 60);   // (each has looked about at least once)
  assert.equal(a.herdN, 1, 'its herd: the one of its own species'); assert.equal(a.compN, 2, 'its company: both');
  assert.equal(b.herdN, 0); assert.equal(b.compN, 2);
});

// ---------------------------------------------------------------- round fifteen: room for every species ----
// (the game's maker: "A full room for each species: each can grow to its kind's usual number", and "I think it would be good to
// rotate through the various species if the island can't support all of them. But I am also in favor of trying to get groups of all
// the species if the island doesn't seem too crowded and it remains mostly balanced.")
import { roomDay, crowdOf, roomIx } from '../behaviour.js?v=32';
import { turnOrder } from '../animals.js?v=32';
const item15 = (key) => C.TABLE.flatMap((g) => g.items).find((i) => i[0] === key);
const startedOf = (sim, id) => formsOf(sim, id).map((c, i) => (c.F + c.M > 0 ? i : -1)).filter((i) => i >= 0);
test('round fifteen: "A room for each species" (on) and "All four species start" (on since round seventeen) are in the Costs window\'s "Species inside a kind", with his words', () => {
  const g = C.TABLE.find((x) => x.id === 'species14'); assert.equal(g.label, 'Species inside a kind');
  const r = item15('speciesRoom'), f = item15('allSpecies'); assert.ok(g.items.includes(r) && g.items.includes(f));
  assert.deepEqual(r.slice(0, 6), ['speciesRoom', 1, 0, 1, 1, 'A room for each species']); assert.deepEqual(f.slice(0, 6), ['allSpecies', 1, 0, 1, 1, 'All four species start']);
  assert.ok(r[6].includes('"A full room for each species: each can grow to its kind\'s usual number."') && r[6].includes('rotate through the various species'));
  assert.ok(f[6].includes('trying to get groups of all the species'));
});
test('round fifteen: a species\' room is its own: a full Parasaurolophus herd leaves room for Corythosaurus young; with the switch off the kind shares one room', () => {
  for (const on of [1, 0]) {
    const sim = stage({ costs: { handCrowd: 2, speciesRoom: on } }), [x, y] = landSpot(sim, 3), k = kindIndex('duckbill');
    for (let i = 0; i < 8; i++) put(sim, 'duckbill', x + i * 6, y, 1, { form: 0, sex: i % 2 });
    const f = put(sim, 'duckbill', x, y + 12, 1, { form: 1, sex: 1 }), m = put(sim, 'duckbill', x + 6, y + 12, 1, { form: 1, sex: 0 }), p = sim.animals.find((a) => a.k === k && a.form === 0 && a.sex === 1);
    sim.runTo(sim.tick + 2); roomDay(sim);
    const u = sim.usualN[k]; assert.equal(u, 5, 'the duck-bills\' usual number');
    if (on) {
      assert.equal(sim.roomW, 4); assert.equal(crowdOf(sim, k, 0).cnt, 8); assert.equal(crowdOf(sim, k, 1).cnt, 2);
      assert.equal(sim.roomNow[roomIx(sim, p)], 0, 'Parasaurolophus: 8 of them, past their usual number and a half: no room');
      assert.ok(sim.roomNow[roomIx(sim, f)] >= 2, 'Corythosaurus: 2 of them, room for young (' + sim.roomNow[roomIx(sim, f)] + ')');
    } else { assert.equal(sim.roomW, 1); assert.equal(sim.roomNow[roomIx(sim, f)], 0, 'off: one room for the kind, full'); assert.equal(roomIx(sim, f), k); }
  }
});
test('round fifteen: a kind of one species is as before: with every kind one species, the switch on and off give the same run', { skip: !LSEA && 'no land file here' }, () => {
  const kept = SPECIES.map((s) => s.forms); for (const s of SPECIES) if (s.forms && s.forms.length > 1) s.forms = [s.forms[0]];
  try {
    const a = makeSim({ seed: 23 }, { land: LSEA }), b = makeSim({ seed: 23, costs: { speciesRoom: 0 } }, { land: LSEA });
    for (let i = 0; i < 8; i++) { a.runTo(a.tick + TPD / 2); b.runTo(b.tick + TPD / 2); }
    assert.equal(a.roomW, 4); assert.equal(b.roomW, 1); assert.equal(landSig(a), landSig(b));
  } finally { SPECIES.forEach((s, i) => { s.forms = kept[i]; }); }
});
test('round fifteen: which species start turns with the run\'s number: the same number the same two, all four start equally often over many runs, no dice drawn', { skip: !LSEA && 'no land file here' }, () => {
  // (the turn alone, over 1,200 run numbers: each species of a four-species kind starts in about half, and is first (the grown pair) in about a quarter)
  for (const k of [kindIndex('duckbill'), kindIndex('midhunter')]) {
    const st = [0, 0, 0, 0], first = [0, 0, 0, 0]; for (let s = 1; s <= 1200; s++) { const o = turnOrder(4, 2, s, k); assert.notEqual(o[0], o[1]); st[o[0]]++; st[o[1]]++; first[o[0]]++; }
    for (let i = 0; i < 4; i++) { assert.ok(Math.abs(st[i] - 600) <= 6, 'started ' + st); assert.ok(Math.abs(first[i] - 300) <= 6, 'first ' + first); }
  }
  // (real runs: 36 seed numbers, as the batches use them)
  const seeds = []; for (const s of [1, 2, 3, 4, 5, 6]) for (let r = 1; r <= 6; r++) seeds.push(s * 1000 + r);
  const count = { duckbill: [0, 0, 0, 0], midhunter: [0, 0, 0, 0] };
  for (const seed of seeds) {
    // (round sixteen: with "Each species lives by its own weight and speed" a starting animal's age is worked out again for its species'
    // own growing and life, so the turn is checked with it off)
    const on = makeSim({ seed, costs: { speciesBody: 0, allSpecies: 0 } }, { land: LSEA }), off = makeSim({ seed, costs: { speciesRoom: 0, speciesBody: 0, allSpecies: 0 } }, { land: LSEA });
    assert.deepEqual(on.animals.map((a) => [a.id, a.k, a.sex, a.grow, a.born]), off.animals.map((a) => [a.id, a.k, a.sex, a.grow, a.born]), 'the same animals: no dice drawn');
    assert.equal(on.rng.next(), off.rng.next(), 'the run\'s dice where they were');
    for (const id of ['duckbill', 'midhunter']) { const s = startedOf(on, id); assert.equal(s.length, 2, id); for (const i of s) count[id][i]++;
      for (const c of formsOf(on, id)) if (c.F + c.M > 0) assert.ok(c.F >= 1 && c.M >= 1, 'each that starts has a pair'); }
    if (seed === 1001) { const again = makeSim({ seed, costs: { allSpecies: 0 } }, { land: LSEA }); assert.deepEqual(startedOf(again, 'duckbill'), startedOf(on, 'duckbill')); assert.deepEqual(on.animals.map((a) => a.form), again.animals.map((a) => a.form)); }
  }
  for (const id in count) for (const n of count[id]) assert.ok(n >= 12 && n <= 24, id + ': each species starts in a fair share of 36 runs ' + count[id]);
});
test('round fifteen: a fair deal: over 36 runs each species is as often the one with the grown pair as the one with the younger starters', { skip: !LSEA && 'no land file here' }, () => {
  const grownPair = {}, young = {}; let runs = 0;
  for (let seed = 1001; seed <= 1036; seed++) { const sim = makeSim({ seed }, { land: LSEA }); runs++;
    for (const id of MIXED) { const k = kindIndex(id); const made = sim.animals.filter((a) => a.k === k), F = SPECIES[k].forms;
      // (the kind's grown pair is the first female and the first male made (addHerds): their species is the one dealt first)
      const f0 = made.find((a) => a.sex === 1), key = id + ':' + F[f0.form][0]; grownPair[key] = (grownPair[key] || 0) + 1;
      for (const a of made) if (a.grow < 1) { const y = id + ':' + F[a.form][0]; young[y] = (young[y] || 0) + 1; } } }
  for (const id of ['tyrant', 'longneck']) { const F = SPECIES[kindIndex(id)].forms; for (const f of F) { const n = grownPair[id + ':' + f[0]] || 0; assert.ok(n >= 12 && n <= 24, id + ' ' + f[0] + ' has the grown pair in ' + n + ' of 36'); } }
  for (const id of ['duckbill', 'midhunter']) for (const f of SPECIES[kindIndex(id)].forms) { const n = grownPair[id + ':' + f[0]] || 0; assert.ok(n >= 5 && n <= 14, id + ' ' + f[0] + ' has the grown pair in ' + n + ' of 36'); }
  assert.equal(runs, 36);
});
test('round fifteen: "All four species start": the duck-bills and the mid hunters start a female and a male of every species, 8 each; nothing else changes', { skip: !LSEA && 'no land file here' }, () => {
  const four = makeSim({ seed: 3001, costs: { allSpecies: 1 } }, { land: LSEA }), two = makeSim({ seed: 3001, costs: { allSpecies: 0 } }, { land: LSEA });
  for (const id of ['duckbill', 'midhunter']) { const f = formsOf(four, id); assert.deepEqual(f.map((c) => [c.F, c.M]), [[1, 1], [1, 1], [1, 1], [1, 1]], id); }
  for (const id of ['runner', 'horned', 'raptor', 'tyrant', 'longneck']) assert.equal(four.animals.filter((a) => a.k === kindIndex(id)).length, two.animals.filter((a) => a.k === kindIndex(id)).length, id);
  const off = makeSim({ seed: 3001, costs: { allSpecies: 1, ownSpecies: 0 } }, { land: LSEA }); assert.equal(off.animals.filter((a) => a.k === kindIndex('duckbill')).length, 5, 'needs "Species keep to their own"');
});
test('round fifteen: "A species\' share of its kind\'s number" holds each species of a mixed kind near that share; a kind of one species is not touched', () => {
  const it = item15('speciesShare'); assert.ok(it && it[1] === 1, 'in the table, 1 by default');
  const room = (share, id, form) => { const sim = stage({ costs: { handCrowd: 2, speciesShare: share } }), [x, y] = landSpot(sim, 3), k = kindIndex(id);
    for (let i = 0; i < 4; i++) put(sim, id, x + i * 6, y, 1, { form, sex: i % 2 }); sim.runTo(sim.tick + 2); roomDay(sim); return sim.roomNow[k * 4 + form]; };
  assert.ok(room(0.6, 'duckbill', 1) < room(1, 'duckbill', 1), 'a duck-bill species has less room at 0.6 (' + room(0.6, 'duckbill', 1) + ' against ' + room(1, 'duckbill', 1) + ')');
  assert.equal(room(0.6, 'horned', 0), room(1, 'horned', 0), 'the three-horns (one species) as before');
});

// ---- round sixteen: each species its own weight and speed ----
test('round sixteen: "Each species lives by its own weight and speed" is in "Species inside a kind", on, with his words', () => {
  const g = C.TABLE.find((x) => x.id === 'species14'), it = item15('speciesBody'); assert.ok(it && g.items.includes(it));
  assert.equal(it[1], 1); assert.equal(it[5], 'Each species lives by its own weight and speed');
  assert.ok(it[6].includes('The game\'s maker: "Yes, in a round of its own: each species gets its real weight and length'), 'hover text in his words');
});
test('round sixteen: every species of every mixed kind has a sourced weight, a range around it and a hip height; the one rule for legs', async () => {
  const R = await import('../real.js?v=32');
  for (const id of MIXED) for (const [name] of SPECIES[kindIndex(id)].forms) {
    const w = R.WEIGHTS[name]; assert.ok(w && w.kg > 0 && w.src.length > 20, name); if (w.lo) assert.ok(w.lo <= w.kg && w.kg <= w.hi, name + ' inside its range');
    assert.ok(R.hipOf(name) > 0, name + ' hip'); assert.ok(R.realLen(name) > 0, name + ' length'); }
  assert.equal(R.kgShare('Deinonychus', 'Deinonychus'), 1); assert.equal(R.legShare('Deinonychus', 'Deinonychus'), 1);
  // (the same weight with longer legs: faster by the square root of the hips)
  assert.ok(Math.abs(R.legShare('Tyrannosaurus', 'Giganotosaurus') - Math.sqrt(3.7 / 3.8 / Math.cbrt(6800 / 7210))) < 1e-12);
});
const bodyOfA = (a) => [a.adult, a.vtop, a.walk, a.len, a.restSec, a.strike, a.tough, a.growSteps, a.lifeSteps].map((v) => +v.toPrecision(10)).join(',');
test('round sixteen: on, each species grows to its own real weight and length and lives by it; its kind\'s first species and the kinds of one species are as before', async () => {
  const { formShares, formAdult } = await import('../animals.js?v=32'), R = await import('../real.js?v=32');
  const make = (on, id, form) => { const sim = stage({ costs: { speciesBody: on } }), k = kindIndex(id), [x, y] = landSpot(sim, 3); const a = put(sim, id, x, y, 1); a.form = form; refit(sim, a); return a; };
  const { refitForm: refit } = await import('../animals.js?v=32');
  for (const id of MIXED) { const F = SPECIES[kindIndex(id)].forms, k = kindIndex(id);
    assert.equal(bodyOfA(make(1, id, 0)), bodyOfA(make(0, id, 0)), id + ': its first species as before');
    for (let f = 1; f < F.length; f++) { const on = make(1, id, f), off = make(0, id, f), want = R.weightOf(F[f][0]);
      assert.ok(Math.abs(on.adult / want - 1) < 1e-6, F[f][0] + ' grows to ' + want + ' kg (' + on.adult + ')');
      assert.ok(Math.abs(on.len / R.realLen(F[f][0]) - 1) < 1e-6, F[f][0] + ' is its own length');
      assert.ok(Math.abs(off.adult / R.weightOf(F[0][0]) - 1) < 1e-6, 'off: ' + F[f][0] + ' has its kind\'s weight');
      // (by the kind's rules: lighter eats less, is weaker, grows up sooner; its leg share on its speed)
      const lighter = want < R.weightOf(F[0][0]); assert.equal(on.restSec < off.restSec, lighter, F[f][0] + ' food'); assert.equal(on.strike < off.strike, lighter, F[f][0] + ' strength'); assert.equal(on.growSteps < off.growSteps, lighter, F[f][0] + ' growing up');
      assert.ok(Math.abs(formAdult(SPECIES[k], f, { ...C.tableWith(), speciesBody: 1, ownSpecies: 1 }) / want - 1) < 1e-6);
      assert.ok(formShares({ speciesBody: 1, ownSpecies: 1 }, k, f)[1] === R.legShare(F[0][0], F[f][0])); } }
  for (const id of ['runner', 'horned', 'clubtail', 'scavenger', 'eggthief', 'flyer']) assert.equal(bodyOfA(make(1, id, 0)), bodyOfA(make(0, id, 0)), id);
  // (examples the game's maker can check: a Coelophysis about 20 kg and 3 m, a Diplodocus 13 t and faster than a Brachiosaurus)
  const co = make(1, 'raptor', 1), de = make(1, 'raptor', 0), di = make(1, 'longneck', 1), br = make(1, 'longneck', 0);
  assert.ok(co.adult < 21 && co.len < 3.05 && de.adult > 72); assert.ok(di.adult < 13100 && di.vtop > br.vtop && di.restSec < br.restSec);
});
test('round sixteen: in a run every animal\'s body is its species\' (the starting ones dealt a species, the hatchlings their mother\'s), each its own around it; off, all of a kind alike', { skip: !LSEA && 'no land file here' }, async () => {
  const { formShares } = await import('../animals.js?v=32');
  const sim = makeSim({ seed: 1005 }, { land: LSEA }); let hatched = 0;
  const check = () => { for (const a of sim.animals) { const s = formShares(sim.T, a.k, a.form), want = C.adultMass(a.g, sim.T) * (s ? s[0] : 1); assert.ok(Math.abs(a.adult / want - 1) < 1e-9, SPECIES[a.k].id + ' #' + a.id); if (a.gen > 0) hatched++; } };
  check(); for (let i = 0; i < 4; i++) { sim.runTo(sim.tick + TPY / 2); check(); }
  assert.ok(hatched > 50, 'hatchlings looked at: ' + hatched);
  // (each its own: the grown ones of a species are not all one weight; the middle near its species' weight)
  const ra = kindIndex('raptor'), co = sim.animals.filter((a) => a.k === ra && a.form === 1 && a.grow >= 1).map((a) => a.adult).sort((p, q) => p - q);
  if (co.length >= 3) { assert.ok(co[co.length - 1] / co[0] > 1.05, 'Coelophysis weights ' + co.map(Math.round)); assert.ok(co[co.length >> 1] > 12 && co[co.length >> 1] < 32, 'middle ' + co[co.length >> 1]); }
  // (starting animals keep their share of growing up: none past its span, the young still young)
  const s0 = makeSim({ seed: 1005 }, { land: LSEA }), s1 = makeSim({ seed: 1005, costs: { speciesBody: 0 } }, { land: LSEA });
  assert.deepEqual(s0.animals.map((a) => [a.id, a.k, a.form, a.sex, a.grow]), s1.animals.map((a) => [a.id, a.k, a.form, a.sex, a.grow]), 'the same starting animals');
  for (const a of s0.animals) assert.ok(s0.tick - a.born <= a.lifeSteps, 'within its span');
  assert.equal(s0.rng.next(), s1.rng.next(), 'no dice drawn');
  for (const a of s1.animals) { const sp = SPECIES[a.k]; if (sp.forms && sp.forms.length > 1) assert.ok(Math.abs(a.adult / C.adultMass(a.g, s1.T) - 1) < 1e-12, 'off: the kind\'s weight'); }
});
test('round sixteen: a species\' usual number follows its own weight by the family rule (a lighter species a few more); off, the kind\'s', async () => {
  const { usualSp } = await import('../behaviour.js?v=32');
  for (const on of [1, 0]) { const sim = stage({ costs: { speciesBody: on, handCrowd: 2 } }), k = kindIndex('raptor'), [x, y] = landSpot(sim, 3); put(sim, 'raptor', x, y, 1); sim.runTo(sim.tick + 2);
    const de = usualSp(sim, k, 0), co = usualSp(sim, k, 1), di = usualSp(sim, kindIndex('longneck'), 1), br = usualSp(sim, kindIndex('longneck'), 0);
    assert.equal(de, sim.usualN[k]);
    if (on) { assert.ok(co > de * 1.15 && co < de * 1.3, 'Coelophysis ' + co + ' against ' + de); assert.ok(di > br); } else { assert.equal(co, de); assert.equal(di, br); } }
});


test('round seventeen: the little scavenger runs at the study\'s speed, about 64 km/h, and walks as before; no other kind changes', () => {
  const top = (id, scavSpeed) => { const sim = stage({ costs: { scavSpeed } }), [x, y] = landSpot(sim, 6), a = put(sim, id, x, y); return [a.vtop * 3.6, a.walk]; };
  const now = top('scavenger', 2), was = top('scavenger', 1); assert.equal(item15('scavSpeed')[1], 2, 'on by default');
  assert.ok(now[0] > 58 && now[0] < 70, 'top speed ' + now[0].toFixed(0)); assert.ok(Math.abs(now[0] / was[0] - 2) < 1e-9); assert.equal(now[1], was[1]);
  for (const id of ['raptor', 'eggthief', 'midhunter']) assert.deepEqual(top(id, 2), top(id, 1), id);
});
test('round seventeen: raptors wary of mid hunters: one walking up is noticed and kept from at a distance where, at 0, it is not; only mid hunters', () => {
  const feared = (id, raptorWary, off) => { let n = 0; for (let seed = 1; seed <= 4; seed++) { const sim = stage({ seed, costs: { raptorWary } }), [x, y] = landSpot(sim, 6);
    const r = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0, wind: 1 }); r.energy = r.eMax * 0.9; const m = put(sim, id, x + off, y, 1, { water: 1 }); m.energy = m.eMax; m.state = REST; m.thinkAt = 1e15; m.next = 1e15;
    run(sim, 20); if (r.rT > 0 && Math.abs(r.rX - m.x) < 5) n++; } return n; };
  assert.equal(item15('raptorWary')[0], 'raptorWary'); assert.equal(feared('midhunter', 0, 40), 0, 'off: nothing remembered'); assert.equal(feared('midhunter', 1, 40), 4, 'on: it marks the place'); assert.equal(feared('tyrant', 1, 40), 0, 'only mid hunters');
});
test('round seventeen: raptors run flat out at "Raptors\' top speed" times before, both species, and walk as before', () => {
  for (const form of [0, 1]) { const top = (raptorSpeed) => { const sim = stage({ costs: { raptorSpeed } }), [x, y] = landSpot(sim, 6), a = put(sim, 'raptor', x, y, 1, { form }); return [a.vtop, a.walk]; };
    const a = top(1.2), b = top(1); assert.ok(Math.abs(a[0] / b[0] - 1.2) < 1e-9); assert.equal(a[1], b[1]); }
});
test('round seventeen: the extra speed is for running flat out only: a trot is as fast as before', async () => {
  const { speedFor } = await import('../behaviour.js?v=32');
  for (const [id, key, k] of [['scavenger', 'scavSpeed', 2], ['raptor', 'raptorSpeed', 1.2]]) { const at = (v, pace) => { const sim = stage({ costs: { [key]: v } }), [x, y] = landSpot(sim, 6), a = put(sim, id, x, y, 1, { wind: 1 }); return speedFor(sim, a, pace); };
    for (const pace of [0.7, 1, 1.15, 1.3]) assert.ok(Math.abs(at(k, pace) - at(1, pace)) < 1e-9, id + ' at pace ' + pace); assert.ok(at(k, 2) > at(1, 2) * 1.15, id + ' flat out'); }
});

// ---------------------------------------------------------------- round eighteen: resting and getting away ----
test('round eighteen: a full raptor with nothing to do lies up (awake) and walks far less in half a day than at 0; on by default', async () => {
  const { WHY_LIE_UP } = await import('../behaviour.js?v=32');
  assert.equal(item15('fullLie')[1], 1, 'on by default');
  const go = (fullLie) => { let m = 0, lay = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, costs: { fullLie } }), [x, y] = landSpot(sim, 6);
    const r = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0 }); r.energy = r.eMax * 0.95; let px = r.x, py = r.y;
    for (let i = 0; i < 90; i++) { run(sim, 120); r.energy = Math.max(r.energy, r.eMax * 0.95); m += Math.hypot(r.x - px, r.y - py); px = r.x; py = r.y; if (r.why === WHY_LIE_UP) lay++; } } return [m, lay]; };
  const on = go(1), off = go(0);
  assert.ok(on[0] < off[0] * 0.5, 'walked ' + on[0].toFixed(0) + ' m against ' + off[0].toFixed(0)); assert.ok(on[1] > 90, 'lay up ' + on[1] + ' of 270 looks'); assert.equal(off[1], 0);
});
test('round eighteen: full hunters lying up together each have a place of their own: no tail or neck through another', async () => {
  const { WHY_LIE_UP } = await import('../behaviour.js?v=32'); let looks = 0, close = 0, lay = 0;
  for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 } }), [x, y] = landSpot(sim, 8), A = [];
    for (let i = 0; i < 4; i++) { const a = put(sim, 'tyrant', x + i * 5, y, 1, { water: 1, tired: 0 }); a.energy = a.eMax * 0.95; A.push(a); }
    for (let i = 0; i < 60; i++) { run(sim, 60); for (const a of A) { a.energy = Math.max(a.energy, a.eMax * 0.95); a.water = 1; }
      const R = A.filter((a) => a.alive && a.state === REST && a.why === WHY_LIE_UP); lay += R.length;
      for (const a of R) for (const b of R) if (a.id < b.id) { looks++; if (dist(a, b) < 0.3 * (a.len + b.len)) close++; } } }
  assert.ok(lay > 100, 'lay up ' + lay + ' of 720 looks'); assert.ok(looks > 30, looks + ' pairs lying'); assert.ok(close < looks * 0.1, close + ' of ' + looks + ' pairs too close');
});
test('round eighteen: a little scavenger that sees a raptor not after it, and is the faster, slips away well beyond it; at 0 it does not', async () => {
  // (the raptor at its old top speed, under the scavenger's: one slower than the raptor keeps still within 100 m of it)
  const { WHY_SLIP_AWAY } = await import('../behaviour.js?v=32');
  const far = (smallAway) => { let d = 0, slip = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { smallAway, raptorSpeed: 1 } }), [x, y] = landSpot(sim, 8);
    const r = put(sim, 'raptor', x + 50, y, 1, { water: 1 }); r.energy = r.eMax; r.state = REST; r.thinkAt = 1e15; r.next = 1e15;
    const s = put(sim, 'scavenger', x, y, 1, { water: 1 }); s.energy = s.eMax;
    run(sim, 300, () => { if (s.why === WHY_SLIP_AWAY) slip++; return false; }); d += Math.hypot(s.x - r.x, s.y - r.y); } return [d / 3, slip]; };
  const on = far(1), off = far(0);
  assert.ok(on[0] > 200, 'on: ' + on[0].toFixed(0) + ' m from the raptor'); assert.ok(on[0] > off[0] + 100, 'off: ' + off[0].toFixed(0) + ' m'); assert.ok(on[1] > 0); assert.equal(off[1], 0);
});
test('round eighteen: an egg thief, slower than a raptor, does not move off while the raptor is within 100 m of it', async () => {
  const { WHY_SLIP_AWAY } = await import('../behaviour.js?v=32'); let slip = 0;
  for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 } }), [x, y] = landSpot(sim, 8);
    const r = put(sim, 'raptor', x + 50, y, 1, { water: 1 }); r.energy = r.eMax; r.state = REST; r.thinkAt = 1e15; r.next = 1e15;
    const s = put(sim, 'eggthief', x, y, 1, { water: 1 }); s.energy = s.eMax; assert.ok(s.vtop < r.vtop, 'the raptor is the faster');
    run(sim, 120, () => { if (s.why === WHY_SLIP_AWAY && Math.hypot(s.x - r.x, s.y - r.y) < 100) slip++; return false; }); }
  assert.equal(slip, 0);
});
test('round eighteen: a raptor kills a little scavenger: one of its family near by leaves for good and keeps out of the place; at 0 it stays', async () => {
  const { WHY_LEAVE } = await import('../behaviour.js?v=32');
  const go = (smallLeave) => { const sim = stage({ world: { w: 160 }, costs: { smallLeave, smallAway: 0 } }), [x, y] = landSpot(sim, 8);
    const s = put(sim, 'scavenger', x, y, 1, { water: 1 }); s.energy = s.eMax; sim.runTo(sim.tick + 2);
    if (smallLeave > 0) sim.kills18 = [{ x: x + 30, y, lin: s.lin, form: s.form, tick: sim.tick }];
    let left = 0; run(sim, 600, () => { if (s.why === WHY_LEAVE) left++; return false; }); return [Math.hypot(s.x - x - 30, s.y - y), left, s.bad]; };
  const on = go(1), off = go(0);
  assert.ok(on[1] > 0 && on[2] !== null && on[2].length === 2, 'it left and marked the place'); assert.ok(on[0] > 300, 'now ' + on[0].toFixed(0) + ' m from it'); assert.equal(off[1], 0); assert.equal(off[2], null);
});
test('round eighteen: small kinds in pairs and threes: a crowd of eight grown little scavengers spreads out; at 0 it keeps together', () => {
  const spread = (smallSpread) => { let s = 0; for (let seed = 1; seed <= 2; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { smallSpread } }), [x, y] = landSpot(sim, 8), A = [];
    for (let i = 0; i < 8; i++) { const a = put(sim, 'scavenger', x + (i % 4) * 6, y + Math.floor(i / 4) * 6, 1, { water: 1 }); a.energy = a.eMax; A.push(a); }
    run(sim, 1800); let n = 0; for (const a of A) n += A.filter((b) => b !== a && dist(a, b) < 40).length; s += n / A.length; } return s / 2; };
  const on = spread(1), off = spread(0);
  assert.ok(on < off - 1 && on < 3.5, 'others within 40 m: ' + on.toFixed(1) + ' against ' + off.toFixed(1));
});
test('round eighteen: the three small-kind numbers are on by default and go down to 0 (as before); walking cost raised one step to 0.375', () => {
  for (const key of ['smallAway', 'smallLeave', 'smallSpread']) { const it = item15(key); assert.equal(it[1], 1, key + ' on by default'); assert.equal(it[2], 0); }
  assert.equal(item15('walkCost')[1], 0.375);
});

// ---------------------------------------------------------------- round nineteen: full hunters leave the body ----
// (a body as die() leaves one, with `kg` of meat)
const body = (sim, x, y, kg, k = kindIndex('duckbill')) => { const c = { x, y, bank: sim.world.bank[sim.world.cellAt(x, y)], meat: kg, kg0: kg, lin: 0, k, born: sim.tick, sick: false, len: 8, by: -1, open: true }; sim.carcasses.push(c); return c; };
test('round nineteen: a tyrant and a mid hunter that have eaten their fill walk off from the body past the distance smaller hunters give them, and lie up there; at 0 they lie up by it', async () => {
  const { WHY_LIE_UP, WHY_LEAVE_BODY } = await import('../behaviour.js?v=32');
  assert.equal(item15('fullLeave')[1], 1, 'on by default'); assert.equal(item15('fullLeave')[2], 0);
  const go = (id, fullLeave) => { let d = 0, left = 0, lay = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { fullLeave } }), [x, y] = landSpot(sim, 8);
    const c = body(sim, x, y, 3000), a = put(sim, id, x + 3, y, 1, { water: 1, tired: seed === 3 ? 0.9 : 0 }); a.energy = a.eMax * 0.9; a.state = 10; a.food = c;   // (FEED; the third tired: it would rest, and walks off first)
    run(sim, 900, () => { a.water = 1; c.meat = Math.max(c.meat, 1000); if (a.why === WHY_LEAVE_BODY) left++; return false; }); d += dist(a, c); if (a.why === WHY_LIE_UP) lay++; } return [d / 3, left, lay]; };
  for (const [id, far] of [['tyrant', 100], ['midhunter', 200]]) {
    const on = go(id, 1), off = go(id, 0); if (process.env.SHOW) console.log(id, on, off);
    assert.ok(on[0] > far, id + ' on: ' + on[0].toFixed(0) + ' m from the body'); assert.ok(on[1] > 0, id + ' walked off'); assert.ok(on[2] >= 2, id + ' lies up out there (' + on[2] + ' of 3)');
    assert.ok(off[0] < 70, id + ' off: ' + off[0].toFixed(0) + ' m from the body'); assert.equal(off[1], 0);
  }
});

// ---------------------------------------------------------------- round nineteen: duck-bills and fishers wary of hunters ----
test('round nineteen: a duck-bill and a fisher notice a grown hunter well beyond the distance they would take it for a danger and walk off from it; at 0 they stay', async () => {
  const { WHY_WARY } = await import('../behaviour.js?v=32');
  for (const key of ['duckWary', 'fisherWary', 'raptorHunt']) { assert.equal(item15(key)[1], 1, key + ' on by default'); assert.equal(item15(key)[2], 0); }
  const go = (id, hid, D, n) => { let gain = 0, wary = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { duckWary: n, fisherWary: n, waryWeigh: 0 } }), [x, y] = landSpot(sim, 12); sim.runTo(Math.round(TPD * 0.45));   // (by day; round twenty's "Wary of the hunters that matter" off, as the hunter here stands full)
    const a = put(sim, id, x, y, 1, { water: 1, tired: 0 }); a.energy = a.eMax;
    const ok = (px, py) => sim.world.canWalk(px, py, a); let hx = x + D, hy = y; for (const [dx, dy] of [[D, 0], [-D, 0], [0, D], [0, -D]]) if (ok(x + dx, y + dy)) { hx = x + dx; hy = y + dy; break; }
    const h = put(sim, hid, hx, hy, 1, { water: 1, tired: 0 }); h.energy = h.eMax;
    run(sim, 120, () => { a.water = 1; h.water = 1; h.energy = h.eMax; h.x = hx; h.y = hy; if (a.why === WHY_WARY) wary++; return false; }); gain += dist(a, h) - D; } return [gain / 3, wary]; };
  for (const [id, hid, D] of [['duckbill', 'midhunter', 200], ['fisher', 'tyrant', 160]]) {
    const on = go(id, hid, D, 1), off = go(id, hid, D, 0); if (process.env.SHOW) console.log(id, on, off);
    assert.ok(on[1] > 0, id + ' moved off for hunters'); assert.equal(off[1], 0);
    assert.ok(on[0] > off[0] + 40, id + ': on it got ' + on[0].toFixed(0) + ' m farther, off ' + off[0].toFixed(0));
  }
});

// ---------------------------------------------------------------- round twenty: raptors weigh hunters, raptors together, herds that warn ----
test('round twenty: a hungry raptor eats at a body a full mid hunter lies up beside, and still keeps off one a hungry mid hunter is eating; at 0 it keeps off both', async () => {
  const { WHY_LIE_UP } = await import('../behaviour.js?v=32');
  assert.equal(item15('raptorWeigh')[1], 1, 'on by default'); assert.equal(item15('raptorWeigh')[2], 0);
  const go = (raptorWeigh, eating) => { let ate = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { raptorWeigh } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const c = body(sim, x, y, 800), m = put(sim, 'midhunter', x + 25, y, 1, { water: 1 });
    if (eating) { m.energy = m.eMax * 0.5; m.state = 10; m.food = c; m.x = x + 3; } else { m.energy = m.eMax; m.state = REST; m.why = WHY_LIE_UP; }
    m.thinkAt = 1e15; m.next = 1e15;
    const r = put(sim, 'raptor', x - 70, y, 1, { water: 1, tired: 0, wind: 1 }); r.energy = r.eMax * 0.55;
    if (run(sim, 150, () => { r.water = 1; c.meat = Math.max(c.meat, 500); return r.state === 10 && r.food === c; })) ate++; } return ate; };
  const lyingOn = go(1, false), lyingOff = go(0, false), eatingOn = go(1, true), eatingOff = go(0, true);
  if (process.env.SHOW) console.log({ lyingOn, lyingOff, eatingOn, eatingOff });
  assert.ok(lyingOn >= 2, 'on: it ate beside a full mid hunter lying up in ' + lyingOn + ' of 3'); assert.equal(lyingOff, 0, 'off: it kept off');
  assert.equal(eatingOn, 0, 'on: it keeps off a body a hungry mid hunter is eating'); assert.equal(eatingOff, 0);
});
test('round twenty: a lone raptor walks to where it last saw others of its species, and a pack living in a ground takes it in; at 0 it does neither', async () => {
  const { WHY_JOIN } = await import('../behaviour.js?v=32');
  for (const key of ['raptorJoin', 'edgeTry']) { assert.equal(item15(key)[1], 1, key + ' on by default'); assert.equal(item15(key)[2], 0); }
  const go = (raptorJoin) => { let met = 0, inn = 0, went = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { raptorJoin } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const ok = (px, py) => sim.world.canWalk(px, py, { m: 50, flies: false }); let ox = 300, oy = 0; for (const [dx, dy] of [[300, 0], [-300, 0], [0, 300], [0, -300]]) if (ok(x + dx, y + dy)) { ox = dx; oy = dy; break; }
    const P = [put(sim, 'raptor', x + ox, y + oy, 1, { water: 1, form: 0, sex: 1 }), put(sim, 'raptor', x + ox + 4, y + oy + 4, 1, { water: 1, form: 0, sex: 1 })];
    const gd = { male: null, x: x + ox, y: y + oy, r: 300, lin: P[0].lin, k: P[0].k, form: 0, since: 0, females: 2, young: 0, males: 0 };
    for (const p of P) { p.grp = gd; p.energy = p.eMax * 0.7; p.state = REST; p.thinkAt = 1e15; p.next = 1e15; }
    const a = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0, wind: 1, form: 0, sex: 1 }); a.energy = a.eMax * 0.7; a.kinX = x + ox; a.kinY = y + oy; a.kinT = sim.tick; a.loneT = sim.tick - TPD;
    run(sim, 1400, () => { a.water = 1; a.energy = a.eMax * 0.7; a.tired = 0; if (a.why === WHY_JOIN) went++; return false; });
    if (process.env.SHOW) console.log('d', dist(a, P[0]).toFixed(0), 'herdN', a.herdN, 'with', a.withG === gd, a.withT, sim.tick, 'grp', a.grp === gd, a.lin, P[0].lin, a.form, P[0].form, a.state, a.why);
    if (dist(a, P[0]) < 130) met++; if (a.grp === gd) inn++; } return [met, inn, went]; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log(on, off);
  assert.ok(on[2] > 0 && on[0] >= 2, 'on: it went to them (' + on[0] + ' of 3)'); assert.ok(on[1] >= 2, 'on: taken in (' + on[1] + ' of 3)');
  assert.equal(off[0], 0, 'off: it stayed away'); assert.equal(off[1], 0); assert.equal(off[2], 0);
});
test('round twenty: a starving raptor alone tries a young duck-bill at its herd\'s edge, its mother close by; a fed one, or at 0, does not', async () => {
  const { WHY_EDGE } = await import('../behaviour.js?v=32');
  const go = (edgeTry, e) => { let tried = 0; for (let seed = 1; seed <= 4; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { edgeTry } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const mom = put(sim, 'duckbill', x + 75, y, 1, { water: 1, sex: 1 }), yg = put(sim, 'duckbill', x + 60, y, 0.4, { water: 1 }); yg.momRef = mom; mom.dependents = 1;
    for (const b of [mom, yg]) { b.energy = b.eMax; b.thinkAt = 1e15; b.next = 1e15; }
    const r = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0, wind: 1 }); r.energy = r.eMax * e;
    if (run(sim, 40, () => { r.water = 1; r.energy = r.eMax * e; return (r.state === STALK || r.state === CHASE) && r.target === yg; })) { tried++; if (process.env.SHOW) console.log('why', r.why); } } return tried; };
  const on = go(1, 0.12), off = go(0, 0.12), fed = go(1, 0.6); if (process.env.SHOW) console.log({ on, off, fed });
  assert.ok(on >= 3, 'on: a starving raptor tried the young one in ' + on + ' of 4'); assert.equal(off, 0, 'off: it left it'); assert.equal(fed, 0, 'a raptor not starving leaves it');
});
test('round twenty: a duck-bill and a fisher walk off from a hungry hunter far off as before, but hardly from a full one lying up; at 0 from both alike', async () => {
  const { WHY_WARY, WHY_LIE_UP } = await import('../behaviour.js?v=32');
  assert.equal(item15('waryWeigh')[1], 1, 'on by default'); assert.equal(item15('waryWeigh')[2], 0);
  const go = (id, hid, D, n, full) => { let wary = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { waryWeigh: n } }), [x, y] = landSpot(sim, 12); sim.runTo(Math.round(TPD * 0.45));
    const a = put(sim, id, x, y, 1, { water: 1, tired: 0 }); a.energy = a.eMax;
    const ok = (px, py) => sim.world.canWalk(px, py, a); let hx = x + D, hy = y; for (const [dx, dy] of [[D, 0], [-D, 0], [0, D], [0, -D]]) if (ok(x + dx, y + dy)) { hx = x + dx; hy = y + dy; break; }
    const h = put(sim, hid, hx, hy, 1, { water: 1, tired: 0 }); h.energy = h.eMax * (full ? 1 : 0.6);
    if (full) { h.state = REST; h.why = WHY_LIE_UP; } h.thinkAt = 1e15; h.next = 1e15;
    run(sim, 120, () => { a.water = 1; h.water = 1; h.x = hx; h.y = hy; if (a.why === WHY_WARY) wary++; return false; }); } return wary; };
  for (const [id, hid, D] of [['duckbill', 'midhunter', 200], ['fisher', 'tyrant', 160]]) {
    const hungryOn = go(id, hid, D, 1, false), fullOn = go(id, hid, D, 1, true), fullOff = go(id, hid, D, 0, true); if (process.env.SHOW) console.log(id, { hungryOn, fullOn, fullOff });
    assert.ok(hungryOn > 0, id + ': on, it still moves off from a hungry hunter'); assert.ok(fullOff > 0, id + ': off, it moves off from a full one too');
    assert.ok(fullOn * 3 <= fullOff, id + ': on, it moved off from a full one lying up in ' + fullOn + ' looks against ' + fullOff);
  }
});
test('round twenty: a duck-bill that notices a hunter gives the alarm and its herd mates know where that hunter is; at 0 they do not', async () => {
  assert.equal(item15('herdAlarm')[1], 1, 'on by default'); assert.equal(item15('herdAlarm')[2], 0);
  const go = (herdAlarm) => { let told = 0, calls = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { herdAlarm, callsADay: 1 } }), [x, y] = landSpot(sim, 10); sim.runTo(Math.round(TPD * 0.45));
    const A = put(sim, 'duckbill', x, y, 1, { water: 1, tired: 0 }), M = put(sim, 'duckbill', x - 60, y, 1, { water: 1, tired: 0 }); A.energy = A.eMax; M.energy = M.eMax; A.g[G.herding] = M.g[G.herding] = 0.8;
    const h = put(sim, 'midhunter', x + 90, y, 1, { water: 1, tired: 0 }); h.energy = h.eMax * 0.5; h.thinkAt = 1e15; h.next = 1e15;
    run(sim, 30, () => { A.water = M.water = h.water = 1; if (M.alarmBy === h) told++; return M.alarmBy === h; }); calls += sim.tally[A.k].alarms; } return [told, calls]; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log(on, off);
  assert.ok(on[0] >= 2, 'on: its herd mate was told in ' + on[0] + ' of 3'); assert.ok(on[1] >= 2); assert.equal(off[0], 0, 'off: no one told'); assert.equal(off[1], 0);
});

// ---------------------------------------------------------------- round twenty-one: mid hunters ----
test('round twenty-one: a full mid hunter keeps farther from a tyrant just hungry enough to hunt than from a full one; at 0 the same from both', async () => {
  const { WHY_KEEP_CLEAR } = await import('../behaviour.js?v=32');
  assert.equal(item15('midKeep')[1], 1, 'on by default'); assert.equal(item15('midKeep')[2], 0);
  const go = (midKeep, te) => { let d = 0, kept = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { midKeep } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const ok = (px, py) => sim.world.canWalk(px, py, { m: 2000, flies: false }); let ox = 60, oy = 0; for (const [dx, dy] of [[60, 0], [-60, 0], [0, 60], [0, -60]]) if (ok(x + dx, y + dy)) { ox = dx; oy = dy; break; }
    const t = put(sim, 'tyrant', x + ox, y + oy, 1, { water: 1, tired: 0 }); t.energy = t.eMax * te; t.state = REST; t.thinkAt = 1e15; t.next = 1e15;
    const m = put(sim, 'midhunter', x, y, 1, { water: 1, tired: 0, form: 3 }); m.energy = m.eMax * 0.9;
    run(sim, 300, () => { m.water = 1; m.energy = m.eMax * 0.9; t.energy = t.eMax * te; if (m.why === WHY_KEEP_CLEAR) kept++; return false; }); d += dist(m, t); } return [d / 3, kept]; };
  const on = go(1, 0.79), onFull = go(1, 0.97), off = go(0, 0.79), offFull = go(0, 0.97); if (process.env.SHOW) console.log({ on, onFull, off, offFull });
  assert.ok(on[0] > 110, 'on: ' + on[0].toFixed(0) + ' m from a tyrant just hungry enough to hunt'); assert.ok(on[1] > 0, 'it walked off');
  assert.ok(onFull[0] < 90, 'on: ' + onFull[0].toFixed(0) + ' m from a full tyrant (as before)');
  assert.ok(off[0] < 90 && Math.abs(off[0] - offFull[0]) < 15, 'off: ' + off[0].toFixed(0) + ' and ' + offFull[0].toFixed(0) + ' m, the same from both');
});
test('round twenty-one: a lone grown male that keeps with a pack that has a leader is taken in, and leads it when the leader dies; at 0 he is not', async () => {
  const { die, FOUGHT } = await import('../behaviour.js?v=32');
  assert.equal(item15('maleJoin')[1], 1, 'on by default'); assert.equal(item15('maleJoin')[2], 0);
  const go = (maleJoin) => { let inn = 0, led = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { maleJoin } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const L = put(sim, 'raptor', x + 6, y, 1, { water: 1, form: 0, sex: 0 }), P = [L, put(sim, 'raptor', x + 4, y + 5, 1, { water: 1, form: 0, sex: 1 }), put(sim, 'raptor', x + 8, y - 4, 1, { water: 1, form: 0, sex: 1 })];
    const gd = { male: L, x, y, r: 300, lin: L.lin, k: L.k, form: 0, since: 0, females: 2, young: 0, males: 0 }; sim.grounds.push(gd); L.ground = gd;
    for (const p of P) { if (p !== L) p.grp = gd; p.energy = p.eMax * 0.7; p.state = REST; p.thinkAt = 1e15; p.next = 1e15; }
    const a = put(sim, 'raptor', x, y + 3, 1, { water: 1, tired: 0, form: 0, sex: 0 }); a.energy = a.eMax * 0.7;
    run(sim, 1400, () => { a.water = 1; a.energy = a.eMax * 0.7; a.tired = 0; return a.grp === gd; });
    run(sim, 2000, () => { a.water = 1; a.energy = a.eMax * 0.7; a.tired = 0; return false; });   // (a day on, past his daily look: he stays)
    if (a.grp === gd && a.joinG === gd) inn++; die(sim, L, FOUGHT); if (gd.male === a && a.ground === gd) led++; } return [inn, led]; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log(on, off);
  assert.ok(on[0] >= 2, 'on: taken in and still with them a day on (' + on[0] + ' of 3)'); assert.equal(on[1], on[0], 'on: the male taken in leads when the leader dies');
  assert.equal(off[0], 0, 'off: not taken in'); assert.equal(off[1], 0);
});
test('round twenty-one: a male taken into a pack is held back while its leader lives, but not once he wins the ground himself', async () => {
  const { heldBack, driveOff } = await import('../behaviour.js?v=32');
  let held = 0, free = 0, clean = 0, n = 0;
  // (round twenty-two: with "A male taken in may father young" at 0, as it was)
  for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { maleJoin: 1, joinFather: 0 } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const L = put(sim, 'raptor', x + 6, y, 1, { water: 1, form: 0, sex: 0 }), a = put(sim, 'raptor', x, y + 3, 1, { water: 1, form: 0, sex: 0 });
    const gd = { male: L, x, y, r: 300, lin: L.lin, k: L.k, form: 0, since: 0, females: 0, young: 0, males: 0 }; sim.grounds.push(gd); L.ground = gd;
    a.grp = gd; a.joinG = gd; n++;
    if (heldBack(sim.T, a) && !heldBack(sim.T, L)) held++;
    driveOff(sim, a, L);
    if (gd.male === a && a.ground === gd && !heldBack(sim.T, a)) free++;
    if (a.grp === null && a.joinG === null) clean++; }
  assert.equal(held, n, 'taken in, the leader alive: held back, and the leader is not');
  assert.equal(free, n, 'he won the ground: he leads it and is not held back');
  assert.equal(clean, n, 'and he is no longer a pack male of the pack that took him in');
});
test('round twenty-one: a starving raptor walks to where it last saw a herd with a young one, and a hungry pack mate comes too; a fed one, or at 0, does not', async () => {
  const { WHY_HERD_GO } = await import('../behaviour.js?v=32');
  assert.equal(item15('herdGo')[1], 1, 'on by default'); assert.equal(item15('herdGo')[2], 0);
  const go = (herdGo, e) => { let went = 0, mate = 0, nearer = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { herdGo } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const ok = (px, py) => sim.world.canWalk(px, py, { m: 30, flies: false }); let ox = 500, oy = 0; for (const [dx, dy] of [[500, 0], [-500, 0], [0, 500], [0, -500], [350, 350], [-350, 350], [350, -350], [-350, -350]]) if (ok(x + dx, y + dy)) { ox = dx; oy = dy; break; }
    const r = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0, wind: 1, form: 0, sex: 1 }), m = put(sim, 'raptor', x + 5, y + 3, 1, { water: 1, tired: 0, wind: 1, form: 0, sex: 0 });
    r.ehX = x + ox; r.ehY = y + oy; r.ehT = sim.tick; r.ehK = kindIndex('duckbill'); const d0 = Math.hypot(ox, oy); let wentR = false, wentM = false;
    run(sim, 120, () => { for (const b of [r, m]) { b.water = 1; b.tired = 0; } r.energy = r.eMax * e; m.energy = m.eMax * Math.min(0.5, e + 0.1); if (r.why === WHY_HERD_GO) wentR = true; if (m.why === WHY_HERD_GO) wentM = true; return false; });
    if (wentR) went++; if (wentM) mate++; if (Math.hypot(r.x - r.ehX, r.y - r.ehY) < d0 - 60) nearer++; } return [went, mate, nearer]; };
  const on = go(1, 0.12), off = go(0, 0.12), fed = go(1, 0.6); if (process.env.SHOW) console.log({ on, off, fed });
  assert.ok(on[0] >= 2 && on[2] >= 2, 'on: it set off and got nearer (' + on + ')'); assert.ok(on[1] >= 1, 'on: its pack mate came too (' + on[1] + ' of 3)');
  assert.equal(off[0], 0, 'off: it stayed'); assert.equal(off[1], 0); assert.equal(fed[0], 0, 'a fed one stays');
});
test('round twenty-one: a hungry raptor that walked to a herd far off tries the young one it came for, by its mother, even worn out when starving; at 0 it never goes near it', async () => {
  const { WHY_HERD_GO } = await import('../behaviour.js?v=32');
  const go = (herdGo, tired = 0, eat = 0.4) => { let tried = 0, went = 0; for (let seed = 1; seed <= 4; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { herdGo } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const ok = (px, py) => sim.world.canWalk(px, py, { m: 3000, flies: false }); let ox = 0, oy = 0; for (const [dx, dy] of [[700, 0], [-700, 0], [0, 700], [0, -700], [500, 500], [-500, 500], [500, -500], [-500, -500]]) if (ok(x + dx, y + dy) && ok(x + dx + 15, y + dy)) { ox = dx; oy = dy; break; }
    if (!ox && !oy) continue;
    const mom = put(sim, 'duckbill', x + ox + 6, y + oy, 1, { water: 1, sex: 1 }), yg = put(sim, 'duckbill', x + ox, y + oy, 0.4, { water: 1 }); yg.momRef = mom; mom.dependents = 1;
    for (const b of [mom, yg]) { b.energy = b.eMax; b.thinkAt = 1e15; b.next = 1e15; }
    const r = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0, wind: 1 }); r.ehX = yg.x; r.ehY = yg.y; r.ehT = sim.tick; r.ehK = yg.k;
    if (run(sim, 900, () => { r.water = 1; r.energy = r.eMax * eat; r.wind = 1; if (tired > 0) r.tired = tired; if (r.why === WHY_HERD_GO) went++; return (r.state === STALK || r.state === CHASE) && r.target === yg; })) tried++; } return [tried, went]; };
  const on = go(1), off = go(0), worn = go(1, 1.2, 0.12); if (process.env.SHOW) console.log({ on, off, worn });
  assert.ok(on[0] >= 2, 'on: it went and tried the young one in ' + on[0] + ' of 4'); assert.equal(off[0], 0, 'off: it never went near it (' + off[0] + ')');
  assert.ok(worn[0] >= 2, 'a starving one that walked there worn out still tries: ' + worn[0] + ' of 4');
});
// ---------------------------------------------------------------- round twenty-two ----
// (a hungry mid hunter eating at a body; a tyrant D m off, `te` of full: lying up, or walking to the body; the mid hunter's boldness and caution moved by `pers`)
async function dareScene(midDare, D, te, { walk = false, run: running = false, pers = 0, me = 0.4, seeds = 3 } = {}) {
  const { WHY_DARE_LEAVE, WHY_DARE_STAY } = await import('../behaviour.js?v=32'), { FEED, WANDER } = await import('../animals.js?v=32');
  const out = { left: 0, stayed: 0, fled: 0, ate: 0, far: 0, leaves: 0 };
  for (let seed = 1; seed <= seeds; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { midDare } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const ok = (px, py) => sim.world.canWalk(px, py, { m: 7000, flies: false }); let ox = D, oy = 0; for (const [dx, dy] of [[D, 0], [-D, 0], [0, D], [0, -D]]) if (ok(x + dx, y + dy) && ok(x + dx / 2, y + dy / 2)) { ox = dx; oy = dy; break; }
    const c = { x, y, bank: sim.world.bank[sim.world.cellAt(x, y)], meat: 800, kg0: 1500, lin: 0, k: kindIndex('duckbill'), born: sim.tick, sick: false, len: 8, by: -1, open: true }; sim.carcasses.push(c);
    const t = put(sim, 'tyrant', x + ox, y + oy, 1, { water: 1, tired: walk ? 0 : 0.5, wind: 1 }); t.energy = t.eMax * te;
    if (walk) { t.state = WANDER; t.tx = x; t.ty = y; t.pace = running ? 1.6 : 1; t.thinkAt = 1e15; } else { t.state = REST; t.thinkAt = 1e15; t.next = 1e15; }
    const m = put(sim, 'midhunter', x + 2, y, 1, { water: 1, tired: 0, form: 0 }); m.g = Float32Array.from(m.g); m.g[G.boldness] += pers; m.g[G.caution] -= pers / 2; m.energy = m.eMax * me; m.state = FEED; m.food = c;
    const eat0 = c.meat; let left = false, stayed = false, fled = false, pw = -1;
    run(sim, 120, () => { m.water = 1; t.energy = t.eMax * te; if (m.why === WHY_DARE_LEAVE) left = true; if (m.why === WHY_DARE_LEAVE && pw !== WHY_DARE_LEAVE) out.leaves++; pw = m.why; if (m.why === WHY_DARE_STAY) stayed = true; if (m.state === FLEE && m.threat === t) fled = true; if (walk && dist(t, c) < 25) { t.state = IDLE; t.pace = 0; } return false; });
    out.left += left; out.stayed += stayed; out.fled += fled; out.ate += eat0 - c.meat; out.far += dist(m, c) > 40; }
  return out;
}
test('round twenty-two: a hungry mid hunter eats on beside a tyrant that will hunt soon while the risk is under its dare, and leaves the body over it; at 0 it stays as before', async () => {
  assert.equal(item15('midDare')[2], 0, 'the number goes down to 0');
  const near = await dareScene(2, 80, 0.8), off = await dareScene(0, 80, 0.8), full = await dareScene(2, 80, 0.97), far = await dareScene(2, 120, 0.8);
  if (process.env.SHOW) console.log({ near, off, full, far });
  assert.ok(near.left >= 2 && near.far >= 2, 'a tyrant about to hunt lying 80 m off: it left the body (' + JSON.stringify(near) + ')');
  assert.ok(near.leaves <= near.left + 1, 'having left, it does not go to and fro (' + near.leaves + ' leavings)'); assert.equal(off.left, 0, 'at 0 it never leaves for its dare'); assert.equal(off.far, 0, 'at 0 it stays at the body');
  assert.equal(full.left, 0, 'beside a full tyrant it eats on'); assert.ok(full.ate > near.ate, 'and eats more than when it left'); assert.ok(full.stayed >= 2, 'its card says it dares (' + full.stayed + ')');
  assert.equal(far.left, 0, 'one about to hunt but 120 m off: under its dare, it stays'); assert.ok(far.stayed >= 2, 'and its card says it dares');
});
test('round twenty-two: each mid hunter dares by its own genes: a bolder one eats on where an average one leaves; a tyrant that will hunt soon running at it it runs from, however bold', async () => {
  const avg = await dareScene(2, 80, 0.8), bold = await dareScene(2, 80, 0.8, { pers: 0.12 }), shy = await dareScene(1, 80, 0.8, { pers: -0.08 }), avg1 = await dareScene(1, 80, 0.8);
  const rush = await dareScene(1, 130, 0.75, { walk: true, run: true, pers: 0.15 });
  if (process.env.SHOW) console.log({ avg, bold, shy, avg1, rush });
  assert.ok(avg.left >= 2, 'the average one leaves (' + avg.left + ')'); assert.equal(bold.left, 0, 'the bold one stays (' + bold.left + ')'); assert.ok(bold.ate > avg.ate, 'and eats more');
  assert.equal(avg1.left, 0, 'at 1 the average one stays'); assert.ok(shy.left >= 2, 'but a shy one leaves (' + shy.left + ')');
  assert.ok(rush.fled >= 2, 'one running at it, about to hunt: it runs (' + JSON.stringify(rush) + ')');
});
// (round twenty-three: as round twenty-two, with "The leader mates first" at 0)
test('round twenty-two: a male taken into a pack fathers young while the leader lives; at 0 he is held back as before', async () => {
  const { heldBack } = await import('../behaviour.js?v=32');
  assert.equal(item15('joinFather')[1], 1, 'on by default'); assert.equal(item15('joinFather')[2], 0);
  const go = (joinFather) => { let mated = 0, stillIn = 0, held = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { maleJoin: 1, joinFather, leaderFirst: 0 } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const L = put(sim, 'raptor', x + 6, y + 200, 1, { water: 1, form: 0, sex: 0 }); L.state = REST; L.thinkAt = 1e15; L.next = 1e15;
    const gd = { male: L, x, y, r: 300, lin: L.lin, k: L.k, form: 0, since: 0, females: 1, young: 0, males: 0 }; sim.grounds.push(gd); L.ground = gd;
    const f = put(sim, 'raptor', x + 4, y + 4, 1, { water: 1, tired: 0, form: 0, sex: 1 }); f.grp = gd; f.lastBred = -1e9; f.energy = f.eMax * 0.95;
    const a = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0, form: 0, sex: 0 }); a.grp = gd; a.joinG = gd; a.energy = a.eMax * 0.9;
    if (heldBack(sim.T, a)) held++;
    if (run(sim, 600, () => { for (const b of [a, f]) { b.water = 1; b.tired = 0; b.energy = b.eMax * 0.9; } return f.mate === a || f.gravid > 0; }) && (f.mate === a || f.gravid > 0)) mated++;
    if (a.grp === gd && a.joinG === gd) stillIn++; } return [mated, stillIn, held]; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on[0] >= 2, 'on: the female of his pack mated with him (' + on[0] + ' of 3)'); assert.equal(on[2], 0, 'on: nobody held back');
  assert.equal(on[1], 3, 'and after fathering he is still one of the pack');
  assert.equal(off[0], 0, 'off: she never mates with him while the leader lives'); assert.equal(off[2], 3, 'off: held back');
});
test('round twenty-two: a starving raptor that finds the herd it walked to gone follows its scent and reaches the young one; at 0 it gives up at the empty place', async () => {
  const { WHY_HERD_FOLLOW, WHY_HERD_GO } = await import('../behaviour.js?v=32'), { SEEK } = await import('../animals.js?v=32');
  assert.equal(item15('herdFollow')[1], 1, 'on by default'); assert.equal(item15('herdFollow')[2], 0);
  const go = (herdFollow) => { let reached = 0, followed = 0, n = 0, secsTo = 0; const light = []; for (let seed = 1; seed <= 4; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { herdGo: 1, herdFollow } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const w = sim.world, ok = (px, py) => w.canWalk(px, py, { m: 3000, flies: false }); let ux = 0, uy = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let good = true; for (let s = 0; s <= 900; s += 20) if (!ok(x + dx * s, y + dy * s)) good = false; if (good) { ux = dx; uy = dy; break; } }
    if (!ux && !uy) continue; n++;
    // (it saw the herd 400 m off; the herd then walked on 450 m more, leaving its scent, the freshest where it is now)
    const hx = x + ux * 850, hy = y + uy * 850, mom = put(sim, 'duckbill', hx + 6, hy, 1, { water: 1, sex: 1 }), yg = put(sim, 'duckbill', hx, hy, 0.4, { water: 1 }); yg.momRef = mom; mom.dependents = 1;
    for (const b of [mom, yg]) { b.energy = b.eMax; b.thinkAt = 1e15; b.next = 1e15; }
    for (let s = 400; s <= 850; s += 10) { const c = w.cellAt(x + ux * s, y + uy * s); w.scentPrey[c] = Math.max(w.scentPrey[c], 1 + 5 * (s - 400) / 450); }
    // (by day, a little tired and hungry: a raptor hunts by night and would sleep the day out; it set out on its walk to the herd)
    const r = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0.6, wind: 1 }); r.ehX = x + ux * 400; r.ehY = y + uy * 400; r.ehT = sim.tick; r.ehK = yg.k; r.why = WHY_HERD_GO; r.state = SEEK; r.tx = r.ehX; r.ty = r.ehY; let f = false; const t0 = sim.tick;
    if (run(sim, 600, () => { r.water = 1; r.energy = r.eMax * 0.35; r.wind = 1; r.tired = 0.6; if (r.why === WHY_HERD_FOLLOW) f = true; return dist(r, yg) < 80; })) reached++; followed += f; secsTo += (sim.tick - t0) * TICK; light.push(Math.round(dist(r, yg)) + '/' + Math.round(dist(r, { x: x + ux * 400, y: y + uy * 400 })) + '/' + r.why); } return [reached, followed, n, Math.round(secsTo), light.join(' ')]; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on[2] >= 2 && on[0] >= on[2] - 1, 'on: it followed and came within 80 m of the young one (' + on + ')'); assert.ok(on[1] >= on[0], 'following the herd');
  // (at 0 it may still come on them by chance, prowling at dusk; it never follows, and it takes far longer)
  assert.equal(off[1], 0, 'off: it never follows (' + off + ')'); assert.ok(off[0] < on[0], 'off: fewer reach the young one'); assert.ok(on[3] < off[3] * 0.6, 'on: it gets there much sooner');
});
test('round twenty-two: a raptor apart from its pack goes back to it to lie down; worn out it lies down where it is; at 0 it lies down alone', async () => {
  const { WHY_GROUP_UP } = await import('../behaviour.js?v=32');
  assert.equal(item15('packKeep')[1], 1, 'on by default'); assert.equal(item15('packKeep')[2], 0);
  const go = (packKeep, apart = TPD / 4, tired = 0.55) => { let back = 0, went = 0, n = 0; for (let seed = 1; seed <= 4; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { packKeep } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const ok = (px, py) => sim.world.canWalk(px, py, { m: 3000, flies: false }); let ux = 0, uy = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let good = true; for (let s = 0; s <= 420; s += 20) if (!ok(x + dx * s, y + dy * s)) good = false; if (good) { ux = dx; uy = dy; break; } }
    if (!ux && !uy) continue; n++; const px = x + ux * 400, py = y + uy * 400;
    const L = put(sim, 'raptor', px, py, 1, { water: 1, form: 0, sex: 0 }), F = put(sim, 'raptor', px + 5, py + 3, 1, { water: 1, form: 0, sex: 1 });
    const gd = { male: L, x: px, y: py, r: 600, lin: L.lin, k: L.k, form: 0, since: 0, females: 1, young: 0, males: 0 }; sim.grounds.push(gd); L.ground = gd; F.grp = gd;
    for (const b of [L, F]) { b.state = REST; b.thinkAt = 1e15; b.next = 1e15; b.energy = b.eMax * 0.8; }
    const a = put(sim, 'raptor', x, y, 1, { water: 1, tired, form: 0, sex: 1 }); a.grp = gd; a.energy = a.eMax * 0.75; a.loneT = sim.tick - apart; a.kinX = px; a.kinY = py; a.kinT = sim.tick; a.kinG = gd;
    let w = false; if (run(sim, 400, () => { a.water = 1; a.energy = a.eMax * 0.75; a.tired = Math.max(a.tired, tired); if (a.why === WHY_GROUP_UP) w = true; return dist(a, L) < 125; })) back++;   // (within the herd distance, 130 m: with its pack again)
    went += w; } return [back, went, n]; };
  const on = go(1), off = go(0), worn = go(1, TPD / 4, 0.97); if (process.env.SHOW) console.log({ on, off, worn });
  assert.ok(on[2] >= 2 && on[0] >= on[2] - 1, 'on: it went back to its pack (' + on + ')'); assert.ok(on[1] >= on[0]);
  assert.equal(off[0], 0, 'off: it stays where it is (' + off + ')'); assert.equal(off[1], 0);
  assert.equal(worn[0], 0, 'worn out, it lies down where it is (' + worn + ')');
});
test('round twenty-two: two lone raptors that keep together a quarter of a day make a pack of two: a male leads; two males, the stronger; never in another male\'s ground; at 0 they only keep company', async () => {
  const go = (packTwo, sexes = [0, 1], inGround = false) => { const out = []; for (let seed = 1; seed <= 2; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { packTwo } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    if (inGround) { const H = put(sim, 'raptor', x + 250, y, 1, { water: 1, form: 0, sex: 0 }); H.state = REST; H.thinkAt = 1e15; H.next = 1e15; const g = { male: H, x, y, r: 600, lin: H.lin, k: H.k, form: 0, since: 0, females: 0, young: 0, males: 0 }; sim.grounds.push(g); H.ground = g; }
    const p = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0.6, form: 0, sex: sexes[0] }), q = put(sim, 'raptor', x + 6, y + 4, 1, { water: 1, tired: 0.6, form: 0, sex: sexes[1] });
    if (sexes[0] === 0 && sexes[1] === 0) { p.health = 1; q.health = 0.6; }
    run(sim, TPD * TICK / 3, () => { for (const b of [p, q]) { b.water = 1; b.energy = b.eMax * 0.85; } return false; });
    const gd = p.ground || q.ground || p.grp || q.grp; out.push(gd === null ? 'none' : (gd.male === p ? 'p leads' : gd.male === q ? 'q leads' : 'no male') + ((p.grp || p.ground) === (q.grp || q.ground) ? ' together' : ' apart') + (q.joinG === gd ? ', q taken in' : '')); } return out; };
  const on = go(1), off = go(0), fem = go(1, [1, 1]), males = go(1, [0, 0]), held = go(1, [1, 0], true); if (process.env.SHOW) console.log({ on, off, fem, males, held });
  assert.deepEqual(on, ['p leads together', 'p leads together'], 'male and female: he leads, she is of his pack');
  assert.deepEqual(off, ['none', 'none'], 'off: no pack');
  assert.deepEqual(fem, ['no male together', 'no male together'], 'two females: a pack with no male');
  assert.deepEqual(males, ['p leads together, q taken in', 'p leads together, q taken in'], 'two males: the stronger leads, the other is taken in');
  assert.deepEqual(held, ['none', 'none'], 'in another male\'s ground: no pack of their own');
});
test('round twenty-three: help for the few counts each species: the last pair of a mid hunter species beside a crowd of another is few and spared; at 0 the kind is not few', async () => {
  const { die, CAUGHT, fewOf } = await import('../behaviour.js?v=32');
  assert.equal(item15('fewSpecies')[2], 0);
  const go = (fewSpecies) => { const sim = stage({ seed: 3, world: { w: 160 }, costs: { handDeath: 1, handDeathSex: 1, handEggs: 1, fewSpecies } }), [x, y] = landSpot(sim, 8);
    const last = put(sim, 'midhunter', x, y, 1, { water: 1, form: 3, sex: 0 }), mate = put(sim, 'midhunter', x + 4, y, 1, { water: 1, form: 3, sex: 1 });
    for (let i = 0; i < 8; i++) put(sim, 'midhunter', x + 40 + 6 * i, y + 30, 1, { water: 1, form: 0, sex: i & 1 });
    const run1 = put(sim, 'runner', x - 60, y, 1, { water: 1 });
    sim.runTo((Math.floor(sim.tick / TPD) + 1) * TPD + 1);   // (past a day's count)
    const few = fewOf(sim, last), runnerSame = fewOf(sim, run1) === sim.few[run1.k];
    let spared = 0; for (let i = 0; i < 6 && last.alive; i++) { die(sim, last, CAUGHT); if (last.alive) spared++; }
    return [few, spared, runnerSame, mate.alive]; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on[0] > 0.5, 'on: its species is few (' + on[0] + ')'); assert.ok(on[1] >= 3, 'on: its deaths are mostly spared (' + on[1] + ' of 6)');
  assert.equal(on[2], true, 'a kind of one species is counted as before');
  assert.equal(off[0], 0, 'off: the kind of ten is not few'); assert.equal(off[1], 0, 'off: never spared');
});
test('round twenty-three: the leader mates first: a male taken in waits while the leader has his claim, then may; at 0 he may at once', async () => {
  const B = await import('../behaviour.js?v=32');
  assert.equal(item15('leaderFirst')[2], 0);
  const go = (leaderFirst, waited = 0, Lgrow = 1) => { let mated = 0, held = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { maleJoin: 1, joinFather: 1, leaderFirst } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const L = put(sim, 'raptor', x + 6, y + 200, Lgrow, { water: 1, form: 0, sex: 0 }); L.state = REST; L.thinkAt = 1e15; L.next = 1e15;
    const gd = { male: L, x, y, r: 300, lin: L.lin, k: L.k, form: 0, since: 0, females: 1, young: 0, males: 0 }; sim.grounds.push(gd); L.ground = gd;
    const f = put(sim, 'raptor', x + 4, y + 4, 1, { water: 1, tired: 0, form: 0, sex: 1 }); f.grp = gd; f.lastBred = -1e9; f.energy = f.eMax * 0.95;
    if (waited > 0) { f.rdyS = B.seasonNo(sim); f.rdyT = sim.tick - waited; }
    const a = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0, form: 0, sex: 0 }); a.grp = gd; a.joinG = gd; a.energy = a.eMax * 0.9;
    if (run(sim, 600, () => { for (const b of [a, f]) { b.water = 1; b.tired = 0; b.energy = b.eMax * 0.9; } if (f.rdyS === B.seasonNo(sim) && B.heldFrom(sim, a, f)) held++; return f.mate === a || f.gravid > 0; }) && f.mate === a) mated++; } return [mated, held]; };
  const on = go(1), off = go(0), late = go(1, B.LEAD_FIRST), young = go(1, 0, 0.7); if (process.env.SHOW) console.log({ on, off, late, young });
  assert.equal(on[0], 0, 'on: she does not mate with him while the leader has his claim (' + on + ')'); assert.ok(on[1] > 0, 'on: he is held from her');
  assert.ok(off[0] >= 2, 'off: as round twenty-two, she mates with him (' + off + ')');
  assert.ok(late[0] >= 2, 'on: once she has waited half a day without the leader, she may (' + late + ')');
  assert.ok(young[0] >= 2, 'a leader not yet grown has no claim (' + young + ')');
  { const sim = stage({ costs: { maleJoin: 1, joinFather: 1, leaderFirst: 1 } }), [x, y] = landSpot(sim, 8), L = put(sim, 'raptor', x, y, 1, { sex: 0 }), gd = { male: L, x, y, r: 300, lin: L.lin, k: L.k, form: 0 }; L.ground = gd;
    const f = put(sim, 'raptor', x + 4, y, 1, { sex: 1 }), a = put(sim, 'raptor', x + 8, y, 1, { sex: 0 }); a.grp = gd; a.joinG = gd; f.rdyS = B.seasonNo(sim); f.rdyT = sim.tick - B.LEAD_FIRST;
    assert.equal(B.heldFrom(sim, a, f), false, 'waited: free'); f.matedBy = L.id; f.matedS = B.seasonNo(sim); assert.equal(B.heldFrom(sim, a, f), true, 'one the leader mated this season: never');
    L.alive = false; assert.equal(B.heldFrom(sim, a, f), false, 'the leader dead: no claim'); }
});
test('round twenty-three: a starving raptor apart from its pack goes to it first when it is near, before the prey beside it; far off, or at 0, it hunts', async () => {
  const { WHY_PACK_FIRST } = await import('../behaviour.js?v=32');
  assert.equal(item15('packFirst')[2], 0);
  const go = (packFirst, far = 400) => { let back = 0, went = 0, n = 0; for (let seed = 1; seed <= 4; seed++) { const sim = stage({ seed, world: { w: 200 }, costs: { packFirst } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const ok = (px, py) => sim.world.canWalk(px, py, { m: 3000, flies: false }); let ux = 0, uy = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let good = true; for (let s = 0; s <= far + 20; s += 20) if (!ok(x + dx * s, y + dy * s)) good = false; if (good) { ux = dx; uy = dy; break; } }
    if (!ux && !uy) continue; n++; const px = x + ux * far, py = y + uy * far;
    const L = put(sim, 'raptor', px, py, 1, { water: 1, form: 0, sex: 0 }), F = put(sim, 'raptor', px + 5, py + 3, 1, { water: 1, form: 0, sex: 1 });
    const gd = { male: L, x: px, y: py, r: 600, lin: L.lin, k: L.k, form: 0, since: 0, females: 1, young: 0, males: 0 }; sim.grounds.push(gd); L.ground = gd; F.grp = gd;
    for (const b of [L, F]) { b.state = REST; b.thinkAt = 1e15; b.next = 1e15; b.energy = b.eMax * 0.8; }
    const r = put(sim, 'runner', x - uy * 90 - ux * 60, y + ux * 90 - uy * 60, 0.3, { water: 1 }); r.energy = r.eMax;
    const a = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0.2, wind: 1, form: 0, sex: 1 }); a.grp = gd; a.energy = a.eMax * 0.2; a.loneT = sim.tick - TPD / 8; a.kinX = px; a.kinY = py; a.kinT = sim.tick; a.kinG = gd;
    let w = false; if (run(sim, 400, () => { a.water = 1; a.energy = a.eMax * 0.2; a.wind = 1; a.tired = 0.2; r.water = 1; if (a.why === WHY_PACK_FIRST) w = true; return dist(a, L) < 125; })) back++;
    went += w; } return [back, went, n]; };
  const on = go(1), off = go(0), farOff = go(1, 1300); if (process.env.SHOW) console.log({ on, off, farOff });
  assert.ok(on[2] >= 2 && on[1] >= on[2] - 1 && on[0] >= on[2] - 1, 'on: it went to its pack first (' + on + ')');
  assert.equal(off[1], 0, 'off: never (' + off + ')'); assert.ok(off[0] < on[0], 'off: fewer reach the pack');
  assert.equal(farOff[1], 0, 'far off it hunts first (' + farOff + ')');
});
test('round twenty-four: the biggest grown female leads a raptor pack; when she dies the next biggest; no grown female, none; two lone raptors, the female; the ground stays the male\'s; at 0 nobody', async () => {
  const B = await import('../behaviour.js?v=32');
  assert.equal(item15('femaleLead')[2], 0);
  const go = (femaleLead) => { const sim = stage({ costs: { femaleLead } }), [x, y] = landSpot(sim, 8), M = put(sim, 'raptor', x, y, 1, { sex: 0, form: 0 });
    const gd = { male: M, x, y, r: 300, lin: M.lin, k: M.k, form: 0, since: 0, females: 0, young: 0, males: 0 }; sim.grounds.push(gd); M.ground = gd;
    const big = put(sim, 'raptor', x + 4, y, 1, { sex: 1, form: 0 }), mid = put(sim, 'raptor', x + 8, y, 1, { sex: 1, form: 0 }), yg = put(sim, 'raptor', x + 12, y, 0.6, { sex: 1, form: 0 });
    big.m = 60; mid.m = 45; yg.m = 70; for (const b of [big, mid, yg]) b.grp = gd;
    B.packLead(sim, gd); const first = gd.lead; B.die(sim, big, B.CAUSES.indexOf('a hunter')); const next = gd.lead; B.die(sim, mid, B.CAUSES.indexOf('a hunter')); const none = gd.lead;
    return [first === big, next === mid, none === null || none === undefined, gd.male === M, B.leaderOf(M)]; };
  const on = go(1), off = go(0);
  assert.deepEqual(on.slice(0, 4), [true, true, true, true], 'on: the biggest grown female, then the next, then none; the male keeps the ground (' + on + ')');
  assert.deepEqual(off.slice(0, 1), [false], 'off: nobody leads');
  // (two lone raptors that make a pack: a male and a female, she leads it and he holds its ground)
  const two = (femaleLead) => { const sim = stage({ seed: 1, world: { w: 160 }, costs: { packTwo: 1, femaleLead } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const p = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0.6, form: 0, sex: 0 }), q = put(sim, 'raptor', x + 6, y + 4, 1, { water: 1, tired: 0.6, form: 0, sex: 1 });
    run(sim, TPD * TICK / 3, () => { for (const b of [p, q]) { b.water = 1; b.energy = b.eMax * 0.85; } return false; });
    const gd = p.ground || p.grp; if (process.env.SHOW) console.log(femaleLead, gd && gd.lead && gd.lead.id, q.id, q.grp === gd, q.alive, q.grow, q.sex); return gd === null ? 'none' : (gd.male === p ? 'he holds' : '?') + (gd.lead === q ? ', she leads' : ', nobody leads'); };
  assert.equal(two(1), 'he holds, she leads'); assert.equal(two(0), 'he holds, nobody leads');
});
test('round twenty-four: the leading female who mates with another pack\'s male and goes to his ground: her old pack is led by its next biggest, she leads his if biggest; a daughter grown bigger leads at once', async () => {
  const B = await import('../behaviour.js?v=32');
  const go = () => { const sim = stage({ costs: { femaleLead: 1 } }), [x, y] = landSpot(sim, 8);
    const mk = (mx) => { const M = put(sim, 'raptor', mx, y, 1, { sex: 0, form: 0 }); const gd = { male: M, x: mx, y, r: 300, lin: M.lin, k: M.k, form: 0, since: 0, females: 0, young: 0, males: 0 }; sim.grounds.push(gd); M.ground = gd; return [M, gd]; };
    const [, g1] = mk(x), [M2, g2] = mk(x + 30);
    const big = put(sim, 'raptor', x + 4, y, 1, { sex: 1, form: 0 }), mid = put(sim, 'raptor', x + 8, y, 1, { sex: 1, form: 0 }), small = put(sim, 'raptor', x + 34, y, 1, { sex: 1, form: 0 });
    big.m = 60; mid.m = 45; small.m = 40; big.grp = g1; mid.grp = g1; small.grp = g2; B.packLead(sim, g1); B.packLead(sim, g2);
    const before = [g1.lead === big, g2.lead === small];
    B.mateWith(sim, big, M2);
    const after = [g1.lead === mid, g2.lead === big, big.grp === g2];
    // (a daughter of the first pack, nearly grown and bigger than its leader now: she leads it once grown, not a day later)
    const d = put(sim, 'raptor', x + 2, y + 2, 0.9995, { sex: 1, form: 0, water: 1 }); d.grp = g1; d.energy = d.eMax; d.m = 70; d.adult = 70;
    run(sim, 40, () => { d.energy = d.eMax; d.water = 1; return d.grow >= 1; });
    return [...before, ...after, d.grow >= 1, g1.lead === d]; };
  assert.deepEqual(go(), [true, true, true, true, true, true, true]);
});
test('round twenty-four: a raptor of a pack that sees its leading female keeps to her, not to the middle of the pack; at 0 it keeps to the middle', async () => {
  assert.equal(item15('femaleLead')[2], 0);
  const go = (femaleLead) => { const out = []; for (let seed = 1; seed <= 4; seed++) { const sim = stage({ seed, world: { w: 200 }, costs: { femaleLead } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const M = put(sim, 'raptor', x - 70, y, 1, { water: 1, form: 0, sex: 0 }), gd = { male: M, x: x - 70, y, r: 600, lin: M.lin, k: M.k, form: 0, since: 0, females: 2, young: 0, males: 0 }; sim.grounds.push(gd); M.ground = gd;
    const L = put(sim, 'raptor', x + 70, y, 1, { water: 1, form: 0, sex: 1 }); L.grp = gd; L.m *= 1.5;
    const o1 = put(sim, 'raptor', x - 70, y + 8, 1, { water: 1, form: 0, sex: 1 }), o2 = put(sim, 'raptor', x - 74, y - 6, 1, { water: 1, form: 0, sex: 0 }); o1.grp = gd; o2.grp = gd; o2.joinG = gd;
    for (const b of [M, L, o1, o2]) { b.state = REST; b.thinkAt = 1e15; b.next = 1e15; b.energy = b.eMax * 0.9; }
    gd.lead = femaleLead > 0 ? L : undefined;
    const a = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0, form: 0, sex: 1 }); a.grp = gd; a.energy = a.eMax * 0.9; a.m = L.m * 0.6;
    run(sim, 300, () => { a.water = 1; a.tired = 0; a.energy = a.eMax * 0.9; return false; });
    out.push(dist(a, L) < dist(a, M) ? 'L' : 'M'); } return out; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on.filter((s) => s === 'L').length >= 3, 'on: it kept to its leading female (' + on + ')');
  assert.ok(off.filter((s) => s === 'M').length >= 3, 'off: it kept to the middle, the male\'s side (' + off + ')');
});
// ---------------------------------------------------------------- round twenty-four: walks that keep to their way ----
const isl = (seed = 9002, costs = {}) => makeSim({ seed, species: nobody, world: { land: 'dino-island-seed7' }, costs: { trees: 1, handDeath: 0, ...costs } }, { land: landFile('dino-island-seed7') });
test('round twenty-four: on the island every straight stretch of a way (to a place, to water) is open for the body; before, some cut across cliffs', { skip: !landFile('dino-island-seed7') && 'no land file here' }, () => {
  const sim = isl(), w = sim.world; let rng = 12345; const rnd = () => (rng = (rng * 1103515245 + 12345) % 2147483648) / 2147483648;
  const legs = (open) => { let bad = 0, n = 0, wbad = 0, wn = 0; rng = 12345;
    for (let k = 0; k < 400; k++) { const kg = [20, 60, 400, 3000][k & 3], x = 200 + rnd() * (w.width - 400), y = 200 + rnd() * (w.height - 400); if (!w.canWalk(x, y, { m: kg }) || !w.onMain(x, y, kg)) continue;
      const gx = x + (rnd() - 0.5) * 600, gy = y + (rnd() - 0.5) * 600, r = w.findPath(x, y, gx, gy, kg, open), q = w.waterRoute(x, y, kg, open);
      // (a way to water ends in the water, where it drinks from the shore: that last stretch is left out)
      // (and a step between two cells that touch at a corner is left out: where there is no other way it is taken, as before)
      for (const [R, isW] of [[r, false], [q, true]]) { if (!R || !R.length) continue; let px = x, py = y; for (const p of isW ? R.slice(0, -1) : R) { const step = Math.abs(Math.floor(px / 3.90625) - Math.floor(p[0] / 3.90625)) <= 1 && Math.abs(Math.floor(py / 3.90625) - Math.floor(p[1] / 3.90625)) <= 1; if (isW) wn++; else n++; if (!step && !w.clearLine(px, py, p[0], p[1], kg, true)) { if (isW) wbad++; else bad++; } px = p[0]; py = p[1]; } } }
    return [bad, n, wbad, wn]; };
  const on = legs(true), off = legs(false); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on[1] > 300 && on[3] > 50, 'ways were found (' + on + ')');
  assert.equal(on[0], 0, 'on: no stretch of a way crosses ground it cannot walk (' + on + ')'); assert.equal(on[2], 0, 'on: nor of a way to water');
  assert.ok(off[0] + off[2] > 0, 'off: some did, as before (' + off + ')');
});
test('round twenty-four: a body in a pocket of ground it has outgrown, or shut by a trunk, is given a way out; at 0, none', { skip: !landFile('dino-island-seed7') && 'no land file here' }, () => {
  const sim = isl(), w = sim.world; let found = 0, out = 0, off = 0;
  const away = (R, s, kg) => R && R.length && w.stretchAt(R[R.length - 1][0], R[R.length - 1][1], kg) !== s;   // (its way ends off the pocket)
  // (pockets a 600 kg body has outgrown: ground a 60 kg one walks to from the main stretch)
  for (let c = 0; c < w.N && found < 8; c += 2) { const x = (c % w.W + 0.5) * CELL, y = (Math.floor(c / w.W) + 0.5) * CELL, kg = 600;
    if (!w.canWalk(x, y, { m: kg }) || w.onMain(x, y, kg) || !w.onMain(x, y, 60)) continue;
    const s = w.stretchAt(x, y, kg); if (s < 0) continue; let n = 0; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (w.stretchAt(x + dx * 4, y + dy * 4, kg) === s) n++; if (n > 6) continue;
    found++; const r = w.findPath(x, y, w.width / 2, w.height / 2, kg, true); if (r && r.reached === false && r.outKg > 0 && away(r, s, kg)) out++; if (away(w.findPath(x, y, w.width / 2, w.height / 2, kg, false), s, kg)) off++; }
  // (the raptor of seed 3002 in a pocket of two cells whose only way out a trunk's margin shuts)
  const s15 = w.stretchAt(1505.86, 990.23, 52), r15 = w.findPath(1505.86, 990.23, 1512, 1102, 52, true), o15 = w.findPath(1505.86, 990.23, 1512, 1102, 52, false);
  if (process.env.SHOW) console.log({ found, out, off, r15: r15 && r15.length, o15: o15 && o15.length });
  assert.ok(found >= 3, 'pockets on the island (' + found + ')'); assert.equal(out, found, 'on: a way out of each, by the lighter body\'s ground'); assert.equal(off, 0, 'off: none');
  assert.ok(away(r15, s15, 52) && r15.outKg === 0, 'on: the raptor\'s way out, by her own weight past the trunk'); assert.ok(!away(o15, s15, 52), 'off: none');
});
test('round twenty-four: the raptor in the corner of a ledge walks on round it; at 0 she walks into the cliff and stays', { skip: !landFile('dino-island-seed7') && 'no land file here' }, () => {
  const go = (routeCorner) => { const sim = isl(9002, { routeCorner }); sim.runTo(Math.round(TPD * 0.3));
    const a = put(sim, 'raptor', 1937.13, 1777.02, 1, { water: 1, form: 0, sex: 1 }); a.m = 52; a.state = WANDER0; a.tx = 1990; a.ty = 1795; a.pace = 1; a.thinkAt = 1e15; a.until = 1e15;
    const x0 = a.x, y0 = a.y; run(sim, 120, () => { a.water = 1; a.tired = 0; a.energy = a.eMax * 0.9; a.thinkAt = 1e15; return false; }); return Math.round(Math.hypot(a.x - x0, a.y - y0)); };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on > 20, 'on: she walked on (' + on + ' m)'); assert.ok(off < 8, 'off: she stayed in the corner (' + off + ' m)');
});
test('round twenty-four: the alarm: one that stands a day on one spot while trying to go somewhere is counted once, and told of; one that walks, or rests, is not', async () => {
  const { stuckWatch } = await import('../behaviour.js?v=32');
  const sim = stage(), [x, y] = landSpot(sim, 8), a = put(sim, 'raptor', x, y, 1, { water: 1 }), b = put(sim, 'raptor', x + 30, y, 1, { water: 1 }), c = put(sim, 'raptor', x - 30, y, 1, { water: 1 });
  const notes = []; const n0 = sim.note; sim.note = (s) => { notes.push(s); return n0.call(sim, s); };
  for (let k = 0; k < 25; k++) { a.state = WANDER0; a.tx = x + 300; a.ty = y; b.state = WANDER0; b.tx = x + 300; b.x += 8; c.state = REST; sim.tick += TPD / 10; stuckWatch(sim); }
  assert.equal(sim.tally[a.k].stuckDay, 1, 'counted once in its kind\'s year'); assert.equal(notes.filter((s) => s.startsWith('Stuck:')).length, 1, 'told of once');
});
test('round twenty-four: a duck-bill whose way to water passes between a steep cell and a trunk at a corner goes round; at 0 it stands there', { skip: !landFile('dino-island-seed7') && 'no land file here' }, () => {
  const go = (routeCorner) => { const sim = isl(1005, { routeCorner }); sim.runTo(Math.round(TPD * 0.3)); const w = sim.world;
    const a = put(sim, 'duckbill', 1541.5, 2706.5, 1, { form: 0, sex: 0 }); a.m = 3295; a.h = 0;
    const r = w.waterRoute(a.x, a.y, a.m, routeCorner > 0), p = r[r.length - 1]; a.state = TO_WATER; a.tx = p[0]; a.ty = p[1]; a.why = 2; a.route = r; a.routeX = p[0]; a.routeY = p[1]; a.routeK = 0; a.pace = 1; a.thinkAt = 1e15; a.until = 1e15;
    const x0 = a.x, y0 = a.y; run(sim, 240, () => { a.water = 0.5; a.tired = 0; a.energy = a.eMax * 0.9; a.thinkAt = 1e15; return false; }); return Math.round(Math.hypot(a.x - x0, a.y - y0)); };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on > 20, 'on: it walked on toward the water (' + on + ' m)'); assert.ok(off < 8, 'off: it stood at the corner (' + off + ' m)');
});
test('round twenty-five: a fisher whose water is fished out walks along the shore to fish it can reach and fishes there; at 0 it goes to and fro by the empty water', { skip: !landFile('dino-island-seed7') && 'no land file here' }, () => {
  const go = (fishReach) => { const sim = isl(1002, { fishReach }); sim.runTo(Math.round(TPD * 0.15)); const w = sim.world;
    const a = put(sim, 'fisher', 2109.3, 914.9, 1, { water: 1, form: 0, sex: 0 }); a.m = 9797;
    const c0 = w.cellAt(a.x, a.y), cx = c0 % w.W, cy = (c0 / w.W) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const c = (cy + dy) * w.W + cx + dx; if (w.cap[4][c] > 0) w.amt[4][c] = 0; }
    const x0 = a.x, y0 = a.y; let fished = 0, far = 0;
    run(sim, 600, () => { a.energy = Math.min(a.energy, a.eMax * 0.7); a.water = 1; a.tired = 0; if (a.state === 19) fished++; far = Math.max(far, Math.hypot(a.x - x0, a.y - y0)); return false; });
    return { fished, far: Math.round(far) }; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on.fished > 10 && on.far > 40, 'on: it walked on and fished (' + JSON.stringify(on) + ')'); assert.ok(off.fished === 0 && off.far < 15, 'off: to and fro by the empty water (' + JSON.stringify(off) + ')');
});
test('round twenty-five: a grown fisher hunted by a faster tyrant a little stronger than it turns and faces it, and the tyrant is struck; at 0 it runs and is struck from behind', () => {
  const go = (standCornered) => { let faced = 0, ran = 0, tyrantHurt = 0; for (let seed = 1; seed <= 3; seed++) {
    const sim = stage({ seed, world: { w: 160 }, costs: { standCornered, fisherWary: 0 } }), [x, y] = landSpot(sim, 6); sim.runTo(Math.round(TPD * 0.45));
    const f = put(sim, 'fisher', x, y, 1, { water: 1, tired: 0, sex: 0 }); f.energy = f.eMax * 0.8;
    const ok = (px, py) => sim.world.canWalk(px, py, f); let hx = x + 60, hy = y; for (const [dx, dy] of [[60, 0], [-60, 0], [0, 60], [0, -60]]) if (ok(x + dx, y + dy)) { hx = x + dx; hy = y + dy; break; }
    const t = put(sim, 'tyrant', hx, hy, 1, { water: 1, tired: 0, sex: 0 }); t.energy = t.eMax * 0.3;
    // (the tyrant a little stronger, blow for blow, and faster: as the 7.6 t tyrant against the 8.7 t fisher watched on main)
    f.strike = 387; f.tough = 543; t.strike = 437; t.tough = 525; f.vtop = 4.2; t.vtop = 5.7;
    t.state = 7; t.target = f; t.thinkAt = sim.tick; wake(sim, t);
    run(sim, 90, () => { f.water = 1; t.water = 1; if (f.state === FIGHT) faced++; if (f.state === FLEE) ran++; return !f.alive || !t.alive; }); if (t.health < 0.9) tyrantHurt++; }
    return { faced, ran, tyrantHurt }; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on.faced > 0 && on.tyrantHurt > 0, 'on: it faced the tyrant and struck it (' + JSON.stringify(on) + ')'); assert.ok(off.faced === 0 && off.ran > 0 && off.tyrantHurt === 0, 'off: it ran and never struck back (' + JSON.stringify(off) + ')');
});
test('round twenty-five: a raptor pack goes to water together: one goes to drink and its pack mates with nothing pressing go with it and wait by it; at 0 they stay where they were', async () => {
  const { WHY_PACK_WATER, WHY_PACK_DRINK } = await import('../behaviour.js?v=32');
  assert.equal(item15('packTogether')[2], 0);
  const go = (packTogether) => { let with_ = 0, told = 0, n = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { packTogether, packKeep: 0 } }), [x, y] = landSpot(sim, 5); sim.runTo(Math.round(TPD * 0.45)); n++;
    const L = put(sim, 'raptor', x, y, 1, { water: 1, form: 0, sex: 0, tired: 0 }), F = put(sim, 'raptor', x + 6, y + 3, 1, { water: 0.25, form: 0, sex: 1, tired: 0 }), M = put(sim, 'raptor', x - 5, y + 4, 1, { water: 1, form: 0, sex: 1, tired: 0 });
    const gd = { male: L, x, y, r: 600, lin: L.lin, k: L.k, form: 0, since: 0, females: 2, young: 0, males: 0 }; sim.grounds.push(gd); L.ground = gd; F.grp = gd; M.grp = gd;
    for (const b of [L, F, M]) b.energy = b.eMax;
    let drank = false; run(sim, 400, () => { for (const b of [L, M]) { b.water = 1; b.energy = b.eMax; b.tired = 0; if (b.why === WHY_PACK_WATER || b.why === WHY_PACK_DRINK) told++; } F.energy = F.eMax; F.tired = 0; if (F.state === DRINK) drank = true; return drank && dist(L, F) < 40 && dist(M, F) < 40; });
    if (drank && dist(L, F) < 40 && dist(M, F) < 40 && dist(F, { x, y }) > 50) with_++; } return [with_, told > 0, n]; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on[0] >= 2 && on[1], 'on: its pack mates went to the water with it (' + on + ')'); assert.ok(off[0] === 0 && !off[1], 'off: they stayed (' + off + ')');
});
test('round twenty-five: a starving raptor apart from its pack eats a body it smells before it goes back to its pack; with no body, or at 0, it goes to its pack first', async () => {
  const { WHY_PACK_FIRST } = await import('../behaviour.js?v=32');
  assert.equal(item15('smellFirst')[2], 0);
  const go = (smellFirst, withBody) => { let fed = 0, back = 0, n = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 200 }, costs: { packFirst: 1, smellFirst } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const ok = (px, py) => sim.world.canWalk(px, py, { m: 3000, flies: false }); let ux = 0, uy = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let good = true; for (let s = -80; s <= 420; s += 20) if (!ok(x + dx * s, y + dy * s)) good = false; if (good) { ux = dx; uy = dy; break; } }
    if (!ux && !uy) continue; n++; const px = x + ux * 400, py = y + uy * 400;
    const L = put(sim, 'raptor', px, py, 1, { water: 1, form: 0, sex: 0 }), F = put(sim, 'raptor', px + 5, py + 3, 1, { water: 1, form: 0, sex: 1 });
    const gd = { male: L, x: px, y: py, r: 600, lin: L.lin, k: L.k, form: 0, since: 0, females: 1, young: 0, males: 0 }; sim.grounds.push(gd); L.ground = gd; F.grp = gd;
    for (const b of [L, F]) { b.state = REST; b.thinkAt = 1e15; b.next = 1e15; b.energy = b.eMax * 0.8; }
    if (withBody) body(sim, x - ux * 60, y - uy * 60, 200);
    const a = put(sim, 'raptor', x, y, 1, { water: 1, tired: 0.2, wind: 1, form: 0, sex: 1 }); a.grp = gd; a.energy = a.eMax * 0.2; a.loneT = sim.tick - TPD / 8; a.kinX = px; a.kinY = py; a.kinT = sim.tick; a.kinG = gd;
    let f = false, w = false; run(sim, 120, () => { a.water = 1; a.wind = 1; a.tired = 0.2; if (a.state === 10) f = true; if (a.why === WHY_PACK_FIRST) w = true; return f; }); fed += f; back += w; } return [fed, back, n]; };
  const on = go(1, true), off = go(0, true), none = go(1, false); if (process.env.SHOW) console.log({ on, off, none });
  assert.ok(on[2] >= 2 && on[0] === on[2] && on[1] === 0, 'on: it ate the body first (' + on + ')'); assert.ok(off[0] < off[2] && off[1] > 0, 'off: it went to its pack (' + off + ')');
  assert.ok(none[1] === none[2], 'no body: to its pack first (' + none + ')');
});
// ---------------------------------------------------------------- round twenty-six: raptor packs ----
const N26 = { fledBack: 0, packShow: 0, rapHide: 0, leaveTwo: 0, packSize: 0, packGather: 0, cutOut: 0, packBold: 0, bushHide: 0 };   // (the last two: round twenty-eight)
const pack26 = (sim, x, y, n, set = {}) => { const R = []; for (let i = 0; i < n; i++) R.push(put(sim, 'raptor', x + 6 * Math.cos(i * 2.1), y + 6 * Math.sin(i * 2.1), 1, { water: 1, form: 0, sex: i === 0 ? 0 : 1, tired: 0, ...set }));
  const L = R[0], gd = { male: L, x, y, r: 600, lin: L.lin, k: L.k, form: 0, since: 0, females: n - 1, young: 0, males: 0 }; sim.grounds.push(gd); L.ground = gd; for (const b of R.slice(1)) b.grp = gd; return R; };
test('round twenty-six: the new numbers start at 0 (as before) and are all in the group "Raptor packs"', () => {
  const g = C.TABLE.find((t) => t.id === 'pack26'); assert.ok(g && g.label === 'Raptor packs');
  assert.deepEqual(g.items.map((i) => i[0]).sort(), Object.keys(N26).sort());
  for (const i of g.items) { assert.equal(i[2], 0, i[0] + ' lowest 0'); assert.equal(i[3], 1, i[0] + ' highest 1'); assert.ok(i[6].length > 80, i[0] + ' has a hover text'); }
  assert.equal(item15('packTogether')[4], 0.05); assert.equal(item15('femaleLead')[4], 0.05);   // (now dials)
});
test('round twenty-six: a raptor that ran from a bigger hunter at a body goes straight back to its pack far off; at 0 it does not', async () => {
  const { WHY_FLED_BACK } = await import('../behaviour.js?v=32');
  const go = (fledBack) => { let back = 0, n = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 200 }, costs: { ...N26, fledBack } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3)); n++;
    const R = pack26(sim, x, y, 3); for (const b of R) b.energy = b.eMax * 0.6;
    const c = body(sim, x + 350, y, 300), a = R[1]; a.x = c.x - 3; a.y = c.y; a.state = 10; a.food = c; a.thinkAt = sim.tick;
    for (const b of [R[0], R[2]]) { b.state = REST; b.energy = b.eMax; }
    const H = put(sim, 'midhunter', c.x + 60, c.y + 10, 1, { water: 1 }); H.energy = H.eMax * 0.3;
    let saw = false; run(sim, 300, () => { for (const b of R) b.water = 1; if (a.why === WHY_FLED_BACK) saw = true; return saw && dist(a, R[0]) < 70; });
    if (saw && dist(a, R[0]) < 70) back++; } return [back, n]; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on[0] >= 2, 'on: back with its pack (' + on + ')'); assert.equal(off[0], 0, 'off: it did not go back (' + off + ')');
});
test('round twenty-six: three raptors of a pack make a show at a mid hunter that has eaten, at its body; it gives way about half the time, else turns on them; a hungry one and a lone raptor get none; at 0 none', async () => {
  const { WHY_PACK_SHOW, WHY_GAVE_PACK, WHY_TURN_PACK } = await import('../behaviour.js?v=32');
  const go = (packShow, n, fed) => { let shows = 0, gave = 0, turned = 0; for (let seed = 1; seed <= 8; seed++) { const sim = stage({ seed, world: { w: 200 }, costs: { ...N26, packShow } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const R = pack26(sim, x, y, n); for (const b of R) b.energy = b.eMax * 0.5;
    const c = body(sim, x + 50, y, 600), H = put(sim, 'midhunter', x + 52, y + 4, 1, { water: 1 }); H.energy = H.eMax * fed; H.state = 10; H.food = c; H.thinkAt = sim.tick;
    let s = false, gv = false, tn = false; run(sim, 150, () => { for (const b of R) { b.water = 1; if (b.why === WHY_PACK_SHOW) s = true; } H.water = 1; if (H.why === WHY_GAVE_PACK) gv = true; if (H.why === WHY_TURN_PACK) tn = true; return false; });
    shows += s; gave += gv; turned += tn; if (gv) assert.ok(H.shunC === c, 'it keeps off the body it gave up'); } return [shows, gave, turned]; };
  const on = go(1, 3, 0.95), off = go(0, 3, 0.95), hungry = go(1, 3, 0.3), lone = go(1, 1, 0.95); if (process.env.SHOW) console.log({ on, off, hungry, lone });
  assert.ok(on[0] >= 6 && on[1] >= 2 && on[2] >= 2, 'on: shows, some won, some lost (' + on + ')');
  assert.deepEqual(off, [0, 0, 0], 'off'); assert.equal(hungry[0], 0, 'a hungry hunter is not stood up to'); assert.equal(lone[0], 0, 'one raptor alone makes no show');
});
test('round twenty-six: a grown raptor with a mid hunter after it runs into thick brush among trees near by and lies low; at 0 it does not (round ten: only the small kinds)', async () => {
  const { WHY_TO_COVER, WHY_LIE_LOW } = await import('../behaviour.js?v=32');
  const go = (rapHide) => { let hid = 0; for (const seed of [1, 2, 5]) { const sim = stage({ seed, costs: { ...HIDE, ...N26, rapHide } }), [x, y] = landSpot(sim, 6), w = sim.world, ps = w.plantScale * (sim.S.world.plants || 1);
    const cx = Math.floor((x + 40) / CELL), cy = Math.floor(y / CELL); for (let dy = -1; dy <= 1; dy++) { const c = (cy + dy) * w.W + cx; w.cap[SHRUB][c] = 700; w.amt[SHRUB][c] = 700 * ps; w.forest[c] = 0.5; }   // (thick brush among trees: brush alone hides a grown raptor (0.67 m tall) only to about 0.6, not enough)
    const s = put(sim, 'raptor', x, y, 1, { water: 1, form: 0 }); s.energy = s.eMax;
    const t = put(sim, 'midhunter', x - 70, y, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax * 0.3; t.state = STALK; t.target = s; t.until = sim.tick + secs(120); t.thinkAt = sim.tick + secs(60);
    let h = false; run(sim, 120, () => { if (s.why === WHY_TO_COVER || s.why === WHY_LIE_LOW) h = true; return !s.alive || h; }); hid += h; } return hid; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on >= 2, 'on: it hid (' + on + ')'); assert.equal(off, 0, 'off: it did not (' + off + ')');
});
test('round twenty-six: a young male leaving his pack takes a sister that grew up with him (not the leading female); at 0 he leaves alone', async () => {
  const { WHY_LEAVE_TWO } = await import('../behaviour.js?v=32');
  const go = (leaveTwo) => { const sim = stage({ seed: 3, world: { w: 200 }, costs: { ...N26, leaveTwo, familyYoung: 0.8 } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const R = pack26(sim, x, y, 3); const mom = R[1]; mom.m = mom.adult * 1.1;
    const born = sim.tick - 1000, son = put(sim, 'raptor', x + 3, y + 3, 0.79, { water: 1, form: 0, sex: 0, mom: mom.id, born }), sis = put(sim, 'raptor', x - 3, y + 3, 0.85, { water: 1, form: 0, sex: 1, mom: mom.id, born });
    son.grp = R[0].ground; sis.grp = R[0].ground; son.famRef = mom;
    son.grow = 0.81; run(sim, 30, () => son.left);
    return { left: son.left, sis: sis.grp === null && sis.left, why: sis.why === WHY_LEAVE_TWO, same: Math.hypot(sis.tx - son.tx, sis.ty - son.ty) < 1, mom: mom.grp !== null, ref: son.sibRef === sis && sis.sibRef === son, n: sim.tally[son.k].leftTwo }; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on.left && on.sis && on.why && on.same && on.mom && on.ref && on.n === 1, 'on: ' + JSON.stringify(on));
  assert.ok(off.left && !off.sis && off.n === 0, 'off: ' + JSON.stringify(off));
});
test('round twenty-six: a brother and sister who left together and are apart by day, tired, walk to each other before they sleep', async () => {
  const go = (leaveTwo) => { let near = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 200 }, costs: { ...N26, leaveTwo } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const A = put(sim, 'raptor', x, y, 0.9, { water: 1, form: 0, sex: 0, tired: 0.5 }), B = put(sim, 'raptor', x + 100, y, 0.9, { water: 1, form: 0, sex: 1, tired: 0.5 });
    A.left = true; B.left = true; A.sibRef = B; B.sibRef = A;
    if (run(sim, 60, () => { A.water = 1; B.water = 1; return dist(A, B) < 50; })) near++; } return near; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on >= 2, 'on: ' + on); assert.equal(off, 0, 'off: ' + off);
});
test('round twenty-six: one raptor alone sizes up prey as one; it calls its pack to gather for prey too big for it alone, they come, and they set off together; at 0 no gathering', async () => {
  const { WHY_GATHER, WHY_GATHER_JOIN } = await import('../behaviour.js?v=32');
  const go = (packSize, packGather) => { const t = { gathers: 0, joined: 0, started: 0, called: 0 }; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 200 }, costs: { ...N26, packSize, packGather } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const R = pack26(sim, x, y, 4); for (const b of R) b.energy = b.eMax * 0.45;
    const P = put(sim, 'longneck', x + 90, y, 0.15, { water: 1 }); P.state = REST; const n0 = sim.callN;
    let g = false, j = false; run(sim, 200, () => { for (const b of R) { b.water = 1; if (b.why === WHY_GATHER) g = true; if (b.why === WHY_GATHER_JOIN) j = true; } return !P.alive; });
    const Y = sim.tally[R[0].k]; t.gathers += Y.gathers; t.joined += Y.gatherJoined; t.started += Y.gatherStarted; t.called += sim.calls.some((c) => c.gather === 1) ? 1 : 0; if (packGather) assert.equal(g, Y.gathers > 0); } return t; };
  const on = go(1, 1), off = go(0, 0), sizeOnly = go(1, 0); if (process.env.SHOW) console.log({ on, off, sizeOnly });
  assert.ok(on.gathers >= 2 && on.joined >= 2 && on.started >= 2 && on.called >= 2, 'on: ' + JSON.stringify(on));
  assert.equal(off.gathers + sizeOnly.gathers, 0, 'no gathering without its number');
});
test('round twenty-six: a pack on a herd: one goes round to the far side and runs at it while the others hold back, then go in; at 0 they all come at it', async () => {
  const { WHY_DRIVE, WHY_CATCH, ROLE_DRIVE } = await import('../behaviour.js?v=32');
  const go = (cutOut) => { let drv = 0, held = 0, drives = 0; for (let seed = 1; seed <= 4; seed++) { const sim = stage({ seed, world: { w: 200 }, costs: { ...N26, cutOut } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
    const H = []; for (let i = 0; i < 6; i++) H.push(put(sim, 'runner', x + 100 + 8 * (i % 3), y + 8 * ((i / 3) | 0), 1, { water: 1 })); run(sim, 20);
    const R = pack26(sim, x, y, 4); for (const b of R) b.energy = b.eMax * 0.4;
    let d = false, h = false; run(sim, 200, () => { for (const b of R) { b.water = 1; if (b.why === WHY_DRIVE && b.role === ROLE_DRIVE) d = true; if (b.why === WHY_CATCH && b.state === STALK && b.v < 0.01) h = true; } return H.some((q) => !q.alive); });
    drv += d; held += h; drives += sim.tally[R[0].k].drives; } return [drv, held, drives]; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(on[0] >= 3 && on[1] >= 3 && on[2] >= 2, 'on: ' + on); assert.deepEqual(off, [0, 0, 0], 'off');
});
test('round twenty-six: "a pack goes together" is a dial: at 0.55 a pack mate goes with one going to drink less often than at 1, and more than at 0', async () => {
  const { WHY_PACK_WATER, WHY_PACK_DRINK } = await import('../behaviour.js?v=32');
  const go = (packTogether) => { let told = 0; for (let seed = 1; seed <= 3; seed++) { const sim = stage({ seed, world: { w: 160 }, costs: { packTogether, packKeep: 0 } }), [x, y] = landSpot(sim, 5); sim.runTo(Math.round(TPD * 0.45));
    const L = put(sim, 'raptor', x, y, 1, { water: 1, form: 0, sex: 0, tired: 0 }), F = put(sim, 'raptor', x + 6, y + 3, 1, { water: 0.25, form: 0, sex: 1, tired: 0 }), M = put(sim, 'raptor', x - 5, y + 4, 1, { water: 1, form: 0, sex: 1, tired: 0 });
    const gd = { male: L, x, y, r: 600, lin: L.lin, k: L.k, form: 0, since: 0, females: 2, young: 0, males: 0 }; sim.grounds.push(gd); L.ground = gd; F.grp = gd; M.grp = gd;
    for (const b of [L, F, M]) b.energy = b.eMax;
    run(sim, 300, () => { for (const b of [L, M]) { b.water = 1; b.energy = b.eMax; b.tired = 0; if (b.why === WHY_PACK_WATER || b.why === WHY_PACK_DRINK) told++; } F.energy = F.eMax; F.tired = 0; return false; }); } return told; };
  const one = go(1), half = go(0.55), none = go(0); if (process.env.SHOW) console.log({ one, half, none });
  assert.equal(none, 0); assert.ok(half > 0 && half < one, 'between: ' + [none, half, one]);
});

// ---------------------------------------------------------------- round twenty-seven: the same results, sooner ----
// (the path search as it was before round twenty-seven, cell for cell: the quick one must give the very same ways)
function oldFindFine(n, open, si, sj, gi, gj, { goalR = 1.5, maxNodes = 60000, corners = false } = {}) {
  const N = n * n, G0 = new Float32Array(N), P = new Int32Array(N), SEEN = new Uint8Array(N), HK = new Float32Array(1 << 18), HV = new Int32Array(1 << 18); let hn = 0;
  const h = (i, j) => { const dx = Math.abs(i - gi), dy = Math.abs(j - gj); return Math.max(0, (dx > dy ? dx + 0.4142 * dy : dy + 0.4142 * dx) - goalR); };
  const swap = (a, b) => { const k = HK[a], v = HV[a]; HK[a] = HK[b]; HV[a] = HV[b]; HK[b] = k; HV[b] = v; };
  const push = (k, v) => { let c = hn++; HK[c] = k; HV[c] = v; while (c > 0) { const p = (c - 1) >> 1; if (HK[p] <= HK[c]) break; swap(p, c); c = p; } };
  const pop = () => { const v = HV[0], k = HK[0]; hn--; HK[0] = HK[hn]; HV[0] = HV[hn]; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < hn && HK[l] < HK[m]) m = l; if (r < hn && HK[r] < HK[m]) m = r; if (m === c) break; swap(m, c); c = m; } return [v, k]; };
  const s0 = sj * n + si; P[s0] = -1; SEEN[s0] = 1; push(h(si, sj), s0); let best = s0, bestH = h(si, sj), popped = 0, goal = -1;
  while (hn > 0) { const [c, popK] = pop(), i = c % n, j = (c / n) | 0, gc = G0[c]; if (popK - h(i, j) > gc + 1e-3) continue; if (++popped > maxNodes) break;
    const hc = h(i, j); if (hc < bestH) { bestH = hc; best = c; } if ((i - gi) ** 2 + (j - gj) ** 2 <= goalR * goalR) { goal = c; break; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue; const q = nj * n + ni; if (!open(q)) continue;
      if (!corners && di !== 0 && dj !== 0 && (!open(j * n + ni) || !open(nj * n + i))) continue; const ng = gc + (di !== 0 && dj !== 0 ? 1.4142 : 1); if (!SEEN[q] || ng < G0[q]) { SEEN[q] = 1; G0[q] = ng; P[q] = c; push(ng + h(ni, nj), q); } } }
  const end = goal >= 0 ? goal : best; if (goal < 0 && bestH >= h(si, sj) - 0.5) return null; const out = []; for (let c = end; c >= 0; c = P[c]) out.push(c); out.reverse(); out.reached = goal >= 0; return out;
}
test('round twenty-seven: the quick path search gives the same ways as the old one, cell for cell: reached, not joined, and cut short', () => {
  const n = 96; let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; let reached = 0, part = 0, none = 0;
  for (let map = 0; map < 12; map++) {
    // (ground with shut cells strewn about, a wall or two, thicker on some maps, so some places are joined only by corners or not at all)
    const m = new Uint8Array(n * n), thick = 0.05 + 0.035 * map; for (let c = 0; c < n * n; c++) m[c] = rnd() < thick ? 0 : 1;
    for (let w = 0; w < 3; w++) { const at = 10 + (rnd() * 76 | 0); for (let t = 0; t < n; t++) if (rnd() < 0.97) m[w % 2 ? at * n + t : t * n + at] = 0; }
    const comp = new Int32Array(n * n).fill(-1); let nc = 0; for (let s = 0; s < n * n; s++) { if (!m[s] || comp[s] >= 0) continue; const st = [s]; comp[s] = nc; while (st.length) { const c = st.pop(), x = c % n; for (const q of [x > 0 ? c - 1 : -1, x < n - 1 ? c + 1 : -1, c - n, c + n]) if (q >= 0 && q < n * n && m[q] && comp[q] < 0) { comp[q] = nc; st.push(q); } } nc++; }
    for (let t = 0; t < 40; t++) { let a, b; do a = rnd() * n * n | 0; while (!m[a]); do b = rnd() * n * n | 0; while (!m[b]);
      for (const corners of [false, true]) for (const maxNodes of [60000, 700]) {
        const ways = PH.waysOf(n, m, corners), si = a % n, sj = (a / n) | 0, gi = b % n, gj = (b / n) | 0, old = oldFindFine(n, (q) => m[q] === 1, si, sj, gi, gj, { corners, maxNodes });
        const now = PH.findFine(n, ways, si, sj, gi, gj, { maxNodes, least: corners ? 0 : PH.leastTo(n, comp, comp[a], gi, gj) });
        assert.deepEqual(now && [...now], old && [...old], 'map ' + map + ', from ' + a + ' to ' + b + (corners ? ' by corners' : '')); if (old) assert.equal(now.reached, old.reached); if (!old) none++; else if (old.reached) reached++; else part++; } } }
  assert.ok(reached > 200 && part > 100 && none > 20, 'every sort of answer was tried: ' + [reached, part, none]);
});
const ISL27 = !landFile('dino-island-seed7') && 'no land file here';
test('round twenty-seven: each hunter follows into water by its own hip: a tyrant deeper than a mid hunter, a mid hunter deeper than a raptor', async () => {
  const { followDepth } = await import('../behaviour.js?v=32'); const sim = stage({ seed: 1 }), [x, y] = landSpot(sim, 6);
  const d = ['tyrant', 'midhunter', 'raptor'].map((k) => followDepth(put(sim, k, x, y, 1))); assert.ok(d[0] > 0.9 && d[0] < 1.5 && d[0] > d[1] && d[1] > d[2] && d[2] < 0.5, d.map((v) => v.toFixed(2)).join());
});
// (a spot on the island 25 to 40 m from water a young fisher is safe in from a mid hunter, open ground round it, and the way inland from it)
function shore27(sim, lo, hi, nth = 0) { const W0 = sim.world.wade(), M = W0.inTo(0.75, 500), n = W0.n, fc = W0.fc, kg = { m: 5000 };
  for (let f = nth * 90001; f < n * n; f += 7) { if (!(M[f] > lo && M[f] < hi)) continue; const x = (f % n + 0.5) * fc, y = (((f / n) | 0) + 0.5) * fc, p = W0.on(M, x, y, 1e9), d = Math.hypot(p[0] - x, p[1] - y); if (d < lo * 0.8) continue;
    const ux = (x - p[0]) / d, uy = (y - p[1]) / d; let ok = true; for (let r = -4; r <= 64 && ok; r += 2) ok = sim.world.canWalk(x + ux * r, y + uy * r, kg); if (ok) return { x, y, ux, uy }; }
  throw new Error('no such shore'); }
test('round twenty-seven: a young fisher hunted near the water runs to it and wades in, and the mid hunter stops at the deep water and gives up; a grown one, or at 0, does not wade in', { skip: ISL27 }, async () => {
  const { WHY_WADE_IN, WHY_IN_WATER, WHY_TOO_DEEP } = await import('../behaviour.js?v=32');
  const go = (youngWade, grow) => { const r = { waded: 0, inWater: 0, stopped: 0, alive: 0 }; for (let seed = 1002; seed < 1008; seed++) { const sim = isl(seed, { youngWade, youngWater: 0 }); sim.runTo(Math.round(TPD * 0.4)); const s = shore27(sim, 20, 34, seed - 1002);
    const f = put(sim, 'fisher', s.x, s.y, grow, { water: 1, tired: 0, wind: 1 }), t = put(sim, 'midhunter', s.x + s.ux * 60, s.y + s.uy * 60, 1, { water: 1, tired: 0, wind: 1 }); f.energy = f.eMax; t.energy = t.eMax * 0.25; f.h = Math.atan2(s.uy, s.ux);   // (it faces the hunter)
    t.state = STALK; t.target = f; t.until = sim.tick + secs(120); t.thinkAt = sim.tick + secs(60); let wd = 0, iw = 0, st = 0;
    run(sim, 90, () => { f.water = 1; if (f.why === WHY_WADE_IN) wd = 1; if (f.why === WHY_IN_WATER) iw = 1; if (t.why === WHY_TOO_DEEP) st = 1; return !f.alive; }); r.waded += wd; r.inWater += iw; r.stopped += st; r.alive += f.alive; } return r; };
  const on = go(1, 0.4), off = go(0, 0.4), grown = go(1, 1); if (process.env.SHOW) console.log({ on, off, grown });
  assert.ok(on.waded >= 3 && on.inWater >= 2 && on.stopped >= 1 && on.alive > off.alive, 'on: ' + JSON.stringify([on, off])); assert.ok(off.waded + off.inWater + off.stopped === 0, 'off: ' + JSON.stringify(off)); assert.ok(grown.waded + grown.inWater === 0, 'grown: ' + JSON.stringify(grown));
});
test('round twenty-seven: a young fisher does not run for the water past its hunter standing in the way', { skip: ISL27 }, async () => {
  const { WHY_WADE_IN } = await import('../behaviour.js?v=32'); let past = 0, tried = 0, behind = 0;
  for (const inWay of [true, false]) for (let k = 0; k < 6; k++) { const sim = isl(1002 + k, { youngWade: 1, youngWater: 0 }); sim.runTo(Math.round(TPD * 0.4)); const s = shore27(sim, 100, 180, k), W0 = sim.world.wade();
    const f = put(sim, 'fisher', s.x, s.y, 0.45, { water: 1, tired: 0, wind: 1 }), p = W0.on(W0.inTo(1.1, f.m), s.x, s.y, 16), dx = p[0] - s.x, dy = p[1] - s.y, sg = inWay ? 1 : -1; f.h = Math.atan2(sg * dy, sg * dx); f.energy = f.eMax;
    const t = put(sim, 'tyrant', s.x + sg * dx, s.y + sg * dy, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax * 0.25; t.vtop *= 0.6; t.state = STALK; t.target = f; t.until = sim.tick + secs(60); t.thinkAt = sim.tick + secs(30);   // (a slow one, so that only the way matters)
    let w = 0; f.thinkAt = sim.tick; run(sim, inWay ? 3 : 10, () => { if (f.why === WHY_WADE_IN) w = 1; return w === 1 || !f.alive; }); if (inWay) { tried++; past += w; } else behind += w; }
  if (process.env.SHOW) console.log({ tried, past, behind }); assert.equal(past, 0, past + ' of ' + tried + ' ran for the water past the hunter'); assert.ok(behind >= 3, 'with the hunter behind it they run for the water: ' + behind);
});
test('round twenty-seven: the way in never leads through water deeper than a young fisher may go into', { skip: ISL27 }, async () => {
  const { SWIM } = await import('../wade.js?v=32'); const sim = isl(1002, { youngWade: 1 }), W0 = sim.world.wade(), n = W0.n, fc = W0.fc, a = put(sim, 'fisher', 2000, 2000, 0.4); a.inW = SWIM; let ways = 0, bad = 0, far = 0;
  for (const lv of [0.25, 0.7, 1.1]) { const M = W0.inTo(lv, a.m); for (let f = 5; f < n * n; f += 911) { if (!(M[f] > 0 && M[f] < 120)) continue; ways++; let x = (f % n + 0.5) * fc, y = (((f / n) | 0) + 0.5) * fc, k = 0;
    for (; k < 60 && W0.at(M, x, y) > 0; k++) { const p = W0.on(M, x, y, 2); if (W0.depth(p[0], p[1]) > 0 && !sim.world.canWalk(p[0], p[1], a)) { bad++; break; } x = p[0]; y = p[1]; } if (k >= 60) far++; } }
  assert.ok(ways > 200, ways + ' ways'); assert.equal(bad, 0, bad + ' of ' + ways + ' ways lead into water too deep for it'); assert.equal(far, 0);
});
test('round twenty-seven: a young fisher never comes out of the water onto ground cut off from the rest of the island', { skip: ISL27 }, async () => {
  const { SWIM } = await import('../wade.js?v=32'); const sim = isl(1002, { youngWade: 1 }), w = sim.world, W0 = w.wade(), n = W0.n, fc = W0.fc, a = put(sim, 'fisher', 2000, 2000, 0.4); a.inW = SWIM; let beside = 0, onto = 0, led = 0;
  const M = W0.out(a.m), cut = (x, y) => W0.depth(x, y) <= 0 && w.stretchAt(x, y, a.m) >= 0 && !w.onMain(x, y, a.m), at = (i, j) => [(i + 0.5) * fc, (j + 0.5) * fc];
  for (let j = 3; j < n - 3; j++) for (let i = 3; i < n - 3; i++) { const [x, y] = at(i, j), d = W0.depth(x, y); if (d <= 0 || d > SWIM || (i * 7 + j * 13) % 5) continue;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const [X, Y] = at(i + di, j + dj); if (!cut(X, Y) || !w.landAt(X, Y)) continue; beside++; a.x = x; a.y = y; if (w.canWalk(X, Y, a)) { let near = false; for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) if (w.onMain(X + q * fc, Y + r * fc, a.m)) near = true; if (!near) onto++; }
      const p = W0.on(M, x, y, 1e9); if (p !== null && cut(p[0], p[1])) led++; break; } }
  assert.ok(beside > 100, 'such places are there to try: ' + beside); assert.equal(onto, 0, onto + ' of ' + beside + ' places let it out onto cut-off ground'); assert.equal(led, 0, led + ' of ' + beside + ' ways out lead there');
});
test('round twenty-seven: a young fisher alone that has strayed far from the water goes back to it; a grown one, or at 0, does not', { skip: ISL27 }, async () => {
  const { WHY_BY_WATER } = await import('../behaviour.js?v=32');
  const go = (youngWater, grow) => { const sim = isl(1002, { youngWater, youngWade: 0 }); sim.runTo(Math.round(TPD * 0.4)); const s = shore27(sim, 220, 300), W0 = sim.world.wade(), M = W0.inTo(0.75, 500);
    const f = put(sim, 'fisher', s.x, s.y, grow, { water: 1, tired: 0 }); let by = 0; run(sim, 300, () => { f.energy = f.eMax; f.water = 1; f.tired = 0; if (f.why === WHY_BY_WATER) by++; return false; }); return { by, off: Math.round(W0.at(M, f.x, f.y)) }; };
  const on = go(1, 0.4), off = go(0, 0.4), grown = go(1, 1); if (process.env.SHOW) console.log({ on, off, grown });
  assert.ok(on.by > 0 && on.off < 100, 'on: ' + JSON.stringify(on)); assert.ok(off.by === 0 && off.off > on.off, 'off: ' + JSON.stringify(off)); assert.equal(grown.by, 0);
});
test('round twenty-seven: an animal running from a hunter at the island\'s edge sees it coming: few sharp swings; at 0 it swings to and fro', { skip: ISL27 }, () => {
  const at = {}, go = (fleeRound) => { let sharp = 0, steps = 0; for (const [x, y, aw] of [[2276, 1375, 17], [2088, 2303, 71], [3101, 2239, -54]]) { const sim = isl(1001, { fleeRound }); sim.runTo(Math.round(TPD * 0.4)); const w = sim.world, h = aw * Math.PI / 180;
      const a = put(sim, 'runner', x, y, 1, { water: 1, tired: 0, wind: 1 }), t = put(sim, 'midhunter', x - Math.cos(h) * 40, y - Math.sin(h) * 40, 1, { water: 1, tired: 0 }); a.h = h; let last = a.h;
      for (let i = 0; i < 80; i++) { a.state = FLEE; a.threat = t; a.thinkAt = 1e15; a.wind = 1; a.energy = a.eMax; t.state = 0; t.thinkAt = 1e15; sim.runTo(sim.tick + 1); if (a.h === last) continue; let d = Math.abs(a.h - last) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; if (d > 1.05) { sharp++; if (process.env.SHOW) at[x] = (at[x] || 0) + 1; } steps++; last = a.h; } } return { sharp, steps }; };
  const on = go(1), off = go(0); if (process.env.SHOW) console.log({ on, off });
  assert.ok(off.sharp >= 12, 'off: ' + JSON.stringify(off)); assert.ok(on.sharp * 2.5 <= off.sharp, 'on: ' + JSON.stringify(on)); if (process.env.SHOW) console.log(at);
});
test('round twenty-seven: the new numbers\' ways: over the coarse map a way still gets there, open all along and about as long; a cap gives up sooner', { skip: ISL27 }, () => {
  const w0 = isl(1001, { routeCoarse: 0 }).world, w1 = isl(1001, { routeCoarse: 1 }).world, w2 = isl(1001, { routeCoarse: 0, routeCap: 2 }).world; let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; let n = 0, la = 0, lb = 0, lost = 0, cut = 0; const B = { m: 500 };
  const len = (P, x, y) => { let d = 0; for (const p of P) { d += Math.hypot(p[0] - x, p[1] - y); x = p[0]; y = p[1]; } return d; };
  for (let t = 0; t < 4000 && n < 150; t++) { const x = 1500 + rnd() * 2500, y = 1000 + rnd() * 2000, X = x + (rnd() - 0.5) * 1600, Y = y + (rnd() - 0.5) * 1600; if (!w0.canWalk(x, y, B) || !w0.canWalk(X, Y, B)) continue; const a = w0.findPath(x, y, X, Y, 500, true); if (!a || !a.reached) continue; n++;
    const b = w1.findPath(x, y, X, Y, 500, true), c = w2.findPath(x, y, X, Y, 500, true); if (!b || !b.reached) { lost++; continue; } la += len(a, x, y); lb += len(b, x, y); if (!c || !c.reached) cut++; }
  if (process.env.SHOW) console.log({ n, lost, cut, la, lb }); assert.ok(n === 150 && lost === 0, n + ' ways, ' + lost + ' lost'); assert.ok(lb >= la * 0.999 && lb < la * 1.1, 'as long: ' + (lb / la)); assert.ok(cut > 5, 'cut short: ' + cut);
});
test('round twenty-seven: its numbers all start at 0 (as before) and say what they do', () => {
  const g = C.TABLE.find((t) => t.id === 'young27'); assert.ok(g && g.label === 'Young fishers'); assert.deepEqual(g.items.map((i) => i[0]).sort(), ['youngWade', 'youngWater']);
  for (const id of ['youngWade', 'youngWater', 'fleeRound', 'routeCoarse', 'routeCap']) { const i = item15(id); assert.equal(i[2], 0, id + ' lowest 0'); assert.ok(i[6].length > 80, id + ' has a hover text'); }
  assert.ok(item15('youngWade')[4] <= 0.1 && item15('youngWater')[4] <= 0.1 && item15('fleeRound')[4] <= 0.1, 'dials, not switches'); assert.equal(item15('routeCoarse')[1], 1); assert.equal(item15('routeCap')[1], 0);
});
// ---------------------------------------------------------------- round twenty-eight: a pack's boldness by its size; hiding in thick bushes ----
// (one staged meeting: n raptors of a pack, hungry, near a mid hunter at its body, `fed` of its reserves full; what came of it, and how often a raptor changed its mind)
async function meeting28(seed, n, fed, set, most = 150) {
  const { WHY_PACK_SHOW, WHY_GAVE_PACK, WHY_TURN_PACK, packWords } = await import('../behaviour.js?v=32');
  const sim = stage({ seed, world: { w: 200 }, costs: { ...N26, packShow: 1, packBold: 1, ...set } }), [x, y] = landSpot(sim, 8); sim.runTo(Math.round(TPD * 0.3));
  const R = pack26(sim, x, y, n); for (const b of R) b.energy = b.eMax * 0.5;
  const c = body(sim, x + 50, y, 600), H = put(sim, 'midhunter', x + 52, y + 4, 1, { water: 1 }); H.energy = H.eMax * fed; H.state = 10; H.food = c; H.thinkAt = sim.tick;
  const o = { show: false, gave: false, turned: false, shows: 0, words: new Set(), H }; run(sim, most, () => { for (const b of R) b.water = 1; H.water = 1; if (!o.gave) H.energy = H.eMax * fed; for (const b of [H, ...R]) { const q = packWords({ why: b.why, pack: b.pkN ? { n: b.pkN } : null }); if (q) o.words.add(q); }
    if (R.some((b) => b.why === WHY_PACK_SHOW)) o.show = true; if (H.why === WHY_GAVE_PACK) o.gave = true; if (H.why === WHY_TURN_PACK) o.turned = true; return false; });
  o.shows = sim.tally[R[0].k].shows; o.meets = H.mts === null ? 0 : H.mts.length; return o; }
test('round twenty-eight: a pack\'s boldness and its threat grow with its size and fall with the hunter\'s hunger; never a line, never under three', async () => {
  const { packBoldness, packThreat } = await import('../behaviour.js?v=32'); const sim = stage({ seed: 1 }), [x, y] = landSpot(sim, 6), H = put(sim, 'midhunter', x, y, 1), at = (f, n, fed) => { H.energy = H.eMax * fed; return f(sim, H, n); };
  for (const f of [packBoldness, packThreat]) { for (const fed of [0.3, 0.6, 0.7, 0.75, 0.9]) { let was = 0; for (let n = 1; n <= 12; n++) { const v = at(f, n, fed); assert.ok(v >= was - 1e-9 && v <= 1, 'more raptors, no less'); if (n < 3) assert.equal(v, 0); was = v; } }
    for (let n = 3; n <= 12; n++) { let was = 1; for (const fed of [0.9, 0.75, 0.7, 0.6, 0.3]) { const v = at(f, n, fed); assert.ok(v <= was + 1e-9, 'a hungrier hunter, no more'); was = v; } } }
  assert.equal(at(packBoldness, 3, 0.4), 0, 'three do not try a hungry one'); assert.ok(at(packBoldness, 3, 0.95) > 0.7, 'three do try a fed one');
  assert.ok(at(packThreat, 6, 0.4) > 0.3 && at(packThreat, 6, 0.4) < 0.7, 'six at a hungry one: about even'); assert.ok(at(packThreat, 4, 0.4) < 0.05 && at(packThreat, 9, 0.4) > 0.95);
  const mid = at(packThreat, 5, 0.68); assert.ok(mid > 0.05 && mid < 0.98, 'between, a chance (' + mid.toFixed(2) + ')');
  const T = put(sim, 'tyrant', x + 30, y, 1); T.energy = T.eMax; assert.equal(packBoldness(sim, T, 9), 0, 'never a tyrant');
});
test('round twenty-eight: eight raptors move a hungry mid hunter off its body, three do not try; three move a fed one off about half the time; at 0 eight get nothing from a hungry one', async () => {
  const many = async (n, fed, set, N = 8) => { const r = [0, 0, 0]; for (let seed = 1; seed <= N; seed++) { const o = await meeting28(seed, n, fed, set); r[0] += o.show; r[1] += o.gave; r[2] += o.turned; } return r; };
  const big = await many(8, 0.4), small = await many(3, 0.4), fed = await many(3, 0.95, {}, 24), off = await many(8, 0.4, { packBold: 0 }); if (process.env.SHOW) console.log({ big, small, fed, off });
  assert.ok(big[0] >= 6 && big[1] >= 5, 'a big pack at a hungry hunter (' + big + ')'); assert.deepEqual(small, [0, 0, 0], 'three at a hungry one'); assert.ok(fed[0] >= 14 && fed[1] >= 5 && fed[2] >= 5, 'three at a fed one (' + fed + ')'); assert.equal(off[0], 0, 'at 0, as before');
});
test('round twenty-eight: one draw a meeting: a pack that lost does not try the same hunter again while it is no bigger; the card says how many', async () => {
  let lost = 0, words = new Set(); for (let seed = 1; seed <= 12 && lost < 3; seed++) { const o = await meeting28(seed, 3, 0.95, {}, 900); assert.ok(o.meets <= 1, 'one meeting'); for (const w of o.words) words.add(w); if (!o.turned) continue; lost++; assert.ok(!o.gave, 'it held, and goes on holding against the same three'); }
  assert.ok(lost >= 1, 'some lost'); assert.ok(words.has('holding its kill against 3') && [...words].some((w) => /^making a show, a pack of 3$/.test(w)), [...words].join('; '));
});
test('round twenty-eight: a raptor lying low hides in thick bushes with no trees; not in thin ones; at 0 in neither', async () => {
  const { WHY_LIE_LOW, hideAt } = await import('../behaviour.js?v=32');
  const go = (bushHide, thick) => { let hid = 0; for (const seed of [1, 2, 5]) { const sim = stage({ seed, costs: { ...HIDE, ...N26, rapHide: 1, bushHide } }), [x, y] = landSpot(sim, 6), w = sim.world, ps = w.plantScale * (sim.S.world.plants || 1);
    const cx = Math.floor((x + 40) / CELL), cy = Math.floor(y / CELL); for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { const c = (cy + dy) * w.W + cx + dx; w.cap[SHRUB][c] = 0; w.amt[SHRUB][c] = 0; w.forest[c] = 0; }   // (nothing else to hide in about)
    for (let dy = -1; dy <= 1; dy++) { const c = (cy + dy) * w.W + cx; w.cap[SHRUB][c] = LAYER_CAP[SHRUB] * thick; w.amt[SHRUB][c] = LAYER_CAP[SHRUB] * thick * ps; w.forest[c] = 0; }
    const s = put(sim, 'raptor', x, y, 1, { water: 1, form: 0 }); s.energy = s.eMax;
    const t = put(sim, 'midhunter', x - 70, y, 1, { water: 1, tired: 0, wind: 1 }); t.energy = t.eMax * 0.3; t.state = STALK; t.target = s; t.until = sim.tick + secs(120); t.thinkAt = sim.tick + secs(60);
    let h = false; run(sim, 120, () => { if (s.why === WHY_LIE_LOW && Math.abs(Math.floor(s.x / CELL) - cx) <= 1 && Math.abs(Math.floor(s.y / CELL) - cy) <= 1) h = true; return !s.alive || h; }); hid += h; } return hid; };
  const on = go(1, 1), thin = go(1, 0.45), off = go(0, 1); if (process.env.SHOW) console.log({ on, thin, off });
  assert.ok(on >= 2, 'thick bushes hide it (' + on + ')'); assert.equal(thin, 0, 'bushes under half as thick as the thickest do not'); assert.equal(off, 0, 'at 0, as before');
  // (gradual: the thicker, and the more of the rule, the better hidden; standing up it is seen as before)
  const sim = stage({ seed: 1, costs: { ...HIDE, ...N26, bushHide: 1 } }), [x, y] = landSpot(sim, 6), a = put(sim, 'raptor', x, y, 1, { form: 0 }), w = sim.world, ps = w.plantScale * (sim.S.world.plants || 1), c = a.cell; w.forest[c] = 0; w.amt[0][c] = 0;
  let was = 2; for (const k of [0.1, 0.3, 0.6, 0.9]) { w.amt[SHRUB][c] = LAYER_CAP[SHRUB] * k * ps; const v = hideAt(sim, a, c, true); assert.ok(v < was, 'thicker hides more'); was = v; } const up = hideAt(sim, a, c); sim.T.bushHide = 0.5; const half = hideAt(sim, a, c, true); sim.T.bushHide = 0; assert.equal(up, hideAt(sim, a, c), 'standing: as before'); assert.ok(was < half && half < hideAt(sim, a, c, true), 'half the rule: between');
});
// ---------------------------------------------------------------- round twenty-nine: room for about ten fishers ----
test('round twenty-nine: "Room for fishers": six fishers leave room for four more at ten, none at 0 (a family and a half, as before); ten are full; no other kind and no helping hand changes', async () => {
  const { usualSp } = await import('../behaviour.js?v=32'), i = item15('fisherRoom'); assert.deepEqual(i.slice(0, 6), ['fisherRoom', 10, 0, 20, 1, 'Room for fishers']); assert.ok(i[6].includes('At 0, as before'));
  const go = (fisherRoom, n) => { const sim = stage({ costs: { handCrowd: 2, crowdSex: 1, ...(fisherRoom === null ? {} : { fisherRoom }) } }), [x, y] = landSpot(sim, 3), k = kindIndex('fisher'); for (let j = 0; j < n; j++) put(sim, 'fisher', x + (j % 4) * 12, y + (j >> 2) * 12, 0.7, { sex: j % 2 });
    sim.runTo(sim.tick + 2); roomDay(sim); const C0 = crowdOf(sim, k, 0), d = kindIndex('duckbill'); return { room: sim.roomNow[k * 4], most: C0.most, cnt: C0.cnt, usual: usualSp(sim, k, 0), few: sim.fewSp[k * 4], duck: sim.roomNow[d * 4], duckMost: crowdOf(sim, d, 0).most }; };
  const off = go(0, 6), on = go(10, 6), full = go(10, 10), def = go(null, 6); if (process.env.SHOW) console.log({ off, on, full });
  assert.equal(off.most, 6); assert.equal(off.room, 0, 'as before: full at six'); assert.equal(on.most, 10); assert.equal(on.room, 4, 'at ten: room for four more'); assert.equal(full.cnt, 10); assert.equal(full.room, 0, 'ten are full'); assert.deepEqual(def, on, 'on by default');
  for (const q of ['usual', 'few', 'duck', 'duckMost']) assert.equal(on[q], off[q], q + ' as before');
});
test('round twenty-nine: the page is told which animals lie low (2048 in their marks), and no others', async () => {
  const { WHY_LIE_LOW } = await import('../behaviour.js?v=32'), sim = stage({ costs: { toCover: 1 } }), [x, y] = landSpot(sim, 3), a = put(sim, 'raptor', x, y, 1), b = put(sim, 'raptor', x + 5, y, 1), c = put(sim, 'raptor', x + 10, y, 1);
  a.state = 0; a.why = WHY_LIE_LOW; b.state = 5; c.state = 6; c.why = WHY_LIE_LOW; const buf = sim.pack(), step = buf.length / sim.animals.length, mark = (q) => (buf[sim.animals.indexOf(q) * step + 20] & 2048) !== 0;
  assert.ok(mark(a), 'lying low'); assert.ok(!mark(b), 'resting'); assert.ok(!mark(c), 'running');
});
