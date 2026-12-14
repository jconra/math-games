// MIPMAPS THAT KEEP THIN SHAPES. A cut-out leaf picture shrunk the ordinary way loses its thin parts: needles and grass
// blades average away under the cut-off and a far tree thins to nothing. Here every smaller copy is rebuilt so that, cell
// by cell, the same share of it stays solid as in the full-size picture; colour is averaged by how solid each pixel is (so
// the clear surround never darkens or whitens an edge) and then spread into the clear pixels.
// After `makeCoverageTexture` in The Golden Line (MIT, (c) 2026 Prasenjit (StarKnightt)): see ../NOTICE.
//   mipChain(rgba, width, height, cells, { cutoff }) -> [{ data, width, height }, ...] from full size down to 1 x 1
//   cells: [{ x, y, w, h }] in full-size pixels;  coverage(level, cell, cutoff) -> share of the cell that is solid
// plain: true averages all four numbers alike (a picture whose alpha is not see-through, as the bark's, where alpha is how
// open the bark is: FLORA BARK)
export function mipChain(rgba, width, height, cells, { cutoff = 0.5, maxScale = 3.2, keep = true, plain = false } = {}) {
  const cut = cutoff * 255;
  const chain = [{ data: rgba, width, height }];
  const target = cells.map((c) => coverage(chain[0], c, cutoff, 0));
  let prev = chain[0];
  while (prev.width > 1 || prev.height > 1) {
    const w = Math.max(1, prev.width >> 1), h = Math.max(1, prev.height >> 1), out = new Uint8Array(w * h * 4), src = prev.data, sw = prev.width;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0, pr = 0, pg = 0, pb = 0;
      for (let k = 0; k < 4; k++) {
        const sx = Math.min(prev.width - 1, x * 2 + (k & 1)), sy = Math.min(prev.height - 1, y * 2 + (k >> 1)), o = (sy * sw + sx) * 4, al = src[o + 3];
        if (plain) { r += src[o]; g += src[o + 1]; b += src[o + 2]; a += al; continue; }
        r += src[o] * al; g += src[o + 1] * al; b += src[o + 2] * al; a += al; pr += src[o]; pg += src[o + 1]; pb += src[o + 2];
      }
      const o = (y * w + x) * 4;
      if (plain) { out[o] = r / 4; out[o + 1] = g / 4; out[o + 2] = b / 4; } else if (a > 0) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; } else { out[o] = pr / 4; out[o + 1] = pg / 4; out[o + 2] = pb / 4; }
      out[o + 3] = a / 4;
    }
    prev = { data: out, width: w, height: h }; chain.push(prev);
  }
  // colour spread into the clear pixels from the next smaller copy, coarse to fine (no dark or white fringe when a card is
  // drawn smoothed)
  for (let l = chain.length - 2; l >= 0 && !plain; l--) {
    const lv = chain[l], co = chain[l + 1], d = lv.data;
    for (let y = 0; y < lv.height; y++) for (let x = 0; x < lv.width; x++) {
      const o = (y * lv.width + x) * 4;
      if (d[o + 3] > 8) continue;
      const p = (Math.min(co.height - 1, y >> 1) * co.width + Math.min(co.width - 1, x >> 1)) * 4;
      d[o] = co.data[p]; d[o + 1] = co.data[p + 1]; d[o + 2] = co.data[p + 2];
    }
  }
  if (!keep) return chain;
  // each cell of each smaller copy made more solid until the same share of it passes the cut-off
  for (let l = 1; l < chain.length; l++) {
    const lv = chain[l];
    for (let ci = 0; ci < cells.length; ci++) {
      const c = cells[ci];
      if (target[ci] <= 0 || target[ci] >= 0.995) continue;
      const x0 = c.x >> l, y0 = c.y >> l, x1 = Math.min(lv.width, Math.max(x0 + 1, (c.x + c.w) >> l)), y1 = Math.min(lv.height, Math.max(y0 + 1, (c.y + c.h) >> l));
      const alphas = [];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) alphas.push(lv.data[(y * lv.width + x) * 4 + 3]);
      if (!alphas.length) continue;
      alphas.sort((p, q) => q - p);
      const at = Math.min(alphas.length - 1, Math.max(0, Math.round(target[ci] * alphas.length) - 1));
      const scale = Math.min(maxScale, Math.max(1, (cut + 1) / Math.max(1, alphas[at])));
      if (scale === 1) continue;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const o = (y * lv.width + x) * 4 + 3; lv.data[o] = Math.min(255, lv.data[o] * scale); }
    }
  }
  return chain;
}
// the share of a cell's pixels that pass the cut-off at mip level l
export function coverage(level, c, cutoff = 0.5, l = 0) {
  const cut = cutoff * 255, x0 = c.x >> l, y0 = c.y >> l, x1 = Math.min(level.width, Math.max(x0 + 1, (c.x + c.w) >> l)), y1 = Math.min(level.height, Math.max(y0 + 1, (c.y + c.h) >> l));
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (level.data[(y * level.width + x) * 4 + 3] > cut) n++;
  return n / Math.max(1, (x1 - x0) * (y1 - y0));
}
