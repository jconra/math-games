// HERDS OF DEER ON SOME OF THE WORLDS (CRITTERS 1; the game's maker, 2026-11-30: "Some could even have some deer or
// something too", and "Yeah the deer idea sounds good"): the plain rules, src/planet/herdsplan.js. Which worlds, where
// they live (from the seed; never on what a deer must not stand on), one herd in sight of the ramp's foot, a bolt from
// any side ends on ground fit to stand on, the ship coming down clears them off, the ground's repeat, and a world without
// herds makes none and fetches nothing. Mathwood Valley's deer read the very numbers they read before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeLand, WIDTH, LANDING } from '../src/planet/land.js';
import { KINDS, kindOf, worldOf, kindById } from '../src/planet/kinds.js';
import { rng } from '../src/planet/noise.js';
import { wreckSite } from '../src/planet/wreck.js';
import { HERDS, HERD_WORLDS, HERD_QUALITY, herdWorld, herdHomes, makeHerdsPlan, standTest, inSight, waterDepth } from '../src/planet/herdsplan.js';
import { DEER_WAYS, DEER_TASKS, DOE_TINTS, DEER_VEER } from '../../mathwood-valley/src/deerways.js';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const wrap = (d) => d - WIDTH * Math.round(d / WIDTH);
const dist = (a, b) => Math.hypot(wrap(a.x - b.x), wrap(a.z - b.z));
const MEADOW = kindById('meadow');
// (the deer's worlds: the rest have Mathwood's other animals, tests/wildlife.test.mjs)
const DEER_KEYS = Object.keys(HERD_WORLDS).filter((k) => HERD_WORLDS[k].animal === 'deer');
// the first `n` seeds of a world: 'meadow:0', 'meadow:3' or 'meadow:earth'
function seedsOf(key, n) {
  const out = [];
  for (let s = 1; out.length < n && s < 100000; s++) {
    const K = kindOf(s); if (K.id !== 'meadow') continue;
    const W = worldOf(s, K); if (`meadow:${W.familiar ? 'earth' : W.look}` === key) out.push(s);
  }
  return out;
}
// a calm run of the plan: `secs` seconds at 30 a second
const run = (P, secs, o = {}) => { for (let i = 0; i < secs * 30; i++) P.step(1 / 30, { quality: 'high', ...o }); };
const settled = (P) => P.herds.every((H) => H.state === 'calm' || H.state === 'alert');

test('the deer are on the Pond meadow, the Lake meadow and the Earth-coloured meadow only, never the moon', () => {
  assert.deepEqual(DEER_KEYS.sort(), ['meadow:0', 'meadow:3', 'meadow:earth']);
  // the brief's own seeds: 23 the Pond meadow, 5 the Lake meadow, 50 the Earth-coloured meadow
  for (const [s, name] of [[23, 'Pond meadow'], [5, 'Lake meadow'], [50, 'Earth meadow']]) {
    assert.equal(worldOf(s, kindOf(s)).world.name, name); assert.ok(herdWorld(s), `${name} has herds`);
  }
  let withHerds = 0;
  for (let s = 1; s <= 3000; s++) {
    const K = kindOf(s), W = worldOf(s, K), has = (herdWorld(s, K) || {}).animal === 'deer';
    const should = K.id === 'meadow' && (W.familiar || W.look === 0 || W.look === 3);
    assert.equal(has, should, `seed ${s}: ${K.id} ${W.world ? W.world.name : ''}`);
    if (has) withHerds++;
  }
  assert.ok(withHerds > 100, 'some worlds have herds: ' + withHerds);
  // the Earth-coloured meadow's deer in their own colours; the strange worlds' turned to a leaf colour of theirs
  assert.equal(HERD_WORLDS['meadow:earth'].coat, null);
  assert.ok(Number.isInteger(HERD_WORLDS['meadow:0'].coat) && Number.isInteger(HERD_WORLDS['meadow:3'].coat));
  // (the game's maker: "I would probably make the deer not quite so blue": the Pond meadow's teal deer a soft teal-grey,
  // their coat's colour kept at under half the deer's own; the Lake meadow's orange ones as they were)
  assert.ok(HERD_WORLDS['meadow:0'].sat <= 0.5 && HERD_WORLDS['meadow:3'].sat === undefined);
  assert.match(read('src/planet/herdsplan.js'), /sat: entry\.sat \?\? COAT\.sat/);
  // (the table is this module's, keyed by kind and colour set; kinds.js knows nothing of the herds)
  assert.doesNotMatch(read('src/planet/kinds.js'), /herd|deer/i);
});

test('the same seed makes the same herds; 4 to 7 of them, a stag and 2 to 4 does each', () => {
  for (const s of [23, 5, 50]) {
    const a = herdHomes(makeLand(s)), b = herdHomes(makeLand(s));
    assert.deepEqual(a, b, 'seed ' + s);
    assert.ok(a.length >= HERDS.count[0] && a.length <= HERDS.count[1], `seed ${s}: ${a.length} herds`);
    for (const h of a) assert.ok(h.does >= 2 && h.does <= 4);
    const P = makeHerdsPlan(makeLand(s), { rand: rng(1) });
    for (const H of P.herds) { assert.equal(H.deer[0].kind, 'stag'); assert.ok(H.deer.slice(1).every((d) => d.kind === 'deer')); }
  }
  assert.notDeepEqual(herdHomes(makeLand(23)), herdHomes(makeLand(5)));
});

// THE MEDIC'S WAY DOWN as src/rescue.js plots and flies it (SITE: from 420 m off on the side away from the wreck's site,
// 140 m up (90 over the ground at least), cruising at 34 m/s eased in and out, kept 24 m over the ground but for the end;
// held 2.4 s at 26 m over the landing place; down in 7 s; then standing), the herds stepped as the game steps them
// (the camera with the ship). Then: is the ramp's herd in sight of the ramp's foot, 45 to 150 m off, not behind the wreck?
const smoother = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * t * (t * (t * 6 - 15) + 10); };
const easeK = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
function flyDown(land, dt = 1 / 15) {
  const L = land.landing, g = (x, z) => land.heightAt(x, z), site = wreckSite(land, land.seed);
  const wx = site.x - L.x, wz = site.z - L.z, wl = Math.hypot(wx, wz) || 1, dx = wx / wl, dz = wz / wl;
  const P = makeHerdsPlan(land, { rand: rng(land.seed) }), H = P.herds[0];
  if (!H || !H.ramp) return { ok: false, why: 'no ramp herd' };
  const from = { x: L.x - dx * 420, z: L.z - dz * 420 }; from.y = Math.max(L.y + 140, g(from.x, from.z) + 90);
  const hover = { x: L.x, y: L.y + 26, z: L.z }, flyT = Math.hypot(from.x - hover.x, from.y - hover.y, from.z - hover.z) / 34 * 1.5 + 2;
  const step = (p) => P.step(dt, { quality: 'high', eye: p, ship: p });
  for (let t = 0; t <= flyT; t += dt) { const k = smoother(t / flyT); const p = { x: from.x + (hover.x - from.x) * k, y: from.y + (hover.y - from.y) * k, z: from.z + (hover.z - from.z) * k }; p.y = Math.max(p.y, g(p.x, p.z) + 24 * (1 - easeK((k - 0.85) / 0.15))); step(p); }
  for (let t = 0; t < 2.4; t += dt) step({ x: hover.x, y: hover.y + Math.sin(t * 2.2) * 0.08, z: hover.z });
  for (let t = 0; t <= 7; t += dt) { const k = easeK(t / 7); step({ x: L.x, y: hover.y + (g(L.x, L.z) - hover.y) * k, z: L.z }); }
  const gy = g(L.x, L.z); for (let t = 0; t < 4; t += dt) step({ x: L.x, y: gy, z: L.z });
  // (from the ramp's foot: on the wreck's side of the Medic, HERDS.foot metres toward it; the Medic's hull behind her,
  // about the way in; the wreck ahead)
  const F = { x: L.x + dx * HERDS.foot, z: L.z + dz * HERDS.foot }, d = dist(H.mid, F);
  const sx = H.mid.x - F.x, sz = H.mid.z - F.z, cx = site.x - F.x, cz = site.z - F.z, u = Math.max(0, Math.min(1, (cx * sx + cz * sz) / (sx * sx + sz * sz || 1)));
  const behind = Math.hypot(cx - u * sx, cz - u * sz) < 15;
  const off = Math.acos(Math.max(-1, Math.min(1, ((H.mid.x - L.x) * dx + (H.mid.z - L.z) * dz) / (dist(H.mid, L) || 1)))) * 180 / Math.PI, medic = off > 155;
  const sightOk = inSight(land, F.x, F.z, H.mid.x, H.mid.z);
  const ok = d >= HERDS.fromFoot - 1 && d <= 150 && sightOk && !behind && !medic;
  return { ok, bolted: H.flight > 0, why: `${d.toFixed(0)} m${sightOk ? '' : ', out of sight'}${behind ? ', behind the wreck' : ''}${medic ? ', behind the Medic' : ''}${H.flight ? ', bolted' : ''}` };
}

// what a home must never be on (the same readers the rules use, checked again here plainly)
function homeFaults(land, h) {
  const out = [], P = land.width, S = land.landing, T = land.trees;
  if (land.slopeAt(h.x, h.z) > HERDS.home.slope) out.push('steep');
  if (land.rockAt(h.x, h.z) > HERDS.home.rock) out.push('rock');
  if (land.growthAt(h.x, h.z) < HERDS.home.growth) out.push('bare');
  if (land.landingAt(h.x, h.z) >= 0.999 || dist(h, S) < LANDING.flat + 10) out.push('on the landing place');
  for (const f of land.raised) if (dist(h, f) < (f.reach || f.r)) out.push('on a ' + f.type);
  for (let k = 0; k < T.length; k += 6) if (Math.hypot(wrap(T[k] - h.x), wrap(T[k + 2] - h.z)) < HERDS.home.trees - 0.01) { out.push('by a tree'); break; }
  if (waterDepth(land, h.x, h.z) > 0) out.push('in water');
  return out;
}
test('homes never on what they must not stand on: seeds 1 to 300 of each herd world (lands of 256 samples)', () => {
  let herds = 0, ramp = 0, seen = 0, worlds = 0, bolted = 0, coarse = 0; const lost = [];
  for (const key of DEER_KEYS) {
    for (const s of seedsOf(key, 300)) {
      const land = makeLand(s, { n: 256 }), homes = herdHomes(land);
      worlds++; herds += homes.length;
      for (const h of homes) assert.deepEqual(homeFaults(land, h), [], `seed ${s} ${h.id} at ${h.x.toFixed(0)}, ${h.z.toFixed(0)}`);
      for (let i = 0; i < homes.length; i++) for (let j = i + 1; j < homes.length; j++) assert.ok(dist(homes[i], homes[j]) >= HERDS.apart - 0.01, `seed ${s}: two homes too near`);
      if (homes.length && dist(homes[0], land.landing) <= HERDS.ramp[1] + 0.01) { ramp++; if (inSight(land, land.landing.x, land.landing.z, homes[0].x, homes[0].z)) seen++; }
      // THE MEDIC'S OWN WAY DOWN (round two), flown as src/rescue.js plots it: at touchdown the herd by the ramp's foot
      // is still there, in sight of the ramp's foot and not behind the wreck
      // (a land of 256 samples is coarser than the game's: where it says out of sight, the game's own land is asked)
      let t = flyDown(land);
      if (!t.ok) { coarse++; t = flyDown(makeLand(s)); }
      if (t.bolted) bolted++;
      if (!t.ok) lost.push(`${s}: ${t.why}`);
    }
  }
  console.log(`  ${worlds} worlds, ${herds} herds (${(herds / worlds).toFixed(1)} a world), a herd by the ramp's foot on ${ramp} (in sight of it on ${seen}); the Medic's way down: that herd bolted on ${bolted}, gone from sight at touchdown on ${lost.length} (${coarse} asked again on the game's own land)`);
  assert.deepEqual(lost, [], 'the herd by the ramp\'s foot in sight at touchdown on every herd world');
  assert.ok(herds / worlds >= 4, 'about 4 to 7 herds a world');
  assert.ok(ramp / worlds >= 0.95, `a herd by the ramp's foot on nearly every world (${ramp} of ${worlds})`);
});

test('one herd grazes within sight of the ramp\'s foot, 45 to 150 m off (the game\'s own lands)', () => {
  for (const s of [23, 5, 50, ...seedsOf('meadow:0', 4).slice(1), ...seedsOf('meadow:3', 4).slice(1), ...seedsOf('meadow:earth', 4).slice(1)]) {
    const land = makeLand(s), homes = herdHomes(land), L = land.landing;
    assert.ok(homes.length, 'seed ' + s);
    const d = dist(homes[0], L);
    assert.ok(d >= 44 && d <= 150, `seed ${s}: the first herd ${d.toFixed(0)} m from the landing place`);
    const site = wreckSite(land, s), wl = Math.hypot(site.x - L.x, site.z - L.z), F = { x: L.x + (site.x - L.x) / wl * HERDS.foot, z: L.z + (site.z - L.z) / wl * HERDS.foot };
    assert.ok(inSight(land, F.x, F.z, homes[0].x, homes[0].z), `seed ${s}: in sight of the ramp's foot`);
  }
});

test('a bolt from any side ends on ground fit to stand on (and the ground under each deer all the way)', () => {
  for (const s of [23, 5, 50]) {
    const land = makeLand(s), stand = standTest(land);
    for (let side = 0; side < 12; side++) {
      const P = makeHerdsPlan(land, { rand: rng(side + 1) }), a = side * Math.PI / 6;
      for (const H of P.herds) {
        const at = { x: H.mid.x + Math.sin(a) * 20, z: H.mid.z + Math.cos(a) * 20 };
        P.scare(H, at.x, at.z);
      }
      let bad = 0;
      for (let i = 0; i < 30 * 20; i++) {
        P.step(1 / 30, { quality: 'high', eye: { x: 1e5, z: 1e5 } });   // (every herd hidden: a running one steps anyway)
        if (i % 10 === 0) for (const H of P.herds) for (const d of H.deer) if (!stand(d.x, d.z)) bad++;
      }
      assert.equal(bad, 0, `seed ${s}, side ${side}: a deer on ground it must not stand on`);
      assert.ok(settled(P), `seed ${s}, side ${side}: they settle again`);
      for (const H of P.herds) {
        assert.ok(H.flight >= 1);
        for (const d of H.deer) {
          assert.ok(land.slopeAt(d.x, d.z) <= HERDS.steep, 'not on a cliff');
          assert.ok(waterDepth(land, d.x, d.z) <= HERDS.hoof, 'not in deep water');
          assert.ok(dist(d, land.landing) >= HERDS.pad, 'not on the landing place');
        }
      }
    }
  }
});

test('the player coming on foot: heads up, then they bound away, settle further off and graze again; chased far, they drift home', () => {
  const land = makeLand(23), P = makeHerdsPlan(land, { rand: rng(7) }), H = P.herds[0];
  const home = { ...H.home };
  // standing 35 m off: heads up
  const dir = { x: 0.6, z: 0.8 };
  let at = { x: H.mid.x - dir.x * 35, z: H.mid.z - dir.z * 35 };
  run(P, 0.5, { at, speed: 0, eye: at });
  assert.equal(H.state, 'alert');
  for (const d of H.deer) assert.equal(d.task, 'Idle');
  // walking on at them: off they go, bounding
  for (let i = 0; i < 90 && H.state !== 'flee'; i++) { at = { x: at.x + dir.x * 0.08, z: at.z + dir.z * 0.08 }; P.step(1 / 30, { at, speed: 2.4, eye: at, quality: 'high' }); }
  assert.equal(H.state, 'flee');
  run(P, 1.5, { at, speed: 0, eye: at });
  assert.ok(Math.max(...H.deer.map((d) => d.v)) > 5, 'bounding');
  run(P, 20, { at: null, eye: at });
  assert.equal(H.state, 'calm');
  assert.ok(dist(H.mid, at) > 40, 'settled further off');
  // chased far from home (left where a long chase would leave it, 250 m off on open ground), then left alone: it
  // drifts back toward home
  let spot = null;
  for (let a = 0; a < 64 && !spot; a++) { const x = home.x + Math.cos(a * 0.7) * 250, z = home.z + Math.sin(a * 0.7) * 250; if (P.canStand(x, z)) spot = { x, z }; }
  H.mid = { ...spot }; for (const d of H.deer) { d.x = spot.x; d.z = spot.z; d.goal = null; } H.moveT = 0;
  const far = dist(H.mid, home);
  run(P, 120, { eye: { x: spot.x, z: spot.z } });
  assert.ok(dist(H.mid, home) < far - 40, `drifts home: ${far.toFixed(0)} m -> ${dist(H.mid, home).toFixed(0)} m`);
});

test('the ship coming down near them sends them off: none under it, its ramp or where it stands', () => {
  for (const s of [23, 5, 50]) {
    const land = makeLand(s), P = makeHerdsPlan(land, { rand: rng(3) }), H = P.herds[0];
    // the ship coming down right over the herd by the ramp's foot (a pilot setting down by hand), low over it
    const ship = { x: H.mid.x + 5, z: H.mid.z - 3 };
    for (let y = 120; y > 2; y -= 1) P.step(1 / 30, { quality: 'high', eye: ship, ship: { x: ship.x, y: land.heightAt(ship.x, ship.z) + y, z: ship.z } });
    assert.equal(H.state, 'flee', 'seed ' + s);
    // down: it stands there; where it really came down is land.start
    land.start = { x: ship.x, z: ship.z };
    for (let i = 0; i < 30 * 25; i++) P.step(1 / 30, { quality: 'high', eye: ship, ship: { x: ship.x, y: land.heightAt(ship.x, ship.z) + 1, z: ship.z } });
    for (const d of H.deer) {
      assert.ok(dist(d, ship) >= HERDS.ship.under, `seed ${s}: a deer ${dist(d, ship).toFixed(1)} m from the ship`);
      assert.ok(dist(d, land.start) >= HERDS.pad, `seed ${s}: not by its ramp`);
    }
    assert.ok(dist(H.mid, ship) >= HERDS.ship.near - 1, `seed ${s}: settled ${dist(H.mid, ship).toFixed(0)} m off`);
    // and never a herd's spot on the landing place, whatever the ship does
    for (const H2 of P.herds) for (const d of H2.deer) assert.ok(dist(d, land.landing) >= HERDS.pad);
    delete land.start;
  }
});

test('the ship coming down on the landing place: the herd by the ramp\'s foot looks up and stays, so she sees it as she steps out', () => {
  for (const s of [23, 5, 50]) {
    const land = makeLand(s), P = makeHerdsPlan(land, { rand: rng(5) }), H = P.herds[0], L = land.landing;
    let looked = false;
    for (let y = 150; y > 0; y -= 0.5) { P.step(1 / 30, { quality: 'high', eye: L, ship: { x: L.x, y: L.y + y, z: L.z } }); if (H.state === 'alert') looked = true; }
    assert.ok(looked, `seed ${s}: heads came up`);
    assert.notEqual(H.state, 'flee', `seed ${s}: it stays`);
    for (let i = 0; i < 30 * 20; i++) P.step(1 / 30, { quality: 'high', eye: L, ship: { x: L.x, y: L.y, z: L.z } });
    assert.equal(H.state, 'calm', `seed ${s}: grazing again once the ship is down`);
    const d = dist(H.mid, L);
    assert.ok(d >= 44 && d <= 150, `seed ${s}: still ${d.toFixed(0)} m from the ramp's foot`);
  }
});

test('water: deeper than a hoof is never stood in (land.waterAt is the water\'s height; its depth that less the ground\'s), on a land with a low lake', () => {
  // (an Earth meadow, seed 384, on a land of 512 samples: one of its lakes' surface at 0.089 m, the reviewer's case;
  // seed 50's, at 0.039 m when the reviewer found it, is no longer low since a lake's level is taken from its whole bank)
  const land = makeLand(384, { n: 512 }), stand = standTest(land);
  assert.ok(land.lakes && land.lakes.length, 'seed 384 has its lakes');
  let wet = 0, deep = 0, low = null, lowDeep = 0;
  for (const b of land.lakes) {
    // (the one the first reading got wrong: its surface just over 0, so its height read as a depth said 'shallow')
    const isLow = b.level > 0 && b.level <= HERDS.hoof; if (isLow) low = b;
    for (let i = 0; i < 300; i++) {
      const a = i * 2.39996, r = Math.sqrt(i / 300) * b.reach, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r;
      const w = land.waterAt(x, z), dep = Number.isFinite(w) ? Math.max(0, w - land.heightAt(x, z)) : 0;
      assert.ok(Math.abs(waterDepth(land, x, z) - dep) < 1e-9, `depth at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      if (dep > 0) wet++;
      if (dep > HERDS.hoof) { deep++; if (isLow) lowDeep++; assert.equal(stand(x, z), false, `a deer in ${dep.toFixed(2)} m of water`); }
    }
  }
  console.log(`  seed 384: ${land.lakes.length} lakes, the low one's surface at ${low ? low.level.toFixed(3) : '-'} m with ${lowDeep} spots in it deeper than a hoof; ${wet} spots wet, ${deep} deeper than a hoof, none stood in`);
  assert.ok(low && lowDeep > 0, 'a low lake, with water deeper than a hoof in it');
  // (no water: none)
  assert.equal(waterDepth({ waterAt: () => -Infinity, heightAt: () => 3 }, 0, 0), 0);
});

test('a ship held up over the land is not coming down: under it the herds go back to grazing', () => {
  for (const s of [23, 50]) {
    const land = makeLand(s), P = makeHerdsPlan(land, { rand: rng(2) }), H = P.herds[0];
    // (held 37 m over the ground 70 m from the herd, bobbing a little, as the exploring run's Explorer holds)
    const sx = H.mid.x + 70, sz = H.mid.z, gy = land.heightAt(sx, sz) + 37;
    let alert = 0;
    for (let t = 0; t < 60; t += 1 / 30) { P.step(1 / 30, { quality: 'high', eye: { x: sx, z: sz }, ship: { x: sx, y: gy + Math.sin(t * 1.6) * 0.12, z: sz } }); if (H.state === 'alert') alert += 1 / 30; }
    assert.equal(H.flight, 0, `seed ${s}: no bolt`);
    assert.ok(alert < 3, `seed ${s}: heads up ${alert.toFixed(1)} s of 60`);
    assert.equal(H.state, 'calm');
    // (and coming down there after all: heads up)
    for (let y = 37; y > 3; y -= 0.1) P.step(1 / 30, { quality: 'high', eye: { x: sx, z: sz }, ship: { x: sx, y: land.heightAt(sx, sz) + y, z: sz } });
    assert.ok(H.state === 'alert' || H.state === 'flee', `seed ${s}: ${H.state} as it comes down`);
  }
});

test('the land repeats: a herd sees the player at a copy of the ground, and is drawn at the nearest copy', () => {
  const land = makeLand(5), P = makeHerdsPlan(land, { rand: rng(2) }), H = P.herds[0];
  const at = { x: H.mid.x + 30 + WIDTH, z: H.mid.z - WIDTH * 2 };    // (30 m off, two copies over)
  run(P, 0.3, { at, speed: 0, eye: at });
  assert.equal(H.state, 'alert');
  assert.ok(H.dist < 40 && H.show, 'near and shown at the copy: ' + H.dist);
  // the herd's homes in the land's own square
  for (const h of herdHomes(land)) assert.ok(Math.abs(h.x) <= WIDTH / 2 && Math.abs(h.z) <= WIDTH / 2);
  // a fright near the land's edge carries them over it, and the readers follow (the same ground on the other side)
  const stand = standTest(land);
  assert.equal(stand(H.mid.x, H.mid.z), stand(H.mid.x + WIDTH, H.mid.z - WIDTH));
});

test('cheap, Mathwood\'s way, thinned by the quality level: far herds hidden, middling ones every third frame, shadows near', () => {
  const land = makeLand(23), P = makeHerdsPlan(land, { rand: rng(4) }), H = P.herds[0];
  const eyeAt = (d) => ({ x: H.mid.x + d, z: H.mid.z });
  // (grazing: every second frame near, every third further off)
  P.step(1 / 30, { quality: 'high', eye: eyeAt(20) });
  assert.ok(H.show && H.shadows && H.every === HERDS.nearEvery, 'grazing near: every second frame');
  P.step(1 / 30, { quality: 'high', eye: eyeAt(50) });
  assert.ok(H.show && !H.shadows && H.every === DEER_WAYS.midEvery, 'grazing further off: every third');
  // (on the move: every frame near, every second to mid, every third past it: Mathwood's past mid)
  P.scare(H, H.mid.x - 10, H.mid.z);
  P.step(1 / 30, { quality: 'high', eye: eyeAt(20) }); assert.equal(H.every, 1);
  P.step(1 / 30, { quality: 'high', eye: eyeAt(50) }); assert.equal(H.every, HERDS.nearEvery);
  P.step(1 / 30, { quality: 'high', eye: eyeAt(120) });
  assert.ok(H.show && !H.shadows && H.every === DEER_WAYS.midEvery);
  for (const d of H.deer) { d.goal = null; d.v = 0; } H.state = 'calm';
  P.step(1 / 30, { quality: 'high', eye: eyeAt(DEER_WAYS.far + 20) });
  assert.ok(!H.show);
  P.step(1 / 30, { quality: 'low', eye: eyeAt(20) });
  assert.ok(H.show && !H.shadows, 'low: no shadows');
  assert.equal(P.herds.filter((h) => h.show).length, 1, 'low: the nearest herd only');
  assert.equal(HERD_QUALITY.low.herds, 1); assert.equal(HERD_QUALITY.low.shadows, false);
  // (fewer animals on the lower levels: the same homes)
  const lo = makeHerdsPlan(land, { rand: rng(4), most: HERD_QUALITY.low.most });
  assert.deepEqual(lo.herds.map((h) => h.home), P.herds.map((h) => h.home));
  assert.ok(lo.herds.every((h) => h.deer.length <= 3 && h.deer[0].kind === 'stag'));
  // (the drawing: shadows the planet's own kind for an animal, which the low level never draws)
  assert.match(read('src/planet/groundshadow.js'), /kind === 'animal' \? NQ\.cover/);
});

test('a world without herds makes none and fetches nothing; nobody ever has to walk round a deer', () => {
  // (the moon: every other world now has one kind of animal or another)
  const moon = KINDS.find((k) => k.id === 'moon'), moons = [];
  for (let s = 1; s < 400; s++) if (kindOf(s) === moon) { assert.equal(herdWorld(s), null); moons.push(s); }
  for (const s of moons.slice(0, 3)) { const land = makeLand(s, { n: 256 }); assert.deepEqual(herdHomes(land), []); assert.equal(makeHerdsPlan(land).herds.length, 0); }
  const herds = read('src/planet/herds.js');
  // Mathwood's animals' code and models are asked for only on a world with herds: imported when needed, never at the top
  assert.doesNotMatch(herds, /^import .*animals\.js/m);
  assert.match(herds, /import\('\.\.\/\.\.\/\.\.\/mathwood-valley\/src\/actors\/animals\.js'\)/);
  assert.match(herds, /const entry = herdWorld\(land\.seed, land\.kind\); if \(!entry\) return null;\n  const t0/);
  assert.match(herds, /const e = herdWorld\(seed, kind\); if \(e\) loadKind\(e\.animal\)/);
  // not solid: the walking out there never hears of them
  for (const f of ['src/planet/onfoot.js', 'src/walls.js', 'src/rescued.js']) assert.doesNotMatch(read(f), /herd|deer/i, f);
  // no sounds
  assert.doesNotMatch(herds + read('src/planet/herdsplan.js'), /sounds\.js|AudioContext|engines\.js|\.play\(['"][a-z]+\.(mp3|ogg|wav)/i);
});

test('Mathwood Valley\'s deer read the very numbers they read before', () => {
  // (as src/deer.js had them, frozen before they moved to src/deerways.js)
  assert.deepEqual(DEER_WAYS, { spread: 6, roam: 20, leash: 120, alert: 40, flee: 26, horse: 1.35, gallop: 9, look: 1.2, bolt: [7, 8.5], run: [55, 80], keepFrom: 150,
    calmAfter: [4, 7], walk: [0.45, 0.85], stroll: 1.5, task: [4, 11], giveUp: 12, posePace: 2.4, poseGiveUp: 7, far: 260, mid: 80, midEvery: 3, shadow: 45 });
  assert.deepEqual(DEER_TASKS, [['Eating', 4], ['Idle_Headlow', 2], ['Idle', 2], ['Idle_2', 1.5], ['walk', 2]]);
  assert.deepEqual(DOE_TINTS, [null, '#f0e2d0', '#d8c6b2', '#fff2e2', '#e4d2bc']);
  assert.deepEqual(DEER_VEER, [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.0, -2.0]);
  const deer = fs.readFileSync(new URL('../../mathwood-valley/src/deer.js', import.meta.url), 'utf8');
  assert.match(deer, /\.\.\.DEER_WAYS,\n\};/);
  assert.match(deer, /const TASKS = DEER_TASKS, VEER = DEER_VEER;/);
});
