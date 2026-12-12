// THE WIND (FLORA 7): one wind for every plant and tuft, Mathwood's own waves; every plant leans the same way with it,
// along its chain of stems, and no leaf, head or sprig leaves the wood it grows on.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WIND_GLSL, WIND_WAVES, WIND_START, WIND_FEEL, windAt, floraWind } from '../lib/wind.js';
import { growPlant, windJoints, stiffness } from '../lib/grow.js';
import { RECIPES, RECIPE } from '../lib/recipes.js';

const quiet = { light: false };

test('the waves are Mathwood\'s, letter for letter (the labs take nothing from the games: a copy, kept the same)', () => {
  const src = readFileSync(new URL('../../../mathwood-valley/world/objects/wind.js', import.meta.url), 'utf8');
  const m = src.match(/export const WIND_GLSL = `([\s\S]*?)`;/);
  assert.ok(m, 'Mathwood\'s wind.js still has its WIND_GLSL');
  assert.equal(WIND_GLSL, m[1]);
  const u = src.match(/windAmp: \{ value: ([\d.]+) \}[\s\S]*?windFreq: \{ value: ([\d.]+) \}[\s\S]*?windSpeed: \{ value: ([\d.]+) \}/);
  if (u) assert.deepEqual([+u[1], +u[2], +u[3]], [WIND_WAVES.amp, WIND_WAVES.freq, WIND_WAVES.speed], 'the same numbers as Mathwood\'s');
});

test('one wind: it always blows the way it is set (never back), steady when not gusty, calm at 0, and its gusts roll downwind', () => {
  const dir = [0.6, 0.8];
  for (let i = 0; i < 400; i++) {
    const p = [(i * 37.1) % 300 - 150, (i * 53.7) % 300 - 150], t = i * 0.37, w = floraWind(p, t, { dir, strength: 1, gusts: 1 });
    assert.ok(w[0] * dir[0] + w[1] * dir[1] > 0.005, 'along the wind at ' + p);
    assert.deepEqual(floraWind(p, t, { dir, strength: 0, gusts: 1 }).slice(0, 2).map(Math.abs), [0, 0]);
    const s = floraWind(p, t, { dir, strength: 1, gusts: 0 }); assert.ok(Math.abs(s[0] - dir[0] * WIND_WAVES.amp * WIND_FEEL.steady) < 1e-9 && Math.abs(s[1] - dir[1] * WIND_WAVES.amp * WIND_FEEL.steady) < 1e-9, 'steady');
  }
  // (a gust's crest found along a line downwind, a second later, is further downwind)
  const crest = (t) => { let best = -1, at = 0; for (let x = -12; x <= 12; x += 0.05) { const g = floraWind([dir[0] * x, dir[1] * x], t, { dir, gusts: 1 })[2]; if (g > best) { best = g; at = x; } } return at; };
  let ahead = 0; for (let t = 0; t < 20; t += 0.5) if (crest(t + 0.5) > crest(t)) ahead++;
  assert.ok(ahead >= 30, `the crest moved downwind in ${ahead} of 40 half-seconds`);
  assert.deepEqual(windAt([0, 0], 0), [0, WIND_WAVES.amp * 0.8 * 1]);
});

test('every plant leans downwind as one: each corner\'s lean is never against the wind, and grows from the foot up', () => {
  for (const r of RECIPES.filter((r) => !r.float)) {          // (a floating plant never leans: it bobs, below)
    const p = growPlant(r, { ...quiet, quality: 'normal' }), A = p.bendA; let low = 0, high = 0, nl = 0, nh = 0;
    for (let i = 0; i < p.vertices; i++) {
      assert.ok(A[i * 4 + 3] >= -1e-6, `${r.id}: a corner leans against the wind`);
      const y = p.position[i * 3 + 1] / p.height; if (y < 0.15 && (!r.weeps || Math.hypot(p.position[i * 3], p.position[i * 3 + 2]) < 0.1 * p.height)) { low += A[i * 4 + 3]; nl++; }          // (a weeping tree's foot is its trunk: its strands hanging round it to the ground are the ends of its longest chains) else if (y > 0.7) { high += A[i * 4 + 3]; nh++; }
    }
    if (nl && nh && r.wind?.sway !== 0.05) assert.ok(high / nh > low / nl, `${r.id}: its top leans further than its foot`);
  }
});

test('stiff by what it is: a grass blade bends far, a flower stalk some, a shrub little, a tree\'s trunk hardly and its outer branches more', () => {
  const top = (id) => { const p = growPlant(RECIPE[id], { ...quiet, quality: 'normal' }); let m = 0; for (let i = 0; i < p.vertices; i++) m = Math.max(m, p.bendA[i * 4 + 3]); return m / p.height; };
  const grass = top('tuftTall'), flower = top('paintbrush'), shrub = top('sagebrush'), tree = top('oak'), cactus = top('saguaro');
  assert.ok(grass > flower && flower > shrub && shrub > tree && tree > cactus, `lean at the top for its height: grass ${grass.toFixed(3)}, flower ${flower.toFixed(3)}, shrub ${shrub.toFixed(3)}, tree ${tree.toFixed(3)}, cactus ${cactus.toFixed(4)}`);
  // (an oak: the top of its trunk against the ends of its leafy twigs)
  const p = growPlant(RECIPE.oak, { ...quiet, quality: 'normal' }); let trunk = 0, outer = 0;
  for (let i = 0; i < p.vertices; i++) { const r = Math.hypot(p.position[i * 3], p.position[i * 3 + 2]), w = p.bendA[i * 4 + 3]; if (p.wind[i * 4 + 3] === 255 && r < 0.5) trunk = Math.max(trunk, w); if (r > p.radius * 0.7) outer = Math.max(outer, w); }
  assert.ok(outer > trunk * 2, `oak: trunk ${trunk.toFixed(3)}, outer branches ${outer.toFixed(3)}`);
  assert.ok(stiffness(0.002) > 0.5 && stiffness(0.02) < 0.25 && stiffness(0.3) < 0.02);
});

test('connected: every leaf, sprig, frond, head and branch moves with the wood it sits on, for every plant', () => {
  for (const r of RECIPES) for (const q of ['potato', 'normal']) {
    const j = windJoints(r, 1, q);
    assert.ok(j.drift < 0.004, `${r.id} ${q}: a joint opens ${(j.drift * 1000).toFixed(1)} mm in a strong wind (${JSON.stringify(j.worst)})`);
    for (const g of j.gaps) if (g.kind === 'part') assert.ok(g.g < 0.01, `${r.id} ${q}: a part sits ${(g.g * 100).toFixed(1)} cm off its wood (${JSON.stringify(g)})`);
  }
});

test('nothing dances: a leaf turns only a little on its stalk, and a stem\'s own sway is small against the lean', () => {
  for (const r of RECIPES.filter((r) => !r.float)) {
    const p = growPlant(r, { ...quiet, quality: 'normal' }); let turn = 0, sway = 0, lean = 0;
    for (let i = 0; i < p.vertices; i++) {
      turn = Math.max(turn, p.wind[i * 4 + 1] / 255 * 2 * WIND_FEEL.flutter);
      sway = Math.max(sway, Math.hypot(p.bendA[i * 4], p.bendA[i * 4 + 1], p.bendA[i * 4 + 2], p.bendB[i * 4], p.bendB[i * 4 + 1], p.bendB[i * 4 + 2]));
      lean = Math.max(lean, p.bendA[i * 4 + 3]);
    }
    assert.ok(turn <= 0.2, `${r.id}: a leaf turns up to ${turn.toFixed(2)} radians in a breeze`);
    // (a weeping tree's hanging strands swing as long pendulums do, up to as far as the wind leans them: WILLOW)
    const room = r.foliage && r.foliage.some((f) => f.type === 'strands') ? 1 : 1.3;
    assert.ok(sway * WIND_FEEL.own * room <= lean * WIND_FEEL.steady + 1e-6, `${r.id}: its own sway ${sway.toFixed(3)} against its lean ${lean.toFixed(3)}`);
  }
  assert.deepEqual(WIND_START.dir.length, 2);
});

test('connected at every age and every stage of the season: seedling, young, half-grown; buds, fading, over (FLORA GROW)', () => {
  for (const r of RECIPES) for (const [g, b] of [[0.03], [0.2], [0.5], [1, 0], [1, 1.5], [1, 2]]) {
    if (b != null && !r.flowers) continue;
    const j = windJoints(r, 1, 'normal', g, b);
    assert.ok(j.drift < 0.004, `${r.id} at ${g}${b != null ? ', bloom ' + b : ''}: a joint opens ${(j.drift * 1000).toFixed(1)} mm in a strong wind (${JSON.stringify(j.worst)})`);
    for (const x of j.gaps) if (x.kind === 'part') assert.ok(x.g < 0.01, `${r.id} at ${g}${b != null ? ', bloom ' + b : ''}: a part sits ${(x.g * 100).toFixed(1)} cm off its wood (${JSON.stringify(x)})`);
  }
});

test('a floating plant (a water lily, FLORA NEW 1) never leans in the wind: it only bobs up and down on the ripples, a centimetre or so, every part of it with its neighbours', () => {
  const floats = RECIPES.filter((r) => r.float);
  assert.ok(floats.length >= 1 && RECIPE.waterLily.float, 'the water lily floats');
  for (const r of floats) for (const g of [0.2, 0.6, 1]) for (const bloom of [0.3, 1, 1.9]) {
    const p = growPlant(r, { ...quiet, quality: 'normal', growth: g, bloom }), A = p.bendA, B = p.bendB; let up = 0;
    for (let i = 0; i < p.vertices; i++) {
      assert.equal(A[i * 4], 0, r.id + ': no lean'); assert.equal(A[i * 4 + 3], 0, r.id + ': no lean');
      assert.equal(A[i * 4 + 2], 0, r.id + ': no sideways sway'); assert.equal(B[i * 4], 0); assert.equal(B[i * 4 + 2], 0);
      up = Math.max(up, Math.hypot(A[i * 4 + 1], B[i * 4 + 1]));
    }
    assert.ok(up > 0.05 && up < 0.5, r.id + ' bobs a little: ' + up.toFixed(3));
    // neighbours bob together: two corners a few centimetres apart move almost alike (a pad rocks; it does not tear)
    for (let i = 0; i < p.vertices; i += 7) for (let j = i + 1; j < Math.min(p.vertices, i + 40); j++) {
      const d = Math.hypot(p.position[i * 3] - p.position[j * 3], p.position[i * 3 + 2] - p.position[j * 3 + 2]);
      if (d < 0.05) assert.ok(Math.hypot(A[i * 4 + 1] - A[j * 4 + 1], B[i * 4 + 1] - B[j * 4 + 1]) < 0.06, r.id + ': torn between neighbours');
    }
  }
});

test('a weeping willow (WILLOW): every strand hangs from wood that is drawn, at every tier and age; it carries one kind of leaf; and it swings as a chain hung from its top, the tip far more than the top', async () => {
  const { strandCheck } = await import('../lib/grow.js');
  const r = RECIPE.willow;
  assert.deepEqual(r.foliage.map((f) => f.type), ['strands']);
  for (const q of ['potato', 'normal', 'gaming']) for (const g of [0.3, 0.6, 1]) {
    const c = strandCheck(r, q, 1, g);
    assert.ok(c.strands > 0, `willow ${q} at ${g}: no strands`);
    assert.equal(c.floating, 0, `willow ${q} at ${g}: ${c.floating} strands hang from wood that is not drawn`);
    assert.equal(c.swingsMoreAtTop, 0, `willow ${q} at ${g}: ${c.swingsMoreAtTop} strands swing as much at the top as the tip`);
    assert.deepEqual(c.cells, ['willow'], `willow ${q} at ${g}: leaf pictures ${c.cells}`);
  }
});

test('leaves turn with their neighbours (WILLOW): a leaf\'s moment in its turn is set by where it stands along the wind, give or take a little, never a beat and a moment all its own', () => {
  const src = readFileSync(new URL('../lib/wind.js', import.meta.url), 'utf8'), sway = src.slice(src.indexOf('export const SWAY_GLSL'));
  const fl = sway.slice(sway.indexOf('float fl ='), sway.indexOf(';', sway.indexOf('float fl =')));
  assert.ok(/dot\(cw\.xz, uWind\.xy\)/.test(fl), 'the turn\'s moment follows the place along the wind');
  assert.ok(!/fract\(wind\.z/.test(fl), 'no beat of its own for each leaf');
});

test('a larch (FLORA CONIFERS): its hanging twigs hang from wood that is drawn at every detail and age, swing more at the tip than the top, and fall in late autumn', async () => {
  const { strandCheck } = await import('../lib/grow.js'); const { inAutumn } = await import('../lib/recipes.js');
  const r = RECIPE.larch;
  for (const d of [0, 0.1, 0.42, 1]) for (const g of [0.3, 0.6, 1]) {          // (its hanging twigs come from about a quarter grown; before that its shoots carry its first needle tufts)
    const c = strandCheck(r, d, 1, g);
    assert.ok(c.strands > 0, `larch ${d} at ${g}: no strands`);
    assert.equal(c.floating, 0, `larch ${d} at ${g}: ${c.floating} strands hang from wood that is not drawn`);
    assert.equal(c.swingsMoreAtTop, 0, `larch ${d} at ${g}: ${c.swingsMoreAtTop} strands swing as much at the top as the tip`);
    assert.deepEqual(c.cells, ['larch']);
  }
  const n = (s) => strandCheck(inAutumn(r, s), 'normal').strands, summer = n(0), late = n(0.8), bare = n(1);
  assert.ok(late < summer * 0.7 && late > 0, `half way through its fall: ${late} of ${summer}`); assert.equal(bare, 0, 'bare when the autumn is over');
});
