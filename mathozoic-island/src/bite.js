// WHERE THE AXE MEETS THE BARK, AND THE NOTCH IT LEAVES. barkAt reads the tree's own shape round the height it is cut through at (labs/dino/felled.js cutOf: the very
// triangles it is drawn with). The notch is a bite out of the trunk itself, which the island cuts and draws (felled.js open, notch.js): its floor is the stump's own top,
// its roof goes over with the trunk, and nothing of it stands past the bark. This file says how deep and how tall it is with each blow.
//   barkAt(C, s, b, y)     metres from the middle of the cut to the bark on bearing b (0 is +z, a quarter turn +x) at the world's height y. C: cutOf(kind), s: spotOf(n)
//   middleOf(C, s)         the middle of the trunk there: [x, y, z] in the world, y the height of the cut
//   stoneAt(B, item, b, y) the same for a boulder: metres from its middle to its face. B: isle.boulders; item: one of its list
//   notchAt(k, front, r)   the notch when k of the work is done: { depth, tall }, metres; front: from the trunk's middle to its bark there, r: its mean half width
//   const N = makeBite(scene, { C, s, b })     N.to(k) how far the work is, 0 to 1; N.at0(k) the same, there at once; N.update(dt); N.fall(M), N.gone(k) the tree goes over, and is taken away (the island moves
//                                              the notch with it, so there is nothing to do); N.done: healed or let go; N.dispose()
const BAND = 0.42, kept = new WeakMap();          // (metres of trunk read either side of the cut, at the usual size)
// (the trunk's own bark only: what hangs on together with the outline of its cut. A vine up it or hanging round it is bark of its own, and no axe is swung at that)
function skinOf(C) {
  let T = kept.get(C); if (T) return T; const out = [];
  for (const g of [C.above, C.stump.g]) {
    const P = g.attributes.position.array, W = g.attributes.aWind.array, I = g.index.array;
    const root = new Int32Array(P.length / 3).map((v, i) => i), of = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, own = new Set(); for (let f = 0; f < I.length; f += 3) if (W[I[f] * 4 + 3] > 200) { root[of(I[f + 1])] = of(I[f]); root[of(I[f + 2])] = of(I[f]); }
    for (let i = 0; i < root.length; i++) if (W[i * 4 + 3] > 200 && Math.abs(P[i * 3 + 1] - C.up) < 1e-5 && !own.has(of(i)) && C.face.ring.some((p) => Math.abs(p[0] - P[i * 3]) < 1e-3 && Math.abs(p[1] - P[i * 3 + 2]) < 1e-3)) own.add(of(i));
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (W[a * 4 + 3] <= 200 || !own.has(of(a))) continue; const y0 = P[a * 3 + 1], y1 = P[b * 3 + 1], y2 = P[c * 3 + 1]; if (Math.min(y0, y1, y2) > C.up + BAND || Math.max(y0, y1, y2) < C.up - BAND) continue; for (const v of [a, b, c]) out.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); }
  }
  kept.set(C, T = Float32Array.from(out)); return T;
}
// (a level line outward from the middle, in the plant's own frame: the furthest of the bark it goes through)
function outward(T, x, z, y, dx, dz, most) {
  let far = 0; for (let t = 0; t < T.length; t += 9) {
    let px = 0, pz = 0, qx = 0, qz = 0, n = 0; for (let e = 0; e < 3; e++) { const i = t + e * 3, j = t + ((e + 1) % 3) * 3, a = T[i + 1] - y, b = T[j + 1] - y; if ((a <= 0) === (b <= 0)) continue; const k = a / (a - b), u = T[i] + (T[j] - T[i]) * k - x, v = T[i + 2] + (T[j + 2] - T[i + 2]) * k - z; if (n++) { qx = u; qz = v; } else { px = u; pz = v; } }
    if (n < 2) continue; const c0 = px * dz - pz * dx, c1 = qx * dz - qz * dx; if ((c0 <= 0) === (c1 <= 0)) continue; const k = c0 / (c0 - c1), on = (px + (qx - px) * k) * dx + (pz + (qz - pz) * k) * dz; if (on > far && on < most) far = on;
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

// ── the notch ── cut in to a little past the trunk's middle by the last blow, the first ones the deepest; about as tall as it is deep, a great trunk's no taller than an axe is swung
const PAST = 0.08, TALL = 0.32;
export function notchAt(k, front, r) { const depth = (front + PAST * r) * Math.pow(Math.max(0, Math.min(1, k)), 0.8); return { depth, tall: TALL * (1 - Math.exp(-depth / TALL)) }; }
export function makeBite(scene, { C, s, b }) {
  const O = C.open(s, b), at = middleOf(C, s), r = C.face.r * s.size;
  const cut = () => { const { depth, tall } = notchAt(N.now, O.front, r); O.cut(depth, tall); }, N = {
    now: 0, want: 0, done: !O, at, falling: false,
    // (the last blow's is all there at once: the tree is on its way in the same moment)
    at0(k) { N.now = N.want = k; if (O) cut(); }, to(k) { N.want = k; if (k >= 1 && O && !N.falling) { N.now = k; cut(); } }, fall() { N.falling = true; }, gone(k) { if (!k) N.done = true; },
    update(dt) { if (N.falling || N.now === N.want || !O) return; const d = N.want - N.now, step = dt * (d > 0 ? 9 : 1.4); N.now = Math.abs(d) <= step ? N.want : N.now + Math.sign(d) * step; cut(); if (!N.want && !N.now) N.done = true; },
    dispose() { if (O && !N.falling) O.close(); N.done = true; },
  };
  return N;
}
