// AN EGG CUT INTO PIECES, for shell.js: plain sums, no page (tests/shell.test.mjs).
//   cut(P, C, { long, wide, up, front, n })  -> { pieces: [{ tris, col, mid, up (how high on the egg, -1 to 1), first, way }], edges: [{ a, b, out, d }] }     P, C: the corners of its triangles, nine numbers each, and their colours.
//     up, front: directions in the egg's own frame: the world's up, and where the first piece comes out; edges: the cracks' own, by their distance along the shell from there (d, 0 to 1)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, key = (x, y, z) => Math.round(x * 2e4) + ',' + Math.round(y * 2e4) + ',' + Math.round(z * 2e4), roll = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
export function cut(P, C, { long, wide, up = [0, 1, 0], front = [0, 1, 0.5], n = 15 }) {
  const U = unit(up), F = unit(front), way = (x, y, z) => unit([x / wide, y / long, z / wide]);
  // (the pieces' middles: evenly round the egg, a little out of true; the first where the snout comes)
  const seeds = [way(F[0] * wide, F[1] * long, F[2] * wide)]; seeds[0] = F; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + roll(i, 1), r = Math.sqrt(1 - y * y), s = unit([Math.cos(a) * r + (roll(i, 2) - 0.5) * 0.3, y, Math.sin(a) * r + (roll(i, 3) - 0.5) * 0.3]); if (dot(s, F) < 0.8) seeds.push(s); }
  const pieces = seeds.map((s, i) => ({ tris: [], col: [], up: dot(s, U), first: i === 0, way: s })), E = new Map();
  for (let t = 0; t < P.length; t += 9) {
    const a = [P[t], P[t + 1], P[t + 2]], b = [P[t + 3], P[t + 4], P[t + 5]], c = [P[t + 6], P[t + 7], P[t + 8]], ks = [a, b, c].map((p) => key(...p)); if (ks[0] === ks[1] || ks[1] === ks[2] || ks[0] === ks[2]) continue;
    const m = way((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3); let best = 0, bd = -9; seeds.forEach((s, i) => { const d = dot(s, m) + (i ? 0 : 0.035); if (d > bd) { bd = d; best = i; } }); const q = pieces[best]; for (const p of [a, b, c]) q.tris.push(...p); if (C) for (let k = t; k < t + 9; k++) q.col.push(C[k]);
    [[0, 1], [1, 2], [2, 0]].forEach(([i, j]) => { const pa = [a, b, c][i], pb = [a, b, c][j], id = ks[i] < ks[j] ? ks[i] + '|' + ks[j] : ks[j] + '|' + ks[i], e = E.get(id); if (e) e.own.add(best); else E.set(id, { a: pa, b: pb, own: new Set([best]) }); });
  }
  const edges = []; let far = 0; for (const e of E.values()) { if (e.own.size < 2) continue; const mid = way((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2, (e.a[2] + e.b[2]) / 2), d = Math.acos(Math.max(-1, Math.min(1, dot(mid, F)))); far = Math.max(far, d); edges.push({ a: e.a, b: e.b, out: mid, d }); } for (const e of edges) e.d /= far || 1; edges.sort((p, q) => p.d - q.d);
  const L = pieces.filter((p) => p.tris.length); for (const p of L) { const m = [0, 0, 0], k = p.tris.length / 3; for (let i = 0; i < p.tris.length; i++) m[i % 3] += p.tris[i] / k; p.mid = m; } return { pieces: L, edges };
}
