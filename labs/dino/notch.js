// THE NOTCH AN AXE MAKES IN A STANDING TREE (Mathozoic Island, slice 2): a bite out of the trunk itself, plain arrays, no three.js (tests/gather.test.mjs).
// The tree that is chopped is drawn as its two halves (cut.js) from the first blow on: the notch's floor is the stump's own top, and its roof a slope cut
// up through the trunk over it, from a straight line across the trunk (its back) out to the bark on the side the axe comes to. The bark in the way is cut
// off along the slope, and the wood behind it closes the trunk's own outline there, corner on corner, so nothing of it can stand past the bark. When
// the tree goes over the slope goes with it and the floor stays, and neither changes.
//   const N = makeNotch({ index, at }, { face, up, way, top })     index, at: the tree over the cut (cutPlant's `above`); face: cutPlant's; up: the cut's height; way: [x, z] out
//                                                 of the trunk to where the axe is, one long; top: the most the notch is ever tall. All of it in the plant's own frame
//   N.at, N.index     the tree over the cut, with room for the notch's corners after N.from; N.set(depth, tall) cuts it so deep, and so tall at the bark, and gives how many
//                     numbers of the index are used (those before N.fixed never change); N.corners how many corners. N.front: from the trunk's middle to the bark on that side
//   N.floor()         the floor that lies open, as [x, z, k] three a triangle: k 0 at the notch's back .. 1 at the bark
import { CUT, HAIR, oneOf } from './cut.js?v=3';

const OUT = [0, 0.5, 0.84, 1], mix = (a, b, t) => a + (b - a) * t;
// The lines below are [w0, v0, w1, v1], w across and v out, each run along with the wood on its right hand.
// (bark whose two edges do not quite meet, cut.js roundOf: the line's two loose ends joined straight across)
function closed(segs) {
  const ends = new Map(), more = []; for (const s of segs) for (const [p, d] of [[[s[0], s[1]], -1], [[s[2], s[3]], 1]]) { const k = p.join(), e = ends.get(k) || { p, n: 0 }; e.n += d; ends.set(k, e); }
  const left = [...ends.values()].filter((e) => e.n && e.p[1] > HAIR); for (const e of left) if (e.n > 0) { let to = null, d = 0.12; for (const o of left) if (o.n < 0) { const l = Math.hypot(o.p[0] - e.p[0], o.p[1] - e.p[1]); if (l < d) { d = l; to = o; } } if (to) { to.n++; more.push([...e.p, ...to.p]); } }
  return more.length ? segs.concat(more) : segs;
}
// what lies between the closed lines `segs` and the line v = 0, as strips across:
// emit(w0, w1, a0, a1, b0, b1, bark), the strip from a (its inner side) out to b at w0 and at w1; bark: whether its inner side is bark, not the line
export function strips(segs, emit) {
  const ws = [...new Set(segs.flatMap((s) => [s[0], s[2]]))].sort((a, b) => a - b);
  for (let i = 0; i + 1 < ws.length; i++) {
    const w0 = ws[i], w1 = ws[i + 1]; if (w1 - w0 < 1e-7) continue; const on = [], v = (s, w) => mix(s[1], s[3], (w - s[0]) / (s[2] - s[0]));
    for (const s of segs) if (Math.min(s[0], s[2]) <= w0 && Math.max(s[0], s[2]) >= w1) on.push([v(s, w0), v(s, w1), s[2] > s[0] ? 1 : -1]);
    on.sort((a, b) => b[0] + b[1] - a[0] - a[1]); let n = 0, from = null;
    for (const s of on) { if (!n && s[2] > 0) from = s; n += s[2]; if (n <= 0) { if (from) emit(w0, w1, s[0], s[1], from[0], from[1], true); n = 0; from = null; } }
    if (n > 0) emit(w0, w1, 0, 0, from[0], from[1], false);
  }
}
export function makeNotch({ index, at }, { face, up, way, top }) {
  const [dx, dz] = way, P0 = at.position.array, W0 = at.aWind.array, n0 = P0.length / 3, names = Object.keys(at), ring = face.ring;
  // (how far out from the trunk's middle along the axe's way, and how far across it)
  const out = (x, z) => (x - face.x) * dx + (z - face.z) * dz, across = (x, z) => (x - face.x) * dz - (z - face.z) * dx, front = Math.max(...ring.map((p) => out(p[0], p[1])));
  // the trunk's own triangles as far up as the notch goes: all the bark that hangs together with the cut's outline; what else grows there (a vine) is cut off whole where the notch is
  const key = (i) => Math.round(P0[i * 3] * 1e4) + ',' + Math.round(P0[i * 3 + 1] * 1e4) + ',' + Math.round(P0[i * 3 + 2] * 1e4), root = new Map(), find = (k) => { while (root.get(k) !== k) { root.set(k, root.get(root.get(k))); k = root.get(k); } return k; };
  const low = [], still = [], loose = [], trunk = [], floor = []; let mid = -1; for (let i = 0; i < n0 && mid < 0; i++) if (W0[i * 4 + 3] === CUT) mid = i;          // (the first corner of the cut face is its middle)
  for (let f = 0; f < index.length; f += 3) { const t = [index[f], index[f + 1], index[f + 2]]; (Math.min(...t.map((i) => P0[i * 3 + 1])) > up + top * 1.6 ? still : low).push(t); }          // (more than its height: a trunk that leans or widens that way is met further out, and so higher)
  for (const t of low) if (W0[t[0] * 4 + 3] > 200) { const k = t.map(key); for (const q of k) if (!root.has(q)) root.set(q, q); root.set(find(k[0]), find(k[1])); root.set(find(k[1]), find(k[2])); }
  const own = new Set(); for (let i = mid + 1; i < n0; i++) { const k = key(i); if (root.has(k)) own.add(find(k)); }
  for (const t of low) { const w = W0[t[0] * 4 + 3]; if (w === CUT) floor.push(t); else if (w > 200 && own.has(find(key(t[0])))) trunk.push(t); else loose.push(t); }
  // (room for the most corners a cut can want: two new ones a triangle of the trunk's, and its roof's)
  const room = (trunk.length + floor.length) * 4 + trunk.length * 60 + 256, N = { at: {}, index: null, fixed: 0, from: n0, corners: n0, front, depth: 0, tall: 0 }; for (const k of names) { const { array, size } = at[k], A = new array.constructor((n0 + room) * size); A.set(array.subarray(0, n0 * size)); N.at[k] = { array: A, size }; }
  const fixed = still.length * 3, all = new (n0 + room > 65535 ? Uint32Array : Uint16Array)(fixed + (loose.length + trunk.length * 8 + floor.length * 2) * 3 + trunk.length * 150 + 2400); still.forEach((t, i) => all.set(t, i * 3)); N.index = all; N.fixed = fixed;
  const P = N.at.position.array, whole = (k) => !(at[k].array instanceof Float32Array);
  // how far the bark is from the middle at the cut on the way (x, z) from it
  const rim = (x, z) => { const l = Math.hypot(x, z) || 1, ux = x / l, uz = z / l; let far = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], ax = p[0] - face.x, az = p[1] - face.z, bx = q[0] - face.x, bz = q[1] - face.z, c0 = ax * uz - az * ux, c1 = bx * uz - bz * ux; if ((c0 <= 0) === (c1 <= 0)) continue; const k = c0 / (c0 - c1); far = Math.max(far, mix(ax, bx, k) * ux + mix(az, bz, k) * uz); } return far || face.r; };
  N.set = (depth, tall) => {
    N.depth = depth; N.tall = tall; let n = n0, m = fixed; const back = front - depth, rise = depth > 0 ? tall / depth : 0, put = (a, b, c) => { all[m++] = a; all[m++] = b; all[m++] = c; }, over = (i) => P[i * 3 + 1] - up - rise * (out(P[i * 3], P[i * 3 + 2]) - back);
    if (!(depth > 0)) { for (const l of [loose, trunk, floor]) for (const t of l) put(...t); N.corners = n; return m; }
    const made = new Map(), between = (a, b) => { const k = a < b ? a * n0 + b : b * n0 + a; let i = made.get(k); if (i !== undefined) return i; if (a > b) [a, b] = [b, a]; const da = over(a), t = da / (da - over(b)); i = n++; made.set(k, i); for (const q of names) { const { array: A, size: s } = N.at[q], w = whole(q); for (let c = 0; c < s; c++) { const v = mix(A[a * s + c], A[b * s + c], t); A[i * s + c] = w ? Math.round(v) : v; } } return i; };
    const segs = [], same = oneOf([]), len = Math.hypot(1, rise);
    for (const l of [trunk, floor]) for (const t of l) {
      const d = t.map(over), k = d.filter((v) => v >= 0).length; if (k === 3) { put(...t); continue; } if (k === 0) continue;
      const lone = k === 1 ? d.findIndex((v) => v >= 0) : d.findIndex((v) => v < 0), [a, b, c] = [t[lone], t[(lone + 1) % 3], t[(lone + 2) % 3]], ab = between(a, b), ac = between(a, c); if (k === 1) put(a, ab, ac); else { put(ab, b, c); put(ab, c, ac); }
      if (l === floor) continue;
      // (the line the slope makes through this piece of bark, and which side of it the wood is)
      const e = (i, j) => [P[j * 3] - P[i * 3], P[j * 3 + 1] - P[i * 3 + 1], P[j * 3 + 2] - P[i * 3 + 2]], u = e(a, b), w = e(a, c), N3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], Q = at.normal.array; let to = 0; for (const i of t) to += N3[0] * Q[i * 3] + N3[1] * Q[i * 3 + 1] + N3[2] * Q[i * 3 + 2];
      const s = [ab, ac].map((i) => [across(P[i * 3], P[i * 3 + 2]), Math.max(0, out(P[i * 3], P[i * 3 + 2]) - back)]).map(same); if (s[0] === s[1]) continue;
      const g = (s[1][0] - s[0][0]) * (N3[0] * dx + N3[1] * rise + N3[2] * dz) / len - (s[1][1] - s[0][1]) * len * (N3[0] * dz - N3[2] * dx); segs.push(g * (to < 0 ? -1 : 1) > 0 ? [...s[0], ...s[1]] : [...s[1], ...s[0]]);
    }
    // the slope: the wood between the bark and the notch's back
    const corner = (w, v, bark) => {
      const i = n++, o = v + back, x = dx * o + dz * w, z = dz * o - dx * w, l = Math.hypot(x, z), far = bark ? 1 : Math.min(1, l / rim(x, z)), q = far / (l || 1);
      for (const k of names) { const { array: A, size: s } = N.at[k]; for (let c = 0; c < s; c++) A[i * s + c] = A[mid * s + c]; const j = i * s; if (k === 'position') { A[j] = face.x + x; A[j + 1] = up + rise * v; A[j + 2] = face.z + z; } else if (k === 'normal') { const f = whole(k) ? 127 : 1; A[j] = dx * rise / len * f; A[j + 1] = -f / len; A[j + 2] = dz * rise / len * f; } else if (k === 'uv') { A[j] = x * q; A[j + 1] = z * q; } else if (k === 'aColC') A[j] = Math.round(far * 255); else if (k === 'aColA') A[j + 3] = Math.round(mix(80, 255, Math.sqrt(Math.min(1, v / depth)))); }
      return i;
    };
    // (in small pieces, closest at the bark, or its rim of bark and its rings, which run from corner to corner, went astray on a trunk of few sides)
    strips(closed(segs), (w0, w1, a0, a1, b0, b1, bark) => {
      const n = Math.min(6, Math.ceil((w1 - w0) / (face.r * 0.25))); let was = null;
      for (let i = 0; i <= n; i++) { const w = mix(w0, w1, i / n), a = mix(a0, a1, i / n), b = mix(b0, b1, i / n), row = OUT.map((k) => corner(w, mix(a, b, k), k === 1 || (k === 0 && bark))); if (was) for (let j = 1; j < row.length; j++) { put(was[j - 1], row[j], row[j - 1]); put(was[j - 1], was[j], row[j]); } was = row; }
    });
    // (what else grew there: a leaf whose middle is where the notch is, or before it as far as the axe reaches, is gone with the bark it grew on)
    for (const t of loose) { const x = (P[t[0] * 3] + P[t[1] * 3] + P[t[2] * 3]) / 3, y = (P[t[0] * 3 + 1] + P[t[1] * 3 + 1] + P[t[2] * 3 + 1]) / 3, z = (P[t[0] * 3 + 2] + P[t[1] * 3 + 2] + P[t[2] * 3 + 2]) / 3, o = out(x, z) - back; if (o > 0 && o < depth + 0.3 && y < up + Math.min(tall, rise * o) + 0.03 && Math.abs(across(x, z)) < face.r * 1.6) continue; put(...t); }
    N.corners = n; return m;
  };
  N.floor = () => {
    const back = front - N.depth, R = []; let turn = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; turn += p[0] * q[1] - q[0] * p[1]; });
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], a = [across(...p), out(...p) - back], b = [across(...q), out(...q) - back]; if (a[1] <= 0 && b[1] <= 0) continue; for (const [s, t] of [[a, b], [b, a]]) if (s[1] < 0) { const k = s[1] / (s[1] - t[1]); s[0] = mix(s[0], t[0], k); s[1] = 0; } R.push(turn > 0 ? [...b, ...a] : [...a, ...b]); }
    const T = [], c = (w, v) => T.push(face.x + dx * (v + back) + dz * w, face.z + dz * (v + back) - dx * w, Math.min(1, v / (N.depth || 1))); strips(R, (w0, w1, a0, a1, b0, b1) => { c(w0, a0); c(w1, a1); c(w1, b1); c(w0, a0); c(w1, b1); c(w0, b0); }); return T;
  };
  return N;
}
