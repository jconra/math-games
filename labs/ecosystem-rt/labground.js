// THE GROUND ROUND THE LAB, FINELY (people.js). The simulation's own way-finder works on squares of 4 m, too coarse for a pack that walks round a fence a few metres from the wall and looks for the gap in it. This is a
// square of 90 m about the lab in cells of 0.6 m, for one size of body: where its middle may be, which of that is joined to which, and a way from one place to another. Plain JavaScript (tests/people.test.mjs).
// makeGround({ x, y, r, solid }, half, open, fence): x, y, r: the lab and how near it nothing comes; solid: [[x, y, r], ...] what else stands there; half: the body's half width; open(x, y): the land and its trees leave room there
export const SPAN = 45, C = 0.6, N = Math.round(2 * SPAN / C), OUT = 1;
export function makeGround(B, half, open, fence) {
  const X = B.x - SPAN, Y = B.y - SPAN, shut = new Uint8Array(N * N), lab = new Int32Array(N * N), at = (i) => X + (i + 0.5) * C, ay = (j) => Y + (j + 0.5) * C;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = at(i), y = ay(j), d = Math.hypot(x - B.x, y - B.y); if (d < B.r + half || d > SPAN + 6 || !open(x, y)) shut[j * N + i] = 1; else if (B.solid) for (const s of B.solid) if (Math.hypot(x - s[0], y - s[1]) < s[2] + half) { shut[j * N + i] = 1; break; } }
  const land = fence ? shut.slice() : null; if (fence) for (const p of fence.pieces.values()) {          // (a cell is shut where the body's side would be in a piece)
    if (p.gap) continue; const w = p.w + half + 0.05, i0 = Math.max(0, Math.floor((Math.min(p.ax, p.bx) - w - X) / C)), i1 = Math.min(N - 1, Math.floor((Math.max(p.ax, p.bx) + w - X) / C)), j0 = Math.max(0, Math.floor((Math.min(p.ay, p.by) - w - Y) / C)), j1 = Math.min(N - 1, Math.floor((Math.max(p.ay, p.by) + w - Y) / C)), ex = p.bx - p.ax, ey = p.by - p.ay, l = ex * ex + ey * ey;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = at(i), y = ay(j), t = l > 0 ? Math.max(0, Math.min(1, ((x - p.ax) * ex + (y - p.ay) * ey) / l)) : 0; if (Math.hypot(x - p.ax - ex * t, y - p.ay - ey * t) < Math.max(w, C * 0.71)) shut[j * N + i] = 1; }
  }
  // (AN OPEN GATE A BODY JUST FITS THROUGH: the cells are too coarse to show so narrow a way, and whether one lay in the middle of it was chance: so the line straight through its middle is open, where the land is)
  if (fence) for (const p of fence.pieces.values()) {
    if (!p.gap) continue; const ex = p.bx - p.ax, ey = p.by - p.ay, l = Math.hypot(ex, ey); if (l / 2 - p.w - 0.05 < half) continue; const mx = (p.ax + p.bx) / 2, my = (p.ay + p.by) / 2, open1 = (i, j) => { const c = j * N + i; if (i >= 0 && j >= 0 && i < N && j < N && !land[c]) shut[c] = 0; }; let li = null, lj = null;
    for (let t = -half - 0.6; t <= half + 0.6; t += 0.1) { const i = Math.floor((mx - ey / l * t - X) / C), j = Math.floor((my + ex / l * t - Y) / C); if (li !== null && i !== li && j !== lj) open1(i, lj); open1(i, j); li = i; lj = j; }
  }
  // (what is joined to what: OUT is the ground at the rim, whichever of it is joined to the most)
  let n = 0; const size = [0], q = new Int32Array(N * N), rim = []; for (let s = 0; s < N * N; s++) { if (shut[s] || lab[s]) continue; let h = 0, t = 0, r = 0; n++; q[t++] = s; lab[s] = n; while (h < t) { const c = q[h++], i = c % N, j = (c / N) | 0; if (i === 0 || j === 0 || i === N - 1 || j === N - 1 || Math.hypot(at(i) - B.x, ay(j) - B.y) > SPAN - 2) r++; if (i > 0 && !shut[c - 1] && !lab[c - 1]) { lab[c - 1] = n; q[t++] = c - 1; } if (i < N - 1 && !shut[c + 1] && !lab[c + 1]) { lab[c + 1] = n; q[t++] = c + 1; } if (j > 0 && !shut[c - N] && !lab[c - N]) { lab[c - N] = n; q[t++] = c - N; } if (j < N - 1 && !shut[c + N] && !lab[c + N]) { lab[c + N] = n; q[t++] = c + N; } } size.push(t); rim.push([r, n]); }
  rim.sort((a, b) => b[0] - a[0]); const out = rim.length && rim[0][0] > 0 ? rim[0][1] : -1;
  const inside = (x, y) => Math.hypot(x - B.x, y - B.y) < SPAN - 1.5, cell = (x, y) => { const i = Math.floor((x - X) / C), j = Math.floor((y - Y) / C); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  // (the open cell nearest a place, no farther than `most` cells and not across the fence from it; -1: none)
  const near = (x, y, most = 4, want = 0) => { const c = cell(x, y); if (c < 0) return -1; if (!shut[c] && (!want || lab[c] === want)) return c; const i0 = c % N, j0 = (c / N) | 0; let b = -1, bd = 1e9; for (let dj = -most; dj <= most; dj++) for (let di = -most; di <= most; di++) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const k = j * N + i; if (shut[k] || (want && lab[k] !== want)) continue; const d = Math.hypot(at(i) - x, ay(j) - y); if (d < bd && !(fence && fence.crosses(x, y, at(i), ay(j)))) { bd = d; b = k; } } return b; };
  const clear = (x0, y0, x1, y1) => { const d = Math.hypot(x1 - x0, y1 - y0), m = Math.ceil(d / (C * 0.5)); for (let k = 1; k <= m; k++) { const c = cell(x0 + (x1 - x0) * k / m, y0 + (y1 - y0) * k / m); if (c < 0 || shut[c]) return false; } return true; };
  const g = new Float32Array(N * N), from = new Int32Array(N * N), heap = [];
  const push = (f, c) => { let i = heap.length; heap.push([f, c]); while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  return {
    out, shut, lab, inside, clear, at: (c) => [at(c % N), ay((c / N) | 0)],
    // which piece of ground a place is on (0: none near it): the same number, and one can be walked to from the other. One beyond this square is on the ground at its rim
    of: (x, y) => { if (!inside(x, y)) return out; const c = near(x, y); return c < 0 ? 0 : lab[c]; }, room: (x, y) => { const c = cell(x, y); return c >= 0 && !shut[c]; },
    // a way there, as the corners it turns at, the last where it was to go (or as near as there is room); null: there is none
    way(x0, y0, x1, y1) {
      const s = near(x0, y0, 6), e = s < 0 ? -1 : near(x1, y1, 6, lab[s]); if (s < 0 || e < 0) return null; const ei = e % N, ej = (e / N) | 0, est = (c) => Math.hypot(c % N - ei, ((c / N) | 0) - ej); g.fill(1e9); heap.length = 0; g[s] = 0; from[s] = -1; push(est(s), s);
      while (heap.length) { const [f, c] = pop(); if (c === e) break; if (f > g[c] + est(c) + 1e-3) continue; const i = c % N, j = (c / N) | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue; const k = b * N + a; if (shut[k] || (di && dj && (shut[c + di] || shut[c + dj * N]))) continue; const v = g[c] + (di && dj ? Math.SQRT2 : 1); if (v < g[k] - 1e-4) { g[k] = v; from[k] = c; push(v + est(k), k); } } }
      if (g[e] >= 1e9) return null; const L = []; for (let c = e; c !== -1; c = from[c]) L.push([at(c % N), ay((c / N) | 0)]); L.reverse(); if (clear(L[L.length - 1][0], L[L.length - 1][1], x1, y1)) L.push([x1, y1]);
      const P = []; let i = 0; while (i < L.length - 1) { let k = L.length - 1; while (k > i + 1 && !clear(L[i][0], L[i][1], L[k][0], L[k][1])) k--; P.push(L[k]); i = k; } if (!P.length) P.push(L[L.length - 1]); return P;
    },
  };
}
