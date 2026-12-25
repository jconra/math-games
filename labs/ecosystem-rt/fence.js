// A BUILT FENCE IN THE SIMULATION (Mathozoic Island, slice 3). Plain JavaScript, no page (tests/fence.test.mjs).
//
// A fence here is a list of straight PIECES, each { id, ax, ay, bx, by, w, gap }: from (ax, ay) to (bx, by) in metres from the map's
// corner, w its half thickness; a piece of no length is a lone post; `gap` true is an open gate: nothing solid, only where the way through
// is. Pieces come and go one at a time while the run goes on (changeFence). With no piece ever put up world.fence is null, none of this
// is asked, and a run is the same run it was.
//
// HOW IT STOPS A BODY (behaviour.js bump, outOfTrees): an animal is a rounded box along its heading, and it is pushed out of a piece
// as out of a trunk, so it slides along; but always to the side its middle came from, and no step may take its middle across a
// piece. (A ring of round posts would not do: a small animal's step, 0.4 m, goes between or through them.)
//
// HOW THE WAY-FINDER KNOWS: its map is squares of about 4 m, and a fence is a line between them. For each of the three sizes of body (world.js CLS):
//   fen    a square whose middle is nearer a piece than that body is wide: shut
//   cut    a bit for each of the eight steps from a square to its neighbours: 1 where the straight line between the two middles
//          passes a piece nearer than that body is wide
//   links  a step through a gap narrower than the squares can show (an unbuilt piece, an open gate): from a square on one side to
//          one on the other by two points straight before and behind the gap's middle
// Only the squares beside what changed are worked again, and what hangs on them mended (which ground is joined to which, the map of the
// way to water), so a piece put up costs a few milliseconds and every map is just what it would be made anew (the tests compare them).

// THE STAND-IN, and its one place: the game's maker has not said whether a big animal pushes through a wood fence or steps over a low
// one. Until he does, the plainest: a built fence stops every animal on the ground, whatever its size, and no bite or blow passes it. One that flies goes over.
export const STOPS = { walker: (a) => !a.flies, blows: true };

const B = 8, DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1], NO = 1e9;
export const SPARE = 0.05, GAP_MOST = 10;          // (room to spare either side of a body on its way past, metres; ends of fence farther apart than this: the squares show the gap by themselves)
const LINK_FAR = 9, LINKS = 4;          // (a gap is joined to at most so many squares on each side, no farther off than this)

// the squared distance between two straight lines p-q and a-b; 0 where they cross
export function apart2(px, py, qx, qy, ax, ay, bx, by) {
  const dx = qx - px, dy = qy - py, ex = bx - ax, ey = by - ay;
  if (crossing(px, py, qx, qy, ax, ay, bx, by)) return 0;
  return Math.min(toLine(px, py, ax, ay, ex, ey), toLine(qx, qy, ax, ay, ex, ey), toLine(ax, ay, px, py, dx, dy), toLine(bx, by, px, py, dx, dy));
}
function toLine(x, y, ax, ay, ex, ey) { const l = ex * ex + ey * ey, t = l > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l)) : 0, u = x - ax - ex * t, v = y - ay - ey * t; return u * u + v * v; }
// does the way from p to q cross the line a-b (its ends included; a way that only begins on the line does not)
export function crossing(px, py, qx, qy, ax, ay, bx, by) {
  const ex = bx - ax, ey = by - ay, o1 = ex * (py - ay) - ey * (px - ax), o2 = ex * (qy - ay) - ey * (qx - ax); if (!(o1 * o2 < 0 || (o2 === 0 && o1 !== 0))) return false;
  const dx = qx - px, dy = qy - py, o3 = dx * (ay - py) - dy * (ax - px), o4 = dx * (by - py) - dy * (bx - px); return o3 * o4 <= 0;
}

// ---- the fence of one land: n by n squares of `cell` metres; R[cls]: how wide a body of each size is, to a side ----
export function makeFence({ n, cell, R }) {
  const P = new Map(), file = new Map(), gw = Math.ceil(n * cell / B) + 1, near = []; let tag = 0, box = null, gaps = null;
  const squares = (p, f) => { const x0 = Math.floor(Math.min(p.ax, p.bx) / B), x1 = Math.floor(Math.max(p.ax, p.bx) / B), y0 = Math.floor(Math.min(p.ay, p.by) / B), y1 = Math.floor(Math.max(p.ay, p.by) / B); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f(y * gw + x); };
  // (the pieces with anything within r of the box x0..x1, y0..y1, in `near`: how many)
  function by(x0, y0, x1, y1, r) {
    near.length = 0; x0 -= r; y0 -= r; x1 += r; y1 += r; if (box === null || x1 < box[0] || y1 < box[1] || x0 > box[2] || y0 > box[3]) return 0; tag++;
    const i0 = Math.max(0, Math.floor(x0 / B)), i1 = Math.floor(x1 / B), j0 = Math.max(0, Math.floor(y0 / B)), j1 = Math.floor(y1 / B);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const L = file.get(j * gw + i); if (L !== undefined) for (const p of L) if (p.tag !== tag) { p.tag = tag; if (Math.max(p.ax, p.bx) >= x0 && Math.min(p.ax, p.bx) <= x1 && Math.max(p.ay, p.by) >= y0 && Math.min(p.ay, p.by) <= y1) near.push(p); } }
    return near.length;
  }
  const F = {
    pieces: P, get size() { return P.size; }, STOPS, x: 0, y: 0,
    // the way of a body's middle from p to q goes across a built piece
    crosses(px, py, qx, qy) { if (by(Math.min(px, qx), Math.min(py, qy), Math.max(px, qx), Math.max(py, qy), 0) === 0) return false; for (const p of near) if (!p.gap && crossing(px, py, qx, qy, p.ax, p.ay, p.bx, p.by)) return true; return false; },
    // room for a body `r` to a side all along the straight way from p to q (one that begins nearer a piece than that need only come no nearer)
    sees(r, px, py, qx, qy) {
      if (by(Math.min(px, qx), Math.min(py, qy), Math.max(px, qx), Math.max(py, qy), r + 0.5) === 0) return true;
      for (const p of near) { if (p.gap) continue; const d2 = apart2(px, py, qx, qy, p.ax, p.ay, p.bx, p.by), w = r + p.w; if (d2 >= w * w) continue; if (d2 === 0) return false; if (Math.sqrt(d2) < Math.sqrt(toLine(px, py, p.ax, p.ay, p.bx - p.ax, p.by - p.ay)) - 1e-6) return false; }
      return true;
    },
    // how far a body can go from (x, y) toward h before the fence, at most `most` metres
    ahead(x, y, h, most) {
      const qx = x + Math.cos(h) * most, qy = y + Math.sin(h) * most; if (by(Math.min(x, qx), Math.min(y, qy), Math.max(x, qx), Math.max(y, qy), 0) === 0) return most;
      let best = 1; for (const p of near) { if (p.gap || !crossing(x, y, qx, qy, p.ax, p.ay, p.bx, p.by)) continue; const ex = p.bx - p.ax, ey = p.by - p.ay, o1 = ex * (y - p.ay) - ey * (x - p.ax), o2 = ex * (qy - p.ay) - ey * (qx - p.ax); best = Math.min(best, o1 / (o1 - o2)); }
      return best * most;
    },
    // anything built within r of (x, y)
    beside(x, y, r) { return by(x, y, x, y, r) > 0; },
    // a body of half length s and half width r at (x, y) facing h touches a built piece: how deep (0: it does not)
    hits(x, y, h, s, r) {
      if (by(x, y, x, y, s + r + 0.5) === 0) return 0; const c = Math.cos(h) * s, k = Math.sin(h) * s; let deep = 0;
      for (const p of near) { if (p.gap) continue; const w = r + p.w, d2 = apart2(x - c, y - k, x + c, y + k, p.ax, p.ay, p.bx, p.by); if (d2 < w * w) deep = Math.max(deep, w - Math.sqrt(d2)); }
      return deep > 0.005 ? deep : 0;
    },
    // a body whose middle came from (x0, y0) and would stand at (x, y), pushed out of the pieces it touches toward the side it came from: F.x, F.y where; false if it touched none
    push(x0, y0, x, y, h, s, r) {
      if (by(Math.min(x0, x), Math.min(y0, y), Math.max(x0, x), Math.max(y0, y), s + r + 0.5) === 0) return false; const c = Math.cos(h) * s, k = Math.sin(h) * s, L = near.slice(); let any = false;
      for (const p of L) {
        if (p.gap) continue; const w = r + p.w, ex = p.bx - p.ax, ey = p.by - p.ay, over = crossing(x0, y0, x, y, p.ax, p.ay, p.bx, p.by), d2 = over ? 0 : apart2(x - c, y - k, x + c, y + k, p.ax, p.ay, p.bx, p.by); if (d2 >= (w - 0.005) * (w - 0.005)) continue; any = true;
        if (d2 > 1e-12) {          // (its side touches: straight out, away from the nearest point)
          const d = Math.sqrt(d2), [ux, uy] = outOf(x - c, y - k, x + c, y + k, p); x += ux * (w - d + 0.01); y += uy * (w - d + 0.01); continue; }
        // (the body lies across it: back to its middle's own side, or off the end of the fence, whichever is less)
        const l = Math.hypot(ex, ey); if (l < 1e-6) { const a = Math.hypot(x0 - p.ax, y0 - p.ay) || 1; x += (x0 - p.ax) / a * w; y += (y0 - p.ay) / a * w; continue; }
        const nx = -ey / l, ny = ex / l, side = (x0 - p.ax) * nx + (y0 - p.ay) * ny >= 0 ? 1 : -1, at = (X, Y) => ((X - p.ax) * nx + (Y - p.ay) * ny) * side, on = (X, Y) => ((X - p.ax) * ex + (Y - p.ay) * ey) / l, back = w - Math.min(at(x - c, y - k), at(x + c, y + k)) + 0.01;
        if (!over) { const t0 = on(x - c, y - k), t1 = on(x + c, y + k), a0 = at(x - c, y - k), a1 = at(x + c, y + k), t = Math.abs(a0 - a1) > 1e-9 ? t0 + (t1 - t0) * a0 / (a0 - a1) : (t0 + t1) / 2, off = t > l / 2 ? l - t + w : -(t + w);
          if (Math.abs(off) < back) { x += ex / l * off; y += ey / l * off; continue; } }
        x += nx * side * back; y += ny * side * back;
      }
      F.x = x; F.y = y; return any;
    },
    // put up and taken down: `put` pieces, `take` ids; what the maps must mend is told to them. -> the pieces that are new
    change(put, take = []) {
      const was = []; for (const id of take) { const p = P.get(id); if (!p) continue; was.push(p); P.delete(id); squares(p, (k) => { const L = file.get(k).filter((q) => q !== p); if (L.length) file.set(k, L); else file.delete(k); }); }
      const fresh = []; for (const q of put) { if (P.has(q.id)) was.push(...F.drop(q.id)); const p = { id: q.id, ax: q.ax, ay: q.ay, bx: q.bx, by: q.by, w: q.w, gap: !!q.gap, tag: 0 }; P.set(p.id, p); fresh.push(p); squares(p, (k) => { const L = file.get(k); if (L) L.push(p); else file.set(k, [p]); }); }
      box = null; for (const p of P.values()) { const e = [Math.min(p.ax, p.bx) - 0.5, Math.min(p.ay, p.by) - 0.5, Math.max(p.ax, p.bx) + 0.5, Math.max(p.ay, p.by) + 0.5]; box = box ? [Math.min(box[0], e[0]), Math.min(box[1], e[1]), Math.max(box[2], e[2]), Math.max(box[3], e[3])] : e; }
      gaps = null; const all = [...was, ...fresh]; if (all.length) for (const Y of layers.values()) mend(Y, all); return fresh;
    },
    drop(id) { const p = P.get(id); if (!p) return []; P.delete(id); squares(p, (k) => { const L = file.get(k).filter((q) => q !== p); if (L.length) file.set(k, L); else file.delete(k); }); return [p]; },
    layer: (cls) => layers.get(cls), lay, ways, ways4, comp4, water, get gaps() { return openings(); },
  };
  // (the way straight out of piece p for the line a-b that lies beside it, not across: a unit vector)
  function outOf(ax, ay, bx, by, p) {
    const dx = bx - ax, dy = by - ay, ex = p.bx - p.ax, ey = p.by - p.ay; let best = Infinity, u = 1, v = 0;
    const take = (qx, qy, sx, sy) => { const d = (qx - sx) ** 2 + (qy - sy) ** 2; if (d < best) { best = d; u = qx - sx; v = qy - sy; } }, clamp = (t) => Math.max(0, Math.min(1, t)), l = ex * ex + ey * ey, m = dx * dx + dy * dy;
    for (const [x, y] of [[ax, ay], [bx, by]]) { const t = l > 1e-12 ? clamp(((x - p.ax) * ex + (y - p.ay) * ey) / l) : 0; take(x, y, p.ax + ex * t, p.ay + ey * t); }
    for (const [x, y] of [[p.ax, p.ay], [p.bx, p.by]]) { const t = m > 1e-12 ? clamp(((x - ax) * dx + (y - ay) * dy) / m) : 0; take(ax + dx * t, ay + dy * t, x, y); }
    const d = Math.sqrt(best) || 1; return [u / d, v / d];
  }

  // ---- the gaps: where a fence's end has another end near it with nothing between, and each open gate ----
  function openings() {
    if (gaps !== null) return gaps; gaps = []; const V = new Map(), key = (x, y) => Math.round(x * 50) + ',' + Math.round(y * 50), at = (x, y, line) => { const k = key(x, y); let v = V.get(k); if (!v) V.set(k, v = { x, y, lines: 0 }); v.lines += line; return v; };
    const have = new Set(); for (const p of P.values()) { if (p.gap) continue; const line = Math.hypot(p.bx - p.ax, p.by - p.ay) > 1e-6 ? 1 : 0; at(p.ax, p.ay, line); if (line) { at(p.bx, p.by, 1); have.add(key(p.ax, p.ay) + '|' + key(p.bx, p.by)); } }
    for (const p of P.values()) if (p.gap) { gaps.push([p.ax, p.ay, p.bx, p.by]); have.add(key(p.ax, p.ay) + '|' + key(p.bx, p.by)); }
    const E = [...V.values()].filter((v) => v.lines <= 1), all = [...V.values()], sq = new Map(); for (const v of all) { const k = Math.floor(v.x / GAP_MOST) + ',' + Math.floor(v.y / GAP_MOST); if (sq.has(k)) sq.get(k).push(v); else sq.set(k, [v]); }
    const about = (x, y) => { const i = Math.floor(x / GAP_MOST), j = Math.floor(y / GAP_MOST), out = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const L = sq.get((i + a) + ',' + (j + b)); if (L) out.push(...L); } return out; };
    for (const u of E) for (const v of about(u.x, u.y)) { if (v === u || v.lines > 1 || !(u.x < v.x || (u.x === v.x && u.y < v.y))) continue; const g = Math.hypot(v.x - u.x, v.y - u.y); if (g > GAP_MOST || have.has(key(u.x, u.y) + '|' + key(v.x, v.y)) || have.has(key(v.x, v.y) + '|' + key(u.x, u.y))) continue;
      const mx = (u.x + v.x) / 2, my = (u.y + v.y) / 2; if (about(mx, my).some((q) => q !== u && q !== v && Math.hypot(q.x - mx, q.y - my) < g / 2 - 0.02)) continue; gaps.push([u.x, u.y, v.x, v.y]); }
    return gaps;
  }

  // ---- the way-finder's maps, one layer for each size of body ----
  const layers = new Map(), stamp = new Int32Array(n * n), first = new Int32Array(n * n); let mark = 0;
  const midX = (c) => (c % n + 0.5) * cell, midY = (c) => (Math.floor(c / n) + 0.5) * cell;
  // m: that body's open squares (1), with m.comp, m.sizes, m.big, made as if there were no fence; D(strict): its map of the way to water, if there is one
  function lay(cls, m, { water: D, wet }) {
    const Y = { cls, m, r: R[cls] + SPARE, base: Uint8Array.from(m), fen: new Uint8Array(n * n), cut: new Uint8Array(n * n), links: new Map(), hot: new Set(), D, wet }; m.fence = Y; layers.set(cls, Y); if (P.size) mend(Y, [...P.values()]); return Y;
  }
  // (is the straight way from (x, y) to the middle of square c over open squares: a square only the fence shuts is judged by the fence itself)
  function overOpen(Y, x, y, c) {
    const X = midX(c), Z = midY(c), l = Math.hypot(X - x, Z - y), k = Math.ceil(l / 0.5); for (let i = 0; i <= k; i++) { const a = Math.floor((x + (X - x) * i / k) / cell), b = Math.floor((y + (Z - y) * i / k) / cell); if (a < 0 || b < 0 || a >= n || b >= n || Y.base[b * n + a] !== 1) return false; }
    return F.sees(Y.r, X, Z, x, y);
  }
  function linksOf(Y) {
    const M = new Map(), add = (a, b, len, pts) => { if (!M.has(a)) M.set(a, []); const L = M.get(a), had = L.find((l) => l.to === b); if (had) { if (had.len > len) { had.len = len; had.steps = len / cell; had.pts = pts; } } else L.push({ to: b, len, steps: len / cell, pts }); };
    for (const [ax, ay, bx, by_] of openings()) {
      const g = Math.hypot(bx - ax, by_ - ay), nx = -(by_ - ay) / g, ny = (bx - ax) / g, mx = (ax + bx) / 2, my = (ay + by_) / 2, h = Y.r + 0.9, f = [mx + nx * h, my + ny * h], q = [mx - nx * h, my - ny * h]; if (g / 2 < Y.r + 0.03 || !F.sees(Y.r, f[0], f[1], q[0], q[1]) || !F.sees(Y.r, q[0], q[1], f[0], f[1])) continue;
      const side = ([px, py], s) => { const i0 = Math.floor(px / cell), j0 = Math.floor(py / cell), k = Math.ceil(LINK_FAR / cell), out = []; for (let j = Math.max(0, j0 - k); j <= Math.min(n - 1, j0 + k); j++) for (let i = Math.max(0, i0 - k); i <= Math.min(n - 1, i0 + k); i++) { const c = j * n + i, d = Math.hypot(midX(c) - px, midY(c) - py); if (Y.m[c] === 1 && d <= LINK_FAR && ((midX(c) - mx) * nx + (midY(c) - my) * ny) * s > 0) out.push([d, c]); }
        out.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const good = []; for (const o of out) { if (good.length >= LINKS) break; if (overOpen(Y, px, py, o[1])) good.push(o); } return good; };
      const A = side(f, 1); if (!A.length) continue; const Z = side(q, -1);
      for (const [da, a] of A) for (const [dz, z] of Z) { const dx = Math.abs(a % n - z % n), dy = Math.abs(Math.floor(a / n) - Math.floor(z / n)), len = Math.max(da + 2 * h + dz, cell * ((dx > dy ? dx + 0.4142 * dy : dy + 0.4142 * dx) + 0.001)); add(a, z, len, [f, q]); add(z, a, len, [q, f]); }
    }
    return M;
  }
  // (the squares near the pieces that changed, looked at again)
  function mend(Y, changed) {
    const look = new Set(), reach = Y.r + 0.5 + cell * 1.5; for (const p of changed) for (let j = Math.max(0, Math.floor((Math.min(p.ay, p.by) - reach) / cell)); j <= Math.min(n - 1, Math.floor((Math.max(p.ay, p.by) + reach) / cell)); j++) for (let i = Math.max(0, Math.floor((Math.min(p.ax, p.bx) - reach) / cell)); i <= Math.min(n - 1, Math.floor((Math.max(p.ax, p.bx) + reach) / cell)); i++) look.add(j * n + i);
    const T = new Set(), touch = (c) => { const i = c % n, j = Math.floor(c / n); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (i + a >= 0 && j + b >= 0 && i + a < n && j + b < n) T.add(c + b * n + a); };
    for (const c of look) {
      const x = midX(c), y = midY(c), k = by(x, y, x, y, reach) ? near.filter((p) => !p.gap) : [], i = c % n, j = Math.floor(c / n); let fen = 0, cut = 0;
      for (const p of k) { const w = Y.r + p.w; if (toLine(x, y, p.ax, p.ay, p.bx - p.ax, p.by - p.ay) < w * w) { fen = 1; break; } }
      if (k.length) for (let d = 0; d < 8; d++) { const a = i + DI[d], b = j + DJ[d]; if (a < 0 || b < 0 || a >= n || b >= n) continue; const q = b * n + a, u = Math.min(c, q), v = Math.max(c, q), ux = midX(u), uy = midY(u), vx = midX(v), vy = midY(v); for (const p of k) { const w = Y.r + p.w; if (apart2(ux, uy, vx, vy, p.ax, p.ay, p.bx, p.by) < w * w) { cut |= 1 << d; break; } } }
      if (fen || cut) Y.hot.add(c); else Y.hot.delete(c); if (fen === Y.fen[c] && cut === Y.cut[c]) continue; Y.fen[c] = fen; Y.cut[c] = cut; Y.m[c] = Y.base[c] === 1 && !fen ? 1 : 0; touch(c);
    }
    const old = Y.links, neu = linksOf(Y), same = (a, b) => a && b && a.length === b.length && a.every((l, i) => l.to === b[i].to && l.len === b[i].len); Y.links = neu; for (const c of new Set([...old.keys(), ...neu.keys()])) if (!same(old.get(c), neu.get(c))) { T.add(c); for (const L of [old.get(c), neu.get(c)]) if (L) for (const l of L) T.add(l.to); }
    if (!T.size) return; const m = Y.m;
    regroup(Y, m, T, 8); let big = 0; for (let k = 1; k < m.sizes.length; k++) if (m.sizes[k] > m.sizes[big]) big = k; m.big = big;
    if (m.ways8 !== undefined) { if (m.kept) m.kept.clear(); m.coarse = null; for (const c of T) m.ways8[c] = step8(Y, c); if (m.ways4) { for (const c of T) m.ways4[c] = step4(Y, c); regroup(Y, m, T, 4); } }
    for (const strict of [false, true]) { const D = Y.D(strict); if (D) shore(Y, D, strict, T); }
  }
  const hot = (Y) => { const T = new Set(); for (const c of Y.hot) { const i = c % n, j = Math.floor(c / n); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (i + a >= 0 && j + b >= 0 && i + a < n && j + b < n) T.add(c + b * n + a); } for (const [c, L] of Y.links) { T.add(c); for (const l of L) T.add(l.to); } return T; };
  // (which of its eight neighbours a square can be left for; and, never between two squares at a corner beside a shut one or round a corner the fence shuts both ways)
  const step8 = (Y, c) => { const i = c % n, j = Math.floor(c / n); let b = 0; for (let d = 0; d < 8; d++) { const a = i + DI[d], e = j + DJ[d]; if (a >= 0 && e >= 0 && a < n && e < n && Y.m[e * n + a] === 1 && !(Y.cut[c] >> d & 1)) b |= 1 << d; } return b; };
  const step4 = (Y, c) => { const b = step8(Y, c), i = c % n, j = Math.floor(c / n); let o = b & 15; for (let d = 4; d < 8; d++) { if (!(b >> d & 1)) continue; const p = j * n + i + DI[d], q = (j + DJ[d]) * n + i; if (Y.m[p] !== 1 || Y.m[q] !== 1) continue; const h = DI[d] === 1 ? 0 : 1, v = DJ[d] === 1 ? 2 : 3; if ((!(Y.cut[c] >> h & 1) && !(Y.cut[p] >> v & 1)) || (!(Y.cut[c] >> v & 1) && !(Y.cut[q] >> h & 1))) o |= 1 << d; } return o; };
  // (made by world.js when first asked for, as if there were no fence: the fence put into them)
  function ways(Y, W) { for (const c of hot(Y)) W[c] = step8(Y, c); return W; }
  function ways4(Y, W) { for (const c of hot(Y)) W[c] = step4(Y, c); return W; }
  const counted = (C) => { let k = 0; for (let c = 0; c < C.length; c++) if (C[c] >= k) k = C[c] + 1; const s = new Array(k).fill(0); for (let c = 0; c < C.length; c++) if (C[c] >= 0) s[C[c]]++; return s; };
  function comp4(Y, C) { Y.m.comp4 = C; regroup(Y, Y.m, hot(Y), 4); return C; }
  function water(Y, D, strict) { shore(Y, D, strict, hot(Y)); return D; }

  // ---- which squares are joined to which, mended from the squares T whose steps changed: a flood from each at once, two that meet become one, until
  // all but one have nothing more to reach. Those are cut off: a number of their own. The one still going is the rest; stretches it joins take its number ----
  function regroup(Y, m, T, ways) {
    const C = ways === 8 ? m.comp : m.comp4, S = ways === 8 ? m.sizes : (Y.sizes4 ||= counted(m.comp4)), dirs = ways, s0 = ++mark, G = [], root = (g) => { while (g.up !== g) g = g.up = g.up.up; return g; }, all = [];
    for (const c of T) { if (m[c] !== 1) { if (C[c] >= 0) { S[C[c]]--; C[c] = -1; } continue; } if (stamp[c] === s0) continue; stamp[c] = s0; const g = { q: [c], h: 0, up: null, id: all.length }; g.up = g; first[c] = g.id; G.push(g); all.push(g); }
    let live = G.slice(); const step = (c, f) => { const i = c % n, j = Math.floor(c / n); for (let d = 0; d < dirs; d++) { const a = i + DI[d], b = j + DJ[d]; if (a < 0 || b < 0 || a >= n || b >= n) continue; const q = b * n + a; if (m[q] === 1 && !(Y.cut[c] >> d & 1)) f(q); } const L = Y.links.get(c); if (L) for (const l of L) if (m[l.to] === 1) f(l.to); };
    for (;;) {
      // (how many separate floods still have somewhere to go)
      const go = new Set(); for (const g of live) if (g.h < g.q.length) go.add(root(g)); if (go.size <= 1) break; live = live.filter((g) => g.h < g.q.length);
      for (const g of live) for (let k = 0; k < 64 && g.h < g.q.length; k++) step(g.q[g.h++], (q) => { if (stamp[q] !== s0) { stamp[q] = s0; first[q] = g.id; g.q.push(q); } else { const a = root(g), b = root(all[first[q]]); if (a !== b) b.up = a; } });
    }
    const sets = new Map(); for (const g of G) { const r = root(g); let s = sets.get(r); if (!s) sets.set(r, s = { G: [], open: false }); s.G.push(g); if (g.h < g.q.length) s.open = true; }
    for (const s of sets.values()) if (!s.open) { let k = 0, one = -2; for (const g of s.G) for (const c of g.q) { k++; one = one === -2 || one === C[c] ? C[c] : -3; } if (one >= 0 && S[one] === k) continue; const id = S.length; S.push(k); for (const g of s.G) for (const c of g.q) { if (C[c] >= 0) S[C[c]]--; C[c] = id; } }
    for (const s of sets.values()) if (s.open) {
      let keep = -1; for (const g of s.G) for (const c of g.q) if (C[c] >= 0 && (keep < 0 || S[C[c]] > S[keep])) keep = C[c]; if (keep < 0) { keep = S.length; S.push(0); }
      const q = []; const give = (c) => { if (C[c] === keep) return; if (C[c] >= 0) S[C[c]]--; C[c] = keep; S[keep]++; q.push(c); }; for (const g of s.G) for (const c of g.q) give(c); while (q.length) step(q.pop(), give);
    }
  }

  // ---- the map of the way to water, mended: every square whose way there went by a step that is gone forgets it, and is given the best there is now ----
  function shore(Y, D, strict, T) {
    const m = Y.m, wet = Y.wet, fr = Math.fround, W = DI.map((_, d) => (d < 4 ? 1 : 1.4142) * cell), H = heap(), side = (c) => m[c] === 1 || wet(c), lost = new Set();
    // (a step from p to its neighbour q, d the way from q back to p)
    const back = (q, d) => { const i = q % n, j = Math.floor(q / n), a = i + DI[d], b = j + DJ[d]; if (a < 0 || b < 0 || a >= n || b >= n || (Y.cut[q] >> d & 1)) return -1; if (strict && d > 3 && !side(j * n + a) && !side(b * n + i)) return -1; return b * n + a; };
    const best = (q) => { let v = NO; if (m[q] !== 1) return v; for (let d = 0; d < 8; d++) { const p = back(q, d); if (p >= 0 && D[p] < NO) { const e = fr(D[p] + W[d]); if (e < v) v = e; } } const L = Y.links.get(q); if (L) for (const l of L) if (D[l.to] < NO) { const e = fr(D[l.to] + l.len); if (e < v) v = e; } return v; };
    for (const c of T) if (D[c] < NO && !wet(c)) H.push(D[c], c);
    const seen = new Set(); while (H.size) { const [k, c] = H.pop(); if (seen.has(c) || D[c] !== k) continue; seen.add(c); if (best(c) <= k) continue; lost.add(c); D[c] = NO;
      for (let d = 0; d < 8; d++) { const i = c % n + DI[d], j = Math.floor(c / n) + DJ[d]; if (i < 0 || j < 0 || i >= n || j >= n) continue; const q = j * n + i; if (D[q] < NO && D[q] > k && !wet(q) && D[q] === fr(k + W[d])) H.push(D[q], q); } const L = Y.links.get(c); if (L) for (const l of L) if (D[l.to] < NO && !wet(l.to) && D[l.to] === fr(k + l.len)) H.push(D[l.to], l.to); }
    for (const S of [lost, T]) for (const c of S) { if (wet(c)) continue; const v = best(c); if (v < D[c]) { D[c] = v; H.push(v, c); } }
    while (H.size) { const [k, c] = H.pop(); if (k > D[c]) continue; const i = c % n, j = Math.floor(c / n);
      for (let d = 0; d < 8; d++) { const a = i + DI[d], b = j + DJ[d]; if (a < 0 || b < 0 || a >= n || b >= n || (Y.cut[c] >> d & 1)) continue; const q = b * n + a; if (m[q] !== 1 || (strict && d > 3 && !side(j * n + a) && !side(b * n + i))) continue; const v = fr(k + W[d]); if (v < D[q]) { D[q] = v; H.push(v, q); } }
      const L = Y.links.get(c); if (L) for (const l of L) { const v = fr(k + l.len); if (m[l.to] === 1 && v < D[l.to]) { D[l.to] = v; H.push(v, l.to); } } }
  }
  return F;
}
function heap() {
  const K = [], V = []; return { get size() { return K.length; },
    push(k, v) { let c = K.length; K.push(k); V.push(v); while (c > 0) { const p = (c - 1) >> 1; if (K[p] <= k) break; K[c] = K[p]; V[c] = V[p]; c = p; } K[c] = k; V[c] = v; },
    pop() { const k0 = K[0], v0 = V[0], k = K.pop(), v = V.pop(), n = K.length; if (n) { let c = 0; for (;;) { let l = 2 * c + 1; if (l >= n) break; if (l + 1 < n && K[l + 1] < K[l]) l++; if (K[l] >= k) break; K[c] = K[l]; V[c] = V[l]; c = l; } K[c] = k; V[c] = v; } return [k0, v0]; } };
}

// ---- a fence put up or taken down in a run (engine.js's message { type: 'fence', put, take }) ----
// put: [id, ax, ay, bx, by, w, gap] in metres from the land's middle, x and z; take: ids. On the lab's own flat land there is no fence.
const read = (w, put) => put.map(([id, ax, az, bx, bz, half, gap]) => ({ id, ax: ax + w.width / 2, ay: az + w.height / 2, bx: bx + w.width / 2, by: bz + w.height / 2, w: half, gap }));
export function changeFence(sim, { put = [], take = [] } = {}) {
  const w = sim.world; if (!w.island || w.obstacles === null || (!put.length && w.fence === null)) return []; const F = w.fenceOn(), P = read(w, put), fresh = F.change(P, take).filter((p) => !p.gap); if (take.length || fresh.length) w.fenceChanged();
  if (fresh.length) for (const a of sim.animals) if (a.alive) clearOf(sim, F, a, fresh);
  return fresh;
}
// (an animal a new piece meets part way through its step stops where it is now, a body it stands in the way of is pushed off it to the side its middle is on, and one whose way led across it looks for another)
function clearOf(sim, F, a, fresh) {
  if (!STOPS.walker(a)) return; const w = sim.world, f = Math.max(0, Math.min(1, (sim.tick - a.last) / Math.max(1, a.next - a.last))) * (a.next - a.last) / 2, x = a.x0 + a.vx * f, y = a.y0 + a.vy * f, near = (p, r) => Math.abs((p.ax + p.bx) / 2 - x) < r && Math.abs((p.ay + p.by) / 2 - y) < r, reach = a.bodyS + a.bodyR + 3;
  if (a.route !== null) { let px = x, py = y; for (let k = a.routeK; k < a.route.length; k++) { const [qx, qy] = a.route[k]; if (fresh.some((p) => crossing(px, py, qx, qy, p.ax, p.ay, p.bx, p.by))) { a.route = null; break; } px = qx; py = qy; } }
  const over = fresh.some((p) => crossing(x, y, a.x, a.y, p.ax, p.ay, p.bx, p.by)), on = fresh.some((p) => near(p, reach + 2)) && F.hits(x, y, a.h, a.bodyS, a.bodyR) > 0; if (!over && !on) return;
  a.x = x; a.y = y; if (on) for (let k = 0; k < 8; k++) { if (!F.push(x, y, a.x, a.y, a.h, a.bodyS, a.bodyR)) break; if (F.crosses(x, y, F.x, F.y) || !w.canWalk(F.x, F.y, a)) break; a.x = F.x; a.y = F.y; }
  stand(sim, a);
}
function stand(sim, a) { const w = sim.world; a.x0 = a.x; a.y0 = a.y; a.v = a.vx = a.vy = 0; a.cell = w.cellAt(a.x, a.y); a.bank = w.bank[a.cell]; a.last = sim.tick; a.next = sim.tick + 1; if (sim.nextDue > a.next) sim.nextDue = a.next; if (a.thinkAt > a.next) a.thinkAt = a.next; }

// A RUN THAT BEGINS WITH A FENCE UP (a saved game): the animals are the run's own and nobody saved where they were, so any that the dice, or a page's first sight
// (firstherd.js), put inside a closed ring is set down outside it, on the nearest free ground that is joined to the rest, as those that begin in a clearing are. -> those moved
export function startFence(sim, put) {
  const w = sim.world; if (!w.island || w.obstacles === null || !put.length) return []; const free = sim.animals.map((a) => w.mainAt(a.x, a.y, a.m)); changeFence(sim, { put }); const F = w.fence, moved = [];
  sim.animals.forEach((a, i) => {
    if (!STOPS.walker(a) || !F.beside(a.x, a.y, 400)) return; if (F.hits(a.x, a.y, a.h, a.bodyS, a.bodyR) === 0 && (!free[i] || w.mainAt(a.x, a.y, a.m))) return;
    const at = w.outside(a.x, a.y, a, (x, y) => F.hits(x, y, a.h, a.bodyS, a.bodyR) === 0 && !moved.some((b) => Math.hypot(b.x - x, b.y - y) < a.bodyS + a.bodyR + b.bodyS + b.bodyR)); if (!at) return; a.x = a.homeX = at[0]; a.y = a.homeY = at[1]; a.route = null; stand(sim, a); moved.push(a); });
  return moved;
}
