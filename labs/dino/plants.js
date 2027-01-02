// THE PLANTS: the Flora Library's own trees, ferns and shrubs (labs/flora/lib/flora.js) at the land file's own trees, so the
// animals walk round the same trunks the simulation steers them round; which jungle kind each is, what grows on the steep
// places and between the trees is jungle.js's (DINO PLANTS 1), its recipes kinds.js's; and near the eye the open grass's tufts
// and the forest floor's low plants. Every copy is drawn by the library's own steps by distance (a Stand): whole near, then its own picture (FLORA FAR:
// a picture of that very tree, so its shape and colour match the tree you were just looking at).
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
import { IslandFlora, VARIED } from './kinds.js?v=10';
import { islandRecipes, ISLAND_LEAVES } from './leaves.js?v=3';
import { KINDS, TREES, TRUNK_SHARE, footIn, jungleSteps, floorSpots, drawnHeight } from './jungle.js?v=11';
import { drain, nextFrame } from './steps.js?v=2';
import { known } from './gpuwait.js?v=1';
import { barkAhead } from '../flora/lib/paint.js?v=50';
import { cellsOf } from '../flora/lib/grow.js?v=50';
import { packCells } from '../flora/lib/cells.js?v=50';
import { RECIPE } from '../flora/lib/recipes.js?v=49';
import { grassSpots, GROUND_STEPS } from './land.js?v=7';
import { broadSlopes } from './hills.js?v=1';
import { treeId, givesWood, isSown, fencedOut } from './gather.js?v=6';
import { apart } from './footprint.js?v=3';
import { PX, GRASS_RISE, GRASS_LAY, treeReach, relayTrees, relayGrass, grassNear } from './reach.js?v=2';

// for each quality: the form drawn near (whole), the picture's size beyond it (far: the library's FAR, which also says
// where it takes over, by how tall a tree stands on the screen), the grass's reach and spacing
// (each is a step of a dial of its own, dials.js: `plants`, `grass`, `undergrowth`, `bark`; a quality is one step for each)
export const FORM = { potato: { whole: 'potato', far: 'potato' }, normal: { whole: 'potato', far: 'normal' }, gaming: { whole: 'normal', far: 'gaming' } };
export const LAWN = { potato: { grass: 0, every: 2.2 }, normal: { grass: 26, every: 1.5 }, gaming: { grass: 45, every: 1.1 } };
// (DINO PLANTS 1: the open grass's tufts, green now, no straw-pale one; and the forest floor's low plants, `size` their share
// of the library's: a small lady fern, a broad-leaved seedling)
const TUFTS = ['tuftShort', 'tuftTall', 'longGrass'], FLOOR = [['weedBroad', 1.5], ['groundFern', 0.75]], CARPET = [...TUFTS.map((id) => [id, id === 'longGrass' ? 0.8 : 1]), ...FLOOR];
// (DINO PLANTS 1: a low plant's far picture is smaller, and takes over later, where it is as small on the screen: seventeen
// kinds' pictures are a good deal of a small machine's memory)
const LOW_FAR = { views: 12, cell: 64, px: 64 }, SMALL_FAR = { groundFern: LOW_FAR, longGrass: LOW_FAR, elephantEar: LOW_FAR, cycad: LOW_FAR, horsetail: LOW_FAR };
// (FLORA BARK: the bark's depth by tier: Potato its furrows shaded only, Normal lit by its relief, Gaming its furrows shading themselves close up)
export const BARK_DEPTH = { potato: 1, normal: 2, gaming: 3 };
// (FLORA BARK 3: the island is a damp wood, the game's maker's choice: moss partway up the shady side (the library's damp 2,
// lib/moss.js); desert and dry-ground kinds have none at any damp. ?damp=N in the address tries another, to compare)
const DAMP_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('damp') : null, DAMP = DAMP_Q != null && isFinite(+DAMP_Q) ? Math.max(0, +DAMP_Q) : 2;
const CELL = 64;          // (the trees by squares of the land, to find those round the eye quickly)
// (DINO VIEW 2: the island's own leaf colours, leaves.js; ?leaves=library in the address draws the library's own, to compare)
const LOOK_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('leaves') : null;

// THE LIBRARY MADE READY: its leaves and bark painted (over a second at one go, on a desktop: the longest single piece there is), then, `ahead`,
// each kind grown and its far picture taken, which the plants below find done. `hold` is let go once they stand
// (away: libraryAway's, below: the pictures painted and every kind grown by workers (ahead.js); what does not come is made here, as without them)
export function* librarySteps(L, renderer, { tier = 'normal', clear = false, form = tier, lawn = tier, bark = BARK_DEPTH[tier] || 2 } = {}, ahead = true, away = null) {
  const { ids, recipes, scale } = wantedOf(tier), q = FORM[form] || FORM.normal;
  let art = null; if (ahead && away) yield away.pics.then(([b, a]) => { if (a && b) art = { ...a, bark: b }; });
  if (ahead && !art) yield* barkAhead('real', { before: !bark });
  const flora = new IslandFlora({ plants: ids, recipes, renderer, scale, barkDepth: bark, damp: DAMP, landLight: true, clear, art });
  // (DINO VIEW 3: each copy, whole or its picture, takes the sun as the hillside it stands on does)
  { const B = broadSlopes(L), map = new THREE.DataTexture(B.data, B.size, B.size, THREE.RGBAFormat, THREE.UnsignedByteType); map.magFilter = map.minFilter = THREE.LinearFilter; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; map.generateMipmaps = false; map.needsUpdate = true; flora.setLand({ map, world: L.world }); } yield;
  const hold = [], bakes = [], came = (id, seed) => { const g = away?.grown.get(grownAs(id, seed)); return g ? g.got.then((v) => { if (v) flora.hand(id, g.o, v); }) : null; }; if (ahead) {
    for (const k of KINDS) { const o = standOf(k, q); yield came(SAME[k] || k, o.seed); const g = flora.geometry(k, { quality: o.quality, seed: o.seed }); bakes.push(flora.bakesSoon(g, o.far, o.quality)); g.dispose(); yield; }
    yield Promise.all(bakes).then(() => known(renderer, nextFrame));
    for (const k of KINDS) { const o = standOf(k, q); hold.push(Object.assign(flora.stand(k, 1, { ...o, gone: 1e9, shadow: false }), { kind: k })); yield; }
    for (const [id] of CARPET) { yield came(id); flora.geometry(id, { quality: tuftOf(id, tier) }).dispose(); yield; }
  }
  return { flora, hold };
}
const wantedOf = (tier) => { const ids = [...new Set([...KINDS, 'ivyClimbing', ...CARPET.map((c) => c[0])])]; return { ids, recipes: LOOK_Q === 'library' ? VARIED : { ...VARIED, ...islandRecipes(ids, ISLAND_LEAVES, VARIED) }, scale: tier === 'gaming' ? 1 : 0.5 }; };
// the same asked of the workers as early as can be, before the land itself is there: -> { pics: [bark, atlas], grown: by kind { o: how, got } }
export function libraryAway(away, { tier = 'normal', form = tier, bark = BARK_DEPTH[tier] || 2 } = {}) {
  const { ids, recipes, scale } = wantedOf(tier), q = FORM[form] || FORM.normal, all = { ...RECIPE, ...recipes }, names = [...new Set(ids.flatMap((id) => cellsOf(all[id])))], uv = packCells(names, scale).uv, grown = new Map();
  const pics = Promise.all([away.ask('bark', { style: 'real', how: { before: !bark } }), away.ask('atlas', { style: 'real', names, scale })]);
  const grow = (id, o) => { const r = all[id], v = r.wears && all[r.wears]; if (!r.bareOf) grown.set(grownAs(id, o.seed), { o, got: away.ask('grow', { recipe: r, worn: v ? { id: v.id, leaf: v.leaf } : null, seed: o.seed, quality: o.quality, uv }) }); };
  for (const k of KINDS) { const o = standOf(k, q); grow(k, { quality: o.quality, seed: o.seed }); } for (const [id] of CARPET) grow(id, { quality: tuftOf(id, tier) }); return { pics, grown };
}
// (by its seed too: the ground fern and the long grass are asked for twice, once for the stands and once for the grass round the eye)
const grownAs = (id, seed) => id + '|' + (seed ?? '');
const SAME = { berryBare: 'berry' }, standOf = (k, q) => ({ quality: q.whole, far: SMALL_FAR[k] || q.far, seed: 3 + KINDS.indexOf(SAME[k] || k) }), tuftOf = (id, tier) => (tier === 'gaming' && TUFTS.includes(id) ? 'normal' : 'potato');
// (plantSteps: the same work a piece at a time, steps.js. clear: leaves make way before the eye when setClear says (kinds.js))
export const makePlants = (L, scene, renderer, how) => drain(plantSteps(L, scene, renderer, how));
export function* plantSteps(L, scene, renderer, { eye = null, tier = 'normal', clear = false, form = tier, lawn: lawn0 = tier, bark = BARK_DEPTH[tier] || 2, ground = tier, more = tier === 'potato' ? 0 : 1, seen: seen0 = 1, lib = null, gather = true, loose = false, sown = null, away = null } = {}) {
  const kinds = gather ? KINDS : KINDS.filter((k) => !k.startsWith('berry')), made = lib || (yield* librarySteps(L, renderer, { tier, clear, form, lawn: lawn0, bark }, false)), flora = made.flora;
  let q = FORM[form] || FORM.normal, lawn = LAWN[lawn0] || LAWN.normal, lawnTo = lawn, up = 1, seen = seen0;          // (up: how far the grass is grown while it changes over, 1 all; seen: PX times this)
  // every copy on the island by kind: x, y, z, height; and the squares each lies in (jungle.js says which plant stands
  // where, on the ground as this quality draws it: planted again when the quality changes)
  const all = {}, heights = {}, half = L.world / 2, G = Math.ceil(L.world / CELL);
  for (const k of kinds) heights[k] = flora.recipeOf(k).height;
  let P = null, yAt = null;
  // WHERE SOMETHING IS BUILT nothing low grows (built.js: { x, z, turn, w, d }): neither the plants whose leaves would come through it nor the grass. Trees and berry bushes stay: nothing is built on them
  let kept = []; const LOW = kinds.filter((k) => !TREES.includes(k) && !k.startsWith('berry')), under = (x, z, h = 0) => kept.some((b) => apart(b, x, z) < Math.min(0.7, 0.12 + h * 0.3));
  function keepOut(list) {
    const was = kept; kept = list.map((b) => ({ ...b })); gAt = null; for (const k of LOW) { const a = all[k], X = a.xyz, seen = new Set(); for (const b of [...was, ...kept]) { const R = Math.hypot(b.w, b.d) / 2 + 0.7, c0 = Math.floor((b.x - R + half) / CELL), c1 = Math.floor((b.x + R + half) / CELL), d0 = Math.floor((b.z - R + half) / CELL), d1 = Math.floor((b.z + R + half) / CELL);
      for (let j = d0; j <= d1; j++) for (let i = c0; i <= c1; i++) for (const t of a.cells.get(j * G + i) || []) { if (seen.has(t)) continue; seen.add(t); const on = under(X[t * 4], X[t * 4 + 2], X[t * 4 + 3]) || down.has(a.from[t]); if (on !== !!a.off[t]) { const s = spotAt(k, t, a.from[t]); if (s) hide(s, on); } } } }
  }
  // (slice 2: the land file's trees that are down, by their numbers there: not drawn here, neither whole nor as a picture (felled.js draws
  // what is in their place); a.off marks them among a kind's copies, and `spots` says which copy each of the land's trees is)
  const down = new Set(), spots = new Int32Array((L.trees ? L.trees.length : 0) / 6).fill(-1), COPY = 1 << 22, bare = new Set(), bushes = new Map(); let laidOut = 0, barAgain = null; const onBuilt = [];
  // WHAT SOMEBODY PLANTED (planted.js; `sown()`: all of it, gather.js's records) stands among a kind's own copies from the day it is grown: each kind that can be planted is laid out with ROOM for so many more, their
  // places filled as they are planted, so nothing is laid out again for one. While it still grows (`young`) felled.js draws it. extra: which copy of which kind each is, as `spots` says it for the land's own trees
  const ROOM = { berry: 160, berryBare: 160, fig: 40 }, young = new Set(), extra = new Map(), ownOf = (k) => (k === 'berryBare' ? 'berry' : k), planted = (k) => (sown ? sown().filter((r) => r.kind === ownOf(k)) : []);
  function widen(k, xyz, from) { const more = sown ? ROOM[k] || 0 : 0, n = xyz.length / 4; if (!more) return { xyz, from, n, room: n }; const X = new Float32Array((n + more) * 4), F = new Int32Array(n + more).fill(-9); X.set(xyz); F.set(from); return { xyz: X, from: F, n, room: n + more }; }
  function putIn(k, a, r) {
    if (a.n >= a.room) return -1; const i = a.n++, slope = Math.atan(Math.hypot(a.Y[0](r.x + 0.75, r.z) - a.Y[0](r.x - 0.75, r.z), a.Y[0](r.x, r.z + 0.75) - a.Y[0](r.x, r.z - 0.75)) / 1.5) * 180 / Math.PI; a.xyz.set([r.x, a.Y[0](r.x, r.z) - footIn(k, r.h, slope), r.z, r.h], i * 4); a.from[i] = r.n; a.off[i] = 1; a.tallest = Math.max(a.tallest, r.h);
    for (let s = 0, was = a.Y[0](r.x, r.z); s < a.Y.length - 1; s++) { const y = a.Y[s + 1](r.x, r.z); a.seat[i * 3 + s] = y - was; was = y; } const c = Math.floor((r.z + half) / CELL) * G + Math.floor((r.x + half) / CELL); if (!a.cells.has(c)) a.cells.set(c, []); a.cells.get(c).push(i); return i;
  }
  // (ground: the quality whose ground is drawn (land.js GROUND_STEPS); more: whether anything grows between the land's own trees.
  // `turn`, handed a kind that is planted anew, says when to go over to it: at once, or one kind a frame (replant))
  let now = { ground, more };
  function* planting({ ground, more }, turn = null) {
    const steps = GROUND_STEPS[ground] || GROUND_STEPS.normal, step = steps[0][1], Y = steps.map((s) => drawnHeight(L, s[1])), how = { step, more, gather, loose: loose && !P }; let had = null; if (away) { const A = away; away = null; yield A.then((v) => { had = v && v.how === JSON.stringify(how) ? v.P : null; }); } const P2 = yield* jungleSteps(L, { ...how, had }), fresh = {};          // (loose: what loose.js goes by, worked out once: it is the same at every quality)
    for (const k of kinds) {
      const { xyz, from, n, room } = widen(k, P2[k], P2.from[k]), a = fresh[k] = { xyz, from, n, room, Y, off: new Uint8Array(room), cells: new Map(), tallest: 0 }; a.off.fill(1, n);
      for (let i = 0; i < n; i++) { a.tallest = Math.max(a.tallest, xyz[i * 4 + 3]); const c = Math.floor((xyz[i * 4 + 2] + half) / CELL) * G + Math.floor((xyz[i * 4] + half) / CELL); if (!a.cells.has(c)) a.cells.set(c, []); a.cells.get(c).push(i); }
      // (how much lower the drawn ground under each is at each coarser step: kinds.js `seats`)
      const S = a.seat = new Float32Array(xyz.length / 4 * 3);
      for (let i = 0; i < n; i++) for (let s = 0, was = Y[0](xyz[i * 4], xyz[i * 4 + 2]); s < Y.length - 1; s++) { const y = Y[s + 1](xyz[i * 4], xyz[i * 4 + 2]); S[i * 3 + s] = y - was; was = y; }
      a.dense = Math.max(1, ...[...a.cells.values()].map((l) => l.length)); yield;
    }
    flora.setSeats(steps); P = P2; yAt = Y[0]; now = { ground, more }; if (kept.length) for (const k of LOW) if (fresh[k]) for (let i = 0; i < fresh[k].n; i++) if (under(fresh[k].xyz[i * 4], fresh[k].xyz[i * 4 + 2], fresh[k].xyz[i * 4 + 3])) fresh[k].off[i] = 1;
    for (let j = 0; j < kinds.length; j++) {
      const k = kinds[j], a = fresh[k]; if (all[k] && !k.startsWith('berry')) for (const t of all[k].from) if (t >= 0) spots[t] = -1; for (const r of planted(k)) putIn(k, a, r);
      if (k === 'berry' || k === 'berryBare') { if (k === 'berry') bushes.clear(); for (let i = 0; i < a.n; i++) { if (k === 'berry') bushes.set(a.from[i], i); a.off[i] = bare.has(a.from[i]) === (k === 'berry') || young.has(a.from[i]) ? 1 : 0; } }
      else for (let i = 0; i < a.n; i++) if (a.from[i] >= 0) { if (isSown(a.from[i])) { extra.set(a.from[i], [k, i]); a.off[i] = down.has(a.from[i]) ? 1 : 0; } else spots[a.from[i]] = j * COPY + i; if (down.has(a.from[i])) a.off[i] = 1; }
      if (barAgain) barAgain(k, a); all[k] = a; laidOut++; if (turn) { turn(k); yield; }
    }
  }
  const plant = (t) => drain(planting({ ground: t, more: t === 'potato' ? 0 : 1 }));
  if (sown) for (const r of sown()) if (!r.up) (r.kind === 'berry' ? young : down).add(r.n);
  yield* planting(now);
  // each copy's turn, size and shade, by where it stands (the same numbers wherever it is drawn)
  const turnOf = (x, z) => (x * 7.13 + z * 3.1) % 6.283, tintOf = (x, z) => (x * 0.37 + z * 0.11) % 1;
  const seat = (M, i, S, t) => { M[i * 16 + 3] = S[t * 3]; M[i * 16 + 7] = S[t * 3 + 1]; M[i * 16 + 11] = S[t * 3 + 2]; };
  // a kind: its stand near the eye (whole, handing over, its picture), and the field of its pictures over the island
  const K = new Map();
  function build(k, cap) {
    const old = K.get(k), a = all[k], n = a.xyz.length / 4;
    // (the new stand made before the old is let go: the picture is shared, so it is not drawn again)
    const s = flora.stand(k, cap, { ...standOf(k, q), gone: 1e9, shadow: false, rise: { px: PX.map((v) => v * seen) } }); s.stride = 2.5;
    const far = s.pictureField(Math.max(1, n));
    for (let i = 0; i < n; i++) { const x = a.xyz[i * 4], y = a.xyz[i * 4 + 1], z = a.xyz[i * 4 + 2]; far.place(i, x, y, z, turnOf(x, z), a.xyz[i * 4 + 3] / heights[k], tintOf(x, z)); seat(far.instanceMatrix.array, i, a.seat, i); }
    for (let i = 0; i < n; i++) if (a.off[i]) far.hold(i, true);
    far.count = n; far.placed(); far.visible = on;
    if (old) { scene.remove(old.s.group, old.far); old.s.dispose(); old.far.disposeField(); }
    s.group.visible = on; scene.add(s.group, far); if (k.startsWith('berry')) for (const o of [s.group, far]) o.traverse((q) => { q.userData.look = 'berry'; });          // (island.js firstLook)
    const r = { s, far, cap, q, held: [], at: null, reach: 0 }; K.set(k, r); for (const fn of onBuilt) fn(k); return r;
  }
  let on = true, grassOn = true;
  // a kind's copies within reach of (x, z); and how large a stand they want: a stand made again costs a frame its whole island of pictures, so it is made big enough for the densest squares
  // round the eye at this reach at once, never a few copies more each time
  function nearOf(k, x, z, reach) {
    const a = all[k], P = a.xyz, near = [];
    const c0 = Math.floor((x - reach + half) / CELL), c1 = Math.floor((x + reach + half) / CELL), d0 = Math.floor((z - reach + half) / CELL), d1 = Math.floor((z + reach + half) / CELL), r2 = reach * reach;
    for (let j = Math.max(0, d0); j <= Math.min(G - 1, d1); j++) for (let i = Math.max(0, c0); i <= Math.min(G - 1, c1); i++) {
      const list = a.cells.get(j * G + i); if (!list) continue;
      for (const t of list) { const dx = P[t * 4] - x, dz = P[t * 4 + 2] - z; if (dx * dx + dz * dz <= r2 && !a.off[t]) near.push(t); }
    }
    return near;
  }
  const bigOf = (k, reach) => Math.min(all[k].xyz.length / 4, all[k].dense * Math.ceil(Math.PI * (reach / CELL + 0.75) ** 2)), roomOf = (k, n, reach) => Math.max(64, Math.ceil(n * 1.5), bigOf(k, reach)), roomFor = (k, p, reach) => roomOf(k, nearOf(k, p.x, p.z, reach).length, reach);
  // lay them out on its stand, and hold them back from its far field
  function layKind(k, r, x, z, reach) {
    const a = all[k], P = a.xyz, near = nearOf(k, x, z, reach);
    if (near.length > r.cap || (!r.at && r.cap < bigOf(k, reach))) r = build(k, roomOf(k, near.length, reach));
    const s = r.s; s.count = near.length;
    near.forEach((t, i) => { const px = P[t * 4], pz = P[t * 4 + 2]; s.place(i, px, P[t * 4 + 1], pz, turnOf(px, pz), P[t * 4 + 3] / heights[k], tintOf(px, pz)); seat(s.M, i, a.seat, t); });
    s.placed();
    for (const t of r.held) r.far.hold(t, !!a.off[t]);
    for (const t of near) r.far.hold(t, true);
    r.far.held(); r.held = near; r.at = [x, z]; r.reach = reach;
  }
  // ONE OF THE LAND'S TREES (its number there): where and how big it is drawn, or null (none stands at that number at this quality)
  // (a bush somebody planted, while it grows: as the one with no berries on it)
  function spot(n) { if (isSown(n)) { const e = extra.get(n), i = bushes.get(n); return e ? spotAt(e[0], e[1], n) : i !== undefined ? spotAt('berryBare', i, n) : null; } const c = spots[n] ?? -1; return c < 0 ? null : spotAt(kinds[Math.floor(c / COPY)], c % COPY, n); }
  function spotAt(k, i, n) {
    const a = all[k], X = a.xyz; if (a.from[i] !== n) return null;
    const x = X[i * 4], z = X[i * 4 + 2], h = X[i * 4 + 3]; return { n, kind: k, i, x, y: X[i * 4 + 1], z, height: h, size: h / heights[k], turn: turnOf(x, z), tint: tintOf(x, z), seat: [a.seat[i * 3], a.seat[i * 3 + 1], a.seat[i * 3 + 2]] };
  }
  // it is taken out of the forest, or put back (on: down): one copy off its kind's stand and one mark on its far pictures, nothing laid out again
  function setDown(n, on) {
    if (on ? down.has(n) : !down.has(n)) return; if (on) down.add(n); else down.delete(n);
    const s = spot(n); if (s) hide(s, on);
  }
  function hide(s, on) {
    const k = s.kind, r = K.get(k), a = all[k], i = s.i; if ((a.bar && a.bar[i]) || young.has(s.n)) on = true; a.off[i] = on ? 1 : 0;          // (a.bar: a fence stands there, keepOff)
    if (!r) return; const at = r.held.indexOf(i), S = r.s;
    if (on && at >= 0) { const last = r.held.length - 1; if (at !== last) { S.M.copyWithin(at * 16, last * 16, last * 16 + 16); S.V.copyWithin(at * 3, last * 3, last * 3 + 3); S.P.copyWithin(at * 4, last * 4, last * 4 + 4); r.held[at] = r.held[last]; } r.held.pop(); S.count = last; S.placed(); }
    else if (!on && at < 0 && r.at && Math.hypot(s.x - r.at[0], s.z - r.at[1]) <= r.reach) {
      if (S.count < r.cap) { const j = S.count++; S.place(j, s.x, s.y, s.z, s.turn, s.size, s.tint); seat(S.M, j, a.seat, i); r.held.push(i); S.placed(); } else r.at = null;
    }
    r.far.hold(i, on || r.held.includes(i)); r.far.held();
  }
  // WHERE A FENCE STANDS NOTHING GROWS (the game's maker: "nothing grows back where a fence stands"): the low plants on these strips, [ax, az, bx, bz, r] each, are taken out of the ground: they sink as
  // what stands there is set down on them (`at once`: before anybody looks). A strip let go of is planted again only once the eye is LEAVE metres off, so nothing comes up out of bare ground before you.
  // (The land's own trees: a fence is not built through one, and one felled there does not grow back, felled.js held)
  const LEAVE = 60, SINK = 0.5, strips = new Map(), sinking = [], BARED = kinds.filter((k) => !TREES.includes(k));
  const offStrip = ([ax, az, bx, bz, r], x, z) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t) - r; };
  // (by squares of SQ metres: a camp cleared by hand is some hundreds of them, and every tuft of the grass asks)
  const SQ = 4, sq = (v) => Math.floor(v / SQ); let squares = null; function laidStrips() { squares = new Map(); for (const o of strips.values()) { const [ax, az, bx, bz, r] = o.s, m = r + 0.5; for (let j = sq(Math.min(az, bz) - m); j <= sq(Math.max(az, bz) + m); j++) for (let i = sq(Math.min(ax, bx) - m); i <= sq(Math.max(ax, bx) + m); i++) { const k = i + ',' + j, l = squares.get(k); if (l) l.push(o); else squares.set(k, [o]); } } }
  const onStrip = (x, z, more = 0) => { if (!strips.size) return false; if (!squares) laidStrips(); for (const o of squares.get(sq(x) + ',' + sq(z)) || []) if (offStrip(o.s, x, z) < more) return true; return false; };
  function* onIt(k, a, s) { const m = s[4] + 1, q = (v) => Math.max(0, Math.min(G - 1, Math.floor((v + half) / CELL))); for (let j = q(Math.min(s[1], s[3]) - m); j <= q(Math.max(s[1], s[3]) + m); j++) for (let i = q(Math.min(s[0], s[2]) - m); i <= q(Math.max(s[0], s[2]) + m); i++) for (const t of a.cells.get(j * G + i) || []) if (fencedOut(a.from[t], offStrip(s, a.xyz[t * 4], a.xyz[t * 4 + 2]), a.xyz[t * 4 + 3])) yield t; }
  function keepOff(list, atOnce = false) {
    const want = new Map(list.map((s) => [s.join(), s])); for (const [key, o] of strips) if (!want.has(key)) o.gone = true;
    for (const [key, s] of want) {
      const had = strips.get(key); if (had) { had.gone = false; continue; } strips.set(key, { s, gone: false }); squares = null;
      for (const k of BARED) { const a = all[k]; a.bar ||= new Uint8Array(a.off.length); for (const t of onIt(k, a, s)) { if (a.bar[t]) continue; const p = spotAt(k, t, a.from[t]); if (atOnce || a.off[t] || !K.get(k)?.held.includes(t)) { a.bar[t] = 1; hide(p, true); } else sinking.push({ k, a, i: t, p, t0: performance.now(), low: p.height * 1.15 }); } }
      if (gAt) for (const f of fields) { const M = f.instanceMatrix.array; for (let i = 0; i < f.count; i++) if (offStrip(s, M[i * 16 + 12], M[i * 16 + 14]) < 0.1) sinking.push({ f, at: gAt, i, y: M[i * 16 + 13], t0: atOnce ? -1e9 : performance.now(), low: 0.9 }); }
    }
  }
  // WHAT A BLADE WOULD CUT in a ring of r round (x, z): how many plants and tufts that still stand there, and how high the highest is (island.js clear.cut, which then keeps the ring bare as a fence's strip is)
  function inRing(x, z, r) { const s = [x, z, x, z, r]; let n = 0, high = 0; for (const k of BARED) { const a = all[k]; for (const t of onIt(k, a, s)) if (!a.off[t] && !(a.bar && a.bar[t]) && !sinking.some((o) => o.a === a && o.i === t)) { n++; high = Math.max(high, a.xyz[t * 4 + 3]); } } let tufts = 0; if (gAt) for (const f of fields) { const M = f.instanceMatrix.array; for (let i = 0; i < f.count; i++) if (offStrip(s, M[i * 16 + 12], M[i * 16 + 14]) < 0.1 && !sinking.some((o) => o.f === f && o.i === i)) tufts++; } return { n, tufts, high }; }
  // (a clump of stems, by the land's number: it goes down as the low plants do, and then it is out of the forest)
  function cutStems(n) { const p = spot(n); if (!p || down.has(n)) return null; const a = all[p.kind]; if (!K.get(p.kind)?.held.includes(p.i)) { setDown(n, true); return p; } sinking.push({ k: p.kind, a, i: p.i, p, t0: performance.now(), low: p.height * 1.15, end: () => setDown(n, true) }); return p; }
  // (the island planted anew: the same strips bare of it)
  barAgain = (k, a) => { if (!strips.size || !BARED.includes(k)) return; a.bar = new Uint8Array(a.off.length); for (const o of strips.values()) for (const t of onIt(k, a, o.s)) a.bar[t] = a.off[t] = 1; };
  function sink(e) {
    const touched = new Set(); for (let j = sinking.length - 1; j >= 0; j--) {
      const o = sinking[j], t = Math.min(1, (performance.now() - o.t0) / 1000 / SINK), d = t * t * o.low; if (t >= 1 || (o.f ? o.at !== gAt : all[o.k] !== o.a)) sinking.splice(j, 1);
      if (o.f) { if (o.at === gAt && o.i < o.f.count) { o.f.instanceMatrix.array[o.i * 16 + 13] = o.y - d; touched.add(o.f); } continue; } if (all[o.k] !== o.a) continue;
      if (t >= 1 && o.end) { o.end(); continue; } if (t >= 1) { o.a.bar[o.i] = 1; hide(o.p, true); continue; } const r = K.get(o.k), at = r.held.indexOf(o.i); if (at >= 0) { r.s.M[at * 16 + 13] = o.p.y - d; touched.add(r.s); }
    } for (const s of touched) s.placed();
    for (const [key, o] of strips) if (o.gone && offStrip(o.s, e.x, e.z) > LEAVE) { strips.delete(key); squares = null; for (const k of BARED) { const a = all[k]; if (a.bar) for (const t of onIt(k, a, o.s)) if (a.bar[t] && !onStrip(a.xyz[t * 4], a.xyz[t * 4 + 2], Math.min(0.5, a.xyz[t * 4 + 3] * 0.3))) { a.bar[t] = 0; const n = a.from[t]; hide(spotAt(k, t, n), k === 'berry' ? bare.has(n) : k === 'berryBare' ? !bare.has(n) : down.has(n) || under(a.xyz[t * 4], a.xyz[t * 4 + 2], a.xyz[t * 4 + 3])); } } }
  }
  // A BERRY BUSH (its number: jungle.js BERRY): where it stands; and its berries gone or back (the bush and the very same bush without them stand on
  // the same spot, one of the two drawn), in the same frame
  // SOMETHING PLANTED while the island runs (its record, gather.js): a copy more of its kind, not drawn yet -> false: no more room. grew(n): it is grown and the forest's own from now on. dug(n): gone for good
  function sow(r) {
    const ks = r.kind === 'berry' ? ['berry', 'berryBare'] : [r.kind]; if (!sown || ks.some((k) => !all[k] || all[k].n >= all[k].room)) return false; if (r.kind === 'berry') young.add(r.n); else down.add(r.n);
    for (const k of ks) { const a = all[k], i = putIn(k, a, r), K1 = K.get(k); if (k === 'berry') bushes.set(r.n, i); else if (k !== 'berryBare') extra.set(r.n, [k, i]); if (K1) { K1.far.place(i, r.x, a.xyz[i * 4 + 1], r.z, turnOf(r.x, r.z), r.h / heights[k], tintOf(r.x, r.z)); seat(K1.far.instanceMatrix.array, i, a.seat, i); K1.far.hold(i, true); K1.far.placed(); } } return true;
  }
  function grew(n) { if (!young.delete(n)) { setDown(n, false); return; } const s = bushSpot(n); if (!s) return; bare.add(n); hide(s, true); const b = spotAt('berryBare', s.i, n); if (b) hide(b, false); }
  function dug(n) { young.delete(n); for (const [k, i] of extra.has(n) ? [extra.get(n)] : bushes.has(n) ? [['berry', bushes.get(n)], ['berryBare', bushes.get(n)]] : []) { const a = all[k], s = spotAt(k, i, n); if (s) hide(s, true); a.from[i] = -9; for (const l of a.cells.values()) { const q = l.indexOf(i); if (q >= 0) l.splice(q, 1); } } extra.delete(n); bushes.delete(n); bare.delete(n); down.delete(n); }
  const bushSpot = (n) => (bushes.has(n) ? spotAt('berry', bushes.get(n), n) : null);
  function setBare(n, on) { if (bare.has(n) === on) return; if (on) bare.add(n); else bare.delete(n); const s = bushSpot(n); if (!s) return; hide(s, on); const b = spotAt('berryBare', s.i, n); if (b) hide(b, !on); }
  function bushesNear(x, z, reach) {
    const a = all.berry; if (!a) return []; const X = a.xyz, out = [], c0 = Math.max(0, Math.floor((x - reach + half) / CELL)), c1 = Math.min(G - 1, Math.floor((x + reach + half) / CELL)), d0 = Math.max(0, Math.floor((z - reach + half) / CELL)), d1 = Math.min(G - 1, Math.floor((z + reach + half) / CELL));
    for (let j = d0; j <= d1; j++) for (let i = c0; i <= c1; i++) for (const t of a.cells.get(j * G + i) || []) if (!(a.bar && a.bar[t]) && !young.has(a.from[t]) && Math.hypot(X[t * 4] - x, X[t * 4 + 2] - z) < reach + X[t * 4 + 3] * 0.45) out.push({ n: a.from[t], x: X[t * 4], y: X[t * 4 + 1], z: X[t * 4 + 2], height: X[t * 4 + 3], r: X[t * 4 + 3] * 0.45 }); return out;
  }
  // (how far a tree is over from whole to its picture, 0..1, as the stand has it: flora.js Stand.update)
  function asPicture(s, camera) { const S = K.get(s.kind).s, e = camera.position, d = Math.hypot(s.x - e.x, s.y - e.y, s.z - e.z) / (S.H * s.size), s1 = S.stepsFor(camera)[0]; return Math.min(1, Math.max(0, (d - s1 * 0.86) / (0.28 * s1))); }
  // the grass and the forest floor's low plants: one field a kind, each tuft risen by its own distance from the eye
  let fields = [], fieldCap = 0;
  function makeFields(cap) {
    for (const f of fields) { scene.remove(f); flora.dispose(f); }
    fieldCap = cap;
    fields = CARPET.map(([id]) => { const f = flora.field(id, cap, { quality: tuftOf(id, tier), shadow: false }); f.count = 0; f.visible = true; scene.add(f); return f; });
    riseGrass();
  }
  function riseGrass() { for (const f of fields) flora.rise(f, lawn.grass > 0 ? { from: lawn.grass * GRASS_RISE[0] * up, to: lawn.grass * GRASS_RISE[1] * Math.max(up, 0.01), by: 'm' } : null); }
  // (under the trees the floor is litter and low plants: one grass tuft in four of what the open has)
  function thinInWoods(sp) { let n = 0; for (let i = 0; i < sp.length; i += 6) { if (P.near[L.cellAt(sp[i], sp[i + 2])] > 0 && (sp[i + 3] * 7.77) % 1 > 0.25) continue; for (let a = 0; a < 6; a++) sp[n + a] = sp[i + a]; n += 6; } sp.length = n; return sp; }
  let gAt = null;
  function layGrass(x, z) {
    const R = lawn.grass * GRASS_LAY, sp = thinInWoods(grassSpots(L, x, z, R, lawn.every, TUFTS.length)), fl = floorSpots(L, P, yAt, x, z, R, Math.max(0.75, lawn.every * 0.52), FLOOR.length), n = CARPET.map(() => 0);
    for (let i = 0; i < sp.length; i += 6) sp[i + 4] *= CARPET[sp[i + 5]][1];
    for (let i = 0; i < fl.length; i += 6) { fl[i + 4] *= FLOOR[fl[i + 5]][1]; fl[i + 5] += TUFTS.length; }
    if (kept.length) for (const s of [sp, fl]) { let m = 0; for (let i = 0; i < s.length; i += 6) { if (under(s[i], s[i + 2], 0.4)) continue; for (let a = 0; a < 6; a++) s[m + a] = s[i + a]; m += 6; } s.length = m; }
    for (const s of [sp, fl]) for (let i = 0; i < s.length; i += 6) n[s[i + 5]]++;
    if (Math.max(...n) > fieldCap) makeFields(Math.ceil(Math.max(...n) * 1.3));
    n.fill(0);
    for (const s of [sp, fl]) for (let i = 0; i < s.length; i += 6) { if (strips.size && onStrip(s[i], s[i + 2], 0.1)) continue; const k = s[i + 5]; fields[k].place(n[k]++, s[i], s[i + 1], s[i + 2], s[i + 3], s[i + 4], (s[i] * 0.71 + s[i + 2] * 0.3) % 1); }
    fields.forEach((f, k) => { f.count = n[k]; f.placed(); });
    gAt = [x, z];
  }
  function dropGrass() { fields.forEach((f) => { f.count = 0; }); gAt = null; }
  makeFields(4000); yield;
  // (eye: where it will be seen from first: each stand made at once as large as it is wanted there, or `lay` makes it, and all the island's pictures of its kind, a second time)
  for (const k of kinds) { const s = eye && made.hold.find((h) => h.kind === k); build(k, s ? roomFor(k, eye.position, treeReach(s.stepsFor(eye)[0], all[k].tallest)) : 64); yield; } for (const h of made.hold) h.dispose();
  const stats = { trees: 0, whole: 0, simple: 0, standIn: 0, far: 0, tufts: 0, triangles: 0 };
  function update(camera, time, ground) {
    flora.update(time);
    // (a tuft's foot takes the ground's own dark green, in the light there is: the library's plain soil showed as a brown plate)
    { const U = flora.uniforms, s = U.uSunCol.value, k = U.uSkyCol.value, up = Math.max(0, U.uSunDir.value.y); U.uSoil.value.setRGB(0.052 * (s.r * up + k.r), 0.08 * (s.g * up + k.g), 0.026 * (s.b * up + k.b)); }
    const e = camera.position; if (sinking.length || strips.size) sink(e);
    stats.whole = stats.simple = stats.standIn = stats.triangles = stats.far = 0; stats.trees = 0;
    // (a turn of a dial gone through a little a frame: the island planted anew (replant), how far off a plant is drawn (setSeen))
    if (job) { const t0 = performance.now(); let d = false; do d = job.next().done; while (!d && performance.now() - t0 < 3); if (d) job = null; }
    if (seen !== seenTo) { seen += Math.max(-0.05, Math.min(0.05, seenTo - seen)); for (const r of K.values()) r.s.rise = { px: PX.map((v) => v * seen) }; }
    if (lawnTo !== lawn) { up -= 0.04; if (up <= 0) { up = 0; lawn = lawnTo; dropGrass(); } riseGrass(); } else if (up < 1) { up = Math.min(1, up + 0.04); riseGrass(); }
    let builds = 0;
    for (const [k, r0] of K) {
      let r = r0;
      if (r.q !== q && (!easy || builds++ < 1)) { r = build(k, r.cap); }
      r.s.group.visible = on; r.far.visible = on; if (!on) continue;
      // (laid out again when the eye has gone TREE_STEP of the way out, or the screen grew so a copy is whole further off)
      const s1 = r.s.stepsFor(camera)[0], reach = treeReach(s1, all[k].tallest);
      if (relayTrees(r.at, r.reach, e.x, e.z, reach)) { layKind(k, r, e.x, e.z, reach); r = K.get(k); }
      r.s.update(camera);
      const st = r.s.stats; stats.whole += st.whole; stats.simple += st.simple; stats.standIn += st.standIn; stats.triangles += st.triangles; stats.trees += r.s.count;
      stats.far += r.far.count - r.held.length; stats.triangles += (r.far.count - r.held.length) * 2;
    }
    // the grass, laid out round the eye while any soil is near enough for a tuft to show
    const wantGrass = grassOn && lawn.grass > 0 && grassNear(e, ground, lawn.grass);
    if (wantGrass && relayGrass(gAt, lawn.grass, e.x, e.z)) layGrass(e.x, e.z);
    if (!wantGrass && gAt) dropGrass();
    stats.tufts = fields.reduce((t, f) => t + f.count, 0); stats.triangles += fields.reduce((t, f) => t + f.count * f.userData.plant.triangles, 0);
    return stats;
  }
  // (the plants round an eye laid out ahead, a kind at a time: steps.js)
  function* lay(camera) { const e = camera.position; for (const k of kinds) { const r = K.get(k), reach = treeReach(r.s.stepsFor(camera)[0], all[k].tallest); if (relayTrees(r.at, r.reach, e.x, e.z, reach)) { layKind(k, r, e.x, e.z, reach); K.get(k).s.update(camera); yield; } } if (grassOn && lawn.grass > 0 && relayGrass(gAt, lawn.grass, e.x, e.z)) { layGrass(e.x, e.z); yield; } }
  // THE TRUNKS near a point, as circles a walker does not go through: { id, x, z, r, kind, height, wood } of every plant drawn with a trunk or a clump of
  // stems (jungle.js TRUNK_SHARE) whose own circle comes within `reach` of it. id: the same on every load (gather.js); wood: it can be felled
  function trunksNear(x, z, reach, out = []) {
    const R = reach + 3, c0 = Math.max(0, Math.floor((x - R + half) / CELL)), c1 = Math.min(G - 1, Math.floor((x + R + half) / CELL)), d0 = Math.max(0, Math.floor((z - R + half) / CELL)), d1 = Math.min(G - 1, Math.floor((z + R + half) / CELL));
    for (const k of TREES) { const a = all[k], X = a.xyz; for (let j = d0; j <= d1; j++) for (let i = c0; i <= c1; i++) for (const t of a.cells.get(j * G + i) || []) { if (a.off[t]) continue; const px = X[t * 4], pz = X[t * 4 + 2], h = X[t * 4 + 3], r = h * TRUNK_SHARE[k]; if (Math.hypot(px - x, pz - z) < reach + r) out.push({ id: treeId(a.from[t]), x: px, z: pz, r, kind: k, height: h, wood: givesWood(k) && a.from[t] >= 0 }); } }
    return out;
  }
  // THE DIALS' OWN TURNS, each gone through without a jump: the plants' form one kind a frame; the grass sunk and grown again;
  // the island planted anew a little a frame, each kind changed over in a frame; far plants sunk or risen over a couple of seconds
  let job = null, easy = false, seenTo = seen0;
  const setForm = (f) => { q = f; easy = true; }, setLawn = (g) => { lawnTo = g; }, setSeen = (v) => { seenTo = v; };
  const replant = (to) => { if (to.ground === now.ground && to.more === now.more && !job) return; job = planting(to, (k) => { const r = K.get(k); r.held = []; build(k, r.cap); }); };
  return {
    flora, update, lay, trunksNear, spot, setDown, sow, grew, dug, young, grounds: (k) => all[k].Y[0], bushSpot, setBare, keepOff, inRing, cutStems, onStrip, keepOut, bushesNear, asPicture, onBuilt, heights, form: (k) => standOf(k, K.has(k) ? K.get(k).q : q), get laidOut() { return laidOut; }, get seen() { return seen; }, get shown() { return on; }, setForm, setLawn, setSeen, replant, get busy() { return !!job || seen !== seenTo || up < 1 || lawn !== lawnTo; }, stats, kinds: K, get planted() { return P; },
    setOn(v) { on = v; for (const r of K.values()) { r.s.group.visible = v; r.far.visible = v; } },
    setGrass(v) { grassOn = v; if (!v) dropGrass(); },
    setTier(t) { job = null; easy = false; q = FORM[t] || FORM.normal; lawn = lawnTo = LAWN[t] || LAWN.normal; up = 1; plant(t); for (const r of K.values()) { r.held = []; r.at = null; } dropGrass(); riseGrass(); flora.setBarkDepth(BARK_DEPTH[t] || 2); },
  };
}
