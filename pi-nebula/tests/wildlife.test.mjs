// WILDLIFE ON EVERY WORLD WITH AIR (CRITTERS, round four; the game's maker, 2026-12-01: "it would be cool to bring other
// farm animals into some of the other worlds. Like maybe some chickens. I'd just not make the colors super vibrant. If
// they get colored purple or something I'd keep them pastel colors or closer to grey with a tint of blue or purple. Some
// wildlife on all the planets with an atmosphere would be nice", "I imagined the chickens on the drier worlds", and of
// the deer: "I would probably make the deer not quite so blue"): the plain rules, src/planet/herdsplan.js (which worlds,
// the colours, where they live, the sheep's and cows' ways) and src/planet/henplan.js (the hens' ways, Mathwood's town
// chickens' own). The deer's own rules: tests/herds.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeLand, WIDTH, CLEARING, kneeCap } from '../src/planet/land.js';
import { KINDS, kindOf, worldOf, kindById } from '../src/planet/kinds.js';
import { rng } from '../src/planet/noise.js';
import { wreckSite } from '../src/planet/wreck.js';
import { HERDS, HERD_WORLDS, ANIMALS, COAT, PASTEL, coatOf, herdWorld, herdHomes, makeHerdsPlan, standTest, inSight, waterDepth, SHEEP_WAYS, COW_WAYS } from '../src/planet/herdsplan.js';
import { HENS } from '../src/planet/henplan.js';
import { CHICKEN } from '../../mathwood-valley/src/chickenways.js';
import { WANDER, SHEEP_FLOCK, PADDOCK } from '../../mathwood-valley/src/pastureways.js';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const wrap = (d) => d - WIDTH * Math.round(d / WIDTH);
const dist = (a, b) => Math.hypot(wrap(a.x - b.x), wrap(a.z - b.z));
const keyOf = (s, K = kindOf(s)) => { const W = worldOf(s, K); return `${K.id}:${W.familiar ? 'earth' : W.look}`; };
// the first `n` seeds of a world ('meadow:1', 'canyon:earth', ...)
function seedsOf(key, n) { const out = []; for (let s = 1; out.length < n && s < 200000; s++) { const K = kindOf(s); if (K.worlds && keyOf(s, K) === key) out.push(s); } return out; }
const HEN_KEYS = Object.keys(HERD_WORLDS).filter((k) => HERD_WORLDS[k].animal === 'hen');
const foot = (land) => { const L = land.landing, site = wreckSite(land, land.seed), wl = Math.hypot(site.x - L.x, site.z - L.z) || 1; return { x: L.x + (site.x - L.x) / wl * HERDS.foot, z: L.z + (site.z - L.z) / wl * HERDS.foot, ux: (site.x - L.x) / wl, uz: (site.z - L.z) / wl }; };
const run = (P, secs, o = {}) => { for (let i = 0; i < secs * 30; i++) P.step(1 / 30, { quality: 'high', ...o }); };

test('one kind of animal on every world with air, the moon none: hens on the dry worlds, sheep on the Mound meadow, cows on the Boulder meadow, the deer where they were', () => {
  const want = { 'meadow:0': 'deer', 'meadow:3': 'deer', 'meadow:earth': 'deer', 'meadow:1': 'sheep', 'meadow:2': 'cow', 'meadow:4': 'hen',
    'canyon:0': 'hen', 'canyon:1': 'hen', 'canyon:2': 'hen', 'canyon:3': 'hen', 'canyon:4': 'hen', 'canyon:earth': 'hen' };
  assert.deepEqual(Object.fromEntries(Object.entries(HERD_WORLDS).map(([k, e]) => [k, e.animal])), want);
  // (by name, as the Planet Lab shows them)
  const names = {};
  for (let s = 1; s <= 3000; s++) {
    const K = kindOf(s), e = herdWorld(s, K);
    if (!K.air) { assert.equal(e, null, `seed ${s}: the moon has none`); continue; }
    assert.ok(e && ANIMALS[e.animal], `seed ${s}: ${K.id} has animals`);
    names[worldOf(s, K).world.name] = e.animal;
  }
  assert.deepEqual(names, { 'Pond meadow': 'deer', 'Lake meadow': 'deer', 'Earth meadow': 'deer', 'Mound meadow': 'sheep', 'Boulder meadow': 'cow', 'Pan meadow': 'hen',
    'Playa canyon': 'hen', 'Stack canyon': 'hen', 'Oasis canyon': 'hen', 'Boulder canyon': 'hen', 'Mound canyon': 'hen', 'Earth canyon': 'hen' });
  // (Mathwood's own models: the farm's sheep and cow, the town's three hens)
  assert.deepEqual([ANIMALS.sheep.models, ANIMALS.cow.models, ANIMALS.hen.models], [['sheep'], ['farmCow'], ['white', 'gold', 'black']]);
  assert.deepEqual([ANIMALS.deer.name, ANIMALS.sheep.name, ANIMALS.cow.name, ANIMALS.hen.name], ['Deer', 'Sheep', 'Cows', 'Hens']);
});

// a colour after the world's colours are laid on (as the shader does: herds.js; the new animals are not turned round,
// hue 0), linear in, sRGB out
const srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
function coloured([r, g, b], co) {
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [r, g, b].map((v, i) => Math.min(1, srgb(Math.max(0, (Y + (v - Y) * co.sat) * co.light * co.tint[i]))));
}
const chroma = (c) => Math.max(...c) - Math.min(...c);
test('the colours: on the strange worlds soft pastel, never bright (his answer, WILD1-1 B: "a little more colour: soft pastel ... still not bright"); on the Earth worlds their own; the Pond meadow\'s deer a soft teal-grey', () => {
  // the animals' own colours (linear): a white hen, a sheep's fleece or a cow's white, a gold hen, a hen's red comb, a black
  // hen or a sheep's face or a cow's black, a cow's pink nose
  const C = { white: [0.8, 0.8, 0.78], gold: [0.6, 0.3, 0.05], comb: [0.7, 0.02, 0.02], black: [0.03, 0.03, 0.035], nose: [0.8, 0.18, 0.22] };
  const OWN = { hen: ['white', 'gold', 'comb', 'black'], sheep: ['white', 'black'], cow: ['white', 'black', 'nose'] };
  let worlds = 0;
  for (const [key, e] of Object.entries(HERD_WORLDS)) {
    if (e.animal === 'deer') continue;
    for (const s of seedsOf(key, 8)) {
      const look = makeLand(s, { n: 64 }).palette, co = coatOf(e, look);
      if (key.endsWith(':earth')) { assert.equal(co, null, `${key}: in their own colours`); continue; }
      worlds++;
      for (const k of OWN[e.animal]) {
        const out = coloured(C[k], co);
        // (never bright: a body's colours under two fifths as vivid as a colour can be; the small bright reds, a hen's comb
        // and a cow's nose, never more vivid than their own, and under half as vivid as a colour can be)
        const limit = k === 'comb' || k === 'nose' ? Math.min(chroma(C[k].map(srgb)), 0.5) : 0.4;
        assert.ok(chroma(out) <= limit, `${key} seed ${s}: ${k} ${out.map((v) => v.toFixed(2))} too vivid (${chroma(out).toFixed(2)} > ${limit.toFixed(2)})`);
      }
      // (soft pastel: a white hen or fleece pale (its brightest at 0.85 and over) and plainly tinted, a little more than
      // the faint tint he was first shown (0.08: grey with a tint), not a full colour; and it is the world's leaf colour that shows)
      const w = coloured(C.white, co), leaf = look.leaves[e.coat];
      assert.ok(Math.max(...w) >= 0.85 && chroma(w) >= 0.15 && chroma(w) <= 0.35, `${key} seed ${s}: the white a soft pastel (${w.map((v) => v.toFixed(2))}, ${chroma(w).toFixed(2)})`);
      const [r, g, b] = w, hue = (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI + 360) % 360, off = Math.abs(((hue - leaf.hue) % 360 + 540) % 360 - 180);
      assert.ok(off < 40, `${key} seed ${s}: the tint's hue ${hue.toFixed(0)} is the leaf's ${leaf.hue.toFixed(0)}`);
    }
  }
  assert.ok(worlds >= 8 * 8);
  // (his answer as he saw it in its picture: B, its own colours kept at 0.45, drawn 0.55 of the way toward the world's)
  assert.deepEqual(PASTEL, { sat: 0.45, tint: 0.55, light: 1.1 });
  // THE DEER: the Pond meadow's kept nearer grey than the deer's own coat (its teal), the Lake meadow's and Earth's as they were
  const pond = coatOf(HERD_WORLDS['meadow:0'], { leaves: [{ hue: 280 }, { hue: 315 }, { hue: 195 }] });
  assert.ok(pond.sat <= 0.5 && pond.sat < COAT.sat, 'the Pond meadow\'s deer: a soft teal-grey, not a bright teal');
  assert.equal(coatOf(HERD_WORLDS['meadow:3'], { leaves: [{ hue: 215 }, { hue: 245 }, { hue: 30 }] }).sat, COAT.sat);
  assert.deepEqual(coatOf(HERD_WORLDS['meadow:earth'], null), { hue: 0, sat: 1, light: COAT.light, tint: [1, 1, 1] });
  assert.deepEqual(COAT, { hue: 30, sat: 1.2, light: 1.3 });
});

// THE MEDIC'S WAY DOWN (as tests/herds.test.mjs flies it, src/rescue.js's plot), then `after` seconds standing (she steps
// out about then): where is the ramp's herd or flock?
const smoother = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * t * (t * (t * 6 - 15) + 10); };
const easeK = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
function flyDown(land, { dt = 1 / 15, after = 4 } = {}) {
  const L = land.landing, g = (x, z) => land.heightAt(x, z), site = wreckSite(land, land.seed);
  const wx = site.x - L.x, wz = site.z - L.z, wl = Math.hypot(wx, wz) || 1, dx = wx / wl, dz = wz / wl;
  const P = makeHerdsPlan(land, { rand: rng(land.seed) }), H = P.herds[0];
  if (!H || !H.ramp) return { ok: false, why: 'no ramp herd' };
  const from = { x: L.x - dx * 420, z: L.z - dz * 420 }; from.y = Math.max(L.y + 140, g(from.x, from.z) + 90);
  const hover = { x: L.x, y: L.y + 26, z: L.z }, flyT = Math.hypot(from.x - hover.x, from.y - hover.y, from.z - hover.z) / 34 * 1.5 + 2;
  const ran = new Set(), step = (p) => { P.step(dt, { quality: 'high', eye: p, ship: p }); for (const c of H.deer) if (c.state === 'run') ran.add(c); };
  for (let t = 0; t <= flyT; t += dt) { const k = smoother(t / flyT); const p = { x: from.x + (hover.x - from.x) * k, y: from.y + (hover.y - from.y) * k, z: from.z + (hover.z - from.z) * k }; p.y = Math.max(p.y, g(p.x, p.z) + 24 * (1 - easeK((k - 0.85) / 0.15))); step(p); }
  for (let t = 0; t < 2.4; t += dt) step({ x: hover.x, y: hover.y + Math.sin(t * 2.2) * 0.08, z: hover.z });
  for (let t = 0; t <= 7; t += dt) { const k = easeK(t / 7); step({ x: L.x, y: hover.y + (g(L.x, L.z) - hover.y) * k, z: L.z }); }
  const gy = g(L.x, L.z); for (let t = 0; t < after; t += dt) step({ x: L.x, y: gy, z: L.z });
  return { P, H, F: { x: L.x + dx * HERDS.foot, z: L.z + dz * HERDS.foot }, ran: ran.size };
}

// what a hen must never stand on (the readers the rules use, asked again plainly)
function henFaults(land, c) {
  const out = [], S = land.landing;
  if (land.slopeAt(c.x, c.z) > HERDS.steep) out.push('steep');
  if (land.rockAt(c.x, c.z) > HERDS.rock) out.push('rock');
  if (land.landingAt(c.x, c.z) >= 0.999) out.push('on the wreck, a pod or a walk');
  if (dist(c, S) < HENS.pad - 0.01) out.push('by the ship');
  if (waterDepth(land, c.x, c.z) > HERDS.hoof) out.push('in water');
  return out;
}
test('the hens\' homes: open, gentle ground where little grows, never on what a hen must not stand on; one flock in sight of the ramp\'s foot, 12 to 30 m from it, where a hen reads as a hen (seeds 1 to 40 of each hen world)', () => {
  let worlds = 0, flocks = 0, near = 0; const far = [], kinds = {};
  for (const key of HEN_KEYS) for (const s of seedsOf(key, 40)) {
    const land = makeLand(s, { n: 256 }), homes = herdHomes(land), F = foot(land), A = ANIMALS.hen;
    kinds[land.landing.how] = (kinds[land.landing.how] || 0) + 1;
    worlds++; flocks += homes.length;
    assert.ok(homes.length >= HERDS.count[0] - 1, `seed ${s}: ${homes.length} flocks`);
    for (const h of homes) {
      // (little growing: under half the land's thickest, or where no plant may grow taller than her knee (the cover's own
      // rule round where the ship sets down, land.js kneeCap); gentle: under 15 degrees)
      assert.ok((land.growthAt(h.x, h.z) <= 0.5 || kneeCap(land, h.x, h.z) <= CLEARING.knee) && land.slopeAt(h.x, h.z) <= 15, `seed ${s} ${h.id}: open, gentle, little growing`);
      assert.deepEqual(henFaults(land, h), [], `seed ${s} ${h.id}`);
      assert.ok(h.does + 1 >= HENS.flock[0] && h.does + 1 <= HENS.flock[1]);
    }
    const r = homes[0], d = dist(r, F);
    if (r.ramp && d >= 12 && d <= 30 && inSight(land, F.x, F.z, r.x, r.z, { back: HENS.back })) near++; else far.push(`${s}: ${d.toFixed(0)} m`);
  }
  console.log(`  ${worlds} hen worlds, ${flocks} flocks; the ramp's flock 12 to 30 m from the ramp's foot and in sight on ${near} (not: ${far.join(', ') || 'none'}); landing places ${JSON.stringify(kinds)}`);
  // (on every world, whatever kind of place it lands on: plain ground, a rise's or a cliff's top, a dry bed's floor)
  assert.deepEqual(far, [], `the ramp's flock near the ramp's foot on every world (${near} of ${worlds})`);
  for (const k of ['plain', 'high', 'bed']) assert.ok(kinds[k] >= 3, `landing on ${k}: ${kinds[k] || 0} worlds`);
});

test('the Medic coming down by the ramp\'s flock of hens: only those nearest it run (a short run), none under it, and the flock is by the ramp\'s foot as she steps out (seeds 1 to 12 of each hen world, every kind of landing place they have)', () => {
  let worlds = 0, ran = 0, back = 0, hens = 0, runners = 0; const lost = [], kinds = {}, lostBy = {};
  for (const key of HEN_KEYS) for (const s of seedsOf(key, 12)) {
    const land = makeLand(s), how = land.landing.how;
    worlds++; kinds[how] = (kinds[how] || 0) + 1;
    const t = flyDown(land, { after: 15 });
    assert.ok(t.H && t.H.ramp, `seed ${s}: a ramp flock`);
    if (t.H.flight > 0) ran++;
    hens += t.H.deer.length; runners += t.ran;
    // (nobody under the ship, nor its ramp)
    // (the Medic's hull and ramp: within about 13.5 m of its middle)
    for (const H of t.P.herds) for (const c of H.deer) assert.ok(dist(c, land.landing) >= 13.5, `seed ${s}: a hen ${dist(c, land.landing).toFixed(1)} m from the ship`);
    // (15 s after touchdown: most of the flock within 32 m of the ramp's foot and in sight of it)
    const seen = t.H.deer.filter((c) => dist(c, t.F) <= 32 && inSight(land, t.F.x, t.F.z, c.x, c.z, { back: HENS.back })).length;
    if (seen >= t.H.deer.length / 2) back++; else { lost.push(`${s} (${how}): ${seen} of ${t.H.deer.length}`); lostBy[how] = (lostBy[how] || 0) + 1; }
    // (a short run: none of them further than the town's scare reach and the ship's past their spot)
    for (const c of t.H.deer) assert.ok(dist(c, t.H.mid) < HENS.ship * 1.3 + CHICKEN.roam + 8, `seed ${s}: a hen ${dist(c, t.H.mid).toFixed(0)} m from its spot`);
  }
  console.log(`  ${worlds} hen worlds flown down (landing places ${JSON.stringify(kinds)}): some of the ramp's flock ran from the ship on ${ran} (${runners} of its ${hens} hens in all); most of it in sight within 32 m of the ramp's foot 15 s after touchdown on ${back} (not: ${lost.join(', ') || 'none'})`);
  assert.ok(back / worlds >= 0.9, `${back} of ${worlds}`);
  // (and on each kind of landing place: plain ground, a rise's or a cliff's top, a dry bed's floor, each flown at least
  // twice, none of a kind lost more than one in ten)
  for (const k of ['plain', 'high', 'bed']) { assert.ok(kinds[k] >= 2, `flown onto ${k}: ${kinds[k] || 0}`); assert.ok((lostBy[k] || 0) <= kinds[k] / 10, `${k}: ${lostBy[k]} of ${kinds[k]} lost`); }
  assert.ok(runners / hens < 0.5, `only those nearest the Medic run: ${runners} of ${hens}`);
});

test('the hens\' own ways (Mathwood\'s town chickens\'): pecking and wandering round their spot; her on foot within reach: a short run with the Run clip, its neighbours with it, then a feather shake and back; never a deer\'s long bolt', () => {
  const land = makeLand(seedsOf('canyon:0', 1)[0]), P = makeHerdsPlan(land, { rand: rng(11) }), H = P.herds[0], spot = { ...H.mid };
  assert.equal(P.animal, 'hen');
  // (left alone two minutes: every hen within its roam of the spot (and a step), pecking, walking and standing, at a potter)
  const seen = new Set(); let fastest = 0;
  for (let i = 0; i < 30 * 120; i++) { P.step(1 / 30, { quality: 'high', eye: spot }); for (const c of H.deer) { seen.add(c.state); fastest = Math.max(fastest, c.v); assert.ok(dist(c, spot) <= CHICKEN.roam + 2.5, 'near its spot'); } }
  for (const st of ['peck', 'walk', 'stand']) assert.ok(seen.has(st), 'it ' + st + 's');
  assert.ok(fastest <= CHICKEN.walk[1] + 1e-6, `pottering, not running: ${fastest.toFixed(2)} m/s`);
  assert.equal(H.flight, 0);
  assert.ok(H.deer.some((c) => c.clip === 'Peck'), 'the Peck clip');
  // (she walks up to one hen: within 3 m it runs, its neighbours too, at the town's running pace, the Run clip)
  const c0 = H.deer[0], from = { x: c0.x, z: c0.z }, dir = { x: 0.6, z: 0.8 };
  let at = { x: c0.x - dir.x * 8, z: c0.z - dir.z * 8 };
  for (let i = 0; i < 30 * 6 && c0.state !== 'run'; i++) { at = { x: at.x + dir.x * 0.045, z: at.z + dir.z * 0.045 }; P.step(1 / 30, { quality: 'high', at, speed: 1.35, eye: at }); }
  assert.equal(c0.state, 'run');
  assert.ok(dist(c0, at) <= CHICKEN.scare.foot + 0.1, `ran when she was ${dist(c0, at).toFixed(1)} m off`);
  assert.equal(H.flight, 1);
  let top = 0, runT = 0, ruffled = false;
  for (let i = 0; i < 30 * 12; i++) {
    P.step(1 / 30, { quality: 'high', at, speed: 0, eye: at });
    top = Math.max(top, c0.v); if (c0.state === 'run') runT += 1 / 30;
    if (c0.v > CHICKEN.runFrom) assert.equal(c0.clip, 'Run');
    if (c0.ruffle && c0.state === 'settle' && c0.clip === 'Idle') ruffled = true;   // (Idle from just before its wings' ruffle)
  }
  assert.ok(top >= CHICKEN.run[0] * 0.9 && top <= CHICKEN.run[1] + 1e-6, `the town's running pace: ${top.toFixed(2)}`);
  assert.ok(runT <= CHICKEN.calm[1] + 1.5, `a short run: ${runT.toFixed(1)} s`);
  assert.ok(dist(c0, from) < 12, `a short way: ${dist(c0, from).toFixed(1)} m (a deer bolts ${HERDS.ship.near}+)`);
  assert.ok(ruffled, 'it stops and shakes its feathers');
  // (and back to its spot's ground within the minute, pottering again)
  run(P, 60, { at: null, eye: spot });
  assert.ok(H.deer.every((c) => dist(c, spot) <= CHICKEN.roam + 2.5), 'back by its spot');
  assert.equal(H.state, 'calm');
  // (her standing still beside them: only one right by her runs, half as near: CHICKEN.scare.foot * 0.5)
  const c1 = H.deer[1]; const still = { x: c1.x + 2.2, z: c1.z };
  for (const c of H.deer) if (c !== c1 && dist(c, still) < 2.4) { c.x = still.x + 6; c.z = still.z + 6; }
  run(P, 1, { at: still, speed: 0, eye: still });
  assert.notEqual(c1.state, 'run', '2.2 m from her standing still: it stays');
});

test('the ship coming down onto a flock: the hens run from it, its spot moves out of the way, and none goes under it where it stands', () => {
  for (const key of ['canyon:3', 'meadow:4']) {
    const land = makeLand(seedsOf(key, 1)[0]), P = makeHerdsPlan(land, { rand: rng(5) }), H = P.herds[1], spot = { ...H.mid };
    const ship = { x: spot.x + 3, z: spot.z - 2 };
    // (coming down at the Medic's pace, 26 m in 7 s: they run while it is still in the air, well over them)
    let ran = false;
    for (let y = 60; y > 0.5; y -= 0.12) { P.step(1 / 30, { quality: 'high', eye: ship, ship: { x: ship.x, y: land.heightAt(ship.x, ship.z) + y, z: ship.z } }); if (y > 6 && H.deer.some((c) => c.state === 'run')) ran = true; }
    assert.ok(ran, key + ': they ran from it as it came down'); assert.ok(H.flight >= 1);
    land.start = { x: ship.x, z: ship.z };
    run(P, 40, { eye: ship, ship: { x: ship.x, y: land.heightAt(ship.x, ship.z), z: ship.z } });
    assert.ok(dist(H.mid, ship) >= HENS.pad + HENS.spot, `${key}: the spot out of its way (${dist(H.mid, ship).toFixed(0)} m)`);
    for (const c of H.deer) assert.ok(dist(c, ship) >= 13.5, `${key}: a hen ${dist(c, ship).toFixed(1)} m from where it stands (its hull and ramp)`);
    delete land.start;
    // (the ship already standing on them, set down while they were out of sight: those under it run out at once, as from
    // a wagon standing against them, and are clear of its hull within 20 s)
    const Q = makeHerdsPlan(land, { rand: rng(6) }), G = Q.herds[1], at = { x: G.mid.x + 1, z: G.mid.z };
    land.start = { x: at.x, z: at.z };
    run(Q, 0.5, { eye: at, ship: { x: at.x, y: land.heightAt(at.x, at.z), z: at.z } });
    assert.ok(G.deer.some((c) => dist(c, at) < 13.5 && c.state === 'run'), `${key}: those under it run`);
    run(Q, 20, { eye: at, ship: { x: at.x, y: land.heightAt(at.x, at.z), z: at.z } });
    for (const c of G.deer) assert.ok(dist(c, at) >= 13.5, `${key}: a hen still ${dist(c, at).toFixed(1)} m from it after 20 s`);
    delete land.start;
  }
});

test('sheep and cows: the farm\'s pottering (stand a while, a few metres at the slow walk, within the herd\'s ground), heads up at her on foot, then off at a run to ground fit to stand on; the ramp\'s herd still there as she steps out', () => {
  // (their paces are the farm pack's slow walk, animals.json stride.WalkSlow, as the farm plays it)
  const info = JSON.parse(fs.readFileSync(new URL('../../mathwood-valley/models/animals/animals.json', import.meta.url), 'utf8')).kinds;
  assert.deepEqual(SHEEP_WAYS.walk, [info.sheep.stride.WalkSlow, info.sheep.stride.WalkSlow]);
  assert.deepEqual(COW_WAYS.walk, [info.farmCow.stride.WalkSlow, info.farmCow.stride.WalkSlow]);
  assert.deepEqual([SHEEP_WAYS.task, COW_WAYS.task, ANIMALS.cow.room], [SHEEP_FLOCK.rest, PADDOCK.rest, PADDOCK.room]);
  for (const [key, W] of [['meadow:1', SHEEP_WAYS], ['meadow:2', COW_WAYS]]) {
    const [s] = seedsOf(key, 1), land = makeLand(s), P = makeHerdsPlan(land, { rand: rng(3) }), H = P.herds[0], stand = standTest(land, undefined, { pad: ANIMALS[P.animal].pad });
    assert.equal(H.animal, key === 'meadow:1' ? 'sheep' : 'cow');
    // (left alone: they stand and amble, a step of 2 to 7 m at the slow walk, never far from the herd's ground)
    let walked = 0, fastest = 0;
    const start = H.deer.map((d) => ({ x: d.x, z: d.z }));
    for (let i = 0; i < 30 * 90; i++) { P.step(1 / 30, { quality: 'high', eye: H.mid }); for (const d of H.deer) { fastest = Math.max(fastest, d.v); if (d.goal) assert.ok(dist(d.goal, d) <= WANDER.step[1] + W.spread + 0.5); } }
    walked = H.deer.filter((d, k) => dist(d, start[k]) > 1).length;
    assert.ok(walked >= 1, `${key}: some ambled`);
    assert.ok(fastest <= W.walk[1] + 1e-6, `${key}: at the slow walk (${fastest.toFixed(2)})`);
    assert.equal(H.state, 'calm');
    // (her on foot: heads up within `alert`, off at a run within `flee`, settled further off on ground fit to stand on)
    const dir = { x: 0.6, z: 0.8 };
    let at = { x: H.mid.x - dir.x * (W.alert - 4), z: H.mid.z - dir.z * (W.alert - 4) };
    run(P, 0.5, { at, speed: 0, eye: at });
    assert.equal(H.state, 'alert', key);
    for (let i = 0; i < 30 * 10 && H.state !== 'flee'; i++) { at = { x: at.x + dir.x * 0.08, z: at.z + dir.z * 0.08 }; P.step(1 / 30, { at, speed: 2.4, eye: at, quality: 'high' }); }
    assert.equal(H.state, 'flee', key);
    let top = 0;
    for (let i = 0; i < 30 * 40; i++) { P.step(1 / 30, { quality: 'high', at: null, eye: at }); for (const d of H.deer) { top = Math.max(top, d.v); if (i % 10 === 0) assert.ok(stand(d.x, d.z), `${key}: on ground fit to stand on`); } }
    assert.ok(top >= W.bolt[0] * 0.9 && top <= W.bolt[1] + 1e-6, `${key}: at its run (${top.toFixed(1)} m/s)`);
    assert.equal(H.state, 'calm');
    assert.ok(dist(H.mid, at) > W.flee, `${key}: settled further off`);
  }
  // (the Medic's way down, flown: the ramp's herd stays and is in sight of the ramp's foot as she steps out)
  for (const key of ['meadow:1', 'meadow:2']) for (const s of seedsOf(key, 6)) {
    const land = makeLand(s), t = flyDown(land);
    assert.ok(t.H.ramp && t.H.flight === 0, `${key} seed ${s}: not sent off`);
    const d = dist(t.H.mid, t.F);
    assert.ok(d >= ANIMALS[t.P.animal].fromFoot - 1 && d <= 150 && inSight(land, t.F.x, t.F.z, t.H.mid.x, t.H.mid.z), `${key} seed ${s}: ${d.toFixed(0)} m, in sight`);
  }
});

test('cheap, Mathwood\'s way, for hens: past the town\'s `gone` hidden, stepped by distance (every frame only near and running), shadows only within the town\'s 15 m, fewer hens on the lower levels', () => {
  const land = makeLand(seedsOf('canyon:1', 1)[0]), P = makeHerdsPlan(land, { rand: rng(4) }), H = P.herds[0];
  const eyeAt = (d) => ({ x: H.mid.x + d, z: H.mid.z });
  P.step(1 / 30, { quality: 'high', eye: eyeAt(10) });
  assert.ok(H.show && H.shadows && H.every === 2, 'pottering near: every second frame, a shadow');
  P.step(1 / 30, { quality: 'high', eye: eyeAt(20) });
  assert.ok(H.show && !H.shadows, 'no shadow past 15 m');
  P.step(1 / 30, { quality: 'high', eye: eyeAt(50) }); assert.equal(H.every, 3);
  P.step(1 / 30, { quality: 'high', eye: eyeAt(100) }); assert.equal(H.every, 6);
  P.step(1 / 30, { quality: 'high', eye: eyeAt(CHICKEN.gone + 5) }); assert.ok(!H.show, 'hidden past the town\'s gone');
  P.scare(H, H.mid.x - 3, H.mid.z);
  P.step(1 / 30, { quality: 'high', eye: eyeAt(10) }); assert.equal(H.every, 1, 'running near: every frame');
  P.step(1 / 30, { quality: 'low', eye: eyeAt(10) });
  assert.ok(H.show && !H.shadows && P.herds.filter((h) => h.show).length === 1, 'low: the nearest flock, no shadows');
  const lo = makeHerdsPlan(land, { rand: rng(4), most: HENS.most.low });
  assert.deepEqual(lo.herds.map((h) => h.home), P.herds.map((h) => h.home));
  assert.ok(lo.herds.every((h) => h.deer.length <= HENS.most.low));
  // (the hens' numbers are Mathwood's own)
  assert.equal(ANIMALS.hen.far, CHICKEN.gone); assert.equal(ANIMALS.hen.shadowNear, CHICKEN.shadowNear); assert.equal(ANIMALS.hen.every.near, CHICKEN.near); assert.equal(ANIMALS.hen.every.mid, CHICKEN.far);
});

test('drawn: each herd or flock one body; the hens\' three pictures in one; Mathwood\'s models fetched only on a world that has them; the Planet Lab\'s row named for them', () => {
  const herds = read('src/planet/herds.js'), lab = read('labs/planet/main.js'), page = read('labs/planet/index.html');
  assert.match(herds, /import\('\.\.\/\.\.\/\.\.\/mathwood-valley\/src\/actors\/chickens\.js'\)/);
  assert.match(herds, /import\('\.\.\/\.\.\/\.\.\/mathwood-valley\/src\/actors\/animals\.js'\)\.then\(\(A\) => A\.loadAnimals\(MATHWOOD, \{ kinds: ANIMALS\[animal\]\.models \}\)/);
  assert.doesNotMatch(herds, /^import .*(animals|chickens)\.js/m);
  assert.match(herds, /const body = herdBody\(animals, H\.deer\.map\(tintOf\), mat, atlas\);/);
  // (the sheep's fleeces as the sheep pasture's, the cows' coats as the paddock's)
  assert.match(herds, /entry\.animal === 'sheep' \? FLEECE\[d\.i % FLEECE\.length\] : entry\.animal === 'cow' \? \(d\.i \? A\.COATS\[\(d\.i \* 3\) % A\.COATS\.length\] : null\)/);
  assert.match(page, /<span class="kl-label pl-keep" id="herdsName">Deer<\/span>/);
  assert.match(lab, /\$\('herdsName'\)\.textContent = H\.name/);
  // (Mathwood's chickens' loader, moved out of the town's flock so the planet loads the hens alone)
  assert.doesNotMatch(read('../mathwood-valley/src/actors/chickens.js'), /^import .*(wagon|townlife|howdy)/m);
});
