// A PLANT CUT IN TWO at a height (Mathozoic Island, slice 2): plain arrays, no three.js (tests/gather.test.mjs). What is under the cut is the
// stump and what is over it the tree that falls, both the very triangles of the standing tree, split where the cut goes through them, so the two
// together are the tree as it stood; each closed with the cut face of the trunk, which kinds.js draws as sawn wood (its corners carry CUT
// in the wind's last number, and in uv where they lie on the face: the middle 0, 0, the bark 1 away from it).
//   cutPlant({ index, at }, y) -> { below: { index, at }, above: { index, at }, face: { x, z, r } }
//     at: { name: { array, size } } as the Flora Library's shapes have them; face: the middle of the trunk's cut and its mean half width
export const CUT = 160;          // (of 255: the library's own numbers there are 0 a leaf card, 128 a palm's frond or a needle, 255 bark)
export function cutPlant({ index, at }, y) {
  const names = Object.keys(at), pos = at.position.array, wind = at.aWind.array, sides = [{ idx: [], v: [], map: new Map() }, { idx: [], v: [], map: new Map() }], segs = [];
  // (a corner of a piece: one of the plant's own, or a place on an edge of it: [corner, corner, how far along])
  const corner = (S, a, b, t) => { const k = b === a ? a : a < b ? a + ':' + b : b + ':' + a; let i = S.map.get(k); if (i === undefined) { i = S.v.length; S.v.push(a <= b ? [a, b, t] : [b, a, 1 - t]); S.map.set(k, i); } return i; };
  for (let f = 0; f < index.length; f += 3) {
    const t = [index[f], index[f + 1], index[f + 2]], over = t.map((i) => pos[i * 3 + 1] >= y), n = over.filter(Boolean).length;
    if (n === 0 || n === 3) { const S = sides[n ? 1 : 0]; for (const i of t) S.idx.push(corner(S, i, i, 0)); continue; }
    // (turned so the corner alone on its side comes first)
    const lone = n === 1 ? over.indexOf(true) : over.indexOf(false), [a, b, c] = [t[lone], t[(lone + 1) % 3], t[(lone + 2) % 3]], one = sides[n === 1 ? 1 : 0], two = sides[n === 1 ? 0 : 1];
    const cross = (p, q) => (y - pos[p * 3 + 1]) / (pos[q * 3 + 1] - pos[p * 3 + 1]), tb = cross(a, b), tc = cross(a, c);
    one.idx.push(corner(one, a, a, 0), corner(one, a, b, tb), corner(one, a, c, tc));
    const ab = corner(two, a, b, tb), ac = corner(two, a, c, tc), B = corner(two, b, b, 0), C = corner(two, c, c, 0); two.idx.push(ab, B, C, ab, C, ac);
    if (wind[a * 4 + 3] > 200) { const p = (q, s) => [pos[a * 3] + (pos[q * 3] - pos[a * 3]) * s, pos[a * 3 + 2] + (pos[q * 3 + 2] - pos[a * 3 + 2]) * s]; segs.push([p(b, tb), p(c, tc), a]); }
  }
  // the trunk's outline at the cut: of the closed lines the bark makes there, the widest (a vine's stem up the trunk makes a small one)
  const key = (p) => Math.round(p[0] * 1e4) + ',' + Math.round(p[1] * 1e4), pts = new Map(), root = new Map(), find = (k) => { while (root.get(k) !== k) k = root.get(k); return k; };
  for (const [p, q] of segs) { for (const u of [p, q]) if (!pts.has(key(u))) { pts.set(key(u), u); root.set(key(u), key(u)); } root.set(find(key(p)), find(key(q))); }
  const loops = new Map(); for (const [k, p] of pts) { const r = find(k); if (!loops.has(r)) loops.set(r, []); loops.get(r).push(p); }
  let ring = [], best = -1; for (const l of loops.values()) { const xs = l.map((p) => p[0]), zs = l.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs) + Math.max(...zs) - Math.min(...zs); if (w > best) { best = w; ring = l; } }
  const face = { x: 0, z: 0, r: 0 }; if (ring.length) { face.x = ring.reduce((s, p) => s + p[0], 0) / ring.length; face.z = ring.reduce((s, p) => s + p[1], 0) / ring.length; }
  ring = ring.map((p) => [p[0], p[1], Math.atan2(p[1] - face.z, p[0] - face.x)]).sort((p, q) => p[2] - q[2]); if (ring.length) face.r = ring.reduce((s, p) => s + Math.hypot(p[0] - face.x, p[1] - face.z), 0) / ring.length;
  const like = segs.length ? segs[0][2] : 0;          // (a corner of the trunk, for its bark's colour)
  const build = (S, up) => {
    const n = S.v.length, more = ring.length ? ring.length + 1 : 0, out = {};
    for (const k of names) {
      const { array, size } = at[k], A = new array.constructor((n + more) * size), whole = !(array instanceof Float32Array);
      for (let i = 0; i < n; i++) { const [a, b, t] = S.v[i]; for (let c = 0; c < size; c++) { const v = array[a * size + c] + (array[b * size + c] - array[a * size + c]) * t; A[i * size + c] = whole ? Math.round(v) : v; } }
      // (the cut face: its middle, and round it the outline)
      for (let i = 0; i < more; i++) {
        const o = (n + i) * size, p = i ? ring[i - 1] : null; for (let c = 0; c < size; c++) A[o + c] = array[like * size + c];
        if (k === 'position') { A[o] = p ? p[0] : face.x; A[o + 1] = y; A[o + 2] = p ? p[1] : face.z; } else if (k === 'normal') { A[o] = A[o + 2] = 0; A[o + 1] = (up ? 1 : -1) * (whole ? 127 : 1); }
        else if (k === 'uv') { A[o] = p ? Math.cos(p[2]) : 0; A[o + 1] = p ? Math.sin(p[2]) : 0; } else if (k === 'aFace' || k === 'aCard') A.fill(0, o, o + size); else if (k === 'aWind') { A[o] = A[o + 1] = 0; A[o + 3] = CUT; } else if (k === 'aColC') A[o + 3] = 0; else if (k === 'aColA') A[o + 3] = 255;
      }
      out[k] = { array: A, size };
    }
    const idx = S.idx.slice(); for (let i = 0; i < ring.length; i++) { const a = n + 1 + i, b = n + 1 + (i + 1) % ring.length; if (up) idx.push(n, b, a); else idx.push(n, a, b); }
    return { index: new (n + more > 65535 ? Uint32Array : Uint16Array)(idx), at: out };
  };
  return { below: build(sides[0], true), above: build(sides[1], false), face };
}
