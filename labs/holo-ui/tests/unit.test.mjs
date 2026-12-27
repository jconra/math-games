// How large a point is (unit.js), and the full map's page in a window of any size (maplogic.js largeOf)
//   nice -n 10 node --test labs/holo-ui/tests/unit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { UNIT, unitFor, sized, spotAt, onSized } from '../unit.js';
import { largeOf } from '../maplogic.js';

const WINDOWS = [[1280, 720], [1366, 768], [1600, 900], [1920, 1080], [1920, 1200], [2560, 1440], [3440, 1440], [3840, 2160], [1440, 2560]];
test('a point is a pixel in a window of 1280 by 720 and in every smaller one, a phone either way up too', () => {
  for (const [w, h] of [[1280, 720], [1280, 1024], [3000, 700], [1024, 768], [400, 860], [915, 412], [667, 375]]) { assert.equal(unitFor(w, h), 1, w + ' by ' + h); assert.deepEqual(sized(w, h), [w, h]); }
});
test('in a larger one it grows with the window, but slower than the window does, and there are always at least 1280 by 720 of them', () => {
  let was = 1; for (const s of [1.1, 1.5, 2, 3]) { const k = unitFor(1280 * s, 720 * s); assert.ok(k > was && k < s, s + ': ' + k); was = k; }
  for (const [w, h] of WINDOWS) { const [W, H] = sized(w, h); assert.ok(W >= 1279.9 && H >= 719.9, [w, h, W, H].join(' ')); assert.ok(Math.abs(W / H - w / h) < 1e-9, 'as wide for its height'); }
});
test('a pointer in the middle of the window is in the middle of the points, wherever the picture lies; and whoever asked is told when a point changes', () => {
  const canvas = { getBoundingClientRect: () => ({ left: 10, top: 20 }) }; let told = 0; const off = onSized(() => { told++; }); sized(1280, 720); told = 0;
  const [W, H] = sized(2560, 1440); assert.equal(told, 1); const [x, y] = spotAt(10 + 1280, 20 + 720, canvas); assert.ok(Math.abs(x - W / 2) < 1e-9 && Math.abs(y - H / 2) < 1e-9); sized(2560, 1440); assert.equal(told, 1, 'the same size again: nothing to tell'); off(); sized(1280, 720); assert.equal(told, 1); assert.equal(UNIT.k, 1);
});
test('the full map: as it was at 1280 by 720 and on a phone, on a large screen most of it, never past its edges and never a wide strip', () => {
  assert.deepEqual(largeOf(1280, 720), [1000, 590]); assert.deepEqual(largeOf(400, 860), [344, 530]);
  for (const [w, h] of WINDOWS) { const [W, H] = sized(w, h), [mw, mh] = largeOf(W, H); assert.ok(mw <= W - 56 && mh <= H - 130, 'inside the window: ' + [w, h, mw, mh]); assert.ok(mw >= 1000 && mw / mh < 1.8, [w, h, mw, mh].join(' ')); if (w / h < 2) assert.ok(mw / W > 0.7, 'most of the width: ' + [w, h, mw / W]); } sized(1280, 720);
});
test('the game reads every pointer over its picture in points: nobody takes the page\'s own pixels for them (spotOf, spotAt)', () => {
  // (these three set a pointer against the picture's own width and height in pixels: a share of it, which is the same in either)
  const shares = new Set(['home.js', 'powerboard.js', 'start.js']), src = new URL('../../../mathozoic-island/src/', import.meta.url), found = [];
  for (const f of readdirSync(src)) { if (!f.endsWith('.js') || shares.has(f)) continue; const s = readFileSync(new URL(f, src), 'utf8'); for (const m of s.matchAll(/(clientX|\bp\.x) - (b|r|q)\.left\b(?! - r\.width)/g)) found.push(f + ': ' + s.slice(m.index - 40, m.index + 40)); }
  assert.deepEqual(found, []);
});
