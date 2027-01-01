// TWO PARTS OF ONE THING NEVER IN ONE PLANE: where a shelf's board ends flush with the side it goes through, or a small light lies level with the front it is set in, the graphics card cannot tell which is before
// the other, and the two flicker through each other as you walk. So as a thing is built, the smaller of two such faces is moved by half a millimetre: out, if it is of another colour or stuff (a light, a trim: it
// shows whole), and in, if it is of the same (no line is seen at all). Plain sums on what a piece (pi-nebula/kit/piece.js) is made of; no page (tests/apart.test.mjs).
//   apart(p) -> how many faces it moved        only faces that lie along the piece's own axes, and only the outermost of each part: what boxes have
export const APART = { same: 3e-4, by: 5e-4, least: 5e-5, face: 0.25 };      // metres: under this far from each other they are in one plane; moved so far; m2: what they share, at least; face: how much of its side a part's outermost face fills, at least (a round thing's has next to none)
export function apart(p) {
  const A = APART, parts = p.parts.map(({ mat, geo }) => {
    const P = geo.attributes.position, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.count; i++) for (let d = 0; d < 3; d++) { const v = P.array[i * 3 + d]; if (v < lo[d]) lo[d] = v; if (v > hi[d]) hi[d] = v; }
    const c = geo.attributes.color?.array, r = geo.attributes.aRMW?.array; return { mat, geo, P: P.array, lo, hi, look: [mat, ...(c ? c.slice(0, 3) : []), ...(r ? r.slice(0, 3) : [])].join() };
  });
  const faces = new Map(); let moved = 0;
  // how much of side `k` (0 to 5: x, y, z, each low then high) of a part lies flat in its outermost plane, m2, looking out
  const flat = (q, k) => {
    const key = q.at * 6 + k; if (faces.has(key)) return faces.get(key); const d = k >> 1, e = (d + 1) % 3, f = (d + 2) % 3, at = k & 1 ? q.hi[d] : q.lo[d], I = q.geo.index.array, P = q.P; let sum = 0;
    for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; if (Math.abs(P[a + d] - at) > 1e-5 || Math.abs(P[b + d] - at) > 1e-5 || Math.abs(P[c + d] - at) > 1e-5) continue; const s = (P[b + e] - P[a + e]) * (P[c + f] - P[a + f]) - (P[b + f] - P[a + f]) * (P[c + e] - P[a + e]); if (s > 0 === !!(k & 1)) sum += Math.abs(s) / 2; }
    faces.set(key, sum); return sum;
  };
  parts.forEach((q, i) => { q.at = i; });
  for (let k = 0; k < 6; k++) {
    const d = k >> 1, e = (d + 1) % 3, f = (d + 2) % 3, out = k & 1 ? 1 : -1, at = (q) => (k & 1 ? q.hi[d] : q.lo[d]), L = [...parts].sort((a, b) => at(a) - at(b)), groups = [];
    for (let i = 0; i < L.length;) { let j = i + 1; while (j < L.length && at(L[j]) - at(L[j - 1]) < A.same) j++; if (j - i > 1) groups.push(L.slice(i, j)); i = j; }
    for (const G of groups) {
      const B = G.map((q) => ({ q, size: flat(q, k), whole: (q.hi[e] - q.lo[e]) * (q.hi[f] - q.lo[f]), step: 0 })).filter((b) => b.size > A.least && b.size > b.whole * A.face).sort((a, b) => b.size - a.size || a.q.at - b.q.at);
      for (let i = 1; i < B.length; i++) {
        const b = B[i], over = B.slice(0, i).filter((o) => Math.min(o.q.hi[e], b.q.hi[e]) - Math.max(o.q.lo[e], b.q.lo[e]) > 1e-4 && Math.min(o.q.hi[f], b.q.hi[f]) - Math.max(o.q.lo[f], b.q.lo[f]) > 1e-4 && (Math.min(o.q.hi[e], b.q.hi[e]) - Math.max(o.q.lo[e], b.q.lo[e])) * (Math.min(o.q.hi[f], b.q.hi[f]) - Math.max(o.q.lo[f], b.q.lo[f])) > A.least); if (!over.length) continue;
        const way = over.every((o) => o.q.look === b.q.look) ? -1 : 1; b.step = way; while (over.some((o) => o.step === b.step)) b.step += way;
      }
      const base = B.length ? at(B[0].q) : 0;
      for (const b of B) { if (!b.step) continue; const was = at(b.q), to = base + out * b.step * A.by; if (b.q.hi[d] - b.q.lo[d] < 0.004 && b.step < 0) continue; /* (a sheet has no inside to go into) */ for (let i = d; i < b.q.P.length; i += 3) if (Math.abs(b.q.P[i] - was) < 1e-5) b.q.P[i] = to; b.q.geo.attributes.position.needsUpdate = true; moved++; }
    }
    // (moved, a part reaches as far as it now does)
    for (const q of parts) { let lo = Infinity, hi = -Infinity; for (let i = d; i < q.P.length; i += 3) { const v = q.P[i]; if (v < lo) lo = v; if (v > hi) hi = v; } q.lo[d] = lo; q.hi[d] = hi; }
  }
  return moved;
}
