// THE PLANTS, CHEAPLY (the game's maker was sad not to have the plants just finished): the Flora Library's own trees,
// ferns and shrubs (labs/flora/lib/flora.js) on the land file's own trees, each kind where the Erosion Lab put it, so the
// animals walk round the same trunks the simulation steers them round; and the library's grass tufts on the soil near the
// eye. Every copy is drawn by the library's own steps by distance (a Stand): whole near, then its own picture (FLORA FAR:
// a picture of that very tree, so its shape and colour match the tree you were just looking at), then nothing (the
// ground beyond wears the wood's colour: land.js darkens it).
// Real placement by wetness comes later; this is the land file's placing, as the Erosion Lab baked it.
import { Flora } from '../flora/lib/flora.js?v=52';
import { treesNear, grassSpots } from './land.js';

// for each quality: the form drawn near (whole), the picture's size beyond it (far: the library's FAR, which also says
// where it takes over, by how tall a tree stands on the screen), where nothing is drawn (gone, in plant heights), how far
// round the eye trees are laid out, the grass's reach and spacing. (Before FLORA FAR: Potato drew every tree, even the
// nearest, in its Map form and Normal a Map form in the middle distance, each grown again with fewer pieces, so its
// limbs went other ways than the tree's.)
// (FLORA NEAR 2: whole trees now reach further out, to where a tree is 100 px tall on the screen, and a picture is drawn on
// to 1.6 times that; on an upright phone that is past 200 m for the tallest kinds at Potato and past 330 m at Normal, so
// the trees are laid out further round the eye, or they would stop at a hard line where the picture should still be.)
const Q = {
  potato: { whole: 'potato', far: 'potato', gone: 12, reach: 260, grass: 0, every: 2.2 },
  normal: { whole: 'potato', far: 'normal', gone: 18, reach: 420, grass: 26, every: 1.5 },
  gaming: { whole: 'normal', far: 'gaming', gone: 30, reach: 560, grass: 45, every: 1.1 },
};
const TUFTS = ['tuftShort', 'tuftTall', 'tuftDry'];
// (FLORA BARK: the bark's depth by tier: Potato its furrows shaded only, Normal lit by its relief, Gaming its furrows shading themselves close up)
const BARK_DEPTH = { potato: 1, normal: 2, gaming: 3 };
// (FLORA BARK 3: the island is a damp wood, the game's maker's choice: moss partway up the shady side (the library's damp 2,
// lib/moss.js); desert and dry-ground kinds have none at any damp. ?damp=N in the address tries another, to compare)
const DAMP_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('damp') : null, DAMP = DAMP_Q != null && isFinite(+DAMP_Q) ? Math.max(0, +DAMP_Q) : 2;

export function makePlants(L, scene, renderer, { tier = 'normal' } = {}) {
  const kinds = L.header.treeKinds.slice(), flora = new Flora({ plants: [...kinds, ...TUFTS], renderer, scale: tier === 'gaming' ? 1 : 0.5, barkDepth: BARK_DEPTH[tier] || 2, damp: DAMP });
  let q = Q[tier] || Q.normal;
  const stands = new Map(), lists = {}, heights = {};
  for (const k of kinds) heights[k] = flora.recipeOf(k).height;
  // (a kind's stand, made again bigger when more copies are wanted than it holds)
  function standFor(k, n) {
    let s = stands.get(k);
    if (s && s.cap >= n && s.q === q) return s;
    if (s) { scene.remove(s.group); s.dispose(); }
    const cap = Math.max(64, Math.ceil(n * 1.5));
    s = flora.stand(k, cap, { quality: q.whole, far: q.far, gone: q.gone, shadow: false, seed: 3 + kinds.indexOf(k) }); s.cap = cap; s.q = q; s.stride = 2.5; scene.add(s.group); stands.set(k, s);
    return s;
  }
  let at = null, on = true, grassOn = true;
  function layTrees(x, z) {
    treesNear(L, x, z, q.reach, lists);
    for (const k of kinds) {
      const a = lists[k], n = a.length / 4, s = standFor(k, n); s.count = n;
      for (let i = 0; i < n; i++) s.place(i, a[i * 4], a[i * 4 + 1], a[i * 4 + 2], (a[i * 4] * 7.13 + a[i * 4 + 2] * 3.1) % 6.283, a[i * 4 + 3] / heights[k], (a[i * 4] * 0.37 + a[i * 4 + 2] * 0.11) % 1);
      s.placed();
    }
    at = [x, z];
  }
  // the grass: three tuft kinds, one field each
  const fields = TUFTS.map((id) => { const f = flora.field(id, 6000, { quality: tier === 'gaming' ? 'normal' : 'potato', shadow: false }); f.count = 0; scene.add(f); return f; });
  let gAt = null;
  function layGrass(x, z) {
    const sp = q.grass > 0 && grassOn ? grassSpots(L, x, z, q.grass, q.every, 3) : [], n = [0, 0, 0];
    for (let i = 0; i < sp.length; i += 6) { const k = sp[i + 5], f = fields[k]; if (n[k] >= 6000) continue; f.place(n[k]++, sp[i], sp[i + 1], sp[i + 2], sp[i + 3], sp[i + 4], (sp[i] * 0.71 + sp[i + 2] * 0.3) % 1); }
    fields.forEach((f, k) => { f.count = n[k]; f.placed(); });
    gAt = [x, z];
  }
  const stats = { trees: 0, whole: 0, simple: 0, standIn: 0, tufts: 0, triangles: 0 };
  function update(camera, time, ground) {
    flora.update(time);
    const e = camera.position, high = e.y - ground(e.x, e.z);
    if (on && (!at || Math.hypot(e.x - at[0], e.z - at[1]) > q.reach * 0.22)) layTrees(e.x, e.z);
    stats.whole = stats.simple = stats.standIn = stats.triangles = 0; stats.trees = 0;
    for (const s of stands.values()) {
      s.group.visible = on; if (!on) continue;
      s.update(camera); stats.whole += s.stats.whole; stats.simple += s.stats.simple; stats.standIn += s.stats.standIn; stats.triangles += s.stats.triangles; stats.trees += s.count;
    }
    // (grass only when the eye is low enough to see it)
    const wantGrass = grassOn && q.grass > 0 && high < q.grass * 2.5;
    if (wantGrass && (!gAt || Math.hypot(e.x - gAt[0], e.z - gAt[1]) > q.grass * 0.18)) layGrass(e.x, e.z);
    if (!wantGrass && gAt) { fields.forEach((f) => { f.count = 0; }); gAt = null; }
    stats.tufts = fields.reduce((t, f) => t + f.count, 0); stats.triangles += fields.reduce((t, f) => t + f.count * f.userData.plant.triangles, 0);
    return stats;
  }
  return {
    flora, update, stats,
    setOn(v) { on = v; if (on) at = null; },
    setGrass(v) { grassOn = v; gAt = null; if (!v) fields.forEach((f) => { f.count = 0; }); },
    setTier(t) { q = Q[t] || Q.normal; at = null; gAt = null; flora.setBarkDepth(BARK_DEPTH[t] || 2); },
  };
}
