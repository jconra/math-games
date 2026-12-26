// The governor's tables for the game (src/quality.js): every dial of the three labs in them once, all let go at potato, and when the scenery may
// change. The patches the game plays are there, and every file is asked for with the number its own lab gives it (tools/tags.mjs).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'fs';
import { DIALS, ORDER, TABLES, FAST, HIDDEN, sceneOf, setDials, K } from '../src/quality.js';
import { DIALS as ISLAND } from '../../labs/dino/dials.js?v=5'; import { DIALS as LAB } from '../../labs/wormhole/dials.js?v=3'; import { DIALS as HOLO } from '../../labs/holo-ui/dials.js?v=2';
import { SOUNDS, UNDERFOOT, heardTree, heardStone } from '../src/sounds.js'; import { PATCH_PRESETS, clipsOf } from '../../labs/dino/audio/patch.js?v=8';
import { strangers } from '../tools/tags.mjs';

test('every dial of the island and of the lab is the governor\'s, but the lab\'s own yard\'s; and those of the holograms the game shows', () => {
  for (const k in ISLAND) assert.ok(DIALS[k], k); for (const k in LAB) assert.ok(k === 'labYard' || DIALS[k], k); for (const k of ['beam', 'rays', 'turning', 'relief', 'flicker', 'scan', 'grid', 'writing']) assert.ok(HOLO[k] && DIALS[k], k); assert.deepEqual([...ORDER].sort(), Object.keys(DIALS).sort());
});
test('potato lets go of everything: each dial at its lowest step, and gaming is never under normal', () => { for (const [k, d] of Object.entries(DIALS)) { assert.equal(d.tiers[0], 0, k); assert.ok(d.tiers[1] <= d.tiers[2], k); assert.ok(d.tiers[2] < d.steps.length, k); } });
test('a dial of the game turns the lab\'s own', () => { setDials('potato'); assert.equal(ISLAND.sharpness.value, 1); assert.equal(ISLAND.shadows.value, 0); assert.equal(LAB.labShade.step, 1); setDials('gaming'); assert.equal(ISLAND.sharpness.value, 2); assert.equal(ISLAND.animals.step, 3); setDials('normal'); assert.equal(ISLAND.shadows.value, 1024); for (const [k, d] of Object.entries(DIALS)) assert.equal(d.value, d.values[d.step], k); });
test('only the animals may change while you play; the scenery at two moments, both hidden', () => {
  assert.deepEqual(FAST, ['animals']); assert.deepEqual(Object.keys(HIDDEN), ['white', 'shut']); assert.ok(TABLES.ladders && K);
  assert.equal(sceneOf({ white: 1 }), 'white'); assert.equal(sceneOf({ white: 0.99 }), 'play'); assert.equal(sceneOf({}), 'play'); const shut = { after: true, inControl: true, door: 0 }; assert.equal(sceneOf(shut), 'shut');
  for (const o of [{ after: false }, { inControl: false }, { door: 0.01 }, { eyeIn: false }]) assert.equal(sceneOf({ ...shut, ...o }), 'play', JSON.stringify(o));
});
test('every sound the game plays is in the dinosaur project\'s copy of the Sound Lab (the gathering\'s, once it is made), and every recording it needs is there', () => {
  const names = [...Object.values(SOUNDS).flatMap((S) => (typeof S.patch === 'function' ? ['MAN', 'WOMAN'].map(S.patch) : [S.patch])), ...Object.values(UNDERFOOT)]; assert.equal(new Set(names).size, 58);
  // the gathering's and the light's: every one of them is there, and a knob the Sound Lab made is one the game turns
  const later = new Set(Object.values(SOUNDS).filter((S) => S.later && !S.voice).map((S) => S.patch)); assert.equal(later.size, 35); const planned = new Set(['PLAN OPENS', 'PLAN SHUTS', 'POST MARKED', 'RING CLOSES', 'POST SET', 'RAIL LAID', 'GATE OPENS', 'GATE SHUTS', 'PIECE DOWN', 'PICKED UP', 'PART LAID DOWN', 'STONE SET', 'VINE WOUND', 'THING MADE'].map((n) => 'DINO — ' + n)), owed = [...planned].filter((n) => !PATCH_PRESETS[n]); assert.ok([...planned].every((n) => later.has(n)));      // (the fence's, and the making's: passed over by the game till the Sound Lab has them)
  // (the ten lines of the opening: all of them, or none while the copy is older than they are)
  const lines = Object.values(SOUNDS).filter((S) => S.voice).flatMap((S) => (typeof S.patch === 'function' ? ['MAN', 'WOMAN'].map(S.patch) : [S.patch])), got = lines.filter((n) => PATCH_PRESETS[n]); assert.equal(lines.length, 10); assert.ok(got.length === 0 || got.length === 10, got.join());
  for (const n of names) assert.ok(PATCH_PRESETS[n] || (!got.length && lines.includes(n)) || owed.includes(n), n); for (const n of got) assert.ok(clipsOf(PATCH_PRESETS[n]).length, n);
  for (const S of Object.values(SOUNDS)) if (S.later && !S.voice && !owed.includes(S.patch)) { const knob = (id) => PATCH_PRESETS[S.patch].nodes.some((q) => q.id === id); assert.equal(!!S.tone, knob('tone'), S.patch); assert.equal(S.g, 1, S.patch); }
  assert.deepEqual([heardTree(5), heardTree(16), heardTree(40)], [0, 0.5, 1]); assert.ok(Math.abs(heardStone(2.5) - 0.3) < 1e-9 && Math.abs(heardStone(5) - 0.6) < 1e-9);
});
test('every lab\'s file is asked for with its own lab\'s number, and every file of the game with one', () => { assert.deepEqual(strangers(), []); });
test('no browser speech, no second player of sounds, and nobody named', () => {
  const dir = new URL('../src/', import.meta.url); for (const f of readdirSync(dir)) { const s = readFileSync(new URL(f, dir), 'utf8'); assert.ok(!/speechSynthesis|SpeechSynthesisUtterance|createOscillator/.test(s), f); if (f !== 'sounds.js') assert.ok(!/AudioContext|patch\.js/.test(s), f); assert.ok(!/pi-nebula\/src\/(sound|footsteps)\.js['"]/.test(s.replace(/\/\/.*$/gm, '')), f); }
});
