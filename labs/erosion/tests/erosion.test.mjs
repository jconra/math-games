// The Erosion Lab's processor-side rules (the passes on the graphics card are checked by the rig in the notes, which
// fails if any stage's on/off changes nothing).   nice -n 10 node --test labs/erosion/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillAndDrain, rockBands, formTallShare, formStands, LUT_N } from '../cpu.js';
import { toHalf } from '../pipeline.js';
import { PRESETS, settingsFor, DEFAULTS, AS_BEFORE, asSaved } from '../presets.js';

// a bowl in a tilted plane: its rim's lowest point is where it spills
function bowl(n) {
  const h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const d = Math.hypot(i - n / 2, j - n / 2);
    h[j * n + i] = 50 + i * 0.5 + (d < n / 4 ? -(n / 4 - d) * 2 : 0);
  }
  return h;
}

test('a hollow is filled to the level it spills at, and no deeper hollow is left', () => {
  const n = 48, h = bowl(n), { W } = fillAndDrain(h, n, { eps: 1e-4 });
  const c = (n / 2) * n + n / 2;
  assert.ok(W[c] > h[c] + 10, 'the bowl holds water');
  // the spill level: the lowest point of the rim, on the low (small i) side
  const rim = 50 + (n / 2 - n / 4) * 0.5;
  assert.ok(Math.abs(W[c] - rim) < 1, `water level ${W[c].toFixed(2)} near the rim ${rim}`);
  for (let k = 0; k < n * n; k++) assert.ok(W[k] >= h[k] - 1e-6, 'never below the ground');
});

test('all the rain reaches the edge: drainage at the outlets adds up to the whole land', () => {
  const n = 40, h = bowl(n), area = 25, { A, W } = fillAndDrain(h, n, { cellArea: area, p: 4 });
  // the edge cells that send nothing on (no lower neighbour on the filled surface) are where water leaves
  let out = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i; let lower = false;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const x = i + di, y = j + dj; if ((di || dj) && x >= 0 && y >= 0 && x < n && y < n && W[y * n + x] < W[k]) lower = true;
    }
    if (!lower) { assert.ok(i === 0 || j === 0 || i === n - 1 || j === n - 1, `a sink inside the land at ${i},${j}`); out += A[k]; }
  }
  assert.ok(Math.abs(out - n * n * area) / (n * n * area) < 1e-3, `outlets carry ${out} of ${n * n * area}`);
});

test('an island\'s sea is flat at sea level and counts as where water leaves', () => {
  const n = 32, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = 40 - Math.hypot(i - n / 2, j - n / 2) * 3;
  const { W } = fillAndDrain(h, n, { sea: 0 });
  assert.equal(W[0], 0); assert.equal(W[n * n - 1], 0);
  assert.ok(W[(n / 2) * n + n / 2] > 30);
});

test('rock bands: the cap above its height, every band hard or soft, the same for the same seed', () => {
  const a = rockBands({ seed: 3, zLo: 0, zHi: 1000, capZ: 800, capHard: 9, contrast: 1 });
  const b = rockBands({ seed: 3, zLo: 0, zHi: 1000, capZ: 800, capHard: 9, contrast: 1 });
  assert.deepEqual(a.hard, b.hard);
  assert.equal(a.hard.length, LUT_N);
  assert.equal(a.hard[LUT_N - 1], 9, 'the top is the cap');
  const below = [...a.hard.slice(0, Math.floor(LUT_N * 0.79))];
  assert.ok(below.some((v) => v > 1.5) && below.some((v) => v < 0.8), 'hard and soft bands below the cap');
  const off = rockBands({ seed: 3, layersOn: false, capOn: false });
  assert.ok(off.hard.every((v) => v === 1), 'with the stage off every height is the same rock');
});

test('half floats for the band table', () => {
  assert.deepEqual([...toHalf(new Float32Array([1, 0.5, 2, 0]))], [0x3c00, 0x3800, 0x4000, 0]);
});

test('every ready-made start is whole: every setting the defaults have', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, p + k + '.') : [p + k]));
  const want = keys(DEFAULTS).sort();
  for (const p of PRESETS) assert.deepEqual(keys(settingsFor(p.id)).sort(), want, p.id);
  assert.ok(PRESETS.some((p) => p.name === 'Red canyons') && PRESETS.some((p) => p.name === 'Layered wall'));
});

test('the boulders\' rock shapes: a small set (4 to 15) of slabs and lumps, each inside a ball of one, shaded smooth', async () => {
  const { rockShapes, ROCK_SHAPES } = await import('../view.js');
  const shapes = rockShapes();
  assert.equal(shapes.length, ROCK_SHAPES);
  assert.ok(ROCK_SHAPES >= 4 && ROCK_SHAPES <= 15);
  assert.deepEqual([...new Set(shapes.map((s) => s.kind))].sort(), ['lump', 'slab'], 'slabs broken along the bedding and weathered lumps');
  for (const s of shapes) {
    for (const x of s.pos) assert.ok(Number.isFinite(x) && Math.abs(x) <= 1 + 1e-6);
    assert.ok(Math.max(...s.idx) < s.pos.length / 3);
    // (shaded smooth: a unit normal for every corner)
    assert.equal(s.nrm.length, s.pos.length);
    for (let i = 0; i < s.nrm.length; i += 3) assert.ok(Math.abs(Math.hypot(s.nrm[i], s.nrm[i + 1], s.nrm[i + 2]) - 1) < 1e-4);
  }
  // made the same every time
  assert.deepEqual([...rockShapes()[1].pos], [...shapes[1].pos]);
});

// ---- round 2 (2026-12-06): the fixes the game's maker asked for after a week with the lab ----
const HIS = ['red-canyons', 'stone-forest', 'buttes'];

test('forms stand no taller than their width allows: a 30 m form 100 to 150 m, a 400 m butte the full height', () => {
  const S = settingsFor('buttes'); S.shapes.formTall = 4;
  const full = (1 - S.shapes.formFloor) * S.height;
  assert.ok(formStands(30, S) >= 100 && formStands(30, S) <= 150, `a 30 m form stands ${formStands(30, S)} m`);
  assert.equal(formStands(400, S), full, 'a 400 m butte the full height');
  assert.equal(formStands(4000, S), full, 'never more than the full height');
  assert.ok(Math.abs(formStands(10, S) - 40) < 1e-9, 'four times its width');
  assert.ok(Math.abs(formTallShare(S) * full - 4) < 1e-9, 'what the graphics card is given: the share of the full height a 1 m form stands');
  S.shapes.formTall = 10; assert.ok(Math.abs(formStands(20, S) - 200) < 1e-9, 'the slider is the ratio');
  // new lands stand by width; his Buttes keeps its forms as he tuned them
  assert.equal(DEFAULTS.shapes.formStand, true);
  assert.equal(settingsFor('buttes').shapes.formStand, false);
});

test('settings kept from before a control existed come back as they were', () => {
  // (a paste without the new keys: each takes its AS_BEFORE value, never the new default)
  const old = JSON.parse(JSON.stringify(settingsFor('buttes')));
  const strip = (o, ref) => { for (const k in ref) { if (ref[k] && typeof ref[k] === 'object') strip(o[k], ref[k]); else delete o[k]; } };
  strip(old, AS_BEFORE);
  const back = asSaved(old);
  const walk = (ref, got, p = '') => { for (const k in ref) { if (ref[k] && typeof ref[k] === 'object') walk(ref[k], got[k], p + k + '.'); else assert.equal(got[k], ref[k], p + k); } };
  walk(AS_BEFORE, back);
  // (a paste that has the new keys keeps its own values)
  const now = JSON.parse(JSON.stringify(DEFAULTS));
  assert.deepEqual(asSaved(now), DEFAULTS);
  // (and every value of his own comes through)
  const his = settingsFor('buttes'); assert.deepEqual(asSaved(JSON.parse(JSON.stringify(his))), his);
  // (a kept land without scattered forms takes the new forms, so switching them on does not bring the pits back)
  const sf = JSON.parse(JSON.stringify(settingsFor('stone-forest'))); delete sf.shapes.formStand;
  assert.equal(asSaved(sf).shapes.formStand, true);
});
