// The weather's rules (weatherrules.js): run with  node --test labs/dino/tests/weather.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as R from '../weatherrules.js';
// (the day's own light, daylight.js, wants three.js only for its colours: the least of one stands in for it here)
const three = 'data:text/javascript,' + encodeURIComponent('const l=(v)=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;export class Color{constructor(h=0){this.r=l((h>>16&255)/255);this.g=l((h>>8&255)/255);this.b=l((h&255)/255);}} export class Vector3{}');
const { daylightAt } = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(new URL('../daylight.js', import.meta.url), 'utf8').replace("from 'three'", "from '" + three.replaceAll("'", '%27') + "'")));
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, (m || '') + ' ' + a + ' and ' + b);

test('in clear weather every part is what the island was before there was any weather', () => {
  const P = R.partsOf(0, 0); for (const k of ['cover', 'grey', 'dark', 'low', 'rain', 'thunder', 'near', 'storm']) assert.equal(P[k], 0, k);
  assert.equal(P.thick, 1); assert.equal(P.wind, 0.6); near(P.gusts, 0.7, 1e-9); const DL = daylightAt(40), as = JSON.stringify(DL); R.underClouds(DL, P, 0); assert.equal(JSON.stringify(DL), as, 'the light untouched');
});
test('from clear to storm everything only grows, and with no jump', () => {
  let a = { ...R.partsOf(0, 1) }; for (let s = 0.002; s <= 1.0001; s += 0.002) { const b = { ...R.partsOf(Math.min(1, s), 1) }; for (const k in b) { assert.ok(b[k] >= a[k] - 1e-9, k + ' falls at ' + s); if (k !== 'thick' && k !== 'blow') assert.ok(b[k] - a[k] < 0.03, k + ' jumps at ' + s); } a = b; }
  assert.equal(R.partsOf(R.KINDS.cloudy).rain, 0, 'cloudy is dry'); assert.ok(R.partsOf(R.KINDS.rain).rain > 0.25); assert.equal(R.partsOf(R.KINDS.rain, 0).thunder, 0, 'rain can come with no thunder');
  for (const k in R.KINDS) assert.equal(R.kindOf(R.KINDS[k]), k);
});
test('the wind comes before the rain, and the sky closes before either', () => { const at = (k, v) => { for (let s = 0; s <= 1; s += 0.005) { const P = R.partsOf(s, 1); if (P[k] > v) return s; } return 9; }; assert.ok(at('cover', 0.5) < at('storm', 0.05)); assert.ok(at('storm', 0.1) < at('rain', 0.05)); assert.ok(at('thunder', 0.05) < at('rain', 0.05), 'the first thunder, far off, before the rain'); assert.ok(at('near', 0.05) > at('rain', 0.05), 'none near before it'); });
test('asked for a storm in four minutes, it takes four minutes; asked at once, it is there', () => {
  const W = R.makeWeatherRules({ seed: 5 }); W.want('storm', 240); let was = 0; for (let t = 0; t < 239; t += 0.1) { W.step(0.1); assert.ok(W.s - was < 0.002); was = W.s; } assert.ok(W.s < 1); for (let t = 0; t < 2; t += 0.1) W.step(0.1); assert.equal(W.s, 1); assert.equal(W.kind, 'storm'); assert.ok(W.wet > 0.99);
  W.want('clear', 60); for (let t = 0; t < 61; t += 0.1) W.step(0.1); assert.equal(W.s, 0); const w = W.wet; assert.ok(w > 0.5, 'still wet when it is over'); for (let t = 0; t < 400; t += 0.1) W.step(0.1); assert.equal(W.wet, 0, 'and dry some minutes on');
  assert.throws(() => W.want('snow'));
});
test('gusts travel: the same moment is a gust here and a lull there, and a front reaches the place downwind later', () => {
  const d = [0.86, 0.51], A = []; let lo = 1, hi = 0; for (let x = 0; x < 300; x += 6) for (let z = 0; z < 300; z += 6) { const g = R.gustAt(x, z, d, 50); lo = Math.min(lo, g); hi = Math.max(hi, g); } assert.ok(lo < 0.1 && hi > 0.9);
  let same = 0, now = 0; for (let t = 0; t < 200; t += 0.5) { const a = R.gustAt(0, 0, d, t), b = R.gustAt(d[0] * 30, d[1] * 30, d, t + 3), c = R.gustAt(d[0] * 30, d[1] * 30, d, t); same += Math.abs(a - b); now += Math.abs(a - c); } assert.ok(same < now * 0.1, 'thirty metres on, three seconds later: ' + same + ' ' + now);
});
test('lightning: 10 to 40 seconds apart in a full storm and never regular; far and near; its thunder three seconds a kilometre later', () => {
  const W = R.makeWeatherRules({ seed: 9 }); W.put(1, 1); const at = [], all = []; for (let t = 0; t < 6000; t += 0.05) for (const b of W.step(0.05)) { at.push(t); all.push(b); }
  const gaps = at.slice(1).map((t, i) => t - at[i]); assert.ok(gaps.every((g) => g > 9.9 && g < 40.2), Math.min(...gaps) + ' to ' + Math.max(...gaps)); const mean = gaps.reduce((a, b) => a + b) / gaps.length, sd = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length); assert.ok(sd > 5, 'the gaps differ');
  assert.ok(all.some((b) => b.near) && all.some((b) => b.km > 3)); for (const b of all) { near(b.secs, b.km * 2.915, 1e-9); near(Math.hypot(b.x, b.z), b.km * 1000, 1e-6); }
  const Q = R.makeWeatherRules({ seed: 9 }); Q.put(1, 0); let n = 0; for (let t = 0; t < 600; t += 0.05) n += Q.step(0.05).length; assert.equal(n, 0, 'none in plain rain');
});
test('safe for eyes: never more than three flashes in any one second, whoever asks for how many', () => {
  const W = R.makeWeatherRules({ seed: 3 }); W.put(1, 1); const T = []; let was = 0, up = false; const dt = 1 / 120; for (let t = 0; t < 900; t += dt) { W.step(dt); if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) W.strike(true); const f = W.flash; assert.ok(f <= 1); if (f > was + 1e-6 && !up) { up = true; T.push(t); } else if (f < was - 1e-6) up = false; was = f; }
  for (let i = 0; i + 3 < T.length; i++) assert.ok(T[i + 3] - T[i] > 1, 'four within a second at ' + T[i]); assert.ok(T.length > 60); let most = 0; for (let i = 0; i < T.length; i++) { let n = 0; for (let j = i; j < T.length && T[j] - T[i] <= 1; j++) n++; most = Math.max(most, n); } assert.ok(most <= 3);
});
test('a bolt is one crooked path to the ground whose branches all point down and stay in the air', () => {
  for (let seed = 1; seed < 30; seed++) { const l = R.boltPath(R.makeDice(seed), { high: 900 }); assert.ok(l.length > 150 && l.length <= 900, l.length + ''); const main = l.filter((q) => q[6] === 1); near(main[0][1], 900, 1e-9); near(main.at(-1)[4], 0, 1e-9); assert.equal(main.length, 128);
    for (const q of l) { assert.ok(q[4] >= -30 && q.every(Number.isFinite)); } const thin = l.filter((q) => q[6] < 1); assert.ok(thin.length > 20); assert.ok(thin.reduce((a, q) => a + q[4] - q[1], 0) < 0, 'down'); let turn = 0; for (let i = 1; i < main.length; i++) { const a = main[i - 1], b = main[i], u = [a[3] - a[0], a[4] - a[1], a[5] - a[2]], v = [b[3] - b[0], b[4] - b[1], b[5] - b[2]]; turn += Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.hypot(...u) / Math.hypot(...v)))); } assert.ok(turn / main.length > 0.1 && turn / main.length < 0.8, 'crooked and not a saw: ' + turn / main.length); }
});
test('under a storm the land is darker than under a clear sky, the sun gone, and no colour goes wrong at any hour', () => {
  const l = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  for (const e of [-40, -8, -3, 0, 5, 20, 70]) { const n = R.ss(2, -8, e), A = daylightAt(e), B = R.underClouds(daylightAt(e), R.partsOf(1, 1), n); assert.equal(B.sunI, 0); assert.equal(B.moonI, 0); assert.ok(l(B.hemiSky) * B.hemiI < l(A.hemiSky) * (A.hemiI + A.moonI * 1.3) + (A.sunI > 0 ? A.sunI * 0.3 : 0)); if (e < -10) { assert.ok(l(B.hemiSky) * B.hemiI > l(A.hemiSky) * A.hemiI, 'by night what is near can still be seen: the land keeps the sky\'s light'); assert.ok(l(B.horizon) < 0.35 * l(A.horizon), 'and what is far goes black'); } assert.ok(l(B.horizon) < l(A.horizon), 'horizon at ' + e); assert.ok(l(B.cloud) < l(B.horizon), 'the clouds darker than the strip of sky under them'); for (const k in B) if (B[k] && B[k].r !== undefined) assert.ok(Number.isFinite(l(B[k])) && l(B[k]) >= 0, k); }
});
test('a storm by day is lighter than one by night, on the land and in the sky, and darker than that day', () => {
  const l = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, land = (D) => l(D.hemiSky) * D.hemiI * D.exposure, P = R.partsOf(1, 1), day = R.underClouds(daylightAt(60), P, 0), night = R.underClouds(daylightAt(-40), P, 1), fair = daylightAt(60);
  assert.ok(land(day) > 1.15 * land(night), land(day) + ' against ' + land(night)); assert.ok(l(day.horizon) * day.exposure > 2 * l(night.horizon) * night.exposure); assert.ok(l(day.horizon) < 0.7 * l(fair.horizon));
});
test('the sum the shaders use for the gusts is the sum here', () => { const g = R.GUST_GLSL; for (const n of ['0.42', '0.34', '1.4', '0.24', '0.413', '1.9', '0.16', '2.17', '0.8']) assert.ok(g.includes(n)); assert.ok(g.includes(R.GUST.along.toFixed(1)) && g.includes(R.GUST.across.toFixed(1))); });
test('the rain\'s own file is asked for when the first cloud comes, never at the start', () => { const s = fs.readFileSync(new URL('../weather.js', import.meta.url), 'utf8'), i = fs.readFileSync(new URL('../island.js', import.meta.url), 'utf8'); assert.ok(!/^import .*rainwork/m.test(s) && !i.includes('rainwork')); assert.ok(s.includes("import('./rainwork.js")); });
