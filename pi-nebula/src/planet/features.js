// EACH WORLD'S OWN THING (PLANETS 3; the game's maker, 2026-11-30: "It would be cool if some had some rocks or shorter
// spire type things, like termite mounds. Others should have a bunch of dry lake/pond beds. Others might have actual
// lakes and ponds."). Which world gains what: src/planet/kinds.js MEADOW_WORLDS / CANYON_WORLDS `feature`. Plain
// numbers, no THREE: the land (src/planet/land.js), the cover (src/planet/cover.js) and the tests read the same.
//
//   boulderField(seed)(x, z)   0..1: how much of a boulder field a point is (a slow noise: fields with open ground
//                              between), on the boulder worlds
//   moundList(land)            THE TERMITE MOUNDS of a mound world, every one on the ground (MOUND_STRIDE numbers each)
import { fbm, smooth, subSeed, rng, hash2 } from './noise.js';

// (the land's width, src/planet/land.js WIDTH: not imported, as land.js imports this)
const WIDTH = 2048;

// THE BOULDER FIELDS (meadow 2, canyon 3): where a slow noise is high, a field; how much rock is painted under one (so it
// shows from the air and far off); no field boulder nearer the landing place than where its mark has eased to `clear`
// (about 55 m from its middle, past the ramp's foot and the camera's own space; never on the wreck's, the pods' or the walks' marks)
export const BOULDERS = { cells: 6, from: 0.02, to: 0.3, paint: 0.5, clear: 0.55, lone: 0.004 };
export function boulderField(seed) {
  const f = fbm({ cells: BOULDERS.cells, n: 3, seed: subSeed(seed, 'boulder field') });
  return (x, z) => smooth(BOULDERS.from, BOULDERS.to, f((x + WIDTH / 2) / WIDTH, (z + WIDTH / 2) / WIDTH));
}

// ── THE TERMITE MOUNDS (the Mound meadow's domes, the Mound canyon's tall fluted mounds): meshes, drawn by the cover
// (src/planet/cover.js), placed here once for the whole ground (it repeats, so they do too): in colonies by a slow noise,
// each a little different. Kept off rock, steep ground, woods, and the landing place with the wreck, the pods and the
// walks (none nearer its middle than `keep` metres); at least `near` of them within keep..`show` metres of it, in three of
// its four quarters at least, so some are in sight of the ramp.
//   domes: one in a cell of `cell` metres, by the colony's chance; tall mounds: clusters of F.group[0..1] round a middle,
//   one cluster in a cell of `clusterCell` metres
export const MOUNDS = { keep: 85, show: 200, near: 12, steep: 25, rock: 0.3, crown: 0.25, cell: 14, clusterCell: 56, colony: [0.0, 0.35], spread: 0.45, sink: 0.08 };
// numbers each: x, y (the lowest ground under its foot), z, height, which shape (0..3), squash across, its turn, its lean
// (radians), which way it leans, its shade (0.85 .. 1.15)
export const MOUND_STRIDE = 10;
// THE MOUNDS' MESHES (src/planet/cover.js moundShapes): sides x rings of each shape on high and on the other levels;
// the layer's reach (times the quality's) and how many at most on each level (about 60,000 triangles on high, 25,000 on
// medium, 8,000 on low: PLAN ruling 6)
export const MOUND_SHAPES = { high: [10, 8], other: [7, 5] };
export const MOUND_LOOK = { reach: 240, most: { high: 350, medium: 320, low: 100 } };
export function moundList(land) {
  const F = land.feature; if (!F || (F.id !== 'domes' && F.id !== 'mounds')) return new Float32Array(0);
  const P = land.width, L = land.landing, seed = land.seed, sd = subSeed(seed, 'mound') | 0, tall = F.id === 'mounds', out = [];
  const colony = fbm({ cells: 5, n: 3, seed: subSeed(seed, 'mound colony') }), wrap = (d) => d - P * Math.round(d / P);
  const col = (x, z) => smooth(MOUNDS.colony[0], MOUNDS.colony[1], colony((x + P / 2) / P, (z + P / 2) / P));
  const ok = (x, z, h) => {
    if (Math.hypot(wrap(x - L.x), wrap(z - L.z)) < MOUNDS.keep) return false;
    if (land.rockAt(x, z) > MOUNDS.rock || land.slopeAt(x, z) > MOUNDS.steep || land.crownAt(x, z) > MOUNDS.crown || land.landingAt(x, z) > 0.02) return false;
    if (land.basinAt && land.basinAt(x, z) > 0) return false;
    return true;
  };
  const add = (x, z, h, k1, k2) => {
    if (!ok(x, z, h)) return false;
    const r = h * (tall ? 0.3 : 0.6); let y = land.heightAt(x, z);
    for (let a = 0; a < 6; a++) y = Math.min(y, land.heightAt(x + Math.cos(a * 1.047) * r, z + Math.sin(a * 1.047) * r));
    const u = (q) => hash2(k1, k2, sd + q);
    out.push(wrap(x), y - h * MOUNDS.sink, wrap(z), h, Math.floor(u(1) * 4), 0.85 + 0.3 * u(2), u(3) * Math.PI * 2, u(4) * (tall ? 0.1 : 0.05), u(5) * Math.PI * 2, 0.85 + 0.3 * u(6));
    return true;
  };
  const size = (q) => F.h[0] + (F.h[1] - F.h[0]) * Math.pow(q, 1.2);
  // (the near ones first: on bearings round the landing place, each moved on along its bearing until it stands well)
  const R = rng(subSeed(seed, 'mounds near')), a0 = R() * Math.PI * 2;
  for (let q = 0; q < MOUNDS.near + 2; q++) {
    const a = a0 + q * Math.PI * 2 / (MOUNDS.near + 2) + (R() - 0.5) * 0.4;
    for (let t = 0; t < 12; t++) {
      const d = MOUNDS.keep + 5 + (MOUNDS.show - MOUNDS.keep - 10) * ((R() + t / 12) % 1), x = L.x + Math.cos(a) * d, z = L.z + Math.sin(a) * d;
      if (tall ? cluster(x, z, 9000 + q, true) : add(x, z, size(R()), 9000 + q, t)) break;
    }
  }
  function cluster(cx, cz, k, sure) {
    if (!ok(cx, cz, 0)) return false;
    const n = F.group[0] + Math.floor(hash2(k, 7, sd) * (F.group[1] - F.group[0] + 1)), big = size(0.6 + 0.4 * hash2(k, 8, sd));
    let placed = add(cx, cz, big, k, 0) ? 1 : 0;
    for (let m = 1; m < n; m++) {
      const a = hash2(k, 10 + m, sd) * Math.PI * 2, d = 3 + 9 * hash2(k, 30 + m, sd);
      if (add(cx + Math.cos(a) * d, cz + Math.sin(a) * d, big * (0.35 + 0.5 * hash2(k, 50 + m, sd)), k, m)) placed++;
    }
    return sure ? placed > 0 : true;
  }
  // (then the colonies over the whole ground)
  const C = tall ? MOUNDS.clusterCell : MOUNDS.cell, n = Math.round(P / C), CC = P / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -P / 2 + (i + hash2(i, j, sd + 101)) * CC, z = -P / 2 + (j + hash2(i, j, sd + 102)) * CC;
    const c = col(x, z); if (hash2(i, j, sd + 103) >= c * MOUNDS.spread * (tall ? 1.4 : 1)) continue;
    if (tall) cluster(x, z, i * 1000 + j + 20000, false); else add(x, z, size(hash2(i, j, sd + 104)), i, j);
  }
  return Float32Array.from(out);
}
