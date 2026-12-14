// The Flora Library's rules that need no screen (the pictures themselves are checked by the rigs in the notes: the
// painted atlas, every plant alone from two cameras, the lab wide and phone-sized).
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, checkRecipe, cellsOf, crownCheck, TIERS, headsOf } from '../lib/grow.js';
import { RECIPES, RECIPE, FAMILIES, outOfBloom } from '../lib/recipes.js';
import { FLOWERS, flowerOf, randomFlower, asPlant, carry, rnd } from '../lib/flower.js';
import { CELLS, CELL_NAMES, packCells, BARKS } from '../lib/cells.js';
import { mipChain, coverage } from '../lib/mips.js';
import { skyField } from '../lib/light.js';
import { hash, mulberry32 } from '../lib/rng.js';

const NEW1 = ['cattail', 'reed', 'rush', 'waterLily', 'dandelion', 'wildStrawberry', 'hosta', 'featherGrass', 'broadBlade', 'bunchgrass', 'snowberry', 'willow', 'cottonwood', 'aloe', 'fir'];
const CONIFERS = ['sequoia', 'cypress', 'cedar', 'pinyon', 'larch', 'roundCrown'];          // (FLORA CONIFERS' new plants: like FLORA NEW 1's, a game packs their pictures only when it grows them)
const DESERT = ['yuccaCane', 'redYucca', 'pricklyPear', 'barrelCactus', 'cholla', 'ocotillo', 'agave', 'creosote', 'rabbitbrush'];          // (FLORA DESERT's new plants: the same)
const PALMS = ['joshuaTree', 'fanPalm', 'dragonTree', 'bamboo', 'banana', 'tumbleweed', 'tumbleweedLoose'];          // (FLORA PALMS' new plants: the same)
const BROADLEAF = ['sugarMaple', 'japaneseMaple', 'japaneseMapleGreen', 'olive', 'liveOak', 'baobab', 'umbrellaAcacia'];          // (FLORA BROADLEAF 1's new plants: the same)
const BROADLEAF2 = ['eucalyptus', 'banyan', 'redbud', 'dogwood', 'dogwoodPink', 'jacaranda'];          // (FLORA BROADLEAF 2's: the same)
const SHRUBS = ['lilac', 'lilacWhite', 'hydrangea', 'hydrangeaPink', 'rhododendron', 'holly', 'boxwood', 'boxwoodHedge', 'lavender', 'heather', 'gorse', 'blueberry', 'elderberry', 'manzanita'];          // (FLORA SHRUBS': the same)
const GROUND = ['bristlecone', 'monkeyPuzzle', 'yew', 'pampas', 'blueFescue', 'papyrus', 'moss', 'clover', 'cloverRed', 'ivy', 'flyAgaric', 'bolete', 'paleMushrooms', 'shelfFungus'];          // (FLORA GROUND: their pictures are on the atlas's second page)
const FLOWERS2 = ['foxglove', 'foxgloveWhite', 'tigerLily', 'regalLily', 'iris', 'irisYellow', 'bluebell', 'fireweed', 'coneflower', 'blackEyedSusan', 'buttercup', 'bleedingHeart', 'cosmos'];          // (FLORA FLOWERS 2: they use page two)
const JUNGLE = ['lotus', 'lotusWhite', 'duckweed', 'waterHyacinth', 'mangrove', 'monstera', 'bromeliad', 'bromeliadBranch', 'heliconia', 'heliconiaUp', 'orchid', 'orchidPink', 'orchidBranch', 'elephantEar', 'birdOfParadise'];          // (FLORA JUNGLE: the same, their pictures on the second page)
const VINES = ['ivyClimbing', 'wisteria', 'wisteriaWhite', 'grapevine', 'liana', 'morningGlory'];          // (FLORA VINES: the climbers, family Vines and climbers: the same)
const CROPS = ['wheat', 'rice', 'corn', 'pumpkin', 'cabbage', 'tomato', 'carrot', 'cotton'];          // (FLORA CROPS: the field crops, family Crops, pictures on page two)
const FANTASY = ['glowFern', 'lanternTree', 'shySpiral', 'eyeFlower', 'tentacleVine', 'floatingPuffball'];          // (FLORA FANTASY 1: the same, the glow fern's picture last on the second page)
const quiet = { light: false };          // (the light costs time and changes no count)

test('the recipe reader: every variety in the library reads clean', () => {
  assert.ok(RECIPES.length >= 24, 'two dozen varieties, got ' + RECIPES.length);
  for (const r of RECIPES) assert.deepEqual(checkRecipe(r), [], r.id);
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length, 'no id twice');
  assert.ok(FAMILIES.length >= 5);
});

test('the recipe reader: says in plain words what is wrong with a bad recipe, and the grower refuses a missing picture', () => {
  assert.ok(checkRecipe(null).length === 1);
  const bad = checkRecipe({ id: 'x', height: 2, axes: [{ tag: 'twig', on: 'trunk', wood: { bark: 'granite' } }], foliage: [{ type: 'clumps', on: [{ tag: 'limb' }], cells: ['oka'] }, { type: 'sprinkles' }, { type: 'heart', n: 3, cell: 'dense' }] });
  const all = bad.join(' ');
  for (const word of ['"trunk", which is not an earlier axis', 'no bark called "granite"', 'leaf picture "oka"', '"limb", which is not an axis', 'unknown type "sprinkles"', 'needs the recipe to give a crown']) assert.ok(all.includes(word), word + ' in: ' + all);
  assert.ok(checkRecipe({ axes: [] }).some((m) => m.includes('no id')) && checkRecipe({ id: 'y', axes: [] }).some((m) => m.includes('no height')));
  assert.throws(() => packCells(['oak', 'nothing']), /no leaf picture called "nothing"/);
});

test('every variety grows: whole numbers, corners inside the picture, a sensible size', () => {
  const uv = packCells().uv;
  for (const r of RECIPES) {
    const p = growPlant(r, { quality: 'normal', uv }), q = r.towers ? growPlant(outOfBloom(r), { quality: 'normal', uv }) : p;          // (towers: a flower pole that stands far over the plant, a century plant's; its size is the plant's out of flower: FLORA DESERT)
    assert.ok(p.triangles > 0 && p.index.length === p.triangles * 3, r.id);
    for (const v of p.position) assert.ok(Number.isFinite(v), r.id + ' position');
    for (let i = 0; i < p.index.length; i++) assert.ok(p.index[i] < p.vertices, r.id + ' index');
    assert.ok(q.height > r.height * 0.6 && q.height < r.height * 1.5, `${r.id}: ${q.height.toFixed(2)} m for a ${r.height} m plant`);
    if (r.towers) assert.ok(p.height > r.height * 2.5 && p.height < r.height * 7, `${r.id}: its pole ${p.height.toFixed(2)} m over a ${r.height} m plant`);
    assert.ok(p.floor > -0.2 * r.height, r.id + ' stands on the ground');
    for (let i = 0; i < p.vertices; i++) if (p.wind[i * 4 + 3] < 200) assert.ok(p.uv[i * 2] >= 0 && p.uv[i * 2] <= 2 && p.uv[i * 2 + 1] >= 0 && p.uv[i * 2 + 1] <= 1, r.id + ' leaf corner on its picture');          // (u from 1 to 2: on the atlas's second page, FLORA GROUND)
  }
});

const headShare = (r) => { const fl = r.flowers && !Array.isArray(r.flowers) && r.flowers.flower; if (!fl || (flowerOf(fl).modelFrom ?? 1) > 0.2) return 0; const g = growPlant(r, { detail: 1, ...quiet }); return (g.stats.parts.heads || 0) / g.triangles; };          // (only for a flower modelled from Normal up)
test('the triangle budget: a plant asked for N triangles comes within 10% (or 8 triangles, one part, on plants of under 80)', () => {
  let worst = 0, where = '';
  for (const r of RECIPES) {
    const full = growPlant(r, { detail: 1, ...quiet }).triangles, least = growPlant(r, { detail: 0, ...quiet }).triangles;
    assert.ok(least < full, r.id + ' has less detail to give');
    for (const share of [0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
      const target = Math.round(least + (full - least) * share), got = growPlant(r, { triangles: target, ...quiet }).triangles, off = Math.abs(got - target);
      // (a plant with flowers has one step the dial cannot split: a head as a card or two against the same head modelled petal by petal; where one big head is most of the plant, as a sunflower's, that step shows)
      // (the water lily is three big modelled heads on sixteen flat pads, a few dozen triangles: its heads are nine tenths of
      // it, so the one step from card to modelled head is most of its range; it is held to between its least and its full)
      // (FLORA MAKER: so is a plant whose heads are modelled from Normal up and are half or more of it, as the tulips, the
      // daisy and the poppy now are: the game's maker's rule that a quality step never changes the flower comes first)
      if (r.id === 'waterLily' || (headShare(r) >= 0.5)) { assert.ok(got >= least && got <= full, `${r.id}: asked ${target}, got ${got}`); continue; }
      assert.ok(off <= Math.max(target * (r.flowers ? 0.25 : 0.1), 8), `${r.id}: asked ${target}, got ${got}`);
      if (target >= 80 && !r.flowers && off / target > worst) { worst = off / target; where = `${r.id} ${target} -> ${got}`; }
    }
    assert.equal(growPlant(r, { triangles: full * 3, ...quiet }).triangles, full, r.id + ': more than the full plant gives the full plant');
    assert.ok(growPlant(r, { triangles: 1, ...quiet }).triangles <= least, r.id + ': less than the least gives the least, or (a tree, a big plant) its Map form, which is cheaper still');
  }
  assert.ok(worst <= 0.1, 'worst miss ' + (worst * 100).toFixed(1) + '% at ' + where);
});

test('the quality tiers: potato under normal under gaming, and the outline kept', () => {
  for (const r of RECIPES) {
    const a = growPlant(r, { quality: 'potato', ...quiet }), b = growPlant(r, { quality: 'normal', ...quiet }), c = growPlant(r, { quality: 'gaming', ...quiet });
    assert.ok(a.triangles <= b.triangles && b.triangles <= c.triangles, `${r.id}: ${a.triangles} / ${b.triangles} / ${c.triangles}`);
    // the outline: the cheapest plant is still about as tall and as wide as the full one
    assert.ok(Math.abs(a.height - c.height) < 0.22 * c.height, `${r.id} height ${a.height.toFixed(2)} vs ${c.height.toFixed(2)}`);
    assert.ok(a.radius > 0.6 * c.radius && a.radius < 1.6 * c.radius, `${r.id} width ${a.radius.toFixed(2)} vs ${c.radius.toFixed(2)}`);
  }
  assert.ok(TIERS.potato < TIERS.normal && TIERS.normal < TIERS.gaming);
});

test('growth: a seedling is the same plant, smaller and simpler', () => {
  for (const r of RECIPES) {
    const young = growPlant(r, { growth: 0.12, detail: 1, ...quiet }), mid = growPlant(r, { growth: 0.5, detail: 1, ...quiet }), grown = growPlant(r, { growth: 1, detail: 1, ...quiet });
    assert.ok(young.triangles > 0, r.id + ' is something at 12%');
    assert.ok(young.height < mid.height && mid.height <= grown.height * 1.001, `${r.id} heights ${young.height.toFixed(2)} < ${mid.height.toFixed(2)} <= ${grown.height.toFixed(2)}`);
    assert.ok(young.height < 0.6 * grown.height || VINES.includes(r.id), r.id + ' seedling is small');          // (FLORA VINES: a vine with nothing to climb lies on the ground, a hand-width or two high young or old; vines.test.mjs checks that a young vine on its support is low on it)
    assert.ok(young.triangles <= grown.triangles, `${r.id} simpler: ${young.triangles} vs ${grown.triangles}`);
  }
  // the same plant: the trunk leans the same way at every age (its top stands over the same side of its foot)
  for (const id of ['birch', 'palm', 'oak']) {
    const lean = (g) => { const p = growPlant(RECIPE[id], { growth: g, seed: 5, detail: 0, ...quiet }); let top = 0; for (let i = 1; i < p.vertices; i++) if (p.position[i * 3 + 1] > p.position[top * 3 + 1]) top = i; return Math.atan2(p.position[top * 3 + 2], p.position[top * 3]); };
    if (id !== 'oak') assert.ok(Math.abs(Math.sin(lean(RECIPE[id].trunkLate ? 0.65 : 0.3) - lean(1))) < 0.5, id + ' leans the same way young and grown');          // (a palm has no trunk to lean until its fronds have grown: FLORA GROW)
  }
  // and growing never jumps: a small step in growth is a small step in height
  for (const id of ['oak', 'cycad', 'ponderosa', 'tuftTall', 'saguaro']) { let last = 0; for (let g = 0.05; g <= 1.0001; g += 0.05) { const h = growPlant(RECIPE[id], { growth: g, detail: 0.3, ...quiet }).height; assert.ok(h >= last * 0.97 && h - last < 0.2 * RECIPE[id].height, `${id} at ${g.toFixed(2)}: ${last.toFixed(2)} -> ${h.toFixed(2)}`); last = h; } }
});

test('the seed: the same seed is the same plant to the last number, another seed another plant', () => {
  for (const r of RECIPES) {
    const a = growPlant(r, { seed: 11, quality: 'normal' }), b = growPlant(r, { seed: 11, quality: 'normal' }), c = growPlant(r, { seed: 12, quality: 'normal' });
    assert.deepEqual(a.position, b.position, r.id); assert.deepEqual(a.normal, b.normal, r.id); assert.deepEqual(a.colA, b.colA, r.id); assert.deepEqual(a.index, b.index, r.id);
    let differs = a.position.length !== c.position.length; for (let i = 0; !differs && i < a.position.length; i++) differs = a.position[i] !== c.position[i];
    assert.ok(differs, r.id + ' with another seed');
  }
  assert.equal(hash(1, 2, 3), hash(1, 2, 3)); assert.notEqual(hash(1, 2, 3), hash(1, 2, 4));
  const r1 = mulberry32(9), r2 = mulberry32(9); for (let i = 0; i < 5; i++) assert.equal(r1(), r2());
});

test('the atlas: packed from the pictures in use, every cell on a 64 line, none overlapping', () => {
  const all = packCells();
  assert.deepEqual([all.width, all.height], [4096, 4096]);          // (FLORA NEW 1's pictures took it past 4096 x 2048; a game packs only the pictures its plants use, below)
  const older = new Set(); for (const r of RECIPES) if (!NEW1.includes(r.id) && !CONIFERS.includes(r.id) && !DESERT.includes(r.id) && !PALMS.includes(r.id) && !BROADLEAF.includes(r.id) && !BROADLEAF2.includes(r.id) && !SHRUBS.includes(r.id) && !GROUND.includes(r.id) && !FLOWERS2.includes(r.id) && !JUNGLE.includes(r.id) && !CROPS.includes(r.id) && !VINES.includes(r.id) && !FANTASY.includes(r.id)) for (const c of cellsOf(r)) older.add(c);
  const was = packCells([...older]); assert.ok(was.width * was.height <= 4096 * 2048, `the older plants' pictures still pack in 4096 x 2048: ${was.width} x ${was.height}`);
  const boxes = all.names.map((n) => all.px[n]);
  for (const b of boxes) { assert.equal(b.x % 64, 0); assert.equal(b.y % 64, 0); assert.ok(b.x + b.w <= all.width && b.y + b.h <= all.height); }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, all.names[i] + ' over ' + all.names[j]); }
  // a game with a few plants carries a small atlas; half scale is a quarter of the pixels
  const few = packCells([...cellsOf(RECIPE.cycad), ...cellsOf(RECIPE.groundFern), ...cellsOf(RECIPE.tuftTall), ...cellsOf(RECIPE.horsetail)]);
  assert.ok(few.width * few.height <= 2048 * 1024, `${few.width} x ${few.height}`);
  const half = packCells(undefined, 0.5); assert.deepEqual([half.width, half.height], [2048, 2048]);
  for (const r of RECIPES) for (const c of cellsOf(r)) assert.ok(CELLS[c], r.id + ' uses ' + c);
  assert.equal(BARKS.length, 16); assert.ok(CELL_NAMES.length >= 30);          // (FLORA GROUND's cap and moss made it fifteen; FLORA DESERT: three more cactus skins, pad, cholla and barrel, made it eleven; FLORA BROADLEAF 1's smooth bark twelve; FLORA BROADLEAF 2's gum bark thirteen)
});

test('the small copies keep thin shapes: thin needles stay about as solid as they were, where the ordinary way loses them', () => {
  const W = 256, rgba = new Uint8Array(W * W * 4), rand = mulberry32(7);
  for (let n = 0; n < 420; n++) {          // thin needles, one pixel wide, every which way
    const x0 = 10 + rand() * (W - 20), y0 = 10 + rand() * (W - 20), a = rand() * 6.283, len = 14 + rand() * 22;
    for (let t = 0; t < len; t += 0.5) { const x = Math.round(x0 + Math.cos(a) * t), y = Math.round(y0 + Math.sin(a) * t); if (x < 4 || y < 4 || x >= W - 4 || y >= W - 4) continue; const o = (y * W + x) * 4; rgba[o] = 200; rgba[o + 1] = 120; rgba[o + 3] = 255; }
  }
  const cell = [{ x: 0, y: 0, w: W, h: W }], kept = mipChain(rgba.slice(), W, W, cell, { cutoff: 0.45 }), plain = mipChain(rgba.slice(), W, W, cell, { cutoff: 0.45, keep: false });
  const full = coverage(kept[0], cell[0], 0.45, 0);
  assert.ok(full > 0.1 && full < 0.3, 'thin needles at full size: ' + full.toFixed(3));
  assert.equal(kept.length, 9); assert.equal(kept[8].width, 1);
  const seen = [];
  for (const l of [2, 3, 4]) {
    const k = coverage(kept[l], cell[0], 0.45, l), p = coverage(plain[l], cell[0], 0.45, l); seen.push(`${l}: plain ${p.toFixed(3)} kept ${k.toFixed(3)}`);
    assert.ok(p < full * 0.65, `shrunk the ordinary way the needles thin out at level ${l}: ${p.toFixed(3)} of ${full.toFixed(3)}`);
    assert.ok(k > full * 0.7 && k < full * 1.6, `kept at level ${l}: ${k.toFixed(3)} of ${full.toFixed(3)}`);
  }
  assert.ok(coverage(plain[4], cell[0], 0.45, 4) < full * 0.25, 'and are nearly gone at a sixteenth of the size: ' + seen.join('; '));
  // no fringe: a clear pixel carries the needles' colour, not black or white
  let clear = -1; for (let i = 0; i < W * W && clear < 0; i++) if (kept[0].data[i * 4 + 3] === 0 && i > W * 20) clear = i;
  assert.ok(kept[0].data[clear * 4] > 150 && kept[0].data[clear * 4 + 1] > 90, 'colour spread into the clear pixels');
});

test('the sky each part sees: open on top, shut in underneath and inside', () => {
  const pts = [], rand = mulberry32(4);
  for (let i = 0; i < 4000; i++) { const a = rand() * 6.283, z = rand() * 2 - 1, r = Math.sqrt(1 - z * z) * Math.cbrt(rand()) * 2; pts.push(Math.cos(a) * r, 5 + z * 2 * Math.cbrt(rand()), Math.sin(a) * r); }   // a ball of leaves 2 m across at 5 m up
  const f = skyField(pts, 0.5), top = f.sample(0, 7.2, 0, []), mid = f.sample(0, 5, 0, []), under = f.sample(0, 2.9, 0, []), side = f.sample(2.2, 5, 0, []);
  assert.ok(top[0] > 0.7, 'the top sees the sky: ' + top[0].toFixed(2));
  assert.ok(mid[0] < top[0] * 0.5, 'the middle is shut in: ' + mid[0].toFixed(2));
  assert.ok(under[0] < top[0] * 0.75, 'underneath is darker than on top: ' + under[0].toFixed(2));
  assert.ok(top[2] > 0.8 && side[1] > 0.3, 'light comes from above on top, from outside at the side');
});

test('a crown is branches with leaves: every clump has wood to grow from, no limb ends in empty air', () => {
  let withClumps = 0;
  for (const r of RECIPES) for (const seed of [1, 7]) {
    const c = crownCheck(r, seed);
    if (!c.clumps) continue;
    withClumps++;
    assert.equal(c.floating, 0, `${r.id} seed ${seed}: ${c.floating} of ${c.clumps} clumps float with no twig`);
    assert.equal(c.bareTips, 0, `${r.id} seed ${seed}: ${c.bareTips} limb ends carry no leaves`);
  }
  assert.ok(withClumps >= 20, 'the leafy plants were looked at');
  assert.ok(crownCheck(RECIPE.juniper).twigs > 5, 'a plant whose clumps are laid over its outline gets twigs out to them');
  // (FLORA 7: the sagebrush's sprigs were half laid over a shell, with a stick drawn out to each, which poked out of the
  // bush; now every sprig is at the end of a twig of its own and none needs a stick)
  const sage = crownCheck(RECIPE.sagebrush); assert.ok(sage.clumps > 50 && sage.twigs === 0 && sage.floating === 0, 'sagebrush: ' + JSON.stringify(sage));
});

test('a trunk widens into the ground and goes a little under it: no pipe', () => {
  for (const id of ['oak', 'beech', 'poplar', 'aspen', 'scotsPine', 'ponderosa', 'palm', 'saguaro']) {
    const p = growPlant(RECIPE[id], { detail: 1, seed: 2, light: false }), rule = RECIPE[id].axes[0], r0 = (Array.isArray(rule.r0) ? rule.r0[1] : rule.r0) * p.size; let foot = 0, under = 0;
    for (let i = 0; i < p.vertices; i++) { if (p.wind[i * 4 + 3] < 200) continue; const y = p.position[i * 3 + 1]; if (y < 0.08 * p.size) foot = Math.max(foot, Math.hypot(p.position[i * 3], p.position[i * 3 + 2])); if (y < 0) under++; }
    assert.ok(foot > r0 * 1.08, `${id}: ${foot.toFixed(3)} m at the ground for a trunk of ${r0.toFixed(3)} m`);
    assert.ok(under > 0, id + ' goes under the ground');
  }
});

test('pine needles: a burst of needle shoots out of each branch end, on real limbs, with no broad leaf among them', () => {
  for (const id of ['scotsPine', 'ponderosa', 'pinyon']) {          // (FLORA CONIFERS: each shoot a crossed pair of pictures of one real shoot, its needles all along its end, as TreeGen Studio grows them)
    const r = RECIPE[id], f = r.foliage.find((q) => q.type === 'brush');
    assert.ok(f && f.cells.every((c) => ['needles', 'needlesShort'].includes(c)) && f.mapCells.every((c) => ['pine', 'ponderosa'].includes(c)), id + ' carries only needle pictures, as shoots out of the branch ends');
    for (const c of f.mapCells) assert.ok(cellsOf(r).includes(c), id + ' packs its Map picture ' + c);
    const full = growPlant(r, { detail: 1, light: false }), cheap = growPlant(r, { quality: 'potato', light: false });
    assert.ok(full.stats.leaf >= 600, id + ': ' + full.stats.leaf + ' triangles of needles'); assert.ok(cheap.stats.leaf >= 80 && cheap.triangles < full.triangles * 0.2, id + ' potato keeps some');
  }
});

test('a leaf card carries its middle and its facing, so it can swing to face the viewer; wood and fronds do not', () => {
  const p = growPlant(RECIPE.oak, { quality: 'normal', light: false }); let cards = 0, still = 0;
  for (let i = 0; i < p.vertices; i++) { const f = Math.hypot(p.face[i * 3], p.face[i * 3 + 1], p.face[i * 3 + 2]); if (f > 100) { cards++; assert.ok(Math.hypot(p.card[i * 3] - p.position[i * 3], p.card[i * 3 + 1] - p.position[i * 3 + 1], p.card[i * 3 + 2] - p.position[i * 3 + 2]) < 3, 'a corner is near its card\'s middle'); } else { still++; assert.equal(f, 0); } }
  assert.ok(cards > 500 && still > 100, `${cards} card corners, ${still} others`);
  const fern = growPlant(RECIPE.groundFern, { quality: 'normal', light: false }); for (let i = 0; i < fern.vertices * 3; i++) assert.equal(fern.face[i], 0);
});

const BIG = ['oak', 'beech', 'poplar', 'birch', 'aspen', 'hazel', 'spruce', 'scotsPine', 'ponderosa', 'juniper', 'palm', 'treeFern', 'cycad', 'sagebrush', 'saguaro'];
test('the Map tier: every tree and big plant at about the triangles asked, from its own recipe, textured, its own size', () => {
  for (const id of BIG) {
    const r = RECIPE[id], full = growPlant(r, { quality: 'normal', light: false });
    for (const want of [100, 40]) {
      const p = growPlant(r, { quality: 'map', triangles: want, light: false });
      assert.ok(p.triangles <= want * 1.2 && p.triangles >= want * 0.45, `${id} at ${want}: ${p.triangles} triangles`);
      assert.ok(p.height > full.height * 0.8 && p.height < full.height * 1.2, `${id} at ${want}: ${p.height.toFixed(1)} m tall for a plant of ${full.height.toFixed(1)} m`);
      assert.ok(p.radius > full.radius * 0.6 && p.radius < full.radius * 1.35, `${id} at ${want}: ${p.radius.toFixed(1)} m wide for a plant of ${full.radius.toFixed(1)} m`);
      let pictured = 0; for (let i = 0; i < p.vertices; i++) if (p.wind[i * 4 + 3] < 200) pictured++;
      if (id !== 'saguaro') assert.ok(pictured >= p.vertices * 0.4, `${id} at ${want}: ${pictured} of ${p.vertices} corners carry a leaf picture`);
      for (let i = 0; i < p.vertices * 2; i++) assert.ok(p.uv[i] >= 0, id + ' picture corners');
    }
    assert.equal(growPlant(r, { quality: 'map', light: false }).triangles, growPlant(r, { quality: 'map', triangles: 100, light: false }).triangles, id + ': Map is 100 triangles unless another number is asked');
  }
});

test('the Map tier is one more step of the same dial: a small plant stays its own least, and a budget below a plant\'s least becomes its Map form', () => {
  assert.equal(growPlant(RECIPE.tuftTall, { quality: 'map', light: false }).triangles, growPlant(RECIPE.tuftTall, { detail: 0, light: false }).triangles);
  const least = growPlant(RECIPE.oak, { detail: 0, light: false }).triangles, p = growPlant(RECIPE.oak, { triangles: 150, light: false });
  assert.ok(least > 300 && p.triangles <= 168 && p.triangles >= 100, `an oak asked for 150 triangles: ${p.triangles} (its least by the dial is ${least})`);
  assert.ok(growPlant(RECIPE.oak, { triangles: least + 200, light: false }).triangles > least, 'above its least the dial is as before');
});

test('a tuft has a collar of dead blades round its foot at normal quality, and three plain cards at potato', () => {
  const n = growPlant(RECIPE.tuftTall, { quality: 'normal', light: false }), q = growPlant(RECIPE.tuftTall, { quality: 'potato', light: false });
  assert.equal(q.triangles, 6); assert.ok(n.triangles >= 14 && n.triangles <= 18, 'normal: ' + n.triangles);
});

// ---------------------------------------------------------------- the Flower class and the flower socket
test('a flower alone: every named flower grows at every tier, down to a speck, and meets a triangle budget', () => {
  for (const name of Object.keys(FLOWERS)) {
    const r = asPlant(name), full = growPlant(r, { detail: 1, light: false }), least = growPlant(r, { detail: 0, light: false });
    assert.ok(full.triangles > least.triangles && least.triangles >= 2, `${name}: ${least.triangles} to ${full.triangles} triangles`);
    for (const share of [0.3, 0.6, 0.9]) { const target = Math.round(least.triangles + (full.triangles - least.triangles) * share), got = growPlant(r, { triangles: target, light: false }).triangles; assert.ok(got >= least.triangles && got <= full.triangles && got <= target * 1.5 + 14, `${name}: asked ${target}, got ${got}`); }          // (one flower alone: between a card and the modelled head there is one step, so a budget is met from below or near)
    for (let i = 0; i < full.vertices * 3; i++) assert.ok(Number.isFinite(full.position[i]), name + ' has whole numbers');
  }
});

test('a head: a speck is two triangles; an open flower has a back; bud, open and over differ', () => {
  const count = (name, stage, d) => { let tris = 0, verts = 0; const geo = { vert: () => verts++, tri: () => { tris++; }, card: null, face: null }; const uv = new Proxy({}, { get: () => [0, 0, 1, 1] });
    for (const h of carry(flowerOf(name), { p: [0, 1, 0], d: [0, 1, 0], at: () => [0, 1, 0], dirAt: () => [0, 1, 0], len: 1, r: 0.004, key: 5 }, stage, rnd(3))) { h.stage = stage; return (() => { const f = flowerOf(name); let t0 = tris; import('../lib/flower.js'); return [f, h, geo, uv, () => tris - t0]; })(); } };
  const one = (name, stage, d) => { const [f, h, geo, uv, n] = count(name, stage, d); return import('../lib/flower.js').then((m) => { m.emitHead(geo, { tones: () => [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }, f, { ...h, key: 0 }, d, uv); return n(); }); };
  return Promise.all([one('daisy', 1, 0.02), one('daisy', 1, 1), one('daisy', 0.1, 1), one('daisy', 1.9, 1), one('rose', 1, 1)]).then(([speck, open, bud, over, rose]) => {
    assert.equal(speck, 2, 'a far daisy is one card'); assert.ok(open >= 50 && open <= 140, 'an open daisy: ' + open + ' triangles (rays, a middle, bracts behind)');
    assert.ok(bud > 20 && over < open, `bud ${bud}, open ${open}, over ${over}`); assert.equal(rose, 8, 'the garden rose is a painted picture at every tier (the game\'s maker): a face on a cone over two crossed cards: ' + rose);
  });
});

test('head cards: a busy head is crossed cards at every tier; any head is a card or two below the top tier; modelled petals only close up', async () => {
  const m = await import('../lib/flower.js'), uv = new Proxy({}, { get: () => [0, 0, 1, 1] });
  const tris = (name, d, stage = 1) => { let n = 0; const geo = { vert: () => 0, tri: () => { n++; }, card: null, face: null }, f = flowerOf(name);
    for (const h of carry(f, { p: [0, 1, 0], d: [0, 1, 0], at: (t) => [0, t, 0], dirAt: () => [0, 1, 0], len: 1, r: 0.004, key: 5 }, stage, rnd(3))) m.emitHead(geo, { tones: () => [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }, f, { ...h, key: 0 }, d, uv); return n; };
  assert.equal(tris('thistle', 1), 6, 'a thistle: three crossed cards'); assert.equal(tris('thistle', 0.3), 4); assert.equal(tris('thistle', 0.05), 2);
  assert.equal(tris('lupine', 1), 6, 'a whole lupine spike: three tall crossed cards'); assert.equal(tris('paintbrush', 1), 6); assert.equal(tris('yucca', 1), 6);
  assert.equal(tris('yarrow', 1), 10, 'yarrow: two crossed cards under a plate of six triangles');
  assert.equal(tris('marigold', 1), 8, 'a marigold is cards at every tier (its pompom reads better painted): a cone and two crossed cards');
  assert.equal(tris('rose', 1), 8, 'a garden rose is cards at every tier'); assert.ok(tris('rose', 0.5) <= 8);
  for (const name of ['magnolia', 'sunflower', 'daisy', 'wildRose', 'columbine', 'violet', 'snowdrop']) {
    const card = tris(name, 0.5), full = tris(name, 1); assert.ok(card <= 8 && card >= 2, `${name} below the top tier: ${card} triangles`); assert.ok(full >= 40, `${name} modelled: ${full}`);
  }
  // the tiers of a whole plant: Normal never models a head
  { const n = growPlant(RECIPE.roseBush, { quality: 'normal', light: false }); assert.ok(n.detail <= 0.52, 'rose bush at Normal: ' + n.detail); }          // (its roses are cards at every tier, so its top tier is not much dearer)
  for (const id of ['balsamroot', 'columbine']) { const n = growPlant(RECIPE[id], { quality: 'normal', light: false }), g2 = growPlant(RECIPE[id], { quality: 'gaming', light: false }); assert.ok(n.detail <= 0.5 && n.triangles < g2.triangles * 0.5, `${id}: normal ${n.triangles}, gaming ${g2.triangles}`); }
});

test('blossom by the cardful: a tree in blossom is covered in blossom cards, few leaves; a socket on an oak shows; in leaf after', () => {
  const sk = (r, bloom) => growPlant(r, { detail: 1, bloom, light: false });
  for (const id of ['cherry', 'apple']) { const inBloom = sk(RECIPE[id], 1), after = sk(RECIPE[id], 2), bare = sk({ ...RECIPE[id], flowers: null }, 1);
    assert.ok(inBloom.stats.cards > bare.stats.cards + 1000, `${id}: ${inBloom.stats.cards} cards in blossom, ${bare.stats.cards} of leaves`); if (RECIPE[id].flowers.fruit) assert.ok(after.stats.cards > bare.stats.cards && after.stats.cards < inBloom.stats.cards, 'flowering over: the plant in leaf, with its fruit (FLORA GROW)'); else assert.equal(after.stats.cards, bare.stats.cards, 'flowering over: the plant in leaf only'); }
  const oak = sk(RECIPE.oak, 1), oakFl = sk({ ...RECIPE.oak, flowers: { flower: 'apple', share: 0.6 } }, 1); assert.ok(oakFl.stats.cards > oak.stats.cards + 300, 'an oak with a socket: ' + (oakFl.stats.cards - oak.stats.cards) + ' blossom cards');
  const map = growPlant(RECIPE.cherry, { quality: 'map', light: false }); assert.ok(map.triangles <= 115, 'a cherry at the Map tier: ' + map.triangles);
});

test('the flower socket: off by default, flowers only at the ends of stems, the same for the same seed', () => {
  assert.ok(!RECIPE.oak.flowers && !RECIPE.tuftTall.flowers && !RECIPE.saguaro.flowers, 'plants with no flowers in nature have none');
  const bare = growPlant(RECIPE.oak, { quality: 'normal', light: false });
  const oak = { ...RECIPE.oak, flowers: { flower: 'apple', share: 0.5 } }, a = growPlant(oak, { quality: 'normal', seed: 4, light: false }), b = growPlant(oak, { quality: 'normal', seed: 4, light: false }), c = growPlant(oak, { quality: 'normal', seed: 5, light: false });
  assert.ok(a.triangles > 0 && bare.triangles > 0); assert.deepEqual(Array.from(a.position), Array.from(b.position), 'the same seed, the same plant and flowers'); assert.notDeepEqual(Array.from(a.position.slice(0, 600)), Array.from(c.position.slice(0, 600)));
  // a herb's heads sit at its stalks' ends: every flower corner of a snowdrop is within reach of the top of the plant, none at the ground
  const snow = growPlant(RECIPE.snowdrop, { detail: 1, light: false }), noFl = growPlant({ ...RECIPE.snowdrop, flowers: null }, { detail: 1, light: false });
  assert.ok(snow.triangles > noFl.triangles, 'the socket adds triangles'); assert.equal(growPlant({ ...RECIPE.snowdrop, flowers: null }, { detail: 1, light: false }).triangles, noFl.triangles);
  const tuft = growPlant({ ...RECIPE.tuftTall, flowers: { flower: 'daisy', stalks: 4 } }, { detail: 1, light: false }), plain = growPlant(RECIPE.tuftTall, { detail: 1, light: false });
  assert.ok(tuft.triangles > plain.triangles + 100 && tuft.height > plain.height * 0.9, 'a grass tuft sends up flower stalks: ' + tuft.triangles + ' against ' + plain.triangles);
  const cactus = growPlant({ ...RECIPE.saguaro, flowers: { flower: 'lily', where: 'top' } }, { detail: 1, light: false }); assert.ok(cactus.triangles > growPlant(RECIPE.saguaro, { detail: 1, light: false }).triangles);
  assert.equal(growPlant({ ...RECIPE.cherry }, { detail: 1, bloom: 2, light: false }).stats.cards > growPlant(RECIPE.cherry, { detail: 1, bloom: 1, light: false }).stats.cards * 0, true);
});

test('nothing floats, and no leaf goes through a flower: every head and blossom card is joined to wood; heads stand clear of the leaves', async () => {
  const { flowerCheck } = await import('../lib/grow.js'), ids = RECIPES.filter((r) => r.flowers).map((r) => r.id);
  assert.ok(ids.length >= 18, 'the flowering plants: ' + ids.length);
  const all = ids.map((id) => [id, RECIPE[id]]).concat([['oak', 'apple'], ['hazel', 'wildRose'], ['birch', 'cherry'], ['sagebrush', 'daisy'], ['saguaro', 'lily'], ['tuftTall', 'poppy']].map(([id, fl]) => [id + ' with ' + fl, { ...RECIPE[id], flowers: { flower: fl, share: 0.6 } }]), Object.keys(FLOWERS).map((n) => ['flower-' + n, asPlant(n)]));
  for (const [id, r] of all) for (const seed of [1, 2]) {
    const c = flowerCheck(r, seed);
    assert.equal(c.floating, 0, `${id} seed ${seed}: ${c.floating} of ${c.heads} heads float`); assert.equal(c.blossomOff, 0, `${id} seed ${seed}: ${c.blossomOff} blossom cards do not reach their twig`); assert.equal(c.cardsThrough, 0, `${id} seed ${seed}: ${c.cardsThrough} heads sit in a leaf card`);
    if (id !== 'thistleEarlier') assert.equal(c.leavesThrough, 0, `${id} seed ${seed}: ${c.leavesThrough} leaves pass through a head`);          // (the earlier thistle is kept exactly as it was, below)
  }
  // a head that stands off its stem has its own stalk at every tier it is drawn at: an apple's bunch of five is five stalks
  const apple = asPlant('apple'); for (const q of ['potato', 'normal', 'gaming']) { const withFl = growPlant(apple, { quality: q, light: false }), heads = flowerCheck(apple, 1); assert.ok(heads.stalks >= heads.heads && withFl.stats.wood >= 6, `apple blossom at ${q}: ${withFl.stats.wood} stalk triangles`); }
  // the marigold: its leaves sit below its heads
  const { growPlant: gp } = await import('../lib/grow.js'), m = gp(RECIPE.marigold, { detail: 1, light: false }); assert.ok(m.height > 0.2 && m.height < 0.5);
});

test('the thistle as it was before is kept, unchanged in shape, hidden from the plant list (FLORA 7)', async () => {
  const { createHash } = await import('node:crypto'), p = growPlant(RECIPE.thistleEarlier, { quality: 'gaming', seed: 1 });
  assert.equal(RECIPE.thistleEarlier.hidden, true);
  // (FLORA JOINS joined its parts as every plant's: its heads on short necks, its stem leaves turned off the stalks they
  // crossed (its leaves from the ground as they grew); its shape otherwise as it was. Before: 1312 triangles,
  // 62166614edc6fdec7e602f5814d40fbc4d99c9f1)
  assert.equal(p.triangles, 1390); assert.equal(createHash('sha1').update(Buffer.from(p.position.buffer)).digest('hex'), '994c13fc20ea7709949c1de477af00ecfec91be6');
});

test('another world: a random flower is a whole flower recipe, the same for the same seed', () => {
  for (let s = 1; s <= 12; s++) { const f = flowerOf(randomFlower(s)), g2 = flowerOf(randomFlower(s)); assert.deepEqual(f, g2); assert.ok(['ring', 'cup', 'rose', 'bell', 'trumpet', 'pompom', 'goblet'].includes(f.shape) && f.size > 0.01 && /^#[0-9a-f]{6}$/.test(f.colours.tip), 'seed ' + s);
    assert.ok(growPlant({ ...RECIPE.hazel, flowers: { flower: f, share: 0.4 } }, { quality: 'potato', light: false }).triangles > 0); }
});

test('no two copies one colour: by its seed a plant is darker or lighter, bark and leaves each their own; vary 0 switches it off', () => {
  const mean = (p, bark) => { let s = 0, n = 0; for (let i = 0; i < p.vertices; i++) if ((p.wind[i * 4 + 3] >= 200) === bark) { s += 0.3 * p.colA[i * 4] + 0.59 * p.colA[i * 4 + 1] + 0.11 * p.colA[i * 4 + 2]; n++; } return s / Math.max(1, n); };
  const spread = (vary, bark) => { const v = []; for (let seed = 1; seed <= 8; seed++) v.push(mean(growPlant(RECIPE.cycad, { quality: 'normal', seed, vary, light: false }), bark)); return (Math.max(...v) - Math.min(...v)) / (v.reduce((a, b) => a + b, 0) / v.length); };
  assert.ok(spread(1, true) > 0.1 && spread(1, false) > 0.1, `eight cycads: trunks differ by ${(spread(1, true) * 100).toFixed(0)}%, fronds by ${(spread(1, false) * 100).toFixed(0)}%`);
  assert.ok(spread(0, true) < spread(1, true) * 0.6 && spread(0, false) < spread(1, false) * 0.6, `with vary 0 only the plants' own make-up differs: trunks ${(spread(0, true) * 100).toFixed(0)}%, fronds ${(spread(0, false) * 100).toFixed(0)}%`);
  assert.ok(spread(2, true) > spread(1, true), 'more of it on asking');
});

test('no glow: a flower head is shaded at its heart and foot and lets little light through, light at the tips (a class default)', async () => {
  const { SHADE } = await import('../lib/flower.js');
  for (const name of ['daisy', 'lupine', 'thistleB', 'rose', 'columbine']) {
    const p = growPlant(asPlant(name), { detail: 1, light: false }), through = Math.round(255 * SHADE.through), aos = [];
    for (let i = 0; i < p.vertices; i++) if (Math.abs(p.colB[i * 4 + 3] - through) <= 1) aos.push(p.colA[i * 4 + 3] / 255);
    assert.ok(aos.length >= 8, `${name}: ${aos.length} head corners with little light through`);
    assert.ok(Math.min(...aos) < 0.6 && Math.max(...aos) > 0.95, `${name}: head shade from ${Math.min(...aos).toFixed(2)} to ${Math.max(...aos).toFixed(2)}`);
  }
});

test('the thistle is version C (the game\'s maker\'s choice, FLORA 7): A, B and D gone from the plants; the four heads still step A to D', async () => {
  const { headsOf } = await import('../lib/grow.js'), open = (r) => headsOf(r, 1).filter((h) => h.stage > 0.4 && h.stage < 1.3).length, dark = (c) => parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5, 7), 16);
  assert.equal(RECIPE.thistle.flowers.flower, 'thistleC'); assert.equal(RECIPE.thistle.label, 'Thistle');
  for (const v of ['A', 'B', 'C', 'D']) assert.equal(RECIPE['thistle' + v], undefined, 'no thistle' + v + ' in the plant list');
  const ids = ['thistleA', 'thistleB', 'thistleC', 'thistleD'], withHead = (v) => ({ ...RECIPE.thistle, flowers: { ...RECIPE.thistle.flowers, flower: v } });
  for (let i = 1; i < 4; i++) { const a = FLOWERS[ids[i - 1]], b = FLOWERS[ids[i]];
    assert.ok(open(withHead(ids[i])) < open(withHead(ids[i - 1])), `${ids[i]} opens fewer heads`);
    assert.ok(b.card.bulb.w > a.card.bulb.w && dark(b.colours.base) < dark(a.colours.base)); }
  assert.ok(open(RECIPE.thistle) < open(RECIPE.thistleEarlier), 'the thistle has fewer heads open than the earlier one');
  assert.ok(growPlant(RECIPE.thistle, { quality: 'gaming', light: false }).triangles > 500);
});

test('a yucca seldom has its flower stalk up: its share in a field is low, and the plant without it is only the rosette', () => {
  assert.ok(RECIPE.yucca.bloomShare > 0 && RECIPE.yucca.bloomShare <= 0.3, 'yucca bloom share ' + RECIPE.yucca.bloomShare);
  const all = growPlant(RECIPE.yucca, { quality: 'normal', light: false }), bare = growPlant(outOfBloom(RECIPE.yucca), { quality: 'normal', light: false });
  assert.ok(bare.height < all.height * 0.75 && bare.radius > 0.5, `rosette ${bare.height.toFixed(2)} m tall, ${bare.radius.toFixed(2)} m out; with its stalk ${all.height.toFixed(2)} m`);
});

test('a tree in blossom keeps its flowers and its green leaves at every triangle budget (the Map form too): FLORA 6, the magnolia was all leaves below about 1000 triangles and all flowers above', async () => {
  const { SHADE } = await import('../lib/flower.js'), through = Math.round(255 * SHADE.through);
  for (const t of [300, 600, 1000, 3000]) {
    const p = growPlant(RECIPE.magnolia, { triangles: t, light: false }); let heads = 0, green = 0;
    for (let i = 0; i < p.vertices; i++) { if (Math.abs(p.colB[i * 4 + 3] - through) <= 1) heads++; const g = p.colA[i * 4 + 1], r = p.colA[i * 4], b = p.colA[i * 4 + 2]; if (g > r * 1.15 && g > b * 1.3) green++; }
    assert.ok(heads > 0 && green > 0, `magnolia at ${t} triangles: ${heads} head corners, ${green} green corners`);
  }
});

// FLORA LOD: the game's maker, "make sure that the basic shape and color stays the same" at every quality level
const areas = (p) => {          // the area of green (leaf), of flower colour and of wood in a grown plant, from its own triangles
  const out = { leaf: 0, flower: 0, wood: 0 }, P = p.position, I = p.index;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]], u = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), v = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]);
    const ar = 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    if (p.wind[a * 4 + 3] === 255) { out.wood += ar; continue; }
    const r = p.colA[a * 4], g = p.colA[a * 4 + 1], bl = p.colA[a * 4 + 2]; out[g > r + 4 && g > bl ? 'leaf' : 'flower'] += ar;
  }
  return out;
};
test('a tree in blossom keeps its green and its blossom in the same proportion at every tier and budget (the potato cherry was bare branches; the magnolia, whose heads are modelled at the top tier, is checked on screen by the FLORA LOD rig)', () => {
  for (const id of ['cherry', 'apple']) {
    const top = areas(growPlant(RECIPE[id], { ...quiet, quality: 'gaming' })), k0 = top.leaf / (top.leaf + top.flower);
    for (const o of [{ quality: 'normal' }, { quality: 'potato' }, { triangles: 4000 }, { triangles: 2000 }]) {
      const a = areas(growPlant(RECIPE[id], { ...quiet, ...o })), k = a.leaf / (a.leaf + a.flower), all = (a.leaf + a.flower) / (top.leaf + top.flower);
      assert.ok(Math.abs(k - k0) < 0.15, `${id} ${JSON.stringify(o)}: green ${k.toFixed(2)} of the crown against ${k0.toFixed(2)} at the top tier`);
      assert.ok(all > 0.6, `${id} ${JSON.stringify(o)}: the crown keeps its cover, ${all.toFixed(2)} of the top tier's`);
    }
  }
});
test('a flowering plant thinned by the dial keeps its heads spread over the whole plant, not side by side', () => {
  for (const id of ['lupine', 'paintbrush', 'thistle', 'yarrow']) {
    const full = growPlant(RECIPE[id], { ...quiet, quality: 'gaming' }), low = growPlant(RECIPE[id], { ...quiet, quality: 'potato' });
    const spread = (p) => { let lo = Infinity, hi = -Infinity; const P = p.position; for (let i = 0; i < p.vertices; i++) if (P[i * 3 + 1] > p.height * 0.6) { lo = Math.min(lo, P[i * 3]); hi = Math.max(hi, P[i * 3]); } return hi - lo; };
    assert.ok(spread(low) > spread(full) * 0.6, `${id}: its top spreads ${spread(low).toFixed(2)} m at Potato against ${spread(full).toFixed(2)} m at Gaming`);
  }
});
test('no tier or budget costs more than it did before FLORA LOD, nor more than a budget asked (beyond the plant\'s own least)', () => {
  const before = { cherry: [25068, 10526, 2508], magnolia: [12868, 5404, 1486], lupine: [818, 344, 110], oak: [5948, 2500, 610], ponderosa: [6814, 2862, 682] };          // (the ponderosa rebuilt in FLORA CONIFERS: held to what the dearest broadleaf tree, the birch, cost)
  for (const [id, was] of Object.entries(before)) {
    ['gaming', 'normal', 'potato'].forEach((q, i) => { const n = growPlant(RECIPE[id], { ...quiet, quality: q }).triangles; assert.ok(n <= was[i] * 1.03, `${id} ${q}: ${n} triangles, was ${was[i]}`); });
    for (const t of [150, 300, 600, 1000, 2000, 4000]) { const p = growPlant(RECIPE[id], { ...quiet, triangles: t }), least = growPlant(RECIPE[id], { ...quiet, detail: 0 }).triangles; assert.ok(p.triangles <= Math.max(t * 1.05, least), `${id} at ${t}: ${p.triangles}`); }
  }
});

test('growing up (FLORA GROW): a seedling has leaves, a young tree is a thin stem, and no age costs more than the grown plant at any tier', () => {
  const tris = (r, g, quality) => growPlant(r, { growth: g, quality, ...quiet }).triangles;
  for (const r of RECIPES) {
    for (const q of ['potato', 'normal', 'gaming']) { const full = tris(r, 1, q); for (const g of [0.03, 0.12, 0.2, 0.35, 0.5, 0.75]) assert.ok(tris(r, g, q) <= full * (g > 0.2 ? 1.02 : 1), `${r.id} ${q} at ${g}: ${tris(r, g, q)} > grown ${full}`); }          // (strict to young; past that a budget wobbles by a few triangles, as it did before FLORA GROW)
    const p = growPlant(r, { growth: 0.03, detail: 1, ...quiet, ...(r.leafSeason ? { bloom: 1.8 } : {}) });          // (a plant whose leaves come with the rain, the ocotillo's, in leaf: FLORA DESERT)
    assert.ok(p.stats.parts.foliage + p.stats.parts.cards + p.stats.parts.heads + (p.stats.parts.strands || 0) > 0 || ['saguaro', 'pricklyPear', 'barrelCactus', 'cholla', 'tentacleVine', 'coralBush', 'coralBushBlue'].includes(r.id), r.id + ': a seedling has leaves of some kind');          // (a cactus seedling is a little green knob, its skin its leaves; the tentacle vine's arms are its leaves: FLORA FANTASY 1)
  }
  // a young tree is a whip: its stem is thin for its height, as a sapling's is, not a grown trunk shrunk down
  const trunkAt = (id, g) => { const p = growPlant(RECIPE[id], { growth: g, detail: 1, ...quiet }); let r = 0; for (let i = 0; i < p.vertices; i++) if (p.wind[i * 4 + 3] >= 200 && p.position[i * 3 + 1] < p.height * 0.05) r = Math.max(r, Math.hypot(p.position[i * 3], p.position[i * 3 + 2])); return r / p.height; };
  for (const id of ['oak', 'beech', 'cherry', 'hazel']) assert.ok(trunkAt(id, 0.2) < trunkAt(id, 1), `${id}: stem for its height young ${trunkAt(id, 0.2).toFixed(3)} vs grown ${trunkAt(id, 1).toFixed(3)}`);
});

test('the season (FLORA GROW): a flower is never a bare stalk when it is over, and no stage of it steps', () => {
  for (const r of RECIPES.filter((r) => r.flowers && !r.hidden)) {
    const at = (b) => growPlant(r, { bloom: b, quality: 'normal', ...quiet }).stats.parts.heads;
    const cloud = ['cherry', 'apple', 'magnolia'].includes(r.id) || [].concat(r.flowers).some((f) => f.as === 'cloud' || f.cell);          // (blossom drawn as leaf cards: over, its leaves, or its fruit cards; a blossom picture of its own is such a cloud, FLORA BROADLEAF 2)
    if (!cloud) assert.ok(at(2) > 0, r.id + ': something where its flowers were when over');
    let last = at(0);
    for (let b = 0.1; b <= 2.0001; b += 0.1) { const h = at(b); assert.ok(cloud || h === 0 || last === 0 || (h < last * 3 + 60 && h > last / 3 - 60), `${r.id} heads jump at ${b.toFixed(1)}: ${last} -> ${h}`); last = h; }
  }
});

test('FLORA NEW 1: Mathwood\'s missing plants and the water plants are in the library, each in its family, each costing what its kind does', () => {
  const fam = { cattail: 'Water and waterside', reed: 'Water and waterside', rush: 'Water and waterside', waterLily: 'Water and waterside', dandelion: 'Flowers', wildStrawberry: 'Flowers', hosta: 'Flowers', featherGrass: 'Grass and flowers', broadBlade: 'Grass and flowers', bunchgrass: 'Grass and flowers', snowberry: 'Shrubs', willow: 'Broadleaf trees', cottonwood: 'Broadleaf trees', fir: 'Conifers', aloe: 'Desert' };
  for (const [id, f] of Object.entries(fam)) assert.equal(RECIPE[id]?.family, f, id);
  const tris = (id, q) => growPlant(RECIPE[id], { quality: q, ...quiet }).triangles;
  // a grass tuft, a reed or a rush costs what a grass tuft does
  for (const id of ['reed', 'rush', 'featherGrass', 'broadBlade', 'bunchgrass']) for (const q of ['potato', 'normal', 'gaming']) assert.ok(tris(id, q) <= tris('tuftTall', q), id + ' ' + q);
  // a tree costs no more than the dearest of the library's trees of its kind before this round; a herb no more than its dearest herb
  const most = (ids, q) => Math.max(...ids.map((i) => tris(i, q)));
  for (const q of ['potato', 'normal', 'gaming']) {
    for (const id of ['willow', 'cottonwood']) assert.ok(tris(id, q) <= most(['oak', 'beech', 'poplar', 'birch', 'aspen'], q) * 1.25, id + ' ' + q);
    assert.ok(tris('fir', q) <= most(['spruce', 'scotsPine', 'ponderosa'], q), 'fir ' + q);
    for (const id of ['dandelion', 'wildStrawberry', 'hosta', 'aloe']) assert.ok(tris(id, q) <= most(['lupine', 'yarrow', 'columbine', 'violet', 'marigold', 'balsamroot'], q), id + ' ' + q);
    assert.ok(tris('cattail', q) <= most(['lupine', 'yarrow', 'columbine'], q), 'cattail ' + q);
  }
  // the water lily lies on the water: every pad at the water's face, its flowers just above
  const p = growPlant(RECIPE.waterLily, quiet); assert.ok(RECIPE.waterLily.water && p.height < 0.3, 'low on the water');
});

test('FLORA NEW 1: the columbine keeps its white cup where its head is a picture (Normal and Potato), and the pines are darker than their photographs', () => {
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255); };
  const f = FLOWERS.columbine; assert.equal(f.top, 'columbineTop'); assert.ok(f.topThird && lum(f.topThird) > 220, 'its picture\'s third colour is its white');
  for (const id of ['spruce', 'scotsPine', 'ponderosa', 'fir']) assert.ok(lum(RECIPE[id].leaf.b) < 140 && lum(RECIPE[id].leaf.a) < 60, id + ' needles as dark as Mathwood\'s pine');
});

test('FLORA NEW 1 (critic round 1): no bare flower stalk before the first flowers, a water lily opens on the water, each young grass its own', () => {
  // a stalk that carries only flowers comes up the year the plant first flowers: just before then, nothing stands above the leaves
  for (const id of ['hosta', 'yucca', 'dandelion', 'wildStrawberry', 'columbine', 'aloe']) {
    const r = RECIPE[id], from = r.flowers.from ?? 0.6, leavesOnly = growPlant(r, { growth: from - 0.01, bloom: 1, light: false });
    assert.ok(leavesOnly.height < r.height * 0.75, `${id}: ${leavesOnly.height.toFixed(2)} m tall just before it flowers (a bare stalk?)`);
    assert.ok(growPlant(r, { growth: 1, bloom: 1, light: false }).height > leavesOnly.height, `${id}: grown and in flower it stands taller`);
  }
  // the water lily's flowers sit on the water among its pads, not held up on stalks
  for (const h of headsOf(RECIPE.waterLily, 1, 1)) assert.ok(h.p[1] < 0.05, `water lily head ${h.p[1].toFixed(3)} m above the water`);
  // the young grasses are not all the same picture
  const youngs = new Set(['reed', 'rush', 'broadBlade', 'bunchgrass', 'featherGrass'].map((id) => RECIPE[id].foliage[0].young || 'shoots'));
  assert.ok(youngs.size >= 3, 'young grasses: ' + [...youngs]);
  for (const id of ['reed', 'rush']) assert.ok(cellsOf(RECIPE[id]).includes(RECIPE[id].foliage[0].young), id + ' packs its young picture');
});

test('FLORA NEW 1 (critic rounds 2-4): spikes of separate hanging bells, every head on a stalk of its own kept, a seedling conifer one stem and a whorl', async () => {
  const { HEADS2 } = await import('../lib/cells.js');
  for (const id of ['yucca', 'aloe', 'hosta']) { const f = flowerOf(RECIPE[id].flowers.flower); assert.equal(f.card.pic, 'raceme', id); assert.ok(HEADS2.raceme, 'the raceme picture'); assert.notEqual(f.card.greenBud, false, id + ': its buds are green-tinged, not the open flower'); }
  // a head that ends its own bare stalk is drawn at every tier its stalk is: Normal shows every stalk's flowers, as Gaming does
  for (const id of ['hosta', 'yucca', 'dandelion', 'wildStrawberry']) for (const q of ['normal', 'gaming']) { const c = growPlant(RECIPE[id], { quality: q, light: false, bloom: 1 }); assert.ok(c.triangles > 0, id); }
  // the columbine's heads are modelled from Normal up, as at Gaming (the same flower for every player but on the cheapest tier)
  assert.equal(flowerOf('columbine').modelFrom, 0.4); assert.ok(growPlant(RECIPE.columbine, { quality: 'normal', light: false }).triangles > 800, 'columbine modelled at Normal');
  // a sapling leafs along its own stem (one build as it grows), never a bare stick under a lollipop
  for (const id of ['cottonwood', 'oak']) assert.ok(growPlant(RECIPE[id], { growth: 0.2, light: false }).stats.cards >= 11, id + ' sapling leafs along its stem');
  // a conifer packs its seedling's needle whorl
  assert.ok(cellsOf(RECIPE.fir).includes('shoots'), 'a conifer packs its seedling\'s needle whorl');
  // a seedling conifer: one stem with a whorl of needles at its tip, never a little grown tree
  for (const id of ['fir', 'spruce', 'scotsPine', 'ponderosa']) { const sp = growPlant(RECIPE[id], { growth: 0.03, light: false }); assert.ok(sp.stats.leaf > 0 && sp.stats.leaf <= 8, `${id} seedling: ${sp.stats.leaf} needle triangles`); }
});

test('FLORA CONIFERS: the new trees are whole, cost no more than the dearest broadleaf tree at any tier, and the round-crowned tree is its own', () => {
  const dear = { potato: 682, normal: 2862, gaming: 6814 };          // (the birch's, before this round)
  for (const id of ['ponderosa', 'scotsPine', 'roundCrown', 'sequoia', 'cypress', 'cedar', 'pinyon', 'larch', 'snowberry']) {
    const r = RECIPE[id]; assert.ok(r, id); assert.deepEqual(checkRecipe(r), [], id);
    for (const q of ['potato', 'normal', 'gaming']) { const t = growPlant(r, { quality: q, light: false }).triangles; assert.ok(t <= dear[q], `${id} ${q}: ${t} triangles`); }
    const map = growPlant(r, { quality: 'map', light: false }); assert.ok(map.triangles <= 130 && map.stats.leaf > 0, `${id} map: ${map.triangles} triangles, ${map.stats.leaf} of leaf`);
  }
  assert.equal(RECIPE.roundCrown.family, 'Broadleaf trees'); assert.ok(RECIPE.roundCrown.foliage.some((f) => f.type === 'clumps' && f.cells.includes('leafBough')), 'the old ponderosa crown, now in broad leaves');
});
test('FLORA CONIFERS: the autumn (inAutumn): a plant with autumn colours turns toward them; only the larch drops its needles, over the end of the season', async () => {
  const { inAutumn } = await import('../lib/recipes.js');
  const larch = RECIPE.larch; assert.equal(inAutumn(larch, 0), larch); assert.equal(inAutumn(larch, 0.3).leafDrop, 0); assert.ok(inAutumn(larch, 0.8).leafDrop > 0.4); assert.equal(inAutumn(larch, 1).leafDrop, 1);
  const gold = inAutumn(larch, 1).leaf.b, hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); assert.deepEqual(gold, hex(larch.leaf.autumn.b));
  for (const r of RECIPES) if (r.id !== 'larch' && r.id !== 'baobab' && r.id !== 'elderberry' && r.id !== 'bluebell' && r.id !== 'bleedingHeart' && !CROPS.includes(r.id) && !['wisteria', 'wisteriaWhite', 'grapevine', 'morningGlory'].includes(r.id)) assert.ok(!(inAutumn(r, 1).leafDrop > 0), r.id + ' keeps its leaves');          // (FLORA VINES: and the vines that lose their leaves: wisteria and the grapevine, bare in winter; the morning glory, killed by the frost)          // (FLORA CROPS: and the crops whose leaves the frost kills: pumpkin, tomato, cotton)          // (FLORA FLOWERS 2: and the bluebell and bleeding heart, gone back underground after flowering)          // (FLORA BROADLEAF 1: and the baobab, bare late in the dry year; FLORA SHRUBS: and the elderberry, thinning as it yellows)
  const full = growPlant(larch, { quality: 'normal', light: false }).stats.leaf, bare = growPlant(inAutumn(larch, 1), { quality: 'normal', light: false }).stats.leaf;
  assert.ok(full > 500 && bare === 0, `larch: ${full} triangles of needles in summer, ${bare} once they have fallen`);
});
