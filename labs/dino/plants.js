// THE PLANTS, CHEAPLY (the game's maker was sad not to have the plants just finished): the Flora Library's own trees,
// ferns and shrubs (labs/flora/lib/flora.js) on the land file's own trees, each kind where the Erosion Lab put it, so the
// animals walk round the same trunks the simulation steers them round; and the library's grass tufts on the soil near the
// eye. Every copy is drawn by the library's own steps by distance (a Stand): whole near, then its own picture (FLORA FAR:
// a picture of that very tree, so its shape and colour match the tree you were just looking at).
// Real placement by wetness comes later; this is the land file's placing, as the Erosion Lab baked it.
//
// NOTHING SWITCHES ON OR OFF IN VIEW (DINO VIEW 1, the game's maker, 2026-12-20: "The lod is pretty bad with it suddenly
// appearing in chunks. I thought we were using imposters at further distances. And I thought I had a standing rule about
// plants rising from the ground rather than popping into existence."). Before, trees were laid out in a ring round the eye
// and drawn to a set number of their own heights, then nothing, and grass tufts were laid out to a hard edge: each time the
// eye had moved a step, a crescent of grass or trees came on (or went off) at once, and the whole grass went off when the
// eye rose. Now:
//   - every tree, fern and shrub on the island is its own picture beyond the whole ones, out to where it stands a few
//     pixels tall on the screen (a wood seen from far is there), and sinks into the ground below that (PX: too small to see);
//     the pictures of the whole island are laid once (the library's pictureField) and cost the processor nothing a frame;
//   - the whole trees round the eye are laid out further than they can be whole (the hand-over to the picture with room to
//     spare), so a copy changes from the far pictures to the stand near the eye while it is the same picture in both;
//   - a grass tuft is grown up from its root as it comes into reach and sinks back as it leaves (the library's rise, by its
//     own distance from the eye), laid out beyond where it is drawn, so no patch of tufts comes on at once; the tufts are
//     let go only when every one is sunk.
import * as THREE from 'three';
import { Flora } from '../flora/lib/flora.js?v=55';
import { islandRecipes } from './leaves.js?v=1';
import { grassSpots } from './land.js?v=4';
import { broadSlopes } from './hills.js?v=1';
import { PX, GRASS_RISE, GRASS_LAY, treeReach, relayTrees, relayGrass, grassNear } from './reach.js?v=1';

// for each quality: the form drawn near (whole), the picture's size beyond it (far: the library's FAR, which also says
// where it takes over, by how tall a tree stands on the screen), the grass's reach and spacing
const Q = {
  potato: { whole: 'potato', far: 'potato', grass: 0, every: 2.2 },
  normal: { whole: 'potato', far: 'normal', grass: 26, every: 1.5 },
  gaming: { whole: 'normal', far: 'gaming', grass: 45, every: 1.1 },
};
const TUFTS = ['tuftShort', 'tuftTall', 'tuftDry'];
// (FLORA BARK: the bark's depth by tier: Potato its furrows shaded only, Normal lit by its relief, Gaming its furrows shading themselves close up)
const BARK_DEPTH = { potato: 1, normal: 2, gaming: 3 };
// (FLORA BARK 3: the island is a damp wood, the game's maker's choice: moss partway up the shady side (the library's damp 2,
// lib/moss.js); desert and dry-ground kinds have none at any damp. ?damp=N in the address tries another, to compare)
const DAMP_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('damp') : null, DAMP = DAMP_Q != null && isFinite(+DAMP_Q) ? Math.max(0, +DAMP_Q) : 2;
const CELL = 64;          // (the trees by squares of the land, to find those round the eye quickly)
// (DINO VIEW 2: the island's own leaf colours, leaves.js; ?leaves=library in the address draws the library's own, to compare)
const LOOK_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('leaves') : null;

export function makePlants(L, scene, renderer, { tier = 'normal' } = {}) {
  const kinds = L.header.treeKinds.slice(), flora = new Flora({ plants: [...kinds, ...TUFTS], recipes: LOOK_Q === 'library' ? null : islandRecipes(kinds), renderer, scale: tier === 'gaming' ? 1 : 0.5, barkDepth: BARK_DEPTH[tier] || 2, damp: DAMP, landLight: true });
  // (DINO VIEW 3: each copy, whole or its picture, takes the sun as the hillside it stands on does)
  { const B = broadSlopes(L), map = new THREE.DataTexture(B.data, B.size, B.size, THREE.RGBAFormat, THREE.UnsignedByteType); map.magFilter = map.minFilter = THREE.LinearFilter; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; map.generateMipmaps = false; map.needsUpdate = true; flora.setLand({ map, world: L.world }); }
  let q = Q[tier] || Q.normal;
  // every copy on the island by kind: x, y, z, height; and the squares each lies in
  const all = {}, heights = {}, T = L.trees || [], half = L.world / 2, G = Math.ceil(L.world / CELL);
  for (const k of kinds) { heights[k] = flora.recipeOf(k).height; all[k] = { xyz: [], cells: new Map(), tallest: 0 }; }
  for (let t = 0; t < T.length; t += 6) { const a = all[kinds[T[t + 5]]], i = a.xyz.length / 4; a.xyz.push(T[t], T[t + 2], T[t + 1], T[t + 3]); a.tallest = Math.max(a.tallest, T[t + 3]); const c = Math.floor((T[t + 1] + half) / CELL) * G + Math.floor((T[t] + half) / CELL); if (!a.cells.has(c)) a.cells.set(c, []); a.cells.get(c).push(i); }
  for (const k of kinds) { all[k].xyz = Float32Array.from(all[k].xyz); all[k].dense = Math.max(1, ...[...all[k].cells.values()].map((l) => l.length)); }
  // each copy's turn, size and shade, by where it stands (the same numbers wherever it is drawn)
  const turnOf = (x, z) => (x * 7.13 + z * 3.1) % 6.283, tintOf = (x, z) => (x * 0.37 + z * 0.11) % 1;
  // a kind: its stand near the eye (whole, handing over, its picture), and the field of its pictures over the island
  const K = new Map();
  function build(k, cap) {
    const old = K.get(k), a = all[k], n = a.xyz.length / 4;
    // (the new stand made before the old is let go: the picture is shared, so it is not drawn again)
    const s = flora.stand(k, cap, { quality: q.whole, far: q.far, gone: 1e9, shadow: false, seed: 3 + kinds.indexOf(k), rise: { px: PX } }); s.stride = 2.5;
    const far = s.pictureField(Math.max(1, n));
    for (let i = 0; i < n; i++) { const x = a.xyz[i * 4], y = a.xyz[i * 4 + 1], z = a.xyz[i * 4 + 2]; far.place(i, x, y, z, turnOf(x, z), a.xyz[i * 4 + 3] / heights[k], tintOf(x, z)); }
    far.count = n; far.placed(); far.visible = on;
    if (old) { scene.remove(old.s.group, old.far); old.s.dispose(); old.far.disposeField(); }
    s.group.visible = on; scene.add(s.group, far);
    const r = { s, far, cap, q, held: [], at: null, reach: 0 }; K.set(k, r); return r;
  }
  let on = true, grassOn = true;
  // lay out a kind's copies within reach of (x, z) on its stand, and hold them back from its far field
  function layKind(k, r, x, z, reach) {
    const a = all[k], P = a.xyz, near = [];
    const c0 = Math.floor((x - reach + half) / CELL), c1 = Math.floor((x + reach + half) / CELL), d0 = Math.floor((z - reach + half) / CELL), d1 = Math.floor((z + reach + half) / CELL), r2 = reach * reach;
    for (let j = Math.max(0, d0); j <= Math.min(G - 1, d1); j++) for (let i = Math.max(0, c0); i <= Math.min(G - 1, c1); i++) {
      const list = a.cells.get(j * G + i); if (!list) continue;
      for (const t of list) { const dx = P[t * 4] - x, dz = P[t * 4 + 2] - z; if (dx * dx + dz * dz <= r2) near.push(t); }
    }
    // (a stand made again costs a frame its whole island of pictures, so it is made big enough for the densest squares
    // round the eye at this reach at once, never a few copies more each time)
    const big = Math.min(P.length / 4, a.dense * Math.ceil(Math.PI * (reach / CELL + 0.75) ** 2));
    if (near.length > r.cap || (!r.at && r.cap < big)) r = build(k, Math.max(64, Math.ceil(near.length * 1.5), big));
    const s = r.s; s.count = near.length;
    near.forEach((t, i) => { const px = P[t * 4], pz = P[t * 4 + 2]; s.place(i, px, P[t * 4 + 1], pz, turnOf(px, pz), P[t * 4 + 3] / heights[k], tintOf(px, pz)); });
    s.placed();
    for (const t of r.held) r.far.hold(t, false);
    for (const t of near) r.far.hold(t, true);
    r.far.held(); r.held = near; r.at = [x, z]; r.reach = reach;
  }
  // the grass: three tuft kinds, one field each, each tuft risen by its own distance from the eye
  let fields = [], fieldCap = 0;
  function makeFields(cap) {
    for (const f of fields) { scene.remove(f); flora.dispose(f); }
    fieldCap = cap;
    fields = TUFTS.map((id) => { const f = flora.field(id, cap, { quality: tier === 'gaming' ? 'normal' : 'potato', shadow: false }); f.count = 0; f.visible = true; scene.add(f); return f; });
    riseGrass();
  }
  function riseGrass() { for (const f of fields) flora.rise(f, q.grass > 0 ? { from: q.grass * GRASS_RISE[0], to: q.grass * GRASS_RISE[1], by: 'm' } : null); }
  let gAt = null;
  function layGrass(x, z) {
    const sp = grassSpots(L, x, z, q.grass * GRASS_LAY, q.every, 3), n = [0, 0, 0];
    for (let i = 0; i < sp.length; i += 6) n[sp[i + 5]]++;
    if (Math.max(...n) > fieldCap) makeFields(Math.ceil(Math.max(...n) * 1.3));
    n.fill(0);
    for (let i = 0; i < sp.length; i += 6) { const k = sp[i + 5]; fields[k].place(n[k]++, sp[i], sp[i + 1], sp[i + 2], sp[i + 3], sp[i + 4], (sp[i] * 0.71 + sp[i + 2] * 0.3) % 1); }
    fields.forEach((f, k) => { f.count = n[k]; f.placed(); });
    gAt = [x, z];
  }
  function dropGrass() { fields.forEach((f) => { f.count = 0; }); gAt = null; }
  makeFields(4000);
  for (const k of kinds) build(k, 64);
  const stats = { trees: 0, whole: 0, simple: 0, standIn: 0, far: 0, tufts: 0, triangles: 0 };
  function update(camera, time, ground) {
    flora.update(time);
    const e = camera.position;
    stats.whole = stats.simple = stats.standIn = stats.triangles = stats.far = 0; stats.trees = 0;
    for (const [k, r0] of K) {
      let r = r0;
      if (r.q !== q) r = build(k, r.cap);
      r.s.group.visible = on; r.far.visible = on; if (!on) continue;
      // (laid out again when the eye has gone TREE_STEP of the way out, or the screen grew so a copy is whole further off)
      const s1 = r.s.stepsFor(camera)[0], reach = treeReach(s1, all[k].tallest);
      if (relayTrees(r.at, r.reach, e.x, e.z, reach)) { layKind(k, r, e.x, e.z, reach); r = K.get(k); }
      r.s.update(camera);
      const st = r.s.stats; stats.whole += st.whole; stats.simple += st.simple; stats.standIn += st.standIn; stats.triangles += st.triangles; stats.trees += r.s.count;
      stats.far += r.far.count - r.held.length; stats.triangles += (r.far.count - r.held.length) * 2;
    }
    // the grass, laid out round the eye while any soil is near enough for a tuft to show
    const wantGrass = grassOn && q.grass > 0 && grassNear(e, ground, q.grass);
    if (wantGrass && relayGrass(gAt, q.grass, e.x, e.z)) layGrass(e.x, e.z);
    if (!wantGrass && gAt) dropGrass();
    stats.tufts = fields.reduce((t, f) => t + f.count, 0); stats.triangles += fields.reduce((t, f) => t + f.count * f.userData.plant.triangles, 0);
    return stats;
  }
  return {
    flora, update, stats, kinds: K,
    setOn(v) { on = v; for (const r of K.values()) { r.s.group.visible = v; r.far.visible = v; } },
    setGrass(v) { grassOn = v; if (!v) dropGrass(); },
    setTier(t) { q = Q[t] || Q.normal; dropGrass(); riseGrass(); flora.setBarkDepth(BARK_DEPTH[t] || 2); },
  };
}
