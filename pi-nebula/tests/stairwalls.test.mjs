// A STEEP STAIR AS WALLS.JS WALKS IT (src/walls.js with a part added with `stair`: floorAt's lift, free's onStairs in
// place of its voxels, move's easeOnto; src/stair.js holds the rule's numbers, tests/stair.test.mjs). A stand-in for
// the Medic's crew door: the same stair as tests/stair.test.mjs (60 degrees, six treads, standing down along +x from a
// doorway's sill at x 0, 1.74 m up), a hull side at x -0.1 .. 0.12 with a 0.8 m doorway, its belly from 0.9 m up to the
// deck, the deck inside; and beside it, a plain box as high as the stair's first tread that is no stair.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { register } from 'node:module';
import { homedir } from 'node:os';

// (three.js, which the game loads from the web: from THREE_DIR, or a copy on this machine, as tests/gear2.test.mjs
// finds it; without it these say so and are skipped)
const THREE_DIR = [process.env.THREE_DIR, homedir() + '/valehex/node_modules/three'].find((d) => d && existsSync(d + '/build/three.module.js'));
if (THREE_DIR) {
  const T = 'file://' + THREE_DIR + '/';
  register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${T}build/three.module.js', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: '${T}examples/jsm/' + s.slice(13), shortCircuit: true }; return n(s, c); }`));
}
const SKIP = THREE_DIR ? false : 'three.js not found (set THREE_DIR): walls.js\'s use of the stair is NOT checked';

const DECK = 1.74, L = 2.02, ang = Math.asin(DECK / L), rise = 0.25, ds = rise / Math.sin(ang), run = rise / Math.tan(ang), Z0 = -0.4, Z1 = 0.4;
const T0 = 0.06, at = (u, w) => [u * Math.cos(ang) + (w + T0) * Math.sin(ang), DECK - u * Math.sin(ang) + (w + T0) * Math.cos(ang)];
// (the stair as tests/stair.test.mjs makes it, as the kit makes the Medic's: kit/ships/medic-built.js crewPanel)
function stairTris() {
  const T = [], quad = (a, b, c, d) => T.push(...a, ...c, ...b, ...a, ...d, ...c);
  const P = (u, w, z) => { const [x, y] = at(u, w); return [x, y, z]; };
  for (let u = ds * 0.5; u + ds < L - 0.02; u += ds) {
    const b = [u + Math.cos(ang) * run * 0.92, Math.sin(ang) * run * 0.92];
    quad(P(u, 0, Z0), P(b[0], b[1], Z0), P(b[0], b[1], Z1), P(u, 0, Z1));
    quad(P(b[0], b[1], Z0), P(u + ds, 0, Z0), P(u + ds, 0, Z1), P(b[0], b[1], Z1));
    const n = [b[0] - Math.cos(ang) * 0.06, b[1] - Math.sin(ang) * 0.06];
    quad(P(n[0], n[1] + 0.002, Z0), P(b[0], b[1] + 0.002, Z0), P(b[0], b[1] + 0.002, Z1), P(n[0], n[1] + 0.002, Z1));
  }
  quad(P(0, 0, Z0 - 0.05), P(L, 0, Z0 - 0.05), P(L, 0, Z1 + 0.05), P(0, 0, Z1 + 0.05));
  quad(P(0, -0.06, Z1 + 0.05), P(L, -0.06, Z1 + 0.05), P(L, -0.06, Z0 - 0.05), P(0, -0.06, Z0 - 0.05));
  for (const z of [Z0 - 0.03, Z1 + 0.03]) quad(P(0, 0.07, z - 0.025), P(L, 0.07, z - 0.025), P(L, 0.07, z + 0.025), P(0, 0.07, z + 0.025));
  return T;
}
// (the box that is no stair: its top as high as the stair's first tread, out at z 3 .. 4)
const BOX = { x: [0.6, 1.6], z: [3, 4], y: 0.395 };
// (ground: the ground's height (x, z); station: the hull felt as a part of the station is, with no slimmer body of its
// own, as the Medic set down adds its hull, src/planet/medicdown.js 'medic:hull' (its cabin, slim, is another part))
async function scene({ ground = () => 0, station = false } = {}) {
  const THREE = await import('three'), { makeWalls, stairGeometry, BODY } = await import('../src/walls.js'), { STAIR } = await import('../src/stair.js');
  const box = (x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; };
  const W = makeWalls({ zones: [], doors: [] }, { ground });
  const hull = [box(-4, 0.9, -4, 0.12, DECK, 4), box(-0.1, DECK, -4, 0.12, 4, -0.4), box(-0.1, DECK, 0.4, 0.12, 4, 4), box(-0.1, 3.8, -0.4, 0.12, 4, 0.4)];
  W.add('hull', { solid: hull, up: [box(-4, DECK - 0.01, -4, 0.12, DECK, 4)], ...(station ? {} : { voxel: 0.05, r: 0.15 }) });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(stairTris(), 3));
  const laid = stairGeometry([g]);
  const st = { live: true };
  W.add('stair', { solid: [g], up: [laid], stair: { up: STAIR.up, ...laid.userData }, when: (pathing) => pathing || st.live });
  const b = box(BOX.x[0], 0, BOX.z[0], BOX.x[1], BOX.y, BOX.z[1]);
  W.add('box', { solid: [b], up: [b], voxel: 0.05 });
  return { THREE, W, BODY, laid, st, V: (x, y, z) => new THREE.Vector3(x, y, z) };
}

test('walked up from the floor by walls.js move: up its treads, through the doorway, onto the deck; and back down to the floor', { skip: SKIP }, async () => {
  const { W, laid, V } = await scene(), T = laid.userData.treads;
  const p = V(2.0, 0, 0); let top = 0;
  for (let i = 0; i < 200; i++) { W.move(p, -0.03, 0); top = Math.max(top, p.y); }
  assert.ok(Math.abs(p.y - DECK) < 0.01 && p.x < -1, 'up on the deck inside: ' + p.toArray().map((v) => v.toFixed(2)));
  assert.ok(top <= DECK + 1e-6, 'never over the deck');
  for (let i = 0; i < 200; i++) W.move(p, 0.03, 0);
  assert.ok(p.y < 0.01 && p.x > 1.5, 'down on the floor past its foot: ' + p.toArray().map((v) => v.toFixed(2)));
  // (on the way, the feet always at a laid tread's height, the deck or the floor)
  const q = V(2.0, 0, 0), heights = new Set([0, DECK, ...T.map((t) => +t.y.toFixed(3))]);
  for (let i = 0; i < 200; i++) { W.move(q, -0.03, 0); assert.ok([...heights].some((h) => Math.abs(q.y - h) < 0.002), 'feet at ' + q.y.toFixed(3)); }
});

test('the same rise on a plain box that is no stair is refused: a step there rises no more than anywhere', { skip: SKIP }, async () => {
  const { W, BODY, laid, V } = await scene(), first = laid.userData.treads.at(-1).y;
  assert.ok(Math.abs(first - BOX.y) < 0.01 && BOX.y > BODY.stepUp, 'the box as high as the stair\'s first tread, over a plain step');
  const p = V(1.1, 0, 2.2);
  for (let i = 0; i < 60; i++) W.move(p, 0, 0.03);
  assert.ok(p.y < 0.01 && p.z < BOX.z[0], 'stopped at its side on the floor: ' + p.toArray().map((v) => v.toFixed(2)));
  // (the stair's lift is the stair's own: asked from the floor beside the box, its top is out of a step's reach)
  assert.equal(W.floorAt(1.1, 3.5, 0 + BODY.stepUp, BODY.stepUp + BODY.stepDown, 1), 0, 'its top out of a step\'s reach: the floor under it');
  assert.ok(Math.abs(W.floorAt(0.92, 0, 0 + BODY.stepUp, BODY.stepUp + BODY.stepDown, 1) - first) < 0.002, 'but the stair\'s first tread, from the floor in front of it');
  assert.equal(W.floorAt(0.92, 0, 0 + BODY.stepUp, BODY.stepUp + BODY.stepDown, 0), 0, 'and only with the stair\'s lift asked (the floor else)');
});

test('nobody under it, nobody off its side: under its treads no body stands; walked across from beside it, still on the floor', { skip: SKIP }, async () => {
  const { W, laid, V } = await scene(), T = laid.userData.treads;
  for (const x of [0.25, 0.4, 0.55, 0.7]) for (const z of [-0.3, 0, 0.3]) assert.equal(W.free(x, 0, z), false, `under it at x ${x} z ${z}`);
  // (walked into from beside it, on the floor: the feet never off the floor, the body never under its treads)
  // (along it, from its top tread's back to its lowest's nosing, her middle is only ever beside it; past its foot she
  // may walk on round it)
  const a0 = T[0].from, a1 = T.at(-1).to;
  for (const x of [0.3, 0.5, 0.7, 0.9]) {
    const p = V(x, 0, 1.6);
    for (let i = 0; i < 80; i++) {
      W.move(p, 0, -0.03);
      assert.ok(p.y < 0.01, `beside it at x ${x}: the feet off the floor ${p.y.toFixed(3)}`);
      assert.ok(p.x < a0 || p.x > a1 || Math.abs(p.z) > Z1, `beside it at x ${x}: under its treads at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
    }
  }
  // (standing on a tread, walked off its side: stays on its treads, never down onto thin air or the ground below)
  const t = T[2], p = V((t.from + t.to) / 2, t.y, 0);
  assert.ok(W.free(p.x, p.y, p.z), 'stands on a tread');
  for (let i = 0; i < 60; i++) W.move(p, 0, 0.03);
  assert.ok(Math.abs(p.y - t.y) < 0.002 && p.z <= Z1 + 1e-6, 'still on it: ' + p.toArray().map((v) => v.toFixed(2)));
});

test('a stair not down (its part not in play) is no floor: from its foot a step meets the ground only', { skip: SKIP }, async () => {
  const { W, BODY, st } = await scene();
  st.live = false;
  assert.equal(W.floorAt(0.92, 0, BODY.stepUp, BODY.stepUp + BODY.stepDown, 1), 0, 'the ground');
  st.live = true;
});

// (MEDIC 1 round three)
test('its first tread a step from where they stand: in reach from level ground, out of reach with the ground 6 cm low at its foot (the walls\' own floor)', { skip: SKIP }, async () => {
  const { treadReach, overTreads } = await import('../src/stair.js');
  for (const [g, want] of [[0, true], [-0.04, true], [-0.05, true], [-0.06, false], [-0.1, false]]) {
    // (the ground under its patch g lower than where it stands; the rest level: a ship set down on a slope)
    const { W, BODY, laid } = await scene({ ground: (x, z) => (x > 0.2 && x < 3.5 && Math.abs(z) < 1.2 ? g : 0) }), S = laid.userData;
    const from = { y: g }, foot = S.treads.at(-1).to;
    const ahead = [0.05, 0.1, 0.15, 0.2].map((d) => [foot + 0.12 - d, 0]);
    const ok = treadReach({ first: S.treads.at(-1).y, over: (x, z) => overTreads(S, x, z), floorAt: W.floorAt, stepUp: BODY.stepUp, stepDown: BODY.stepDown }, from, ahead);
    assert.equal(ok, want, `ground ${g}: ${want ? 'in' : 'out of'} reach`);
    // (what a walker would meet stepping on regardless: the ground, under its treads, where no body stands)
    if (!want) { const x = foot - 0.05, f = W.floorAt(x, 0, g + BODY.stepUp, BODY.stepUp + BODY.stepDown, 1); assert.equal(f, g, 'the walls\' floor there: the ground'); assert.equal(W.free(x - 0.2, g, 0), false, 'in under it: no body stands'); }
  }
});

test('walked straight up from in front of it, its middle 0.3 m past its treads\' end: eased onto it and up to the deck', { skip: SKIP }, async () => {
  const { W, V } = await scene();
  for (const z of [0.45, 0.7, -0.7]) {
    const p = V(2.0, 0, z);
    for (let i = 0; i < 200; i++) W.move(p, -0.03, 0);
    assert.ok(Math.abs(p.y - DECK) < 0.01 && p.x < -1, `from z ${z}: up on the deck: ` + p.toArray().map((v) => v.toFixed(2)));
  }
});

test('on it a body is as slim as in a cabin: with the hull felt as the Medic\'s own is (no slim body of its own), walked up it to the deck, and standing on its top tread beside the doorway\'s jamb', { skip: SKIP }, async () => {
  const { W, V, laid } = await scene({ station: true }), T = laid.userData.treads;
  for (const z of [0, 0.1]) {
    const p = V(2.0, 0, z);
    for (let i = 0; i < 200; i++) W.move(p, -0.03, 0);
    assert.ok(Math.abs(p.y - DECK) < 0.01 && p.x < -1, `from z ${z}: up on the deck (a body 0.28 m round meets the hull a tread down): ` + p.toArray().map((v) => v.toFixed(2)));
  }
  for (const z of [0.15, 0.2]) assert.ok(W.free((T[0].from + T[0].to) / 2, T[0].y, z), `on its top tread ${z} m off its middle`);
});

test('a stair not down is not met at all: on the floor where it would lie a body stands, and walks in under its place', { skip: SKIP }, async () => {
  const { W, st, V } = await scene();
  st.live = false;
  for (const x of [0.5, 0.7, 0.9]) assert.ok(W.free(x, 0, 0), `free under its place at x ${x}`);
  const p = V(2.0, 0, 0);
  for (let i = 0; i < 100; i++) W.move(p, -0.03, 0);
  assert.ok(p.x < 0.6 && p.y < 0.01, 'walked in under its place: ' + p.toArray().map((v) => v.toFixed(2)));
  st.live = true;
});
