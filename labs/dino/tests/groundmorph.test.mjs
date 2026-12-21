// DINO VIEW 1: the ground never changes in a block. Each piece slides over to the next coarser step's look by each
// corner's distance (land.js morphArrays, morphBand); these walk the eye over the real island as terrain.js picks each
// piece's step, and check that whenever a piece changes step, the finer of the two already looked exactly like the coarser.
//   nice -n 10 node --test labs/dino/tests/groundmorph.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chunkArrays, looks, morphArrays, morphBand, GROUND_STEPS, CHUNK } from '../land.js';
import { loadLand } from '../../ecosystem-rt/island.js';

const LAND = fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url));
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

test('ground: whenever a piece changes step, every corner of the finer one is already fully at the coarser look', async () => {
  const L = await loadLand('dino-island-seed7', LAND), C = looks(), per = Math.ceil(L.n / CHUNK), P = [];
  for (let cj = 0; cj < per; cj++) for (let ci = 0; ci < per; ci++) { const a = chunkArrays(L, ci, cj, 8, C, null, false); P.push({ c: a.centre, r: a.radius, flat: a.flat, x: [0, a.is.length - 1].map((k) => (a.is[k] + 0.5) * L.cell - L.world / 2), z: [0, a.js.length - 1].map((k) => (a.js[k] + 0.5) * L.cell - L.world / 2) }); }
  let changes = 0;
  for (const [tier, steps] of Object.entries(GROUND_STEPS)) {
    const pick = (p, e) => { const d = Math.max(0, Math.hypot(p.c[0] - e.x, p.c[2] - e.z) - p.r * 0.75); for (const [dd, st] of steps) if (d < dd) return st; return 8; };
    // (corners of the piece: the four, and points along its edges, the nearest and furthest a corner can be)
    const worst = (p, e, band, want) => { let m = want ? 1 : 0; for (let u = 0; u <= 8; u++) for (let v = 0; v <= 8; v++) { const x = p.x[0] + (p.x[1] - p.x[0]) * u / 8, z = p.z[0] + (p.z[1] - p.z[0]) * v / 8, t = smooth(band[0], band[1], Math.hypot(x - e.x, z - e.z)); m = want ? Math.min(m, t) : Math.max(m, t); } return m; };
    for (const [x0, z0, dx, dz] of [[-1900, -1800, 1, 0.9], [1900, -300, -1, 0.1], [-200, 1900, 0.2, -1], [-1500, 1500, 0.7, -0.7]]) {
      const was = new Map();
      for (let s = 0; s < 4600; s += 6) {
        const e = { x: x0 + dx * s, z: z0 + dz * s };
        P.forEach((p, i) => {
          const st = pick(p, e), w = was.get(i); was.set(i, st);
          if (w === undefined || w === st) return;
          changes++;
          const fine = Math.min(w, st), band = morphBand(steps, fine, p.r, p.flat);
          assert.ok(band, `${tier}: step ${fine} of a piece changes but has no band`);
          assert.ok(worst(p, e, band, true) > 0.999, `${tier}: piece ${i} goes ${w} -> ${st} while not all of it looks like step ${Math.max(w, st)}`);
        });
      }
    }
  }
  assert.ok(changes > 200, 'enough changes seen: ' + changes);
});

test('ground: a piece slid fully over has the coarser piece\'s very heights at its corners', async () => {
  const L = await loadLand('dino-island-seed7', LAND), C = looks();
  for (const [ci, cj, f, c] of [[5, 7, 1, 2], [9, 3, 2, 4], [12, 12, 4, 8], [15, 15, 1, 2]]) {
    const A = chunkArrays(L, ci, cj, f, C, null, true), B = chunkArrays(L, ci, cj, c, C, null, true), M = morphArrays(A, B);
    let shared = 0;
    for (let b = 0; b < A.nj; b++) for (let a = 0; a < A.ni; a++) {
      const o = b * A.ni + a, I = B.is.indexOf(A.is[a]), J = B.js.indexOf(A.js[b]);
      if (I >= 0 && J >= 0) { shared++; assert.ok(Math.abs(M.y[o] - B.pos[(J * B.ni + I) * 3 + 1]) < 1e-4, 'a shared corner takes the coarse height'); }
      else { const ys = []; const A0 = B.is.findIndex((v, k) => v <= A.is[a] && B.is[k + 1] >= A.is[a]), B0 = B.js.findIndex((v, k) => v <= A.js[b] && B.js[k + 1] >= A.js[b]); for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) ys.push(B.pos[((B0 + q) * B.ni + A0 + p) * 3 + 1]); assert.ok(M.y[o] >= Math.min(...ys) - 1e-4 && M.y[o] <= Math.max(...ys) + 1e-4, 'an in-between corner lies on the coarse cell'); }
    }
    assert.ok(shared >= B.ni * B.nj - 1, 'every coarse corner is a fine one');
  }
});
