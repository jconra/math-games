// FLORA BARK: the bark sheet's two new channels. Blue is the bark's height (furrow 0, ridge top 1), alpha how open it is
// (a furrow's floor dark, 0.5 on the whole), on every strip of the same sheet; red and green keep their meaning. Painted
// without a canvas here (barkStrips + bakeDepth), as the page does before its marks.
//   nice -n 10 node --test labs/flora/tests/bark.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barkStrips, bakeDepth } from '../lib/paint.js';
import { BARKS, BARK_FULL } from '../lib/cells.js';
import { mipChain } from '../lib/mips.js';

const SW = 128, IN = 0.03, USE = 0.94;
const now = barkStrips('real'), stats = bakeDepth(now.rgba, now.heights);
const old = barkStrips('real', { before: true }); bakeDepth(old.rgba, old.heights, { before: true });
const W = now.width, H = now.height, px = (r, x, y) => (y * W + x) * 4;
const of = (si, ch, fn) => { let s = 0, n = 0; for (let y = 0; y < H; y++) for (let x = si * SW + 4; x < si * SW + SW - 4; x++) { s += fn(now.rgba[px(now.rgba, x, y) + ch]); n++; } return s / n; };

test('the sheet is the same size as before, a strip for every bark', () => {
  assert.equal(W, 16 * SW); assert.equal(H, 1024);
  assert.equal(old.width, W); assert.equal(old.height, H);
  for (const b of BARKS) assert.ok(BARK_FULL[b] > 0, b + ' has a size where its relief is full');
});

test('every wooden strip has a height and is open 0.5 on the whole, so it is no darker or lighter overall', () => {
  for (const [si, b] of BARKS.entries()) {
    const st = stats.find((s) => s.name === b);
    assert.ok(st, b + ' has its numbers');
    const open = of(si, 3, (v) => v / 255);
    assert.ok(Math.abs(open - 0.5) < 0.03, `${b} open ${open.toFixed(3)}`);
    if (['oak', 'plates', 'birch', 'fibre', 'rings', 'scales'].includes(b)) {
      let lo = 255, hi = 0; for (let y = 0; y < H; y += 3) for (let x = si * SW + 8; x < si * SW + SW - 8; x += 3) { const v = now.rgba[px(0, x, y) + 2]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      assert.ok(hi - lo > 80, `${b} has relief (${lo}..${hi})`);
    }
  }
});

test('the oak strip: furrows are low and dark-shaded, ridges high and open', () => {
  const si = BARKS.indexOf('oak'); let lowA = 0, lowN = 0, highA = 0, highN = 0;
  for (let y = 0; y < H; y++) for (let x = si * SW + 4; x < si * SW + SW - 4; x++) { const p = px(0, x, y), h = now.rgba[p + 2], a = now.rgba[p + 3]; if (h < 60) { lowA += a; lowN++; } else if (h > 180) { highA += a; highN++; } }
  assert.ok(lowN > 1000 && highN > 1000, 'both furrows and ridges');
  assert.ok(lowA / lowN < highA / highN - 40, `furrows ${(lowA / lowN).toFixed(0)} shut against ridges ${(highA / highN).toFixed(0)}`);
});

test('red and green of every strip but the three repainted ones keep their mean (the picture only squeezed into the read part)', () => {
  for (const [si, b] of BARKS.entries()) {
    if (['oak', 'plates', 'fibre'].includes(b)) continue;
    for (const ch of [0, 1]) {
      let sn = 0, so = 0, n = 0; for (let y = 0; y < H; y++) for (let x = si * SW + 6; x < si * SW + SW - 6; x++) { const p = px(0, x, y) + ch; sn += now.rgba[p]; so += old.rgba[p]; n++; }
      assert.ok(Math.abs(sn - so) / n < 4, `${b} channel ${ch} mean moved ${((sn - so) / n).toFixed(1)}`);
    }
  }
});

test('no seam round the trunk: the read part of each strip runs on from its right edge to its left', () => {
  const x0 = Math.ceil(IN * SW), x1 = Math.floor((IN + USE) * SW) - 1;
  for (const [si, b] of BARKS.entries()) {
    let jump = 0, inner = 0, n = 0;
    for (let y = 0; y < H; y++) {
      const a = now.rgba[px(0, si * SW + x0, y) + 2], z = now.rgba[px(0, si * SW + x1, y) + 2];
      jump += Math.abs(a - z);
      const m = si * SW + SW / 2; inner += Math.abs(now.rgba[px(0, m, y) + 2] - now.rgba[px(0, m + 1, y) + 2]); n++;
    }
    assert.ok(jump / n < Math.max(12, 2.5 * inner / n), `${b} height jumps ${(jump / n).toFixed(1)} at the wrap (inside ${(inner / n).toFixed(1)})`);
  }
});

test('no seam up the trunk: the top row runs on into the bottom row', () => {
  for (const [si, b] of BARKS.entries()) {
    let jump = 0, inner = 0;
    for (let x = si * SW + 4; x < si * SW + SW - 4; x++) { jump += Math.abs(now.rgba[px(0, x, 0) + 2] - now.rgba[px(0, x, H - 1) + 2]); inner += Math.abs(now.rgba[px(0, x, H / 2) + 2] - now.rgba[px(0, x, H / 2 - 1) + 2]); }
    assert.ok(jump < Math.max(12 * SW, 2.5 * inner), `${b} jumps ${jump} top to bottom (inside ${inner})`);
  }
});

test('with depth off the sheet is the old one: blue 0, alpha 255', () => {
  for (let i = 0; i < old.rgba.length; i += 4 * 97) { assert.equal(old.rgba[i + 2], 0); assert.equal(old.rgba[i + 3], 255); }
});

test('the plain mip chain keeps the mean of all four channels (alpha is not see-through on the bark)', () => {
  const c = mipChain(now.rgba.slice(), W, H, [], { keep: false, plain: true }), top = c[3];          // (an eighth: each level floors a half on average)
  const mean = (a, ch) => { let s = 0; for (let i = ch; i < a.length; i += 4) s += a[i]; return s / (a.length / 4); };
  for (const ch of [0, 1, 2, 3]) assert.ok(Math.abs(mean(top.data, ch) - mean(now.rgba, ch)) < 2.5, 'channel ' + ch);
});
