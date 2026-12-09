// THE BAKE: the finished land on screen made into a land file (landfile.js), for the Real-time Ecosystem Lab and later
// the game. Reads the kept results back from the graphics card once; the sorting and the file are plain JavaScript.
//   bakeLand(PL, S, { start })  -> { buf (ArrayBuffer), land (what went in), name (a file name by start and seed) }
import { classify, drinkDistance, writeLand } from './landfile.js?v=2';

export function bakeLand(PL, S, { start = '' } = {}) {
  const K = PL.K, n = K.n, N = n * n, cell = S.world / n;
  if (PL.running || !K.hgt7 || K.hgt7.length !== N) throw new Error('The land is not finished yet: bake when the run is done.');
  const H = Float32Array.from(K.hgt7), s7 = PL.read('s7'), loose = new Float32Array(N);
  for (let c = 0; c < N; c++) loose[c] = s7[c * 4 + 1];
  // (the lakes alone, and the lab's own rivers, as the Lakes stage found them; the drawn water holds both)
  const lake = K.lakeLvl && K.lakeLvl.length === N ? K.lakeLvl : PL.read('lake'), area = PL.read('area');
  const river = K.riverMask && K.riverMask.length === N ? K.riverMask : null, riverLvl = river ? K.riverLvl : null;
  const isl = !!(S.shapes.on && S.shapes.island), sea = isl ? (S.lakes.on ? S.lakes.sea || 0 : 0) : null;
  const sand = K.sandMask && K.sandMask.length === N ? K.sandMask : null;
  const V = K.vegPx, grow = V && V.length === N * 4 ? new Float32Array(N) : null;
  if (grow) for (let c = 0; c < N; c++) grow[c] = V[c * 4 + 3] / 255;
  const C = classify({ H, loose, grow, lake, area, river, riverLvl, sand, n, cell, sea, rules: { ...(K.landRules || {}), ...(river ? { riverArea: K.riverThr } : {}) } });
  const drink = drinkDistance(C.kind, C.walk, n, cell);
  // the trees: the lab keeps (x, z, height, kind-and-looks); the kind is its place in the start's list of real kinds
  const kinds = S.colour.flora ? String(S.colour.floraKinds || '').split(',').filter(Boolean).slice(0, 16) : [];
  const treeKinds = kinds.length ? kinds : ['tree'], T = K.trees, trees = new Float32Array(T.length);
  for (let t = 0; t < T.length; t += 4) { trees[t] = T[t]; trees[t + 1] = T[t + 1]; trees[t + 2] = T[t + 2]; trees[t + 3] = kinds.length ? Math.floor(T[t + 3]) % 16 % kinds.length : 0; }
  const land = { n, world: S.world, height: S.height, sea, seed: S.shapes.seed, start, H, kind: C.kind, slope: C.slope, walk: C.walk, water: C.water, drink, trees, treeKinds, boulders: K.boulders,
    rules: C.rules, made: 'Erosion Lab bake, ' + new Date().toISOString().slice(0, 10) };
  const buf = writeLand(land);
  return { buf, land, name: (start || 'land') + '-seed' + S.shapes.seed + '.land' };
}
