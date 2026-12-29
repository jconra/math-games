// WHAT SOMEBODY PLANTED, DRAWN (planted.js has the calls): the dug earth round each, and the ripe fruit on a tree. The plants themselves are the forest's own (felled.js while they grow, plants.js after).
//   const W = makePlantedWork({ store, group, heightAt, plants, felled })      W.changed() something was planted or dug up      W.update(dt, camera)
//   W.beds(yes) a row's earth is one strip        W.places(s) where each bunch hangs on a tree (plants.js spot), in the world      W.going(n, secs) its fruit goes, a part at a time      W.gone(n) the tree is no more
import * as THREE from 'three';
import { sownUp } from './gather.js?v=5';
import { on } from './dials.js?v=7';
import { hash01 } from './driver.js?v=10';
import { Batch } from './felled.js?v=11';
import { TREE, FRUIT } from './planted.js?v=3';

// (the dug earth round one: how wide, how high, metres; points round it)
const EARTH = { berry: 0.62, tree: 0.8, high: 0.09, rings: [0, 0.34, 0.66, 0.86, 1], round: 18 };
const ease = (t) => t * t * (3 - 2 * t), mix = (a, b, k) => a + (b - a) * k;

export function makePlantedWork({ store, group, heightAt, plants, felled }) {
  const all = () => [...store.sown.values()];
  // ---- the dug earth ---- one mesh for all of it, laid on the ground as it is drawn; a new patch comes up as the hands press it down
  let earth = null, stale = true, laid = -1, rising = false, far = 48; const off = on('garden', (v) => { far = v; });
  function skin() {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { const x = hash01(i, 1, 61) * S, y = hash01(i, 2, 61) * S, r = 1 + 5 * hash01(i, 3, 61) ** 3, v = Math.floor(90 + 120 * hash01(i, 4, 61)); for (const [a, b] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.fillStyle = `rgba(20,20,20,0.4)`; g.beginPath(); g.ellipse(x + a + r * 0.25, y + b + r * 0.35, r, r * 0.85, i, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(x + a, y + b, r, r * 0.8, i, 0, 7); g.fill(); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  // (asked for as beds: the earth between two bushes that stand next to each other in a row is dug too, one strip under the whole row; the way that has more of them is the row's, and between two rows the ground is left)
  let beds = false; function between(list) {
    const L = list.filter((r) => r.kind === 'berry'), ways = [[], []]; for (let i = 0; i < L.length; i++) for (let k = 0; k < i; k++) { const a = L[i], b = L[k], dx = Math.abs(a.x - b.x), dz = Math.abs(a.z - b.z); if (Math.hypot(dx, dz) > 1.9) continue; ways[dx > dz ? 0 : 1].push({ n: a.n * 3 + b.n, kind: 'berry', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, at: Math.max(a.at, b.at) }); }
    return ways[0].length >= ways[1].length ? ways[0] : ways[1];
  }
  function layEarth() {
    const own = all(), list = beds ? [...own, ...between(own)] : own, N = EARTH.round, R = EARTH.rings, per = 1 + (R.length - 1) * N; if (!earth) { earth = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ map: skin(), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); earth.name = 'dug earth'; earth.receiveShadow = true; earth.frustumCulled = false; earth.renderOrder = 1; group.add(earth); }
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

  return {
    changed() { stale = true; }, beds(yes) { beds = !!yes; stale = true; }, going(n, secs) { going.set(n, { t: 0, secs }); }, gone(n) { going.delete(n); }, places(s) { placed(s); const at = M.clone(); return fruits().parts.flatMap((p) => p.spots.map((q) => V.set(...q).applyMatrix4(at).toArray())); },
    update(dt, camera) {
      const P = plants(); if (!P) return; if (P.laidOut !== laid) { laid = P.laidOut; stale = true; } if ((stale || rising) && (store.sown.size || earth)) { stale = false; layEarth(); }
      if (earth) { const e = camera.position; let d = 1e9; for (const r of store.sown.values()) d = Math.min(d, Math.hypot(r.x - e.x, r.z - e.z)); earth.visible = P.shown && d < far * 1.6; } drawFruit(dt, camera);
    },
    dispose() { off(); },
  };
}
