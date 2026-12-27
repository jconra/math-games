// The map's sums: the land read out of a grid, which way things lie on the small map, north, the names kept apart (maplogic.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WET, SHORE, bell, landAt, turnOf, northOf, landsAt, apart } from '../maplogic.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + ' is not ' + b), grid = (n, cell, f) => { const data = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) data[j * n + i] = f((i + 0.5 - n / 2) * cell, (j + 0.5 - n / 2) * cell, i, j); return { n, cell, data }; };

test('the land between its points: a slope stays the slope it is, nothing jumps, and off its edge it is its edge', () => {
  for (const f of [0, 0.3, 0.999]) near(bell(f).reduce((a, b) => a + b), 1); const G = grid(24, 4, (x, z) => 25 + 0.2 * x - 0.35 * z); for (const [x, z] of [[0, 0], [3.3, -7.1], [-21.7, 14.2]]) { const [h, w] = landAt(G, x, z); near(h, 25 + 0.2 * x - 0.35 * z, 1e-4); assert.equal(w, 0); }
  const R = grid(24, 4, (x, z, i, j) => 100 * Math.abs(Math.sin(i * 12.9898 + j * 78.233))); let was = landAt(R, -30, 5)[0]; for (let x = -30; x < 30; x += 0.02) { const h = landAt(R, x, 5)[0]; assert.ok(Math.abs(h - was) < 1, 'a jump at ' + x); was = h; } near(landAt(G, 1e4, 0)[0], landAt(G, 47.9, 0)[0], 1);
});
test('water: its height is its own surface\'s, and a river one place wide still shows, straight or aslant, and only where it is', () => {
  const S = grid(24, 4, (x, z, i) => (i === 12 ? 3 + WET : 5)), D = grid(24, 4, (x, z, i, j) => (i === j ? 3 + WET : 5)); assert.ok(landAt(S, 2, 0)[1] > SHORE && landAt(S, 2, 1.7)[1] > SHORE); assert.ok(landAt(S, 2 + 5, 0)[1] < SHORE); assert.ok(landAt(S, 2, 0)[0] > 3 && landAt(S, 2, 0)[0] < 5, 'never a height of thousands');
  for (let t = -20; t < 20; t += 0.5) assert.ok(landAt(D, t, t)[1] > SHORE, 'aslant at ' + t); assert.ok(landAt(D, 6, -2)[1] < SHORE); const sea = landAt(grid(12, 4, () => WET), 1, 1); near(sea[0], 0, 1e-3); near(sea[1], 1, 1e-6);
});
test('the small map: what is before you is up, what is on your left is on the left, whichever way you look; and north where it is', () => {
  const you = { x: 120, z: -40 }; for (let k = 0; k < 16; k++) {
    const yaw = k / 16 * 2 * Math.PI, ahead = [-Math.sin(yaw), -Math.cos(yaw)], left = [-Math.cos(yaw), Math.sin(yaw)]; let q = landsAt(you.x + ahead[0] * 10, you.z + ahead[1] * 10, you, yaw); near(q[0], 0); near(q[1], 10); q = landsAt(you.x + left[0] * 7, you.z + left[1] * 7, you, yaw); near(q[0], -7); near(q[1], 0);
    // (north is along -z: where the N stands on the rim is where a place due north of you comes out)
    q = landsAt(you.x, you.z - 10, you, yaw); near(Math.cos(northOf(yaw)) * 10, q[0]); near(-Math.sin(northOf(yaw)) * 10, q[1]);
  }
  near(Math.cos(northOf(-Math.PI / 2)), -1, 1e-9); assert.equal(turnOf(0), -0);          // (looking east, north is on your left)
});
test('the names on the large map: three in one place are read one above another, and no line of letters crosses another', () => {
  const wide = (t) => t.length * 7, N = [{ t: 'Lab', x: 400, y: 300 }, { t: 'Mara', x: 402, y: 301 }, { t: 'You', x: 401, y: 299 }, { t: 'Far', x: 90, y: 480 }]; apart(N, wide); const box = (q) => [q.left ? q.x - wide(q.t) - 34 : q.x, q.y - q.up, wide(q.t) + 34];
  for (const turned of [0, 1]) { if (turned) { N[1].left = N[2].left = true; apart(N, wide); }
  for (const a of N) for (const b of N) if (a !== b) { const [x, y, w] = box(a), [u, v, s] = box(b); assert.ok(Math.abs(y - v) >= 17 || x >= u + s || u >= x + w, a.t + ' on ' + b.t); } } assert.equal(N[3].up, 28); for (const q of N) assert.ok(q.up >= 28 && q.up <= 166);
});
test('the graphics card reads the land by the same sum as this file', () => {
  const s = readFileSync(new URL('../map.js', import.meta.url), 'utf8'); assert.ok(s.includes('3.0 * f * f * f - 6.0 * f * f + 4.0') && s.includes('3.0 * g * g * g - 6.0 * g * g + 4.0')); assert.ok(!/from '\.\/(stage|people|main)\.js/.test(s), 'the map asks for nothing of this page');
});
test('a name in any letters a phone can type is drawn: ours with their marks, other writings in the browser\'s own; never a question mark for them', async () => {
  const { has, strokes, widthOf } = await import('../type.js'); const q = strokes('?');
  for (const n of ['Zoë', 'Zoe\u0308', 'Søren', 'Łucja', 'Åsa', 'Nguyễn', 'İpek', 'François', 'Ærø', 'Jiří', 'Đức', 'Þór', 'Şule']) for (const c of n.normalize('NFC')) { assert.ok(has(c), `${n}: ${c}`); assert.notDeepEqual(strokes(c), q, c); }
  // (a mark over a letter leaves it as wide as it was; an i loses its dot under one)
  assert.equal(widthOf('Zoë', 10), widthOf('Zoe', 10)); assert.equal(strokes('í').length, 2); assert.ok(Math.max(...strokes('Å').flat().map((p) => p[1])) > 6.5); assert.ok(Math.min(...strokes('ç').flat().map((p) => p[1])) < -1);
  for (const n of ['Мила', 'さくら', 'مريم']) { assert.ok(!has(n[0]), n); assert.ok(widthOf(n, 10) > widthOf('I', 10)); } assert.ok(widthOf('I am Мила', 10) > widthOf('I am ', 10));
  assert.equal(widthOf('', 10), 0);
});
