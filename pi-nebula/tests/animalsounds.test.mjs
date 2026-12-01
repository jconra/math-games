// THE PLANETS' HENS, SHEEP AND COWS, HEARD (CRITTERS, round five; the game's maker, 2026-12-01: "We should probably use
// the sounds for the animals too."): src/planet/animalsounds.js, Mathwood's own clips and ways (its numbers:
// mathwood-valley/src/audio/animalsounds.js, which its town reads too) played through the game's own sound player
// (src/sound.js sound.play, its rolloff and top). A stand-in sound player here writes down every call.
//   node --test pi-nebula/tests/animalsounds.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeLand } from '../src/planet/land.js';
import { kindOf, worldOf } from '../src/planet/kinds.js';
import { rng } from '../src/planet/noise.js';
import { HERD_WORLDS, HERDS, makeHerdsPlan } from '../src/planet/herdsplan.js';
import { wreckSite } from '../src/planet/wreck.js';
import { makeAnimalSounds, clipsOf, hearAnimals, CALLERS, TIER, GROUP, UP } from '../src/planet/animalsounds.js';
import { ANIMAL_CLIPS, ANIMAL_SOURCES, COW_BURST, FIRST_COWS, CALLS, PANNER, airCut } from '../../mathwood-valley/src/audio/animalsounds.js';
import { SOURCES, CLIPS, BURST, AMB } from '../../mathwood-valley/src/audio/ambience.js';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const DUR = { chicken_hen_clucks: 1.9, chicken_hen_squawk: 2.5, chicken_rooster: 2.35, cow_moo_1: 2.81, cow_herd_distant: 3, sheep_baa_1: 0.87, sheep_baa_2: 1.5, sheep_baa_3: 0.94 };
// a stand-in for the game's sound player: what was fetched, and every clip played (with the clock's time it was asked)
function fakeSound({ audible = true } = {}) {
  const S = { loads: [], plays: [], on: audible, now: 0, has: (n) => S.loads.some(([m]) => m === n), length: (n) => DUR[n.replace('animal:', '')] || 1 };
  S.load = (name, url) => { S.loads.push([name, url]); return Promise.resolve(); };
  S.audible = () => S.on;
  S.play = (name, o) => { if (!S.on) return null; S.plays.push({ name: name.replace('animal:', ''), t: S.now + (o.delay || 0), ...o }); return { stop() {}, volume() {} }; };
  return S;
}
// a flock or herd standing still: [{ deer: [{ x, z, state }], mid }]
const herdAt = (x, z, n = 5, spread = 2) => ({ mid: { x, z }, deer: Array.from({ length: n }, (_, i) => ({ x: x + Math.cos(i * 2.4) * spread * (i / n), z: z + Math.sin(i * 2.4) * spread * (i / n), state: 'stand' })) });
// run the sounds `secs` seconds at 30 frames a second; o(t) gives the frame's { herds, at, ears }
function run(A, S, secs, o) { for (let f = 0; f < secs * 30; f++) { S.now = f / 30; A.update(1 / 30, o(S.now)); } }
const gaps = (ts) => ts.slice(1).map((t, i) => t - ts[i]);
const ground = (x, z) => 0.05 * x - 0.03 * z;

test('Mathwood\'s own numbers: the town reads the very tables the planets do; the deer have no sound', () => {
  for (const k of Object.keys(ANIMAL_SOURCES)) assert.equal(SOURCES[k], ANIMAL_SOURCES[k], k);
  for (const k of Object.keys(ANIMAL_CLIPS)) assert.equal(CLIPS[k], ANIMAL_CLIPS[k], k);
  assert.equal(BURST.cows, COW_BURST); assert.equal(BURST.first.cows, FIRST_COWS);
  for (const k of ['voices', 'slower', 'gap', 'rate', 'loud', 'air', 'level']) assert.equal(AMB[k], CALLS[k], k);
  assert.deepEqual(CALLERS, { hen: ['hens', 'rooster', 'squawk'], sheep: ['sheep'], cow: ['cows', 'herd'], deer: [] });
  assert.deepEqual(TIER, { low: 'potato', medium: 'normal', high: 'gaming' });
  assert.equal(GROUP, 'effects');
  assert.deepEqual(UP, { hens: 0.8, rooster: 0.8, squawk: 0.8, sheep: 0.8, cows: 1.3, herd: 2 });
  // (Mathwood's deer make no sound and it has no clip for one)
  assert.ok(!Object.keys(CLIPS).some((n) => /^(deer|stag)[_.]/.test(n)) && !fs.readdirSync(new URL('../../mathwood-valley/sounds/', import.meta.url)).some((f) => /^(deer|stag)[_.]/.test(f)));
});

test('each world fetches only its own animal\'s clips (the deer\'s, the moon\'s: none), Mathwood\'s files', () => {
  assert.deepEqual(clipsOf('hen'), ['chicken_hen_clucks', 'chicken_rooster', 'chicken_hen_squawk']);
  assert.deepEqual(clipsOf('sheep'), ['sheep_baa_1', 'sheep_baa_2', 'sheep_baa_3']);
  assert.deepEqual(clipsOf('cow'), ['cow_moo_1', 'cow_herd_distant']);
  assert.deepEqual(clipsOf('deer'), []);
  for (const e of [...new Set(Object.values(HERD_WORLDS).map((w) => w.animal))]) {
    const S = fakeSound(), A = makeAnimalSounds({ sound: S, animal: e, base: 'http://h/mathwood-valley/', ext: '.ogg' });
    if (e === 'deer') { assert.equal(A, null); assert.equal(S.loads.length, 0); continue; }
    assert.deepEqual(S.loads, clipsOf(e).map((n) => ['animal:' + n, `http://h/mathwood-valley/sounds/${n}.ogg`]), e);
    for (const n of clipsOf(e)) assert.ok(fs.existsSync(new URL(`../../mathwood-valley/sounds/${n}.ogg`, import.meta.url)) && fs.existsSync(new URL(`../../mathwood-valley/sounds/${n}.m4a`, import.meta.url)), n);
  }
  // (Safari: the .m4a)
  const S = fakeSound(); makeAnimalSounds({ sound: S, animal: 'sheep', base: 'http://h/mw', ext: '.m4a' });
  assert.equal(S.loads[0][1], 'http://h/mw/sounds/sheep_baa_1.m4a');
  // (the planet makes them only where there are herds, from the herds' own animal; the moon has none)
  const planet = read('src/planet/planet.js');
  assert.match(planet, /const calls = herds \? makeAnimalSounds\(\{ sound, animal: herds\.animal, quality,/);
});

test('the hens: a cluck every 5 to 12 s from a hen within 34 m of her, none past it; the rooster now and then (60 to 140 s), never within 100 s', () => {
  const S = fakeSound(), A = makeAnimalSounds({ sound: S, animal: 'hen', ext: '.ogg', ground, curve: 0.5 / 18000, rand: rng(3) });
  const flock = herdAt(40, -12, 6), her = { x: 20, z: -12 };
  run(A, S, 1500, () => ({ herds: [flock], at: her, ears: { x: 20, y: 2, z: -16 } }));
  const clucks = S.plays.filter((p) => p.name === 'chicken_hen_clucks'), crows = S.plays.filter((p) => p.name === 'chicken_rooster');
  assert.ok(clucks.length >= 1500 / 12 - 3 && clucks.length <= 1500 / 5 + 3, 'clucks ' + clucks.length);
  // (one due within 0.9 s of the rooster's crow can't start: it tries again 3 s on)
  for (const g of gaps(clucks.map((p) => p.t))) assert.ok(g >= 0.9 - 1e-6 && g <= 12 + 3 + 1e-6, 'a cluck after ' + g.toFixed(2));
  assert.ok(gaps(clucks.map((p) => p.t)).filter((g) => g >= 5 - 1e-6 && g <= 12 + 1e-6).length >= clucks.length * 0.8, 'mostly 5 to 12 s apart');
  assert.ok(crows.length >= 1500 / 140 - 2 && crows.length <= 1500 / 100 + 1, 'crows ' + crows.length);
  for (const g of gaps(crows.map((p) => p.t))) assert.ok(g >= 100, 'the rooster again after ' + g.toFixed(1));
  // (each from a hen of the flock: there, over the ground, a little over its back, dropped by the planet's curve as it is drawn;
  // as loud as Mathwood's: the bus's level, the hens' and the clip's, a touch louder or softer; Mathwood's falloff, through
  // the game's 'effects')
  for (const p of [...clucks, ...crows]) {
    const h = flock.deer.find((d) => Math.abs(d.x - p.at.x) < 1e-9 && Math.abs(d.z - p.at.z) < 1e-9); assert.ok(h, 'from a hen');
    const dd = (p.at.x - 20) ** 2 + (p.at.z + 16) ** 2;
    assert.ok(Math.abs(p.at.y - (ground(h.x, h.z) + 0.8 - dd * 0.5 / 18000)) < 1e-9);
    const key = p.name === 'chicken_rooster' ? 'rooster' : 'hens', k = p.volume / (CALLS.level * ANIMAL_SOURCES[key].level * ANIMAL_CLIPS[p.name].level);
    assert.ok(k >= CALLS.loud[0] - 1e-9 && k <= CALLS.loud[1] + 1e-9 && p.rate >= CALLS.rate[0] && p.rate <= CALLS.rate[1]);
    assert.equal(p.near, ANIMAL_SOURCES[key].ref); assert.equal(p.rolloff, PANNER.rolloff); assert.equal(p.far, PANNER.max); assert.equal(p.group, 'effects'); assert.equal(p.topQ, PANNER.airQ);
    const d = Math.hypot(p.at.x - her.x, p.at.z - her.z), f = airCut(d); assert.equal(p.top, f < CALLS.air.top ? f : 0);
  }
  // 40 m from the hens: no cluck (34 m), the rooster still (120 m)
  const S2 = fakeSound(), A2 = makeAnimalSounds({ sound: S2, animal: 'hen', ext: '.ogg', rand: rng(4) });
  run(A2, S2, 600, () => ({ herds: [herdAt(0, 40, 6, 1)], at: { x: 0, z: 0 } }));
  assert.equal(S2.plays.filter((p) => p.name === 'chicken_hen_clucks').length, 0);
  assert.ok(S2.plays.filter((p) => p.name === 'chicken_rooster').length >= 3);
});

test('a hen that starts to run squawks, if she is within 30 m and none squawked in the last 4 s (one already running when first heard: not)', () => {
  const S = fakeSound(), A = makeAnimalSounds({ sound: S, animal: 'hen', ext: '.ogg', rand: rng(5) });
  const F = herdAt(10, 0, 6, 3), far = herdAt(0, 35, 2, 0.5); far.deer[1].state = 'run';
  const her = { x: 0, z: 0 };
  const set = (t) => {
    // (hen 0 runs at 2 s; hen 1 at 3 s (within 4 s of the first: no squawk); hen 2 at 7 s; the far flock's hen 0 at 12 s)
    F.deer[0].state = t >= 2 ? 'run' : 'stand'; F.deer[1].state = t >= 3 ? 'run' : 'stand'; F.deer[2].state = t >= 7 ? 'run' : 'peck';
    far.deer[0].state = t >= 12 ? 'run' : 'stand';
    F.deer[5].state = 'run';   // (running as she is first heard, 10 m off: never squawks)
    return { herds: [F, far], at: her };
  };
  run(A, S, 15, set);
  const sq = S.plays.filter((p) => p.name === 'chicken_hen_squawk');
  assert.equal(sq.length, 2, JSON.stringify(sq.map((p) => p.t)));
  assert.ok(Math.abs(sq[0].t - 2.02) < 0.05 && sq[0].at.x === F.deer[0].x, 'the first runner, as it starts');
  assert.ok(Math.abs(sq[1].t - 7.02) < 0.05 && sq[1].at.x === F.deer[2].x, 'the third (the second was within 4 s)');
  for (const p of sq) { const k = p.volume / (CALLS.level * 0.75 * 1.35); assert.ok(k >= CALLS.loud[0] - 1e-9 && k <= CALLS.loud[1] + 1e-9 && p.near === 3); }
});

test('the sheep: a baa every 9 to 22 s from a sheep within 75 m, never the same baa twice running', () => {
  const S = fakeSound(), A = makeAnimalSounds({ sound: S, animal: 'sheep', ext: '.ogg', rand: rng(6) });
  const fl = herdAt(0, 60, 5, 4);
  run(A, S, 1200, () => ({ herds: [fl], at: { x: 0, z: 0 } }));
  const baa = S.plays; assert.ok(baa.length >= 1200 / 22 - 2 && baa.length <= 1200 / 9 + 2, 'baas ' + baa.length);
  for (const g of gaps(baa.map((p) => p.t))) assert.ok(g >= 9 - 1e-6 && g <= 22 + 1e-6, 'a baa after ' + g.toFixed(2));
  for (let i = 1; i < baa.length; i++) assert.notEqual(baa[i].name, baa[i - 1].name);
  assert.deepEqual([...new Set(baa.map((p) => p.name))].sort(), ['sheep_baa_1', 'sheep_baa_2', 'sheep_baa_3']);
  for (const p of baa) assert.ok(p.near === 5 && fl.deer.some((d) => d.x === p.at.x && d.z === p.at.z));
  // 80 m off: none
  const S2 = fakeSound(), A2 = makeAnimalSounds({ sound: S2, animal: 'sheep', ext: '.ogg', rand: rng(6) });
  run(A2, S2, 300, () => ({ herds: [herdAt(0, 80, 5, 1)], at: { x: 0, z: 0 } }));
  assert.equal(S2.plays.length, 0);
});

test('the cows call in bursts: the first 8 to 25 s in, up to three answering 0.5 to 3.2 s apart from cows near the first, then 35 to 120 s quiet; each cow its own pitch, kept', () => {
  const S = fakeSound(), A = makeAnimalSounds({ sound: S, animal: 'cow', ext: '.ogg', rand: rng(7) });
  const herd = herdAt(30, 40, 5, 6), herd2 = herdAt(-60, 90, 4, 6), rates = new Map();
  run(A, S, 2400, () => ({ herds: [herd, herd2], at: { x: 0, z: 0 } }));
  const moos = S.plays.filter((p) => p.name === 'cow_moo_1');
  // (a burst: calls asked on the same frame, each a little after the one before)
  const bursts = []; for (const p of moos) { const b = bursts[bursts.length - 1]; if (b && Math.abs((p.t - p.delay) - (b[0].t - b[0].delay)) < 1e-6) b.push(p); else bursts.push([p]); }
  assert.ok(bursts[0][0].t >= FIRST_COWS[0] && bursts[0][0].t <= FIRST_COWS[1] + 0.1, 'the first at ' + bursts[0][0].t.toFixed(1));
  assert.ok(bursts.length >= 2400 / 125 && bursts.length <= 2400 / 35 + 1, 'bursts ' + bursts.length);
  let answered = 0;
  for (const b of bursts) {
    assert.ok(b.length <= 1 + COW_BURST.answers[1]);
    for (let i = 1; i < b.length; i++) { const g = b[i].delay - b[i - 1].delay; assert.ok(g >= COW_BURST.after[0] - 1e-9 && g <= COW_BURST.after[1] + 1e-9, 'an answer after ' + g); answered++; }
    // (the answers from cows within 45 m of the first; all of one herd here)
    const cow = (p) => [...herd.deer, ...herd2.deer].find((d) => d.x === p.at.x && d.z === p.at.z);
    for (const p of b) { assert.ok(cow(p)); assert.ok(Math.hypot(p.at.x - b[0].at.x, p.at.z - b[0].at.z) < 45); assert.equal(p.at.y, 1.3); }
    for (const p of b) { const c = cow(p); if (rates.has(c)) assert.equal(rates.get(c), p.rate, 'its own pitch, kept'); rates.set(c, p.rate); assert.ok(p.rate >= 0.8 && p.rate <= 1.15); }
    for (const p of b) { const k = p.volume / (CALLS.level * 0.95); assert.ok(k >= COW_BURST.loud[0] - 1e-9 && k <= COW_BURST.loud[1] + 1e-9); assert.equal(p.near, 8); }
  }
  assert.ok(answered > 0, 'some answer');
  for (const g of gaps(bursts.map((b) => b[0].t - b[0].delay))) assert.ok(g >= COW_BURST.quiet[0] - 1e-6 && g <= COW_BURST.quiet[1] + 4 + 1e-6, 'quiet ' + g.toFixed(1));
  // none from past 130 m
  const S2 = fakeSound(), A2 = makeAnimalSounds({ sound: S2, animal: 'cow', ext: '.ogg', rand: rng(8) });
  run(A2, S2, 400, () => ({ herds: [herdAt(0, 135, 4, 1)], at: { x: 0, z: 0 } }));
  assert.equal(S2.plays.filter((p) => p.name === 'cow_moo_1').length, 0);
});

test('the far herd lowing: from a cow herd 110 to 420 m from her, every 70 to 160 s, never within 70 s; not from a nearer herd', () => {
  const S = fakeSound(), A = makeAnimalSounds({ sound: S, animal: 'cow', ext: '.ogg', ground, rand: rng(9) });
  const near = herdAt(0, 60, 3, 1), farH = herdAt(250, 0, 4, 4);
  run(A, S, 2000, () => ({ herds: [near, farH], at: { x: 0, z: 0 } }));
  const low = S.plays.filter((p) => p.name === 'cow_herd_distant');
  assert.ok(low.length >= 2000 / 160 - 2 && low.length <= 2000 / 70 + 1, 'lowing ' + low.length);
  for (const g of gaps(low.map((p) => p.t))) assert.ok(g >= 70 - 1e-6 && g <= 160 + 1e-6, 'again after ' + g.toFixed(1));
  const m = { x: farH.deer.reduce((s, d) => s + d.x, 0) / 4, z: farH.deer.reduce((s, d) => s + d.z, 0) / 4 };
  for (const p of low) { assert.ok(Math.abs(p.at.x - m.x) < 1e-9 && Math.abs(p.at.z - m.z) < 1e-9 && Math.abs(p.at.y - (ground(m.x, m.z) + 2)) < 1e-9, 'from where the far herd stands'); assert.equal(p.near, 70); assert.ok(p.top > 0 && p.top < 3000, 'dulled by the air'); }
  // (only nearer herds: no lowing)
  const S2 = fakeSound(), A2 = makeAnimalSounds({ sound: S2, animal: 'cow', ext: '.ogg', rand: rng(9) });
  run(A2, S2, 600, () => ({ herds: [near, herdAt(0, 100, 3, 1)], at: { x: 0, z: 0 } }));
  assert.equal(S2.plays.filter((p) => p.name === 'cow_herd_distant').length, 0);
});

test('heard only while allowed: not before the game may make sound, not while muted, not with the row Off, not unless she is outside on foot; their clocks wait meanwhile', () => {
  const flock = herdAt(5, 5, 6, 2);
  for (const [why, o, audible] of [['not allowed sound yet, or muted', () => ({ herds: [flock], at: { x: 0, z: 0 } }), false], ['the row Off', () => ({ herds: null, at: { x: 0, z: 0 } }), true], ['inside, or in the air', () => ({ herds: [flock], at: null }), true]]) {
    const S = fakeSound({ audible }), A = makeAnimalSounds({ sound: S, animal: 'hen', ext: '.ogg', rand: rng(10) });
    const was = A.state().next;
    run(A, S, 300, o);
    assert.equal(S.plays.length, 0, why);
    assert.deepEqual(A.state().next, was, `${why}: the clocks waited`);
    // (then out: the next cluck no sooner than its wait left, not one at once for all the time indoors)
    const next = A.state().next.hens; S.on = true;
    run(A, S, 20, () => ({ herds: [flock], at: { x: 0, z: 0 } }));
    const first = S.plays.find((p) => p.name === 'chicken_hen_clucks');
    assert.ok(first && Math.abs(first.t - 0.02 - Math.max(0, next - 1 / 30)) < 0.07, `${why}: the first cluck after the wait left (${next}), at ${first && first.t}`);
  }
  // THE RULE FOR NOW (asked of the game's maker): heard only while she is outside on foot
  assert.equal(hearAnimals({ onFoot: true, outside: true }), true);
  assert.equal(hearAnimals({ onFoot: true, outside: false }), false);
  assert.equal(hearAnimals({ onFoot: false, outside: true }), false);
  assert.equal(hearAnimals({}), false);
  // (the rescue run passes where she is only then; the exploring run, never on foot, never; the planet passes no herds
  // while the row is Off)
  const rescue = read('src/rescue.js');
  assert.match(rescue, /heard = hearAnimals\(\{ onFoot, outside: !!\(opts\.outside && opts\.outside\(\)\) \}\);/);
  assert.match(rescue, /hearAt: heard \? F\.player\.pos : null/);
  assert.doesNotMatch(read('src/explore.js'), /hearAt/);
  assert.match(read('src/planet/planet.js'), /calls\.update\(dt, \{ herds: herds\.isOn \? herds\.plan\.herds : null, at: hearAt,/);
  // (the Planet Lab: from her on foot outside, the lab's camera flying about; the Medic flown, none)
  const lab = read('labs/planet/main.js');
  assert.match(lab, /hearAnimals\(\{ onFoot: true, outside: !LAB\.foot\.medic\.inside\(F\.player\.pos\) \}\)/);
  assert.match(lab, /const hearAt = flown \? null : F \? \(out \? F\.player\.pos : null\) : camera\.position;/);
  assert.match(lab, /sound\.ears\(camera\);/);
});

test('fewer at once and longer gaps on the low level (Mathwood\'s potato tier), as many as Mathwood\'s on medium and high', () => {
  const count = (q) => { const S = fakeSound(), A = makeAnimalSounds({ sound: S, animal: 'sheep', quality: q, ext: '.ogg', rand: rng(12) }); run(A, S, 3000, () => ({ herds: [herdAt(0, 20, 5, 4)], at: { x: 0, z: 0 } })); return S.plays.length; };
  const low = count('low'), med = count('medium'), high = count('high');
  assert.ok(low < med * 0.75, `low ${low}, medium ${med}`);
  assert.equal(med, high, 'normal and gaming wait alike');
  // (at most CALLS.voices at once: cows' bursts overlap; low's 3)
  for (const q of ['low', 'high']) {
    const S = fakeSound(), A = makeAnimalSounds({ sound: S, animal: 'cow', quality: q, ext: '.ogg', rand: rng(13) });
    let most = 0;
    for (let f = 0; f < 3000 * 30; f++) { S.now = f / 30; A.update(1 / 30, { herds: [herdAt(0, 20, 5, 8)], at: { x: 0, z: 0 } }); most = Math.max(most, A.state().voices); }
    assert.ok(most <= CALLS.voices[TIER[q]], `${q}: ${most} at once`);
  }
});

// ── ON THE PLANETS THEMSELVES: her walking from the ramp's foot into the ramp's flock or herd (the plan's own steps) ──
const keyOf = (s, K = kindOf(s)) => { const W = worldOf(s, K); return `${K.id}:${W.familiar ? 'earth' : W.look}`; };
function seedOf(key) { for (let s = 1; s < 200000; s++) { const K = kindOf(s); if (K.worlds && keyOf(s, K) === key) return s; } return null; }
test('on a hen world, a sheep world and a cow world: as she walks from the ramp\'s foot into the flock, its animals are heard, each from one of them', () => {
  for (const [key, animal, want] of [['canyon:0', 'hen', ['chicken_hen_clucks', 'chicken_hen_squawk']], ['meadow:1', 'sheep', ['sheep_baa_1', 'sheep_baa_2', 'sheep_baa_3']], ['meadow:2', 'cow', ['cow_moo_1']]]) {
    const land = makeLand(seedOf(key)), P = makeHerdsPlan(land, { rand: rng(21) }), H = P.herds.find((h) => h.ramp);
    const S = fakeSound(), A = makeAnimalSounds({ sound: S, animal, width: land.width, ground: (x, z) => land.heightAt(x, z), ext: '.ogg', rand: rng(22) });
    // (as each is played: from where one of the world's animals stands just then; the far herd from where a herd stands)
    const play = S.play, wrap = (d) => d - land.width * Math.round(d / land.width); let from = 0;
    S.play = (name, o) => {
      const all = P.herds.flatMap((h) => h.deer), at = (d) => Math.abs(wrap(d.x - o.at.x)) < 1e-6 && Math.abs(wrap(d.z - o.at.z)) < 1e-6;
      if (/rooster|distant/.test(name) ? true : all.some(at)) from++;
      return play(name, o);
    };
    const L = land.landing, site = wreckSite(land, land.seed), wl = Math.hypot(site.x - L.x, site.z - L.z) || 1;
    const her = { x: L.x + (site.x - L.x) / wl * HERDS.foot, z: L.z + (site.z - L.z) / wl * HERDS.foot };
    // (40 s: she walks at 1.6 m/s toward the animals' middle until she is among them)
    for (let f = 0; f < 40 * 30; f++) {
      S.now = f / 30;
      const mx = H.deer.reduce((s, d) => s + d.x, 0) / H.deer.length, mz = H.deer.reduce((s, d) => s + d.z, 0) / H.deer.length, dx = mx - her.x, dz = mz - her.z, l = Math.hypot(dx, dz);
      if (l > 1) { her.x += dx / l * 1.6 / 30; her.z += dz / l * 1.6 / 30; }
      P.step(1 / 30, { at: her, speed: 1.6, eye: her, quality: 'high' });
      A.update(1 / 30, { herds: P.herds, at: { ...her }, ears: { x: her.x, y: land.heightAt(her.x, her.z) + 2, z: her.z } });
    }
    const heard = [...new Set(S.plays.map((p) => p.name))];
    for (const n of want) if (animal !== 'sheep' || n === 'sheep_baa_1') assert.ok(heard.includes(n) || (animal === 'sheep' && heard.some((h) => h.startsWith('sheep_baa'))), `${key}: ${n} heard (${heard})`);
    assert.ok(S.plays.length >= 2 && from === S.plays.length, `${key}: ${from} of ${S.plays.length} from one of them`);
  }
});
