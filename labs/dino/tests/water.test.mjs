// DINO SEA 1: what the water knows of the land (waterland.js) and the promises its drawing keeps, checked without a browser:
//   nice -n 10 node --test labs/dino/tests/water.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { throughWater, depthMap, depthOf, topMap, freshAttributes, shoreGround, joinStreams, sinkBanks, rockiness, rippleTile, whiteWater, rocksInWater, foamSteps, ROCKS, ROCK_WAYS, ROCK_ROWS, SEA_WATER, FRESH_WATER, BED, SHORE, SLOPE, SLOPE2 } from '../waterland.js';
import { looks, forestCount, groundMaps, chunkArrays, waterArrays, CHUNK } from '../land.js?v=7';
import { stoneSteps, rimOf } from '../rock.js';
import { drain } from '../steps.js';
import { loadLand } from '../../ecosystem-rt/island.js';
const lands = fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url));
const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');

test('pale sand goes turquoise in the shallows, then blue, then the deep\'s own blue, with no step on the way', () => {
  const at = (d) => throughWater(BED.sand, d), [r2, g2, b2] = at(4), [r1, g1] = at(1);
  assert.deepEqual(at(0), BED.sand);
  assert.ok(g2 > 1.8 * r2 && b2 > 1.8 * r2 && g2 > 0.85 * b2, 'turquoise at 4 m: ' + at(4)); assert.ok(g1 > r1 && g1 < 1.6 * r1, 'still sandy at 1 m: ' + at(1));
  const [r12, g12, b12] = at(12); assert.ok(b12 > 1.25 * g12 && g12 > 4 * r12, 'blue at 12 m: ' + at(12));
  at(60).forEach((v, i) => assert.ok(Math.abs(v - SEA_WATER.deep[i]) < 1e-9, 'nothing of the floor at 60 m'));
  for (let d = 0; d < 60; d += 0.1) { const a = at(d), b = at(d + 0.1); a.forEach((v, i) => { assert.ok(b[i] <= v + 1e-9 && v - b[i] < 0.05, 'a step at ' + d); }); }
  // (half the light: half the colour, sand and water alike)
  throughWater(BED.sand.map((v) => v / 2), 5, 0.5).forEach((v, i) => assert.ok(Math.abs(v - at(5)[i] / 2) < 1e-9));
  assert.ok(FRESH_WATER.k.every((k, i) => k > 3 * SEA_WATER.k[i]), 'a river is seen into far less than the sea');
});

test('the picture of the sea\'s floor gives back its depth, and knows the sea\'s edge from a lake\'s', async () => {
  const L = await loadLand('dino-island-seed7', lands), n = L.n, P = depthMap(L); let shallow = 0, deep = 0, inland = 0, off = 0;
  for (let k = 0; k < n * n; k += 7) {
    const d = L.sea - L.height[k], got = depthOf(P[k * 4], P[k * 4 + 1]), a = P[k * 4 + 3] / 255;
    if (L.kind[k] === 0 && d > 0 && d < 5.3) { shallow++; assert.ok(Math.abs(got - d) < 0.03, d + ' m read as ' + got); }
    if (L.kind[k] === 0 && d >= 6 && d < 40) { deep++; assert.ok(Math.abs(got - d) < 0.03 * d + 0.1, d + ' m read as ' + got); }
    if ((L.kind[k] === 5 || L.kind[k] === 6) && L.water[k] > 3) { inland++; if (a < SHORE * 0.35) off++; }
    if (L.kind[k] === 0 && d > 0) assert.ok(a >= SHORE - 0.01, 'the sea is never taken for land');
  }
  assert.ok(shallow > 1000 && deep > 2000 && inland > 500); assert.ok(off > inland * 0.9, 'the sea\'s sheet is not drawn over ' + off + ' of ' + inland + ' lake and river spots');
});

test('no beige band round the cliffs: under the sea a steep floor is rock, a beach\'s runs on as sand', async () => {
  const L = await loadLand('dino-island-seed7', lands), C = looks(), F = forestCount(L), M = groundMaps(L, F), n = L.n, per = Math.ceil(n / CHUNK), cliff = [0, 0, 0], beach = [0, 0];
  for (let cj = 0; cj < per; cj++) for (let ci = 0; ci < per; ci++) {
    const probe = chunkArrays(L, ci, cj, 8, C, null, false); if (probe.lo > 0 || probe.hi < 0) continue;
    const was = chunkArrays(L, ci, cj, 1, C, F, true, M), a = shoreGround(L, chunkArrays(L, ci, cj, 1, C, F, true, M), C);
    assert.deepEqual(a.pos, was.pos, 'the land\'s shape is left alone');
    for (let v = 0; v < a.grid; v++) {
      const i = Math.round((a.pos[v * 3] + 2000) / L.cell - 0.5), j = Math.round((a.pos[v * 3 + 2] + 2000) / L.cell - 0.5), k = j * n + i;
      if (L.kind[k] !== 0) { for (let s = 0; s < 4; s++) assert.equal(a.mix[v * 4 + s], was.mix[v * 4 + s], 'dry land is left alone'); continue; }
      if (L.height[k] < -12 || i < 1 || j < 1 || i > n - 2 || j > n - 2) continue;
      const near = [k - 1, k + 1, k - n, k + n].filter((q) => L.kind[q] !== 0); if (near.length < 2) continue;
      if (near.every((q) => L.kind[q] === 4)) { cliff[0]++; cliff[1] += a.mix[v * 4 + 1]; cliff[2] += was.mix[v * 4]; }
      if (near.every((q) => L.kind[q] === 1)) { beach[0]++; beach[1] += a.mix[v * 4]; }
    }
  }
  assert.ok(cliff[0] > 200 && beach[0] > 100, cliff[0] + ' cliff corners, ' + beach[0] + ' beach corners');
  assert.equal(cliff[2] / cliff[0], 1, 'they were all sand before'); assert.ok(cliff[1] / cliff[0] > 0.8, 'rock now: ' + cliff[1] / cliff[0]); assert.ok(beach[1] / beach[0] > 0.8, 'still sand: ' + beach[1] / beach[0]);
  assert.equal(rockiness({ kind: [1], slope: [0] }, 0), 0);
});

test('what the water mirrors: the island as high as it stands, its trees on it, nothing over the sea', async () => {
  const L = await loadLand('dino-island-seed7', lands), T = topMap(L, forestCount(L)), at = (x, z) => { const q = (Math.floor((z + 2000) / 4000 * T.size) * T.size + Math.floor((x + 2000) / 4000 * T.size)) * 4; return (T.data[q + 3] / 255) ** 2 * T.most; };
  let n = 0; for (let t = 0; t < L.trees.length; t += 600) { const h = L.trees[t + 3]; if (h < 8) continue; n++; assert.ok(at(L.trees[t], L.trees[t + 1]) > L.trees[t + 2] + h * 0.55, 'a tree stands over its ground'); }
  assert.ok(n > 50); assert.equal(at(-1900, -1900), 0); assert.ok(T.most > 300 && T.most < 900);
});

test('a river runs down its own water, a lake does not run, and the edge is where the depth runs out', async () => {
  const L = await loadLand('dino-island-seed7', lands), w = waterArrays(L), A = freshAttributes(L, w.pos), n = L.n; let down = 0, runs = 0, still = 0, lakes = 0, banks = 0;
  for (let v = 0; v < A.depth.length; v++) {
    const x = w.pos[v * 3], z = w.pos[v * 3 + 2], k = L.cellAt(x, z), fx = A.flow[v * 3], fz = A.flow[v * 3 + 1], st = A.flow[v * 3 + 2];
    assert.ok(Number.isFinite(A.depth[v]) && Number.isFinite(fx + fz + st) && Math.hypot(fx, fz) < 1.001 && st >= 0 && st <= 2);
    if (L.kind[k] !== 5 && L.kind[k] !== 6) { if (A.depth[v] < 0) banks++; continue; }
    if (L.kind[k] === 6) { lakes++; if (st < 0.02) still++; }
    if (L.kind[k] === 5 && st > 0.02) { const q = L.cellAt(x + fx * 14, z + fz * 14), p = L.cellAt(x - fx * 14, z - fz * 14); if (L.kind[q] === 5 && L.kind[p] === 5) { runs++; if (L.water[q] <= L.water[p] + 0.01) down++; } }
  }
  assert.ok(runs > 200 && down > runs * 0.95, down + ' of ' + runs + ' run down'); assert.ok(still > lakes * 0.85, still + ' of ' + lakes + ' lie still'); assert.ok(banks > 5000, 'the sheet runs on under its banks: ' + banks);
});

test('the ripples: a square that repeats with no seam, level on the whole, and its roughness kept when it is averaged', () => {
  const N = 128, T = rippleTile(N), h = (x, y) => T[((y + N) % N * N + (x + N) % N) * 4 + 2], mean = [0, 0, 0, 0];
  for (let i = 0; i < N * N; i++) for (let c = 0; c < 4; c++) mean[c] += T[i * 4 + c] / (N * N);
  assert.ok(Math.abs(mean[0] - 127.5) < 1.5 && Math.abs(mean[1] - 127.5) < 1.5, 'it leans no way: ' + mean); assert.ok(Math.abs(mean[3] / 255 * SLOPE2 - 1) < 0.15, 'the usual slope is one: ' + mean[3] / 255 * SLOPE2);
  let seam = 0, inside = 0; for (let y = 0; y < N; y++) { seam = Math.max(seam, Math.abs(h(0, y) - h(-1, y))); inside = Math.max(inside, Math.abs(h(64, y) - h(63, y)), Math.abs(h(40, y) - h(39, y))); }
  assert.ok(seam <= inside * 1.6 + 2, 'the seam ' + seam + ' against ' + inside + ' inside');
  assert.deepEqual(rippleTile(32), rippleTile(32)); assert.ok(SLOPE * SLOPE >= SLOPE2);
});

test('the surface itself stays flat: the ripples only tilt the light, so a breath still comes on the frame the body breaks it', () => {
  const s = read('../water.js'), v = s.slice(s.indexOf('const VERT'), s.indexOf('const FRAG'));
  assert.ok(v.includes('vec4(position, 1.0)') && !/wTime|wRip/.test(v), 'nothing moves the sheet\'s corners');
  assert.ok(/sp\[v \* 3 \+ 1\] = L\.sea;/.test(read('../terrain.js')), 'the sheet lies at the sea\'s level');
  assert.ok(read('../island.js').includes("top = topNow(curve, p, a.y, a.scale, L.sea)"), 'and the breath is measured against that same level');
});

test('no module loads twice: each of the lab\'s files is asked for by one tag only', () => {
  const dir = fileURLToPath(new URL('../', import.meta.url)), tags = {};
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) for (const m of read('../' + f).matchAll(/(?:from|import)\s*\(?\s*'\.\/([\w.]+\.js)(?:\?v=(\d+))?'/g)) (tags[m[1]] ||= new Set()).add(m[2] || 'none');
  assert.ok(Object.keys(tags).length > 15); for (const f in tags) assert.equal(tags[f].size, 1, f + ' by ' + [...tags[f]].join(' and '));
});

test('a swimmer is seen from above: looked down into, the sheet gives none of its own colour to hide what is drawn under it', () => {
  const s = read('../water.js'), smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  // (the shader's own lines, run here: how much of the sheet is its own colour, at a depth, a slant of look, a distance and a rockiness; anything
  // more that is ever laid over the floor has to be added to the count)
  const sea = s.slice(s.indexOf('float far = smoothstep(35.0'), s.indexOf('float white = WATER_TIER')); assert.equal((sea.match(/\bown = /g) || []).length, 2, 'two lines set it');
  const far = sea.match(/far = ([^;]+?), low/)[1], low = sea.match(/low = ([^;]+?), own/)[1], cover = sea.match(/float cover = ([^;]+);/)[1];
  const own = new Function('smoothstep', 'mix', 'V', 'dist', 'd', 'rock', `const far = ${far}, low = ${low}, cover = ${cover}; return Math.max(low, cover);`);
  for (const rock of [0, 0.5, 1]) for (let d = 4; d < 60; d += 2) for (const y of [0.27, 0.35, 0.5, 0.9]) assert.ok(own(smooth, mix, { y }, 30, d, rock) < 0.01, 'hidden over ' + d + ' m, rockiness ' + rock + ', looked at ' + y);
  assert.ok(own(smooth, mix, { y: 0.05 }, 30, 10, 0) > 0.95, 'low along the water one does not see down into it'); assert.ok(own(smooth, mix, { y: 0.22 }, 30, 1.5, 0) > 0.3, 'a beach\'s drop-off is softened');
  // (the floor fades into the deep before the land file ends: the swimmers out there do not)
  assert.ok(s.includes("(floor ? 'vSeaP.xz' : 'vec2(0.0)')") && read('../terrain.js').includes('water.seen(mat, true)') && read('../sea.js').includes('patch: (m) => land.water.seen(m)'));
});

test('only the foot of a cliff is lost in the deep\'s colour: a bay keeps its sand and its pits', async () => {
  const L = await loadLand('dino-island-seed7', lands), n = L.n, P = depthMap(L), r = Math.round(20 / L.cell), src = read('../water.js');
  const m = src.match(/float wall = smoothstep\(([\d.]+), ([\d.]+), all\)/), lost = (k) => { const v = Math.min(P[(k + r) * 4 + 2], P[(k - r) * 4 + 2], P[(k + r * n) * 4 + 2], P[(k - r * n) * 4 + 2]) / 255, t = Math.max(0, Math.min(1, (v - m[1]) / (m[2] - m[1]))); return t * t * (3 - 2 * t); };
  // (sea cells 1 to 8 m deep, by what the nearest land within 40 m is: all rock and cliff, or all sand)
  let rock = 0, rockN = 0, sand = 0, sandN = 0; const R = Math.round(40 / L.cell);
  for (let j = R + r; j < n - R - r; j += 2) for (let i = R + r; i < n - R - r; i += 2) { const k = j * n + i, d = L.sea - L.height[k]; if (L.kind[k] !== 0 || d < 1 || d > 8) continue;
    let hard = 0, soft = 0; for (let b = -R; b <= R; b += 2) for (let a = -R; a <= R; a += 2) { const K = L.kind[k + b * n + a]; if (K === 3 || K === 4) hard++; else if (K === 1) soft++; }
    if (hard > 20 && !soft) { rock += lost(k); rockN++; } else if (soft > 20 && !hard) { sand += lost(k); sandN++; } }
  assert.ok(rockN > 200 && sandN > 200, rockN + ' ' + sandN); assert.ok(rock / rockN > 0.7, 'by a cliff ' + rock / rockN); assert.ok(sand / sandN < 0.05, 'in a bay ' + sand / sandN);
});

test('a narrow stream is one stream, near and far: no dam of ground across it, in the ground or in the water\'s sheet', async () => {
  const L = await loadLand('dino-island-seed7', lands), n = L.n, half = L.world / 2, C = looks(), wet = (k) => (L.kind[k] === 5 || L.kind[k] === 6) && isFinite(L.water[k]);
  // (squares where two wet cells touch only at a corner, and how many of them are folded across the stream)
  const dams = (a, squares) => { let d = 0, all = 0; const at = (v) => { const i = Math.round((a.pos[v * 3] + half) / L.cell - 0.5), j = Math.round((a.pos[v * 3 + 2] + half) / L.cell - 0.5); return j * n + i; };
    for (let q = 0; q < squares; q++) { const x = [...a.index.subarray(q * 6, q * 6 + 6)], m = new Map(); x.forEach((v) => m.set(v, (m.get(v) || 0) + 1)); if (m.size !== 4) continue; const w = [...m.keys()].filter((v) => wet(at(v))); if (w.length !== 2) continue;
      const [ka, kb] = w.map(at), di = Math.abs(ka % n - kb % n), dj = Math.abs(Math.floor(ka / n) - Math.floor(kb / n)); if (di !== 1 || dj !== 1) continue; all++; if (m.get(w[0]) !== 2 || m.get(w[1]) !== 2) d++; }
    return [d, all]; };
  const sheet = waterArrays(L), was = dams(sheet, sheet.index.length / 6); joinStreams(L, sheet); const now = dams(sheet, sheet.index.length / 6);
  assert.ok(was[0] > 300, 'the fault was there: ' + was); assert.equal(now[0], 0); assert.equal(now[1], was[1]);
  let had = 0, left = 0, hidden = 0, corners = 0;
  for (let cj = 0; cj < n / CHUNK; cj++) for (let ci = 0; ci < n / CHUNK; ci++) {
    const g = chunkArrays(L, ci, cj, 1, C, null, true), sq = (g.ni - 1) * (g.nj - 1), tail = g.index.slice(sq * 6), y = g.pos.slice(); had += dams(g, sq)[0]; joinStreams(L, g, sq); left += dams(g, sq)[0];
    assert.deepEqual(g.pos, y, 'the land itself is not touched'); assert.deepEqual(g.index.slice(sq * 6), tail);
    // (far off: no coarse corner beside gently lying water stands over it)
    const f = chunkArrays(L, ci, cj, 2, C, null, true); sinkBanks(L, f, 2);
    for (let v = 0; v < f.grid; v++) { const k = Math.round((f.pos[v * 3 + 2] + half) / L.cell - 0.5) * n + Math.round((f.pos[v * 3] + half) / L.cell - 0.5); if (!wet(k)) continue; corners++; if (f.pos[v * 3 + 1] > L.water[k] - 0.2) hidden++; }
  }
  assert.ok(had > 300, 'the fault was there: ' + had); assert.equal(left, 0); assert.ok(corners > 2000); assert.equal(hidden, 0);
});

test('fresh water never turns white: from high up, and on a narrow stream at any height, the sun is a sheen', () => {
  const s = read('../water.js'), m = s.match(/#ifdef FRESH\n  float bright = ([^;]+);/)[1], smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, bright = new Function('mix', 'smoothstep', 'dist', 'd', 'return ' + m).bind(null, (a, b, t) => a + (b - a) * t, smooth);
  for (let dist = 80; dist < 3000; dist += 50) for (const d of [0.3, 1, 2]) assert.ok(bright(dist, d) <= 0.11, dist + ' m, ' + d);
  for (const dist of [2, 20, 60, 100]) assert.ok(bright(dist, 0.45) < 0.4); assert.ok(bright(10, 1.5) > 3, 'close to, a lake still glitters');
});

test('white water: where a river is steep and for some metres below, none on a lake or a slow river; at most once over', async () => {
  const L = await loadLand('dino-island-seed7', lands), w = waterArrays(L), a = freshAttributes(L, w.pos), c = whiteWater(L, w.pos, a.flow); let steep = 0, white = 0, calm = 0, calmWhite = 0, below = 0;
  for (let v = 0; v < c.length; v++) { const st = a.flow[v * 3 + 2]; assert.ok(c[v] >= 0 && c[v] <= 1); if (st > 0.9) { steep++; if (c[v] > 0.6) white++; } if (!a.flow[v * 3] && !a.flow[v * 3 + 1]) { calm++; if (c[v] > 0.6) calmWhite++; } if (st < 0.1 && c[v] > 0.3) below++; }
  assert.ok(steep > 50 && white > steep * 0.9, white + ' of ' + steep); assert.ok(calmWhite < calm * 0.02, calmWhite + ' of ' + calm); assert.ok(below > 20, 'it stays white below a fall: ' + below);
});
test('the rocks a river runs at are known to its water, by their own outline; those in still water or on land are not', async () => {
  const L = await loadLand('dino-island-seed7', lands), feet = [], list = drain(stoneSteps(L));
  for (const s of list) { const k = L.cellAt(s.x, s.z); let y = L.water[k]; for (let r = 1; r < 4 && !isFinite(y); r++) for (let t = 0; t < 8; t++) { const q = L.cellAt(s.x + Math.cos(t) * r * L.cell, s.z + Math.sin(t) * r * L.cell); if (L.kind[q] === 5 && isFinite(L.water[q])) y = L.water[q]; } if (!isFinite(y)) continue; const rim = rimOf(s, s.x, s.z, y); if (!rim) continue; assert.equal(rim.length, ROCK_WAYS); assert.ok(rim.every((v) => v > 0 && v < s.size)); feet.push({ n: s.n, x: s.x, z: s.z, rim }); }
  const R = rocksInWater(L, feet); assert.ok(R.no.size >= 10 && R.no.size <= feet.length && R.no.size <= ROCKS, 'rocks: ' + R.no.size); assert.equal(R.rows.length, (ROCKS + 1) * ROCK_ROWS * 4);
  for (const [n, i] of R.no) { const f = feet.find((q) => q.n === n), k = L.cellAt(f.x, f.z); assert.ok(R.at[k * 2] === i || R.at[k * 2 + 1] === i || R.at[k * 2] > 0, 'its own place knows it'); assert.ok(R.rows[i * 4 + 3] > 0 && R.rows[i * 4 + 3] <= 1); }
  assert.equal(rocksInWater(L, []).no.size, 0);
});
test('the foam\'s picture repeats with no seam, and is neither all white nor all dark', () => {
  const N = 64, d = drain(foamSteps(N)), at = (x, y, c) => d[((y + N) % N * N + (x + N) % N) * 4 + c]; for (const c of [0, 1, 2]) { let seam = 0, inside = 0, m = 0; for (let i = 0; i < N; i++) { seam += Math.abs(at(0, i, c) - at(-1, i, c)) + Math.abs(at(i, 0, c) - at(i, -1, c)); inside += Math.abs(at(31, i, c) - at(30, i, c)) + Math.abs(at(i, 31, c) - at(i, 30, c)); for (let j = 0; j < N; j++) m += at(i, j, c) / 255 / N / N; } assert.ok(seam < inside * 1.8 + 200, c + ': ' + seam + ' at the seam, ' + inside + ' inside'); assert.ok(m > 0.25 && m < 0.75, c + ': ' + m); }
});
