// The Erosion Lab's processor-side rules (the passes on the graphics card are checked by the rig in the notes, which
// fails if any stage's on/off changes nothing).   nice -n 10 node --test labs/erosion/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillAndDrain, rockBands, formTallShare, formStands, spikeReach, softSpike, limitSpikes, spikeRule, spikeLeft, noSpikes, jointAxis, LUT_N } from '../cpu.js';
import { toHalf } from '../pipeline.js';
import { PRESETS, settingsFor, DEFAULTS, AS_BEFORE, HIS_STARTS, asSaved, FLORA_HEIGHT, NEW_LOOK, SKY_LOOK } from '../presets.js';
import { mapMesh } from '../trees.js';
import { packCells } from '../../flora/lib/cells.js';
import * as SH from '../shaders.js';
import { cliffStrips, bedFoot, LAND_FS_COLOUR, FAR_FS, GRASS_LUSH, invert, mul, perspective, lookDir } from '../view.js';
import { skySettings } from '../skyview.js';
import { GRASS_MIX, GRASS_LEVELS, grassRings, grassReach, GRASS_PATCH, GRASS_HUE, GRASS_SHORT, GRASS_TINT_GOLD, GRASS_TINT_GREEN, GRASS_GROUND_GOLD, GRASS_GROUND_GREEN } from '../grass.js';
import { RECIPE } from '../../flora/lib/recipes.js';
import { rate, starsOf, sorted, ratingsText, learned, pickLiked, vary, distance, keepFresh, landKey, loadRatings, saveRatings, MOST, HANDFUL } from '../ratings.js';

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
// (the seven starts there were before the second starts: each keeps what it was made with)
// (the seven starts of the first round: not the second starts made from them, nor the later island sketch)
const FIRST = PRESETS.filter((p) => !p.from && !p.sketch);
// (EROSION 7: every start's look before the sky and plants came to it is kept, hidden, as '<id>-earlier'; the rules the
// starts were made by are checked on the starts themselves, and the earlier copies against them in a test of their own)
const ORIG = PRESETS.filter((p) => !p.earlier), EARLIER = PRESETS.filter((p) => p.earlier);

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

test('the tallest spike: needles cut to the limit, bumps and wide ground left alone, nothing raised', () => {
  const n = 96, flat = 50, h = new Float32Array(n * n).fill(flat);
  const put = (x, y, v) => { h[y * n + x] = v; };
  put(20, 20, flat + 200);                                                        // a needle one cell wide, 200 m
  for (let y = 60; y < 63; y++) for (let x = 15; x < 18; x++) put(x, y, flat + 120);   // a spire three cells wide
  put(40, 12, flat + 6);                                                          // a small bump, well under the limit
  for (let y = 40; y < 80; y++) for (let x = 45; x < 85; x++) put(x, y, flat + 150);   // a mesa 40 cells wide
  for (let y = 5; y < 30; y++) for (let x = 60; x < 90; x++) put(x, y, flat + (x - 60) * 3);   // a ramp
  const limit = 30, r = 6, d = Math.round(r / Math.SQRT2), out = limitSpikes(h, n, { limit, r, d });
  const at = (x, y) => out[y * n + x];
  assert.ok(at(20, 20) - flat <= limit + 1e-3 && at(20, 20) - flat > limit * 0.9, `the needle stands ${(at(20, 20) - flat).toFixed(1)} m, the limit ${limit}`);
  assert.ok(at(16, 61) - flat <= limit + 1e-3, 'the thin spire is under the limit too');
  assert.equal(at(40, 12), flat + 6, 'a bump under half the limit is untouched');
  for (let y = 46; y < 74; y++) for (let x = 51; x < 79; x++) assert.equal(at(x, y), flat + 150, 'the mesa keeps its height');
  assert.equal(at(70, 15), h[15 * n + 70], 'a slope is its own ground');
  for (let i = 0; i < n * n; i++) assert.ok(out[i] <= h[i] + 1e-4 && out[i] >= flat - 1e-4, 'never raised, never dug');
  // (done twice it changes little: what is left of a spike is again a spike, eased again, never under 0.8 of the first)
  const twice = limitSpikes(out, n, { limit, r, d });
  assert.ok(twice[20 * n + 20] - flat > 0.8 * (at(20, 20) - flat));
  // the easing: all of a low spike, never more than the limit of a tall one, no jump between
  assert.equal(softSpike(10, 30), 10); assert.ok(softSpike(1e6, 30) <= 30 && softSpike(1e6, 30) > 29.9);
  assert.ok(Math.abs(softSpike(15.001, 30) - softSpike(14.999, 30)) < 0.01);
  // the reach: half the width, in cells of the size being worked
  const S = settingsFor('red-canyons'); S.shapes.spikeWidth = 125;
  assert.deepEqual(spikeReach(S, 1024), { r: 8, d: 6 }); assert.deepEqual(spikeReach(S, 64), { r: 1, d: 1 });
  // (with a spike width set, the big shapes are limited too, to this limit; with none set, twice the width)
  S.shapes.spike = 40; assert.equal(spikeRule(S, 1024).limit, 40); assert.equal(spikeRule(S, 1024).wide, true);
});

test('the border: new lands wear down at the edge, his three starts keep the fixed edge they were tuned with', () => {
  assert.equal(DEFAULTS.rivers.edgeWear, true, 'the default for new lands');
  assert.deepEqual(HIS_STARTS, ['red-canyons', 'stone-forest', 'buttes']);
  for (const id of HIS_STARTS) assert.equal(settingsFor(id).rivers.edgeWear, false, id);
  // (and every control added since is at its as-before value in his three, but forms by width where forms are off)
  for (const id of HIS_STARTS) { const S = settingsFor(id); assert.equal(S.shapes.formStand, !S.shapes.forms, id); }
  assert.equal(asSaved({ rivers: { time: 3 } }).rivers.edgeWear, false, 'settings kept from before come back with the fixed edge');
});

test('chute evenness: a new land\'s chutes are uneven, every start keeps the even comb it was made with', () => {
  assert.ok(DEFAULTS.rain.chuteEven < 1 && DEFAULTS.rain.chuteEven >= 0);
  for (const p of FIRST) assert.equal(settingsFor(p.id).rain.chuteEven, 1, p.id);
  assert.equal(asSaved({ rain: { chuteDepth: 30 } }).rain.chuteEven, 1, 'settings kept from before keep the comb');
  assert.equal(asSaved({ rain: { chuteEven: 0.2 } }).rain.chuteEven, 0.2);
});

test('colour strength: every start, and settings kept from before, at 100% (the colours as they were)', () => {
  assert.equal(DEFAULTS.view.sat, 1);
  for (const p of FIRST) assert.equal(settingsFor(p.id).view.sat, 1, p.id);
  assert.equal(asSaved({ view: { exposure: 0.8 } }).view.sat, 1);
});

test('the "2" starts: each beside his own, his untouched, and the first seven keep even wear and hard colour edges', () => {
  const ids = PRESETS.map((p) => p.id);
  for (const id of HIS_STARTS) {
    assert.equal(ids[ids.indexOf(id) + 1], id + '-2', 'the "2" sits right after ' + id);
    const his = settingsFor(id), two = settingsFor(id + '-2');
    // his own keep every later control at its as-before value
    assert.equal(his.rivers.uneven, 0); assert.equal(his.view.softEdges, false); assert.equal(his.shapes.formSkirt, 0); assert.equal(his.shapes.formLedge, 0); assert.equal(his.shapes.formInside, false);
    // the "2" starts use them
    // (Red canyons 2 keeps the even wear: the blind critic preferred it so to the version with benches and uneven wear)
    assert.ok(two.view.softEdges === true && two.rivers.edgeWear === true, id + '-2');
    if (id === 'buttes') assert.ok(two.rivers.uneven > 0, id + '-2');
    // (the newer version carries the plain name; his first one is hidden from the row)
    assert.equal(PRESETS.find((p) => p.id === id + '-2').name, { 'red-canyons': 'Red canyons', 'stone-forest': 'Stone forest', buttes: 'Buttes' }[id]); assert.equal(PRESETS.find((p) => p.id === id).hidden, true);
  }
  assert.equal(FIRST.length, 7);
  for (const p of FIRST) { const S = settingsFor(p.id); assert.equal(S.rivers.uneven, 0, p.id); assert.equal(S.view.softEdges, false, p.id); }
  // a new land wears unevenly and has soft colour edges; settings kept from before have neither
  assert.ok(DEFAULTS.rivers.uneven > 0 && DEFAULTS.view.softEdges === true);
  const kept = asSaved({ rivers: { time: 3 } }); assert.equal(kept.rivers.uneven, 0); assert.equal(kept.view.softEdges, false);
  // Buttes 2: the cap rock starts at about the skirts' top (a cliff over a slope), and the cliff is about half
  const b = settingsFor('buttes-2'), skirtTop = b.shapes.formFloor + b.shapes.formSkirt * (1 - b.shapes.formFloor);
  assert.ok(Math.abs(b.rock.cap - skirtTop) < 0.03, `cap ${b.rock.cap} at the skirts' top ${skirtTop.toFixed(3)}`);
  assert.ok(b.shapes.formSkirt >= 0.45 && b.shapes.formSkirt <= 0.65);
});

test('true band colours: every band between the colours picked; off, the bands as they were; the layers the same either way', () => {
  const o = { seed: 9, zLo: -200, zHi: 900, band: 30, contrast: 1, hardShare: 0.45, capZ: 800, hardColour: '#825a4f', softColour: '#875c4a', stripeColour: '#5b392f' };
  const was = rockBands(o), now = rockBands({ ...o, trueBands: true });
  assert.deepEqual(now.hard, was.hard, 'the same hard and soft layers at the same heights');
  assert.deepEqual(rockBands({ ...o, trueBands: false }).colour, was.colour, 'off is as it was');
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), S = hex(o.softColour), T = hex(o.stripeColour), H = hex(o.hardColour);
  // (a band's colour is its base colour mixed toward the stripe colour by one share, times its own lightness (0.9 to 1.1):
  // how far apart the three channels' shares are, at the lightness that brings them closest)
  const apart = (b) => { const from = b.hd > 1 ? H : S; let best = 1e9; for (let l = 0.85; l <= 1.15; l += 0.0005) { const sh = [0, 1, 2].map((i) => (b.col[i] / l - from[i]) / (T[i] - from[i])); best = Math.min(best, Math.max(Math.abs(sh[0] - sh[1]), Math.abs(sh[0] - sh[2]))); } return best; };
  for (const b of now.bands) assert.ok(apart(b) < 0.02, `red, green and blue share the stripe colour alike (apart by ${apart(b).toFixed(3)})`);
  const odd = was.bands.filter((b) => apart(b) > 0.1).length;
  assert.ok(odd > 3, 'as first written many bands were off the line between the colours (' + odd + ')');
  assert.equal(DEFAULTS.rock.trueBands, true);
  for (const p of FIRST) assert.equal(settingsFor(p.id).rock.trueBands, false, p.id);
  for (const id of ['buttes-2', 'stone-pillars']) assert.equal(settingsFor(id).rock.trueBands, true, id);
});

test('no spikes on the finished land: a needle, a lone blade and a tower come down; stout, crowded and wide rock is left alone', () => {
  const n = 96, flat = 100, h = new Float32Array(n * n).fill(flat), cell = 2;
  const put = (x, y, v) => { h[y * n + x] = Math.max(h[y * n + x], v); };
  put(12, 12, flat + 150);                                                             // a needle one cell wide
  for (let y = 30; y < 32; y++) for (let x = 10; x < 12; x++) put(x, y, flat + 90);       // a tower two cells wide
  for (let x = 8; x < 30; x++) put(x, 50, flat + 60);                                    // a lone thin blade
  // a stout pointed rock: a cone 20 cells wide at its foot, 70 degrees steep
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - 70, y - 20) * cell; if (d < 20) put(x, y, flat + (20 - d) * Math.tan(70 * Math.PI / 180)); }
  // a crowd of thin pinnacles, each two cells wide, three cells apart, the same height
  for (let gy = 0; gy < 6; gy++) for (let gx = 0; gx < 6; gx++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) put(60 + gx * 5 + dx, 55 + gy * 5 + dy, flat + 70);
  // a mesa, and a comb of ribs two cells wide down its side
  for (let y = 70; y < 92; y++) for (let x = 8; x < 40; x++) put(x, y, flat + 80);
  for (let x = 10; x < 38; x += 4) for (let y = 66; y < 70; y++) { put(x, y, flat + 80); put(x + 1, y, flat + 80); }
  const S = settingsFor('red-canyons'); S.world = n * cell; S.shapes.spikeWidth = 0; S.shapes.spike = 0;
  const rule = spikeRule(S, n);
  assert.deepEqual([rule.r, rule.d, rule.R, rule.limit, rule.wide], [1, 1, 6, 12, false], 'needles only: three cells wide, twice that tall');
  const out = noSpikes(h, n, rule), at = (x, y) => out[y * n + x] - flat;
  assert.ok(Math.abs(at(12, 12) - rule.limit / 2) < 1e-3, `the needle is a stub ${at(12, 12).toFixed(1)} m tall (was 150)`);
  assert.ok(Math.abs(at(10, 30) - rule.limit / 2) < 1e-3, 'the tower two cells wide is down to a stub');
  assert.ok(Math.abs(at(18, 50) - rule.limit / 2) < 1e-3, 'the lone thin blade is down');
  let coneCut = 0; for (let y = 0; y < 42; y++) for (let x = 48; x < n; x++) coneCut = Math.max(coneCut, h[y * n + x] - out[y * n + x]);
  assert.equal(coneCut, 0, 'the stout pointed rock keeps its point, to the last number');
  // what is left of a thin thing: all of it up to the limit, half the limit when it is twice the limit or more
  assert.equal(spikeLeft(11.9, 12), 11.9); assert.equal(spikeLeft(12, 12), 12); assert.ok(Math.abs(spikeLeft(18, 12) - 9) < 1e-9); assert.equal(spikeLeft(24, 12), 6); assert.equal(spikeLeft(500, 12), 6);
  for (let y = 55; y < 82; y++) for (let x = 60; x < 87; x++) assert.equal(out[y * n + x], h[y * n + x], 'pinnacles in a crowd are left');
  for (let y = 66; y < 92; y++) for (let x = 8; x < 40; x++) assert.equal(out[y * n + x], h[y * n + x], 'the mesa and the ribs on its side are left');
  for (let i = 0; i < n * n; i++) assert.ok(out[i] <= h[i] && out[i] >= flat, 'never raised, never dug below the ground');
  // on for every new land and every start; settings kept from before it existed come back without it
  assert.equal(DEFAULTS.shapes.spikeOn, true); assert.equal(DEFAULTS.shapes.spikeWidth, 0); assert.equal(DEFAULTS.shapes.spike, 0);
  for (const p of PRESETS) assert.equal(settingsFor(p.id).shapes.spikeOn, true, p.id);
  assert.equal(asSaved({ rivers: { time: 3 } }).shapes.spikeOn, false);
});

test('the second starts in their places: each beside the start it came from', () => {
  assert.deepEqual(ORIG.map((p) => p.id), ['red-canyons', 'red-canyons-2', 'layered-wall', 'badlands', 'buttes', 'buttes-2', 'buttes-cut', 'buttes-colour', 'hoodoos', 'stone-forest', 'stone-forest-2', 'stone-pillars', 'upturned-fins', 'island-cliffs', 'dino-island']);
  assert.equal(FIRST.length, 7);
  const p = settingsFor('stone-pillars');
  assert.ok(p.shapes.formTiers >= 2 && p.shapes.formTiers <= 4, 'the pillars step down in two to four tiers of cliff');
  assert.ok(p.shapes.formHeights >= 0.4, 'and are of many heights');
  assert.equal(p.shapes.formInside, true, 'none is cut through by the map\'s edge');
  for (const id of ['red-canyons', 'stone-forest', 'buttes']) { const S = settingsFor(id); assert.equal(S.shapes.formTiers, 1); assert.equal(S.shapes.formHeights, 0); assert.equal(S.view.cracks, true); assert.equal(S.lakes.fillDry, 0); }
  // dry hollows are filled only where a start asks: Red canyons 2 does (its tableland's round pits become level pans)
  assert.equal(DEFAULTS.lakes.fillDry, 0); assert.equal(asSaved({ rivers: { time: 3 } }).lakes.fillDry, 0);
  for (const p of ORIG) assert.equal(settingsFor(p.id).lakes.fillDry > 0, ['red-canyons-2', 'island-cliffs', 'dino-island'].includes(p.id), p.id);
  // crack lines are drawn in every start but the pale pillars and the island (a switch under Light)
  for (const p of ORIG) assert.equal(settingsFor(p.id).view.cracks, !['stone-pillars', 'island-cliffs', 'dino-island'].includes(p.id), p.id);
});

test('the fourth loop\'s controls: off in every start made before them, on only where a start asks', () => {
  const D = DEFAULTS;
  assert.equal(D.weather.slotsTall, 0); assert.equal(D.shapes.formBlock, 0); assert.equal(D.shapes.seaCliff, 0); assert.equal(D.view.hardEdges, 0); assert.equal(D.view.bedSteps, 0); assert.equal(D.crumble.blocky, false);
  const on = { slotsTall: ['stone-forest-2'], formBlock: ['stone-pillars'], seaCliff: ['island-cliffs', 'dino-island'], hardEdges: ['stone-pillars', 'island-cliffs', 'dino-island', 'buttes-2', 'buttes-cut', 'buttes-colour'], blocky: ['stone-forest-2', 'island-cliffs', 'dino-island', 'buttes-cut'] };
  // the fifth loop's: rough rock and plants on the rock for the pillars and the island; water over the scree, a wet
  // foot and run-off streaks for the island; none of it anywhere else, nor in settings kept from before
  for (const p of ORIG) { const S = settingsFor(p.id), two = ['stone-pillars', 'island-cliffs', 'dino-island'].includes(p.id), isl = p.id === 'island-cliffs' || p.id === 'dino-island';
    const bt = p.id === 'buttes-2' || p.id === 'buttes-cut' || p.id === 'buttes-colour'; assert.equal(S.view.rough > 0, two || bt, p.id); assert.equal(S.view.contrast > 0, two || bt, p.id); assert.equal(S.colour.rockPlants > 0, two, p.id); assert.equal(S.crumble.screeWear > 0, isl || p.id === 'buttes-cut', p.id); assert.equal(S.view.wetFoot > 0, isl, p.id); assert.equal(S.view.screeRough > 0, isl || bt, p.id); }
  { const o = asSaved({ rivers: { time: 3 } }); assert.equal(o.view.rough, 0); assert.equal(o.colour.rockPlants, 0); assert.equal(o.crumble.screeWear, 0); }
  assert.equal(settingsFor('island-cliffs').shapes.seed, 7); assert.equal(typeof SH.KEEP_FALL, 'string');
  // the sixth loop's real trees: the Flora Library's own Map-tier meshes, on the island and the pillars only
  // (the seventh loop's: on every start in the row since EROSION 7; the earlier copies keep where they had them)
  for (const p of ORIG) assert.equal(!!settingsFor(p.id).colour.flora, !p.hidden, p.id);
  for (const p of EARLIER) assert.equal(!!settingsFor(p.id).colour.flora, ['stone-pillars-earlier', 'island-cliffs-earlier', 'dino-island-earlier'].includes(p.id), p.id);
  assert.equal(asSaved({ rivers: { time: 3 } }).colour.flora, false);
  for (const id of (settingsFor('island-cliffs').colour.floraKinds + ',' + settingsFor('stone-pillars').colour.floraKinds).split(',')) { assert.ok(FLORA_HEIGHT[id], id + ' has a height'); }
  for (const p of ORIG) { const S = settingsFor(p.id);
    assert.equal(S.weather.slotsTall > 0, on.slotsTall.includes(p.id), p.id); assert.equal(S.shapes.formBlock > 0, on.formBlock.includes(p.id), p.id);
    assert.equal(S.shapes.seaCliff > 0, on.seaCliff.includes(p.id), p.id); assert.equal(S.view.hardEdges > 0, on.hardEdges.includes(p.id), p.id); assert.equal(!!S.crumble.blocky, on.blocky.includes(p.id), p.id); }
  // settings kept from before come back without any of it
  const old = asSaved({ rivers: { time: 3 } }); assert.equal(old.weather.slotsTall, 0); assert.equal(old.shapes.formBlock, 0); assert.equal(old.view.hardEdges, 0); assert.equal(old.crumble.blocky, false);
  // the island: in the sea, with sea cliffs, dark grey rock, a green top; Buttes 2 as it was left
  const I = settingsFor('island-cliffs'); assert.equal(I.shapes.island, true); assert.ok(I.shapes.seaCliff >= 0.5); assert.equal(I.lakes.on, true); assert.equal(I.shapes.spikeOn, true);
  const B = settingsFor('buttes-2'); assert.equal(B.shapes.formSkirt, 0.55); assert.equal(B.shapes.formBlock, 0);
  // each new pass is a program of its own, made from the one it varies, which is still there to the letter
  for (const k of ['SLOTS_TALL', 'BASE_BLOCKS', 'BASE_COAST']) assert.equal(typeof SH[k], 'string', k);
  assert.ok(!SH.SLOTS.includes('uTallVar') && SH.SLOTS_TALL.includes('uTallVar')); assert.ok(!SH.BASE.includes('uSeaCliff') && SH.BASE_COAST.includes('uSeaCliff')); assert.ok(!SH.BASE_TIERS.includes('uFormBlock') && SH.BASE_BLOCKS.includes('blockOf'));
});

test('ratings: kept with the land\'s settings, best first, as text, and what Random land learns from them', () => {
  const A = settingsFor('red-canyons'), B = settingsFor('buttes'), C = settingsFor('hoodoos'), list = [];
  rate(list, { stars: 4, name: 'Red canyons', settings: A, thumb: 'x', when: '2026-12-06T10:00:00.000Z' });
  rate(list, { stars: 2, name: 'Buttes', settings: B, when: '2026-12-06T10:01:00.000Z' });
  rate(list, { stars: 5, name: 'Hoodoos', settings: C, when: '2026-12-06T10:02:00.000Z' });
  assert.equal(list.length, 3); assert.equal(starsOf(list, A), 4); assert.equal(starsOf(list, settingsFor('badlands')), 0);
  // the same land rated again: its stars replaced, its picture kept; the same land lit differently is the same land
  const lit = JSON.parse(JSON.stringify(A)); lit.view.sunAz = 10;
  rate(list, { stars: 1, name: 'Red canyons', settings: lit, when: '2026-12-06T10:03:00.000Z' });
  assert.equal(list.length, 3); assert.equal(starsOf(list, A), 1); assert.equal(list.find((r) => r.name === 'Red canyons').thumb, 'x'); assert.equal(landKey(A), landKey(lit));
  assert.deepEqual(sorted(list).map((r) => r.stars), [5, 2, 1]);
  // a kept land's settings are a copy: changing the land on screen later does not change what was rated
  C.rivers.time = 99; assert.notEqual(list.find((r) => r.name === 'Hoodoos').settings.rivers.time, 99);
  const txt = ratingsText(list); assert.ok(txt.includes('3 lands')); assert.equal((txt.match(/of 5\)/g) || []).length, 3); assert.ok(txt.indexOf('Hoodoos') < txt.indexOf('Buttes')); assert.ok(!txt.includes('"thumb"'));
  // the browser's storage: there and back; rubbish in it is an empty list
  const store = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } };
  assert.equal(saveRatings(store, list), true); assert.equal(loadRatings(store).length, 3); store.m['erosionlab.ratings'] = '{oops'; assert.deepEqual(loadRatings(store), []);
  // the cap: the oldest of the lowest-rated go first
  const many = []; for (let i = 0; i < MOST + 5; i++) { const s = settingsFor('badlands'); s.shapes.seed = i + 1; rate(many, { stars: 1 + (i % 5), settings: s, when: new Date(1e12 + i * 1000).toISOString() }); }
  assert.equal(many.length, MOST); assert.ok(many.filter((r) => r.stars === 1).length < (MOST + 5) / 5);
  // learning: ready with a handful rated and one liked; a five-star land picked twice as often as a four-star one
  assert.equal(learned(list).ready, false); assert.equal(HANDFUL, 5);
  const five = many.slice(0, 5); const L = learned(five); assert.equal(L.ready, five.some((r) => r.stars >= 4)); assert.ok(L.liked.every((r) => r.stars >= 4) && L.disliked.every((r) => r.stars <= 2));
  let n5 = 0; const two = [{ stars: 5 }, { stars: 4 }]; let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) if (pickLiked(two, rnd).stars === 5) n5++; assert.ok(n5 > 1850 && n5 < 2150, 'five-star share ' + n5);
  // a variation: every slider within an eighth of its range of the liked land and inside its range, new seeds, switches kept
  const R = [{ k: 'rivers.time', kind: 'slider', a: 0, b: 20, step: 0.1 }, { k: 'shapes.seed', kind: 'seed' }, { k: 'rain.on', kind: 'toggle' }, { k: 'rock.jointSize', kind: 'slider', a: 8, b: 200, step: 1 }];
  for (let i = 0; i < 50; i++) { const v = vary(A, R, rnd); assert.ok(Math.abs(v.rivers.time - A.rivers.time) <= 0.12 * 20 + 0.051 && v.rivers.time >= 0 && v.rivers.time <= 20); assert.equal(v.rain.on, A.rain.on); assert.ok(v.rock.jointSize >= 8 && v.rock.jointSize <= 200); }
  assert.notEqual(vary(A, R, rnd).shapes.seed, vary(A, R, rnd).shapes.seed);
  // unlikeness: none between a land and itself; a fresh land nearer a disliked one than any liked one is not kept
  assert.equal(distance(A, A, R), 0); assert.ok(distance(A, B, R) >= 0 && distance(A, B, R) <= 1);
  const near = JSON.parse(JSON.stringify(A)); near.rivers.time = A.rivers.time + 0.1;
  const far = JSON.parse(JSON.stringify(A)); far.rivers.time = 20; far.rock.jointSize = 200; far.rain.on = !A.rain.on;
  assert.equal(keepFresh(near, { liked: [{ settings: far }], disliked: [{ settings: A }] }, R), false);
  assert.equal(keepFresh(near, { liked: [{ settings: A }], disliked: [{ settings: far }] }, R), true);
  assert.equal(keepFresh(near, { liked: [{ settings: far }], disliked: [] }, R), true);
});

test('the rough rock\'s strips: only steep triangles, cut at every bed joint, and no gap where two triangles meet', () => {
  // a land of 9 x 9 heights: flat, then a cliff 60 m high across the middle, then flat
  const n = 9, hgt = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) hgt[j * n + i] = i < 4 ? 0 : i === 4 ? 30 + j : 60 + 2 * j;
  const s = cliffStrips(hgt, n, n + 1, 90, 0, 0, n, 7, 0, [0.5]);
  assert.ok(s.length > 0 && s.length % 16 === 0);
  const flat = cliffStrips(new Float32Array(n * n).fill(5), n, n + 1, 90, 0, 0, n, 7, 0, [0.5]); assert.equal(flat.length, 0);
  // every point is a number; every strip's lower points are no higher than its upper; a point's bed is its height's bed
  const pts = new Map(); let rows = 0;
  for (let k = 0; k < s.length; k += 16) { rows++;
    for (let p = 0; p < 4; p++) { const x = s[k + p * 4], y = s[k + p * 4 + 1], z = s[k + p * 4 + 2], w = s[k + p * 4 + 3]; assert.ok(Number.isFinite(x + y + z + w));
      assert.ok(Math.abs(w - y / 7) <= 1.01, 'bed ' + w + ' at ' + y);
      const key = x.toFixed(3) + ',' + y.toFixed(3) + ',' + z.toFixed(3); pts.set(key, (pts.get(key) || 0) + 1); }
    assert.ok(Math.min(s[k + 1], s[k + 5]) <= Math.max(s[k + 9], s[k + 13]) + 1e-4); }
  // no gap: nearly every point is shared by more than one strip (only the points on the outer border of the steep part stand alone)
  const alone = [...pts.values()].filter((c) => c === 1).length; assert.ok(alone / pts.size < 0.35, alone + ' of ' + pts.size + ' points belong to one strip only');
  // the levels just under and just over a joint are there: a ledge's lip is square
  let atJoint = 0; for (let k = 0; k < s.length; k += 16) { const y = s[k + 1], d = Math.abs(y / 7 - Math.round(y / 7)) * 7; if (d > 0.01 && d < 0.09) atJoint++; } assert.ok(atJoint > rows * 0.1, atJoint + ' of ' + rows);
  // finer: four times the triangles to cut, more strips
  assert.ok(cliffStrips(hgt, n, n + 1, 90, 0, 0, n, 7, 1, [0.25, 0.5, 0.75]).length > s.length * 2);
});

test('the real trees: every kind a start asks for is grown by the Flora Library at its Map tier, about 100 triangles', () => {
  const uv = packCells().uv;
  for (const id of new Set(PRESETS.map((p) => settingsFor(p.id).colour.floraKinds).concat([DEFAULTS.colour.floraKinds]).join(',').split(','))) {
    const p = mapMesh(id, uv); assert.ok(p, id); assert.ok(p.triangles >= 12 && p.triangles <= 130, id + ': ' + p.triangles + ' triangles'); assert.ok(p.height > 0.2, id);
    assert.equal(p.position.length, p.vertices * 3); assert.equal(p.uv.length, p.vertices * 2); assert.equal(p.colA.length, p.vertices * 4); assert.equal(p.index.length, p.triangles * 3);
  }
  assert.equal(mapMesh('no-such-plant', uv), null);
});

test('erosion 3: the cap rock cut along joints, the island\'s closed forest: off everywhere but the Buttes and the island', () => {
  const D = DEFAULTS;
  // every new control at the value that leaves a land as it was
  assert.equal(D.crumble.joints, 0); assert.equal(D.crumble.skirtSteps, 0); assert.equal(D.crumble.rubble, 0); assert.equal(D.crumble.skirtRibs, 1); assert.equal(D.lakes.waveStep, 0);
  assert.equal(D.colour.patchWide, 0); assert.equal(D.colour.mossUnder, 0); assert.equal(D.colour.clingers, false); assert.equal(D.colour.floraDeep, 0);
  assert.equal(D.view.bedUneven, 0); assert.equal(D.view.slopeBeds, 0); assert.equal(D.view.floraClose, 'potato');
  for (const p of ORIG) { const S = settingsFor(p.id), b = p.id === 'buttes-cut', i = p.id === 'island-cliffs' || p.id === 'dino-island';
    assert.equal(S.crumble.joints > 0, b, p.id); assert.equal(S.crumble.skirtSteps > 0, b, p.id); assert.equal(S.crumble.rubble > 0, b, p.id); assert.equal(S.view.slopeBeds > 0, b, p.id);
    assert.equal(S.colour.patchWide > 0, i, p.id); assert.equal(S.colour.mossUnder > 0, i, p.id); assert.equal(!!S.colour.clingers, i, p.id); assert.equal(S.colour.floraDeep > 0, !p.hidden && p.id !== 'stone-pillars', p.id);   // (every start with the library's plants but the pillars, since EROSION 7)
    assert.equal(S.lakes.waveStep > 0, i, p.id); assert.equal(S.view.floraClose === 'normal', i, p.id); assert.equal(S.view.bedUneven > 0, b || i, p.id); }
  // settings kept from before the controls existed come back without them
  { const o = asSaved({ rivers: { time: 3 }, crumble: { iters: 40 }, colour: { green: 0.5 }, view: { sunEl: 30 } });
    assert.equal(o.crumble.joints, 0); assert.equal(o.crumble.skirtSteps, 0); assert.equal(o.colour.patchWide, 0); assert.equal(o.colour.mossUnder, 0); assert.equal(o.view.bedUneven, 0); assert.equal(o.view.slopeBeds, 0); assert.equal(o.lakes.waveStep, 0); }
  // the Buttes keep their overall shape: where they stand and their size, half cliff on half skirt, the cap at the skirts' top
  { const B = settingsFor('buttes-cut'); assert.equal(B.shapes.seed, 9); assert.equal(B.shapes.formSize, 1300); assert.equal(B.shapes.formSkirt, 0.55); assert.equal(B.rock.cap, 0.75); assert.equal(B.shapes.bumps, 0); assert.ok(B.rock.capOn !== false);
    assert.ok(B.crumble.joints >= 10.5 * B.world / 1024, 'a block is ten cells or more at 1024'); assert.equal(B.view.underCap, false); }
  // the island's clinging kind is one the library has
  assert.ok(settingsFor('island-cliffs').colour.floraKinds.split(',').includes('hazel')); assert.ok(FLORA_HEIGHT.hazel);
  for (const k of ['CONE_INIT', 'CONE', 'CUT', 'SKIRT', 'SMOOTH', 'JOINT_GRID']) assert.equal(typeof SH[k], 'string', k);
});

test('the joints: blocks of unequal width with straight sides, every place in one block and one part, none too thin', () => {
  const rnd = (i, q) => { let h = (Math.imul(i, 374761393) + Math.imul(q + 1, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  let thin = 9, wide = 0, least = 9, prev = null, parts = 0; const widths = new Set();
  for (let u = -40; u < 40; u += 0.003) { const J = jointAxis(u, rnd);
    assert.ok(J.block[0] <= u && u < J.block[1], 'in its block'); assert.ok(J.part[0] <= u && u < J.part[1], 'in its part');
    assert.ok(J.part[0] >= J.block[0] - 1e-9 && J.part[1] <= J.block[1] + 1e-9, 'a part lies inside its block');
    const bw = J.block[1] - J.block[0], pw = J.part[1] - J.part[0]; thin = Math.min(thin, bw); wide = Math.max(wide, bw); least = Math.min(least, pw); widths.add(bw.toFixed(3));
    // (going along, a part ends exactly where the next begins: the joints are lines, with no gap and no overlap)
    if (prev && (prev.i !== J.i || prev.k !== J.k)) { parts++; assert.ok(Math.abs(prev.part[1] - J.part[0]) < 1e-9, 'parts meet'); }
    prev = J; }
  assert.ok(thin >= 0.4 - 1e-9 && wide <= 1.6 + 1e-9, 'blocks 0.4 to 1.6 wide: ' + thin + ' to ' + wide); assert.ok(least > 0.27, 'no part under 0.27 of a block width: ' + least);
  assert.ok(widths.size > 40, 'the blocks are of unequal width'); assert.ok(parts > 100);
  // the same place always gives the same block (nothing depends on what was asked before)
  assert.deepEqual(jointAxis(3.14159, rnd), jointAxis(3.14159, rnd));
});

test('uneven beds: the feet never cross, at 0 every bed is as thick as the next, and the strips are cut at the same feet without a gap', () => {
  for (let k = -200; k < 200; k++) { assert.equal(bedFoot(k, 7, 0), 7 * k); assert.ok(bedFoot(k + 1, 7, 1) - bedFoot(k, 7, 1) > 0.05 * 7, 'bed ' + k + ' has some thickness'); assert.ok(Math.abs(bedFoot(k, 7, 1) - 7 * k) <= 0.45 * 7 + 1e-9); }
  const th = []; for (let k = 0; k < 60; k++) th.push(bedFoot(k + 1, 7, 1) - bedFoot(k, 7, 1)); assert.ok(Math.max(...th) > 1.6 * Math.min(...th), 'thick and thin beds');
  const n = 9, hgt = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) hgt[j * n + i] = i < 4 ? 0 : i === 4 ? 30 + j : 60 + 2 * j;
  // uneven 0 and no square rims: the strips exactly as they were
  assert.deepEqual(cliffStrips(hgt, n, n + 1, 90, 0, 0, n, 7, 0, [0.5]), cliffStrips(hgt, n, n + 1, 90, 0, 0, n, 7, 0, [0.5], 0.74, -1e9, 0, 0));
  const s = cliffStrips(hgt, n, n + 1, 90, 0, 0, n, 7, 0, [0.5], 0.74, -1e9, 0, 1); assert.ok(s.length > 0 && s.length % 16 === 0);
  const pts = new Map(); let atFoot = 0;
  for (let k = 0; k < s.length; k += 16) { for (let p = 0; p < 4; p++) { const x = s[k + p * 4], y = s[k + p * 4 + 1], z = s[k + p * 4 + 2], w = s[k + p * 4 + 3]; assert.ok(Number.isFinite(x + y + z + w));
      // (a point's bed is the uneven bed its height lies in, or the way across the joint at its foot)
      const kb = Math.round(w); assert.ok(y >= bedFoot(kb, 7, 1) - 0.09 && y <= bedFoot(kb + 1, 7, 1) + 0.09 || Math.abs(w - kb) > 1e-6, 'bed ' + w + ' at ' + y);
      const key = x.toFixed(3) + ',' + y.toFixed(3) + ',' + z.toFixed(3); pts.set(key, (pts.get(key) || 0) + 1); }
    for (let kb = -2; kb < 14; kb++) { const d = Math.abs(s[k + 1] - bedFoot(kb, 7, 1)); if (d > 0.01 && d < 0.09) atFoot++; } }
  const alone = [...pts.values()].filter((c) => c === 1).length; assert.ok(alone / pts.size < 0.35, alone + ' of ' + pts.size + ' points belong to one strip only');
  assert.ok(atFoot > 10, 'strips are cut just over and just under the uneven feet: ' + atFoot);
  // square rims: a corner between a wall's top and its foot takes the top, so the strips' highest and lowest points are the land's own
  const wall = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) wall[j * n + i] = i < 4 ? 0 : 100;
  const sq = cliffStrips(wall, n, n + 1, 90, 0, 0, n, 7, 0, [0.5], 0.74, -1e9, 1, 0); let run = new Set(); for (let k = 0; k < sq.length; k += 4) run.add(sq[k].toFixed(2));
  const soft = cliffStrips(wall, n, n + 1, 90, 0, 0, n, 7, 0, [0.5], 0.74, -1e9, 0, 0); let run0 = new Set(); for (let k = 0; k < soft.length; k += 4) run0.add(soft[k].toFixed(2));
  assert.ok(run.size < run0.size, 'the wall is narrower with square rims: ' + run.size + ' against ' + run0.size + ' places across');
});

test('erosion 4: Buttes in colour stands beside the Buttes on the very same land; its sky, light and scrub are off everywhere else', () => {
  const D = DEFAULTS;
  // every new control at the value that leaves a land as it was
  assert.equal(D.view.sky, false); assert.equal(D.view.horizon, false); assert.equal(D.view.farHaze, 0); assert.equal(D.view.sunShadow, 0); assert.equal(D.view.deepShade, 0); assert.equal(D.view.bounce, 0); assert.equal(D.view.plantReach, 0); assert.equal(D.colour.scrub, 0);
  const on = (S) => !!(S.view.sky || S.view.horizon || S.view.farHaze > 0 || S.view.sunShadow > 0 || S.view.deepShade > 0 || S.view.bounce > 0 || S.colour.scrub > 0 || S.view.plantReach > 0);
  // (EROSION 7: on every start in the row; off on the hidden ones, his first three and every earlier copy)
  for (const p of PRESETS) assert.equal(on(settingsFor(p.id)), !p.hidden, p.id);
  assert.equal(on(asSaved({ rivers: { time: 3 }, view: { sunEl: 30 }, colour: { green: 0.5 } })), false);
  // the land is the Buttes' own: every setting of the stages that make it (1 to 7) the same, so the shapes are identical
  const B = settingsFor('buttes-2'), C = settingsFor('buttes-colour');
  for (const k of ['res', 'world', 'height', 'shapes', 'rivers', 'rain', 'weather', 'crumble', 'lakes']) assert.deepEqual(C[k], B[k], k);
  for (const k of ['on', 'band', 'contrast', 'hardShare', 'wobble', 'wobbleSize', 'dip', 'dipDir', 'cap', 'capHard', 'capOn', 'patch', 'patchSize', 'joints', 'jointSize', 'trueBands']) assert.deepEqual(C.rock[k], B.rock[k], 'rock.' + k);
  assert.ok(C.view.sky && C.view.horizon && C.colour.scrub > 0 && C.colour.flora, 'the colour start has its sky, far plain and scrub');
  assert.equal(PRESETS.find((p) => p.id === 'buttes-colour').name, 'Buttes in colour'); assert.equal(PRESETS.find((p) => p.id === 'buttes-2').name, 'Buttes');
  // the desert kinds have heights, and grow at the Map tier
  for (const id of C.colour.floraKinds.split(',').concat(['tuftDry'])) assert.ok(FLORA_HEIGHT[id], id);
  // its program is made from the facet program by replacing lines: the replacements are all there
  for (const k of ['sunMarch', 'cavityAt', 'scrubAt', 'farColour', 'uFillCol', 'uFloorAlb', 'cloudShade']) assert.ok(LAND_FS_COLOUR.includes(k), k);
  // the sky's settings: heaped clouds only, held still (no wind), no rays, a clear sky at 0 cover
  const K = skySettings({ skyCloud: 0.2, skyCloudSize: 1.2, skyHaze: 0.7 }); assert.equal(K.cumulus.on, true); assert.equal(K.cumulus.wind, 0); assert.equal(K.rays.on, false); assert.equal(K.storm.on, false);
  assert.equal(skySettings({ skyCloud: 0 }).cumulus.on, false);
  // the matrix inverse the sky behind is looked up with
  const M = mul(perspective(0.9, 1.7, 1, 10), lookDir([0, 0, 0], 0.7, -0.2)), I = mul(M, invert(M));
  for (let i = 0; i < 16; i++) assert.ok(Math.abs(I[i] - (i % 5 === 0 ? 1 : 0)) < 1e-4, 'inverse ' + i);
});

test('erosion 5: grass on Buttes in colour only; the Flora Library\'s four tufts; rings that meet and grow wider apart; lighter on a phone', () => {
  assert.equal(DEFAULTS.view.grass, 'off');
  for (const p of PRESETS) assert.equal(settingsFor(p.id).view.grass, p.hidden ? 'off' : 'normal', p.id);
  assert.equal(asSaved({ rivers: { time: 3 }, view: { sunEl: 30 } }).view.grass, 'off');
  // the mix: the library's own tufts, shares adding to 1, each a few hand-widths to under a metre tall
  assert.deepEqual(GRASS_MIX.map((g) => g.id).sort(), ['tuftDry', 'tuftSeed', 'tuftShort', 'tuftTall']);
  for (const g of GRASS_MIX) { assert.ok(RECIPE[g.id], g.id); assert.ok(g.h[0] > 0.1 && g.h[1] < 1 && g.h[0] < g.h[1], g.id); }
  assert.ok(Math.abs(GRASS_MIX.reduce((a, g) => a + g.share, 0) - 1) < 1e-9);
  assert.ok(GRASS_MIX.length <= 4, 'each kind has its own quarter of the spots');
  // the rings: from the camera out to the reach with no gap, each twice as widely spaced, the last thinning to nothing
  for (const lv of Object.keys(GRASS_LEVELS)) for (const phone of [false, true]) {
    const R = grassRings(lv, phone); assert.equal(R[0].r0, 0); assert.equal(R[R.length - 1].r1, grassReach(lv, phone));
    for (let k = 1; k < R.length; k++) { assert.equal(R[k].r0, R[k - 1].r1); assert.ok(Math.abs(R[k].sp - 2 * R[k - 1].sp) < 1e-9); }
    assert.equal(R[R.length - 1].keepEnd, 0);
  }
  assert.ok(grassReach('light', false) < grassReach('normal', false) && grassReach('normal', false) < grassReach('full', false));
  assert.ok(grassReach('normal', true) < grassReach('normal', false) && grassRings('normal', true)[0].sp > grassRings('normal', false)[0].sp);
  assert.deepEqual(grassRings('off', false), []);
  // the ground's program has the grassy colour, by the very rule the tufts use
  for (const k of ['grassThick', 'uGrassR', 'gGrass']) assert.ok(LAND_FS_COLOUR.includes(k), k);
  assert.ok(LAND_FS_COLOUR.includes(GRASS_PATCH.trim()));
});

test('erosion 6: green and gold patches and shorter grass on Buttes in colour only; "even, as before" one click away', () => {
  assert.equal(DEFAULTS.view.grassColour, 'even');
  for (const p of PRESETS) assert.equal(settingsFor(p.id).view.grassColour, p.hidden ? 'even' : ['island-cliffs', 'dino-island'].includes(p.id) ? 'lush' : 'patches', p.id);
  // a land saved before this pass comes back as it was
  assert.equal(asSaved({ view: { grass: 'normal' } }).view.grassColour, 'even');
  // the thickness setting is untouched: Buttes in colour still starts at normal
  assert.equal(settingsFor('buttes-colour').view.grass, 'normal');
  // the green end is greener than the gold end, for the tufts and for the ground; the short grass is shorter, not gone
  const gr = (c) => c[1] / c[0];
  assert.ok(gr(GRASS_TINT_GREEN) > gr(GRASS_TINT_GOLD) + 0.2 && gr(GRASS_GROUND_GREEN) > gr(GRASS_GROUND_GOLD) + 0.2);
  assert.ok(GRASS_SHORT > 0.3 && GRASS_SHORT < 0.7);
  // the ground's program carries the same patch rule as the tufts, so near and far agree
  assert.ok(LAND_FS_COLOUR.includes(GRASS_HUE.trim()) && LAND_FS_COLOUR.includes('uGrassPatch'));
  for (const k of ['grassWetAt', 'grassGreen', 'grassShort']) assert.ok(GRASS_HUE.includes('float ' + k + '('), k);
});

// EROSION 7 (2026-12-10): the plants, grass, sky and shadows of "Buttes in colour" on every start in the row, each with
// plants that suit it; each start's look before kept, hidden, as '<id>-earlier'
test('erosion 7: sky, shadows, grass and the library\'s plants on every start in the row; each look before kept as an earlier copy on the very same land', () => {
  const row = PRESETS.filter((p) => !p.hidden);
  assert.equal(row.length, 12, 'twelve starts in the row');
  for (const p of row) { const S = settingsFor(p.id);
    assert.ok(S.view.sky && S.view.horizon && S.view.sunShadow === 1 && S.view.deepShade > 0 && S.view.farHaze > 0, p.id + ': sky, far plain, sharp shadows, deep shade, haze');
    assert.equal(S.view.grass, 'normal', p.id); assert.equal(S.view.grassColour, S.shapes.island ? 'lush' : 'patches', p.id);
    assert.ok(S.colour.trees && S.colour.flora && S.colour.floraKinds, p.id + ': the library\'s plants');
    for (const k of S.colour.floraKinds.split(',')) assert.ok(FLORA_HEIGHT[k], p.id + ': ' + k + ' has a height'); }
  // every start but Buttes in colour has its earlier copy, hidden, just after the row, on the very same land
  assert.deepEqual(Object.keys(NEW_LOOK).sort(), row.map((p) => p.id).filter((id) => id !== 'buttes-colour').sort());
  for (const id of Object.keys(NEW_LOOK)) {
    const e = PRESETS.find((p) => p.id === id + '-earlier'); assert.ok(e && e.hidden && e.earlier && e.from === id, id);
    assert.equal(e.name, PRESETS.find((p) => p.id === id).name + ' (earlier)');
    const A = settingsFor(id), B = settingsFor(id + '-earlier');
    for (const k of ['res', 'world', 'height', 'shapes', 'rock', 'rivers', 'rain', 'weather', 'crumble', 'lakes']) assert.deepEqual(A[k], B[k], id + ': the land is the same, ' + k);
    // (only the plants and the drawing differ)
    for (const k in A.colour) if (!(k in (NEW_LOOK[id].colour || {}))) assert.deepEqual(A.colour[k], B.colour[k], id + ': colour.' + k);
    for (const k in A.view) if (!(k in SKY_LOOK)) assert.deepEqual(A.view[k], B.view[k], id + ': view.' + k);
    assert.ok(!B.view.sky && B.view.grass === 'off' && !B.colour.scrub && !B.colour.floraPatch, id + ' earlier: as before');
  }
  // the pillars and the islands keep their plants exactly (the dinosaur island's land file, trees and all, is unchanged)
  for (const id of ['stone-pillars', 'island-cliffs', 'dino-island']) assert.deepEqual(settingsFor(id).colour, settingsFor(id + '-earlier').colour, id);
  // the red rock gets the desert's plants as scrub, in patches; the stone forest and the fins a forest, in patches
  for (const id of ['red-canyons-2', 'layered-wall', 'badlands', 'buttes-2', 'buttes-cut', 'hoodoos']) { const C = settingsFor(id).colour;
    assert.ok(C.scrub > 0 && C.floraPatch === 1 && C.floraKinds.includes('juniper') && C.floraKinds.includes('sagebrush'), id); }
  assert.ok(settingsFor('hoodoos').colour.floraKinds.includes('ponderosa'), 'Bryce: pines in the hollows');
  for (const id of ['stone-forest-2', 'upturned-fins']) { const C = settingsFor(id).colour; assert.ok(!C.scrub && C.floraPatch === 1 && /Pine|ponderosa|spruce/.test(C.floraKinds), id); }
  // one plant tried to about every 8 m whatever the land's size: the scrub as thick on a 2 km land as on an 8 km one
  for (const id of ['red-canyons-2', 'layered-wall', 'hoodoos', 'buttes-2']) { const S = settingsFor(id), cell = S.world / 1024, sp = Math.max(1, Math.round(Math.max(S.colour.treeSize * 0.45, cell) / cell / S.colour.treeDensity));
    assert.ok(sp * cell > 6.5 && sp * cell < 9, id + ': ' + (sp * cell).toFixed(1) + ' m'); }
  // Buttes in colour as it was; the new control off by default and in settings kept from before
  assert.ok(!settingsFor('buttes-colour').colour.floraPatch); assert.equal(DEFAULTS.colour.floraPatch, 0); assert.equal(asSaved({ rivers: { time: 3 } }).colour.floraPatch, 0);
  // round an island the far plain is the sea, its edge at the sea's level
  assert.ok(FAR_FS.includes('uSeaOn') && FAR_FS.includes('uSky'));
  // (the islands' grass in a wet land's greens: greener than the dry land's at both ends)
  const gr = (c) => c[1] / c[0]; assert.ok(gr(GRASS_LUSH.tint.gold) > gr(GRASS_TINT_GOLD) && gr(GRASS_LUSH.ground.green) > gr(GRASS_GROUND_GREEN));
});

// ISLAND 1 (2026-12-08): the dinosaur island's water and beaches, and the land file the Real-time Ecosystem Lab reads
test('island 1: the land file reads back what was written; cells sorted; the walk to water; trunks by kind', async () => {
  const { classify, drinkDistance, writeLand, readLand, KINDS, K_SEA, K_RIVER, K_SAND, NO_DRINK, trunkRadius } = await import('../landfile.js');
  // a cone of an island 64 cells across with one river down its south side
  const n = 64, cell = 10, H = new Float32Array(n * n), area = new Float32Array(n * n), lake = new Float32Array(n * n).fill(-1e6);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(i - 32, j - 32); H[j * n + i] = 60 - d * 2.2; area[j * n + i] = i === 32 && j > 32 ? 3e5 : 100; }
  const C = classify({ H, area, lake, n, cell, sea: 0 });
  assert.equal(C.kind[0], K_SEA, 'the corner is sea'); assert.equal(C.kind[40 * n + 32], K_RIVER, 'the river'); assert.ok(C.kind.includes(K_SAND), 'low gentle shore is sand');
  for (let c = 0; c < n * n; c++) if (C.kind[c] !== K_SEA && C.kind[c] !== K_RIVER) assert.equal(C.walk[c], C.slope[c] <= 30 ? 1 : 0);
  const D = drinkDistance(C.kind, C.walk, n, cell);
  assert.equal(D[40 * n + 32], 0); assert.ok(Math.abs(D[40 * n + 30] - 20) < 1e-6, 'two cells from the river: 20 m');
  const buf = writeLand({ n, world: n * cell, height: 60, sea: 0, seed: 3, start: 't', H, kind: C.kind, slope: C.slope, walk: C.walk, water: C.water, drink: D,
    trees: new Float32Array([5, 6, 20, 0, -7, 8, 12, 1]), treeKinds: ['oak', 'palm'], boulders: new Float32Array([1, 2, 3, 50, 0.25]), rules: C.rules });
  const L = readLand(buf);
  assert.equal(L.n, n); assert.equal(L.cell, cell); assert.deepEqual(L.header.kinds, KINDS);
  for (let c = 0; c < n * n; c++) { assert.ok(Math.abs(L.height[c] - H[c]) < 0.01); assert.equal(L.kind[c], C.kind[c]); assert.equal(L.walk[c], C.walk[c]); assert.equal(L.drink[c], D[c] === Infinity ? NO_DRINK : Math.round(D[c])); }
  assert.equal(L.header.counts.trees, 2); assert.equal(L.trees[6 * 1 + 5], 1); assert.ok(Math.abs(L.trees[4] - trunkRadius('oak', 20)) < 1e-6); assert.ok(Math.abs(L.trees[4] - 0.4) < 1e-6);
  assert.equal(L.boulders[3], 3); assert.equal(L.cellAt(-n * cell, 0), -1); assert.ok(Math.abs(L.heightAt(0, 0) - L.height[32 * n + 32]) < 3);
  assert.throws(() => readLand(new ArrayBuffer(16)), /Not a land file/);
});

test('island 1: Dinosaur island beside Island cliffs; its controls off in every other start; the beaches\' arcs match the shader\'s hash', async () => {
  const { hash1, beachWeight } = await import('../pipeline.js');
  const D = DEFAULTS;
  assert.equal(D.shapes.beaches, 0); assert.equal(D.lakes.rivers, false); assert.equal(D.lakes.springs, false); assert.equal(D.lakes.sand, false);
  for (const p of ORIG) { if (p.id === 'dino-island') continue; const S = settingsFor(p.id); assert.equal(S.shapes.beaches, 0, p.id); assert.equal(S.lakes.rivers, false, p.id); assert.equal(S.lakes.springs, false, p.id); assert.equal(S.lakes.sand, false, p.id); }
  const I = settingsFor('dino-island'), C = settingsFor('island-cliffs');
  assert.ok(PRESETS.findIndex((p) => p.id === 'dino-island') === PRESETS.findIndex((p) => p.id === 'island-cliffs') + 1, 'beside Island cliffs');
  assert.equal(I.shapes.seed, 7); assert.ok(I.shapes.beaches >= 1, 'at least one beach'); assert.equal(I.lakes.rivers, true); assert.equal(I.lakes.springs, true); assert.equal(I.lakes.sand, true);
  for (const k of ['scale', 'plateau', 'levels', 'high', 'seaCliff', 'coast']) assert.equal(I.shapes[k], C.shapes[k], 'the same island: ' + k);
  // (the shaders' hash in JS: between 0 and 1, the same for the same cell, not the same across)
  assert.ok(hash1(0, 0, 0) >= 0 && hash1(0, 0, 0) <= 1); assert.equal(hash1(3, 4, 5), hash1(3, 4, 5)); assert.notEqual(hash1(3, 4, 5), hash1(4, 3, 5));
  // each beach is an arc of the coast: some of the way round is on a beach, most is not, and none with no beaches
  let on = 0; for (let a = 0; a < 360; a++) on += beachWeight(I, Math.cos(a * Math.PI / 180) * 1500, Math.sin(a * Math.PI / 180) * 1500) > 0.5 ? 1 : 0;
  assert.ok(on > 20 && on < 140, on + ' degrees of 360 on a beach');
  assert.equal(beachWeight(C, 1500, 0), 0);
  assert.equal(typeof SH.BASE_BEACH, 'string'); assert.equal(typeof SH.COLOUR_SAND, 'string'); assert.ok(!SH.BASE_COAST.includes('uBeaches') && !SH.COLOUR.includes('cSand'));
});

test('island 2: the game\'s maker\'s river numbers, three beaches, smaller lakes and sand on shallow shores, on Dinosaur island only', () => {
  const I = settingsFor('dino-island'), C = settingsFor('island-cliffs');
  assert.equal(I.lakes.riverArea, 0.02); assert.equal(I.rivers.time, 3.5); assert.equal(I.shapes.beaches, 3); assert.ok(I.lakes.biggest > 0); assert.equal(I.lakes.sandAll, true);
  assert.equal(C.rivers.time, 7); assert.equal(C.lakes.riverArea, 0.25);
  assert.equal(DEFAULTS.lakes.biggest, 0); assert.equal(DEFAULTS.lakes.sandAll, false);
  for (const p of ORIG) { if (p.id === 'dino-island') continue; const S = settingsFor(p.id); assert.equal(S.lakes.biggest, 0, p.id); assert.equal(S.lakes.sandAll, false, p.id); }
});

test('island 2: a lake too big drains through a cut in its rim down to about the biggest size; a small one is left alone', async () => {
  const { shrinkLakes } = await import('../rivers.js');
  // a round bowl 600 m across, 12 m deep, its rim lowest toward +x, on land falling away outside; and a small pond
  const N = 96, cell = 10, h = new Float32Array(N * N), px = new Float32Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x - 40, y - 48) * cell, rp = Math.hypot(x - 82, y - 20) * cell;
    let v = 40 - 0.05 * x * cell + (r < 300 ? -12 * (1 - (r / 300) ** 2) : 0) + 4 * Math.exp(-(((r - 320) / 40) ** 2)) * (x < 40 ? 1.5 : 1);
    if (rp < 40) v -= 3 * (1 - rp / 40); h[y * N + x] = v; }
  for (let i = 0; i < N * N; i++) { px[i * 4] = h[i]; }
  const lakeCells = (hh) => { const fd = fillAndDrain(hh, N, { eps: 1e-5, cellArea: cell * cell }); let a = 0, b = 0; for (let i = 0; i < N * N; i++) if (fd.W[i] > hh[i] + 0.5) { const x = i % N; if (x < 75) a++; else b++; } return [a, b, fd]; };
  const [big0, small0, fd] = lakeCells(h);
  assert.ok(big0 * cell * cell / 1e4 > 6, 'the bowl holds a lake over 6 ha: ' + big0);
  const r = shrinkLakes({ hgt: h, px, N, cell, depth: 1, maxHa: 3, fd });
  assert.equal(r.lowered, 1);
  const [big1, small1] = lakeCells(h);
  assert.ok(big1 * cell * cell / 1e4 <= 3 * 1.5, 'about 3 ha left: ' + (big1 * cell * cell / 1e4).toFixed(1) + ' ha');
  assert.ok(big1 > 0, 'the lake shrinks but stays');
  assert.equal(small1, small0, 'the small pond is left as it was');
  for (let i = 0; i < N * N; i++) assert.ok(Math.abs(px[i * 4] + px[i * 4 + 1] - h[i]) < 1e-3, 'the land kept in step');
});

test('island 2: river beds: cut below the land, water over the bed, never running uphill, coming into a lake level with it', async () => {
  const { riverBeds } = await import('../rivers.js');
  // a valley falling 2 in 100 toward -x, into a lake at the low end
  const N = 80, cell = 4, h = new Float32Array(N * N), px = new Float32Array(N * N * 4), lake = new Float32Array(N * N).fill(-1e6);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = 0.02 * x * cell + 0.1 * Math.abs(y - 40) * cell + 3;
  for (let y = 30; y < 50; y++) for (let x = 0; x < 6; x++) { h[y * N + x] = 2; lake[y * N + x] = 3.3; }
  const h0 = Float32Array.from(h); for (let i = 0; i < N * N; i++) px[i * 4] = h[i];
  const fd = fillAndDrain(h, N, { eps: 1e-5, cellArea: cell * cell });
  const R = riverBeds({ hgt: h, px, N, cell, A: fd.A, W: fd.W, order: fd.order, lake, thr: 400, sea: 0 });
  let n = 0, cut = 0;
  for (let i = 0; i < N * N; i++) { if (!R.mask[i]) continue; n++; assert.ok(R.lvl[i] > h[i], 'water over the bed'); if (h[i] < h0[i] - 0.3) cut++; }
  assert.ok(n > 40, n + ' river cells'); assert.ok(cut > n * 0.5, 'the bed cut below the land: ' + cut);
  // along the valley's floor the water only falls toward the lake, and where it meets the lake it is at the lake's level
  let prev = Infinity; for (let x = N - 1; x >= 6; x--) { const c = 40 * N + x; if (!R.mask[c]) continue; assert.ok(R.lvl[c] <= prev + 1e-4, 'no rise at x ' + x); prev = R.lvl[c]; }
  assert.ok(Math.abs(R.lvl[40 * N + 6] - 3.3) < 0.05, 'level with the lake where it comes in: ' + R.lvl[40 * N + 6]);
  // the view's picture: the surface on the river and two cells round it, a flow direction of length 1 pointing to the lake
  const c = 40 * N + 40; assert.ok(R.tex[c * 4] > -500); assert.ok(Math.abs(Math.hypot(R.tex[c * 4 + 1], R.tex[c * 4 + 2]) - 1) < 1e-3); assert.ok(R.tex[c * 4 + 1] < -0.5, 'flows toward -x');
  assert.ok(R.tex[(40 + 2) * N * 4 + 40 * 4] > -500 || R.mask[(40 + 2) * N + 40], 'the band round it'); assert.equal(R.tex[10 * N * 4 + 40 * 4], -1000, 'none far off');
});

test('island 2: the rivers\' water picture is the Water Wheel Lab\'s, and the water shaders are there', async () => {
  const W = await import('../water.js');
  const p = W.paintWater(); assert.equal(p.w, 1024); assert.equal(p.h, 256); assert.equal(p.data.length, 1024 * 256 * 4);
  const tile = (t) => { let s = 0; for (let y = 0; y < 256; y += 8) for (let x = 0; x < 256; x += 8) s += p.data[(y * 1024 + t * 256 + x) * 4 + 1]; return s; };
  assert.notEqual(tile(0), tile(1)); assert.notEqual(tile(1), tile(2));
  assert.ok(W.RIVER_VS.includes('uRiv') && W.RIVER_FS.includes('skyAt') && W.RIVER_FS.includes('uTime'));
});

test('island 2: only the grid squares with river water in or round them are drawn', async () => {
  const { riverQuads } = await import('../water.js');
  const n = 8, d = new Float32Array(n * n * 4).fill(-1000); d[(3 * n + 4) * 4] = 5; d[(3 * n + 5) * 4] = 4.9;
  const q = riverQuads(d, n, n + 1); assert.equal(q.length, 12, 'two squares, two triangles each');
  const q2 = riverQuads(d, n, n / 2 + 1); assert.equal(q2.length, 6, 'a coarser grid: the one square over both cells');
});

test('island 3: lakes up to 1.5 ha, a way up and springs never far, on Dinosaur island only; every other start as it was', () => {
  const I = settingsFor('dino-island');
  assert.equal(I.lakes.biggest, 1.5); assert.equal(I.rivers.wayUp, true); assert.equal(I.lakes.springFar, 600); assert.equal(I.rivers.time, 3.5, 'his "How long" kept');
  assert.equal(DEFAULTS.rivers.wayUp, false); assert.equal(DEFAULTS.lakes.springFar, 0);
  for (const p of ORIG) { if (p.id === 'dino-island') continue; const S = settingsFor(p.id); assert.equal(S.rivers.wayUp, false, p.id); assert.equal(S.lakes.springFar, 0, p.id); assert.equal(S.lakes.biggest, 0, p.id); }
});

test('island 4: the gorge onto the top and the pieces joined, on Dinosaur island only; every other start as it was', () => {
  const I = settingsFor('dino-island');
  assert.equal(I.rivers.wayUp, true); assert.equal(I.rivers.join, true); assert.equal(I.rivers.wayUps, 2, 'a way up from two sides');
  assert.ok(I.rivers.wayWide <= 70, 'a gorge, narrower than round three\'s valley (140 m)'); assert.ok(I.rivers.waySlope < 25, 'its floor well under a big animal\'s 35 degrees');
  assert.equal(DEFAULTS.rivers.join, false);
  for (const p of ORIG) { if (p.id === 'dino-island') continue; const S = settingsFor(p.id); assert.equal(S.rivers.wayUp, false, p.id); assert.equal(S.rivers.join, false, p.id); }
});

test('island 4: a gorge up onto a mesa top: its foot on the ground below, its head on the top, never steeper than asked, cut into the top with steep walls, never over the sea', async () => {
  const { pickWays, layWay, wayPoint, WAY_N } = await import('../way.js');
  // an island 160 cells of 12.5 m: a round mesa 300 m high (a top 500 m across) on low ground 20 m up, the sea round it
  const n = 160, cell = 12.5, world = n * cell, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * cell - world / 2, z = (j + 0.5) * cell - world / 2, r = Math.hypot(x, z), m = Math.hypot(x - 150, z + 100);
    h[j * n + i] = r > 900 ? -20 : m < 250 ? 300 + 2 * Math.sin(x / 40) : m < 330 ? 300 - (m - 250) * 3.5 : 20 + 0.01 * (900 - r); }
  const R = pickWays({ h, n, world, height: 320, sea: 0, slope: 18, wide: 30, minHa: 3, ups: 1 });
  assert.ok(R && R.ways.length === 1, 'one way: ' + (R && R.ways.length));
  const W = R.ways[0], top = (p) => Math.hypot(p[0] - 150, p[1] + 100);
  assert.ok(W.up, 'a way up');
  assert.ok(top(W.B) < 250 && W.hi > 295, 'its head on the top: ' + W.hi.toFixed(0)); assert.ok(top(W.A) > 330 && Math.hypot(...W.A) < 880 && W.lo < 40, 'its foot on the ground below, not in the sea');
  // the floor never climbs steeper than asked (a little for the steps it is worked out in)
  let steep = 0; for (let i = 1; i < WAY_N; i++) { const a = wayPoint(W, (i - 1) / (WAY_N - 1)), b = wayPoint(W, i / (WAY_N - 1)); steep = Math.max(steep, Math.atan(Math.abs(W.prof[i] - W.prof[i - 1]) / Math.hypot(b[0] - a[0], b[1] - a[1])) * 180 / Math.PI); }
  assert.ok(steep < 19.5, 'the floor never steeper than 18 degrees: ' + steep.toFixed(1));
  // (its course follows the lie of the land, not a ruled line: it strays off the straight line between its ends)
  assert.ok(W.pts && W.pts.length > 10, 'a course through points'); { const l = Math.hypot(W.B[0] - W.A[0], W.B[1] - W.A[1]); let off = 0; for (const p of W.pts) off = Math.max(off, Math.abs((p[0] - W.A[0]) * (W.B[1] - W.A[1]) - (p[1] - W.A[1]) * (W.B[0] - W.A[0])) / l); assert.ok(off > 3, 'it bends: ' + off.toFixed(1) + ' m off the straight line'); }
  assert.ok(W.deep > 60, 'cut back into the top, a gorge: ' + W.deep.toFixed(0)); assert.ok(Math.min(...W.half) * 2 <= 31, 'its floor 30 m across where it is cut deep');
  // laid: the top is now reached at the floor's height, and the ground beside the floor in the gorge stands steep
  const px = new Float32Array(n * n * 4); for (let c = 0; c < n * n; c++) px[c * 4] = h[c];
  assert.ok(layWay(px, n, world, W, 1) > 50, 'it changes the land');
  const H = (x, z) => { const i = Math.floor((x + world / 2) / cell), j = Math.floor((z + world / 2) / cell); return px[(j * n + i) * 4] + px[(j * n + i) * 4 + 1]; };
  const t = 0.8, p = wayPoint(W, t), q = wayPoint(W, t + 0.01), d = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / d, nz = (q[0] - p[0]) / d;
  const floorH = H(p[0], p[1]), side = H(p[0] + nx * 45, p[1] + nz * 45);
  assert.ok(Math.abs(floorH - W.prof[Math.round(t * (WAY_N - 1))]) < 4, 'the floor where the plan put it'); assert.ok(side - floorH > 40, 'walls stand over it: ' + (side - floorH).toFixed(0));
  // no top big enough, no ground below: no way
  const flat = pickWays({ h: new Float32Array(n * n).fill(30), n, world, height: 320, sea: 0 }); assert.equal(flat.ways.length, 0);
});

test('island 4: two stretches of low ground parted by a ridge are joined through it, by a pass cut where it is thinnest', async () => {
  const { pickWays } = await import('../way.js');
  // land 40 m up, a ridge 120 m high across it from north to south, thinner toward the south; the sea round it
  const n = 160, cell = 12.5, world = n * cell, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * cell - world / 2, z = (j + 0.5) * cell - world / 2, r = Math.max(Math.abs(x), Math.abs(z));
    const half = 140 - 0.08 * (z + 1000), ridge = Math.abs(x) < half ? 160 : Math.abs(x) < half + 30 ? 160 - (Math.abs(x) - half) / 30 * 120 : 40;
    h[j * n + i] = r > 900 ? -20 : ridge + 0.002 * z; }
  const R = pickWays({ h, n, world, height: 200, sea: 0, slope: 18, wide: 30, minHa: 3, ups: 0 });
  assert.equal(R.pieces.before[1] > 10, true, 'two big pieces before');
  assert.ok(R.ways.length >= 1, 'joined');
  // (the ridge's flat crest is a high top of its own and gets its way up first; the way through is the other)
  const W = R.ways.find((w) => !w.up && Math.sign(w.A[0]) !== Math.sign(w.B[0])); assert.ok(W, "a way crosses the ridge");
  assert.ok((W.A[1] + W.B[1]) / 2 > 200, 'where the ridge is thinnest (south): ' + ((W.A[1] + W.B[1]) / 2).toFixed(0));
  assert.ok(R.pieces.after[1] == null || R.pieces.after[1] < 3, 'one main stretch after: ' + R.pieces.after.slice(0, 3));
});

test('island 3: the land file packed: readLand reads the gzipped bytes as the plain ones, at once in Node', async () => {
  const { writeLand, readLand, packLand, unpackLand, isPacked, classify, drinkDistance } = await import('../landfile.js');
  const n = 32, cell = 10, H = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = 40 - Math.hypot(i - 16, j - 16) * 2.5;
  const C = classify({ H, n, cell, sea: 0 }), D = drinkDistance(C.kind, C.walk, n, cell);
  const buf = writeLand({ n, world: n * cell, height: 40, sea: 0, seed: 1, start: 't', H, kind: C.kind, slope: C.slope, walk: C.walk, water: C.water, drink: D, trees: new Float32Array(0), treeKinds: ['oak'], boulders: new Float32Array(0), rules: C.rules });
  const gz = await packLand(buf);
  assert.ok(isPacked(gz) && !isPacked(buf)); assert.ok(gz.byteLength < buf.byteLength / 2, 'packed smaller');
  const A = readLand(buf), B = readLand(gz);
  assert.ok(!(B instanceof Promise), 'in Node a packed file is read at once');
  assert.deepEqual(B.header, A.header); for (let c = 0; c < n * n; c++) { assert.equal(B.height[c], A.height[c]); assert.equal(B.kind[c], A.kind[c]); assert.equal(B.drink[c], A.drink[c]); }
  const U = await unpackLand(gz); assert.equal(U.byteLength, buf.byteLength); assert.equal(await unpackLand(buf), buf, 'plain bytes come back as they are');
  assert.equal((await readLand(gz)).n, n, 'await reads either');
});

test('island 3: a lagoon too near the sea\'s level to be lowered silts up to the biggest size instead', async () => {
  const { shrinkLakes } = await import('../rivers.js');
  // a long hollow behind a bar, its floor under the sea's level, the bar just over it, the sea beyond: it cannot drain lower
  const N = 80, cell = 10, h = new Float32Array(N * N), px = new Float32Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 6; if (x > 20 && x < 60 && y > 25 && y < 55) v = -2 + 0.05 * Math.abs(x - 40); if (x >= 60 && x < 62 && y > 25 && y < 55) v = 0.5; if (x >= 62) v = -5; h[y * N + x] = v; px[(y * N + x) * 4] = v; }
  const fd = fillAndDrain(h, N, { eps: 1e-5, cellArea: cell * cell, sea: 0 });
  const lag = (W) => [...Array(N * N).keys()].filter((c) => c % N < 62 && W[c] > h[c] + 1e-3).length, before = lag(fd.W);
  assert.ok(before * cell * cell / 1e4 > 6, 'a lagoon of ' + (before * cell * cell / 1e4).toFixed(1) + ' ha');
  const inSea = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) inSea[i] = i % N >= 62 ? 1 : 0;
  const r = shrinkLakes({ hgt: h, px, N, cell, sea: 0, inSea, depth: 1, maxHa: 1.5, fd });
  assert.equal(r.lowered, 1); assert.ok(r.lakes[0].silted, 'silted, not lowered');
  const fd2 = fillAndDrain(h, N, { eps: 1e-5, cellArea: cell * cell, sea: 0 }), after = lag(fd2.W);
  assert.ok(after * cell * cell / 1e4 <= 1.6, 'about 1.5 ha left: ' + (after * cell * cell / 1e4).toFixed(2));
  for (let i = 0; i < N * N; i++) assert.ok(Math.abs(px[i * 4] + px[i * 4 + 1] - h[i]) < 1e-3, 'the land kept in step');
});
