// THE FARM ANIMALS' SOUNDS MOVED OUT FOR SHARING (src/audio/animalsounds.js; Pi Nebula's hens, sheep and cows on its
// planets read them too): frozen here as they were in src/audio/ambience.js before they moved, and ambience.js makes its
// own tables from them, so the town sounds exactly as before.
//   node --test mathwood-valley/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ANIMAL_CLIPS, ANIMAL_SOURCES, COW_BURST, FIRST_COWS, CALLS, PANNER, pickFrom, airCut as airCutShared, burstPlan as burstShared, clipExt as extShared } from '../src/audio/animalsounds.js';
import { CLIPS, SOURCES, BURST, AMB, pickClip, airCut, burstPlan, clipExt } from '../src/audio/ambience.js';

const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('the animals\' clips, callers, bursts and the numbers every clip plays by are the very ones the town had', () => {
  assert.deepEqual(ANIMAL_CLIPS, {
    chicken_hen_clucks: { level: 1 }, chicken_hen_squawk: { level: 1.35 }, chicken_rooster: { level: 0.8, rare: 100 },
    cow_moo_1: { level: 1 }, cow_herd_distant: { level: 1, rare: 70 },
    sheep_baa_1: { level: 0.9 }, sheep_baa_2: { level: 0.9 }, sheep_baa_3: { level: 0.9 },
  });
  assert.deepEqual(ANIMAL_SOURCES, {
    hens: { every: [5, 12], far: 34, ref: 3, level: 0.8, clips: [['chicken_hen_clucks', 1]] },
    rooster: { every: [60, 140], far: 120, ref: 6, level: 1, clips: [['chicken_rooster', 1]] },
    squawk: { far: 30, ref: 3, level: 0.75, clips: [['chicken_hen_squawk', 1]], again: 4 },
    sheep: { every: [9, 22], far: 75, ref: 5, level: 0.85, clips: [['sheep_baa_1', 1], ['sheep_baa_2', 1], ['sheep_baa_3', 1]] },
    cows: { far: 130, ref: 8, level: 0.95, clips: [['cow_moo_1', 1]] },
    herd: { every: [70, 160], far: 420, near: 110, ref: 70, level: 0.7, clips: [['cow_herd_distant', 1]] },
  });
  assert.deepEqual(COW_BURST, { quiet: [35, 120], answers: [0, 3], after: [0.5, 3.2], rate: [0.8, 1.15], calf: [1.1, 1.15], loud: [0.55, 1.05] });
  assert.deepEqual(FIRST_COWS, [8, 25]);
  assert.deepEqual(CALLS, { level: 0.55, voices: { gaming: 7, normal: 6, potato: 3 }, slower: { gaming: 1, normal: 1, potato: 1.6 }, gap: 0.9, rate: [0.94, 1.06], loud: [0.8, 1.1], air: { from: 25, top: 16000, low: 1800 } });
  assert.deepEqual(PANNER, { model: 'inverse', rolloff: 1, max: 10000, airQ: 0.5 });
});

test('the town\'s tables are made from them, in the same order (the timers draw their first waits in that order)', () => {
  // (the whole of each table as it was before the move, keys in their order: AMB in full, the rest's animal parts)
  assert.equal(JSON.stringify(AMB), JSON.stringify({ level: 0.55, duck: { music: 0.5, voice: 0.35 }, indoor: { level: 0.45, cut: 650 }, voices: { gaming: 7, normal: 6, potato: 3 },
    slower: { gaming: 1, normal: 1, potato: 1.6 }, gap: 0.9, rate: [0.94, 1.06], loud: [0.8, 1.1], air: { from: 25, top: 16000, low: 1800 }, panner: 'equalpower' }));
  assert.deepEqual(Object.keys(CLIPS).slice(0, 8), Object.keys(ANIMAL_CLIPS));
  assert.deepEqual(Object.keys(SOURCES).slice(0, 7), ['hens', 'rooster', 'squawk', 'sheep', 'cows', 'herd', 'horses']);
  for (const k of Object.keys(ANIMAL_CLIPS)) assert.equal(CLIPS[k], ANIMAL_CLIPS[k], k);
  for (const k of Object.keys(ANIMAL_SOURCES)) assert.equal(SOURCES[k], ANIMAL_SOURCES[k], k);
  assert.equal(BURST.cows, COW_BURST); assert.equal(BURST.first.cows, FIRST_COWS);
  assert.deepEqual(BURST.dogs, { quiet: [50, 150], answers: [1, 3], after: [0.15, 0.9] }); assert.deepEqual(BURST.first.dogs, [20, 45]);
  for (const k of ['voices', 'slower', 'rate', 'loud', 'air']) assert.equal(AMB[k], CALLS[k], k);
  assert.equal(airCut, airCutShared); assert.equal(burstPlan, burstShared); assert.equal(clipExt, extShared);
  // (and ambience.js keeps none of its own copies: its panner reads PANNER)
  const amb = src('audio/ambience.js');
  assert.match(amb, /from '\.\/animalsounds\.js';/);
  assert.doesNotMatch(amb, /chicken_hen_clucks: \{ level|hens: +\{ every|quiet: \[35, 120\]|function airCut|function burstPlan|function clipExt|p\.refDistance = ref; p\.rolloffFactor = 1;/);
  assert.match(amb, /p\.rolloffFactor = PANNER\.rolloff; p\.maxDistance = PANNER\.max;/);
});

test('a clip picked, a burst planned and the air\'s dulling go exactly as before (a seeded run, the values from before the move)', () => {
  let k = 7; const rand = () => ((k = (k * 1103515245 + 12345) % 2147483648) / 2147483648);
  const picks = []; let l = null; const lastAt = {}; let now = 0;
  const lists = [SOURCES.hens.clips, SOURCES.sheep.clips, SOURCES.rooster.clips, SOURCES.herd.clips, SOURCES.horses.clips];
  for (let i = 0; i < 40; i++) { const L = lists[i % lists.length]; const n = pickClip(L, l, now, lastAt, rand); picks.push(n); if (n) { lastAt[n] = now; l = n; } now += 13; }
  assert.deepEqual(picks, ['chicken_hen_clucks', 'sheep_baa_1', 'chicken_rooster', 'cow_herd_distant', 'horse_shake', 'chicken_hen_clucks', 'sheep_baa_3', null, null, 'horse_whinny_1',
    'chicken_hen_clucks', 'sheep_baa_3', 'chicken_rooster', 'cow_herd_distant', 'horse_whinny_2', 'chicken_hen_clucks', 'sheep_baa_2', null, null, 'horse_snort',
    'chicken_hen_clucks', 'sheep_baa_3', 'chicken_rooster', 'cow_herd_distant', 'horse_stomp_1', 'chicken_hen_clucks', 'sheep_baa_2', null, null, 'horse_snort_4',
    'chicken_hen_clucks', 'sheep_baa_3', 'chicken_rooster', 'cow_herd_distant', 'horse_snort', 'chicken_hen_clucks', 'sheep_baa_3', null, null, 'horse_stomp_1']);
  const bursts = []; for (let i = 0; i < 12; i++) bursts.push(burstPlan(3, rand).length);
  assert.deepEqual(bursts, [1, 1, 1, 1, 4, 1, 3, 2, 4, 4, 1, 3]);
  assert.deepEqual([5, 25, 26, 34, 50, 75, 110, 130, 420].map((d) => +airCut(d).toFixed(3)), [16000, 16000, 15324.394, 11408.464, 7464.264, 4778.445, 3135.61, 2609.254, 1800]);
  // (pickFrom over another table: Pi Nebula's, which has only the animals')
  assert.equal(pickFrom(ANIMAL_CLIPS, [['horse_snort', 1]], null), null);
  assert.equal(pickFrom(ANIMAL_CLIPS, [['chicken_rooster', 1]], null, 150, { chicken_rooster: 100 }), null, 'the rooster waits its 100 s');
});
