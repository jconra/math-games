// A PLANT CUT IN TWO at a height (Mathozoic Island, slice 2): plain arrays, no three.js (tests/gather.test.mjs). What is under the cut is the
// stump and what is over it the tree that falls, both the very triangles of the standing tree, split where the cut goes through them, so the two
// together are the tree as it stood; each closed with the cut face of the trunk, which kinds.js draws as sawn wood (its corners carry CUT
// in the wind's last number, in uv which way from the face's middle they lie, one long, and in the third colour's first number how far out: 0 the middle, 255 the bark).
//   cutPlant({ index, at }, y) -> { below: { index, at }, above: { index, at }, face: { x, z, r, ring } }
//     at: { name: { array, size } } as the Flora Library's shapes have them; face: the middle of the trunk's cut, its mean half width, and its outline: [[x, z], ...] the
//     bark's own corners at the cut, one after another round it. The face is closed from its middle to them, so the middle is a place all of the outline is seen from
//     (a ribbed trunk's outline is a star: closed from anywhere else, the wood reached past the bark in the hollows between its ribs)
export const CUT = 160;          // (of 255: the library's own numbers there are 0 a leaf card, 128 a palm's frond or a needle, 255 bark)
// the corners of a closed line one after another, the way atan2 goes; null if it is not one line. (A ribbed trunk's bark does not quite meet where its two edges come
// together, by up to 3 cm: its line has two ends, and is closed straight across from one to the other)
function roundOf(ring, next, key) {
  const at = new Map(ring.map((p) => [key(p), p])), ends = ring.filter((p) => next.get(key(p))?.size === 1), start = ends[0] || ring[0], first = key(start), out = [start]; if (ends.length !== 0 && ends.length !== 2) return null; let was = null, k = first;
  for (;;) { const on = [...(next.get(k) || [])]; if (on.length > 2 || !on.length) return null; const to = on[0] === was ? on[1] : on[0]; if (to === undefined || to === first) break; if (out.length >= ring.length) return null; out.push(at.get(to)); was = k; k = to; }
  if (out.length !== ring.length) return null; let turn = 0; out.forEach((p, i) => { const q = out[(i + 1) % out.length]; turn += p[0] * q[1] - q[0] * p[1]; }); return turn < 0 ? out.reverse() : out;
}
// the middle of an outline: of its area, or, where some of the outline is not seen from there, the nearest place it all is seen from (none: the first)
function middle(line) {
  const o = line[0]; let A = 0, x = 0, z = 0; line.forEach((p, i) => { const q = line[(i + 1) % line.length], c = (p[0] - o[0]) * (q[1] - o[1]) - (q[0] - o[0]) * (p[1] - o[1]); A += c; x += c * (p[0] + q[0] - 2 * o[0]) / 3; z += c * (p[1] + q[1] - 2 * o[1]) / 3; }); if (!(Math.abs(A) > 1e-9)) return [line.reduce((s, p) => s + p[0], 0) / line.length, line.reduce((s, p) => s + p[1], 0) / line.length];
  const m = [o[0] + x / A, o[1] + z / A], over = (p, i, by) => { const a = line[i], b = line[(i + 1) % line.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l - by; }, by = Math.sqrt(Math.abs(A)) * 0.01; if (line.every((p, i) => over(m, i, 0) > 0)) return m;
  let see = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((c) => [m[0] + c[0] * Math.sqrt(Math.abs(A)), m[1] + c[1] * Math.sqrt(Math.abs(A))]);
  for (let i = 0; i < line.length && see.length; i++) { const was = see; see = []; was.forEach((p, j) => { const q = was[(j + 1) % was.length], a = over(p, i, by), b = over(q, i, by); if (a >= 0) see.push(p); if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); see.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); }
  let best = null, far = 1e9; see.forEach((p, i) => { const q = see[(i + 1) % see.length], u = q[0] - p[0], v = q[1] - p[1], l = u * u + v * v, t = l ? Math.max(0, Math.min(1, ((m[0] - p[0]) * u + (m[1] - p[1]) * v) / l)) : 0, c = [p[0] + u * t, p[1] + v * t], d = Math.hypot(c[0] - m[0], c[1] - m[1]); if (d < far) { far = d; best = c; } }); return best || m;
}
// (the bark's triangles meet corner on corner, but the same corner worked out from two of them can differ by a hair: one is taken for both, or the line round is broken there)
export const HAIR = 4e-4, oneOf = (list) => (p) => { for (const q of list) if (Math.abs(q[0] - p[0]) < HAIR && Math.abs(q[1] - p[1]) < HAIR) return q; list.push(p); return p; };
// A CLIMBER'S FOOT LAID TO THE BARK: the library's support for one is, at a tree's foot, a plain cone as wide as the roots reach furthest (support.js treeSupport, its last
// part), so an ivy's lowest stems stood up to half a metre off the trunk like props, and stood there still when the tree was cut. What is under the cone's top is moved in, level, by as much as the
// cone is wider there than the bark that way, a little higher up (a stem goes straight from the ground to a man's waist: laid to the roots' own bulge below, it stood off the trunk above it). tree, vine: { position, wind, index } and { position, card, wind }, the library's grown arrays (grow.js); support: the vine's; its own places are changed
export function hugFoot(tree, vine, support) {
  const { a, b, r, r1 } = support.parts[support.parts.length - 1]; if (a[1] > 0.1 || r < r1) return vine;          // (a tree without a flare has no such cone)
  const P = tree.position, W = tree.wind, I = tree.index, top = b[1], low = Math.min(a[1], 0), ROWS = 12, WAYS = 48, R = [], TAU = Math.PI * 2;
  const mid = (y) => { const t = Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1]))); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t, r + (r1 - r) * t]; };
  for (let j = 0; j <= ROWS; j++) {
    const y = low + (top - low) * j / ROWS + 1.7e-5, [cx, cz, wide] = mid(y), row = new Float32Array(WAYS);
    for (let f = 0; f < I.length; f += 3) {
      const t = [I[f], I[f + 1], I[f + 2]], up = t.map((i) => P[i * 3 + 1] >= y); if (W[t[0] * 4 + 3] <= 200 || (up[0] === up[1] && up[1] === up[2])) continue; const q = [];
      for (let e = 0; e < 3; e++) if (up[e] !== up[(e + 1) % 3]) { const m = t[e], n = t[(e + 1) % 3], k = (y - P[m * 3 + 1]) / (P[n * 3 + 1] - P[m * 3 + 1]); q.push([P[m * 3] + (P[n * 3] - P[m * 3]) * k - cx, P[m * 3 + 2] + (P[n * 3 + 2] - P[m * 3 + 2]) * k - cz]); }
      for (let k = 0; k <= 8; k++) { const x = q[0][0] + (q[1][0] - q[0][0]) * k / 8, z = q[0][1] + (q[1][1] - q[0][1]) * k / 8, w = (Math.round((Math.atan2(z, x) / TAU + 1) * WAYS)) % WAYS, d = Math.hypot(x, z); if (d < wide * 1.05) row[w] = Math.max(row[w], d); }          // (not a limb hanging by)
    }
    R.push(row.map((v, k) => Math.max(v, row[(k + 1) % WAYS], row[(k + WAYS - 1) % WAYS])));
  }
  const bark = (y, x, z) => { const j = Math.max(0, Math.min(ROWS, (y - low) / (top - low) * ROWS)), w = (Math.atan2(z, x) / TAU + 1) * WAYS, j0 = Math.min(ROWS - 1, Math.floor(j)), w0 = Math.floor(w), u = j - j0, v = w - w0, at = (J, k) => R[J][k % WAYS]; return (at(j0, w0) * (1 - v) + at(j0, w0 + 1) * v) * (1 - u) + (at(j0 + 1, w0) * (1 - v) + at(j0 + 1, w0 + 1) * v) * u; };
  const in_ = (x, y, z) => { if (y >= top) return [0, 0]; const [cx, cz, wide] = mid(y), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), B = bark(Math.min(top, y + 0.65 * top), dx, dz), by = B > 0 && d > 1e-6 ? Math.max(0, Math.min(wide - B, d - B)) : 0; return [-dx / d * by || 0, -dz / d * by || 0]; };
  const V = vine.position, C = vine.card; for (let i = 0; i < V.length / 3; i++) { const o = i * 3, leaf = vine.wind[i * 4 + 3] < 64, [x, z] = leaf ? in_(C[o], C[o + 1], C[o + 2]) : in_(V[o], V[o + 1], V[o + 2]); V[o] += x; V[o + 2] += z; C[o] += x; C[o + 2] += z; }          // (a leaf goes whole, by its middle; a stem's corner is its own middle)
  return vine;
}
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
  const key = (p) => Math.round(p[0] * 1e4) + ',' + Math.round(p[1] * 1e4), pts = new Map(), next = new Map(), root = new Map(), find = (k) => { while (root.get(k) !== k) k = root.get(k); return k; };
  const same = oneOf([]); for (const [p0, q0] of segs) { const p = same(p0), q = same(q0); for (const u of [p, q]) if (!pts.has(key(u))) { pts.set(key(u), u); root.set(key(u), key(u)); } root.set(find(key(p)), find(key(q))); if (key(p) !== key(q)) for (const [u, v] of [[p, q], [q, p]]) { if (!next.has(key(u))) next.set(key(u), new Set()); next.get(key(u)).add(key(v)); } }
  const loops = new Map(); for (const [k, p] of pts) { const r = find(k); if (!loops.has(r)) loops.set(r, []); loops.get(r).push(p); }
  let ring = [], best = -1; for (const l of loops.values()) { const xs = l.map((p) => p[0]), zs = l.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs) + Math.max(...zs) - Math.min(...zs); if (w > best) { best = w; ring = l; } }
  const face = { x: 0, z: 0, r: 0, ring: [] }; if (ring.length) { const line = roundOf(ring, next, key), m = middle(line || ring); face.x = m[0]; face.z = m[1]; ring = (line || ring).map((p) => [p[0], p[1], Math.atan2(p[1] - face.z, p[0] - face.x)]); if (!line) ring.sort((p, q) => p[2] - q[2]); face.ring = ring.map((p) => [p[0], p[1]]); }
  if (ring.length) face.r = ring.reduce((s, p) => s + Math.hypot(p[0] - face.x, p[1] - face.z), 0) / ring.length;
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
        else if (k === 'uv') { A[o] = p ? Math.cos(p[2]) : 0; A[o + 1] = p ? Math.sin(p[2]) : 0; } else if (k === 'aFace' || k === 'aCard') A.fill(0, o, o + size); else if (k === 'aWind') { A[o] = A[o + 1] = 0; A[o + 3] = CUT; } else if (k === 'aColC') { A[o] = p ? 255 : 0; A[o + 3] = 0; } else if (k === 'aColA') A[o + 3] = 255;
      }
      out[k] = { array: A, size };
    }
    const idx = S.idx.slice(); for (let i = 0; i < ring.length; i++) { const a = n + 1 + i, b = n + 1 + (i + 1) % ring.length; if (up) idx.push(n, b, a); else idx.push(n, a, b); }
    return { index: new (n + more > 65535 ? Uint32Array : Uint16Array)(idx), at: out };
  };
  return { below: build(sides[0], true), above: build(sides[1], false), face };
}
// ON A STEEP BANK a tree's foot is set deep, down to the ground on its low side; cut there, the whole of its stump lay under the ground. So it is cut so many steps of HIGHER higher that the stump
// shows OVER metres where the ground beside it is highest. over: that ground above its foot, metres; size: against its kind's usual size; usual: where its kind is cut, at that size
export const HIGHER = 0.4, OVER = 0.12, STEPS = 8;
export const stepsUp = (over, size, usual) => Math.max(0, Math.min(STEPS, Math.ceil(((over + OVER) / size - usual) / HIGHER - 1e-9)));
