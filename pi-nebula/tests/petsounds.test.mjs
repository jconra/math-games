// THE PETS HEARD (PETS 5): soft and rare. A cat near meows now and then (B or C), never two meows close together; a cat
// purrs petted or resting close; a dog barks once, rarely, never two barks within the gap (never answering each other);
// panting only after running, for a few seconds; paws as the drawn feet land, the nearest few, far under the crew's own
// steps; all through the game's one player (clips and Sound Lab patches), from where the pet is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { makePetSounds, PET_CLIPS, PET_PATCHES, PET_LEVEL, MEOW, BARK, PANT, PAWS, PURR } from '../src/pets/petsounds.js';
import { PATCH_PRESETS } from '../src/audio/patch.js';
import { LEVEL } from '../src/sounds.js';

function standIn() {
  const S = { played: [], patches: [], loads: [], on: new Set() };
  S.load = (name, url) => { S.loads.push([name, url]); return Promise.resolve(); };
  S.audible = () => true;
  S.play = (name, o) => { S.played.push({ name, ...o }); return { stop() {} }; };
  S.patch = (name, o) => { const h = { name, o, on: true, stop() { h.on = false; S.on.delete(h); }, move() {} }; S.patches.push(h); S.on.add(h); return h; };
  return S;
}
const seq = (seed = 1) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const at = (x, z) => ({ x, y: 0, z });
const cat = (no, x, z, o = {}) => ({ no, kind: 'cat', small: true, pos: at(x, z), awake: true, resting: false, running: false, petted: null, petNew: false, landed: 0, ...o });
const dog = (no, x, z, o = {}) => ({ no, kind: 'dog', small: false, pos: at(x, z), awake: true, resting: false, running: false, petted: null, petNew: false, landed: 0, ...o });
const ears = { x: 0, y: 1.6, z: -3 }, me = { x: 0, y: 0, z: 0 };

test('the clips and the patches are the ones the game\'s maker chose, and all are there', () => {
  assert.deepEqual(PET_CLIPS.meow, ['meow_B', 'meow_C']);
  assert.equal(PET_CLIPS.barkSmall, 'bark_small_A'); assert.equal(PET_CLIPS.barkBig, 'bark_big_E');
  for (const n of [...PET_CLIPS.meow, PET_CLIPS.barkSmall, PET_CLIPS.barkBig]) assert.ok(existsSync(new URL('../assets/sound/pets/' + n + '.mp3', import.meta.url)), n);
  for (const n of [PET_PATCHES.purr, PET_PATCHES.pawSmall, PET_PATCHES.pawBig, PET_PATCHES.pant, ...PET_PATCHES.pantTakes]) assert.ok(PATCH_PRESETS[n], n + ' in the Sound Lab\'s copy');
  assert.equal(PET_PATCHES.purr, 'PET — PURR B'); assert.equal(PET_PATCHES.pawSmall, 'PET — PAW SMALL A'); assert.equal(PET_PATCHES.pawBig, 'PET — PAW BIG A');
});

test('the panting is breath noise only: no tone anywhere, puffs below anything heard as a pitch', () => {
  for (const n of PET_PATCHES.pantTakes) {
    const P = PATCH_PRESETS[n];
    for (const node of P.nodes) if (node.type === 'osc') { assert.ok(node.freq < 12, n + ': ' + node.id + ' is a slow puff, not a tone (' + node.freq + ' Hz)'); assert.ok(P.cables.some((c) => c.from === node.id && c.port === 'gain'), n + ': ' + node.id + ' shapes a level, never heard itself'); }
    assert.ok(P.nodes.some((x) => x.type === 'noise'), n + ': breath noise');
    assert.ok(P.nodes.some((x) => x.type === 'filter' && x.ftype === 'lowpass' && x.freq <= 2000), n + ': soft and low');
  }
});

test('a cat near meows now and then, B or C, and never two meows close together', () => {
  const S = standIn(), P = makePetSounds({ sound: S, rand: seq(3) });
  const cats = [cat(1, 1, 0), cat(2, -1, 0.5), cat(3, 0.5, 1.5)];
  for (let t = 0; t < 600; t += 0.1) P.update(0.1, { pets: cats, ears, player: me });
  const meows = S.played.filter((p) => /meow/.test(p.name));
  assert.ok(meows.length >= 10 && meows.length <= 3 * 600 / MEOW.every[0] + 3, 'now and then: ' + meows.length + ' in 10 minutes from three cats');
  assert.ok(meows.some((m) => m.name === 'pet:meow_B') && meows.some((m) => m.name === 'pet:meow_C'), 'both');
  const times = P.state().log.filter((l) => l.k === 'meow').map((l) => l.t);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= MEOW.gap - 1e-9, 'never two in step');
  assert.ok(new Set(meows.map((m) => m.rate.toFixed(3))).size > 3, 'each a touch different');
  assert.ok(meows.every((m) => m.at && m.near && m.group === 'effects'), 'from where the cat is, in the effects group');
});

test('an asleep cat, or one far off, does not meow', () => {
  const S = standIn(), P = makePetSounds({ sound: S, rand: seq(5) });
  for (let t = 0; t < 300; t += 0.1) P.update(0.1, { pets: [cat(1, 1, 0, { awake: false, resting: true }), cat(2, 9, 0)], ears, player: me });
  assert.equal(S.played.filter((p) => /meow/.test(p.name)).length, 0);
});

test('a dog barks once, rarely; two dogs never answer each other', () => {
  const S = standIn(), P = makePetSounds({ sound: S, rand: seq(7) });
  const dogs = [dog(1, 1, 0), dog(2, -1, 1, { small: true }), dog(3, 2, 2)];
  for (let t = 0; t < 1800; t += 0.1) P.update(0.1, { pets: dogs, ears, player: me });
  const barks = P.state().log.filter((l) => /bark/.test(l.k));
  assert.ok(barks.length >= 2 && barks.length <= 1800 / BARK.gap, 'rare: ' + barks.length + ' in half an hour from three dogs');
  for (let i = 1; i < barks.length; i++) assert.ok(barks[i].t - barks[i - 1].t >= BARK.gap - 1e-9, 'never two within ' + BARK.gap + ' s');
  assert.ok(S.played.some((p) => p.name === 'pet:bark_small_A') && S.played.some((p) => p.name === 'pet:bark_big_E'), 'the small dog its yip, the big ones their woof');
});

test('a dog may bark once as it is petted, never twice in a row', () => {
  const S = standIn(), P = makePetSounds({ sound: S, rand: () => 0.01 });
  const d = dog(1, 0.4, 0);
  P.update(0.1, { pets: [{ ...d, petted: 'pose', petNew: true }], ears, player: me });
  P.update(0.1, { pets: [{ ...d, petted: 'pose', petNew: true }], ears, player: me });
  assert.equal(S.played.filter((p) => /bark/.test(p.name)).length, 1);
});

test('a cat purrs while petted and while resting close; one purr at a time; it stops after', () => {
  const S = standIn(), P = makePetSounds({ sound: S, rand: seq(9) });
  P.update(0.1, { pets: [cat(1, 0.3, 0, { petted: 'pose' }), cat(2, 0.5, 0.4, { resting: true, awake: false })], ears, player: me });
  assert.equal(S.patches.filter((h) => h.name === PET_PATCHES.purr).length, 1, 'one purr, the nearest');
  assert.ok(S.patches[0].o.fade > 0, 'faded in');
  for (let t = 0; t < PURR.linger + 1; t += 0.1) P.update(0.1, { pets: [cat(1, 3, 0), cat(2, 3, 2)], ears, player: me });
  assert.equal([...S.on].filter((h) => h.name === PET_PATCHES.purr).length, 0, 'stopped');
});

test('panting: only after a run, for a few seconds, quiet, one at a time', () => {
  const S = standIn(), P = makePetSounds({ sound: S, rand: seq(11) });
  const d = (o) => [dog(1, 1, 0, o), dog(2, -1, 0, o)];
  for (let t = 0; t < 5; t += 0.1) P.update(0.1, { pets: d({}), ears, player: me });
  assert.equal(S.patches.filter((h) => h.name === PET_PATCHES.pant).length, 0, 'not standing about');
  for (let t = 0; t < PANT.ran + 0.5; t += 0.1) P.update(0.1, { pets: d({ running: true }), ears, player: me });
  P.update(0.1, { pets: d({}), ears, player: me });
  const pants = S.patches.filter((h) => h.name === PET_PATCHES.pant);
  assert.equal(pants.length, 1, 'once it stops, one dog pants');
  assert.ok(pants[0].o.most <= PANT.secs[1] + 1.5 && pants[0].o.volume <= 0.1, 'a few seconds, quiet');
  for (let t = 0; t < PANT.secs[1] + 1; t += 0.1) P.update(0.1, { pets: d({}), ears, player: me });
  assert.equal([...S.on].filter((h) => h.name === PET_PATCHES.pant).length, 0, 'then it stops');
});

test('panting slower (PETS 7): takes D and E, A\'s own sound at 3 in-and-outs a second and at 2.5 (kept to compare)', () => {
  const A = PATCH_PRESETS['PET — PANT A'], small = PATCH_PRESETS['PET — PANT D'], big = PATCH_PRESETS['PET — PANT E'];
  const rate = (P) => [...new Set(P.nodes.filter((n) => n.type === 'osc').map((n) => n.freq))];
  assert.deepEqual(rate(small), [3]); assert.deepEqual(rate(big), [2.5]);
  // (all else as A: the same nodes, the puffs' shapes, the bands, the low-pass, the level)
  const but = (P) => JSON.stringify(P.nodes.map((n) => (n.type === 'osc' ? { ...n, freq: 0 } : n)));
  assert.equal(but(small), but(A)); assert.equal(but(big), but(A));
  assert.deepEqual(small.cables, A.cables); assert.deepEqual(big.cables, A.cables);
});

test('panting breathier (PETS 8): take H in the game, the speeds kept (3 for the small dogs, 2.5 for the big); F, G and H each at both', () => {
  assert.equal(PET_PATCHES.pantSmall, 'PET — PANT H SMALL'); assert.equal(PET_PATCHES.pant, 'PET — PANT H BIG');
  const rate = (P) => [...new Set(P.nodes.filter((n) => n.type === 'osc').map((n) => n.freq))];
  for (const k of ['F', 'G', 'H']) {
    const small = PATCH_PRESETS[`PET — PANT ${k} SMALL`], big = PATCH_PRESETS[`PET — PANT ${k} BIG`];
    assert.ok(small && big, k + ' at both speeds');
    assert.deepEqual(rate(small), [3], k + ' small'); assert.deepEqual(rate(big), [2.5], k + ' big');
    // (the same sound at both speeds; never silent between breaths: a little air always moving; the noise loop longer
    // than D's one second, so its grain does not repeat each second)
    const but = (P) => JSON.stringify(P.nodes.map((n) => (n.type === 'osc' ? { ...n, freq: 0 } : n)));
    assert.equal(but(small), but(big), k);
    assert.ok(small.nodes.find((n) => n.id === 'fl').value > 0.05, k + ': never silent');
    assert.ok(small.nodes.find((n) => n.type === 'noise').loopLen > 2, k + ': a longer noise loop');
  }
  // (F no air above; G more than H)
  const air = (k) => (PATCH_PRESETS[`PET — PANT ${k} BIG`].nodes.find((n) => n.id === 'air-lv') || { gain: 0 }).gain;
  assert.ok(air('F') === 0 && air('H') > 0 && air('G') > air('H'));
  for (const [o, want] of [[{ small: true }, PET_PATCHES.pantSmall], [{}, PET_PATCHES.pant]]) {
    const S = standIn(), P = makePetSounds({ sound: S, rand: seq(5) });
    for (let t = 0; t < PANT.ran + 0.5; t += 0.1) P.update(0.1, { pets: [dog(1, 1, 0, { running: true, ...o })], ears, player: me });
    P.update(0.1, { pets: [dog(1, 1, 0, o)], ears, player: me });
    assert.deepEqual(S.patches.map((h) => h.name).filter((n) => /PANT/.test(n)), [want], JSON.stringify(o));
  }
});

test('paws as the feet land: the nearest few, small or big, under the crew\'s own steps', () => {
  const S = standIn(), P = makePetSounds({ sound: S, rand: seq(13) });
  const pets = [cat(1, 1, 0, { landed: 1 }), dog(2, 2, 0, { landed: 1 }), dog(3, 3, 0, { landed: 1, small: true }), dog(4, 4, 0, { landed: 1 }), dog(5, 20, 0, { landed: 1 })];
  P.update(0.1, { pets, ears, player: me, quality: 'medium' });
  const paws = S.patches.filter((h) => /PAW/.test(h.name));
  assert.equal(paws.length, PAWS.most.medium, 'the nearest ' + PAWS.most.medium);
  assert.equal(paws[0].name, PET_PATCHES.pawSmall); assert.equal(paws[1].name, PET_PATCHES.pawBig);
  assert.ok(paws.every((h) => Math.abs(h.o.values.tone) <= PAWS.tone), 'each a touch different');
  assert.ok(PET_LEVEL.pawSmall < LEVEL.step && PET_LEVEL.pawBig < LEVEL.step, 'quieter than the crew\'s step as played');
  const S2 = standIn(), P2 = makePetSounds({ sound: S2, rand: seq(1) });
  P2.update(0.1, { pets: [dog(1, 1, 0, { landed: 0 })], ears, player: me });
  assert.equal(S2.patches.length, 0, 'no paw that did not land');
});

test('nothing at all with the sound not allowed', () => {
  const S = standIn(); S.audible = () => false;
  const P = makePetSounds({ sound: S, rand: seq(2) });
  for (let t = 0; t < 120; t += 0.1) P.update(0.1, { pets: [cat(1, 1, 0, { landed: 1, petted: 'pose' }), dog(2, 1, 1, { landed: 1, petNew: true })], ears, player: me });
  assert.equal(S.played.length + S.patches.length, 0);
});

test('the pets\' sound file names its engine and no second synth', () => {
  const src = readFileSync(new URL('../src/pets/petsounds.js', import.meta.url), 'utf8');
  assert.ok(!/AudioContext|createOscillator|createBufferSource/.test(src), 'through the game\'s one player only');
});
