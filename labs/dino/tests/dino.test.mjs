// The Dino Lab's rules, checked without a browser:   nice -n 10 node --test labs/dino/tests/*.test.mjs
// The animal driver (which clip for which state, its speed, never in step), the level-of-detail picker, the land reader
// and the copies this lab keeps of other labs' files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeCrowd, ST, MOOD, CYCLES, ONCE, TRAVEL, GAP, travelClip, travelScale, phaseGap, ownSpeed, pickFrom, cruiseOf, RING, RING_V } from '../driver.js';
import { pickTiers, pxOf, BUDGET, FULL, MID, FLAT, DOT, OFF, dotRadius } from '../lod.js';
import { chunkArrays, waterArrays, treesNear, grassSpots, forestCount, looks, CHUNK } from '../land.js';
import { MODELS, modelFor, drawScale, allModelNames, FLYERS, SWIMMERS, RIGS_AS_THEY_WERE } from '../models.js';
import { SIZES } from '../../dino-models/sizes.js?v=2';
import { DOING } from '../../ecosystem-rt/animals.js?v=36';
import { SPECIES } from '../../ecosystem-rt/species.js?v=36';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const CLIPS = JSON.parse(fs.readFileSync(here('../models/clips.json'), 'utf8'));
const info = (m) => CLIPS[m].clips;
const FPS = 30, DT = 1 / FPS;

// ---------- the driver ----------
test('the driver knows every state of the Real-time lab, by the same numbers', () => {
  assert.equal(MOOD.length, DOING.length);
  assert.equal(ST.BREATHE, DOING.length - 1); assert.equal(DOING[ST.BREATHE], 'breathing at the surface');
  assert.equal(DOING[ST.DRINK], 'drinking'); assert.equal(DOING[ST.REST], 'resting'); assert.equal(DOING[ST.STALK], 'stalking'); assert.equal(DOING[ST.CHASE], 'chasing'); assert.equal(DOING[ST.FIGHT], 'fighting'); assert.equal(DOING[ST.CALLING], 'calling');
  for (const m of MOOD) assert.ok(CYCLES[m], 'a cycle for ' + m);
});

test('every kind has a grown and a baby model for each of its species, and every model file is in the repo with its clips and measures', () => {
  for (const sp of SPECIES) {
    const F = MODELS[sp.id]; assert.ok(F, sp.id + ' has models');
    // (round eleven: every species the engine can make of this kind has its models, and each is in the real-size table)
    for (const [form] of sp.forms) { assert.ok(F[form], sp.id + ': ' + form + ' has models'); assert.ok(SIZES[form], form + ' in sizes.js'); }
    for (const m of Object.values(F)) for (const f of [m.grown, m.baby]) {
      assert.ok(fs.existsSync(here('../models/' + f + '.glb')), f + '.glb'); assert.ok(CLIPS[f], f + ' in clips.json'); assert.ok(CLIPS[f].m && CLIPS[f].m.len > 0, f + ' has its measures');
      const need = SWIMMERS.has(f) ? ['Idle', 'Swim', 'SwimFast', 'Glide', 'TurnLeft', 'TurnRight', 'Bite', 'Hit', 'Die'] : FLYERS.has(f) ? ['Idle', 'Walk', 'Fly', 'Glide', 'TakeOff', 'Land', 'Perch'] : ['Idle', 'Walk', 'Run', 'Eat', 'Drink', 'Sleep', 'LookAround', 'Sniff', 'LieDown', 'Attack', 'Roar'];
      for (const c of need) assert.ok(CLIPS[f].clips[c], f + ' has ' + c);
    }
  }
  assert.equal(modelFor('runner', 0.3), MODELS.runner.Gallimimus.baby); assert.equal(modelFor('runner', 0.9), MODELS.runner.Gallimimus.grown);
  assert.equal(modelFor('duckbill', 1, 'Corythosaurus'), 'Corythosaurus'); assert.equal(modelFor('duckbill', 0.3, 'Corythosaurus'), 'ParasaurolophusBaby');
  assert.equal(modelFor('duckbill', 1, 'nobody'), 'Parasaurolophus', 'an unknown species: the kind\'s first');
  assert.equal(modelFor('nobody', 1), null);
  // (the packed copies are the Models Lab's, byte for byte; round one's rigs are as they were)
  for (const f of allModelNames()) if (!RIGS_AS_THEY_WERE.includes(f)) assert.ok(fs.readFileSync(here('../models/' + f + '.glb')).equals(fs.readFileSync(here('../../dino-models/models/' + f + '.glb'))), f + ' is the Models Lab\'s copy');
});

test('real sizes: each species drawn as tall as the real animal (hips and head, sizes.js), a young one by its share, a baby model about the grown one\'s size at that share', () => {
  const meas = (n) => CLIPS[n].m;
  const grown = (kind, form) => { const g = MODELS[kind][form].grown, s = drawScale(kind, form, g, 1, meas), m = meas(g); return { len: m.len * s, hip: m.hip * s, head: m.head * s }; };
  // (the rule's own output for every grown model: hips and head within a third of the real ones; the rearing long-neck's head excepted, sizes.js)
  for (const [kind, F] of Object.entries(MODELS)) for (const form of Object.keys(F)) {
    const r = SIZES[form], d = grown(kind, form);
    if (r.span) { const g = MODELS[kind][form].grown; assert.ok(Math.abs(meas(g).span * drawScale(kind, form, g, 1, meas) / r.span - 1) < 0.02, form + ' span'); continue; }
    if (r.hip) assert.ok(Math.abs(d.hip / r.hip - 1) < 0.34, form + ' hips ' + d.hip.toFixed(2) + ' against ' + r.hip);
    if (r.head && form !== 'Diplodocus') assert.ok(Math.abs(d.head / r.head - 1) < 0.34, form + ' head ' + d.head.toFixed(2) + ' against ' + r.head);
    if (r.depth) { const g = MODELS[kind][form].grown, s = drawScale(kind, form, g, 1, meas); assert.ok(Math.abs(Math.sqrt(meas(g).len * s / r.len * meas(g).depth * s / r.depth) - 1) < 0.02, form + ' length and depth'); continue; }
    if (!r.hip && !r.head) assert.ok(Math.abs(d.len / r.len - 1) < 0.02, form + ' length');
  }
  // the order he would check by eye: a T. rex's hips over a Spinosaurus's, a Brachiosaurus's head the highest, a Compsognathus small
  assert.ok(grown('tyrant', 'Tyrannosaurus').hip > grown('fisher', 'Spinosaurus').hip);
  for (const [kind, F] of Object.entries(MODELS)) for (const form of Object.keys(F)) if (form !== 'Brachiosaurus') assert.ok(grown('longneck', 'Brachiosaurus').head > grown(kind, form).head, 'Brachiosaurus over ' + form);
  assert.ok(grown('scavenger', 'Compsognathus').hip < 0.35);
  // a young one: half its kind's length is drawn at half the scale; a baby model at about the grown model's length at that share
  const s1 = drawScale('tyrant', 'Tyrannosaurus', 'Tyrannosaurus-Smart', 1, meas), s5 = drawScale('tyrant', 'Tyrannosaurus', 'Tyrannosaurus-Smart', 0.5, meas);
  assert.ok(Math.abs(s5 / s1 - 0.5) < 1e-9);
  const b = drawScale('tyrant', 'Tyrannosaurus', 'TrexBaby', 0.3, meas) * meas('TrexBaby').len, g = s1 * 0.3 * meas('Tyrannosaurus-Smart').len;
  assert.ok(b / g > 0.6 && b / g < 1.6, 'a baby at 30% is drawn ' + b.toFixed(2) + ' m long against ' + g.toFixed(2));
});

// one animal through one state for a while: the clips it played
function playFor(state, v, secs, { model = 'Pachycephalosaurus', id = 7, hurt = false, s = 1 } = {}) {
  const crowd = makeCrowd({ info }), seen = new Map();
  for (let f = 0; f < secs * FPS; f++) { const o = crowd.step(DT, [{ id, kind: 'k', model, state: typeof state === 'function' ? state(f / FPS) : state, v, x: 0, z: 0, s, hurt }]).get(id); seen.set(o.a.clip, (seen.get(o.a.clip) || 0) + 1); }
  return seen;
}
test('the clip fits what it is doing', () => {
  const only = (m, clips) => { for (const k of m.keys()) assert.ok(clips.includes(k), k + ' not in ' + clips); };
  only(playFor(ST.DRINK, 0, 60), Object.keys(CYCLES.drink));
  assert.ok(playFor(ST.DRINK, 0, 60).get('Drink') > 60 * FPS * 0.5, 'mostly drinking');
  only(playFor(ST.GRAZE, 0, 60), Object.keys(CYCLES.graze));
  assert.ok(playFor(ST.GRAZE, 0, 120).get('Eat') > 120 * FPS * 0.4, 'mostly eating');
  const rest = playFor((t) => (t < 5 ? ST.IDLE : ST.REST), 0, 65); assert.ok(rest.get('LieDown') > 0, 'lies down first');
  const asleep = playFor(ST.REST, 0, 20); assert.ok(!asleep.get('LieDown'), 'first seen resting: already lying'); assert.ok((rest.get('Sleep') || 0) + (rest.get('Curl') || 0) > 50 * FPS, 'then sleeps or curls');
  const fight = playFor(ST.FIGHT, 0, 30, { model: 'Tyrannosaurus-Smart' }); assert.ok(fight.get('Attack') > 15 * FPS);
  const call = playFor(ST.CALLING, 0, 30, { model: 'Parasaurolophus' }); assert.ok(call.get('Roar') > 0);
  // (moving: Walk at a walk, Run at a run, Stalk for a stalking hunter, Limp when hurt)
  const wk = CLIPS.Deinonychus.clips.Walk[1], rn = CLIPS.Deinonychus.clips.Run[1];
  assert.ok(playFor(ST.WANDER, wk, 10, { model: 'Deinonychus' }).get('Walk') > 9 * FPS);
  assert.ok(playFor(ST.CHASE, rn, 10, { model: 'Deinonychus' }).get('Run') > 9 * FPS);
  assert.ok(playFor(ST.STALK, 0.4, 10, { model: 'Deinonychus' }).get('Stalk') > 9 * FPS);
  assert.ok(playFor(ST.WANDER, wk, 10, { model: 'Deinonychus', hurt: true }).get('Limp') > 9 * FPS);
  // (a plant eater has no Stalk: it walks)
  assert.equal(travelClip('stalk', CLIPS.Triceratops.clips.Walk[1], CLIPS.Triceratops.clips, 1), 'Walk');
  // (a grazer drifting slowly sniffs along)
  assert.equal(travelClip('graze', CLIPS.Triceratops.clips.Walk[1] * 0.3, CLIPS.Triceratops.clips, 1), 'Sniff');
});

test('standing about, an animal cycles through many clips by chance, not one loop', () => {
  const idle = playFor(ST.IDLE, 0, 240);
  assert.ok(idle.size >= 6, 'six or more clips in four minutes standing: ' + [...idle.keys()]);
  for (const c of ['Idle', 'LookAround', 'Sniff']) assert.ok(idle.get(c) > 0, c);
  const herd = playFor(ST.HERD, 0, 240, { model: 'Triceratops', id: 3 });
  assert.ok(herd.size >= 5, [...herd.keys()].join());
});

test('walking and running play at the animal\'s own speed on the ground', () => {
  const sp = CLIPS.Triceratops.clips, s = 2.2;
  assert.ok(Math.abs(travelScale('Walk', sp.Walk[1] * s, sp, s) - 1) < 1e-9);
  assert.ok(Math.abs(travelScale('Walk', sp.Walk[1] * s * 1.5, sp, s) - 1.5) < 1e-9);
  assert.equal(travelScale('Walk', 100, sp, s), 2.6);   // (clamped)
  // (walk to run and back with a margin: never flicking between them at one speed)
  const mid = Math.sqrt(sp.Walk[1] * sp.Run[1]) * s;
  assert.equal(travelClip('idle', mid, sp, s, 'Walk'), 'Walk'); assert.equal(travelClip('idle', mid, sp, s, 'Run'), 'Run');
  for (const id of [1, 2, 3, 99]) { const w = ownSpeed(id, 'Walk'); assert.ok(w >= 0.96 && w <= 1.04); const i = ownSpeed(id, 'Idle'); assert.ok(i >= 0.88 && i <= 1.12); }
  assert.notEqual(ownSpeed(1, 'Idle'), ownSpeed(2, 'Idle'));
});

// THE GAME'S MAKER'S RULE: a herd started on the same tick, in the same state, at the same speed, is never on the same
// frame of the same clip (two neighbours on one clip are always more than a frame apart in it)
function herdRun({ n = 8, state, v = 0, secs = 120, model = 'Pachycephalosaurus', vary = 0, change = null }) {
  const crowd = makeCrowd({ info }), ids = Array.from({ length: n }, (_, i) => 40 + i);
  let worst = Infinity, sameFrame = 0, pairsSeen = 0, firstFrame = null, held = 0; const clips = new Set(), streak = new Map();
  for (let f = 0; f < secs * FPS; f++) {
    const st = change ? change(f / FPS) : { state, v };
    const list = ids.map((id, i) => ({ id, kind: 'domehead', model, state: st.state, v: st.v * (1 + vary * Math.sin(i * 1.7 + f / 90)), x: (i % 3) * 4, z: Math.floor(i / 3) * 4, s: 1 }));
    const out = crowd.step(DT, list), o = ids.map((id) => out.get(id));
    if (f === 0) firstFrame = o.map((p) => p.a.clip + '@' + Math.round(p.a.t * FPS));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = o[i].a, b = o[j].a; if (a.clip !== b.clip) continue; clips.add(a.clip);
      const dur = CLIPS[model].clips[a.clip][0], g = a.loop && b.loop ? Math.abs(phaseGap(a.t, b.t, dur)) : Math.abs(a.t - b.t);
      pairsSeen++; if (g < worst) worst = g; const key = i * 64 + j;
      if (g < 1 / FPS) { sameFrame++; const k = (streak.get(key) || 0) + 1; streak.set(key, k); if (k > held) held = k; } else streak.set(key, 0);
    }
  }
  return { worst, sameFrame, pairsSeen, firstFrame, clips, held };
}
test('never in step: a herd started on the same tick is never on the same frame of the same clip', () => {
  // (the first frame: eight animals, eight different frames)
  const r0 = herdRun({ state: ST.GRAZE, secs: 1 });
  assert.equal(new Set(r0.firstFrame).size, 8, r0.firstFrame.join(' '));
  for (const [state, v, model] of [[ST.GRAZE, 0, 'Pachycephalosaurus'], [ST.IDLE, 0, 'Triceratops'], [ST.HERD, 0, 'Parasaurolophus'], [ST.DRINK, 0, 'Gallimimus'], [ST.REST, 0, 'Pachycephalosaurus']]) {
    const r = herdRun({ state, v, model });
    assert.equal(r.sameFrame, 0, model + ' ' + MOOD[state] + ': ' + r.sameFrame + ' frames in step, closest ' + r.worst.toFixed(3) + ' s');
  }
  // (walking together at one speed: their own speeds and the push apart keep them out of step)
  const walk = CLIPS.Pachycephalosaurus.clips.Walk[1];
  const rw = herdRun({ state: ST.WANDER, v: walk, secs: 120 });
  assert.ok(rw.pairsSeen > 1000);
  assert.equal(rw.sameFrame, 0, 'walking: ' + rw.sameFrame + ' in step, closest ' + rw.worst.toFixed(3));
  // (standing, grazing, walking off and running, all together on the same ticks)
  const mixed = herdRun({ secs: 180, change: (t) => (t % 60 < 20 ? { state: ST.GRAZE, v: 0 } : t % 60 < 40 ? { state: ST.WANDER, v: walk } : { state: ST.FLEE, v: walk * 4 }) });
  assert.equal(mixed.sameFrame, 0, 'mixed: ' + mixed.sameFrame + ' in step, closest ' + mixed.worst.toFixed(3));
  // (twelve walking at speeds that differ by up to a quarter and keep changing: two at different speeds over the
  // ground must pass through each other in the clip (holding one back would slide its feet), so they are helped through:
  // never together for more than a quarter of a second)
  const rv = herdRun({ n: 12, state: ST.WANDER, v: walk, vary: 0.25, secs: 120 });
  assert.ok(rv.sameFrame / rv.pairsSeen < 0.03 && rv.held <= 8, 'varied walking: ' + rv.sameFrame + ' of ' + rv.pairsSeen + ', held ' + rv.held + ' frames');
  // (lying down together, sleeping, getting up together and walking off)
  const beds = herdRun({ secs: 160, change: (t) => (t % 40 < 12 ? { state: ST.IDLE, v: 0 } : t % 40 < 32 ? { state: ST.REST, v: 0 } : { state: ST.WANDER, v: walk }) });
  assert.ok(beds.clips.has('LieDown') && beds.clips.has('Sleep') || beds.clips.has('Curl'));
  assert.equal(beds.sameFrame, 0, 'lying down and getting up: ' + beds.sameFrame + ' in step, closest ' + beds.worst.toFixed(3));
});

test('when a herd changes what it does on one tick, each animal answers at its own moment', () => {
  const crowd = makeCrowd({ info }), ids = [1, 2, 3, 4, 5, 6], when = new Map();
  for (let f = 0; f < 90; f++) {
    const state = f < 30 ? ST.GRAZE : ST.FLEE, v = f < 30 ? 0 : 5;
    const out = crowd.step(DT, ids.map((id) => ({ id, kind: 'k', model: 'Gallimimus', state, v, x: id, z: 0, s: 1 })));
    for (const id of ids) if (!when.has(id) && out.get(id).a.clip === 'Run') when.set(id, f);
  }
  assert.equal(when.size, ids.length, 'all run off');
  assert.ok(new Set(when.values()).size >= 4, 'at four or more different moments: ' + [...when.values()]);
  for (const f of when.values()) assert.ok(f - 30 <= 8, 'none later than a quarter of a second');
});

test('a weighted pick never gives a clip the model lacks', () => {
  const sp = { Idle: [4], Eat: [3] };
  for (let i = 0; i < 50; i++) assert.ok(['Idle', 'Eat'].includes(pickFrom(CYCLES.idle, sp, i / 50)));
  for (const c of ONCE) assert.ok(!TRAVEL.has(c));
  assert.ok(GAP >= 1 / FPS);
});

// ---------- level of detail ----------
test('level of detail: full rigs near, fewer further, flat pictures, dots far off, nothing off the screen', () => {
  const list = []; for (let i = 0; i < 200; i++) list.push({ size: 6, d: 10 + i * 20, seen: i % 10 !== 9 });
  const t = pickTiers(list, { fovY: 0.8, h: 800, budget: BUDGET.normal }), n = (k) => t.filter((x) => x === k).length;
  assert.ok(n(FULL) <= BUDGET.normal.full && n(FULL) > 0); assert.ok(n(MID) <= BUDGET.normal.mid);
  assert.equal(n(OFF), 20); assert.ok(n(DOT) > 0 && n(FLAT) > 0);
  // (nearer is never drawn worse than further)
  let worst = -1; for (let i = 0; i < 200; i++) { if (t[i] === OFF) continue; assert.ok(t[i] >= worst, 'tier rises with distance'); worst = t[i]; }
  // (the edge is sticky: an animal just under the line keeps the tier it had)
  const one = [{ size: 6, d: 0, seen: true }], fullPx = BUDGET.normal.fullPx;
  const dAt = (px) => 6 / px * 400 / Math.tan(0.4);
  one[0].d = dAt(fullPx * 0.93);
  assert.equal(pickTiers(one, { fovY: 0.8, h: 800 })[0], MID);
  assert.equal(pickTiers(one, { fovY: 0.8, h: 800, prev: [FULL] })[0], FULL);
  assert.ok(Math.abs(pxOf(6, dAt(50), 0.8, 800) - 50) < 1e-6);
  assert.ok(dotRadius(1, 3000, 0.8, 800) > 5);
});

// ---------- the land ----------
const LAND = here('../../ecosystem-rt/lands');
test('the land reader: the island as pieces of ground at its own heights, with water, trees and grass', async () => {
  const L = await loadLand('dino-island-seed7', LAND), C = looks(), F = forestCount(L);
  assert.equal(L.n, 1024); assert.equal(L.world, 4000);
  const per = Math.ceil(L.n / CHUNK); assert.equal(per, 16);
  // (a piece's grid points sit on the land file's heights; its neighbour shares its edge exactly)
  const a = chunkArrays(L, 7, 8, 1, C, F), b = chunkArrays(L, 8, 8, 1, C, F);
  for (let v = 0; v < 65 * 65; v += 97) { const x = a.pos[v * 3], z = a.pos[v * 3 + 2]; assert.ok(Math.abs(L.heightAt(x, z) - a.pos[v * 3 + 1]) < 1e-3, 'on the land'); }
  for (let r = 0; r < 65; r++) { const va = r * 65 + 64, vb = r * 65; for (let q = 0; q < 3; q++) assert.equal(a.pos[va * 3 + q], b.pos[vb * 3 + q]); for (let q = 0; q < 3; q++) assert.equal(a.nor[va * 3 + q], b.nor[vb * 3 + q]); }
  // (coarser steps for far off: fewer triangles, same corners)
  const c4 = chunkArrays(L, 7, 8, 4, C, F); assert.ok(c4.tris < a.tris / 8); assert.equal(c4.pos[0], a.pos[0]); assert.equal(c4.pos[2], a.pos[2]);
  for (let i = 0; i < a.col.length; i++) assert.ok(a.col[i] >= 0 && a.col[i] <= 1.2);
  // (the rivers and lakes: a sheet over the water cells and one cell round them, its corners at the cells' middles)
  const w = waterArrays(L), wet = L.header.counts.cells.river + L.header.counts.cells.lake;
  assert.ok(w.cells > wet * 0.95 && w.cells <= wet, w.cells + ' water cells of ' + wet);
  assert.ok(w.tris > wet * 1.9 && w.tris < wet * 6, w.tris + ' triangles');
  for (let v = 1; v < w.pos.length; v += 3) assert.ok(isFinite(w.pos[v]) && w.pos[v] > -50 && w.pos[v] < 900);
  // (trees by kind near a point, all within reach)
  const T = treesNear(L, 0, 0, 300); let nT = 0;
  for (const k in T) for (let i = 0; i < T[k].length; i += 4) { nT++; assert.ok(Math.hypot(T[k][i], T[k][i + 2]) <= 300); }
  assert.ok(nT > 100, nT + ' trees within 300 m of the middle');
  // (grass only on soil, at the ground's height, the same tufts each time for the same place)
  const g = grassSpots(L, 0, 0, 40), g2 = grassSpots(L, 0, 0, 40);
  assert.deepEqual(g, g2);
  for (let i = 0; i < g.length; i += 6) { const k = L.cellAt(g[i], g[i + 2]); assert.equal(L.kind[k], 2); assert.ok(Math.abs(L.heightAt(g[i], g[i + 2]) - g[i + 1]) < 1e-6); }
});

// ---------- the copies ----------
test('the copies this lab keeps are letter for letter their originals', () => {
  const same = (mine, theirs) => assert.equal(fs.readFileSync(here('../' + mine), 'utf8'), fs.readFileSync(here('../../../' + theirs), 'utf8'), mine);
  same('orbit.js', 'labs/erosion/orbit.js');
  same('cloudSky.js', 'mathwood-valley/world/objects/cloudSky.js');
  same('ends.js', 'mathwood-valley/world/objects/ends.js');
  same('daylight.js', 'mathwood-valley/world/objects/daylight.js');
  same('meshopt_decoder.module.js', 'labs/dino-models/meshopt_decoder.module.js');
});

// ---------- round eleven: the flyers ----------
test('a flyer takes off when it travels, flies and glides at its own height, comes down, lands and perches when it stops', () => {
  const crowd = makeCrowd({ info }), id = 31, seen = new Map(); let alt = 0, top = 0, landed = false;
  const at = (v, secs, f) => { for (let i = 0; i < secs * FPS; i++) { const o = crowd.step(DT, [{ id, kind: 'flyer', model: 'Pteranodon2', state: v > 0 ? ST.WANDER : ST.IDLE, v, x: 0, z: 0, s: 5, fly: true }]).get(id); alt = o.alt; top = Math.max(top, alt); seen.set(o.a.clip, (seen.get(o.a.clip) || 0) + 1); if (f) f(o); } };
  at(0, 6); assert.equal(alt, 0, 'standing: on the ground'); assert.ok(seen.has('Perch') || seen.has('Idle'), 'perched: ' + [...seen.keys()]);
  seen.clear(); at(6, 40); assert.ok(seen.has('TakeOff') && seen.has('Fly') && seen.has('Glide'), 'flying: ' + [...seen.keys()]); assert.ok(alt > 10 && Math.abs(alt - cruiseOf(id)) < 0.5, 'at its cruising height: ' + alt.toFixed(1));
  seen.clear(); at(0, 30, (o) => { if (o.a.clip === 'Land') landed = true; }); assert.ok(landed, 'it lands'); assert.equal(alt, 0, 'down again'); assert.ok(seen.has('Perch') || seen.has('Idle'));
  // slow steps on the ground are a walk, not a flight
  seen.clear(); at(0.6, 6); assert.equal(alt, 0); assert.ok(seen.has('Walk'), 'walks: ' + [...seen.keys()]);
  // two flyers never cruise at one height (each its own)
  assert.ok(Math.abs(cruiseOf(1) - cruiseOf(2)) > 0.01);
});

test('DINO SOUND 2: a fishing flyer goes onto its circle and off it no faster than it flies round it, at any speed of the clock', () => {
  for (const dt of [1 / 60, 4 / 60]) {
    const crowd = makeCrowd({ info }), id = 33; let ox = 0, oz = 0, most = 0;
    const at = (state, v, secs) => { for (let i = 0; i < secs / dt; i++) { const o = crowd.step(dt, [{ id, kind: 'flyer', model: 'Pteranodon2', state, v, x: 0, z: 0, s: 5, fly: true }]).get(id); most = Math.max(most, Math.hypot(o.ox - ox, o.oz - oz) / dt); ox = o.ox; oz = o.oz; } };
    at(ST.WANDER, 6, 8); at(ST.FISHING, 0, 12);
    assert.ok(Math.hypot(ox, oz) > RING * 0.75, 'it circles while it fishes (' + Math.hypot(ox, oz).toFixed(2) + ' m out)');
    at(ST.WANDER, 6, 12);
    assert.ok(Math.hypot(ox, oz) < 0.5, 'and comes back off its circle');
    assert.ok(most <= RING_V * 1.5 + 1e-6, 'never faster than ' + RING_V * 1.5 + ' m/s on or off its circle (' + most.toFixed(2) + ')');
  }
});

// ---- round twelve: the swimmers ----
test('round twelve: a swimmer\'s clip is by its speed and its turn, it comes up with Surface, bites and is struck once, and never in step', () => {
  const info = (m) => CLIPS[m].clips, crowd = makeCrowd({ info });
  const one = (o) => ({ id: 1, kind: 'mosasaur', model: 'Mosasaurus', state: 1, v: 1, x: 0, z: 0, s: 7.6, swim: true, turn: 0, surf: false, hit: false, bite: false, ...o });
  const run = (o, secs = 2) => { let p = null; for (let i = 0; i < secs * 30; i++) p = crowd.step(1 / 30, [one(o)]).get(1); return p.a.clip; };
  const sw = CLIPS.Mosasaurus.clips.Swim[1] * 7.6, fast = CLIPS.Mosasaurus.clips.SwimFast[1] * 7.6;
  assert.equal(run({ v: sw }), 'Swim'); assert.equal(run({ v: fast * 1.1 }), 'SwimFast'); assert.equal(run({ v: 0.02 }), 'Idle');
  assert.equal(run({ v: sw, turn: 0.3 }), 'TurnLeft'); assert.equal(run({ v: sw, turn: -0.3 }), 'TurnRight');
  assert.equal(run({ state: 23, v: 0.3, surf: true }), 'Surface');
  // (off the top it dives: Dive once, then back to swimming; a steep dive begun plays it too, but not again within DIVE_GAP)
  assert.equal(crowd.step(1 / 30, [one({ v: sw })]).get(1).a.clip, 'Dive', 'leaving the top: Dive');
  assert.ok(['Swim', 'Glide'].includes(run({ v: sw }, 21)), 'then it swims on (or coasts)');
  assert.equal(crowd.step(1 / 30, [one({ v: sw, dive: true })]).get(1).a.clip, 'Dive', 'a steep dive begun: Dive');
  run({ v: sw }, 4); assert.notEqual(crowd.step(1 / 30, [one({ v: sw, dive: true })]).get(1).a.clip, 'Dive', 'not again so soon');
  crowd.step(1 / 30, [one({ v: sw })]); assert.equal(crowd.step(1 / 30, [one({ v: sw, hit: true })]).get(1).a.clip, 'Hit', 'struck: Hit at once');
  run({ v: sw, hit: true }, 3); assert.notEqual(run({ v: sw, hit: true }, 1), 'Hit', 'once, not again while the mark stays');
  let bit = 0; for (let i = 0; i < 30 * 30; i++) if (crowd.step(1 / 30, [one({ state: 19, v: sw * 0.5 })]).get(1).a.clip === 'Bite') bit++;
  assert.ok(bit > 0 && bit < 30 * 30 * 0.6, 'fishing, it bites now and then (' + bit + ' frames of 900)');
  // a shark's Idle is a slow swim; it has no Surface clip, so it never plays one
  assert.ok(!CLIPS.Cretoxyrhina.clips.Surface && CLIPS.Cretoxyrhina.clips.Idle[1] > 0);
  // a family swimming together: never two on the same frame of the same clip
  const c2 = makeCrowd({ info }), fam = Array.from({ length: 6 }, (_, i) => ({ id: 100 + i, kind: 'plesio', model: 'Plesiosaur', state: 1, v: 1, x: i * 3, z: 0, s: 2.6, swim: true, turn: 0 }));
  let same = 0; for (let f = 0; f < 300; f++) { const P = c2.step(1 / 30, fam), ps = fam.map((a) => P.get(a.id)); for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) if (ps[i].a.clip === ps[j].a.clip && Math.abs(ps[i].a.t - ps[j].a.t) < 1 / 30) same++; }
  assert.equal(same, 0, 'never in step');
});
