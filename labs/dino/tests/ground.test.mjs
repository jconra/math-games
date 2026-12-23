// DINO GROUND 1: the ground's texture rules, checked without a browser:   nice -n 10 node --test labs/dino/tests/*.test.mjs
// The tiles (groundPaint.js) keep land.js's colour as their average and wrap without a seam; the kinds at each corner
// (land.js groundMaps, groundMix) are sensible on the real island; chunkArrays hands them over without changing anything else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hash, wrapNoise, wrapFbm, wrapFbm2, ratioTile, meadowTile, paintSand, paintStrata, paintNoise, packTiles, MID } from '../groundPaint.js';
import { groundMaps, groundMix, chunkArrays, forestCount, looks, BANK, CHUNK, FLOOR_TO } from '../land.js';
import { loadLand } from '../../ecosystem-rt/island.js?v=31';
import { fileURLToPath } from 'node:url';

const lands = fileURLToPath(new URL('../../ecosystem-rt/lands/', import.meta.url));
const mean = (t, c) => { let s = 0; for (let i = c; i < t.length; i += 4) s += t[i]; return s / (t.length / 4); };

test('the noises wrap: a tile painted from them has no seam at its edges', () => {
  for (const [x, y] of [[0.3, 0.7], [2.9, 4.1], [7.5, 0.01]]) {
    assert.ok(Math.abs(wrapNoise(x, y, 8, 3) - wrapNoise(x + 8, y, 8, 3)) < 1e-9);
    assert.ok(Math.abs(wrapNoise(x, y, 8, 3) - wrapNoise(x, y - 8, 8, 3)) < 1e-9);
  }
  for (const t of [0.1, 0.55, 0.9]) {
    assert.ok(Math.abs(wrapFbm(0, t, 5, 4, 2) - wrapFbm(1, t, 5, 4, 2)) < 1e-9);
    assert.ok(Math.abs(wrapFbm2(t, 0, 3, 12, 3, 2) - wrapFbm2(t, 1, 3, 12, 3, 2)) < 1e-9);
  }
  // (a painted tile: the step across its edge is no bigger than the steps inside it)
  const s = 128, t = paintStrata(s), at = (x, y) => t[(y * s + x) * 4 + 3];
  let inside = 0, edge = 0;
  for (let y = 0; y < s; y++) { inside += Math.abs(at(s / 2, y) - at(s / 2 + 1, y)); edge += Math.abs(at(s - 1, y) - at(0, y)); }
  assert.ok(edge < inside * 2.5 + s * 4, 'edge ' + edge + ' inside ' + inside);
});

test('every tile keeps its average: the colour ratio averages one (a third in the tile) and the height averages a half', () => {
  const s = 128;
  for (const [name, t] of [['sand', paintSand(s)], ['strata', paintStrata(s)]]) {
    assert.equal(t.length, s * s * 4);
    for (let c = 0; c < 3; c++) assert.ok(Math.abs(mean(t, c) - MID) < 1.5, name + ' channel ' + c + ' ' + mean(t, c));
    assert.ok(Math.abs(mean(t, 3) - 127.5) < 2, name + ' height ' + mean(t, 3));
  }
  // (a photo tile, here a made-up one: any colours, the ratio's average is still a half)
  const ph = new Uint8Array(s * s * 4); for (let i = 0; i < s * s; i++) { ph[i * 4] = 40 + 150 * hash(i, 1); ph[i * 4 + 1] = 90 + 60 * hash(i, 2); ph[i * 4 + 2] = 20 + 30 * hash(i, 3); ph[i * 4 + 3] = 255; }
  const r = ratioTile(ph, s, s);
  for (let c = 0; c < 3; c++) assert.ok(Math.abs(mean(r, c) - MID) < 1.5, 'photo channel ' + c + ' ' + mean(r, c));
  assert.ok(Math.abs(mean(r, 3) - 127.5) < 2);
  // (the meadow is a photo-sized tile of the two grasses; Potato's packed tile keeps each kind's average in its channel)
  const m = meadowTile(ph, ph.map((v, i) => (i % 4 === 3 ? 255 : 255 - v)), s); assert.equal(m.length, s * s * 4);
  const p = packTiles(r, paintSand(s), paintStrata(s), r);
  for (let c = 0; c < 4; c++) assert.ok(Math.abs(mean(p, c) - MID) < 2.5, 'pack channel ' + c + ' ' + mean(p, c));
  // (the noise: four channels each spread evenly)
  const n = paintNoise(64); for (let c = 0; c < 4; c++) assert.ok(Math.abs(mean(n, c) - 127.5) < 2.5);
});

test('the same tile every time (painted from fixed seeds)', () => {
  assert.deepEqual(paintSand(32), paintSand(32)); assert.deepEqual(paintStrata(32), paintStrata(32));
  assert.notDeepEqual(paintSand(32, 1), paintSand(32, 2));
});

test('the kinds at each cell of the real island: sand on the beaches, stone on the cliffs, mud by fresh water, a wood\'s floor under trees', async () => {
  const L = await loadLand('dino-island-seed7', lands), n = L.n, F = forestCount(L), M = groundMaps(L, F), o = new Float32Array(4);
  const seen = { sand: 0, cliff: 0, wetWater: 0, bank: 0, wood: 0, woodedCliff: 0 };
  for (let k = 0; k < n * n; k += 3) {
    groundMix(L, k, M, o, 0);
    for (let q = 0; q < 4; q++) assert.ok(o[q] >= 0 && o[q] <= 1, 'cell ' + k + ' share ' + q + ' ' + o[q]);
    assert.ok(o[0] + o[1] + o[2] + o[3] <= 1 + 1e-6, 'cell ' + k + ' shares add to over one');
    const kind = L.kind[k];
    if (kind === 1) { assert.equal(o[0], 1); seen.sand++; }
    // (a cliff is rock; DINO PLANTS 1: where trees stand thick on one not too steep, it has the wood's floor in part)
    if (kind === 4) { assert.ok(Math.abs(o[1] + o[3] - 1) < 1e-6); if (!M.wood[k] || L.slope[k] >= FLOOR_TO[1]) { assert.equal(o[1], 1); seen.cliff++; } else if (o[3] > 0.4) seen.woodedCliff++; }
    if ((kind === 5 || kind === 6) && L.slope[k] < 18) { assert.equal(o[2], 1); seen.wetWater++; }
    if (kind === 2 && M.bank[k] > 0) seen.bank++;
    if (kind === 2 && o[3] > 0.5) seen.wood++;
  }
  for (const k in seen) assert.ok(seen[k] > 100, k + ' seen ' + seen[k]);
  // (the banks reach BANK cells from the water and no further)
  let far = 0; for (let k = 0; k < n * n; k += 5) if (M.bank[k] > 0 && L.kind[k] !== 5 && L.kind[k] !== 6) {
    const i = k % n, j = (k / n) | 0; let near = false;
    for (let b = -BANK; b <= BANK && !near; b++) for (let a = -BANK; a <= BANK; a++) { const q = (j + b) * n + i + a; if (q >= 0 && q < n * n && (L.kind[q] === 5 || L.kind[q] === 6)) { near = true; break; } }
    if (!near) far++;
  }
  assert.equal(far, 0);
});

test('chunkArrays with the kinds hands them over, four a corner, skirt too, and changes nothing else', async () => {
  const L = await loadLand('dino-island-seed7', lands), C = looks(), F = forestCount(L), M = groundMaps(L, F);
  for (const step of [1, 4]) {
    const a = chunkArrays(L, 7, 9, step, C, F, true), b = chunkArrays(L, 7, 9, step, C, F, true, M);
    assert.equal(a.mix, null);
    assert.equal(b.mix.length, b.pos.length / 3 * 4);
    assert.deepEqual(b.pos, a.pos); assert.deepEqual(b.col, a.col); assert.deepEqual(b.index, a.index);
    // (the skirt's corners carry their rim corner's kinds)
    const V = b.pos.length / 3, per = Math.floor(CHUNK / step) + 1, grid = per * per;
    assert.ok(V > grid); for (let q = 0; q < 4; q++) assert.equal(b.mix[grid * 4 + q], b.mix[q]);
  }
});
