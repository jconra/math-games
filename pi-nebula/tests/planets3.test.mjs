// PLANETS 3 (the game's maker, 2026-11-30): "I am hoping that each of the alien planets can have more unique features,
// aside from different colors", and "I imagine each world being like that, different colors, different features,
// different plants". Each colour set is its own world (src/planet/kinds.js worldOf): its own feature, ground underfoot,
// plants and trees. What he chose stays exactly as it was: every colour, the moon, the mesas and spires, the landing
// place, the wreck's site, the pods, the trees' places and the land round the landing place, checked against numbers
// frozen from main before any of this was built (tests/planets3-main.json: rigs/planets-3/freeze.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { makeLand, finishLand, WIDTH } from '../src/planet/land.js';
import { KINDS, kindById, familiarOf, worldOf, lookOf, coverOf, hsl } from '../src/planet/kinds.js';
import { rng, subSeed } from '../src/planet/noise.js';
import { wreckPlan, breakApart, wreckSite, settle, wreckFor, apply } from '../src/planet/wreck.js';
import { podsPlan } from '../src/planet/pods.js';
import * as EXPLORER from '../kit/ships/explorer-built.hull.js';
import * as MINER from '../kit/ships/miner-built.hull.js';
import * as MEDIC from '../kit/ships/medic-built.hull.js';
import * as HAULER from '../kit/ships/hauler-built.hull.js';

const MAIN = JSON.parse(fs.readFileSync(new URL('./planets3-main.json', import.meta.url)));
const h = (s) => crypto.createHash('sha1').update(typeof s === 'string' ? s : Buffer.from(s.buffer, s.byteOffset, s.byteLength)).digest('hex').slice(0, 16);
const r3 = (v) => Math.round(v * 1000) / 1000;
const wrap = (d) => d - WIDTH * Math.round(d / WIDTH);
// the colours added after every draw this round (drawing nothing): left out when the palettes are compared with main's
export const ADDED_COLOURS = ['bed', 'water'];
const asMain = (pal) => { const o = { ...pal }; for (const k of ADDED_COLOURS) delete o[k]; return o; };

// what was frozen from main for a land (as rigs/planets-3/freeze.mjs records it)
const buf = (s) => { const b = Buffer.from(s, 'base64'), u = new Uint8Array(b.length); u.set(b); return u.buffer; };
function hullSoup({ HULL, Q }) {
  const p = new Int16Array(buf(HULL.pos)), t = new Uint16Array(buf(HULL.tris)), pos = new Float32Array(t.length * 3);
  for (let i = 0; i < t.length; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = p[t[i] * 3 + c] / Q;
  return { skin: { position: { size: 3, array: pos } } };
}
const HULLS = { explorer: hullSoup(EXPLORER), miner: hullSoup(MINER), medic: hullSoup(MEDIC), hauler: hullSoup(HAULER) };
const boxOf = (soups) => { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (const S of Object.values(soups)) { const A = S.position.array; for (let i = 0; i < A.length; i += 3) for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], A[i + c]); max[c] = Math.max(max[c], A[i + c]); } } return { min, max }; };
export function wreckOn(land, seed = land.seed) {
  const w = wreckFor(seed), soups = HULLS[w.ship], plan = wreckPlan(seed, boxOf(soups), { ship: w.ship, pieces: w.pieces }), broken = breakApart(soups, plan);
  const ps = broken.pieces.map((pc) => { const pts = pc.skin.position.array, b = boxOf(pc); return { pts, pivot: [0, 1, 2].map((c) => (b.min[c] + b.max[c]) / 2) }; });
  const placed = settle(ps, land, wreckSite(land, seed), plan);
  const tris = []; placed.mats.forEach((m, k) => { const A = ps[k].pts; for (let i = 0; i < A.length; i += 3) tris.push(...apply(m, A[i], A[i + 1], A[i + 2])); });
  return { site: placed.site, tris: Float32Array.from(tris) };
}
export function record(L, { pods = true } = {}) {
  const { x, z, y } = L.landing, N = L.N, T = L.gap, site = wreckSite(L);
  const near = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const px = -WIDTH / 2 + i * T, pz = -WIDTH / 2 + j * T; if (Math.hypot(wrap(px - x), wrap(pz - z)) <= 140) near.push(L.H[j * N + i]); }
  const t120 = []; for (let k = 0; k < L.trees.length; k += 6) if (Math.hypot(wrap(L.trees[k] - x), wrap(L.trees[k + 2] - z)) <= 120) t120.push(r3(L.trees[k]), r3(L.trees[k + 2]));
  const out = { landing: [x, z, r3(y)], raised: h(JSON.stringify(L.raised.filter((f) => f.type === 'mesa' || f.type === 'spire').map((f) => [f.type, r3(f.x), r3(f.z), r3(f.r), r3(f.h)]))), site: [r3(site.x), r3(site.z), r3(site.yaw)], trees120: h(JSON.stringify(t120)), near: h(Float32Array.from(near)) };
  if (pods) { const W = wreckOn(L); out.pods = h(JSON.stringify(podsPlan(L, L.seed, W).pods.map((p) => [r3(p.x), r3(p.z), r3(p.yaw)]))); }
  return out;
}
// the twelve worlds, as the game's maker was told them (PLAN.md ruling 2), and a seed of each
export const TWELVE = [
  ['meadow', 23, 'ponds'], ['meadow', 2, 'domes'], ['meadow', 7, 'boulders'], ['meadow', 5, 'lakes'], ['meadow', 43, 'pans'], ['meadow', 50, 'lakes'],
  ['canyon', 3, 'playas'], ['canyon', 4, 'stacks'], ['canyon', 18, 'oasis'], ['canyon', 37, 'boulders'], ['canyon', 1, 'mounds'], ['canyon', 9, 'playas'],
];

test('which world a seed makes is its palette\'s own colour set, known before the land is made', () => {
  for (const K of [kindById('meadow'), kindById('canyon')]) for (let s = 1; s <= 400; s++) {
    const W = worldOf(s, K), P = K.palette(rng(subSeed(s, 'palette')), { familiar: familiarOf(s, K) });
    assert.equal(W.look, lookOf(s, K)); assert.equal(W.familiar, P.familiar);
    // (the sky overhead is its colour set's own, unjittered: the colour set the palette drew)
    if (!W.familiar) assert.deepEqual(P.air.zenith, hsl(...K.looks[W.look].zenith), `${K.id} ${s}`);
    assert.equal(W.world, W.familiar ? K.earthWorld : K.worlds[W.look]);
  }
  assert.equal(worldOf(11, kindById('moon')).feature, null, 'the moon gains nothing');
});

test('every colour of every world is as it was (seeds 1 to 2000, each kind)', () => {
  for (const K of KINDS) for (let s = 1; s <= 2000; s++) {
    const P = K.palette(rng(subSeed(s, 'palette')), { familiar: familiarOf(s, K) });
    assert.equal(h(JSON.stringify(asMain(P))), MAIN.palettes[K.id][s - 1], `${K.id} ${s}: a colour changed`);
    if (K.air) assert.ok(P.bed, `${K.id} ${s}: no bed colour`);
  }
});

test('each of the twelve worlds gains its own thing, and the moon nothing', () => {
  for (const [kind, seed, id] of TWELVE) assert.equal(worldOf(seed, kindById(kind)).feature.id, id, `${kind} ${seed}`);
  // (every colour set its own world: ten alien worlds, two of Earth's colours; each a different kind and feature pair
  // with a different name)
  const names = new Set(TWELVE.map(([k, s]) => worldOf(s, kindById(k)).world.name));
  assert.equal(names.size, 12);
  for (const s of [1, 11, 17]) assert.equal(makeLand(s, { kind: 'moon', n: 256 }).feature, null);
});

test('what he chose stays where it was: the landing place, mesas and spires, wreck site, pods, trees and land by the landing place', () => {
  // (the game's own size; seeds 1 to 300 of each kind are swept by rigs/planets-3/sweep.mjs)
  for (const kind of ['meadow', 'canyon', 'moon']) for (const seed of [1, 2, 3, 4, 7, 9, 18, 23, 37, 43]) {
    const L = makeLand(seed, { kind }), R = record(L, { pods: seed <= 4 }), M = MAIN.lands[kind][seed];
    for (const k of Object.keys(R)) assert.deepEqual(R[k], M[k], `${kind} ${seed}: its ${k} changed`);
    if (kind === 'moon' && MAIN.moon[seed]) assert.deepEqual({ H: h(L.H), NM: h(L.NM), EX: h(L.EX) }, MAIN.moon[seed], `the moon ${seed} changed`);
  }
});

test('the same seed makes the same world, and the worker\'s way answers the same', () => {
  for (const [kind, seed] of [['meadow', 43], ['canyon', 3]]) {
    const a = makeLand(seed, { kind, n: 512 }), b = makeLand(seed, { kind, n: 512 }), c = finishLand(a.data());
    assert.equal(h(a.H), h(b.H)); assert.deepEqual(a.feature, b.feature); assert.deepEqual(c.feature, a.feature); assert.equal(c.world, a.world);
  }
});
