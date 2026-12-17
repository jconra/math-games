// FLORA BARK 4: the rough barks bold on trunk and limbs alike (cells.js BARK_BOLD), and the count of copies round a stem
// carried in its u for the shader that breaks up the level rows (BARK_STAGGER, BARK_WRAP_U).
import test from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, barkScales, woodOf } from '../lib/grow.js';
import { RECIPE } from '../lib/recipes.js';
import { BARKS, BARK_BOLD, BARK_SPAN, BARK_STAGGER, BARK_WRAP_U } from '../lib/cells.js';

const median = (a) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };

test('a rough bark\'s trunk is laid at its bold size (the oak 0.6 m a strip, within what whole wraps allow)', () => {
  for (const id of ['oak', 'willow', 'cottonwood', 'poplar', 'sugarMaple', 'ponderosa', 'scotsPine', 'larch']) {
    const s = barkScales(RECIPE[id]).find((x) => x.level === 0), R = RECIPE[id], bold = (R.wood && R.wood.bold) || BARK_BOLD[s.bark];
    assert.ok(bold, id + ' has a rough bark'); const k = s.foot / bold;
    assert.ok(k > 0.75 && k < 1.35, id + ': ' + s.foot.toFixed(2) + ' m a strip against ' + bold);
  }
});

test('the oak: its limbs as bold as its trunk (the game\'s maker: "the same on the trunk and the limbs")', () => {
  const s = barkScales(RECIPE.oak), trunk = s.find((x) => x.level === 0).foot, limbs = median(s.filter((x) => x.level === 1 && x.tag === 'limb').map((x) => x.foot));
  assert.ok(limbs / trunk > 0.8 && limbs / trunk < 1.2, 'limbs ' + limbs.toFixed(2) + ' m, trunk ' + trunk.toFixed(2) + ' m');
  assert.ok(limbs > 0.5 && limbs < 0.7, 'the limbs about as bold as before edc5dd4f (0.60 m): ' + limbs.toFixed(2));
});

test('smooth and marked barks keep their size: wraps from the girth round the flare at the foot, as on main', () => {
  for (const id of ['beech', 'birch', 'aspen', 'eucalyptus', 'palm', 'baobab']) {
    const s = barkScales(RECIPE[id]).find((x) => x.level === 0), w = woodOf(RECIPE[id])[0], R = RECIPE[id];
    if (!s || BARK_BOLD[s.bark]) continue;
    const ax = R.axes.find((a) => a.tag === w.tag), flat = ax && ax.flat;
    if (flat) continue;          // (a flat stem's girth is its ellipse's: left to the stretch tests)
    const want = Math.max(1, Math.min(8, Math.round(2 * Math.PI * w.rad[0] * w.flare / BARK_SPAN[s.bark])));
    if (w.rad[0] <= 0.012 || w.pts[0][1] >= 0.05 * 1) continue;
    assert.equal(s.wraps, want, id);
  }
});

test('a stem\'s u carries its copies round it on the barks whose rows are broken, and nowhere else', () => {
  for (const id of ['oak', 'cottonwood', 'willow', 'birch', 'palm', 'saguaro', 'beech']) {
    const m = growPlant(RECIPE[id], { quality: 'normal', seed: 3 }), U = m.uv, W = m.wind; let tagged = 0;
    for (let i = 0; i < U.length / 2; i++) {
      const u = U[i * 2], w = Math.floor(u / BARK_WRAP_U), u0 = u - w * BARK_WRAP_U;
      if (W[i * 4 + 3] !== 255) { assert.equal(w, 0, id + ': a card\'s u is its own'); continue; }
      const bark = BARKS[Math.floor(u0 / 16)];
      assert.ok(bark, id + ': u ' + u + ' reads a strip');
      if (w > 0) { tagged++; assert.ok(BARK_STAGGER.includes(bark), id + ': ' + bark + ' tagged'); assert.ok(w >= 2 && w <= 15, id + ': ' + w + ' copies'); assert.ok(u0 - Math.floor(u0 / 16) * 16 <= w + 1e-3, id + ': u inside its copies'); }
    }
    const stagger = BARK_STAGGER.includes((RECIPE[id].wood && RECIPE[id].wood.bark) || 'oak');
    if (stagger && id !== 'birch' && id !== 'beech') assert.ok(tagged > 0, id + ': its trunk tagged');
    if (!stagger) assert.equal(tagged, 0, id);
  }
});
