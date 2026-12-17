// FLORA BARK 3: the bark laid true. Until this round a strip's length up a stem was set once, from the girth at its foot,
// so up a narrowing trunk the bark was drawn about twice as tall as wide; a limb's bark was its own size, whatever its
// parent's was where it left it. Checked here on the grown stems (grow.js barkScales) and on the grown mesh's UVs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, barkScales } from '../lib/grow.js';
import { RECIPE } from '../lib/recipes.js';
import { BARKS, BARK_TALL } from '../lib/cells.js';

const TREES = ['oak', 'beech', 'cottonwood', 'ponderosa', 'scotsPine', 'birch', 'willow', 'palm', 'treeFern', 'eucalyptus', 'sugarMaple', 'liveOak'];
const median = (a) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };

test('up every stem a strip is as tall as it is wide (its BARK_TALL), all the way up', () => {
  for (const id of TREES) {
    const all = barkScales(RECIPE[id]).flatMap((s) => s.tall);
    assert.ok(all.length > 0, id);
    for (const t of all) assert.ok(t > 0.9 && t < 1.12, id + ': a strip ' + t.toFixed(2) + ' times as tall as wide');
  }
});

test('the grown mesh: bark drawn as tall as wide (area median 0.85..1.2, against the bark\'s BARK_TALL), where main drew it 1.5 to 2.4 times taller', () => {
  for (const id of TREES) {
    const m = growPlant(RECIPE[id], { quality: 'normal', seed: 3 }), P = m.position, U = m.uv, W = m.wind, I = m.index, r = [];
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; if (W[a * 4 + 3] !== 255 || W[b * 4 + 3] !== 255 || W[c * 4 + 3] !== 255) continue;
      const e1 = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), e2 = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]);
      const du1 = U[b * 2] - U[a * 2], dv1 = (U[b * 2 + 1] - U[a * 2 + 1]) * 8, du2 = U[c * 2] - U[a * 2], dv2 = (U[c * 2 + 1] - U[a * 2 + 1]) * 8, det = du1 * dv2 - du2 * dv1;
      if (Math.abs(det) < 1e-9) continue;
      const Pu = Math.hypot(...[0, 1, 2].map((k) => (e1[k] * dv2 - e2[k] * dv1) / det)), Pv = Math.hypot(...[0, 1, 2].map((k) => (e2[k] * du1 - e1[k] * du2) / det));
      if (Pu > 0.02) r.push(Pv / Pu);
    }
    const tall = (RECIPE[id].wood && RECIPE[id].wood.tall) ?? BARK_TALL[(RECIPE[id].wood && RECIPE[id].wood.bark) || 'oak'] ?? 1, md = median(r) / tall;
    assert.ok(md > 0.85 && md < 1.2, id + ': median ' + md.toFixed(2) + ' (against its BARK_TALL ' + tall + ')');
  }
});

test('a limb\'s bark starts at its parent\'s size where it leaves it (within what a whole number of wraps allows)', () => {
  for (const id of TREES) {
    for (const s of barkScales(RECIPE[id])) {
      if (s.parentAt == null || s.parentBark !== s.bark || s.wraps === 1 || s.wraps === 8) continue;          // (one wrap or eight: as near as it can get)
      const k = s.foot / s.parentAt; assert.ok(k > 0.6 && k < 1.6, id + ' ' + s.tag + ': ' + s.foot.toFixed(3) + ' m against ' + s.parentAt.toFixed(3) + ' m on its parent');
    }
  }
});

test('the bark stays put between quality levels: a trunk ring at the same height has the same v at every tier', () => {
  // (above the root flare, whose own height is set by each tier's first drawn piece, as on main; below the first limbs)
  for (const [id, y0, y1] of [['oak', 1.4, 2.2], ['ponderosa', 2.2, 6], ['cottonwood', 2.6, 5]]) {
    const v = {};
    for (const q of ['potato', 'normal', 'gaming']) {
      const m = growPlant(RECIPE[id], { quality: q, seed: 3 }), P = m.position, U = m.uv, W = m.wind;
      // the bark vertices of the trunk's first strip column (u at its slot's start) and their (height, v)
      const pts = []; for (let i = 0; i < P.length / 3; i++) if (W[i * 4 + 3] === 255 && Math.abs(U[i * 2] - Math.floor(U[i * 2] / 16) * 16) < 1e-3 && Math.hypot(P[i * 3], P[i * 3 + 2]) < 1.5) pts.push([P[i * 3 + 1], U[i * 2 + 1]]);
      v[q] = pts.sort((a, b) => a[0] - b[0]);
    }
    // where a coarse tier has a ring, the finest tier's v there (interpolated by height) is the same
    const at = (L, y) => { for (let i = 0; i + 1 < L.length; i++) if (L[i][0] <= y && L[i + 1][0] >= y) { const f = (y - L[i][0]) / Math.max(1e-9, L[i + 1][0] - L[i][0]); return L[i][1] + f * (L[i + 1][1] - L[i][1]); } return null; };
    let n = 0;
    for (const [y, vv] of [...v.potato, ...v.normal]) { if (y < y0 || y > y1) continue; const w = at(v.gaming, y); if (w == null) continue; n++; assert.ok(Math.abs(w - vv) < 0.02 * Math.max(1, vv), id + ' at ' + y.toFixed(2) + ' m: ' + vv.toFixed(3) + ' against ' + w.toFixed(3)); }
    assert.ok(n > 0, id + ': rings compared');
  }
});

test('BARK_TALL names only barks that exist', async () => {
  const { BARK_TALL } = await import('../lib/cells.js');
  for (const k of Object.keys(BARK_TALL)) assert.ok(BARKS.includes(k), k);
});
