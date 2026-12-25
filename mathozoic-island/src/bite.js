// WHERE THE AXE MEETS THE BARK, AND THE NOTCH IT LEAVES. The island's trees are drawn many at a time from one shape, so nothing can be cut out of one of them; this reads
// that shape round the height the tree is cut through at (labs/dino/felled.js cutOf: the very triangles it is drawn with), and lays the notch on the bark there: pale
// wood, dark along its middle, taller and wider with each blow (the Hologram UI Lab's own notch: labs/holo-ui/stage.js). When the tree goes over, the upper half of
// it goes with the trunk and the lower half stays on the stump.
//   barkAt(C, s, b, y)     metres from the middle of the cut to the bark on bearing b (0 is +z, a quarter turn +x) at the world's height y. C: cutOf(kind), s: spotOf(n)
//   middleOf(C, s)         the middle of the trunk there: [x, y, z] in the world, y the height of the cut
//   stoneAt(B, item, b, y) the same for a boulder: metres from its middle to its face. B: isle.boulders; item: one of its list
//   const N = makeBite(scene, { C, s, b })     N.to(k) how far the work is, 0 to 1; N.update(dt); N.fall(M) the upper half moved by M (fall.js F.matrix); N.gone(k) the upper half
//                                              taken away; N.done: healed or let go; N.dispose()
import * as THREE from 'three';

const BAND = 0.42, HALF = 0.095, kept = new WeakMap();          // (metres of trunk read either side of the cut, at the usual size; half the notch's height at the end of the work)
function skinOf(C) {
  let T = kept.get(C); if (T) return T; const out = [];
  for (const g of [C.above, C.stump.g]) {
    const P = g.attributes.position.array, W = g.attributes.aWind.array, I = g.index.array;
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (W[a * 4 + 3] <= 200) continue; const y0 = P[a * 3 + 1], y1 = P[b * 3 + 1], y2 = P[c * 3 + 1]; if (Math.min(y0, y1, y2) > C.up + BAND || Math.max(y0, y1, y2) < C.up - BAND) continue; for (const v of [a, b, c]) out.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); }
  }
  kept.set(C, T = Float32Array.from(out)); return T;
}
// (a level line outward from the middle, in the plant's own frame: the furthest of the bark it goes through)
function outward(T, x, z, y, dx, dz, most) {
  let far = 0; for (let t = 0; t < T.length; t += 9) {
    let px = 0, pz = 0, qx = 0, qz = 0, n = 0; for (let e = 0; e < 3; e++) { const i = t + e * 3, j = t + ((e + 1) % 3) * 3, a = T[i + 1] - y, b = T[j + 1] - y; if ((a <= 0) === (b <= 0)) continue; const k = a / (a - b), u = T[i] + (T[j] - T[i]) * k - x, v = T[i + 2] + (T[j + 2] - T[i + 2]) * k - z; if (n++) { qx = u; qz = v; } else { px = u; pz = v; } }
    if (n < 2) continue; const c0 = px * dz - pz * dx, c1 = qx * dz - qz * dx; if ((c0 <= 0) === (c1 <= 0) && c0 !== c1) continue; const k = c0 === c1 ? 0 : c0 / (c0 - c1), on = (px + (qx - px) * k) * dx + (pz + (qz - pz) * k) * dz; if (on > far && on < most) far = on;
  }
  return far;
}
export function barkAt(C, s, b, y) { const c = Math.cos(s.turn), n = Math.sin(s.turn), x = Math.sin(b), z = Math.cos(b), r = outward(skinOf(C), C.face.x, C.face.z, (y - s.y) / s.size, x * c - z * n, x * n + z * c, C.face.r * 3); return (r || C.face.r) * s.size; }
export function middleOf(C, s) { const c = Math.cos(s.turn), n = Math.sin(s.turn); return [s.x + (C.face.x * c + C.face.z * n) * s.size, s.y + C.up * s.size, s.z + (-C.face.x * n + C.face.z * c) * s.size]; }

let stone = { n: null, T: null };
export function stoneAt(shapes, item, b, y) {
  if (stone.n !== item.n) { const W = shapes()[item.shape].levels[2] || shapes()[item.shape].levels.at(-1), M = item.M, T = new Float32Array(W.idx.length * 3); W.idx.forEach((v, i) => { const x = W.pos[v * 3], h = W.pos[v * 3 + 1], z = W.pos[v * 3 + 2]; for (let c = 0; c < 3; c++) T[i * 3 + c] = M[c] * x + M[4 + c] * h + M[8 + c] * z + M[12 + c]; }); stone = { n: item.n, T }; }
  return outward(stone.T, item.x, item.z, y, Math.sin(b), Math.cos(b), item.size * 2);
}

// ── the notch ── columns every few degrees round the side it is cut from, rows from its lower lip to its middle and from there to its upper lip
const COLS = 45, WIDE = 1.75, ROWS = [0, 0.12, 0.3, 0.6, 1], DARK = [0.36, 0.22, 0.11], OVER = [0.6, 0.47, 0.31], UNDER = [0.83, 0.69, 0.47], ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, lin = (c) => c.map((v) => Math.pow(v, 2.2));
let wood = null;
export function makeBite(scene, { C, s, b, y = null }) {
  const [mx, my, mz] = middleOf(C, s), at = y ?? my, LEVELS = 9, R = new Float32Array(COLS * LEVELS), ang = (i) => b + (i / (COLS - 1) * 2 - 1) * WIDE; for (let i = 0; i < COLS; i++) for (let j = 0; j < LEVELS; j++) R[i * LEVELS + j] = barkAt(C, s, ang(i), at + (j / (LEVELS - 1) * 2 - 1) * HALF);
  const rad = (i, h) => { const f = Math.max(0, Math.min(LEVELS - 1.001, (h / HALF + 1) / 2 * (LEVELS - 1))), j = Math.floor(f); return R[i * LEVELS + j] * (1 - f + j) + R[i * LEVELS + j + 1] * (f - j); };
  wood ||= Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const half = (up) => {
    const g = new THREE.BufferGeometry(), n = COLS * ROWS.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = []; const to = lin(up > 0 ? OVER : UNDER), from = lin(DARK);
    for (let i = 0; i < COLS; i++) for (let r = 0; r < ROWS.length; r++) { const o = (i * ROWS.length + r) * 3, k = ease(0, 0.3, ROWS[r]), a = ang(i); for (let c = 0; c < 3; c++) col[o + c] = from[c] + (to[c] - from[c]) * k; nor[o] = Math.sin(a) * 0.75; nor[o + 1] = -up * 0.66; nor[o + 2] = Math.cos(a) * 0.75; if (i && r) { const p = i * ROWS.length + r, q = p - ROWS.length; idx.push(q - 1, q, p, q - 1, p, p - 1); } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, wood); m.name = 'notch'; m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.matrix.makeTranslation(mx, at, mz); scene.add(m); return m;
  };
  const parts = [half(1), half(-1)], M0 = parts[0].matrix.clone(), M1 = new THREE.Matrix4();
  // (k of the work done: how tall it stands at each place round; the side farthest from the middle of the blow last)
  function shape(m, up, k) {
    const P = m.geometry.attributes.position, A = P.array; for (let i = 0; i < COLS; i++) { const a = ang(i), tall = HALF * (0.45 + 0.55 * k) * ease(0.62 - 0.8 * k, 1, Math.cos(a - b)); for (let r = 0; r < ROWS.length; r++) { const o = (i * ROWS.length + r) * 3, h = up * ROWS[r] * tall, q = rad(i, h) + (tall > 1e-4 ? 0.004 : -0.02); A[o] = Math.sin(a) * q; A[o + 1] = h; A[o + 2] = Math.cos(a) * q; } } P.needsUpdate = true; m.visible = k > 0.001;
  }
  const N = {
    now: 0, want: 0, up: 1, done: false, at: [mx, at, mz], falling: false, parts,
    to(k) { N.want = k; }, fall(M) { N.falling = true; parts[0].matrix.multiplyMatrices(M1.fromArray(M), M0); }, gone(k) { if (k !== N.up) { N.up = k; shape(parts[0], 1, k * N.now); } },
    update(dt) { if (N.now === N.want) return; const d = N.want - N.now, step = dt * (d > 0 ? 9 : 1.4); N.now = Math.abs(d) <= step ? N.want : N.now + Math.sign(d) * step; shape(parts[0], 1, N.now * N.up); shape(parts[1], -1, N.now); if (!N.want && !N.now) N.done = true; },
    dispose() { for (const m of parts) { scene.remove(m); m.geometry.dispose(); } N.done = true; },
  };
  return N;
}
