// FLORA NEAR 3: a far tree's picture framed to the tree as each view sees it (not to the ball round it) and baked with
// its leaves as see-through as on screen; the weeping willow's Potato form without the twigs that left a strand hanging
// apart; the Japanese maples' Potato clumps only on wood; the baobab's Potato form as full as its Normal one.
//   nice -n 10 node --test labs/flora/tests/near3.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { growPlant, joinCheck, strandCheck, drawnWood } from '../lib/grow.js';
import { RECIPE } from '../lib/recipes.js';

const SRC = readFileSync(fileURLToPath(new URL('../lib/flora.js', import.meta.url)), 'utf8');
// flora.js with a stand-in for three.js, as far.test.mjs loads it
async function library() {
  const lib = new URL('../lib/', import.meta.url).href, dir = mkdtempSync(join(tmpdir(), 'flora-near3-')), file = join(dir, 'flora.mjs');
  const body = SRC.replace("import * as THREE from 'three';", 'const __any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : __any()), apply: () => __any(), construct: () => __any() }); const THREE = __any();').replace(/from '\.\/([a-z]+\.js)\?v=\d+'/g, (_, f) => `from '${lib}${f}'`);
  writeFileSync(file, body);
  try { return await import(pathToFileURL(file).href); } finally { setTimeout(() => rmSync(dir, { recursive: true, force: true }), 2000); }
}
const geoOf = (p, fx) => ({ userData: fx ? { fx: {} } : {}, attributes: { position: { array: p.position }, aCard: { array: p.card }, aFace: { array: p.face } } });
const same = (a, b) => a.triangles === b.triangles && a.position.length === b.position.length && a.position.every((x, i) => x === b.position[i]) && a.colA.every((x, i) => x === b.colA[i]);

test('each view of a picture is framed to the tree as that view sees it: the willow fills its squares, and every part of it is inside', async () => {
  const { pictureBox } = await library();
  for (const [id, q] of [['willow', 'potato'], ['willow', 'normal'], ['oak', 'potato'], ['spruce', 'potato'], ['palm', 'normal']]) {
    const p = growPlant(RECIPE[id], { quality: q, seed: 3 }), R = Math.hypot(p.radius, p.height / 2) * 1.03, cy = p.height / 2, b = pictureBox(geoOf(p), R, cy);
    assert.equal(b.H.length, 9); assert.ok(b.reach <= R && b.H.every((h) => h <= R + 1e-9), id + ': never bigger than the ball');
    for (let k = 0; k <= 8; k++) {          // (each height of view, eight ways round: every corner, as grown, inside its frame)
      const e = k * Math.PI / 16;
      for (let a = 0; a < 8; a++) {
        const az = a * Math.PI / 4, d = [Math.cos(e) * Math.sin(az), Math.sin(e), Math.cos(e) * Math.cos(az)], x = [Math.cos(az), 0, -Math.sin(az)], y = [-Math.sin(e) * Math.sin(az), Math.cos(e), -Math.sin(e) * Math.cos(az)];
        for (let v = 0; v < p.position.length / 3; v += 3) {
          const r = [p.position[v * 3], p.position[v * 3 + 1] - cy, p.position[v * 3 + 2]];
          assert.ok(Math.abs(r[0] * x[0] + r[2] * x[2]) <= b.reach + 1e-6, `${id} ${q}: a corner outside the frame across`);
          assert.ok(Math.abs(r[0] * y[0] + r[1] * y[1] + r[2] * y[2]) <= b.H[k] + 1e-6, `${id} ${q}: a corner outside the frame up and down, view ${k}/8 up`);
          void d;
        }
      }
    }
    if (id === 'willow' && q === 'potato') assert.ok(b.H[0] < R * 0.65, `the willow from the side: its picture's height ${b.H[0].toFixed(2)} of the ball's ${R.toFixed(2)} (was all of it)`);
  }
  const p = growPlant(RECIPE.willow, { quality: 'potato', seed: 3 }), R = 11, b = pictureBox(geoOf(p, true), R, 5);
  assert.ok(b.reach === R && b.H.every((h) => h === R), 'a fantasy plant, whose parts may move, keeps the ball');
});

test('the picture is drawn in each view\'s own frame, baked with leaves as see-through as on screen, its edges 1.5', async () => {
  const { FAR } = await library();
  for (const q of ['potato', 'normal', 'gaming']) { assert.equal(FAR[q].edge, 1.5, q); assert.equal(FAR[q].px, 100, q); }
  assert.ok(/FLORA_BAKE_DITHER/.test(SRC) && /far\.dither === false \? \{\} : \{ FLORA_BAKE_DITHER: 1 \}/.test(SRC), 'the bake draws its leaves by coverage unless asked not to');
  assert.ok(/dot\(rel, x\) \/ uBakeBox\.x, dot\(rel, y\) \/ bakeH\(d\.y\)/.test(SRC), 'the bake frames each view to the tree');
  assert.ok(/vec4 tap\(sampler2D t, vec2 cell, float h\)/.test(SRC) && /uBox: \{ value: new THREE\.Vector4\(box\.reach/.test(SRC), 'the picture reads each view in its own frame');
  assert.ok(/'\|hard'/.test(SRC), 'a hard-cut picture is kept apart from a see-through one');
});

test('the weeping willow at Potato: no twig off a limb (each kept only a strand at its tip, out past the curtain); nothing floats; Normal as it was', () => {
  let before = 0;
  for (let seed = 1; seed <= 5; seed++) {
    const subs = (r) => drawnWood(r, { quality: 'potato', seed }).filter((w) => w.tag === 'sub').length;
    assert.ok(subs(RECIPE.willow) <= 3, `seed ${seed}: only the leader's own twigs (${subs(RECIPE.willow)})`);
    before = Math.max(before, subs({ ...RECIPE.willow, tierForms: null }));
    const s = strandCheck(RECIPE.willow, 'potato', seed); assert.equal(s.floating, 0, `seed ${seed}: a strand with no wood drawn`); assert.ok(s.strands >= 100, `seed ${seed}: ${s.strands} strands`);
    const t = growPlant(RECIPE.willow, { quality: 'potato', seed }).triangles; assert.ok(t <= 656, `seed ${seed}: ${t} triangles`);
  }
  assert.ok(before > 3, 'without the change the willow does draw them');
  for (const o of [{ quality: 'normal', seed: 3 }, { quality: 'gaming', seed: 2 }, { quality: 'map', seed: 1 }]) assert.ok(same(growPlant(RECIPE.willow, o), growPlant({ ...RECIPE.willow, tierForms: null }, o)), JSON.stringify(o));
});

test('the Japanese maples at Potato: every clump on drawn wood or touching one that is, seeds 1 to 5; within their triangles', () => {
  for (const id of ['japaneseMaple', 'japaneseMapleGreen']) for (let seed = 1; seed <= 5; seed++) {
    const r = RECIPE[id], c = joinCheck(r, { quality: 'potato', seed, wind: false });
    assert.equal(c.farMasses, 0, `${id} seed ${seed}: a clump held only through two others`); assert.equal(c.hangLoose, 0, `${id} seed ${seed}`); assert.equal(c.overAll, 0, `${id} seed ${seed}: a part off what carries it`);
    const t = growPlant(r, { quality: 'potato', seed }).triangles; assert.ok(t <= 660, `${id} seed ${seed}: ${t} triangles`);
  }
});

test('the baobab at Potato: its small branches drawn, every clump on them, as wide as its Normal form; Normal as it was', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const c = joinCheck(RECIPE.baobab, { quality: 'potato', seed, wind: false });
    assert.equal(c.farMasses + c.hangLoose + c.overAll, 0, `seed ${seed}: a clump off the wood`);
    assert.ok(drawnWood(RECIPE.baobab, { quality: 'potato', seed }).some((w) => w.tag === 'b2'), `seed ${seed}: its small branches drawn`);
    const t = growPlant(RECIPE.baobab, { quality: 'potato', seed }).triangles; assert.ok(t <= 700, `seed ${seed}: ${t} triangles`);
    const g = growPlant(RECIPE.baobab, { quality: 'potato', seed, growth: 0.6 }).triangles; assert.ok(g <= t + 2, `seed ${seed}: a young one costs no more (${g})`);
  }
  for (const o of [{ quality: 'normal', seed: 3 }, { quality: 'gaming', seed: 2 }]) assert.ok(same(growPlant(RECIPE.baobab, o), growPlant({ ...RECIPE.baobab, tierForms: null }, o)), JSON.stringify(o));
});
