// PLANETS 2 (the game's maker, 2026-11-27): mesas on the meadows; mesas and lava core spires on the canyons; more plants
// and more grass. The raised land is stamped round the landing place, never on it nor on the ground the wreck, the pods
// and the walk to them use (src/planet/shapes.js raise); the autopilot's way down never steps over a spire.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeLand, WIDTH, LANDING } from '../src/planet/land.js';
import { kindById } from '../src/planet/kinds.js';
import { RAISED, mesaProfile, spireHeight } from '../src/planet/shapes.js';
import { wreckSite, WRECK } from '../src/planet/wreck.js';
import { planDown, planetPad, SETDOWN } from '../src/planet/landing.js';

const wrap = (d) => d - WIDTH * Math.round(d / WIDTH);
const away = (L, f) => Math.hypot(wrap(f.x - L.landing.x), wrap(f.z - L.landing.z));
const LANDS = [];
for (const kind of ['meadow', 'canyon']) for (const seed of [7, 4, 2, 3, 33, 1, 90210]) LANDS.push(makeLand(seed, { kind, n: 512 }));
// (at half size, n 512, the mesas and spires fall in other places than in the game: the second reader of PLANETS 2; so the
// keep, the wreck and the walk are checked on the game's own size too, a meadow (his C) and a canyon (his F))
const GAME = [makeLand(7, { kind: 'meadow' }), makeLand(4, { kind: 'canyon' })];

test('the meadows have mesas, the canyons mesas and spires, the moon neither; the same seed the same ones', () => {
  for (const L of LANDS) {
    const mesas = L.raised.filter((f) => f.type === 'mesa'), spires = L.raised.filter((f) => f.type === 'spire');
    assert.ok(mesas.length >= 3, `${L.kindId} ${L.seed}: ${mesas.length} mesas`);
    if (L.kindId === 'canyon') assert.ok(spires.length >= 5, `canyon ${L.seed}: ${spires.length} spires`); else assert.equal(spires.length, 0);
  }
  assert.equal(makeLand(11, { kind: 'moon', n: 512 }).raised.length, 0, 'the moon has none');
  assert.deepEqual(makeLand(4, { kind: 'canyon', n: 512 }).raised, LANDS.find((L) => L.seed === 4 && L.kindId === 'canyon').raised);
});

test('none on the landing place nor on the ground the wreck and the pods use; one of each in sight of it', () => {
  for (const L of [...LANDS, ...GAME]) {
    const K = kindById(L.kindId).raised, site = wreckSite(L);
    for (const f of L.raised) {
      // (a spire of a group may stand a little nearer than the group's middle, but its own foot never inside `keep`)
      assert.ok(away(L, f) >= K.keep + f.reach - 1, `${L.kindId} ${L.seed}: a ${f.type} reaches ${(away(L, f) - f.reach).toFixed(0)} m from the landing place`);
      assert.ok(Math.hypot(wrap(f.x - site.x), wrap(f.z - site.z)) > f.reach + WRECK.along + 20, `${L.kindId} ${L.seed}: a ${f.type} by the wreck`);
      // (the walks run from the ramp's foot, in the landing place, out past the wreck to the pods: within 16 m past it)
      const ax = L.landing.x, az = L.landing.z, vx = wrap(site.x - ax), vz = wrap(site.z - az), l = Math.hypot(vx, vz), ux = vx / l, uz = vz / l;
      const fx = wrap(f.x - ax), fz = wrap(f.z - az), t = Math.max(0, Math.min(l + 16, fx * ux + fz * uz));
      assert.ok(Math.hypot(fx - t * ux, fz - t * uz) > f.reach + 12, `${L.kindId} ${L.seed}: a ${f.type} on the walk to the pods`);
    }
    // (the nearest mesa's foot, and on a canyon the nearest spire's, within a walk of the landing place)
    for (const type of L.kindId === 'canyon' ? ['mesa', 'spire'] : ['mesa']) {
      const near = Math.min(...L.raised.filter((f) => f.type === type).map((f) => away(L, f) - f.reach));
      assert.ok(near < 420, `${L.kindId} ${L.seed}: the nearest ${type}'s foot ${near.toFixed(0)} m away`);
    }
    // the landing place as level as ever (the landing tests in planet.test.mjs check the rest)
    const { x, z, y, flat } = L.landing;
    for (let r = 0; r <= flat; r += 4) for (let a = 0; a < 6.28; a += 0.5) assert.ok(Math.abs(L.heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r) - y) < 0.6);
  }
});

test('a mesa stands up out of the land with a flat top and a cliff; a spire is a steep column', () => {
  // the shapes themselves
  assert.equal(mesaProfile(-5, 40), 1); assert.equal(mesaProfile(0, 40), 1);
  assert.ok(mesaProfile(40 * RAISED.cliff, 40) <= 1 - RAISED.drop + 1e-6, 'the cliff falls');
  assert.equal(mesaProfile(40 * (RAISED.cliff + RAISED.talus) + 1, 40), 0, 'and the fallen rock ends');
  const f = { r: 14, h: 60, flutes: 9, flute: 0.08, turn: 0, turn2: 0 };
  assert.ok(spireHeight(f, 0, 0) > 0.8 * f.h, 'its crown');
  assert.ok(spireHeight(f, f.r * 1.3, 0) < 0.2 * f.h, 'its foot');
  // on the ground: each mesa's middle well above the land round its foot, each spire's top far above its foot
  // (the mesas and spires: PLANETS 3's short rock spires are checked at the game's own size in planets3.test.mjs)
  for (const L of LANDS) for (const g of L.raised.filter((f) => f.type !== 'stack')) {
    const top = L.heightAt(g.x, g.z); let foot = Infinity;
    for (let a = 0; a < 6.28; a += 0.4) foot = Math.min(foot, L.heightAt(g.x + Math.cos(a) * g.reach, g.z + Math.sin(a) * g.reach));
    assert.ok(top - foot > g.h * 0.5, `${L.kindId} ${L.seed}: a ${g.type} ${g.h.toFixed(0)} m tall stands ${(top - foot).toFixed(0)} m over its foot`);
  }
});

test('the autopilot\'s way down looks at the ground often enough not to step over a spire, and climbs over one', () => {
  const K = kindById('canyon').raised;
  assert.ok(SETDOWN.step < 2 * K.spireR[0] * (1 - RAISED.taper), 'a spire\'s crown is wider than the steps the way down is looked at');
  for (const L of LANDS.filter((L) => L.kindId === 'canyon')) {
    const s = L.raised.filter((f) => f.type === 'spire').sort((a, b) => b.h - a.h)[0];
    // from the far side of the tallest spire, low down, to the pad
    const ux = wrap(s.x - L.landing.x), uz = wrap(s.z - L.landing.z), d = Math.hypot(ux, uz), from = [L.landing.x + ux / d * (d + s.reach + 30), 0, L.landing.z + uz / d * (d + s.reach + 30)];
    from[1] = L.heightAt(from[0], from[2]) + 10;
    const cfg = planetPad({}, L), legs = planDown({ p: from, cfg }, L), cruise = legs.find((g) => g.speed === SETDOWN.speed);
    assert.ok(cruise.to[1] > L.heightAt(s.x, s.z) + SETDOWN.over - 6, `canyon ${L.seed}: over the spire at ${cruise.to[1].toFixed(0)} (its top ${L.heightAt(s.x, s.z).toFixed(0)})`);
  }
});

test('more plants on the meadows, more grass on the canyons (and more of the canyons\' ground grows)', () => {
  assert.ok(kindById('meadow').cover.thick.near > 1 && kindById('meadow').cover.thick.far > 1);
  assert.ok(kindById('canyon').cover.thick.near > 1);
  for (const L of LANDS.filter((L) => L.kindId === 'canyon')) {
    let g = 0, n = 0; for (let k = 0; k < L.N * L.N; k += 17) { g += L.EX[k * 4] > 40 ? 1 : 0; n++; }
    assert.ok(g / n > 0.2, `canyon ${L.seed}: grass on ${(100 * g / n).toFixed(0)}% of the ground`);
  }
  assert.ok(LANDING.flat > 0);
});
