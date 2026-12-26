// where the lab may land (landing.js, clearing.js LANDING): the rules find the very places that are kept, each a good one to begin in, its door looking a good way
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';
import { LANDING, WIDER, PLACE, landingPlaces } from '../clearing.js?v=1';
import { findLandings, dress, plantsOf, viewFrom, wrongWith, startFacts, missing, onFoot, worth, VIEW, START, R } from '../landing.js?v=1';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url))), DEG = Math.PI / 180, near = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) / DEG;

test('the places kept are the ones the rules find, each with its door\'s way and what it lacks', () => {
  const { kept, out } = findLandings(L, { first: LANDING[0].heading }); assert.deepEqual(kept.map(({ x, z, y, heading, lacks }) => ({ x, z, y, heading, ...(lacks ? { lacks } : {}) })), LANDING);
  // (the first one's way was chosen by eye; the rule, asked, picks the same)
  assert.ok(near(kept[0].way.best.heading, LANDING[0].heading) <= VIEW.every / 2, 'the rule would have the first door look another way');
  for (const q of out) assert.ok(q.why, 'left out, and nobody says why');
});
test('each is another place: far enough from every other that what is laid out round one is never the next one\'s', () => {
  LANDING.forEach((p, i) => LANDING.slice(i + 1).forEach((q) => assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= WIDER.apart))); assert.ok(LANDING.filter((p) => !p.lacks).length >= 5, 'enough to pick from'); assert.ok(WIDER.rise >= PLACE.rise);
});
test('at each: a door that looks out on open ground with a herd in sight, thin trees, berries and water near, and a boulder unless it says it has none', () => {
  const P = plantsOf(L); for (const p of LANDING) {
    const name = `${p.x}, ${p.z}`, D = dress(L, p, P), v = viewFrom(D, p.heading, { few: D.few }), f = startFacts({ ...D, place: { ...p, rise: 0, drink: 0 } }); assert.equal(wrongWith(v), '', name); assert.equal(missing(p.lacks ? { ...f, boulder: 0 } : f), '', name); assert.equal(f.boulder > START.boulder, p.lacks === 'boulder', name);
    assert.ok(L.drink[L.cellAt(p.x, p.z)] <= WIDER.must, name); assert.ok(worth(v) > 2.5, name);
  }
});
test('the view tells a hillside, a wall of leaves and open ground apart', () => {
  // (a flat land 400 m wide with a steep hill to the north of it)
  const land = (up) => { const n = 100, cell = 4, K = { n, cell, world: 400, walk: new Uint8Array(n * n).fill(1), slope: new Uint8Array(n * n), kind: new Uint8Array(n * n).fill(2), boulders: [], cellAt: (x, z) => Math.max(0, Math.min(n - 1, Math.floor((z + 200) / cell))) * n + Math.max(0, Math.min(n - 1, Math.floor((x + 200) / cell))) }; return { C: { x: 0, z: 0, y: 0, r: R }, K, planted: {}, ground: (x, z) => (z < -30 ? up * (-30 - z) : 0) }; };
  const D = land(0.8), north = viewFrom(D, Math.PI, { herd: false }), south = viewFrom(D, 0, { herd: false }); assert.equal(wrongWith(north), 'a hillside'); assert.ok(north.sky < 0.1); assert.ok(south.sky > 0.99 && south.open > 0.99 && south.hill < 0.1 && south.walk > 0.99);
  const wall = []; for (let a = -60; a <= 60; a += 0.5) wall.push(a, 0, 20, 12); const leafy = viewFrom({ ...D, planted: { figBush: wall } }, 0, { herd: false }); assert.ok(leafy.open < 0.5, 'open ' + leafy.open); assert.equal(wrongWith({ ...leafy, sky: 1 }), 'leaves close by');
});
test('how far a thing is, is how far one walks: round a lake and round steep ground, and nowhere that cannot be reached', () => {
  const n = 60, cell = 4, K = { n, cell, walk: new Uint8Array(n * n).fill(1), kind: new Uint8Array(n * n).fill(2), water: new Float32Array(n * n).fill(NaN), height: new Float32Array(n * n), cellAt: (x, z) => Math.floor(z / cell) * n + Math.floor(x / cell) }; for (let j = 0; j < 45; j++) K.walk[j * n + 30] = 0; for (let j = 0; j < n; j++) K.walk[j * n] = K.walk[j * n + n - 1] = 0;
  const f = onFoot(K, { x: 82, z: 82, r: 0 }, 400); assert.ok(f(100, 82) < 20); assert.ok(f(150, 82) > 150, 'round the end of the wall: ' + f(150, 82)); for (let j = 45; j < n; j++) K.walk[j * n + 30] = 0; assert.ok(onFoot(K, { x: 82, z: 82, r: 0 }, 900)(200, 82) > 1e6);
  // (a river can be waded where it is no deeper than one's waist)
  for (let j = 45; j < n; j++) { K.walk[j * n + 30] = 1; K.water[j * n + 30] = 0.5; } assert.ok(onFoot(K, { x: 82, z: 82, r: 0 }, 900)(200, 82) < 400); for (let j = 45; j < n; j++) K.water[j * n + 30] = 2; assert.ok(onFoot(K, { x: 82, z: 82, r: 0 }, 900)(200, 82) > 1e6);
});
test('no page loads the search: only its result is kept', () => {
  const dir = new URL('../', import.meta.url); for (const f of readdirSync(dir)) if (f.endsWith('.js') && f !== 'landing.js') assert.ok(!/from '\.\/landing\.js|import\('\.\/landing\.js/.test(readFileSync(new URL(f, dir), 'utf8')), f);
  assert.ok(landingPlaces.length >= 1);
});
