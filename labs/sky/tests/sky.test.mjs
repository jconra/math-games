// The Sky Lab's processor-side rules (the drawing itself is checked by the rigs in the notes: every layer and the rays
// change the picture, the baked skybox shows in three.js as in the lab).   nice -n 10 node --test labs/sky/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunPath, timeForHeight, NOON_HEIGHT, coverSetting, SKY_DEFAULTS, merge, perspective, invert, mul, dirFrom } from '../sky.js';
import { PRESETS, LAB_DEFAULTS, settingsFor } from '../presets.js';
import { zip, crc32 } from '../zip.js';

test('the sun\'s day: up in the north-east, highest in the south at noon, down in the north-west', () => {
  const noon = sunPath(12);
  assert.ok(Math.abs(noon.az - 180) < 0.5, 'noon in the south, ' + noon.az);
  assert.ok(Math.abs(noon.el - NOON_HEIGHT) < 1e-9 && noon.el > 60 && noon.el < 75, 'noon height ' + noon.el);
  const rise = timeForHeight(0, false), set = timeForHeight(0, true);
  assert.ok(rise > 4.5 && rise < 6.5 && set > 17.5 && set < 19.5, `up at ${rise.toFixed(2)}, down at ${set.toFixed(2)}`);
  assert.ok(sunPath(rise).az > 45 && sunPath(rise).az < 90, 'rises north of east');
  assert.ok(sunPath(set).az > 270 && sunPath(set).az < 315, 'sets north of west');
  // the morning climbs, the afternoon falls
  for (let t = rise + 0.1; t < 12; t += 0.5) assert.ok(sunPath(t + 0.25).el > sunPath(t).el);
  for (let t = 12.1; t < set; t += 0.5) assert.ok(sunPath(t + 0.25).el < sunPath(t).el);
});

test('the time for a sun height is the time the path has the sun at that height (both sides of noon)', () => {
  for (const el of [-6, -1, 0, 2, 5, 15, 30, 50, 66]) for (const pm of [false, true]) {
    const t = timeForHeight(el, pm);
    assert.ok(Math.abs(sunPath(t).el - el) < 1e-6, `${el}° ${pm ? 'evening' : 'morning'}: ${sunPath(t).el}`);
    assert.equal(t > 12, pm);
  }
  // turning the path turns only the direction
  const a = sunPath(9, 0), b = sunPath(9, 40);
  assert.equal(a.el, b.el); assert.ok(Math.abs(((b.az - a.az + 360) % 360) - 40) < 1e-9);
});

test('"Covers" goes through the measured tables: rising with the share, from none to all', () => {
  for (const id of ['alto', 'cumulus', 'storm']) {
    let last = -Infinity;
    for (let s = 0; s <= 1.0001; s += 0.02) { const c = coverSetting(id, s); assert.ok(c >= last - 1e-12, `${id} at ${s.toFixed(2)}`); last = c; }
    assert.ok(coverSetting(id, 1) > coverSetting(id, 0.5) && coverSetting(id, 0.5) > coverSetting(id, 0.05), id);
  }
  // the high wisps are a sheet: their cover is used as it is
  assert.equal(coverSetting('cirrus', 0.37), 0.37);
});

test('every ready-made sky is whole: every setting there, in range, its sun where it was set', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' && !Array.isArray(v) ? keys(v, p + k + '.') : [p + k]);
  const want = keys(LAB_DEFAULTS).sort();
  assert.deepEqual(PRESETS.map((p) => p.id), ['sunrise', 'midday', 'golden', 'stormy', 'overcast', 'dusk']);
  for (const p of PRESETS) {
    const S = settingsFor(p.id);
    assert.deepEqual(keys(S).sort(), want, p.id + ' has every setting and no others');
    for (const id of ['cirrus', 'alto', 'cumulus', 'storm']) {
      assert.ok(S[id].cover >= 0 && S[id].cover <= 1, `${p.id} ${id} cover`);
      assert.ok(S[id].height > 0 && S[id].size > 0, `${p.id} ${id} size`);
    }
    assert.ok(S.sun.time >= 4.5 && S.sun.time <= 21.5, p.id + ' time on the slider');
    for (const v of [p.view, ...Object.values(p.views || {})]) assert.ok(v.pos.length === 3 && v.fov > 20 && v.fov < 100, p.id + ' view');
  }
  // the sun heights the skies were made with
  const el = (id) => sunPath(settingsFor(id).sun.time, settingsFor(id).sun.turn);
  assert.ok(Math.abs(el('sunrise').el - 3) < 0.01 && settingsFor('sunrise').sun.time < 12, 'sunrise: 3° in the morning');
  assert.ok(Math.abs(el('stormy').el - 2) < 0.01 && Math.abs(el('stormy').az - 345) < 0.01, 'stormy: 2° at 345°');
  assert.ok(el('midday').el > 55, 'midday: high');
  // a ready-made sky leaves the defaults untouched
  assert.equal(LAB_DEFAULTS.cumulus.cover, SKY_DEFAULTS.cumulus.cover);
});

test('settings merge into the defaults, deep, without touching what is not given', () => {
  const S = merge(JSON.parse(JSON.stringify(LAB_DEFAULTS)), { alto: { cover: 0.9 }, look: { balance: -0.3 } });
  assert.equal(S.alto.cover, 0.9); assert.equal(S.alto.height, LAB_DEFAULTS.alto.height); assert.equal(S.look.balance, -0.3);
  assert.equal(JSON.stringify(merge(JSON.parse(JSON.stringify(S)), JSON.parse(JSON.stringify(S)))), JSON.stringify(S));
});

test('the matrices: a projection undone by its inverse; directions as compass and height', () => {
  const P = perspective(1, 1.5, 0.1, 100), I = mul(invert(P), P);
  for (let i = 0; i < 16; i++) assert.ok(Math.abs(I[i] - (i % 5 === 0 ? 1 : 0)) < 1e-5, 'identity at ' + i);
  const n = dirFrom(0, 0), e = dirFrom(0, 90), up = dirFrom(90, 0);
  assert.ok(Math.abs(n[2] + 1) < 1e-9 && Math.abs(e[0] - 1) < 1e-9 && Math.abs(up[1] - 1) < 1e-9, 'north -z, east +x, up +y');
});

test('the .zip of the baked faces: its records, sizes and checksums as the format has them', () => {
  assert.equal(crc32(new TextEncoder().encode('The quick brown fox jumps over the lazy dog')), 0x414fa339);
  const files = [{ name: 'px.png', data: new Uint8Array([1, 2, 3, 4, 5]) }, { name: 'light.json', data: new TextEncoder().encode('{"a":1}') }];
  const z = zip(files), v = new DataView(z.buffer);
  assert.equal(v.getUint32(0, true), 0x04034b50, 'first local record');
  const end = z.length - 22;
  assert.equal(v.getUint32(end, true), 0x06054b50, 'end record');
  assert.equal(v.getUint16(end + 10, true), 2, 'two files');
  const dirAt = v.getUint32(end + 16, true), dirLen = v.getUint32(end + 12, true);
  assert.equal(dirAt + dirLen, end, 'the directory ends where the end record starts');
  let p = dirAt;
  for (const f of files) {
    assert.equal(v.getUint32(p, true), 0x02014b50);
    assert.equal(v.getUint32(p + 16, true), crc32(f.data)); assert.equal(v.getUint32(p + 24, true), f.data.length);
    const nl = v.getUint16(p + 28, true), off = v.getUint32(p + 42, true);
    assert.equal(new TextDecoder().decode(z.subarray(p + 46, p + 46 + nl)), f.name);
    // (the file's own record, then its bytes as given)
    assert.equal(v.getUint32(off, true), 0x04034b50);
    const ln = v.getUint16(off + 26, true);
    assert.deepEqual([...z.subarray(off + 30 + ln, off + 30 + ln + f.data.length)], [...f.data]);
    p += 46 + nl;
  }
});
