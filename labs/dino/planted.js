// WHAT SOMEBODY PLANTED ON THE ISLAND (Mathozoic Island): berry bushes and fruit trees near the base, isle.planted. The game's maker: "I think trees should slowly grow. We might even want to have the
// option of planting trees near the base to provide food"; "I like the idea of being able to farm berries or something that they like."
// Planted, a thing is one of the island's own plants, with a number of its own (gather.js SOWN): it comes up out of dug earth as a seedling and goes through the Flora Library's own shapes for its age (felled.js, as a
// young tree on a stump does), and once it is grown the forest draws it, near and far (plants.js grew). A bush then bears, is picked and ripens again as any bush (berries.js); a tree can be felled as any tree, and
// grows back. How long it all takes is gather.js DAYS, by the island's own clock, in the island's own save. What is here: the calls, the dug earth and the fruit on a tree.
//   put(what, x, z)   'bush' or 'tree', a seedling there from now on -> its id ('b1000003', 't1000004'), or null: no room for more         take(id)   dug up, gone for good
//   can(x, z)         is it ground a plant grows in: '' or why not, in words          near(x, z, r), list(), get(id)   what stands planted: { id, what, x, y, z, height, r, grown (0..1), ripe (0..1: its berries
//                     or its fruit), days (of the island's, till it bears) }            pick(id)   a tree's ripe fruit -> { id, x, y, z, height, places: [[x, y, z], ...] } where each bunch hung, or null (a bush: isle.pick)
import * as THREE from 'three';
import { DAYS, isSown, bushId, treeId, sownUp } from './gather.js?v=4';
import { on } from './dials.js?v=5';
import { hash01 } from './driver.js?v=7';
import { Batch } from './felled.js?v=8';

// THE FRUIT TREE is the island's spreading fig, kept small as an orchard's is (metres; the wild ones stand 11 to 19). A sycamore fig bears on its trunk and its big limbs, in bunches, not out among its leaves: so its
// fruit is where somebody on foot can reach it, and that is true of the real tree
export const TREE = { kind: 'fig', tall: [5, 5.8] }, BUSH = { tall: [1.35, 1.6] };
export const FRUIT = { a: '#5e1f2b', b: '#c4633c', r: 0.045, bunches: 16, of: 6, low: 0.9, high: 2.5 };          // (its dark and light side; half as wide, metres; so many bunches of so many; from so high to so high over the ground)
// (the dug earth round one: how wide, how high, metres; points round it)
const EARTH = { berry: 0.62, tree: 0.8, high: 0.09, rings: [0, 0.34, 0.66, 0.86, 1], round: 18 };
const ease = (t) => t * t * (3 - 2 * t), mix = (a, b, k) => a + (b - a) * k;

export function makePlanted({ L, store, group, heightAt, plants, felled, berries, onChange = () => {} }) {
  const api = {}, all = () => [...store.sown.values()], idOf = (r) => (r.kind === 'berry' ? bushId(r.n) : treeId(r.n)), recOf = (id) => (typeof id === 'string' ? store.sown.get(+id.slice(1)) : null);
  const tell = (r) => { const bush = r.kind === 'berry', g = store.sprout(r.n), age = store.now - r.at, grown = bush ? DAYS.bush : DAYS.tree, more = bush ? DAYS.berries : DAYS.fruit, down = store.trees.has(r.n);
    const ripe = !r.up || down ? 0 : bush ? (store.laden(r.n) ? 1 : 0) : store.fruit(r.n), since = bush ? store.picked(r.n) : r.bare == null ? more : store.now - r.bare; return { id: idOf(r), n: r.n, what: bush ? 'bush' : 'tree', x: r.x, y: heightAt(r.x, r.z), z: r.z, height: r.h, r: bush ? r.h * 0.45 * Math.max(0.3, g) : 0.4, grown: g, down, ripe, days: ripe >= 1 ? 0 : Math.max(0, r.up ? more - Math.max(0, since) : grown - age + more) }; };

  // ---- the dug earth ---- one mesh for all of it, laid on the ground as it is drawn; a new patch comes up as the hands press it down
  let earth = null, stale = true, laid = -1, rising = false, far = 48; const off = on('garden', (v) => { far = v; });
  function skin() {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { const x = hash01(i, 1, 61) * S, y = hash01(i, 2, 61) * S, r = 1 + 5 * hash01(i, 3, 61) ** 3, v = Math.floor(90 + 120 * hash01(i, 4, 61)); for (const [a, b] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.fillStyle = `rgba(20,20,20,0.4)`; g.beginPath(); g.ellipse(x + a + r * 0.25, y + b + r * 0.35, r, r * 0.85, i, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(x + a, y + b, r, r * 0.8, i, 0, 7); g.fill(); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function layEarth() {
    const list = all(), N = EARTH.round, R = EARTH.rings, per = 1 + (R.length - 1) * N; if (!earth) { earth = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ map: skin(), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); earth.name = 'dug earth'; earth.receiveShadow = true; earth.frustumCulled = false; earth.renderOrder = 1; group.add(earth); }
    const P = new Float32Array(list.length * per * 3), U = new Float32Array(list.length * per * 2), C = new Float32Array(list.length * per * 4), I = []; rising = false;
    list.forEach((r, q) => {
      const up = sownUp(store.now - r.at), wide = r.kind === 'berry' ? EARTH.berry : EARTH.tree, o = q * per, seed = r.n % 97; if (up < 1) rising = true;
      const point = (i, ring, a) => {
        const k = R[ring], wob = 1 + 0.16 * (hash01(i % N, seed, 71) - 0.5) + 0.1 * Math.sin(a * 3 + seed), d = wide * k * wob * mix(0.6, 1, up), x = r.x + Math.sin(a) * d, z = r.z + Math.cos(a) * d, crumb = hash01(i, seed * 7 + ring, 72);
        // (a low ring of earth, a hollow in the middle where the water stays)
        const hill = EARTH.high * up * Math.sin(Math.min(1, k * 1.12) * Math.PI) * (0.75 + 0.5 * crumb) + 0.012, v = o + (ring ? 1 + (ring - 1) * N + (i % N) : 0); P.set([x, heightAt(x, z) + hill, z], v * 3); U.set([x * 0.9, z * 0.9], v * 2);
        const s = (0.75 + 0.45 * crumb) * (k < 0.4 ? 0.7 : 1); C.set([0.17 * s, 0.105 * s, 0.062 * s, ring === R.length - 1 ? 0 : ring === R.length - 2 ? 0.85 * up : up], v * 4);
      };
      point(0, 0, 0); for (let ring = 1; ring < R.length; ring++) for (let i = 0; i < N; i++) point(i, ring, i / N * 2 * Math.PI);
      for (let i = 0; i < N; i++) { const j = (i + 1) % N; I.push(o, o + 1 + i, o + 1 + j); for (let ring = 1; ring < R.length - 1; ring++) { const a = o + 1 + (ring - 1) * N, b = a + N; I.push(a + i, b + i, b + j, a + i, b + j, a + j); } }
    });
    earth.geometry.dispose(); const g = earth.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals();
  }

  // ---- a tree's fruit ---- bunches on the trunk and the big limbs (kinds.js fruitOf), in PARTS shapes, so that picked it goes a part at a time; it swells and turns as a bush's berries do
  const PARTS = 4; let fruit = null; const going = new Map();
  function fruits() {
    const P = plants(), F = P.form(TREE.kind); if (fruit && fruit.quality === F.quality) return fruit; if (fruit) for (const p of fruit.parts) p.batch.free();
    const H = P.flora.recipeOf(TREE.kind).height, size = (TREE.tall[0] + TREE.tall[1]) / 2 / H, made = P.flora.fruitOf(TREE.kind, { quality: F.quality, seed: F.seed }, { ...FRUIT, r: FRUIT.r / size, low: FRUIT.low / size, high: FRUIT.high / size }, PARTS);
    return (fruit = { quality: F.quality, parts: made.map((m) => { const batch = new Batch(felled().G, TREE.kind, m.geometry, { height: H }); batch.ripe = true; return { batch, spots: m.spots }; }) });
  }
  let drawn = false; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const placed = (s) => M.compose(V.set(s.x, s.y, s.z), Q.setFromAxisAngle(UP, s.turn), S3.setScalar(s.size));
  function drawFruit(dt, camera) {
    const P = plants(), e = camera.position, L1 = []; for (const r of store.sown.values()) { if (r.kind === 'berry' || !r.up || store.trees.has(r.n)) continue; const go = going.get(r.n), ripe = go ? 1 : store.fruit(r.n), d = Math.hypot(r.x - e.x, r.z - e.z); if (ripe > 0 && d < far * 1.25) L1.push([r, ripe, d, go]); }
    if (!L1.length && !drawn) return; const F = fruits(); for (const p of F.parts) p.batch.begin();
    for (const [r, ripe, d, go] of L1) { const s = P.spot(r.n); if (!s) continue; const look = [0, 0, 0]; P.kinds.get(s.kind).s.lookOf(look, 0, s.tint); const near = 1 - Math.min(1, Math.max(0, (d - far) / (far * 0.25))); F.parts.forEach((p, i) => { const left = go ? 1 - ease(Math.min(1, Math.max(0, (go.t / go.secs) * PARTS - i))) : 1; if (left * near > 0.02) p.batch.add(placed(s).elements, { seat: s.seat, look }, 1 - Math.min(1, near * 1.001) || 0, ripe * left); }); }
    for (const p of F.parts) p.batch.end(); drawn = L1.length > 0; for (const [n, go] of going) if ((go.t += dt) > go.secs) going.delete(n);
  }

  Object.assign(api, {
    can(x, z) { const k = L.cellAt(x, z), K = k < 0 ? -1 : L.kind[k]; return K === 2 ? '' : K === 0 || K === 5 || K === 6 ? 'Too wet here' : K === 1 ? 'Nothing grows in sand' : 'Nothing grows on rock'; },
    put(what, x, z) {
      const P = plants(); if (!P) return null; const T = what === 'bush' ? BUSH : TREE, n = store.sow({ kind: what === 'bush' ? 'berry' : TREE.kind, x, z, h: mix(...T.tall, hash01(Math.round(x * 100), Math.round(z * 100), 73)) }), r = store.sown.get(n);
      if (!P.sow(r)) { store.unsow(n); return null; } felled().sown(); stale = true; onChange(); return idOf(r);
    },
    take(id) { const r = recOf(id); if (!r) return false; plants()?.dug(r.n); store.unsow(r.n); going.delete(r.n); felled()?.sown(); stale = true; onChange(); return true; },
    near: (x, z, reach) => all().filter((r) => Math.hypot(r.x - x, r.z - z) < reach + 0.7).map(tell), list: () => all().map(tell), get: (id) => { const r = recOf(id); return r ? tell(r) : null; },
    pick(id, secs = 1.6) {
      const r = recOf(id); if (!r || r.kind === 'berry' || store.fruit(r.n) < 1) return null; const s = plants().spot(r.n); if (!s) return null; placed(s); const at = M.clone(), places = fruits().parts.flatMap((p) => p.spots.map((q) => V.set(...q).applyMatrix4(at).toArray()));
      store.pluck(r.n); going.set(r.n, { t: 0, secs }); return { id, x: s.x, y: s.y, z: s.z, height: s.height, places };
    },
    get any() { return store.sown.size > 0; },
  });
  return {
    api, sown: () => all(), feet: () => all().map((r) => ({ x: r.x, z: r.z, turn: 0, w: r.kind === 'berry' ? 0.8 : 1.1, d: r.kind === 'berry' ? 0.8 : 1.1 })), isSown,
    update(dt, camera) {
      const P = plants(); if (!P) return; if (P.laidOut !== laid) { laid = P.laidOut; stale = true; } if ((stale || rising) && (store.sown.size || earth)) { stale = false; layEarth(); }
      if (earth) { const e = camera.position; let d = 1e9; for (const r of store.sown.values()) d = Math.min(d, Math.hypot(r.x - e.x, r.z - e.z)); earth.visible = P.shown && d < far * 1.6; } drawFruit(dt, camera);
    },
    dispose() { off(); },
  };
}
