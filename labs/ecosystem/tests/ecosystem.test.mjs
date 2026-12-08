// The Ecosystem Lab's rules, checked without a browser.   nice -n 10 node --test labs/ecosystem/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../sim.js?v=15';
import { makeWorld, TPD, TPY, DPY, LOW, DEEP, FORD, LAND, lightAt, wetAt } from '../world.js?v=15';
import { settingsWith } from '../settings.js?v=15';
import { makeRng } from '../rng.js?v=15';
import { TRAITS, NT, NG, G } from '../traits.js?v=15';
import { SPECIES, genesOf } from '../species.js?v=15';
import { founder, inherit, distance } from '../genetics.js?v=15';
import { tableWith } from '../costs.js?v=15';
import * as C from '../costs.js?v=15';
import { makeAnimal, fitMass, FLEE, FIGHT, STALK, CHASE, TO_WATER } from '../animals.js?v=15';
import { CAUSES, gapOf, makeCall, callReachOf, makeGrid, die } from '../behaviour.js?v=15';
import { kindIndex } from '../species.js?v=15';
import { injure, hold, sicken, healthDay, blow, healthOf } from '../health.js?v=15';
import { findSplit, yearly } from '../lineage.js?v=15';
import { CELL } from '../world.js?v=15';
import { logCsv, logColumns } from '../runlog.js?v=15';

const landOf = (seed, over) => makeWorld(seed, settingsWith({ world: over || {} }).world);

// ---------------------------------------------------------------- the land ----
test('the same seed makes the same land, another seed another', () => {
  const a = landOf(5), b = landOf(5), c = landOf(6);
  assert.deepEqual(a.type, b.type); assert.deepEqual(a.cap[LOW], b.cap[LOW]);
  assert.notDeepEqual(a.type, c.type);
});
test('the river cuts the map in two, and the fords are the only way across', () => {
  const w = landOf(3, { fords: 2 });
  for (let y = 0; y < w.H; y++) {
    let wet = 0, ford = 0;
    for (let x = 0; x < w.W; x++) { const t = w.type[y * w.W + x]; if (t === DEEP) wet++; if (t === FORD) ford++; }
    assert.ok(wet + ford >= 2, `row ${y} has river`);
  }
  assert.equal(w.fordRows.length, 2);
  const none = landOf(3, { fords: 0 });
  assert.ok(!none.type.includes(FORD), 'no fords when asked for none');
  // both banks have land
  let west = 0, east = 0; for (let c = 0; c < w.N; c++) if (w.type[c] === LAND) { if (w.bank[c] === 0) west++; else if (w.bank[c] === 1) east++; }
  assert.ok(west > w.N * 0.25 && east > w.N * 0.25);
});
test('eaten plants grow back, faster near water and faster in the wet season', () => {
  const S = settingsWith({ world: { rainMove: 0 } }).world;
  const grown = (startTick) => {
    const w = makeWorld(2, S); let near = -1, far = -1;
    for (let c = 0; c < w.N; c++) if (w.type[c] === LAND && w.cap[LOW][c] > 100) { if (w.dry.d[c] <= 1.5 && near < 0) near = c; if (w.dry.d[c] > 20 && w.wet.d[c] > 14 && far < 0) far = c; }
    assert.ok(near >= 0 && far >= 0);
    const f0 = [near, far].map((c) => { w.amt[LOW][c] = w.cap[LOW][c] * 0.2; return 0.2; });
    for (let t = startTick; t < startTick + TPD * 2; t += 8) w.grow(t, 8 / TPD);
    return [near, far].map((c, i) => w.amt[LOW][c] / w.cap[LOW][c] - f0[i]);
  };
  const [nearWet, farWet] = grown(0), [nearDry, farDry] = grown(TPY / 2);
  assert.ok(nearWet > 0 && farWet > 0, 'it grows back');
  assert.ok(nearWet > farWet * 1.2, `near water ${nearWet.toFixed(3)} beats far from it ${farWet.toFixed(3)}`);
  assert.ok(farWet > farDry * 1.5, `the wet season ${farWet.toFixed(3)} beats the dry ${farDry.toFixed(3)}`);
});
test('plants never pass what the land can hold', () => {
  const w = landOf(4);
  for (let t = 0; t < TPY; t += 8) w.grow(t, 8 / TPD);
  for (let c = 0; c < w.N; c++) assert.ok(w.amt[LOW][c] <= w.cap[LOW][c] * 1.0001);
});
test('a day has a night, a year a wet and a dry season', () => {
  assert.ok(lightAt(TPD * 0.25) > 0.95 && lightAt(TPD * 0.75) < 0.05);
  assert.ok(wetAt(0) > 0.95 && wetAt(TPY / 2) < 0.05 && wetAt(TPY / 2, 0) === 1);
  assert.equal(TPY, TPD * DPY);
});

// ---------------------------------------------------------------- inheritance ----
test('a young animal is a mix of its parents plus a small random change', () => {
  const rng = makeRng(7), a = new Float32Array(NG).fill(0.3), b = new Float32Array(NG).fill(0.7);
  // with no random change every gene lies between the parents', and not always at the same place between them
  let spreadSeen = 0;
  for (let k = 0; k < 200; k++) { const c = inherit(a, b, rng, 0); for (let i = 0; i < NG; i++) assert.ok(c[i] >= 0.3 - 1e-6 && c[i] <= 0.7 + 1e-6); spreadSeen = Math.max(spreadSeen, Math.abs(c[0] - c[1])); }
  assert.ok(spreadSeen > 0.2, 'each gene is mixed on its own');
  // over many young the average is half way between the parents
  let sum = 0; const N = 4000; for (let k = 0; k < N; k++) sum += inherit(a, b, rng, 0.02)[3];
  assert.ok(Math.abs(sum / N - 0.5) < 0.01, `average ${(sum / N).toFixed(3)}`);
  // identical parents: the young differ from them by about the size of the random change, the looks by more
  const same = new Float32Array(NG).fill(0.5); let sq = 0, sqLook = 0;
  for (let k = 0; k < N; k++) { const c = inherit(same, same, rng, 0.03, 2); sq += (c[5] - 0.5) ** 2; sqLook += (c[NT + 2] - 0.5) ** 2; }
  assert.ok(Math.abs(Math.sqrt(sq / N) - 0.03) < 0.004, `trait change ${Math.sqrt(sq / N).toFixed(4)}`);
  assert.ok(Math.abs(Math.sqrt(sqLook / N) - 0.06) < 0.008, `look change ${Math.sqrt(sqLook / N).toFixed(4)}`);
  // genes never leave 0..1
  const edge = new Float32Array(NG).fill(0.01); for (let k = 0; k < 300; k++) for (const v of inherit(edge, edge, rng, 0.05)) assert.ok(v >= 0 && v <= 1);
});
test('founders start within their species\' spread; gene distance is 0 for twins and grows with the gap', () => {
  const rng = makeRng(3), base = genesOf(SPECIES[0]);
  for (let k = 0; k < 100; k++) { const f = founder(base, rng, 0.03); for (let i = 0; i < NG; i++) assert.ok(Math.abs(f[i] - Math.min(1, Math.max(0, base[i]))) <= 0.03 + 1e-6); }
  const a = new Float32Array(NG).fill(0.4), b = new Float32Array(NG).fill(0.5);
  assert.equal(distance(a, a), 0); assert.ok(Math.abs(distance(a, b) - 0.1) < 1e-6); assert.equal(distance(a, b), distance(b, a));
});
test('every species is a full record: 31 traits, a diet, a weapon, a look; six start switched on', () => {
  assert.equal(TRAITS.length, 31); assert.ok(SPECIES.length >= 12 && SPECIES.length <= 24);
  assert.deepEqual(SPECIES.filter((s) => s.on).map((s) => s.id), ['runner', 'horned', 'raptor', 'tyrant', 'duckbill', 'domehead']);
  for (const s of SPECIES) { assert.equal(s.g.length, 31); assert.equal(s.look.length, 7); assert.ok(Object.keys(s.eats).length > 0); for (const v of s.g) assert.ok(v >= 0 && v <= 1); }
});

// ---------------------------------------------------------------- the cost rules ----
// Each rule is a check that holds with the table as it stands and FAILS when that rule's number is switched off, so
// a rule that stopped costing anything could not go unnoticed. gene(...) is a plain animal with some traits changed.
const gene = (over) => { const g = new Float32Array(NG).fill(0.5); for (const k in over) g[G[k]] = over[k]; return g; };
const hi = (k) => gene({ [k]: 0.9 }), lo = (k) => gene({ [k]: 0.1 });
const M = 500;
const RULES = [
  ['a body ten times heavier eats more at rest, but well under ten times more', { restPower: 1 }, (T) => { const r = C.restFood(5000, gene(), T) / C.restFood(500, gene(), T); return r > 2 && r < 8; }],
  ['a bigger body takes longer to grow up', { growPower: 0 }, (T) => C.growYears(8000, gene(), T) > C.growYears(400, gene(), T) * 1.5],
  ['armour costs food at rest', { armourFood: 0 }, (T) => C.restFood(M, hi('armour'), T) > C.restFood(M, lo('armour'), T) * 1.05],
  ['armour is weight, and weight is speed lost', { armourWeight: 0 }, (T) => C.topSpeed(M, hi('armour'), T) < C.topSpeed(M, lo('armour'), T) * 0.95],
  ['any carried weight slows (fat stores too)', { loadSlow: 0 }, (T) => C.topSpeed(M, gene(), T, C.fatShareOf(hi('fat'), T)) < C.topSpeed(M, gene(), T, C.fatShareOf(lo('fat'), T)) * 0.95],
  ['armour holds heat in', { heatArmour: 0 }, (T) => C.heatHold(M, hi('armour'), T) > C.heatHold(M, lo('armour'), T) + 0.1],
  ['armour takes longer to grow', { growArmour: 0 }, (T) => C.growYears(M, hi('armour'), T) > C.growYears(M, lo('armour'), T) * 1.03],
  ['weapons cost food at rest', { attackFood: 0 }, (T) => C.restFood(M, hi('attack'), T) > C.restFood(M, lo('attack'), T) * 1.05],
  ['weapons are weight', { weaponWeight: 0 }, (T) => C.topSpeed(M, hi('attack'), T) < C.topSpeed(M, lo('attack'), T) * 0.99],
  ['the young cannot yet run as fast as their weight would let them', { youngSlow: 1 }, (T) => C.topSpeed(50, gene(), T, 0, 0.2) < C.topSpeed(50, gene(), T, 0, 1) * 0.8],
  ['old age slows and weakens', { oldAge: 0 }, () => { const s = stage(), a = put(s, 'runner', 500, 500); fitMass(s, a); const v = a.vtop, k = a.strike; a.born = s.tick - Math.round(a.lifeSteps * 0.98); fitMass(s, a); const slowed = a.vtop < v * 0.7 && a.strike < k * 0.7; const s2 = stage({ costs: { oldAge: 0 } }), b = put(s2, 'runner', 500, 500); fitMass(s2, b); const v2 = b.vtop; b.born = s2.tick - Math.round(b.lifeSteps * 0.98); fitMass(s2, b); return slowed && Math.abs(b.vtop - v2) < 1e-6; }, true],
  ['weapons take longer to grow', { growAttack: 0 }, (T) => C.growYears(M, hi('attack'), T) > C.growYears(M, lo('attack'), T) * 1.03],
  ['a fast build is muscle to feed at rest', { muscleFood: 0 }, (T) => C.restFood(M, hi('speed'), T) > C.restFood(M, lo('speed'), T) * 1.03],
  ['stamina is muscle to feed at rest', { muscleFood: 0 }, (T) => C.restFood(M, hi('stamina'), T) > C.restFood(M, lo('stamina'), T) * 1.03],
  ['running flat out burns far more for the same ground than walking it', { sprintExtra: 0 }, (T) => { const v = C.topSpeed(M, gene(), T), w = C.walkOf(M, T, v); return C.moveFood(M, 0.2, v, v, T) / v > 2 * C.moveFood(M, 0.2, w, v, T) / w; }],
  ['moving costs food, more the farther', { moveFood: 0 }, (T) => C.moveFood(M, 0.2, 4, 10, T, 5) > C.moveFood(M, 0.2, 2, 10, T, 5) * 1.5 && C.moveFood(M, 0.2, 2, 10, T, 5) > 0],
  ['carrying more weight costs more to move', { movePower: 0 }, (T) => C.moveFood(M, 0.6, 3, 10, T, 5) > C.moveFood(M, 0, 3, 10, T, 5) * 1.2],
  ['a long reach costs food at rest', { reachFood: 0 }, (T) => C.restFood(M, hi('reach'), T) > C.restFood(M, lo('reach'), T) * 1.03],
  ['a long neck is weight', { reachWeight: 0 }, (T) => C.topSpeed(M, hi('reach'), T) < C.topSpeed(M, lo('reach'), T) * 0.99],
  ['a long neck turns slowly', { reachTurn: 0 }, (T) => C.turnRate(M, hi('reach'), T) < C.turnRate(M, lo('reach'), T) * 0.8],
  ['a warm coat overheats sooner', { heatInsul: 0 }, (T) => C.heatHold(M, hi('insulation'), T) > C.heatHold(M, lo('insulation'), T) + 0.1],
  ['a thin coat costs food on a cold night', { coldFood: 0 }, (T) => C.coldFood(M, lo('insulation'), T, 1) > C.coldFood(M, hi('insulation'), T, 1) * 2],
  ['a big body holds more heat', { heatSize: 0 }, (T) => C.heatHold(8000, gene(), T) > C.heatHold(80, gene(), T) * 1.2],
  ['day sight is brain to feed', { brainFood: 0 }, (T) => C.restFood(M, hi('daySight'), T) > C.restFood(M, lo('daySight'), T) * 1.01],
  ['night sight is brain to feed', { brainFood: 0 }, (T) => C.restFood(M, hi('nightSight'), T) > C.restFood(M, lo('nightSight'), T) * 1.01],
  ['night sight costs sight in daylight (glare)', { glare: 0 }, (T) => C.sightOf(hi('nightSight'), T, 1) < C.sightOf(lo('nightSight'), T, 1) * 0.9],
  ['a keen nose is brain to feed', { brainFood: 0 }, (T) => C.restFood(M, hi('smell'), T) > C.restFood(M, lo('smell'), T) * 1.01],
  ['a keen nose is distracted from feeding', { distract: 0 }, (T) => C.attentionOf(hi('smell'), T) < C.attentionOf(lo('smell'), T) - 0.02],
  ['sharp hearing startles away feeding time', { startle: 0 }, (T) => C.attentionOf(hi('hearing'), T) < C.attentionOf(lo('hearing'), T) - 0.02],
  ['camouflage dulls the display that wins mates', { camoDull: 0 }, (T) => C.displayOf(hi('camouflage'), T) < C.displayOf(lo('camouflage'), T) * 0.8],
  ['intelligence is the dearest brain to feed', { brainFood: 0 }, (T) => C.restFood(M, hi('intelligence'), T) - C.restFood(M, lo('intelligence'), T) > 2 * (C.restFood(M, hi('memory'), T) - C.restFood(M, lo('memory'), T)) && C.restFood(M, hi('intelligence'), T) > C.restFood(M, lo('intelligence'), T) * 1.05],
  ['a big brain takes longer to grow up', { growBrain: 0 }, (T) => C.growYears(M, hi('intelligence'), T) > C.growYears(M, lo('intelligence'), T) * 1.1 && C.growYears(M, hi('memory'), T) > C.growYears(M, lo('memory'), T) * 1.02],
  ['clever parents lay smaller clutches', { brainClutch: 0 }, (T) => C.clutchOf(M, hi('intelligence'), T).kg < C.clutchOf(M, lo('intelligence'), T).kg * 0.9],
  ['memory is brain to feed', { brainFood: 0 }, (T) => C.restFood(M, hi('memory'), T) > C.restFood(M, lo('memory'), T) * 1.01],
  ['caution loses feeding time to false alarms', { falseAlarm: 0 }, (T) => C.attentionOf(hi('caution'), T) < C.attentionOf(lo('caution'), T) - 0.03],
  ['holding a territory burns food patrolling', { patrolFood: 0 }, (T) => C.restFood(M, hi('territory'), T) > C.restFood(M, lo('territory'), T) * 1.03],
  ['immunity costs food at rest', { immuneFood: 0 }, (T) => C.restFood(M, hi('immunity'), T) > C.restFood(M, lo('immunity'), T) * 1.03],
  ['immunity slows growing up', { growImmune: 0 }, (T) => C.growYears(M, hi('immunity'), T) > C.growYears(M, lo('immunity'), T) * 1.03],
  ['fast healing is a faster body that burns more every day', { healPace: 0 }, (T) => C.restFood(M, hi('healing'), T) > C.restFood(M, lo('healing'), T) * 1.05],
  ['a wide diet gets less from each food', { generalistLoss: 0 }, (T) => C.dietOf(1, 0, hi('dietRange'), T) < C.dietOf(1, 0, lo('dietRange'), T) * 0.9],
  ['a big gut costs food at rest', { gutFood: 0 }, (T) => C.restFood(M, hi('digestion'), T) > C.restFood(M, lo('digestion'), T) * 1.03],
  ['a big gut is weight', { gutWeight: 0 }, (T) => C.topSpeed(M, hi('digestion'), T) < C.topSpeed(M, lo('digestion'), T) * 0.97],
  ['saving water slows the whole body: slower to run and to grow up', { thriftSlow: 0 }, (T) => C.topSpeed(M, hi('thrift'), T) < C.topSpeed(M, lo('thrift'), T) * 0.97 && C.growYears(M, hi('thrift'), T) > C.growYears(M, lo('thrift'), T) * 1.05],
  ['the eggs of a clutch share one budget: more eggs, smaller hatchlings', { clutchSplit: 0 }, (T) => C.clutchOf(M, hi('clutch'), T).each < C.clutchOf(M, lo('clutch'), T).each * 0.5],
  ['a caring parent gives up part of every meal', { careFeed: 0 }, (T) => C.careShare(hi('care'), T) > C.careShare(lo('care'), T) + 0.1],
  ['a slow grower ends up a bigger adult', { growBonus: 0 }, (T) => C.adultMass(hi('growTime'), T) > C.adultMass(lo('growTime'), T) * 1.1],
  ['a long life is a slower body: slower to run and to grow up', { longLifeSlow: 0 }, (T) => C.topSpeed(M, hi('lifespan'), T) < C.topSpeed(M, lo('lifespan'), T) * 0.97 && C.growYears(M, hi('lifespan'), T) > C.growYears(M, lo('lifespan'), T) * 1.05],
  ['display is seen by hunters from farther off', { displaySeen: 0 }, (T) => C.seenOf(M, hi('display'), T) > C.seenOf(M, lo('display'), T) * 1.2],
  ['display costs food to grow and keep', { displayFood: 0 }, (T) => C.restFood(M, hi('display'), T) > C.restFood(M, lo('display'), T) * 1.02],
];
for (const [name, off, check, own] of RULES) {
  test('cost rule: ' + name, () => {
    if (own) { assert.equal(check(), true, 'holds, and stops holding with ' + JSON.stringify(off)); return; }
    assert.equal(check(tableWith()), true, 'holds with the table as it stands');
    assert.equal(check(tableWith(off)), false, 'and the check fails with the rule switched off: ' + JSON.stringify(off));
  });
}
test('every trait has at least one cost rule checked above (or one in behaviour, checked further down)', () => {
  const said = RULES.map((r) => r[2].toString()).join(' ');
  const elsewhere = ['size', 'boldness', 'herding', 'growTime', 'defence', 'roaming'];   // roaming: its cost is the walking, checked under behaviour   // defence: its cost is the blows a parent takes, checked under behaviour   // size: the first two rules; growTime: its own length; boldness and herding: behaviour and sickness
  for (const t of TRAITS) assert.ok(said.includes("'" + t[0] + "'") || elsewhere.includes(t[0]), 'no cost rule for ' + t[0]);
});
test('what a slow grower pays: longer growing up; what a real body does: fastest near 100 kg, giants slower', () => {
  const T = tableWith();
  assert.ok(C.growYears(M, hi('growTime'), T) > C.growYears(M, lo('growTime'), T) * 1.5);
  assert.ok(C.fastestFor(100) > C.fastestFor(2) && C.fastestFor(100) > C.fastestFor(8000) * 2);
  // the four starters come out in a believable order: the runner and the raptor fast and close-matched, the tyrant well behind, the horned one slowest
  const kmh = SPECIES.slice(0, 4).map((s) => C.bodyOf(genesOf(s), T).kmh);
  assert.ok(kmh[0] > 45 && kmh[2] > 45 && Math.abs(kmh[0] - kmh[2]) < 8 && kmh[3] < kmh[0] * 0.6 && kmh[3] > kmh[1], kmh.map((v) => v.toFixed(0)).join(' '));
});

// ---------------------------------------------------------------- behaviour ----
// a small empty land (one lake, no river) to stage scenes on, and animals put where the scene needs them
const nobody = Object.fromEntries(SPECIES.map((s) => [s.id, { on: false }]));
// (scenes are staged with no breeding season, so a female is ready whenever she is fed, and with round six's rules at their
// as-before values: a scene that needs one of them says so)
// (and round seven's rules at their as-before values too: its own scenes switch on what they show)
export const AS_BEFORE6 = { breedSeason: 0, dangerAlways: 0, dangerAhead: 0, warnFirst: 0, takeDown: 0, handEggs: 0, handDeath: 0, clutchMost: 24, lifeYears: 2.6, smartFull: 1, moveOff: 0, herdCycle: 0, riskFree: 0, reachSmall: 0, huntMemory: 0, nightHunt: 0, huntFinish: 0,
  // (and round eight's)
  breedGrounds: 0, groundsWay: 0, fastYoung: 0, sideBlow: 3, groundsBoth: 0, groundsPull: 0.22, groundsAdapt: 0, sizeUp: 0, domeTough: 0, domeWay: 0, domeHis: 0 };
const stage = (over = {}) => makeSim({ seed: 9, species: nobody, ...over, costs: { ...AS_BEFORE6, ...(over.costs || {}) }, world: { w: 96, river: false, lakes: 1, ponds: 0, seasons: 0, ...(over.world || {}) } });
function put(sim, id, x, y, grow = 1, tweak) {
  const k = kindIndex(id); let lin = sim.lines.findIndex((l) => l.k === k); if (lin < 0) lin = sim.addLine(k, -1);
  const g = genesOf(SPECIES[k]); if (tweak && tweak.genes) for (const key in tweak.genes) g[G[key]] = tweak.genes[key];
  const a = makeAnimal(sim, k, lin, g, x, y, grow); a.lastBred = sim.tick; if (tweak && tweak.set) Object.assign(a, tweak.set);
  sim.animals.push(a); return a;
}
const run = (sim, n, until) => { for (let i = 0; i < n; i++) { sim.step(); if (until && until()) return i + 1; } return n; };
// (a spot of open land `cells` away from the lake)
function landSpot(sim, cells) { const w = sim.world; for (let c = 0; c < w.N; c++) if (w.type[c] === LAND && Math.abs(w.dry.d[c] - cells) < 0.6 && c % w.W > 8 && c % w.W < w.W - 8 && c > w.W * 8 && c < w.N - w.W * 8) return [(c % w.W + 0.5) * CELL, (Math.floor(c / w.W) + 0.5) * CELL]; throw new Error('no such spot'); }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('a thirsty animal walks to water and drinks; one with nothing pressing does not', () => {
  const sim = stage(), [x, y] = landSpot(sim, 7), a = put(sim, 'runner', x, y, 1, { set: { water: 0.15 } });
  a.energy = a.eMax;
  run(sim, 120, () => a.water > 0.9);
  assert.ok(a.water > 0.9, 'it drank: ' + a.water.toFixed(2)); assert.ok(sim.world.dry.d[a.cell] <= 2, 'at the water');
});
test('a hungry plant eater eats: its reserves rise and the plants around it go down', () => {
  const sim = stage(), [x, y] = landSpot(sim, 3), a = put(sim, 'runner', x, y, 1, { set: { water: 1 } });
  a.energy = a.eMax * 0.3; const before = a.energy, total = () => sim.world.amt[LOW].reduce((s, v) => s + v, 0), t0 = total();
  sim.S.world.growth = 0;   // (no regrowth, so what is eaten shows)
  run(sim, 30);
  assert.ok(a.energy > before * 1.5, `reserves ${before.toFixed(0)} -> ${a.energy.toFixed(0)}`); assert.ok(total() < t0 - 5, 'plants eaten');
});
test('with no food an animal starves; with no water it dies of thirst; at the end of its span it dies of old age', () => {
  let sim = stage({ world: { plants: 0 } }), [x, y] = landSpot(sim, 2), a = put(sim, 'runner', x, y);
  run(sim, 40 * 40, () => !a.alive); assert.equal(a.alive, false); assert.equal(CAUSES[a.cause], 'hunger');
  // (no water to drink: on parched plants, or with water from food off, it dies of thirst; the lush-plants case is tested with the water-from-food rule)
  sim = stage({ world: { lakes: 0 }, balance: { wetFood: false } }); a = put(sim, 'runner', 900, 600); run(sim, 40 * 40, () => !a.alive); assert.equal(CAUSES[a.cause], 'thirst');
  sim = stage(); [x, y] = landSpot(sim, 2); a = put(sim, 'runner', x, y); a.born = sim.tick - Math.round(a.lifeSteps * 1.4); run(sim, 40 * 30, () => !a.alive); assert.equal(CAUSES[a.cause], 'old age');
  assert.equal(sim.carcasses.length > 0 || sim.tick > 0, true);
});
test('the hunted runs from a hunter it notices; a bold armed animal that cannot outrun it stands its ground', () => {
  let sim = stage(), [x, y] = landSpot(sim, 6);
  const prey = put(sim, 'runner', x, y), hunter = put(sim, 'raptor', x + 70, y); hunter.energy = hunter.eMax; prey.energy = prey.eMax;
  run(sim, 12, () => prey.state === FLEE);
  assert.equal(prey.state, FLEE, 'the runner flees'); const d0 = dist(prey, hunter); run(sim, 6); assert.ok(dist(prey, hunter) > d0, 'and gets away');
  sim = stage(); [x, y] = landSpot(sim, 6);
  const horn = put(sim, 'horned', x, y), rex = put(sim, 'tyrant', x + 12, y); horn.energy = horn.eMax; rex.energy = rex.eMax;
  run(sim, 12, () => horn.state === FIGHT);
  assert.equal(horn.state, FIGHT, 'the three-horn stands');
});
test('a hunter picks prey it can catch and overpower: the half-grown one, not the grown fighter; a raptor leaves a grown three-horn alone', () => {
  let sim = stage(), [x, y] = landSpot(sim, 6);
  const rex = put(sim, 'tyrant', x, y), grown = put(sim, 'horned', x + 60, y - 30), half = put(sim, 'horned', x + 80, y + 40, 0.7);
  rex.energy = rex.eMax * 0.2; rex.water = 1; grown.energy = grown.eMax; half.energy = half.eMax;
  let picked = null; run(sim, 30, () => { if (rex.state === STALK || rex.state === CHASE) picked = rex.target; return !!picked; });
  assert.equal(picked, half, 'it goes for the half-grown one');
  sim = stage(); [x, y] = landSpot(sim, 6);
  const rap = put(sim, 'raptor', x, y), big = put(sim, 'horned', x + 50, y); rap.energy = rap.eMax * 0.2; rap.water = 1;
  let tried = false; run(sim, 40, () => { if (rap.target === big && (rap.state === STALK || rap.state === CHASE)) tried = true; return tried; });
  assert.equal(tried, false, 'a lone raptor does not try a grown three-horn');
});
test('a kill leaves a carcass that feeds the hunter, and what is left rots away', () => {
  const sim = stage(), [x, y] = landSpot(sim, 6);
  const rap = put(sim, 'raptor', x, y), young = put(sim, 'runner', x + 30, y, 0.1); rap.energy = rap.eMax * 0.2; rap.water = 1; const e0 = rap.energy;
  run(sim, 80, () => !young.alive);
  assert.equal(young.alive, false); assert.equal(CAUSES[young.cause], 'a hunter'); assert.equal(sim.carcasses.length, 1);
  run(sim, 30); assert.ok(rap.energy > e0, 'the raptor fed');
  run(sim, 40 * 14); assert.equal(sim.carcasses.filter((c) => c.lin === young.lin).length, 0, 'the carcass is gone');
});
test('a full hunter rests instead of hunting (and hunts when the switch is off)', () => {
  const tries = (fullRest) => {
    const sim = stage({ balance: { fullRest } }), [x, y] = landSpot(sim, 6), rap = put(sim, 'raptor', x, y), young = put(sim, 'runner', x + 40, y, 0.1);
    rap.energy = rap.eMax; rap.water = 1; let hunted = false; run(sim, 30, () => { hunted = hunted || rap.state === STALK || rap.state === CHASE; return hunted; }); return hunted;
  };
  assert.equal(tries(true), false); assert.equal(tries(false), true);
});
test('a hunter on a stalk does not lie down for a nap, and one too tired does not set out', () => {
  const stalks = (tired, already) => {
    const sim = stage(), [x, y] = landSpot(sim, 6), rap = put(sim, 'raptor', x, y), young = put(sim, 'runner', x + 60, y, 0.2);
    rap.energy = rap.eMax * 0.3; rap.water = 1; rap.tired = tired; young.energy = young.eMax;
    if (already) { rap.state = STALK; rap.target = young; rap.until = sim.tick + 70; }
    sim.step(); sim.step(); return rap.state === STALK || rap.state === CHASE;
  };
  assert.equal(stalks(1.0, true), true, 'tired but already stalking: it carries on');
  assert.equal(stalks(1.0, false), false, 'too tired to set out');
  assert.equal(stalks(0.2, false), true, 'fresh: it sets out');
});
test('an animal far from water sets out for it sooner than one that has water close by', () => {
  const goes = (cells) => { const sim = stage(), [x, y] = landSpot(sim, cells), a = put(sim, 'horned', x, y, 1, { set: { water: 0.5 } }); a.energy = a.eMax; a.tired = 0; run(sim, 6); return a.state === TO_WATER; };
  assert.equal(goes(20), true, 'twenty cells off, half dry: it goes now'); assert.equal(goes(3), false, 'three cells off, half dry: no hurry');
});
test('two fed adults breed: a nest of eggs, then young whose genes lie between their parents\' (give or take the random change)', () => {
  const sim = stage({ genetics: { mutation: 0.01, lookMutation: 1 } }), [x, y] = landSpot(sim, 3);
  const mum = put(sim, 'runner', x, y, 1, { genes: { size: 0.66, speed: 0.95 }, set: { sex: 1 } }), dad = put(sim, 'runner', x + 20, y, 1, { genes: { size: 0.62, speed: 0.8 }, set: { sex: 0 } });
  mum.lastBred = -1e9; mum.energy = mum.eMax; dad.energy = dad.eMax;
  run(sim, 40 * 16, () => sim.lines[0].hatched > 0);
  assert.ok(sim.lines[0].eggs > 0, 'eggs laid'); assert.ok(sim.lines[0].hatched > 0, 'young hatched');
  const young = sim.animals.filter((a) => a.gen === 1); assert.ok(young.length > 0);
  for (const a of young) { assert.ok(a.g[G.speed] > 0.8 - 0.05 && a.g[G.speed] < 0.95 + 0.05); assert.equal(a.mom, mum.id); assert.equal(a.dad, dad.id); assert.ok(a.m < 10, 'hatchlings are small'); }
});
test('boldness costs injuries: a bold animal takes the blows a timid one runs from', () => {
  const blows = (boldness) => {
    const sim = stage(), [x, y] = landSpot(sim, 6);
    const prey = put(sim, 'domehead', x, y, 1, { genes: { boldness, attack: 0.8 } }), hunter = put(sim, 'midhunter', x + 45, y); hunter.energy = hunter.eMax * 0.2; hunter.water = 1; prey.energy = prey.eMax;
    let hits = 0, last = prey.hitAt; run(sim, 50, () => { if (prey.hitAt !== last) { hits++; last = prey.hitAt; } return !prey.alive; }); return hits + (prey.alive ? 0 : 5);
  };
  assert.ok(blows(0.95) > blows(0.05), `bold ${blows(0.95)} blows, timid ${blows(0.05)}`);
});
test('defence of young is a gene: a fierce parent turns on a hunter near its young and takes the blows; a meek one runs; a hunter thinks twice', () => {
  const scene = (defence) => {
    const sim = stage(), [x, y] = landSpot(sim, 6), mum = put(sim, 'domehead', x, y, 1, { genes: { defence, boldness: 0.2, attack: 0.8 }, set: { sex: 1 } }), calf = put(sim, 'domehead', x + 8, y, 0.08), hunter = put(sim, 'midhunter', x + 55, y);
    calf.momRef = mum; mum.dependents = 1; calf.born = sim.tick; mum.careSteps = 1e9; hunter.energy = hunter.eMax * 0.2; hunter.water = 1; mum.energy = mum.eMax; calf.energy = calf.eMax;
    let stood = false, hits = 0, last = mum.hitAt; run(sim, 45, () => { stood = stood || (mum.state === FIGHT && mum.why === 9); if (mum.hitAt !== last) { hits++; last = mum.hitAt; } return !mum.alive; });
    return { stood, cost: hits + (mum.alive ? 0 : 5) + (1 - mum.health) };
  };
  const fierce = scene(0.95), meek = scene(0.05);
  assert.equal(fierce.stood, true, 'the fierce parent stands for its young'); assert.equal(meek.stood, false, 'the meek one does not');
  assert.ok(fierce.cost > meek.cost, `and pays for it: blows and health lost ${fierce.cost.toFixed(2)} against ${meek.cost.toFixed(2)}`);
});
test('young stay by a caring mother and take a share of her meals', () => {
  const sim = stage(), [x, y] = landSpot(sim, 3), mum = put(sim, 'horned', x, y, 1, { set: { sex: 1 } }), calf = put(sim, 'horned', x + 10, y, 0.05);
  calf.momRef = mum; mum.dependents = 1; calf.born = sim.tick; mum.energy = mum.eMax * 0.5; calf.energy = calf.eMax * 0.2; let passed = 0;
  run(sim, 40, () => { if (mum.milk > 0) passed = 1; return false; });
  assert.ok(mum.careGive > 0.05); assert.ok(passed === 1 || calf.energy > calf.eMax * 0.2, 'she passed food on'); assert.ok(dist(mum, calf) < 80, 'it stayed near');
});

// ---------------------------------------------------------------- injuries, sickness, parasites ----
test('a broken leg limps until it mends (and may mend into a limp for life); a broken jaw can hardly eat; broken ribs cut its breath', () => {
  const sim = stage(), T = sim.T, [x, y] = landSpot(sim, 2), a = put(sim, 'runner', x, y);
  injure(sim, a, 'leg'); assert.equal(a.slow, T.legSlow); assert.equal(a.scars, 1);
  injure(sim, a, 'ribs'); assert.equal(a.windK, T.ribWind);
  run(sim, 40 * 30, () => a.leg === 0 && a.ribs === 0);
  const worms = 1 - T.wormSlow * a.worms;   // (whatever parasites it picked up meanwhile slow it too)
  assert.equal(a.leg, 0); assert.equal(a.windK, 1); assert.ok(Math.abs(a.slow - worms) < 1e-6 || Math.abs(a.slow - T.limpSlow * worms) < 1e-6, 'healed, or left with a limp: ' + a.slow);
  // the jaw: two hungry twins feed side by side for a while, one with a broken jaw
  const fed = (jaw) => { const s2 = stage(), [x2, y2] = landSpot(s2, 2), b = put(s2, 'runner', x2, y2, 1, { set: { water: 1 } }); b.energy = b.eMax * 0.3; if (jaw) injure(s2, b, 'jaw'); const e0 = b.energy; run(s2, 12); return b.energy - e0; };
  assert.ok(fed(true) < fed(false) * 0.5, `with a broken jaw ${fed(true).toFixed(1)}, without ${fed(false).toFixed(1)}`);
  // a leg always mends crooked when the table says so, never when it says never
  for (const [bad, want] of [[1, sim.T.limpSlow], [0, 1]]) { const s3 = stage({ costs: { badHeal: bad } }), [x3, y3] = landSpot(s3, 2), c = put(s3, 'runner', x3, y3, 1, { genes: { healing: 0 } }); injure(s3, c, 'leg'); run(s3, 40 * 30, () => c.leg === 0); assert.ok(Math.abs(c.slow - want * (1 - s3.T.wormSlow * c.worms)) < 1e-6); assert.equal(c.limp, bad); }
});
test('a bleeding wound drains health until it clots, faster on the run', () => {
  const sim = stage(), [x, y] = landSpot(sim, 2), a = put(sim, 'runner', x, y, 1, { set: { water: 1 } }); a.energy = a.eMax;
  injure(sim, a, 'bleed', 0.2); assert.ok(a.bleed > 0);
  run(sim, 20); const lost = 1 - a.health; assert.ok(lost > 0.02, 'it drains: ' + lost.toFixed(3));
  run(sim, 40 * 12, () => a.bleed === 0); assert.equal(a.bleed, 0, 'it clots');
  const h = a.health; run(sim, 40); assert.ok(a.health >= h - 1e-6, 'and then stops draining');
});
test('the weapon decides the injury: a tail club mostly breaks bones, horns mostly bleed; a horn can break off for good, teeth cannot', () => {
  const sim = stage({ costs: { loseWeapon: 0 } }), count = (id) => {
    const a = put(sim, id, 500, 500), n = { bleed: 0, bone: 0 };
    for (let i = 0; i < 600; i++) { const b = put(sim, 'runner', 520, 500); sim.animals.pop(); blow(sim, a, b, 0.25); if (b.bleed > 0) n.bleed++; if (b.leg > 0 || b.jaw > 0 || b.ribs > 0) n.bone++; }
    return n;
  };
  const club = count('clubtail'), horns = count('horned');
  assert.ok(club.bone > club.bleed * 5 && club.bone > 400, JSON.stringify(club)); assert.ok(horns.bleed > horns.bone * 3, JSON.stringify(horns));
  const s2 = stage({ costs: { loseWeapon: 1 } }), horn = put(s2, 'horned', 500, 500), rex = put(s2, 'tyrant', 600, 500), v = put(s2, 'runner', 520, 500), before = horn.strike, rexBefore = rex.strike;
  blow(s2, horn, v, 0.1); blow(s2, rex, v, 0.1);
  assert.equal(horn.lostWeapon, 1); assert.ok(Math.abs(horn.strike - before * s2.T.lostWeapon) < 1e-6); assert.equal(rex.lostWeapon, 0); assert.equal(rex.strike, rexBefore);
});
test('an infected wound is decided by immunity', () => {
  const dead = (immunity) => { const sim = stage(); let n = 0; for (let i = 0; i < 300; i++) { const a = put(sim, 'runner', 500, 500, 1, { genes: { immunity } }); a.wound = 0.3; a.herdN = 0; for (let d = 0; d < 40 && a.alive && a.wound > 0; d++) healthOf(sim, a); if (!a.alive) n++; } return n; };
  const weak = dead(0.05), strong = dead(0.9);
  assert.ok(weak > strong * 3 && weak > 60, `died of infection: weak immunity ${weak}, strong ${strong} of 300`);
});
test('sickness runs through a crowd and fizzles among animals spread out; survivors are immune for a while', () => {
  const ever = (gap) => {
    const sim = stage({ balance: { herds: false }, costs: { spark: 0 } }), [x, y] = landSpot(sim, 12), all = [];
    for (let i = 0; i < 49; i++) all.push(put(sim, 'runner', x + (i % 7 - 3) * gap, y + (Math.floor(i / 7) - 3) * gap, 1, { set: { water: 1 } }));
    for (const a of all) a.energy = a.eMax;
    sicken(sim, all[24]); run(sim, 40 * 4);
    return sim.lines[0].sickEver;
  };
  const crowd = ever(6), spread = ever(70);
  assert.ok(crowd > spread * 3 && crowd > 10, `caught it: crowded ${crowd}, spread out ${spread} of 49`);
  const sim = stage(), a = put(sim, 'runner', 500, 500); sicken(sim, a); assert.ok(a.slow < 1 && a.eatK < 1, 'the sick are slow and eat badly');
  for (let d = 0; d < 20 && a.sick > 0; d++) healthOf(sim, a);
  assert.equal(a.sick, 0); assert.equal(sicken(sim, a), false, 'immune after'); sim.tick = a.immuneUntil + 1; assert.equal(sicken(sim, a), true, 'but not for ever');
});
test('parasites build up on crowded ground, take a share of every meal, and immunity keeps them down', () => {
  const load = (crowd, immunity) => { const sim = stage(), a = put(sim, 'runner', 500, 500, 1, { genes: { immunity } }); for (let d = 0; d < 20; d++) { sim.world.dung[a.cell] += crowd; healthOf(sim, a); healthDay(sim); } return a.worms; };
  assert.ok(load(20, 0.3) > load(0, 0.3) * 2 && load(20, 0.3) > 0.4, `crowded ${load(20, 0.3).toFixed(2)}, alone ${load(0, 0.3).toFixed(2)}`);
  assert.ok(load(20, 0.9) < load(20, 0.1) * 0.5, 'immunity keeps them down');
  const fed = (worms) => { const s2 = stage(), [x2, y2] = landSpot(s2, 2), b = put(s2, 'runner', x2, y2, 1, { set: { water: 1, worms } }); b.energy = b.eMax * 0.3; const e0 = b.energy; run(s2, 12); return b.energy - e0; };
  assert.ok(fed(1) < fed(0) * 0.85, 'a full load takes its share of the meal');
  const sim = stage(), a = put(sim, 'runner', 500, 500); a.worms = 1; hold(sim, a); assert.ok(Math.abs(a.slow - (1 - sim.T.wormSlow)) < 1e-6, 'and slows its host');
});

// ---------------------------------------------------------------- scent trails ----
test('every animal leaves scent where it goes: hunters on one trail, the rest on the other; more from a big body and from the hurt', () => {
  const sim = stage(), [x, y] = landSpot(sim, 4), w = sim.world, run1 = put(sim, 'runner', x, y), horn = put(sim, 'horned', x + 200, y), rap = put(sim, 'raptor', x, y + 200);
  for (const a of [run1, horn, rap]) { a.energy = a.eMax; a.water = 1; a.tired = 0; }
  const cells = [run1, horn, rap].map((a) => a.cell); sim.step();
  assert.ok(w.scentPrey[cells[0]] > 0 && w.scentPrey[cells[1]] > w.scentPrey[cells[0]] * 2, 'the three-horn smells stronger than the runner');
  assert.ok(w.scentHunt[cells[2]] > 0 && w.scentPrey[cells[2]] === 0 && w.scentHunt[cells[0]] === 0, 'the raptor\'s scent is on the hunters\' trail only');
  const one = (hurt) => { const s2 = stage(), a = put(s2, 'runner', x, y); a.energy = a.eMax; a.water = 1; if (hurt) injure(s2, a, 'bleed', 0.2); const c = a.cell; s2.step(); return s2.world.scentPrey[c]; };
  assert.ok(one(true) > one(false) * 2, 'a bleeding animal leaves more');
});
test('a trail fades to half in the hours the table says, and faster in the rains', () => {
  const left = (rain) => { const sim = stage({ costs: { scentRain: rain, scentHalf: 8 } }), c = sim.world.cellAt(...landSpot(sim, 9)); sim.world.scentPrey[c] = 1; run(sim, 12); return sim.world.scentPrey[c]; };
  const dry = left(0), wet = left(1);
  assert.ok(Math.abs(dry - Math.pow(0.5, 12 / (8 / 24 * 40))) < 0.02, 'after 12 steps of a 13.3-step half-life: ' + dry.toFixed(3)); assert.ok(wet < dry * 0.75, 'rain: ' + wet.toFixed(3));
  const sim = stage(), c = sim.world.cellAt(...landSpot(sim, 9)); sim.world.scentPrey[c] = 1; run(sim, 40 * 3); assert.equal(sim.world.scentPrey[c], 0, 'gone within three days');
});
test('a hungry hunter with nothing in sight follows a trail to its fresher end; with the switch off it does not', () => {
  const nearest = (scent) => {
    const sim = stage({ balance: { scent } }), w = sim.world, [x, y] = landSpot(sim, 12), rap = put(sim, 'raptor', x, y); rap.energy = rap.eMax * 0.2; rap.water = 1; rap.tired = 0;
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), endX = (cx + 14.5) * CELL, endY = (cy + 0.5) * CELL; let best = 1e9;
    for (let i = 0; i < 80; i++) { for (let k = 0; k <= 14; k++) w.scentPrey[cy * w.W + cx + k] = 0.3 + 0.15 * k; rap.energy = rap.eMax * 0.2; rap.water = 1; rap.tired = 0; sim.step(); best = Math.min(best, Math.hypot(rap.x - endX, rap.y - endY)); }
    return best;
  };
  const on = nearest(true), off = nearest(false);
  assert.ok(on < 45, 'with trails it reaches the fresh end: ' + on.toFixed(0)); assert.ok(off > 120, 'without it does not: ' + off.toFixed(0));
});
test('a plant eater with a good nose grows wary on a hunter\'s trail (a poor nose does not), watches from farther, and feeds less', () => {
  const wary = (smell) => { const sim = stage(), [x, y] = landSpot(sim, 3), a = put(sim, 'runner', x, y, 1, { genes: { smell } }); a.energy = a.eMax * 0.5; a.water = 1; sim.world.scentHunt[a.cell] = 0.5; sim.step(); sim.step(); return a.wary > sim.tick; };
  assert.equal(wary(0.9), true); assert.equal(wary(0.02), false);
  const fed = (reek) => { const sim = stage(), [x, y] = landSpot(sim, 3), a = put(sim, 'runner', x, y, 1, { genes: { smell: 0.9 }, set: { water: 1 } }); a.energy = a.eMax * 0.3; a.tired = 0; const e0 = a.energy;
    for (let i = 0; i < 12; i++) { if (reek) for (let c = 0; c < sim.world.N; c++) sim.world.scentHunt[c] = 0.5; sim.step(); } return a.energy - e0; };
  assert.ok(fed(true) < fed(false) * 0.95, `on a hunter's trail it gained ${fed(true).toFixed(1)}, off it ${fed(false).toFixed(1)}`);
});

// ---------------------------------------------------------------- new species ----
// (a species in two groups: `n` animals around each of two gene sets, placed where the scene says)
function twoHerds(sim, n, shift, placeA, placeB, tight = 0.012) {
  const rng = makeRng(5), base = genesOf(SPECIES[0]), other = Float32Array.from(base, (v, i) => Math.max(0, Math.min(1, v + shift(i))));
  for (let i = 0; i < n * 2; i++) { const b = i < n ? base : other, g = Float32Array.from(b, (v) => Math.max(0, Math.min(1, v + rng.gauss() * tight))), [x, y] = (i < n ? placeA : placeB)(rng); const a = put(sim, 'runner', x, y); a.g = g; }
  return sim.animals;
}
const riverLand = () => stage({ world: { river: true, fords: 0, lakes: 0 } });
const westAt = (rng) => [300 + rng.next() * 200, 500 + rng.next() * 200], eastAt = (rng) => [1500 + rng.next() * 200, 500 + rng.next() * 200];
test('two groups kept apart by the river, past the gene gap, count as two species; the new one is named for what sets it apart', () => {
  const sim = riverLand(), M = twoHerds(sim, 30, (i) => (i === G.light ? 0.5 : 0.07), westAt, eastAt);
  assert.ok(M.every((a) => a.bank === (a.x < 900 ? 0 : 1)), 'the two herds are on the two banks');
  const hit = findSplit(M, 0.06, 12); assert.ok(hit); assert.equal(hit.why, 'kept apart by the river'); assert.ok(hit.gap > 0.06);
  yearly(sim);
  assert.equal(sim.lines.length, 2); assert.equal(sim.lines[1].parent, 0); assert.equal(sim.lines[1].name, 'Pale runner');
  assert.equal(sim.animals.filter((a) => a.lin === 1).length, 30); assert.ok(sim.animals.filter((a) => a.lin === 1).every((a) => a.bank === 1), 'the pale ones are the new species');
  assert.ok(sim.events.some((e) => /new species/.test(e.text)));
  yearly(sim); assert.equal(sim.lines.length, 2, 'and it is not split again');
});
test('no new species from one crowd, from groups too small, below the gene gap, or from a clump nothing keeps apart', () => {
  let sim = riverLand(), M = twoHerds(sim, 30, () => 0, westAt, eastAt, 0.04);
  assert.equal(findSplit(M, 0.06, 12), null, 'one spread-out crowd on both banks');
  sim = riverLand(); M = twoHerds(sim, 8, () => 0.1, westAt, eastAt);
  assert.equal(findSplit(M, 0.06, 12), null, 'groups of 8 are too small');
  sim = riverLand(); M = twoHerds(sim, 30, () => 0.03, westAt, eastAt);
  assert.equal(findSplit(M, 0.06, 12), null, 'a gap of 0.03 is under the set 0.06'); assert.ok(findSplit(M, 0.02, 12), 'but over a set 0.02');
  sim = riverLand(); M = twoHerds(sim, 30, () => 0.1, westAt, westAt);
  assert.equal(findSplit(M, 0.06, 12), null, 'two clumps in one herd: nothing keeps them apart');
});
test('distance keeps groups apart, and so does one of them going over to the night', () => {
  let sim = riverLand(), M = twoHerds(sim, 30, () => 0.1, (r) => [200 + r.next() * 100, 150 + r.next() * 100], (r) => [200 + r.next() * 100, 1000 + r.next() * 100]);
  assert.equal(findSplit(M, 0.06, 12).why, 'living far apart');
  sim = riverLand(); M = twoHerds(sim, 30, (i) => (i === G.nightSight ? 0.5 : i === G.daySight ? -0.4 : 0.03), westAt, westAt);
  assert.equal(findSplit(M, 0.06, 12).why, 'one by day, one by night');
});
test('the yearly look records every species\' average and spread for each gene', () => {
  const sim = makeSim({ seed: 4, world: { w: 96 } }), t = sim.hist.traits;
  assert.equal(sim.hist.years, 1); assert.equal(t.length, 6); assert.equal(t[0].rows[0].length, NG * 2);
  assert.ok(Math.abs(t[0].rows[0][G.speed] - SPECIES[0].g[G.speed]) < 0.01, 'the runners\' average speed gene is their species\''); assert.ok(t[0].rows[0][NG + G.speed] > 0.005 && t[0].rows[0][NG + G.speed] < 0.03, 'with the starting spread');
});

// ---------------------------------------------------------------- the whole run ----
// (everything a run is, boiled down to one number)
export function fingerprint(sim) {
  let h = 2166136261 >>> 0;
  const mix = (v) => { h ^= (Math.round(v * 1000) | 0); h = Math.imul(h, 16777619) >>> 0; };
  mix(sim.tick); for (const l of sim.world.amt) for (let c = 0; c < l.length; c += 7) mix(l[c]);
  for (const a of sim.animals) { mix(a.x); mix(a.y); mix(a.energy || 0); mix(a.id || 0); }
  mix(sim.rng.state);
  return h;
}
// ---------------------------------------------------------------- a mother goes back to her young ----
test('a mother with food to give goes back to a hatchling out of her reach, and it is fed; with nothing to give she does not', () => {
  const scene = (milk) => { const sim = stage(), [x, y] = landSpot(sim, 9), mum = put(sim, 'tyrant', x, y, 1), kid = put(sim, 'tyrant', x + 170, y, 0.02);
    mum.energy = mum.eMax * 0.95; mum.water = 1; mum.tired = 0; kid.momRef = mum; mum.dependents = 1; kid.energy = kid.eMax * 0.3; kid.water = 1; kid.tired = 1.25; kid.state = 5;   // (the hatchling asleep where she left it)
    mum.milk = milk ? kid.eMax * 2 : 0; sim.tick = 12; const e0 = kid.energy, d0 = dist(mum, kid); let went = false;
    for (let i = 0; i < 40; i++) { sim.step(); if (kid.tired < 1) kid.tired = 1.2; if (mum.why === 30) went = true; }
    return { went, closer: d0 - dist(mum, kid), gained: (kid.energy - e0) / kid.eMax }; };
  const fed = scene(true), empty = scene(false);
  assert.ok(fed.went && fed.closer > 100, 'she went back to it: ' + fed.closer.toFixed(0) + ' units closer');
  assert.ok(fed.gained > 0.2, 'and it was fed: ' + fed.gained.toFixed(2));
  assert.ok(!empty.went, 'with nothing to give she had no reason to');
  assert.ok(empty.gained <= 0, 'and the hatchling got nothing');
});

// ---------------------------------------------------------------- hunters lie up ----
test('a hungry hunter that has lain down sleeps until it is rested, and so gets up fit to hunt; without the rule hunger gets it up too tired to hunt', () => {
  const rise = (costs) => { const sim = stage({ costs: costs || {} }), [x, y] = landSpot(sim, 9), a = put(sim, 'tyrant', x, y, 1, { set: { tired: 1.0, state: 5 } }); a.energy = a.eMax * 0.2; a.water = 1;
    sim.tick = 12;   // (broad day: it is not its dark hours that keep it down)
    const n = run(sim, 40, () => a.state !== 5); return { steps: n, tired: a.tired }; };
  const rested = rise({ hungerHunt: 0 }), early = rise({ restedToRise: 1.3, hungerHunt: 0 }), driven = rise({ hungerHunt: 1 });
  assert.ok(rested.tired <= 0.15, 'it got up rested: ' + rested.tired.toFixed(2));
  assert.ok(driven.tired > rested.tired && driven.tired < 0.85, 'with hunger driving the hunt a starving one gets up sooner, still fit to hunt: ' + driven.tired.toFixed(2));
  assert.ok(early.tired > rested.tired + 0.3, 'without the rule hunger got it up still tired: ' + early.tired.toFixed(2));
  assert.ok(rested.steps > early.steps + 3, 'the rest it needed took longer');
});

// ---------------------------------------------------------------- a carcass must repay the walk ----
test('a hungry big hunter sets out for a big carcass a long way off but not for a scrap; under the old rule it walked to the scrap', () => {
  const trip = (kg, costs) => { const sim = stage({ costs: costs || {} }), [x, y] = landSpot(sim, 9), a = put(sim, 'tyrant', x, y, 1); a.energy = a.eMax * 0.4; a.water = 1; a.tired = 0; sim.tick = 12;
    sim.carcasses.push({ x: x + 260, y, bank: a.bank, meat: kg, kg0: kg, lin: 0, k: 0, born: sim.tick, sick: false, len: 3, by: -1, open: true });
    let went = false; for (let i = 0; i < 12; i++) { sim.step(); if (a.food !== null && a.food.meat !== undefined) went = true; } return went; };
  assert.ok(trip(900), 'a big carcass 260 units off is worth the walk');
  assert.ok(!trip(25), 'a 25 kg scrap that far off is not');
  assert.ok(trip(25, { carcassRepay: 0 }), 'under the old rule it set out for the scrap');
});

// ---------------------------------------------------------------- a wide berth ----
// (a young hunter on its way to a carcass, and a three-horn calf more than twice its weight asleep right on its path)
function pastTheCalf(costs, genes) {
  const sim = stage({ costs: costs || {} }), [x, y] = landSpot(sim, 9);
  const calf = put(sim, 'horned', x + 60, y + 4, 0.5, { set: { tired: 1.25, state: 5 } }), young = put(sim, 'tyrant', x, y, 0.24, genes ? { genes } : undefined);
  calf.energy = calf.eMax; calf.water = 1; young.energy = young.eMax * 0.35; young.water = 1;
  sim.carcasses.push({ x: x + 120, y, bank: young.bank, meat: 900, kg0: 900, lin: 0, k: 0, born: sim.tick, sick: false, len: 5, by: young.lin, open: true });
  let nearest = 1e9, struck = false;
  for (let i = 0; i < 60 && young.alive; i++) { sim.step(); calf.energy = calf.eMax; calf.water = 1; if (calf.tired < 1) calf.tired = 1.2; const d = dist(young, calf); if (d < nearest) nearest = d; if (young.hitBy === calf) struck = true; }
  return { nearest, struck, alive: young.alive, fed: young.energy / young.eMax, calfKg: calf.m, youngKg: young.m };
}
test('a young hunter walks round an armed calf that would get the better of it; with no berth it brushes past its horns', () => {
  const wide = pastTheCalf(), none = pastTheCalf({ berth: 0 });
  assert.ok(wide.calfKg > 2 * wide.youngKg, 'the calf is more than twice its weight');
  assert.ok(none.nearest < 6, 'with no berth it passes within a body\'s length: ' + none.nearest.toFixed(0));
  assert.ok(wide.nearest > none.nearest + 5, `with the berth it swings wide: ${wide.nearest.toFixed(0)} against ${none.nearest.toFixed(0)}`);
  assert.ok(!wide.struck && wide.alive && wide.fed > 0.5, 'and still reaches the carcass: ' + wide.fed.toFixed(2));
});
test('how wide a berth is inherited: the cautious keep farther off than the bold', () => {
  const timid = pastTheCalf(null, { caution: 0.9, boldness: 0.1 }), bold = pastTheCalf(null, { caution: 0.05, boldness: 0.95 });
  assert.ok(timid.nearest > bold.nearest + 10, `nearest to the calf: the cautious one ${timid.nearest.toFixed(0)}, the bold one ${bold.nearest.toFixed(0)}`);
  assert.ok(timid.nearest < 80, 'but no animal keeps farther than the old rule\'s 50 units or so: ' + timid.nearest.toFixed(0));
});

// ---------------------------------------------------------------- water from food ----
test('water from food, the rule: lush plants cover all of a body\'s water, parched grass little, dry-season leaves more, meat about two thirds', () => {
  const T = tableWith({}), share = (wet) => C.waterFromFood(wet, T);
  assert.equal(share(C.leafWater(1, T)), 1, 'in the rains the plants carry all the water a body needs');
  assert.ok(share(C.leafWater(0, T)) < 0.1, 'grass as dry as hay carries next to none: ' + share(C.leafWater(0, T)).toFixed(2));
  assert.ok(share(C.browseWater(0, T)) > 3 * share(C.leafWater(0, T)), 'the leaves of shrubs and trees hold their water better');
  const meat = share(T.meatWater); assert.ok(meat > 0.6 && meat < 0.8, 'meat: ' + meat.toFixed(2));
  for (let w = 0; w < 1; w += 0.1) assert.ok(share(C.leafWater(w + 0.1, T)) >= share(C.leafWater(w, T)), 'wetter season, wetter plants');
  // the numbers come from the cost table: a body that needs more water for its food gets a smaller share of it from the food
  assert.ok(Math.abs(C.waterFromFood(T.meatWater, tableWith({ waterPerFood: 6 })) - meat / 2) < 1e-9);
  assert.equal(C.waterFromFood(0.5, tableWith({ waterPerFood: 1 })), 1);
});
test('an animal grazing lush plants does not run dry, and lives where there is no water to drink; with the rule off it dries out', () => {
  const graze = (on) => { const sim = stage({ world: { lakes: 0 }, balance: { wetFood: on } }), a = put(sim, 'runner', 900, 600, 1, { set: { water: 0.6 } }); a.energy = a.eMax * 0.3; run(sim, 40 * 12, () => !a.alive); return a; };
  const on = graze(true), off = graze(false);
  assert.ok(on.alive && on.water > 0.5, 'on lush plants it keeps its water: ' + on.water.toFixed(2));
  assert.ok(!off.alive && CAUSES[off.cause] === 'thirst', 'with no water in its food it dies of thirst');
});
test('in a drought the low plants are parched: the grazer loses most of the water it would lose with none in its food, and must drink again', () => {
  // (a year that is all dry season: the lab's seasons at full strength, held at the driest day)
  const dry = (on, costs) => { const sim = stage({ world: { lakes: 0, seasons: 1 }, balance: { wetFood: on }, costs: costs || {} }); sim.tick = TPY / 2; const a = put(sim, 'runner', 900, 600, 1, { set: { water: 1 } }); a.energy = a.eMax * 0.85;   // (fed: it eats little more than it burns)
    for (let i = 0; i < 80; i++) { sim.step(); sim.tick = TPY / 2 + (i % 8); } return 1 - a.water; };
  const lostOn = dry(true), lostOff = dry(false);
  assert.ok(lostOn > 0.6 * lostOff && lostOn < lostOff, `water lost in two dry days: ${lostOn.toFixed(3)} with the rule, ${lostOff.toFixed(3)} without`);
  // wetter dry-season plants (the cost table's number) and it loses less
  const wetter = dry(true, { dryLeaf: 0.7 }); assert.ok(wetter < lostOn * 0.9, `the number in the cost table is what decides it: ${wetter.toFixed(3)} against ${lostOn.toFixed(3)}`);
});
test('a hunter takes in water with its meat, and passes it on with the food it gives its young', () => {
  const eat = (on) => { const sim = stage({ balance: { wetFood: on } }), [x, y] = landSpot(sim, 9), a = put(sim, 'tyrant', x, y, 1, { set: { water: 0.4 } }); a.energy = a.eMax * 0.2;
    sim.carcasses.push({ x: x + 6, y, bank: a.bank, meat: 3000, kg0: 3000, lin: 0, k: 0, born: sim.tick, sick: false, len: 6, by: a.lin, open: true });
    let peak = a.water; for (let i = 0; i < 30; i++) { sim.step(); if (a.water > peak) peak = a.water; } return { peak, fed: a.energy / a.eMax }; };
  const on = eat(true), off = eat(false);
  assert.ok(on.fed > 0.5 && off.fed > 0.5, 'it fed');
  assert.ok(on.peak > 0.6, 'the meal watered it: ' + on.peak.toFixed(2)); assert.ok(off.peak <= 0.4 + 1e-9, 'with the rule off, no water from the meat');
  // the young at her side
  const young = (on) => { const sim = stage({ balance: { wetFood: on } }), [x, y] = landSpot(sim, 9), mum = put(sim, 'tyrant', x, y, 1), kid = put(sim, 'tyrant', x + 8, y, 0.02, { set: { water: 0.4 } });
    kid.momRef = mum; mum.dependents = 1; kid.energy = kid.eMax * 0.2; mum.milk = kid.eMax; let peak = kid.water; for (let i = 0; i < 6; i++) { sim.step(); if (kid.water > peak) peak = kid.water; } return peak; };
  assert.ok(young(true) > 0.45, 'water came with the food she passed on: ' + young(true).toFixed(2)); assert.ok(young(false) <= 0.4 + 1e-9);
});
// ---------------------------------------------------------------- roaming, and herds led by roamers ----
// (thin ground all round, fuller ground beyond it; the animal remembers the fuller ground)
function thinGround(sim, a, thin, full, at, r2 = 6.5) {
  const w = sim.world, c0 = at == null ? a.cell : at, cx = c0 % w.W, cy = (c0 / w.W) | 0;
  for (let dy = -30; dy <= 30; dy++) for (let dx = -30; dx <= 30; dx++) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue; const c = ny * w.W + nx; for (let l = 0; l < 3; l++) w.amt[l][c] = l === 0 ? (dx * dx + dy * dy <= r2 ? thin : full) : 0; }
  return a.eff[0] * full / (full + sim.T.halfFood);   // (what the fuller ground is worth to it: the best feeding it remembers)
}
test('roaming: a roamer leaves thinning ground a stayer hangs on to, and pays for it in walking', () => {
  const one = (roaming) => { const sim = stage({ world: { growth: 0 } }), [x, y] = landSpot(sim, 9), a = put(sim, 'runner', x, y, 1, { genes: { roaming } }); a.energy = a.eMax * 0.5; a.water = 1; a.tired = 0; sim.tick = 12;
    const c0 = a.cell; a.memFv = thinGround(sim, a, 50, 120); a.memFt = sim.tick; a.memFx = x; a.memFy = y; let walked = 0;
    let far = 0; for (let i = 0; i < 30; i++) { sim.step(); thinGround(sim, a, 50, 120, c0); walked += a.v; far = Math.max(far, dist(a, { x, y }) / CELL); } return { far, walked }; };   // (the ground is put back each step: only its own nature decides)
  const roamer = one(1), stayer = one(0), middling = one(0.5);
  assert.ok(roamer.far > 1.4, 'the roamer went for the fuller ground: ' + roamer.far.toFixed(1) + ' cells');
  assert.ok(stayer.far < 1 && middling.far < 1, `the stayer and the middling one fed where they were: ${stayer.far.toFixed(1)}, ${middling.far.toFixed(1)}`);
  assert.ok(roamer.walked > stayer.walked * 2 + 10, `and the roamer walked for it: ${roamer.walked.toFixed(0)} against ${stayer.walked.toFixed(0)}`);
});
test('a herd is led: when an old roamer sets off, herd mates on thinning ground follow it by their Herding, and the ones with none stay', () => {
  const sim = stage({ world: { growth: 0 } }), [x, y] = landSpot(sim, 9);
  const old = put(sim, 'runner', x, y, 1, { genes: { roaming: 1, memory: 1, daySight: 0.9, smell: 0.9 } }), c0 = old.cell; old.born = sim.tick - Math.round(old.lifeSteps * 0.6);
  const herd = [], loners = [];
  for (let i = 0; i < 6; i++) herd.push(put(sim, 'runner', x + 14 * Math.cos(i), y + 14 * Math.sin(i), 1, { genes: { roaming: 0, herding: 1 } }));
  for (let i = 0; i < 6; i++) loners.push(put(sim, 'runner', x + 22 * Math.cos(i + 0.5), y + 22 * Math.sin(i + 0.5), 1, { genes: { roaming: 0, herding: 0 } }));
  sim.tick = 12;
  for (const a of [old, ...herd, ...loners]) { a.energy = a.eMax * 0.5; a.water = 1; a.tired = 0; a.memFv = thinGround(sim, old, 50, 120, c0, 12.5) / old.eff[0] * a.eff[0]; a.memFt = sim.tick; a.memFx = a.x; a.memFy = a.y; a.thinkAt = sim.tick + (a === old ? 0 : 3); }
  const most = new Map(), from = new Map(), far = (a) => most.get(a) || 0, k = kindIndex('runner'); for (const a of [old, ...herd, ...loners]) from.set(a, { x: a.x, y: a.y });
  for (let i = 0; i < 36; i++) { sim.step(); thinGround(sim, old, 50, 120, c0, 12.5); for (const a of [old, ...herd, ...loners]) most.set(a, Math.max(far(a), dist(a, from.get(a)) / CELL)); }   // (how far each got from where it began)
  assert.ok(far(old) > 2.4, 'the old roamer set off for ground beyond the thin: ' + far(old).toFixed(1) + ' cells');
  assert.ok(herd.filter((a) => far(a) > 1.2).length >= 4, 'most of the herd went with it: ' + herd.map((a) => far(a).toFixed(1)).join(' '));
  assert.ok(loners.filter((a) => far(a) > 1.2).length <= 1, 'those with no herd instinct stayed: ' + loners.map((a) => far(a).toFixed(1)).join(' '));
  assert.ok(sim.tally[k].follows >= 4 && sim.tally[k].setOffs >= 1, `the log counted it: ${sim.tally[k].setOffs} set off, ${sim.tally[k].follows} followed`);
});

// ---------------------------------------------------------------- the run log ----
test('the run log has one row a year for each starting kind, every column explained, and its counts agree with the run', () => {
  const sim = makeSim({ seed: 21, world: { w: 96 } }), kinds = sim.lines.length, years = 3;
  for (let i = 0; i < years * TPY; i++) sim.step();
  const { cols, rows } = sim.log, col = (name) => cols.findIndex((c) => c[0] === name);
  assert.equal(rows.length, years * kinds, 'a row a year for each kind');
  for (const r of rows) assert.equal(r.length, cols.length, 'a value for every column');
  for (const c of cols) assert.ok(c[1] && c[1].length > 15, 'column ' + c[0] + ' says what it is in words');
  assert.deepEqual(cols.map((c) => c[0]), logColumns(sim.log.kinds).map((c) => c[0]));
  // the last year's head count is the animals alive now, kind by kind
  for (const r of rows.slice(-kinds)) { const k = kindIndex(r[1]); assert.equal(r[col('n')], sim.animals.filter((a) => a.k === k).length, r[1] + ' counted'); assert.equal(r[col('young')] + r[col('grown')] + r[col('old')], r[col('n')]); }
  // every death and every hatchling in the run is in the log once
  const died = cols.map((c, i) => (c[0].startsWith('died_') ? i : -1)).filter((i) => i >= 0); assert.equal(died.length, 27);
  for (const ln of sim.lines.filter((l) => l.parent < 0)) {
    const mine = rows.filter((r) => r[1] === SPECIES[ln.k].id), all = sim.lines.filter((l) => l.k === ln.k);
    assert.equal(mine.reduce((s, r) => s + died.reduce((t, i) => t + r[i], 0), 0), all.reduce((s, l) => s + l.deaths.reduce((t, v) => t + v, 0), 0), ln.name + ': deaths');
    assert.equal(mine.reduce((s, r) => s + r[col('hatched')], 0), all.reduce((s, l) => s + l.hatched, 0), ln.name + ': hatched');
  }
  // the genes' averages are real averages
  const k = kindIndex('raptor'), R = sim.animals.filter((a) => a.k === k), last = rows.slice(-kinds).find((r) => r[1] === 'raptor');
  if (R.length) assert.ok(Math.abs(last[col('avg_boldness')] - R.reduce((s, a) => s + a.g[G.boldness], 0) / R.length) < 0.001);
  // as text: the explanations first, each behind a #, then the header, then the rows
  const text = logCsv(cols, rows, 'A test.').trim().split('\n'), body = text.filter((l) => !l.startsWith('#'));
  assert.equal(body.length, rows.length + 1); assert.equal(body[0].split(',').length, cols.length); assert.ok(text.filter((l) => l.startsWith('# ')).length >= cols.length);
});
test('the run log\'s hunts add up: each hunt begun ends in one of five ways, and a hungry hunter\'s time is shared out whole', () => {
  const sim = makeSim({ seed: 22, world: { w: 96 } });
  for (let i = 0; i < 4 * TPY; i++) sim.step();
  const { cols, rows } = sim.log, col = (name) => cols.findIndex((c) => c[0] === name);
  for (const id of ['raptor', 'tyrant']) {
    const mine = rows.filter((r) => r[1] === id), sum = (name) => mine.reduce((s, r) => s + r[col(name)], 0);
    const hunts = sum('hunts'), ends = sum('hunts_kill') + sum('hunts_out_of_breath') + sum('hunts_prey_got_away') + sum('hunts_hurt_or_driven_off') + sum('hunts_broke_off');
    assert.ok(hunts > 0, id + ' hunted');
    const still = sim.animals.filter((a) => a.k === kindIndex(id) && (a.state === STALK || a.state === CHASE)).length;
    assert.ok(Math.abs(hunts - ends - still) <= Math.max(3, hunts * 0.03), `${id}: ${hunts} hunts begun, ${ends} ended, ${still} still going`);
    assert.ok(sum('hunts_kill') > 0, id + ' made kills');
    for (const r of mine) { const t = ['too_tired', 'no_prey', 'not_worth_risk', 'to_carcass', 'hunting', 'other_need'].reduce((s, h) => s + r[col('hungry_' + h)], 0); assert.ok(t === 0 || Math.abs(t - 1) < 0.01, 'the shares of a hungry hunter\'s time add to one: ' + t); }
  }
});

test('the same seed gives the same run, a different seed a different one', () => {
  const run = (seed) => { const s = makeSim({ seed, world: { w: 96 } }); for (let i = 0; i < 400; i++) s.step(); return fingerprint(s); };
  assert.equal(run(11), run(11));
  assert.notEqual(run(11), run(12));
});

// ---------------------------------------------------------------- round four: the ground is held by males ----
const day = (sim) => run(sim, TPD);
test('a grown male with Territory holds a ground on free land; a male whose spot lies in another\'s ground holds none; females and low-Territory males hold none', () => {
  const sim = stage(), [x, y] = landSpot(sim, 9);
  const A = put(sim, 'tyrant', x, y, 1, { set: { sex: 0 } }), B = put(sim, 'tyrant', x + 200, y, 1, { set: { sex: 0 } }), F = put(sim, 'tyrant', x - 100, y, 1, { set: { sex: 1 } }), R = put(sim, 'runner', x, y + 60, 1, { set: { sex: 0 } });
  for (const a of [A, B, F, R]) { a.energy = a.eMax; a.water = 1; }
  B.thinkAt = 1e9; B.state = 5; A.day = 0; B.day = 5; day(sim);   // (A looks first; B stays put)
  assert.ok(A.ground !== null && Math.abs(A.ground.r - 900 * A.g[G.territory]) < 1e-6, 'A holds a ground as wide as his Territory: ' + (A.ground && A.ground.r.toFixed(0)));
  assert.equal(B.ground, null, 'B stands in A\'s ground and holds none'); assert.equal(B.landless, true);
  assert.equal(F.ground, null, 'a female holds no ground'); assert.equal(R.ground, null, 'a runner (Territory 0.05) holds no ground');
  const off = stage({ costs: { groundSize: 0 } }), C = put(off, 'tyrant', x, y, 1, { set: { sex: 0 } }); C.energy = C.eMax; C.water = 1; day(off);
  assert.equal(C.ground, null, 'with the rule off nobody holds ground');
});
test('a holder drives a grown male of his kind off his ground; a female on it he leaves be', () => {
  const sim = stage(), [x, y] = landSpot(sim, 9);
  const A = put(sim, 'tyrant', x, y, 1, { set: { sex: 0 }, genes: { territory: 0.35 } }); A.energy = A.eMax; A.water = 1; A.tired = 0; day(sim); assert.ok(A.ground);   // (a ground small enough to be driven off it on this small map)
  run(sim, 12); A.x = x; A.y = y; A.state = 0; A.tired = 0; A.thinkAt = sim.tick;   // (broad day, and he is awake)
  const B = put(sim, 'tyrant', x + 70, y, 1, { set: { sex: 0 } }); B.energy = B.eMax; B.water = 1; B.tired = 0; B.homeX = x + 70; B.homeY = y;
  let rival = false; run(sim, 60, () => { if (A.target === B && A.why === 19) rival = true; return B.state === 6 && B.why === 20; });
  assert.ok(rival, 'A went for the intruder');
  const holder = A.ground !== null ? A : B, loser = holder === A ? B : A;
  assert.ok(Math.hypot(loser.homeX - holder.ground.x, loser.homeY - holder.ground.y) > holder.ground.r, 'the loser makes its home off the ground (and if the intruder won, the ground is his)');
  // (a female stands in the same place: nobody drives her off)
  const sim2 = stage(), M = put(sim2, 'tyrant', x, y, 1, { set: { sex: 0 } }); M.energy = M.eMax; M.water = 1; day(sim2);
  run(sim2, 12); M.x = x; M.y = y; M.state = 0; M.tired = 0; M.thinkAt = sim2.tick;
  const F = put(sim2, 'tyrant', x + 70, y, 1, { set: { sex: 1 } }); F.energy = F.eMax; F.water = 1; F.homeX = x + 600; let chased = false; run(sim2, 60, () => { if (M.target === F) chased = true; return false; });
  assert.ok(!chased, 'a female on his ground is not driven off');
});
test('a female nests in the ground of the male she mated with, and is no longer kept from nesting by another nest of her kind nearby (with the rule off she is)', () => {
  const scene = (costs) => { const sim = stage({ costs }), [x, y] = landSpot(sim, 9);
    const M = put(sim, 'tyrant', x, y, 1, { set: { sex: 0 } }), F = put(sim, 'tyrant', x + 60, y, 1, { set: { sex: 1 } }); M.energy = M.eMax; F.energy = F.eMax; M.water = F.water = 1; M.tired = F.tired = 0;
    day(sim); F.lastBred = -1e9; M.energy = M.eMax; F.energy = F.eMax; M.water = F.water = 1; M.tired = F.tired = 0; M.x = x; M.y = y; F.x = x + 60; F.y = y;   // (a day for him to take his ground; then she is ready)
    sim.nests.push({ x: x + 90, y, cell: F.cell, bank: F.bank, lin: F.lin, k: F.k, n: 3, each: 5, momG: F.g, dadG: M.g, mom: null, momId: 0, dadId: 0, laid: sim.tick, hatchAt: 1e9, gen: 1, alive: true });
    run(sim, TPD * 2, () => F.gravid > 0); return { F, M }; };
  const on = scene({}), off = scene({ groundSize: 0 });
  assert.ok(on.F.gravid > 0, 'with the males holding ground she mated beside another nest'); assert.ok(on.F.grp !== null && on.F.grp === on.M.ground, 'and settled in his ground');
  assert.equal(off.F.gravid, 0, 'under the old rule the nest nearby kept her from it');
});

// ---------------------------------------------------------------- round four: family groups ----
// (a mother living in a male's ground, and her young one just past the end of her care)
function familyScene(costs, kidGrow = 0.35, kidSex = 0) {
  const sim = stage({ costs: costs || {} }), [x, y] = landSpot(sim, 9);
  const M = put(sim, 'tyrant', x - 200, y, 1, { set: { sex: 0 } }), mum = put(sim, 'tyrant', x, y, 1, { set: { sex: 1 } });
  for (const a of [M, mum]) { a.energy = a.eMax; a.water = 1; a.tired = 0; }
  day(sim); mum.grp = M.ground; assert.ok(M.ground, 'he holds a ground');
  const kid = put(sim, 'tyrant', x + 10, y, kidGrow, { set: { sex: kidSex } }); kid.momRef = mum; mum.dependents = 1; kid.grp = M.ground; kid.energy = kid.eMax * 0.9; kid.water = 1; kid.tired = 0;
  kid.born = sim.tick - Math.round(mum.careSteps) - 2;   // (her care has just ended)
  return { sim, x, y, M, mum, kid };
}
test('family groups: once her care ends, a young hunter of a female living in a male\'s ground stays with her and feeds at her kill; with the rule off it is on its own', () => {
  const go = (costs) => { const { sim, x, y, mum, kid } = familyScene(costs); run(sim, 12);
    const stays = kid.famRef === mum && kid.momRef === null;
    // (she walks off to a carcass of her group's kill 300 units away; the young one goes with her and eats there)
    sim.carcasses.push({ x: x + 300, y, bank: mum.bank, meat: 2500, kg0: 2500, lin: mum.lin, k: mum.k, born: sim.tick, sick: false, len: 6, by: mum.lin, open: true });
    mum.energy = mum.eMax * 0.4; kid.energy = kid.eMax * 0.5; const e0 = kid.energy;
    run(sim, 160, () => { mum.water = kid.water = 1; return false; });
    return { stays, near: dist(kid, { x: x + 300, y }), fed: (kid.energy - e0) / kid.eMax, own: sim.tally[kid.k].yFood.reduce((s, v) => s + v, 0) }; };
  const on = go(), off = go({ familyYoung: 0 });
  assert.ok(on.stays, 'with the rule it stays with its mother after her care ends'); assert.ok(!off.stays, 'without it, it is on its own');
  assert.ok(on.near < 40 && on.fed > 0, `it went with her to the kill and fed there: ${on.near.toFixed(0)} units off, fed ${on.fed.toFixed(2)}`);
});
test('family groups: nearly grown, a young male leaves to find ground of his own; a young female stays in the group', () => {
  const son = familyScene({}, 0.79, 0), daughter = familyScene({}, 0.79, 1);
  for (const f of [son, daughter]) { run(f.sim, 12); f.kid.grow = 0.81; f.kid.thinkAt = f.sim.tick; run(f.sim, 6); }
  assert.equal(son.kid.grp, null, 'the son has left the group'); assert.equal(son.kid.why, 18, 'and is setting out to find ground of his own');
  assert.ok(Math.hypot(son.kid.homeX - son.M.ground.x, son.kid.homeY - son.M.ground.y) > 100, 'his new home is away from the group');
  assert.equal(daughter.kid.grp, daughter.M.ground, 'the daughter stays in the group');
});
test('two grown males without ground pair up when they meet, and one joins the other\'s hunt; with the rule off they stay alone', () => {
  const pair = (costs) => { const sim = stage({ costs: costs || {} }), [x, y] = landSpot(sim, 9);
    const A = put(sim, 'tyrant', x, y, 1, { set: { sex: 0, landless: true } }), B = put(sim, 'tyrant', x + 60, y, 1, { set: { sex: 0, landless: true } });
    for (const a of [A, B]) { a.energy = a.eMax * 0.5; a.water = 1; a.tired = 0; }
    sim.tick = 12; run(sim, 8); const paired = A.partner === B && B.partner === A;
    const prey = put(sim, 'horned', A.x + 80, A.y + 40, 0.7); prey.energy = prey.eMax; A.energy = A.eMax * 0.2; A.wind = B.wind = 1; A.thinkAt = sim.tick; B.thinkAt = sim.tick + 30;
    let joined = false; run(sim, 30, () => { if (A.target === prey && B.target === prey && (B.state === STALK || B.state === CHASE)) joined = true; return joined; });
    return { paired, joined }; };
  const on = pair(), off = pair({ pairUp: 0 });
  assert.ok(on.paired, 'they paired'); assert.ok(on.joined, 'and hunt together');
  assert.ok(!off.paired && !off.joined, 'with the rule off they did neither');
});

// ---------------------------------------------------------------- round four: males contest by strength ----
// (a holder at home, and a grown male of his kind walking onto his ground; `tweak` changes the intruder)
function contestScene(costs, intruder = {}, holder = {}) {
  const sim = stage({ costs: costs || {} }), [x, y] = landSpot(sim, 9);
  const A = put(sim, 'tyrant', x, y, 1, { set: { sex: 0 }, genes: { territory: 0.35, ...holder } }); A.energy = A.eMax; A.water = 1; A.tired = 0; day(sim); run(sim, 12);
  A.x = x; A.y = y; A.state = 0; A.tired = 0; A.energy = A.eMax; A.water = 1; A.thinkAt = sim.tick;
  const B = put(sim, 'tyrant', x + 70, y, 1, { set: { sex: 0 }, genes: intruder }); B.energy = B.eMax; B.water = 1; B.tired = 0; B.homeX = x + 70; B.homeY = y;
  const h0 = [A.health, B.health]; let showed = false, fought = false;
  run(sim, 80, () => { if (A.state === 20) showed = true; if (A.state === 21) fought = true; return (A.state === 6 && A.why === 20) || (B.state === 6 && B.why === 20) || !A.alive || !B.alive; });
  const Y = sim.tally[A.k];
  return { A, B, showed, fought, shown: Y.contestsShown, blows: Y.contestsFought, hurt: [h0[0] - A.health, h0[1] - B.health], scars: A.scars + B.scars, loser: B.state === 6 || !B.alive ? B : A };
}
test('contests: a plainly weaker male gives way at the show without a blow; two well matched males fight, with injuries from their own weapon', () => {
  const plain = contestScene({}, { attack: 0.15, size: 0.66 }), matched = contestScene({}, {}, {});
  assert.ok(plain.showed, 'they sized each other up'); assert.equal(plain.shown, 1, 'and it ended there'); assert.ok(!plain.fought && plain.hurt[0] === 0 && plain.hurt[1] === 0, 'without a blow');
  assert.equal(plain.loser, plain.B, 'the weaker gave way');
  assert.ok(matched.fought && matched.blows === 1, 'well matched, they fought'); assert.ok(matched.hurt[0] + matched.hurt[1] > 0.05, 'and the blows were real: health lost ' + (matched.hurt[0] + matched.hurt[1]).toFixed(2));
  assert.ok(Math.hypot(matched.loser.homeX - (matched.loser === matched.A ? matched.B : matched.A).ground.x, matched.loser.homeY - (matched.loser === matched.A ? matched.B : matched.A).ground.y) > 100, 'the loser is driven off the ground (and if he held it, it is the winner\'s)');
});
test('contests: how plain a difference must be is inherited: a cautious male gives way where a bold one stands and fights', () => {
  const T = tableWith({}), sim = { T }, g = (b, c) => ({ g: (() => { const v = new Float32Array(40); v[G.boldness] = b; v[G.caution] = c; return v; })() });
  assert.ok(gapOf(sim, g(0.95, 0.05)) > 2 * gapOf(sim, g(0.05, 0.95)), 'the bold stand against a wider gap');
  const shy = contestScene({}, { attack: 0.6, boldness: 0.05, caution: 0.95 }), bold = contestScene({}, { attack: 0.6, boldness: 0.98, caution: 0.02 });
  assert.equal(shy.shown, 1, 'a little weaker and cautious: he gave way at the show'); assert.ok(bold.fought, 'as weak but bold: he fought');
});
test('contests: with the rule off it is the old shove; a male challenges another that a ready female is going to', () => {
  const old = contestScene({ rivalBlows: 0 });
  assert.ok(!old.showed && old.shown === 0 && old.blows === 1, 'the old rule: one shove, no show');
  // (a ready female courting one male, a second male close by: he challenges the first)
  const sim = stage(), [x, y] = landSpot(sim, 9); sim.tick = 12;
  const F = put(sim, 'runner', x, y, 1, { set: { sex: 1 } }), M1 = put(sim, 'runner', x + 60, y, 1, { set: { sex: 0 } }), M2 = put(sim, 'runner', x + 90, y + 30, 1, { set: { sex: 0 } });
  for (const a of [F, M1, M2]) { a.energy = a.eMax; a.water = 1; a.tired = 0; } F.lastBred = -1e9; M1.g[G.display] = 1; M2.g[G.display] = 0; M1.show = 1; M2.show = 0; M2.g[G.attack] = 0.9; M2.strike *= 3;
  let challenged = false; run(sim, 40, () => { if (M2.target === M1 && (M2.why === 36 || M2.state === 20 || M2.state === 21)) challenged = true; return challenged; });
  assert.ok(challenged, 'the second male challenged the one she was going to');
});

// ---------------------------------------------------------------- round four: males call ----
// (the lab files every animal by where it stands at the start of each step; a call made between steps needs it done now)
function rebuildFor(sim) { const gr = sim.grid, A = sim.animals; if (gr.next.length < A.length) gr.next = new Int32Array(A.length * 2); gr.head.fill(-1); for (let i = 0; i < A.length; i++) { const o = A[i], b = ((o.y / 64) | 0) * gr.gw + ((o.x / 64) | 0); gr.next[i] = gr.head[b]; gr.head[b] = i; } }
test('a call carries by the caller\'s size and is heard through the Hearing gene', () => {
  const sim = stage(), [x, y] = landSpot(sim, 9), rex = put(sim, 'tyrant', x, y, 1, { set: { sex: 0 } }), rap = put(sim, 'raptor', x, y + 40, 1, { set: { sex: 0 } });
  assert.ok(callReachOf(sim, rex) > 3 * callReachOf(sim, rap), `a tyrant's call carries ${callReachOf(sim, rex).toFixed(0)}, a raptor's ${callReachOf(sim, rap).toFixed(0)}`);
  const r = callReachOf(sim, rex), keen = put(sim, 'tyrant', x + r * 0.9, y, 1, { set: { sex: 1 }, genes: { hearing: 0.9 } }), deaf = put(sim, 'tyrant', x - r * 0.9, y, 1, { set: { sex: 1 }, genes: { hearing: 0.1 } });
  rebuildFor(sim); makeCall(sim, rex, 0);
  assert.equal(keen.caller, rex, 'a keen-eared female heard it'); assert.equal(deaf.caller, null, 'a dull-eared one as far off did not');
  assert.equal(sim.tally[rex.k].calls[0], 1, 'the run log counted it, by kind and reason'); assert.equal(sim.calls.length, 1, 'and it is kept for the page to draw');
});
test('a ready female with no male in reach goes toward a male\'s call; with no calls she only roams', () => {
  const go = (costs) => { const sim = stage({ costs: costs || {} }), [x, y] = landSpot(sim, 9); sim.tick = 12;
    const M = put(sim, 'tyrant', x, y, 1, { set: { sex: 0 } }), F = put(sim, 'tyrant', x + 450, y, 1, { set: { sex: 1 } });   // (out of her sight and smell, within her hearing)
    for (const a of [M, F]) { a.energy = a.eMax; a.water = 1; a.tired = 0; } F.lastBred = -1e9;
    let went = false; run(sim, 280, () => { M.energy = M.eMax; F.energy = F.eMax; M.water = F.water = 1; if (F.why === 37) went = true; return F.gravid > 0; });
    return { went, mated: F.gravid > 0, d: dist(F, M), calls: sim.tally[M.k].calls[0] + sim.tally[M.k].calls[1] }; };
  const on = go(), off = go({ callsADay: 0 });
  assert.ok(on.calls >= 1, 'he called'); assert.ok(on.went, 'she heard him and went toward the call'); assert.ok(on.mated, 'and they mated');
  assert.ok(!off.went && off.calls === 0, 'with no calls she had nothing to go by');
});
test('hunters hear a call too and come to see: that is what calling costs', () => {
  const sim = stage(), [x, y] = landSpot(sim, 9); sim.tick = 12;
  const duck = put(sim, 'duckbill', x, y, 1, { set: { sex: 0 } }), rex = put(sim, 'tyrant', x + 340, y, 1);   // (out of its sight, within its hearing)
  rex.energy = rex.eMax * 0.5; rex.water = 1; rex.tired = 0; duck.energy = duck.eMax; const d0 = dist(rex, duck);
  rebuildFor(sim); makeCall(sim, duck, 1); rex.thinkAt = sim.tick;
  let came = false; run(sim, 30, () => { duck.energy = duck.eMax; if (rex.why === 38) came = true; return false; });
  assert.ok(came, 'the hunter set off toward the call'); assert.ok(dist(rex, duck) < d0 - 50, 'and came closer');
});
test('a herd animal that notices a hunter gives a warning call, and the herd mates that hear it grow watchful', () => {
  const sim = stage(), [x, y] = landSpot(sim, 9); sim.tick = 12;
  const herd = []; for (let i = 0; i < 6; i++) herd.push(put(sim, 'duckbill', x + 50 * i, y, 1));
  for (const a of herd) { a.energy = a.eMax; a.water = 1; a.tired = 0; }
  const rex = put(sim, 'tyrant', x - 80, y, 1); rex.energy = rex.eMax * 0.3; rex.water = 1; rex.tired = 0;
  run(sim, 8); const k = herd[0].k;
  assert.ok(sim.tally[k].calls[2] >= 1, 'a warning call was given'); assert.ok(herd.slice(3).some((a) => a.wary > sim.tick - 8), 'herd mates out of sight of the hunter grew watchful');
  assert.ok(sim.tally[k].calls[2] <= 3, 'one call, not one from every animal: ' + sim.tally[k].calls[2]);
});
test('a male without ground that hears a holder call keeps away if plainly weaker, and comes to challenge if he could win', () => {
  const hear = (genes) => { const sim = stage(), [x, y] = landSpot(sim, 9); sim.tick = 12;
    const A = put(sim, 'tyrant', x, y, 1, { set: { sex: 0 }, genes: { territory: 0.35 } }); A.energy = A.eMax; A.water = 1; day(sim); assert.ok(A.ground);
    A.state = 5; A.tired = 1.2; A.thinkAt = 1e9;   // (he calls in his sleep, as it were: only the listener's choice is tested)
    const B = put(sim, 'tyrant', A.ground.x + 290, A.ground.y, 1, { set: { sex: 0, landless: true }, genes }); B.energy = B.eMax; B.water = 1; B.tired = 0; B.homeX = B.x; B.homeY = B.y; const h0 = Math.hypot(B.homeX - A.ground.x, B.homeY - A.ground.y);
    rebuildFor(sim); makeCall(sim, A, 0); B.thinkAt = sim.tick; run(sim, 2);
    return { challenged: B.target === A && B.state === 18, away: Math.hypot(B.homeX - A.ground.x, B.homeY - A.ground.y) - h0 }; };
  const weak = hear({ attack: 0.1, size: 0.66 }), strong = hear({ attack: 1, size: 0.8 });
  assert.ok(!weak.challenged && weak.away > 50, 'the weaker keeps away: his home moved ' + weak.away.toFixed(0) + ' farther off');
  assert.ok(strong.challenged, 'the stronger comes to challenge');
});
test('family groups: a young one stays back while its mother hunts, and comes to her after', () => {
  const { sim, x, y, mum, kid } = familyScene(); run(sim, 12); assert.equal(kid.famRef, mum);
  mum.x = x + 200; mum.y = y; mum.state = 8; mum.target = kid; mum.until = 1e9; mum.wind = 1; mum.thinkAt = 1e9; kid.thinkAt = sim.tick;   // (she is off chasing something)
  run(sim, 10, () => { mum.state = 8; mum.v = 0; mum.x = x + 200; return false; });
  assert.ok(dist(kid, { x: x + 10, y }) < 30, 'it stayed back while she chased: ' + dist(kid, { x: x + 10, y }).toFixed(0));
  mum.state = 0; mum.target = null; mum.thinkAt = sim.tick; kid.thinkAt = sim.tick; run(sim, 30, () => { mum.x = x + 200; mum.y = y; return false; });
  assert.ok(dist(kid, mum) < 80, 'and went to her when she was done: ' + dist(kid, mum).toFixed(0));
});

// ---------------------------------------------------------------- round five: hunger drives the hunt, a hunter that learns ----
// (a tyrant, a half-grown three-horn it could take 80 units off, and a carcass that would fill half its hunger 60 units the other way)
function carcassOrHunt(costs, energy, pay = 1) {
  const sim = stage({ costs: costs || {} }), [x, y] = landSpot(sim, 6), T = sim.T;
  const rex = put(sim, 'tyrant', x, y), half = put(sim, 'horned', x + 80, y + 40, 0.7); half.energy = half.eMax;
  rex.energy = rex.eMax * 0.25; rex.water = 1; rex.tired = 0; rex.carcPay = pay;
  const need = (rex.eMax - rex.energy) / (T.meatValue * 0.8);   // (the carcass is sized against the hungry tyrant's hunger)
  rex.energy = rex.eMax * energy;
  const c = { x: x - 60, y, bank: rex.bank, meat: need * 0.5, kg0: need * 0.5, lin: half.lin, k: half.k, born: sim.tick, sick: false, len: 4, by: -1, open: true }; sim.carcasses.push(c);
  let did = null; run(sim, 30, () => { if (rex.state === STALK || rex.state === CHASE) did = 'hunt'; else if (rex.food === c) did = 'carcass'; return did !== null; });
  return { did, why: rex.why, sim, rex };
}
test('hunger drives the hunt: a starving tyrant leaves a carcass that would only half fill it for prey it can take; a fed one takes the carcass; with the rule off the carcass always wins', () => {
  const hungry = carcassOrHunt({ hungerHunt: 1, learnHunt: 0 }, 0.25), fed = carcassOrHunt({ hungerHunt: 1, learnHunt: 0 }, 0.75), off = carcassOrHunt({ hungerHunt: 0, learnHunt: 0 }, 0.25);
  assert.equal(hungry.did, 'hunt', 'starving, it hunts'); assert.equal(hungry.why, 44, 'and says why (hunger)');
  assert.equal(fed.did, 'carcass', 'fed, it scavenges'); assert.equal(off.did, 'carcass', 'with the rule off it goes to the carcass');
  assert.ok(hungry.sim.tally[hungry.rex.k].huntsOver >= 1, 'the log counts a hunt chosen over a carcass');
});
test('hunger drives the hunt: the hungrier, the more it risks (a riskier prey is worth it to a starving hunter, not to a fed one)', () => {
  // (a grown three-horn, bold and armed: a tyrant at 70% leaves it alone; starving, with the rule, it tries)
  const tries = (costs, energy) => { const sim = stage({ costs }), [x, y] = landSpot(sim, 6), rex = put(sim, 'tyrant', x, y), big = put(sim, 'horned', x + 70, y, 1);
    big.energy = big.eMax; rex.energy = rex.eMax * energy; rex.water = 1; rex.tired = 0; rex.wind = 1;
    let t = false; run(sim, 30, () => { t = rex.target === big && (rex.state === STALK || rex.state === CHASE); return t; }); return t; };
  assert.equal(tries({ hungerHunt: 1 }, 0.7), false, 'fed, it does not try');
  assert.equal(tries({ hungerHunt: 1 }, 0.1), true, 'starving, it does');
  assert.equal(tries({ hungerHunt: 0 }, 0.1), false, 'with the rule off, not even starving');
});
test('a hunter that learns: when its carcass trips have paid badly it hunts instead; when they have paid it goes; with the rule off its tally makes no difference', () => {
  assert.equal(carcassOrHunt({ learnHunt: 1, hungerHunt: 0 }, 0.5, 0.1).did, 'hunt', 'trips have paid badly: it hunts');
  assert.equal(carcassOrHunt({ learnHunt: 1, hungerHunt: 0 }, 0.5, 1).did, 'carcass', 'trips have paid: it goes to the carcass');
  assert.equal(carcassOrHunt({ learnHunt: 0, hungerHunt: 0 }, 0.5, 0.1).did, 'carcass', 'with the rule off it goes whatever its tally');
});
test('a hunter\'s tally: a trip to a carcass that is gone when it gets there pays nothing, one that fills it pays in full', () => {
  const trip = (gone) => { const sim = stage(), [x, y] = landSpot(sim, 6), rex = put(sim, 'tyrant', x, y); rex.energy = rex.eMax * 0.4; rex.water = 1; rex.tired = 0; rex.carcPay = 0.5;
    const c = { x: x + (gone ? 200 : 20), y, bank: rex.bank, meat: 5000, kg0: 5000, lin: 0, k: 0, born: sim.tick, sick: false, len: 4, by: -1, open: true }; sim.carcasses.push(c);
    run(sim, 20, () => rex.trip !== null); assert.ok(rex.trip !== null, 'it set out');
    if (gone) { c.meat = 0; sim.carcasses.length = 0; }
    run(sim, 400, () => rex.trip === null); return { pay: rex.carcPay, trips: sim.tally[rex.k].trips, fed: sim.tally[rex.k].tripsFed }; };
  const lost = trip(true), good = trip(false);
  assert.ok(lost.pay < 0.4 && lost.trips === 1 && lost.fed === 0, 'the wasted trip lowers its tally: ' + lost.pay.toFixed(2));
  assert.ok(good.pay > 0.6 && good.fed === 1, 'the good one raises it: ' + good.pay.toFixed(2));
});
test('bigger hunters take a kill: a tyrant feeding drives a raptor off the carcass, which keeps away from it; with the rule off nothing drives it off', () => {
  const scene = (costs) => { const sim = stage({ costs }), [x, y] = landSpot(sim, 6);
    const c = { x, y, bank: 0, meat: 3000, kg0: 3000, lin: 0, k: 0, born: sim.tick, sick: false, len: 4, by: -1, open: true }; sim.carcasses.push(c);
    const rap = put(sim, 'raptor', x + 3, y), rex = put(sim, 'tyrant', x - 4, y); c.bank = rex.bank;
    rap.energy = rap.eMax * 0.3; rex.energy = rex.eMax * 0.3; rap.water = rex.water = 1; rap.food = rex.food = c; rap.state = rex.state = 10; rap.thinkAt = rex.thinkAt = 1e9;
    let driven = false, back = false; run(sim, 8, () => { driven = rap.why === 42; return driven; });
    rap.thinkAt = sim.tick; run(sim, TPD / 3, () => { if (rap.food === c) back = true; return false; });
    return { driven, back, n: sim.tally[rex.k].droveOff }; };
  const on = scene({ killRatio: 0.5 }), off = scene({ killRatio: 0 });
  assert.ok(on.driven && on.n >= 1, 'the tyrant drove it off'); assert.ok(!on.back, 'and it kept away from that carcass');
  assert.ok(!off.driven && off.n === 0, 'with the rule off it was not driven off');
});
test('calls: only a male fed above "Fed well enough to call" calls', () => {
  const calls = (callFed) => { const sim = stage({ costs: { callFed } }), [x, y] = landSpot(sim, 6), m = put(sim, 'runner', x, y, 1, { set: { sex: 0 } });
    run(sim, 12); m.callsDue = 1; m.energy = m.eMax * 0.7; m.thinkAt = sim.tick; run(sim, 30, () => { m.energy = m.eMax * 0.7; m.water = 1; m.tired = 0; return false; }); return sim.tally[m.k].calls.reduce((s, v) => s + v, 0); };
  assert.ok(calls(0.55) >= 1, 'at 70% fed he calls when the level is 55%'); assert.equal(calls(0.8), 0, 'not when it is 80%');
});
test('a breeding season: with it on the young all hatch as the wet season starts; with it off any time of year', () => {
  const hatchDays = (breedSeason) => { const sim = stage({ costs: { breedSeason }, world: { seasons: 0.7 } }), [x, y] = landSpot(sim, 6), days = [];
    const M = put(sim, 'runner', x, y, 1, { set: { sex: 0 } }), F = put(sim, 'runner', x + 20, y, 1, { set: { sex: 1 } }); F.lastBred = -1e9;
    sim.tick = 3 * TPD;   // (a day the season is shut)
    run(sim, TPY * 2, () => { for (const a of [M, F]) { a.energy = a.eMax; a.water = 1; a.health = 1; a.born = sim.tick; } for (const n of sim.nests) if (n.alive && !days.includes(n.hatchAt)) days.push(n.hatchAt); return false; });
    return days.map((t) => (t / TPD) % DPY); };
  const on = hatchDays(5), off = hatchDays(0);
  assert.ok(on.length >= 1 && on.every((d) => d >= 15 && d < 20), 'with the season the young hatch within 5 days of day 15, the start of the wet season: ' + on.map((d) => d.toFixed(1)).join(', '));
  assert.ok(off.length >= 1 && off.some((d) => d < 15), 'without it the first clutch comes when she is ready: ' + off.map((d) => d.toFixed(1)).join(', '));
});
// (a raptor family: a holder, a female of his group and her son nearly grown)
function raptorFamily(costs) {
  const sim = stage({ costs: costs || {} }), [x, y] = landSpot(sim, 9);
  const M = put(sim, 'raptor', x - 100, y, 1, { set: { sex: 0 } }), mum = put(sim, 'raptor', x, y, 1, { set: { sex: 1 } });
  for (const a of [M, mum]) { a.energy = a.eMax; a.water = 1; a.tired = 0; }
  day(sim); mum.grp = M.ground; assert.ok(M.ground, 'he holds a ground');
  const son = put(sim, 'raptor', x + 10, y, 0.79, { set: { sex: 0 } }); son.famRef = mum; son.grp = M.ground; son.energy = son.eMax; son.water = 1;
  return { sim, x, y, M, mum, son };
}
test('packs like wolves: a raptor son stays in the ground he was born in, its male lets him be, and when the male dies he takes it; with the switch off he leaves', () => {
  const on = raptorFamily({ packStay: 1 }), off = raptorFamily({});
  for (const f of [on, off]) { run(f.sim, 12); f.son.grow = 0.81; f.son.thinkAt = f.sim.tick; run(f.sim, 6); }
  assert.equal(off.son.grp, null, 'switch off: he has left'); assert.equal(on.son.grp, on.M.ground, 'switch on: he stays');
  const { sim, M, son } = on; son.grow = 0.999; for (let i = 0; i < 3; i++) { son.energy = son.eMax; son.water = 1; M.energy = M.eMax; M.water = 1; day(sim); }
  assert.ok(son.grow >= 1 && son.grp === M.ground && son.ground === null && !son.landless, 'grown, he lives in the ground as a pack male');
  son.x = M.x + 60; son.y = M.y; son.homeX = son.x; son.homeY = son.y; M.thinkAt = sim.tick; let chased = false;
  run(sim, 60, () => { if (M.target === son && M.why === 19) chased = true; son.energy = son.eMax; M.energy = M.eMax; son.water = M.water = 1; return chased; });
  assert.ok(!chased, 'the leading male lets him be');
  const gd = M.ground; die(sim, M, 0); day(sim); assert.equal(son.ground, gd, 'when the male dies the pack male takes the ground');
});
test('the young may help hunt: past "Young help hunt from" a young tyrant goes with its mother on her hunt; younger, or with the number at 1, it stays back', () => {
  const go = (costs) => { const { sim, x, y, mum, kid } = familyScene(costs, 0.6); run(sim, 12);
    const prey = put(sim, 'horned', x + 90, y + 30, 0.7); prey.energy = prey.eMax; mum.energy = mum.eMax * 0.2; mum.wind = 1; mum.tired = 0; mum.thinkAt = sim.tick; kid.energy = kid.eMax * 0.6; kid.wind = 1; kid.tired = 0;
    let joined = false; run(sim, 30, () => { kid.water = mum.water = 1; joined = joined || (kid.target === prey && (kid.state === STALK || kid.state === CHASE)); return joined; });
    return { joined, mumHunts: mum.target === prey, n: sim.tally[kid.k].youngJoined }; };
  const on = go({ youngHunt: 0.5 }), off = go({}), young = go({ youngHunt: 0.7 });
  assert.ok(on.joined && on.n >= 1, 'at 60% grown with the number at 50% it joined her hunt');
  assert.ok(!off.joined, 'with the number at 1 it stayed back'); assert.ok(!young.joined, 'with the number at 70% it was too young');
});
test('the run log: round five\'s columns are there and explained, and a run with every round-five rule on keeps its counts whole', () => {
  const sim = makeSim({ seed: 5, costs: { hungerHunt: 1, learnHunt: 1, killRatio: 0.5, packStay: 1, youngHunt: 0.5, breedSeason: 5 } }); for (let i = 0; i < TPY * 2; i++) sim.step();
  const cols = sim.log.cols.map((c) => c[0]);
  for (const k of ['carcass_trips', 'carcass_trips_fed', 'carcass_trip_pay', 'carcass_pay_tally', 'hunts_over_carcass', 'hunts_begun_hungry', 'drove_off_kill', 'driven_off_kill', 'young_joined_hunts', 'pack_males', 'young_died_hunger_first_third', 'young_died_hunter_last_third']) assert.ok(cols.includes(k), k);
  for (const r of sim.log.rows) { assert.equal(r.length, cols.length); const i = cols.indexOf('carcass_trips'); assert.ok(r[i + 1] <= r[i], 'trips with food are some of the trips'); }
});
test('bigger hunters take a kill: a tyrant that would turn on a raptor coming to its carcass drives it off with a show instead (with the rule off it fights)', () => {
  const scene = (costs) => { const sim = stage({ costs }), [x, y] = landSpot(sim, 6);
    const c = { x, y, bank: 0, meat: 3000, kg0: 3000, lin: 0, k: 0, born: sim.tick, sick: false, len: 4, by: -1, open: true }; sim.carcasses.push(c);
    const rex = put(sim, 'tyrant', x - 4, y, 0.5, { genes: { boldness: 0.9 } }), rap = put(sim, 'raptor', x + 8, y); c.bank = rex.bank;
    rex.energy = rex.eMax * 0.95; rap.energy = rap.eMax * 0.3; rex.water = rap.water = 1; rex.tired = rap.tired = 0; sim.tick = 12;
    rap.food = c; rap.state = 15; rap.tx = x; rap.ty = y; rap.thinkAt = 1e9;
    rap.hitBy = null; rex.hitBy = rap; rex.hitAt = sim.tick;   // (the raptor brushed it: the tyrant turns on it, or with the rule drives it off)
    let fought = false, driven = false; run(sim, 10, () => { rex.thinkAt = sim.tick; if (rex.state === 9 && rex.target === rap) fought = true; if (rap.why === 42) driven = true; return driven || fought; });
    return { fought, driven }; };
  const on = scene({ killRatio: 0.5 }), off = scene({ killRatio: 0 });
  assert.ok(on.driven && !on.fought, 'with the rule the raptor was driven off without a fight'); assert.ok(off.fought && !off.driven, 'without it the young tyrant turned on it');
});

// ---------------------------------------------------------------- round six ----
import { placeBreeding, GROUND_R } from '../breeding.js?v=15';
import { nameOf, storyLines, EV } from '../story.js?v=15';
import { usualOf } from '../sim.js?v=15';
test('the scale: at a quarter a run starts with a quarter of half each kind\'s usual numbers and its patches hold half; at full scale the start is as before', () => {
  const q = makeSim({ seed: 4, world: { scale: 0.25 } }), f = makeSim({ seed: 4 });
  const count = (sim, id) => sim.animals.filter((a) => a.k === kindIndex(id)).length;
  for (const sp of SPECIES.filter((s) => s.on)) { assert.equal(count(f, sp.id), sp.start, sp.id + ' at full scale starts as before'); assert.equal(count(q, sp.id), Math.max(4, Math.round(sp.usual * 0.5 * 0.25)), sp.id + ' at a quarter'); }
  assert.equal(q.world.plantScale, 0.5); assert.equal(f.world.plantScale, 1);
  assert.ok(Math.abs(usualOf(q, kindIndex('tyrant')) - SPECIES[kindIndex('tyrant')].usual * 0.25) < 1e-9);
});
test('warn before striking: a young tyrant turns on a raptor walking past and strikes it; with the rule it makes a show instead and does not strike it', () => {
  const scene = (warnFirst) => { const sim = stage({ costs: { warnFirst } }), [x, y] = landSpot(sim, 6);
    const rex = put(sim, 'tyrant', x, y, 0.3, { genes: { boldness: 0.9 } }), rap = put(sim, 'raptor', x + 0.5, y + 3);
    rex.energy = rex.eMax; rap.energy = rap.eMax * 0.8; rex.water = rap.water = 1; rex.tired = rap.tired = 0; sim.tick = 12; rex.thinkAt = sim.tick;
    let struck = false; run(sim, 16, () => { rex.water = rap.water = 1; rap.state = 1; rap.thinkAt = 1e9; rap.x = x + 0.5 + (sim.tick - 12) * 0.6; rap.y = y + 3; rap.vx = 0.6; rap.vy = 0; rap.v = 0.6; if (rap.hitBy === rex) struck = true; return false; });
    return { struck, warned: sim.tally[rex.k].warnings }; };
  const off = scene(0), on = scene(1);
  assert.ok(off.struck, 'without the rule the raptor walking by was struck');
  assert.ok(!on.struck && on.warned >= 1, 'with it the tyrant warned (' + on.warned + ') and did not strike');
});
test('warn before striking: an animal still strikes at once one that is hunting it', () => {
  const sim = stage({ costs: { warnFirst: 1 } }), [x, y] = landSpot(sim, 6), rex = put(sim, 'tyrant', x, y, 0.3, { genes: { boldness: 0.9 } }), rap = put(sim, 'raptor', x - 5, y);
  rex.energy = rex.eMax; rex.water = rap.water = 1; sim.tick = 12; rex.thinkAt = sim.tick;
  let struck = false; run(sim, 12, () => { rap.state = 8; rap.target = rex; rap.thinkAt = 1e9; rap.nextStrike = 1e9; rap.x = x - 5; rap.y = y; if (rap.hitBy === rex) struck = true; return struck; });
  assert.ok(struck, 'the raptor hunting it was struck');
});
test('weigh danger before setting out: a hungry raptor passes over the near carcass with a tyrant feeding at it for a farther one; with the rule off it goes to the near one', () => {
  const scene = (costs) => { const sim = stage({ costs }), [x, y] = landSpot(sim, 6);
    const near = { x: x + 60, y, bank: 0, meat: 2000, kg0: 2000, lin: 0, k: 0, born: sim.tick, sick: false, len: 4, by: -1, open: true }, far = { ...near, x: x - 140 };
    sim.carcasses.push(near, far);
    const rap = put(sim, 'raptor', x, y), rex = put(sim, 'tyrant', x + 64, y); near.bank = far.bank = rap.bank;
    rex.state = 10; rex.food = near; rex.energy = rex.eMax * 0.5; rex.thinkAt = 1e9; rap.energy = rap.eMax * 0.6; rap.water = 1; rap.tired = 0; sim.tick = 12; rap.thinkAt = sim.tick;
    run(sim, 3, () => rap.food !== null); return { food: rap.food === near ? 'near' : rap.food === far ? 'far' : 'none', why: rap.why, n: sim.tally[rap.k].avoidCarc }; };
  const off = scene({}), on = scene({ dangerAlways: 1, dangerAhead: 1 });
  assert.equal(off.food, 'near', 'without the rules it heads for the near one');
  assert.ok(on.food === 'far' && on.why === 46 && on.n === 1, 'with them it goes elsewhere: ' + JSON.stringify(on));
});
test('a pack may take down a big hunter: five hungry raptors choose to take down a young tyrant on its own; with its mother by it, or with the rule off, they do not', () => {
  const scene = (costs, mother) => { const sim = stage({ costs }), [x, y] = landSpot(sim, 6), pack = [];
    for (let i = 0; i < 5; i++) { const r = put(sim, 'raptor', x + (i % 3) * 8, y + Math.floor(i / 3) * 8); r.energy = r.eMax * 0.35; r.water = 1; r.tired = 0; r.wind = 1; pack.push(r); }
    const kid = put(sim, 'tyrant', x + 90, y, 0.22); kid.energy = kid.eMax; kid.water = 1; kid.thinkAt = 1e9; kid.state = 5;
    if (mother) { const m = put(sim, 'tyrant', x + 100, y + 10); kid.momRef = m; m.dependents = 1; m.thinkAt = 1e9; m.state = 5; m.energy = m.eMax; }
    sim.tick = 12; for (const r of pack) r.thinkAt = sim.tick;
    let chosen = false; run(sim, 12, () => { for (const r of pack) { r.water = 1; if (r.why === 50 && r.target === kid) chosen = true; } return chosen; });
    return { chosen, joined: pack.filter((r) => r.target === kid).length, weighed: sim.tally[pack[0].k].tdWeighed }; };
  const on = scene({ takeDown: 1 }), withMom = scene({ takeDown: 1 }, true), off = scene({});
  assert.ok(on.chosen && on.joined >= 3, 'the pack chose to take it down and joined in: ' + JSON.stringify(on));
  assert.ok(!withMom.chosen, 'not with its mother at hand');
  assert.ok(!off.chosen && off.weighed === 0, 'with the rule off there is no chosen takedown');
});
test('breeding grounds: each kind gets a place on land by water that lasts the year; a ready female heads for hers and lays her eggs there; with the switch off she does neither', () => {
  const scene = (breedGrounds) => { const sim = stage({ costs: { breedGrounds } }), [x, y] = landSpot(sim, 6);
    const F = put(sim, 'runner', x, y, 1, { set: { sex: 1 } }); F.lastBred = -1e9; F.energy = F.eMax; F.water = 1; F.tired = 0;
    sim.breeding = placeBreeding(sim); const g = sim.breeding[0];
    const w = sim.world, c = w.cellAt(g.x, g.y); assert.equal(w.type[c], LAND); assert.ok(w.dry.d[c] >= 1.5 && w.dry.d[c] <= 8, 'by year-round water');
    F.x = g.x + 400 > w.width - 20 ? g.x - 400 : g.x + 400; F.y = g.y; F.cell = w.cellAt(F.x, F.y); F.thinkAt = sim.tick;
    run(sim, 8, () => { F.energy = F.eMax; F.water = 1; return false; });
    const heading = F.why === 53;
    // (a male at the ground: she mates there and lays there)
    const M = put(sim, 'runner', g.x + 5, g.y, 1, { set: { sex: 0 } }); M.energy = M.eMax;
    run(sim, TPD * 8, () => { for (const a of [F, M]) { a.energy = a.eMax; a.water = 1; a.health = 1; } return F.nest !== null; });
    return { heading, laid: F.nest !== null, atGround: F.nest ? Math.hypot(F.nest.x - g.x, F.nest.y - g.y) <= GROUND_R : false }; };
  const on = scene(1), off = scene(0);
  assert.ok(on.heading, 'with the switch she heads for the breeding ground'); assert.ok(on.laid && on.atGround, 'and lays there');
  assert.ok(!off.heading, 'without it she does not');
});
test('the balancing hands: a kind short of males hatches more males; a kind far below its usual numbers lays more eggs and is spared some deaths; with them off a death is a death', () => {
  const sim = makeSim({ seed: 6, world: { scale: 0.25 }, costs: { handSexes: 1, handEggs: 1, handDeath: 1 } }), k = kindIndex('tyrant');
  for (const a of sim.animals) if (a.k === k && a.grow >= 1) a.sex = 1;   // (no grown males)
  for (let i = 0; i < TPD; i++) sim.step();
  assert.ok(sim.pMale[k] > 0.8, 'all grown females: a hatchling is a male with ' + sim.pMale[k].toFixed(2));
  sim.few[k] = 0.8; const a = sim.animals.find((b) => b.k === k); let spared = 0; for (let i = 0; i < 200; i++) { a.alive = true; die(sim, a, 1); if (a.alive) spared++; }
  assert.ok(spared > 120 && spared < 190, 'at 80% short it was spared about 80 deaths in 100: ' + spared);
  const plain = makeSim({ seed: 6, world: { scale: 0.25 }, costs: { handDeath: 0, handEggs: 0 } }); for (let i = 0; i < TPD; i++) plain.step();
  assert.equal(plain.pMale[k], 0.5); const b = plain.animals.find((x) => x.k === k); die(plain, b, 1); assert.ok(!b.alive, 'with the hands off a death is a death'); assert.equal(makeSim({ seed: 6 }).T.handSexes, 0, 'babies balance the sexes is off by default (it was worse in every seed set)');
});
test('walk-by deaths: a raptor killed by a tyrant that was not hunting it, while it was not hunting either, is counted; one caught on a hunt is not', () => {
  const sim = stage(), [x, y] = landSpot(sim, 6), rex = put(sim, 'tyrant', x, y), r1 = put(sim, 'raptor', x + 5, y), r2 = put(sim, 'raptor', x - 5, y), k = r1.k; sim.tick = 50;
  const blowsTill = (b, state) => { for (let i = 0; i < 6 && b.alive; i++) { for (const a of [rex, r1, r2]) a.thinkAt = 1e9; rex.state = state; rex.target = b; rex.until = 1e9; b.state = 15; b.health = Math.min(b.health, 0.01); b.x = b === r1 ? x + 5 : x - 5; b.y = y; sim.step(); } };
  blowsTill(r1, 9);
  assert.ok(!r1.alive && sim.tally[k].walkBy[1] === 1, 'the walk-by death is counted');
  blowsTill(r2, 8);
  assert.ok(!r2.alive && sim.tally[k].walkBy[1] === 1, 'the one it was hunting is not');
});
test('life stories: names are the same every time; mating, laying and dying are told', () => {
  assert.equal(nameOf(17), nameOf(17)); assert.notEqual(nameOf(17), nameOf(18)); assert.ok(!/undefined/.test(Array.from({ length: 500 }, (_, i) => nameOf(i + 1)).join('')));
  const sim = stage(), [x, y] = landSpot(sim, 6), F = put(sim, 'runner', x, y, 1, { set: { sex: 1 } }), M = put(sim, 'runner', x + 3, y, 1, { set: { sex: 0 } });
  F.lastBred = -1e9; F.state = 11; F.target = M; F.thinkAt = 1e9; F.energy = F.eMax; run(sim, 3);
  assert.ok(F.story.some((e) => e[1] === EV.MATED && e[4] === M.id) && M.story.some((e) => e[1] === EV.MATED && e[4] === F.id), 'both remember the mating');
  die(sim, M, 1); const L = storyLines(M.story, { kindName: () => 'runner', causes: CAUSES, when: () => 'now' });
  assert.ok(/died of hunger/.test(L[L.length - 1]), L.join(' / '));
});

// ---------------------------------------------------------------- round seven ----
import { WHY_MEM_PREY, WHY_RANGE, WHY_AMBUSH, WHY_DRIFT, WHY_MOVE_OFF, WHY_MINGLE, cycleOf, MEM_CELL } from '../behaviour.js?v=15';
import { REST, GRAZE, IDLE } from '../animals.js?v=15';
import { dayOfYear } from '../world.js?v=15';
const fed = (...A) => { for (const a of A) { a.water = 1; a.health = 1; } };
test('round seven, a longer reach on small land: on a quarter of the land a hunter reaches twice as far and notices prey it would not have; on the full-size land nothing changes', () => {
  assert.equal(makeSim({ seed: 3, costs: { reachSmall: 1 } }).reachK, 1, 'full size: no change');
  assert.ok(Math.abs(makeSim({ seed: 3, world: { scale: 0.25 }, costs: { reachSmall: 1 } }).reachK - 2) < 1e-9, 'a quarter: twice as far');
  const scene = (reachSmall) => { const sim = stage({ world: { scale: 0.25 }, costs: { reachSmall } }), [x, y] = landSpot(sim, 5); sim.tick = 10;
    const r = put(sim, 'raptor', x, y); r.energy = r.eMax * 0.25; r.tired = 0; r.thinkAt = sim.tick;
    const p = put(sim, 'runner', x + (x < sim.world.width / 2 ? 120 : -120), y, 0.3); p.thinkAt = 1e9; p.energy = p.eMax; sim.world.forest[p.cell] = 0;
    let saw = false; run(sim, 12, () => { fed(r); p.state = 2; if (r.target === p) saw = true; return saw; }); return saw; };
  assert.ok(scene(1), 'with the longer reach it goes after the young runner 120 away'); assert.ok(!scene(0), 'without it, it never notices it');
});
test('round seven, hunters remember: with nothing in sight a hunter sets out for where it saw prey and keeps going; a place it searched and found empty it forgets; then it ranges to ground it has not searched', () => {
  const sim = stage({ costs: { huntMemory: 1 } }), [x, y] = landSpot(sim, 5); sim.tick = 10;
  const r = put(sim, 'raptor', x, y); r.energy = r.eMax * 0.3; r.tired = 0; r.thinkAt = sim.tick;
  const w = sim.world, nx = Math.ceil(w.width / MEM_CELL), ny = Math.ceil(w.height / MEM_CELL), sx = x < w.width / 2 ? x + 400 : x - 400;
  r.hm = { nx, ny, vis: new Float64Array(nx * ny), spots: [{ x: sx, y, t: sim.tick - 5, doy: dayOfYear(sim.tick), n: 3, water: false }], goal: null };
  const whys = []; run(sim, 40, () => { fed(r); r.tired = 0; whys.push(r.why); return false; });
  assert.ok(whys.includes(WHY_MEM_PREY), 'it set out for the place it remembered: ' + [...new Set(whys)].join(','));
  assert.ok(Math.abs(r.x - x) > 60 && Math.sign(r.x - x) === Math.sign(sx - x), 'and walked toward it');
  assert.ok(sim.tally[r.k].memGoals >= 1 && sim.tally[r.k].memSpots >= 1, 'counted in the log');
  r.x = sx; r.y = y; r.cell = w.cellAt(r.x, r.y); r.hm.goal = null; sim.tick += 20; r.thinkAt = sim.tick;
  const after = []; run(sim, 30, () => { fed(r); r.tired = 0; after.push(r.why); return false; });
  assert.equal(r.hm.spots.length, 0, 'it found the place empty and forgot it');
  assert.ok(after.includes(WHY_RANGE), 'and ranged out to ground it had not searched: ' + [...new Set(after)].join(','));
});
test('round seven, waiting in ambush: a hungry hunter lies in wait by water where the plant eaters\' fresh scent lies; with the rule off it does not', () => {
  const scene = (ambush) => { const sim = stage({ costs: { ambush } }), [x, y] = landSpot(sim, 3), w = sim.world; sim.tick = 10;
    for (let c = 0; c < w.N; c++) if (!w.isWater(c) && w.water().d[c] <= 1.5 && Math.hypot((c % w.W + 0.5) * CELL - x, (((c / w.W) | 0) + 0.5) * CELL - y) < 200) w.scentPrey[c] = 3;
    const r = put(sim, 'tyrant', x, y); r.energy = r.eMax * 0.5; r.tired = 0; r.thinkAt = sim.tick;
    let waited = false; run(sim, 120, () => { fed(r); r.tired = 0; if (r.why === WHY_AMBUSH && r.state === IDLE) waited = true; return waited; });
    return { waited, set: sim.tally[r.k].ambushes }; };
  const on = scene(1), off = scene(0);
  assert.ok(on.waited && on.set >= 1, 'it lay in wait: ' + JSON.stringify(on)); assert.ok(!off.waited && off.set === 0, 'not with the rule off');
});
test('round seven, hunting by night: a raptor sleeps by day and stays up by night; with the rule off it rests as much by night as by day', () => {
  const scene = (nightHunt) => { const sim = stage({ costs: { nightHunt } }), [x, y] = landSpot(sim, 5), r = put(sim, 'raptor', x, y); let day = 0, dayN = 0, night = 0, nightN = 0;
    run(sim, TPD * 4, () => { fed(r); r.energy = r.eMax; if (sim.light > 0.6) { dayN++; if (r.state === REST) day++; } else if (sim.light < 0.3) { nightN++; if (r.state === REST) night++; } return false; });
    return { day: day / dayN, night: night / nightN }; };
  const on = scene(1), off = scene(0);
  assert.ok(on.day > on.night + 0.25, 'it sleeps by day: ' + JSON.stringify(on)); assert.ok(Math.abs(off.day - off.night) < on.day - on.night, 'more than with the rule off: ' + JSON.stringify(off));
});
test('round seven, finish the hunt before sleeping: a worn hunter on a hunt keeps on with the rule, and lies down without it', () => {
  const scene = (huntFinish) => { const sim = stage({ costs: { huntFinish } }), [x, y] = landSpot(sim, 5); sim.tick = 10;
    const r = put(sim, 'raptor', x, y), p = put(sim, 'runner', x + 50, y, 0.3); p.thinkAt = 1e9; p.state = 2;
    r.energy = r.eMax * 0.2; r.tired = 1.2; r.wind = 1; r.state = STALK; r.target = p; r.until = sim.tick + 70; r.thinkAt = sim.tick;
    sim.step(); return { state: r.state, kept: sim.tally[r.k].keptHunting }; };
  const on = scene(1), off = scene(0);
  assert.ok((on.state === STALK || on.state === CHASE) && on.kept === 1, 'it keeps on: ' + JSON.stringify(on)); assert.equal(off.state, REST, 'without the rule it lies down');
});
test('round seven, grounds only if no mate: a ready female drifts toward the ground only after a day with no male, and still eats on the way; one far from the ground lays where she is', () => {
  const scene = (groundsWay, hungry) => { const sim = stage({ costs: { breedGrounds: 1, groundsWay } }), [x, y] = landSpot(sim, 6), w = sim.world; sim.tick = 10;
    const F = put(sim, 'runner', x, y, 1, { set: { sex: 1 } }); F.lastBred = -1e9;
    sim.breeding = placeBreeding(sim); const g = sim.breeding[0]; F.x = g.x + 500 > w.width - 20 ? g.x - 500 : g.x + 500; F.y = g.y; F.cell = w.cellAt(F.x, F.y); F.thinkAt = sim.tick;
    const whys = [], ate = []; run(sim, TPD * 2, () => { F.water = 1; F.health = 1; F.tired = 0; F.energy = F.eMax * (hungry && sim.tick > TPD * 1.3 ? 0.62 : 0.95); whys.push(F.why); if (sim.tick > TPD * 1.4 && Math.hypot(F.x - g.x, F.y - g.y) > GROUND_R) ate.push(F.state === GRAZE); return false; });
    const firstDrift = whys.findIndex((v) => v === WHY_DRIFT || v === 53); return { firstDrift, ate: ate.includes(true) }; };
  const his = scene(1, false), r6 = scene(0, false), hisHungry = scene(1, true), r6Hungry = scene(0, true);
  assert.ok(his.firstDrift > TPD * 0.8, 'his way: she waits about a day for a male first: ' + his.firstDrift); assert.ok(r6.firstDrift >= 0 && r6.firstDrift < 10, 'round six: she sets out at once');
  assert.ok(hisHungry.ate, 'his way: she eats on the way'); assert.ok(!r6Hungry.ate, 'round six: while ready the trip comes before eating');
  // (carrying eggs far from the ground: his way she lays where she is)
  const sim = stage({ costs: { breedGrounds: 1, groundsWay: 1 } }), w = sim.world, [x0, y0] = landSpot(sim, 6), F = put(sim, 'runner', x0, y0, 1, { set: { sex: 1 } }); sim.breeding = placeBreeding(sim); const g = sim.breeding[0];
  F.x = g.x + 500 > w.width - 20 ? g.x - 500 : g.x + 500; F.y = g.y; F.cell = w.cellAt(F.x, F.y); F.energy = F.eMax; F.lastBred = sim.tick; F.gravid = sim.tick + 2;
  run(sim, TPD * 2, () => { fed(F); return F.nest !== null; });
  assert.ok(F.nest !== null && Math.hypot(F.nest.x - g.x, F.nest.y - g.y) > GROUND_R * 2, 'she laid where she was');
});
test('round seven, less death on the full-size land too: at 0 the hand spares no one on the full-size land, and still does on a quarter', () => {
  for (const [scale, want] of [[1, false], [0.25, true]]) {
    const sim = makeSim({ seed: 6, world: { scale }, costs: { handDeath: 1, handFull: 0 } }), k = kindIndex('runner'); sim.few[k] = 0.8;
    const a = sim.animals.find((b) => b.k === k); let spared = 0; for (let i = 0; i < 50; i++) { a.alive = true; die(sim, a, 1); if (a.alive) spared++; }
    assert.equal(spared > 0, want, 'scale ' + scale + ': spared ' + spared);
  }
});
test('round seven, dome-heads fight back: at 1 a run\'s dome-heads start with more attack, armour and boldness; at 0 as before', () => {
  const k = kindIndex('domehead'), g0 = genesOf(SPECIES[k]), on = makeSim({ seed: 6, costs: { domeTough: 1 } }), off = makeSim({ seed: 6, costs: { domeTough: 0 } });
  const b1 = on.lines.find((l) => l.k === k).base, b0 = off.lines.find((l) => l.k === k).base;
  assert.ok(Math.abs(b1[G.attack] - g0[G.attack] - 0.25) < 1e-6 && Math.abs(b1[G.armour] - g0[G.armour] - 0.2) < 1e-6 && Math.abs(b1[G.boldness] - g0[G.boldness] - 0.2) < 1e-6);
  assert.equal(b0[G.attack], g0[G.attack]);
});
test('round seven, the herd moves off after a kill, and its alarm rises: they walk away from the kill; with the rules off they stay', () => {
  const scene = (moveOff) => { const sim = stage({ costs: { moveOff, herdCycle: 1 } }), [x, y] = landSpot(sim, 5); sim.tick = 10;
    const H = []; for (let i = 0; i < 6; i++) { const r = put(sim, 'runner', x + (i % 3) * 12, y + Math.floor(i / 3) * 12); r.energy = r.eMax; H.push(r); }
    run(sim, 4, () => { fed(...H); return false; }); die(sim, H[0], 3); const kx = H[0].x, ky = H[0].y;
    let off = false, alarm = 0; run(sim, 60, () => { fed(...H); for (const r of H) { if (r.alive && r.why === WHY_MOVE_OFF) off = true; if (r.alarm > alarm) alarm = r.alarm; } return false; });
    const d = H.slice(1).reduce((s, r) => s + Math.hypot(r.x - kx, r.y - ky), 0) / 5;
    return { off, d, alarm }; };
  const on = scene(1), offRule = scene(0);
  assert.ok(on.off && on.d > 150, 'they moved off: ' + JSON.stringify(on)); assert.ok(!offRule.off && offRule.d < on.d - 80, 'without it they did not: ' + JSON.stringify(offRule));
  assert.ok(on.alarm >= 0.4, 'the kill alarmed them');
  assert.ok(Math.abs(cycleOf(0, 1) - 2) < 1e-9 && Math.abs(cycleOf(1 / 3, 1) - 1) < 1e-9 && Math.abs(cycleOf(1, 1) - 0.33) < 1e-9, 'calm, they keep twice as far apart; fully alarmed, a third');
});
test('round seven, keep near the three-horns: a dome-head herd that sees a three-horn drifts to it and keeps by it; and a hunter counts the danger round its prey', () => {
  const scene = (mingle) => { const sim = stage({ costs: { mingle } }), [x, y] = landSpot(sim, 6); sim.tick = 10;
    const h = put(sim, 'horned', x, y); h.thinkAt = 1e9; h.state = 2; const dx = x < sim.world.width / 2 ? 120 : -120;
    const D = [0, 1, 2, 3].map((i) => put(sim, 'domehead', x + dx + (i % 2) * 10, y + (i >> 1) * 10)), d = D[0];   // (a herd of its own: the herd drifts there together)
    let ming = false; run(sim, 80, () => { for (const b of D) { fed(b); b.energy = b.eMax; } if (D.some((b) => b.why === WHY_MINGLE)) ming = true; return false; });
    return { ming, d: Math.hypot(d.x - h.x, d.y - h.y) }; };
  const on = scene(1), off = scene(0);
  assert.ok(on.ming && on.d < off.d - 40, 'it went to the three-horn: ' + JSON.stringify(on) + ' against ' + JSON.stringify(off)); assert.ok(!off.ming, 'not with the rule off');
});
test('round seven, the run log and the stories say what the new rules add', () => {
  const cols = logColumns([0, 2]).map((c) => c[0]);
  for (const c of ['hunts_at_night', 'hunt_memory_trips', 'ambushes', 'ambush_kills', 'hunts_kept_through_tiredness', 'matings_on_the_way', 'moved_off_after_kill', 'wandered_away', 'herd_spacing', 'near_armed_herd', 'alarm']) assert.ok(cols.includes(c), c);
  const L = storyLines([[0, EV.MATED, 1, 0, 5], [1, EV.KILL, 2, 3, 6], [2, EV.AMBUSHED, 0, 0, 7], [3, EV.MOVED_OFF, 0, 0, 0]], { kindName: () => 'runner', causes: CAUSES, when: () => 'now' });
  assert.ok(/found a mate on the way/.test(L[0]) && /young runner.*by night/.test(L[1]) && /ambush/.test(L[2]) && /moved off with its herd/.test(L[3]), L.join(' / '));
  // (a whole year with every round-seven rule on runs, and the log row is as long as its columns)
  const sim = makeSim({ seed: 4, world: { scale: 0.25 }, costs: { reachSmall: 1, huntMemory: 1, ambush: 1, nightHunt: 1, huntFinish: 1, breedGrounds: 1, groundsWay: 1, handFull: 0, domeTough: 1, moveOff: 1, wanderAway: 1, mingle: 1, herdCycle: 1 } });
  for (let i = 0; i < TPY; i++) sim.step();
  assert.equal(sim.log.rows[0].length, sim.log.cols.length);
});

// ---------------------------------------------------------------- round seven, the game's maker's reply to the situation ----
import { WHY_TO_MOTHER, WHY_TO_WATERHOLE } from '../behaviour.js?v=15';
test('round seven, runners grow up fast: at 1 a runner grows up in 60% of the time; other kinds as before', () => {
  const a = makeSim({ seed: 5, world: { scale: 0.25 }, costs: { fastYoung: 0 } }), b = makeSim({ seed: 5, world: { scale: 0.25 }, costs: { fastYoung: 1 } }), r = kindIndex('runner'), h = kindIndex('horned');
  const gs = (sim, k) => sim.animals.find((x) => x.k === k).growSteps;
  assert.ok(Math.abs(gs(b, r) / gs(a, r) - 0.6) < 0.05, 'runner ' + (gs(b, r) / gs(a, r)).toFixed(2)); assert.equal(gs(b, h), gs(a, h));
});
test('round seven, packs attack from the sides with blows by angle: a hungry raptor pack sets out to take down a lone three-horn and strikes its flanks, never its horned front; with the rules off it leaves it alone', () => {
  const scene = (on) => { const sim = stage({ costs: { takeDown: 1, angles: on, packFlank: on, huntFinish: on } }), [x, y] = landSpot(sim, 6); sim.tick = 10;
    const h = put(sim, 'horned', x, y); h.energy = h.eMax;
    const R = [0, 1, 2, 3, 4].map((i) => { const r = put(sim, 'raptor', x + 90 + (i % 3) * 8, y + 60 + (i >> 1) * 8); r.energy = r.eMax * 0.3; r.tired = 0; return r; });
    run(sim, 120, () => { for (const r of R) if (r.alive) r.water = 1; return !h.alive; });
    const Y = sim.tally[R[0].k]; return { set: Y.takedowns, side: Y.sideBlows, front: Y.frontBlows }; };
  const on = scene(1), off = scene(0);
  assert.ok(on.set >= 1 && on.side > 0 && on.front === 0, JSON.stringify(on)); assert.ok(off.set === 0 && off.side === 0, JSON.stringify(off));
});
test('round seven, young stay with the herd: a young runner that sees a raptor runs to its mother; with the rule off it runs away on its own', () => {
  const scene = (youngStay) => { const sim = stage({ costs: { youngStay } }), [x, y] = landSpot(sim, 6); sim.tick = 10;
    const m = put(sim, 'runner', x, y, 1, { set: { sex: 1 } }); m.energy = m.eMax; const kid = put(sim, 'runner', x + 30, y, 0.05); kid.momRef = m; m.dependents = 1; kid.energy = kid.eMax;
    const r = put(sim, 'raptor', x + 150, y); r.energy = r.eMax; r.thinkAt = 1e9; r.state = 7; r.target = kid; r.until = 1e9; kid.thinkAt = sim.tick; m.thinkAt = sim.tick;
    const whys = []; run(sim, 12, () => { fed(m, kid); whys.push(kid.why); return false; }); return whys; };
  assert.ok(scene(1).includes(WHY_TO_MOTHER), 'with the rule it runs to its mother'); assert.ok(!scene(0).includes(WHY_TO_MOTHER) && scene(0).includes(6), 'without it, it flees alone');
});
test('round seven, head for water holes and herd grounds: a hungry tyrant with nothing in sight sets out for a water hole and keeps to it', () => {
  const sim = stage({ costs: { huntWater: 1 } }), [x, y] = landSpot(sim, 12); sim.tick = 10;
  const t = put(sim, 'tyrant', x, y); t.energy = t.eMax * 0.4; t.thinkAt = sim.tick;
  const goals = []; run(sim, 40, () => { fed(t); t.tired = 0; if (t.why === WHY_TO_WATERHOLE) goals.push(Math.round(t.tx) + ',' + Math.round(t.ty)); return false; });
  assert.ok(goals.length > 3, 'it headed for a water hole: ' + goals.length); assert.equal(new Set(goals).size, 1, 'one destination, kept: ' + [...new Set(goals)].join(' '));
  assert.ok(sim.tally[t.k].waterGoals >= 1);
});
test('round seven, sure meat first: over a year on a quarter of the land, hunters take sure meat over a chancy hunt; with the rule off never', () => {
  const run1 = (riskFree) => { const sim = makeSim({ seed: 2001, world: { scale: 0.25 }, costs: { riskFree } }); for (let i = 0; i < TPY * 2; i++) sim.step(); return sim.log.rows.reduce((s, r) => s + r[sim.log.cols.findIndex((c) => c[0] === 'sure_meat')], 0); };
  assert.ok(run1(1) > 0); assert.equal(run1(0), 0);
});
test('round seven, smarter hunters on the full-size land too: at 0 the smarter-hunter rules work only on smaller land', () => {
  assert.equal(makeSim({ seed: 3, costs: { smartFull: 0 } }).smart, false); assert.equal(makeSim({ seed: 3, world: { scale: 0.25 }, costs: { smartFull: 0 } }).smart, true); assert.equal(makeSim({ seed: 3 }).smart, false, 'the lab\'s default since the round\'s batches: only on smaller land');
  const shift = (smartFull) => { const sim = stage({ world: { scale: 1 }, costs: { nightHunt: 1, smartFull } }), [x, y] = landSpot(sim, 5), r = put(sim, 'raptor', x, y); let d = 0, dn = 0, n = 0, nn = 0;
    run(sim, TPD * 4, () => { fed(r); r.energy = r.eMax; if (sim.light > 0.6) { dn++; if (r.state === REST) d++; } else if (sim.light < 0.3) { nn++; if (r.state === REST) n++; } return false; }); return d / dn - n / nn; };
  assert.ok(shift(1) > shift(0) + 0.2, 'it shifts its sleep to the day only with the rule working: ' + shift(1).toFixed(2) + ' against ' + shift(0).toFixed(2));
});

// ---------------------------------------------------------------- round eight, the game's maker's answers ----
import { WHY_TO_BORN, WHY_TO_MATES } from '../behaviour.js?v=15';
import { groundOf } from '../breeding.js?v=15';
import { landOf as landSize } from '../sim.js?v=15';
test('round eight, a blow from the side: with blows by angle, a raptor\'s blow on a three-horn\'s flank takes "A blow from the side" times a plain one', () => {
  const hit = (sideBlow) => { const sim = stage({ costs: { angles: 1, sideBlow } }), [x, y] = landSpot(sim, 6), h = put(sim, 'horned', x, y), r = put(sim, 'raptor', x, y + 6); let lost = 0;
    for (let i = 0; i < 40; i++) { h.x = x; h.y = y; h.h = 0; h.health = 1; h.state = 0; h.thinkAt = r.thinkAt = 1e9; r.x = x; r.y = y + 6; r.h = -Math.PI / 2; r.nextStrike = 0; r.state = CHASE; r.target = h; r.energy = r.eMax * 0.5; sim.step(); lost += 1 - h.health; } return lost; };
  const r3 = hit(3), r10 = hit(10);
  assert.ok(r3 > 0 && r10 / r3 > 2.5 && r10 / r3 < 5, 'ten times against three times: ' + (r10 / r3).toFixed(2));
});
test('round eight, runners grow up fast: by default a runner grows up in 80% of the time', () => {
  const a = makeSim({ seed: 5, world: { scale: 0.25 }, costs: { fastYoung: 0 } }), b = makeSim({ seed: 5, world: { scale: 0.25 } }), r = kindIndex('runner');
  const gs = (sim) => sim.animals.find((x) => x.k === r).growSteps;
  assert.ok(Math.abs(gs(b) / gs(a) - 0.8) < 0.02, 'runner ' + (gs(b) / gs(a)).toFixed(2));
});
test('round eight, both sexes alike: a fed grown male with no ready female near waits as long as a female before he heads for the ground; in round seven\'s way he went at once', () => {
  const scene = (groundsBoth) => { const sim = stage({ costs: { breedGrounds: 1, groundsWay: 1, groundsBoth, groundsWait: 1 } }), [x, y] = landSpot(sim, 6), w = sim.world; sim.tick = 10;
    const M = put(sim, 'runner', x, y, 1, { set: { sex: 0 } }); sim.breeding = placeBreeding(sim); const g = sim.breeding[0]; M.x = g.x + 500 > w.width - 20 ? g.x - 500 : g.x + 500; M.y = g.y; M.cell = w.cellAt(M.x, M.y); M.homeX = M.x; M.homeY = M.y; M.thinkAt = sim.tick;
    const whys = []; run(sim, TPD * 2, () => { M.water = 1; M.health = 1; M.tired = 0; M.energy = M.eMax * 0.95; whys.push(M.why); return false; });
    return whys.findIndex((v) => v === WHY_DRIFT); };
  const both = scene(1), r7 = scene(0);
  assert.ok(r7 >= 0 && r7 < 10, 'round seven: at once (' + r7 + ')'); assert.ok(both > TPD * 0.8, 'both alike: after about a day (' + both + ')');
});
test('round eight, where the ground is: at 2 an animal\'s own ground is where it hatched; at 1 where it saw the most mates; at 0 its kind\'s', () => {
  const sim = stage({ costs: { breedGrounds: 1, groundsWay: 1, groundsAdapt: 2 } }), [x, y] = landSpot(sim, 6);
  const a = put(sim, 'runner', x, y); sim.breeding = placeBreeding(sim); assert.equal(groundOf(sim, a), sim.breeding[0], 'a first animal: its kind\'s ground');
  a.bornX = x + 30; a.bornY = y - 20; a.bornB = a.bank; const p = groundOf(sim, a); assert.ok(p.own === 2 && p.x === x + 30 && p.y === y - 20);
  sim.T.groundsAdapt = 0; assert.equal(groundOf(sim, a), sim.breeding[0]);
  // (at 1: it looks about, with three grown females near, and remembers where they were)
  sim.T.groundsAdapt = 1; a.sex = 0; const F = [0, 1, 2].map((i) => put(sim, 'runner', x + 60 + i * 5, y + 40, 1, { set: { sex: 1 } })); a.thinkAt = sim.tick; sim.step();
  const q = groundOf(sim, a); assert.ok(a.mgN === 3 && q.own === 1 && Math.abs(q.x - (x + 65)) < 15 && Math.abs(q.y - (y + 40)) < 15, 'remembered: ' + a.mgN + ' at ' + q.x.toFixed(0) + ',' + q.y.toFixed(0));
});
test('round eight, a smaller land for a handful: below a quarter the land shrinks to a quarter\'s crowding; off, at a quarter, or with Island time it does not', () => {
  const S = (scale, smallLand, island) => settingsWith({ world: { scale, smallLand }, costs: island ? { islandTime: 1 } : {} });
  const L = landSize(S(0.08, 1)); assert.ok(Math.abs(L.scale - 0.25) < 0.01 && L.w < 100 && L.w > 85, 'a handful: ' + L.w + ' x ' + L.h + ' at ' + L.scale.toFixed(3));
  assert.equal(landSize(S(0.08, 0)).w, 160); assert.equal(landSize(S(0.25, 1)).w, 160); assert.equal(landSize(S(0.08, 1, true)).w, 160);
  const sim = makeSim({ seed: 3, world: { scale: 0.08 } }); assert.ok(sim.world.width < 2000 && sim.animals.length > 60 && sim.animals.length < 130, sim.world.width + ' wide, ' + sim.animals.length + ' animals');
});
import { WHY_STAND, WHY_BEHIND, WHY_NO_CHANCE, WHY_STAND_WITH } from '../behaviour.js?v=15';
test('round eight, the dome comes in at puberty: at 1 a young dome-head has neither the dome nor its cost, a grown one both; at 2 the grown one runs as fast as without it and pays little food', () => {
  const k = kindIndex('domehead'), mk = (costs) => makeSim({ seed: 6, costs: { domeTough: 1, ...costs } });
  const pick = (sim, young) => sim.animals.find((a) => a.k === k && (young ? a.grow < 0.2 : a.grow >= 1 && sim.tick - a.born < 0.6 * a.lifeSteps));
  const r7 = mk({ domeWay: 0 }), p1 = mk({ domeWay: 1 }), p2 = mk({ domeWay: 2 }), none = makeSim({ seed: 6, costs: { domeTough: 0 } });
  const y7 = pick(r7, true), y1 = pick(p1, true), y0 = pick(none, true), g7 = pick(r7, false), g1 = pick(p1, false), g2 = pick(p2, false), g0 = pick(none, false);
  assert.ok(Math.abs(y1.restStep / y0.restStep - 1) < 0.02 && y1.restStep < y7.restStep && y1.strike < y7.strike, 'the young: as without the dome');
  assert.ok(Math.abs(g1.restStep / g7.restStep - 1) < 1e-9 && g1.strike === g7.strike, 'the grown: the dome and its full price');
  assert.ok(g2.strike === g7.strike && g2.restStep < g7.restStep && g2.vtop > g7.vtop, 'at 2: the dome, cheap and no slower');
  assert.ok(Math.abs(g2.vtop / g0.vtop - 1) < 0.1, 'about as fast as one without the dome');
});
test('round eight, mothers stand at the young one\'s side: a hunter after her young: she goes to its side and stands facing the hunter, it keeps behind her; at 0 she does not', () => {
  const scene = (standBy) => { const sim = stage({ costs: { standBy } }), [x, y] = landSpot(sim, 6); sim.tick = 10;
    const m = put(sim, 'duckbill', x, y, 1, { set: { sex: 1 } }), kid = put(sim, 'duckbill', x + 30, y, 0.08), r = put(sim, 'raptor', x + 90, y);
    kid.momRef = m; kid.mom = m.id; m.dependents = 1; m.kids = 1; m.careSteps = 1e6; r.energy = r.eMax * 0.3; r.state = STALK; r.target = kid; r.until = sim.tick + 70; r.thinkAt = 1e9;
    const whys = [], kw = []; run(sim, 12, () => { fed(m, kid); r.wind = 1; whys.push(m.why); kw.push(kid.why); return false; }); return { whys, kw, d: Math.hypot(m.x - kid.x, m.y - kid.y), stood: sim.tally[m.k].stoodBy }; };
  const on = scene(1), off = scene(0);
  assert.ok(on.whys.includes(WHY_STAND) && on.stood >= 1, 'she stands by it: ' + on.whys.join(' ')); assert.ok(on.d < 25, 'at its side: ' + on.d.toFixed(1));
  assert.ok(!off.whys.includes(WHY_STAND));
});
test('round eight, mothers size up the hunter: a runner mother runs, a dome-head alone against a pack runs, a three-horn against a lone tyrant stands, a duck-bill with herd mates against a pack stands and they stand with her', () => {
  const scene = (kind, mates, hk, nh) => { const sim = stage({ costs: { sizeUp: 1, handDeath: 0 } }), [x, y] = landSpot(sim, 6); sim.tick = 10;
    const m = put(sim, kind, x, y, 1, { set: { sex: 1 } }), kid = put(sim, kind, x + 10, y + 4, 0.1); kid.momRef = m; kid.mom = m.id; m.dependents = 1; m.kids = 1; m.careSteps = 1e6;
    const M = []; for (let i = 0; i < mates; i++) M.push(put(sim, kind, x - 15 + i * 12, y - 18));
    for (let i = 0; i < nh; i++) { const h = put(sim, hk, x + 110 + i * 8, y + (i - 1) * 14); h.energy = h.eMax * 0.3; h.state = STALK; h.target = kid; h.until = sim.tick + 70; h.thinkAt = sim.tick + 6; }
    const whys = new Set(), mw = new Set(); run(sim, 12, () => { fed(m, kid, ...M); whys.add(m.why); for (const b of M) mw.add(b.why); return false; }); return { whys, mw }; };
  assert.ok(scene('runner', 0, 'raptor', 1).whys.has(WHY_NO_CHANCE), 'a runner runs');
  assert.ok(scene('domehead', 0, 'raptor', 3).whys.has(WHY_NO_CHANCE), 'outnumbered, it runs');
  const h = scene('horned', 0, 'tyrant', 1); assert.ok(h.whys.has(WHY_STAND) && !h.whys.has(WHY_NO_CHANCE), 'a three-horn one on one stands');
  const d = scene('duckbill', 3, 'raptor', 3); assert.ok(d.whys.has(WHY_STAND) && d.mw.has(WHY_STAND_WITH), 'a duck-bill with her herd stands, and they with her');
});
test('round eight, the dome as the game\'s maker measured it: a hatchling stops nothing, a grown dome-head 15% from the side and 80% on its front arc', () => {
  const k = kindIndex('domehead'), sim = makeSim({ seed: 6 }), plain = (a) => Math.pow(a.m, 0.67);
  const y = sim.animals.filter((a) => a.k === k && a.grow < 1).sort((p, q) => p.grow - q.grow)[0], g = sim.animals.find((a) => a.k === k && a.grow >= 1);
  assert.ok(Math.abs(1 - plain(y) / y.tough - 0.15 * y.grow) < 1e-6 && y.frontK === 1, 'a young one: ' + (1 - plain(y) / y.tough).toFixed(3) + ' at ' + y.grow.toFixed(2) + ' grown (0 at hatching)');
  assert.ok(Math.abs(1 - plain(g) / g.tough - 0.15) < 1e-6, 'grown, from the side: 15%'); assert.ok(Math.abs(1 - plain(g) / g.tough * g.frontK - 0.8) < 1e-6, 'grown, on the front: 80%');
  const off = makeSim({ seed: 6, costs: { domeHis: 0 } }).animals.find((a) => a.k === k && a.grow >= 1); assert.equal(off.frontK, 1);
});
