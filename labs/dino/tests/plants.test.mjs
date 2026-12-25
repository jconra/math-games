// DINO PLANTS 1: the island's jungle (jungle.js) on the real island. The animals walk, hide and feed by the land file's trees,
// so what is drawn may not lie about them: the land file is never written; every trunk on ground an animal can walk is drawn,
// at its own spot, as a tree; nothing taller than LOW stands where the land has no wood. The game's maker picked "Ferns and
// shrubs on the ledges instead of trees": no tree on ground too steep to stand on. And nothing hangs in the air: every foot is
// on the ground as it is drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { KINDS, TREES, WALK, TREE_TO, LOW, DROWNED, plantJungle, drawnHeight, floorSpots, placeOf } from '../jungle.js';
import { inStone } from '../rock.js';
import { loadLand } from '../../ecosystem-rt/island.js';

const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url)));
const before = Float32Array.from(L.trees), P = plantJungle(L), at = placeOf(L), key = (x, z) => Math.fround(x) + ',' + Math.fround(z);
const land = new Map(); for (let t = 0; t < before.length; t += 6) land.set(key(before[t], before[t + 1]), t);
const each = (Q, f) => { for (const k of KINDS) for (let i = 0; i < Q[k].length; i += 4) f(k, Q[k][i], Q[k][i + 1], Q[k][i + 2], Q[k][i + 3]); };

test('the land file is not written; every trunk an animal walks round is drawn at its own spot, the big ones as trees or cycads', () => {
  assert.deepEqual(L.trees, before);
  const drawn = new Map(); each(P, (k, x, y, z) => drawn.set(key(x, z), k));
  let trunks = 0, big = 0, inside = 0; const wrong = [];
  for (let t = 0; t < before.length; t += 6) {
    const [x, z, , h, r] = before.subarray(t, t + 5), k = L.cellAt(x, z); if (k < 0 || r < 0.02 || L.slope[k] > WALK || at(x, z).slope > WALK) continue;
    if (L.kind[k] === 6 && L.water[k] - at(x, z).y > DROWNED) continue;   // (out in a lake, where no animal walks: the next test)
    if (inStone(L, x, z)) { inside++; continue; }   // (inside a boulder, which the animals go round whole: slice 2 draws the boulders, and no tree stands in one)
    trunks++; const d = drawn.get(key(x, z)); if (!d) wrong.push([x, z, 'none']);
    if (r >= 0.12) { big++; if (!TREES.includes(d) && d !== 'cycad') wrong.push([x, z, d]); }
  }
  assert.ok(trunks > 15000 && big > 5000 && inside < 600, `${trunks} trunks, ${big} big, ${inside} inside boulders`); assert.deepEqual(wrong.slice(0, 5), []);
});

test('DINO VIEW 4: no plant stands in a lake, nor a shrub in a river', () => {
  const T = new Map(); for (let t = 0; t < before.length; t += 6) T.set(key(before[t], before[t + 1]), before[t + 4] >= 0.02); let wet = 0;
  each(P, (k, x, y, z) => { const c = L.cellAt(x, z); if (c < 0 || L.kind[c] < 5 || (L.kind[c] === 5 && T.get(key(x, z)))) return; if (L.water[c] - at(x, z).y > DROWNED) wet++; });
  assert.equal(wet, 0); assert.ok(P.stats.drowned > 500, 'the fault was there: ' + P.stats.drowned);
});

test('no tree on ground too steep to stand on, bamboo off the ground animals walk, nothing on a wall', () => {
  let steep = 0; const bad = [];
  each(P, (k, x, y, z) => { const p = at(x, z); if (p.slope > TREE_TO) { steep++; if (TREES.includes(k) || p.slope > 85) bad.push([k, x, z, p.slope]); } if (k === 'bamboo' && p.slope <= WALK && L.slope[p.k] <= WALK) bad.push([k, x, z]); });
  assert.ok(steep > 30000, steep + ' plants on the steep places'); assert.deepEqual(bad.slice(0, 5), []);
});

test('the open stays open: nothing taller than LOW where the land has no wood', () => {
  // (the ecosystem's own measure, world.js `forest`: trees with a trunk of 8 cm or more in each 20 m square)
  const sq = (x, z) => Math.floor((x + L.world / 2) / 20) + ',' + Math.floor((z + L.world / 2) / 20), forest = new Set(); for (let t = 0; t < before.length; t += 6) if (before[t + 4] >= 0.08) forest.add(sq(before[t], before[t + 1]));
  let open = 0; const bad = [];
  each(P, (k, x, y, z, h) => { if (land.has(key(x, z)) || forest.has(sq(x, z))) return; const p = at(x, z); if (p.slope > WALK) return; open++; if (h > LOW + 1e-3) bad.push([k, x, z, h]); });
  assert.ok(open > 3000, open + ' plants in the open'); assert.deepEqual(bad.slice(0, 5), []);
});

test('every foot is on the ground as each quality draws it, let in a little on a slope, never over it', () => {
  for (const step of [1, 2]) {
    const y = drawnHeight(L, step), Q = step === 1 ? P : plantJungle(L, { step, more: 0 }); let worst = 0, over = 0;
    each(Q, (k, x, fy, z, h) => { const d = fy - y(x, z); over = Math.max(over, d); worst = Math.max(worst, -d / h); });
    assert.ok(over < 0.02, `step ${step}: ${over.toFixed(2)} m over the ground`); assert.ok(worst <= 0.29, `step ${step}: ${worst.toFixed(2)} of its height under`);
  }
});

test('the kinds by place: palms by the shore, tree ferns in the wet, jungle trees most of the woods, no European ones', () => {
  const share = { shore: [0, 0], inland: [0, 0], wet: [0, 0], dry: [0, 0] }, add = (g, yes) => { share[g][0] += yes; share[g][1]++; };
  each(P, (k, x, y, z, h) => { if (!TREES.includes(k) || !land.has(key(x, z))) return; const p = at(x, z); add(p.shore > 0.7 ? 'shore' : p.shore < 0.05 ? 'inland' : 'shore', +(k === 'palm' || k === 'palmTall')); add(p.wet > 0.7 ? 'wet' : 'dry', +(k === 'treeFern')); });
  const s = (g) => share[g][0] / share[g][1];
  assert.ok(s('shore') > 2 * s('inland'), `palms ${s('shore').toFixed(2)} by the shore, ${s('inland').toFixed(2)} inland`);
  assert.ok(s('wet') > 1.2 * s('dry'), `tree ferns ${s('wet').toFixed(2)} in the wet, ${s('dry').toFixed(2)} elsewhere`);
  for (const k of ['oak', 'beech', 'hazel']) assert.ok(!KINDS.includes(k));
});

test('the forest floor\'s plants: only where the land has trees, and the same ones as the eye moves', () => {
  const y = drawnHeight(L, 1), T = L.trees; let t = 0; while (!(L.slope[L.cellAt(T[t], T[t + 1])] < 25 && T[t + 4] > 0.2)) t += 6;
  const a = floorSpots(L, P, y, T[t], T[t + 1], 30), b = floorSpots(L, P, y, T[t] + 6, T[t + 1], 30), set = new Set();
  for (let i = 0; i < b.length; i += 6) set.add(b[i] + ',' + b[i + 2]);
  assert.ok(a.length > 60); for (let i = 0; i < a.length; i += 6) { assert.ok(P.near[L.cellAt(a[i], a[i + 2])] > 0); if (Math.hypot(a[i] - T[t] - 6, a[i + 2] - T[t + 1]) < 30) assert.ok(set.has(a[i] + ',' + a[i + 2])); }
});

test('no module of the lab is loaded twice: each is imported by one tag', () => {
  const dir = fileURLToPath(new URL('..', import.meta.url)), tags = {};
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) for (const m of fs.readFileSync(dir + f, 'utf8').matchAll(/from '\.\/(\w+\.js)(\?v=\d+)?'/g)) (tags[m[1]] ||= new Set()).add(m[2] || '');
  assert.ok(Object.keys(tags).length > 8); for (const f in tags) assert.equal(tags[f].size, 1, f + ' by ' + [...tags[f]].join(' and '));
});

test('every plant, whole and far picture, sits down with the ground: the library still places its copies where kinds.js looks', () => {
  const lib = fs.readFileSync(fileURLToPath(new URL('../../flora/lib/flora.js', import.meta.url)), 'utf8'), at = fs.readFileSync(fileURLToPath(new URL('../kinds.js', import.meta.url)), 'utf8').match(/SEAT_AT = '([^']+)'/)[1];
  assert.equal(lib.split(at).length - 1, 4, 'the whole plant, its shadow and its two pictures');
});
