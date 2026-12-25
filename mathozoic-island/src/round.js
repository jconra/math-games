// ANOTHER WAY ROUND: a way over the ground from one place to another past whatever is in between (trunks, water, steep banks, the lab's walls),
// looked for a little at a time so that no picture waits for it. Plain numbers, no page (tests/round.test.mjs).
//   const R = makeRound({ clear })     clear(ax, az, bx, bz): can someone walk straight from a to b
//   R.begin(from, to)                  [x, z] each; R.bars: first steps not to take, [[x, z], ...];  R.work(n) -> null (still looking), false (there is none within reach), or [[x, z], ...] to walk
export const ROUND = { cell: 0.6, reach: 15, near: 1.0, most: 1500 };
export function makeRound({ clear }) {
  const S = { on: false, bars: [] }; let open, best, from, to, o, n, end;
  const key = (i, j) => (i + 512) * 1024 + (j + 512), at = (i, j) => [o[0] + i * ROUND.cell, o[1] + j * ROUND.cell], left = (i, j) => Math.hypot(at(i, j)[0] - to[0], at(i, j)[1] - to[1]);
  // (the very first step is only asked over its second half: someone held up is touching what holds them. bars: first steps that were tried and held them)
  const push = (f, i, j) => { let k = open.length; open.push([f, i, j]); while (k) { const p = (k - 1) >> 1; if (open[p][0] <= f) break; [open[k], open[p]] = [open[p], open[k]]; k = p; } }, pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < open.length && open[a][0] < open[m][0]) m = a; if (b < open.length && open[b][0] < open[m][0]) m = b; if (m === k) break; [open[k], open[m]] = [open[m], open[k]]; k = m; } } return top; };
  S.begin = (a, b) => { o = [...a]; to = [...b]; open = []; best = new Map([[key(0, 0), 0]]); from = new Map(); n = 0; end = null; push(left(0, 0), 0, 0); S.on = true; };
  S.work = (many = 40) => {
    if (!S.on) return false;
    while (many-- > 0) {
      if (!open.length || n > ROUND.most) { S.on = false; return false; }
      const [, i, j] = pop(), g = best.get(key(i, j)), [x, z] = at(i, j); n++;
      if (left(i, j) < ROUND.near && clear(x, z, to[0], to[1])) { end = [i, j]; break; }
      for (let q = 0; q < 8; q++) { const a = [1, 1, 0, -1, -1, -1, 0, 1][q], b = [0, 1, 1, 1, 0, -1, -1, -1][q], I = i + a, J = j + b; if (Math.hypot(I, J) * ROUND.cell > ROUND.reach) continue; const v = g + Math.hypot(a, b) * ROUND.cell, k = key(I, J); if (v >= (best.get(k) ?? Infinity) - 1e-6) continue; const [X, Z] = at(I, J); if (i || j ? !clear(x, z, X, Z) : S.bars.some((b) => Math.hypot(b[0] - X, b[1] - Z) < 0.2) || !clear((x + X) / 2, (z + Z) / 2, X, Z)) continue; best.set(k, v); from.set(k, [i, j]); push(v + left(I, J), I, J); }
    }
    if (!end) return null; S.on = false; const way = [to]; let c = end; while (c) { way.push(at(...c)); c = from.get(key(...c)); } way.reverse();
    // (straight where it can be: corners left out as long as the next can be walked to, felt a cell at a time: a long look is what missed
    // the thing that held them. The first cell is always gone by: it is the way off that thing)
    const free = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(l / ROUND.cell)); for (let q = 0; q < m; q++) { const u = q / m, v = (q + 1) / m; if (!clear(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v)) return false; } return true; };
    if (way.length < 3) return way.slice(1); const out = [way[0], way[1]]; let i = 1; while (i < way.length - 1) { let j = Math.min(way.length - 1, i + 8); while (j > i + 1 && !free(way[i], way[j])) j--; out.push(way[j]); i = j; } return out.slice(1);
  };
  return S;
}
