// DINO VIEW 4: one rock for the Dino Lab and the Erosion Lab (labs/erosion/rocklook.js), checked without a browser:
//   nice -n 10 node --test labs/dino/tests/rock.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PALE, DARK, LIGHT, ROCK, HIGH, MOST, SHADE_GLSL, colours, rockNoise, rockField, paleness, shade, noiseMap } from '../../erosion/rocklook.js?v=1';
import { PRESETS, settingsFor } from '../../erosion/presets.js';
import { LOOK, looks, chunkArrays, morphArrays, forestCount, cellColour, rockTone, noiseOf } from '../land.js?v=6';
import { shoreGround } from '../waterland.js?v=2';
import { loadLand } from '../../ecosystem-rt/island.js';
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8'), hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url)));

test('both labs take the island\'s rock from the one place, and only the Dinosaur island is changed in the Erosion Lab', () => {
  for (const k in PALE) assert.equal(LOOK[k], PALE[k]);
  const S = settingsFor('dino-island').rock, C = colours('erosion');
  assert.deepEqual([S.hardColour, S.softColour, S.stripeColour, S.capColour, S.tone, S.vary], [C.hard, C.soft, C.stripe, C.cap, ROCK.tone, ROCK.vary]);
  assert.ok(ROCK.vary > 0 && ROCK.tone > 0.5, 'pale, with some variance');
  for (const p of PRESETS) if (!/^dino-island/.test(p.id)) { const r = settingsFor(p.id).rock; assert.ok(r.tone === 1 && r.vary === 0, p.id + ' is drawn as before'); }
  for (const f of ['../land.js', '../terrain.js', '../../erosion/presets.js', '../../erosion/shaders.js', '../../erosion/view.js']) assert.ok(!read(f).includes(PALE.hard) && !read(f).includes(C.hard), f + ' has no copy of its own');
});

test('the dark end is the Erosion Lab\'s old dark rock', () => {
  const old = { hard: '#3b3733', soft: '#2e2b28', stripe: '#22201e', cap: '#45413b' }, C = colours('erosion'), s = shade(0);
  for (const k in old) hex(C[k]).forEach((v, i) => assert.ok(Math.abs(v * s[i] - hex(old[k])[i]) < 8, k + ' ' + v * s[i] + ' ' + hex(old[k])[i]));
  assert.deepEqual(shade(1), [1, 1, 1]); assert.equal(LIGHT.dino, 1);
});

test('the noise: broad, smooth, the same for the same seed, and it never repeats', () => {
  const f = rockNoise(7), g = rockNoise(7), o = rockNoise(8), V = []; let steep = 0, lo = 1, hi = 0, other = 0;
  for (let i = 0; i < 100; i++) for (let j = 0; j < 100; j++) { const x = i * 40 - 2000, z = j * 40 - 2000, v = f(x, z); V.push(v); assert.equal(v, g(x, z)); lo = Math.min(lo, v); hi = Math.max(hi, v); other += Math.abs(v - o(x, z)); steep = Math.max(steep, Math.abs(f(x + 5, z) - v) / 5, Math.abs(f(x, z, 5) - v) / 5); }
  assert.ok(lo < 0.05 && hi > 0.95, 'from ' + lo + ' to ' + hi); assert.ok(steep < 0.012, 'no edge: at most ' + steep + ' a metre'); assert.ok(other / 1e4 > 0.15, 'another seed, another rock');
  const m = V.reduce((a, b) => a + b) / 1e4; assert.ok(Math.abs(m - 0.5) < 0.06, 'mean ' + m);
  // (like itself 80 m off, unlike itself at any shift past 500 m, either way: no repeat)
  const like = (di, dj) => { let s = 0, q = 0, n = 0; for (let i = 0; i + di < 100; i++) for (let j = 0; j + dj < 100; j++) { const a = V[i * 100 + j] - m, b = V[(i + di) * 100 + j + dj] - m; s += a * b; q += (a * a + b * b) / 2; n++; } return s / q; };
  assert.ok(like(2, 0) > 0.7 && like(0, 2) > 0.7, 'hundreds of metres across ' + like(2, 0));
  for (let d = 13; d < 60; d++) for (const [a, b] of [[d, 0], [0, d], [d, d]]) if (a < 60 && b < 60) assert.ok(like(a, b) < 0.6, 'like itself ' + d * 40 + ' m off: ' + like(a, b));
});

test('the Erosion Lab\'s picture of the noise is the Dino Lab\'s noise', () => {
  const f = rockNoise(7), M = noiseMap(7, 4096); let worst = 0;
  const at = (x, z, h) => { const u = ((x + HIGH[0] * h) / M.span + 0.5) * M.size - 0.5, v = ((z + HIGH[1] * h) / M.span + 0.5) * M.size - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, d = (p, q) => M.data[(q * M.size + p) * 4] / 255; return (d(i, j) * (1 - a) + d(i + 1, j) * a) * (1 - b) + (d(i, j + 1) * (1 - a) + d(i + 1, j + 1) * a) * b; };
  for (let x = -2000; x <= 2000; x += 97) for (let z = -2000; z <= 2000; z += 103) for (const h of [0, 300, 650]) worst = Math.max(worst, Math.abs(at(x, z, h) - f(x, z, h)));
  assert.ok(worst < 0.06, 'at most ' + worst + ' apart');
});

test('the tone is the mean and the variance goes to either side of it; the shader does the same sum', () => {
  assert.equal(paleness(0.5, 0.7, 1), 0.7); assert.equal(paleness(0, 0.5, 1), 0); assert.equal(paleness(1, 0.5, 1), 1); assert.equal(paleness(0, 0.1, 1), 0); assert.ok(paleness(1, 1, 1) <= MOST);
  const m = SHADE_GLSL.match(/mix\(vec3\(([^)]+)\), vec3\(1\.0\), clamp\((.+?), 0\.0, ([\d.]+)\)\)/); assert.deepEqual(m[1].split(',').map(Number), DARK); assert.equal(+m[3], MOST);
  const sum = new Function('u', 'K', 'return ' + m[2]); for (const [u, t, v] of [[0.2, 1, 0.5], [0.9, 0.3, 0.7]]) assert.ok(Math.abs(Math.max(0, Math.min(MOST, sum(u, { x: t, y: v }))) - paleness(u, t, v)) < 1e-9);
  // (what is shipped: from place to place no more than the photographs' lit cliffs differ among themselves, 45 to 62 of lightness)
  const light = (k) => { const y = 0.16 * k; return 116 * Math.cbrt(y) - 16; }, F = (u) => shade(paleness(u, ROCK.tone, ROCK.vary))[1] ** 2.2, spread = light(F(0.95)) - light(F(0.05));
  assert.ok(spread > 6 && spread < 17, 'spread ' + spread);
});

test('each corner knows how much of its colour is bare rock: a cliff nearly all, grass and sand none; a pale even rock is the colour as it was', () => {
  const C = looks(), F = forestCount(L), n = L.n, o = [0, 0, 0], s = { 1: [0, 0], 2: [0, 0], 4: [0, 0] };
  for (let k = 0; k < n * n; k += 37) { const K = L.kind[k]; if (!s[K]) continue; const v = cellColour(L, k, C, K === 4 && F[k] ? null : F, o, 0); assert.ok(v >= 0 && v <= 1.0001, v); s[K][0] += v; s[K][1]++; }
  assert.equal(s[1][0], 0); assert.equal(s[2][0], 0); assert.ok(s[4][0] / s[4][1] > 0.85, 'cliffs ' + s[4][0] / s[4][1]);
  assert.deepEqual(rockTone(0, 0.2), [1, 1, 1]); assert.deepEqual(rockTone(1, 0.9, { tone: 1, vary: 0 }), [1, 1, 1]);
});

test('no jump in the rock where a piece of ground changes its step: a corner slid over is the coarser piece\'s, share and noise', () => {
  const C = looks(), F = forestCount(L), f = shoreGround(L, chunkArrays(L, 7, 9, 1, C, F, true), C), c = shoreGround(L, chunkArrays(L, 7, 9, 2, C, F, true), C), M = morphArrays(f, c); let seen = 0;
  for (let b = 0; b < c.nj; b++) for (let a = 0; a < c.ni; a++) { const i = f.is.indexOf(c.is[a]), j = f.js.indexOf(c.js[b]); if (i < 0 || j < 0) continue; for (const d of [0, 1]) assert.ok(Math.abs(M.tone[(j * f.ni + i) * 2 + d] - c.tone[(b * c.ni + a) * 2 + d]) < 1e-6); seen++; }
  assert.ok(seen > 500); f.ring.forEach((v, r) => assert.equal(f.tone[(f.grid + r) * 2], f.tone[v * 2], 'the skirt too'));
  const off = (n) => [[10, 20, 30], [900, -400, 80], [-1300, 700, 0]].map((p) => Math.abs(noiseOf(L)(...p) - rockNoise(n)(...p)));
  assert.ok(Math.max(...off(L.header.seed)) < 0.02 && Math.max(...off(L.header.seed + 1)) > 0.1, 'by the land\'s own seed');
});

test('the two dials are in the Clock window, each with its words, and work the ground at once', () => {
  const s = read('../main.js'), t = read('../terrain.js');
  for (const k of ['tone', 'vary']) { const m = s.match(new RegExp("\\['" + k + "', '([^']+)', 0, 1, 0\\.01, '(.+?)', PCT\\]")); assert.ok(m && m[2].length > 60, k); }
  assert.ok(s.includes('else land.setRock(k, v);')); assert.match(t, /rockK\.value\.set\(rock\.tone, rock\.vary\)/); assert.match(t, /water\.setRock\(rock\)/, 'and the hills in the mirror');
});

test('the Dino Lab reads the noise off a lattice: the same as worked out point by point, and near nothing to ask for again', () => {
  const f = rockNoise(7), g = rockField(7); let worst = 0, r = 1;
  for (let k = 0; k < 20000; k++) { r = (r * 16807) % 2147483647; const x = (r % 40000) / 10 - 2000; r = (r * 16807) % 2147483647; const z = (r % 40000) / 10 - 2000, h = k % 350; worst = Math.max(worst, Math.abs(f(x, z, h) - g(x, z, h))); }
  assert.ok(worst < 0.02, 'off by ' + worst);   // (of 1: under half a step of lightness at the variance shipped)
  const T = (q) => { const t = performance.now(); for (let k = 0; k < 40000; k++) q((k % 200) * 9 - 900, (k / 200 | 0) * 9 - 900, k % 300); return performance.now() - t; };
  T(f); T(g); assert.ok(Math.min(T(g), T(g), T(g)) < Math.min(T(f), T(f), T(f)) / 3, 'the lattice is no quicker than the noise');
});
