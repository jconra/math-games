// DINO VIEW 3: the haze, the shade, the rock and the hills' light, checked without a browser:
//   nice -n 10 node --test labs/dino/tests/air.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { HAZE, SHADE, AIR, hazeShares, liftOf, liftNow, installAir, setAir } from '../air.js';
import { broadSlopes, slopeAt } from '../hills.js';
import { LOOK, looks, cellColour, forestCount } from '../land.js';
import { landShare, LAND_K } from '../../flora/lib/landlight.js';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';
const lands = fileURLToPath(new URL('../../ecosystem-rt/lands/', import.meta.url));
const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const light = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

test('the haze: none near, more the further, blue before green before red, all sky by the sea\'s edge', () => {
  const at = (d) => hazeShares([d, 0, 0], 20);
  assert.ok(Math.max(...at(150)) < 0.02, 'a tree 150 m off is its own colour: ' + at(150));
  let last = [0, 0, 0];
  for (const d of [300, 800, 1500, 2500, 4000, 8000, 16000, 30000]) { const s = at(d); s.forEach((v, i) => assert.ok(v >= last[i] && v <= 1)); if (d < 8000) assert.ok(s[2] > s[1] && s[1] > s[0], 'the blue goes first at ' + d); last = s; }
  assert.ok(at(2500)[1] > 0.12 && at(2500)[1] < 0.5, 'the far side of the island fades but is still there: ' + at(2500));
  assert.deepEqual(at(24000).map((v) => +v.toFixed(3)), [1, 1, 1]);
  for (const d of [2500, 30000]) for (const v of hazeShares([d, 0, 0], 20, 0, 0)) assert.ok(v < 1e-9, 'the dial at 0: none');
  for (let d = 10; d < 25000; d += 10) { const a = at(d), b = at(d + 10); for (let c = 0; c < 3; c++) assert.ok(b[c] - a[c] < 0.008, 'a step at ' + d); }
});
test('the air thins with height: from high over the island it stays clear', () => {
  const low = hazeShares([3000, 0, 0], 20)[1], high = hazeShares([1500, -2500, 700], 2500)[1];
  assert.ok(high < low * 0.6, 'looking down from 2,500 m: ' + high.toFixed(3) + ' against ' + low.toFixed(3));
});
test('the shade is lifted, the lit tones are not; the dial goes from soft to as dark as the curve makes it', () => {
  assert.ok(liftOf(0.02) > 0.01, 'a dark tone gets half of itself back'); assert.ok(liftOf(0.2) < 0.003, 'a sunlit leaf nothing: ' + liftOf(0.2)); assert.ok(liftOf(0.6) < 1e-9);
  // (with the curve itself, a darker spot never comes out lighter than a less dark one)
  const aces = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081), worst = {};
  for (const depth of [0, 1, 2]) { SHADE.depth = depth; let top = -1, drop = 0; for (let v = 0; v < 1; v += 0.002) { const y = aces(v) + liftOf(v); drop = Math.max(drop, top - y); top = Math.max(top, y); } worst[depth] = drop; }
  SHADE.depth = 2; assert.equal(liftNow(), 0); SHADE.depth = 0; assert.ok(liftNow() > SHADE.lift); SHADE.depth = 1; assert.equal(liftNow(), SHADE.lift);
  for (const d in worst) assert.ok(worst[d] < 1e-3, 'dial ' + d + ': tones out of order by ' + worst[d]);
});
test('it is written into three.js\'s own fog and tone lines once, and every material with a fog reads the same numbers', () => {
  const curve = 'uniform float toneMappingExposure;\nvec3 RRTAndODTFit( vec3 v ) {\n\treturn v;\n}\nvec3 ACESFilmicToneMapping( vec3 color ) {\n\tcolor *= toneMappingExposure / 0.6;\n\tcolor = ACESInputMat * color;\n\tcolor = RRTAndODTFit( color );\n\tcolor = ACESOutputMat * color;\n\treturn saturate( color );\n}';
  const T = { ShaderChunk: { tonemapping_pars_fragment: curve, tonemapping_fragment: 'X' }, UniformsLib: { fog: {} }, ShaderLib: { lambert: { uniforms: { fogColor: {} } }, depth: { uniforms: {} } } };
  installAir(T);
  assert.ok(!Array.isArray(AIR.all), 'a plain list would be copied with a material\'s uniforms, and go stale');
  assert.equal(T.UniformsLib.fog.airAll.value, AIR.all); assert.equal(T.ShaderLib.lambert.uniforms.airAll.value, AIR.all); assert.ok(!T.ShaderLib.depth.uniforms.airAll);
  assert.ok(T.ShaderChunk.tonemapping_pars_fragment.includes('saturate( color + airUp )') && T.ShaderChunk.fog_fragment.includes('airShares(vAirWay)'));
  assert.ok(/airDry = smoothstep\(airK\.w/.test(T.ShaderChunk.tonemapping_fragment) && T.ShaderChunk.tonemapping_pars_fragment.includes('airDry * airShade.x'), 'nothing under the sea is lifted');
  const once = T.ShaderChunk.fog_fragment; installAir(T); assert.equal(T.ShaderChunk.fog_fragment, once);
  assert.deepEqual(HAZE.rgb, [0.5, 1, 1.75], 'the shader takes them as the 2nd, 4th and 7th power of one number');
  for (const v of [HAZE.bend, ...HAZE.full]) assert.ok(T.ShaderChunk.fog_pars_fragment.includes(String(v)), 'the shader has ' + v);
  const c = { r: 0.4, g: 0.5, b: 0.6 }; setAir({ DL: { horizon: c, toward: c, sun: c, glow: 0.5 }, SUN: { x: 0, y: 1, z: 0 }, sea: 3, under: true });
  assert.equal(AIR.all[2], 0, 'under the sea the old fog runs'); assert.equal(AIR.all[3], 3); assert.deepEqual([...AIR.all.slice(4)].map((v) => +v.toFixed(4)), [0.4, 0.5, 0.6, 0.4, 0.5, 0.6, 0.2, 0.25, 0.3, 0, 1, 0]);
});
test('where there is no tone curve (an off-screen picture, a material not tone mapped) airDry, declared with the curve, is not used', () => {
  // (test 4 has put it in; a small preprocessor: the lines left standing with only these words defined)
  const src = readFileSync(fileURLToPath(new URL('../air.js', import.meta.url)), 'utf8'), T = { ShaderChunk: {}, UniformsLib: { fog: {} }, ShaderLib: {} };
  T.ShaderChunk = { tonemapping_pars_fragment: 'uniform float toneMappingExposure;\ncolor = ACESInputMat * color;\n\tcolor = RRTAndODTFit( color );\n\tcolor = ACESOutputMat * color;\n\treturn saturate( color );', tonemapping_fragment: '' };
  new Function(src.replace(/^export /gm, '') + '\nreturn installAir;')()(T);
  const left = (text, words) => { const on = [], out = []; for (const l of text.split('\n')) { const t = l.trim(), is = (e) => (/!\s*defined/.test(e) ? !words.includes(e.match(/\( (\w+) \)/)[1]) : words.includes((e.match(/\( (\w+) \)/) || e.match(/(\w+)$/))[1]));
    if (/^#if(def)? /.test(t)) { const v = is(t.replace(/^#if(def)? /, '')); on.push([v, v]); } else if (/^#elif/.test(t)) { const k = on.at(-1); k[0] = !k[1] && is(t); k[1] ||= k[0]; } else if (/^#else/.test(t)) { const k = on.at(-1); k[0] = !k[1]; } else if (/^#endif/.test(t)) on.pop(); else if (on.every((k) => k[0])) out.push(l.replace(/\/\/.*/, '')); } assert.equal(on.length, 0); return out.join('\n'); };
  const both = T.ShaderChunk.tonemapping_fragment + '\n' + T.ShaderChunk.fog_fragment;
  for (const w of [['USE_FOG'], ['USE_FOG', 'AIR_NOLIFT'], ['AIR_NOLIFT']]) { assert.ok(!left(both, w).includes('airDry'), w + ': ' + left(both, w)); assert.ok(left(both, [...w, 'TONE_MAPPING']).includes('airDry'), w + ' with a curve'); }
  assert.ok(!left(both, ['USE_FOG', 'TONE_MAPPING']).includes('0.25'), 'on the screen nothing more is asked');
});
test('the rock is a paler grey limestone: light, hardly any colour, its beds still told apart', () => {
  const C = looks();
  for (const k of ['hard', 'soft', 'cap']) { const c = C[k]; assert.ok(light(c) > 0.15 && light(c) < 0.5, k + ' ' + light(c)); assert.ok(Math.max(...c) / Math.min(...c) < 1.35, k + ' is grey: ' + LOOK[k]); }
  assert.ok(light(C.hard) > light(C.soft) * 1.4 && light(C.soft) > light(C.stripe) * 1.5);
});
test('on the island: a face as steep as a wall is bare and pale, a wooded slope wears the wood\'s floor', async () => {
  const L = await loadLand('dino-island-seed7', lands), F = forestCount(L), C = looks(), o = [0, 0, 0], wall = [0, 0], slope = [0, 0];
  for (let k = 0; k < L.n * L.n; k += 5) {
    const s = L.slope[k], w = L.kind[k] !== 3 && L.kind[k] !== 4 ? null : s > 80 ? wall : s > 45 && s < 60 && F[k] > 0 ? slope : null; if (!w) continue;
    cellColour(L, k, C, F, o, 0); w[0] += light(o); w[1]++;
  }
  assert.ok(wall[1] > 500 && slope[1] > 500); assert.ok(wall[0] / wall[1] > 2.5 * slope[0] / slope[1], 'wall ' + wall[0] / wall[1] + ' slope ' + slope[0] / slope[1]);
});
test('whole hillsides: level ground takes the sun as it did, a slope facing it more, one facing away far less, all day long', async () => {
  const L = await loadLand('dino-island-seed7', lands), B = broadSlopes(L), sun = (e, a) => [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
  for (const e of [0.1, 0.4, 0.9, 1.4]) assert.ok(Math.abs(landShare(0, 0, sun(e, 1)) - 1) < 1e-12, 'level ground: as before at any hour');
  const n = [Math.sin(0.6), 0]; assert.ok(landShare(...n, sun(0.6, 0)) > 1.2); assert.ok(landShare(...n, sun(0.6, Math.PI)) < 0.35);
  assert.ok(landShare(0, n[0], sun(0.6, Math.PI / 2)) > 1.2 && landShare(0, n[0], sun(0.6, -Math.PI / 2)) < 0.35, 'north and south as east and west');
  // (the island's own hills, morning and afternoon: a good share lit, a good share shaded, and the sides change over)
  const T = L.trees, am = sun(0.7, 0.4), pm = sun(0.7, 0.4 + Math.PI); let a = 0, b = 0, swap = 0, m = 0;
  for (let t = 0; t < T.length; t += 6 * 37) { const s = slopeAt(B, L, T[t], T[t + 1]), p = landShare(...s, am), q = landShare(...s, pm); m++; if (p > 1.1) a++; if (p < 0.7) b++; if ((p > 1.1 && q < 0.8) || (q > 1.1 && p < 0.8)) swap++; }
  assert.ok(a / m > 0.15 && b / m > 0.15, 'lit ' + a / m + ' shaded ' + b / m); assert.ok(swap / m > 0.3, 'the sides change over through the day: ' + swap / m);
  // (no line across a hillside: trees 5 m apart are lit alike; only a knife ridge, 70 m down on both sides, changes faster)
  const d = []; for (let z = -1200; z <= 1200; z += 100) for (let x = -1200; x < 1200; x += 5) d.push(Math.abs(landShare(...slopeAt(B, L, x, z), am) - landShare(...slopeAt(B, L, x + 5, z), am))); d.sort((p, q) => p - q);
  assert.ok(d[d.length >> 1] < 0.02 && d[Math.floor(d.length * 0.99)] < 0.2 && d[d.length - 1] < 0.6, 'steps in 5 m: middle ' + d[d.length >> 1] + ', one in a hundred ' + d[Math.floor(d.length * 0.99)] + ', most ' + d[d.length - 1]);
});
test('the plants\' shaders use the tested sum, whole tree and picture alike, and only where it is asked for', () => {
  const src = read('../../flora/lib/flora.js'), gl = read('../../flora/lib/landlight.js'), pl = read('../plants.js');
  assert.equal(src.split('vLand = floraLand(base.xz);').length - 1, 2, 'the whole plant and its picture'); assert.equal(src.split('alb * (SUN_COL * diff + sky)').length - 1, 2);
  assert.ok(gl.includes('clamp(1.0 + ${LAND_GAIN} * d / max(uSunDir.y, uLandK.y), uLandK.z, uLandK.w)')); assert.equal(LAND_K[0], 0, 'no land handed over: lit as on the level');
  assert.ok(pl.includes('landLight: true') && pl.includes('flora.setLand('));
});
