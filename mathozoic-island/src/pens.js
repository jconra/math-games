// WHO IS SHUT IN, AND THE WAY ROUND: the ground about the lab laid out in half-metre squares, with the fences and the lab's wall as what stops a walker. Plain
// arithmetic, no page (tests/plans.test.mjs).
//   pockets({ walls, gates, lab })   the pieces of ground nobody could walk out of: [{ size (square metres), has(x, z), free(x, z) (someone could stand there) }]. walls, gates: [[a, b], ...], each a piece from post to
//                                    post ([x, z]); a gate is always a way through, open or shut; lab: { x, z, r } or null
//   gateFor(pocket, pieces, near)    which of these pieces lets somebody out of it: the one nearest to `near`, or null. pieces: [{ a, b, ok }]. It must have ground to stand on before and
//                                    behind it: a piece with the lab's wall right behind it is no way out, whatever it is made
//   makeWay({ from, to, walls, gates, shapes, lab, wet })   a way on foot between two places, or null: [{ x, z, gate }], a gate's number where it goes through that gate. shapes: [{ x, z, r,
//                                    heading, half }] (labs/dino/walk.js); wet(x, z): nobody goes there
const CELL = 0.5, HALF = 0.36;           // (a wall is as wide as this each side of its line: just over half a square's corner to corner, so no way leaks through it)
export const GATE_LEAST = 1.2;           // (a piece shorter than this is no gate: a person would not get through)
const off = (a, b, x, z) => { const ex = b[0] - a[0], ez = b[1] - a[1], l = ex * ex + ez * ez, t = l > 1e-9 ? Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / l)) : 0; return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); };
export const long = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
// the two places before and behind a piece, a step from it
export const beside = ([a, b], d = 0.9) => { const l = long([a, b]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; return [[x + nx * d, z + nz * d], [x - nx * d, z - nz * d]]; };

function lay({ pts, walls, lab, more = 2.5, most = 520 }) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; const take = (x, z, r = 0) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); };
  for (const p of pts) take(...p); if (lab) take(lab.x, lab.z, lab.r); x0 -= more; z0 -= more; x1 += more; z1 += more; const w = Math.min(most, Math.ceil((x1 - x0) / CELL)), h = Math.min(most, Math.ceil((z1 - z0) / CELL)), shut = new Uint8Array(w * h);
  const G = { w, h, shut, x: (i) => x0 + (i + 0.5) * CELL, z: (j) => z0 + (j + 0.5) * CELL, at: (x, z) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); return i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i; } };
  // (everything within r of a place: what is there is asked square by square)
  G.stamp = (x, z, r, inIt, v = 1) => { const i0 = Math.max(0, Math.floor((x - r - x0) / CELL)), i1 = Math.min(w - 1, Math.floor((x + r - x0) / CELL)), j0 = Math.max(0, Math.floor((z - r - z0) / CELL)), j1 = Math.min(h - 1, Math.floor((z + r - z0) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inIt(G.x(i), G.z(j))) shut[j * w + i] = v; };
  if (lab) G.stamp(lab.x, lab.z, lab.r + HALF, (x, z) => Math.hypot(x - lab.x, z - lab.z) < lab.r + HALF); for (const [a, b] of walls) G.stamp((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, long([a, b]) / 2 + HALF, (x, z) => off(a, b, x, z) < HALF);
  return G;
}
export function pockets({ walls, gates = [], lab = null }) {
  if (!walls.length) return []; const G = lay({ pts: [...walls, ...gates].flat(), walls: [...walls, ...gates], lab }), { w, h, shut } = G, of = new Int32Array(w * h).fill(-1), list = [], S = [];
  const fill = (from, k) => { let n = 0; S.length = 0; S.push(from); of[from] = k; while (S.length) { const c = S.pop(), i = c % w; n++; for (const d of [i > 0 ? c - 1 : -1, i < w - 1 ? c + 1 : -1, c - w, c + w]) if (d >= 0 && d < w * h && !shut[d] && of[d] < 0) { of[d] = k; S.push(d); } } return n; };
  // (the first square is a corner of the ground laid out, well outside everything)
  for (let c = 0, k = 0; c < w * h; c++) if (!shut[c] && of[c] < 0) { const n = fill(c, k++); list.push(n * CELL * CELL); }
  // (a gate joins the ground on its two sides)
  const joined = list.map((_, k) => k), root = (k) => { while (joined[k] !== k) k = joined[k]; return k; }, ground = ([x, z]) => { const c = G.at(x, z); return c < 0 ? 0 : of[c]; }; for (const g of gates) { const [p, q] = beside(g).map(ground); if (p >= 0 && q >= 0) { const a = root(p), b = root(q); joined[Math.max(a, b)] = Math.min(a, b); } }
  const out = new Map(); list.forEach((size, k) => { const r = root(k); if (r === 0) return; const o = out.get(r) || { size: 0, r }; o.size += size; out.set(r, o); });
  return [...out.values()].filter((o) => o.size >= 2).map((o) => ({ size: o.size, free: (x, z) => ground([x, z]) >= 0, has: (x, z) => { const k = ground([x, z]); return k >= 0 && root(k) === o.r; } }));
}
export function gateFor(pocket, pieces, near) {
  let best = null, least = Infinity; for (const p of pieces) { if (long([p.a, p.b]) < GATE_LEAST) continue; const [s, t] = beside([p.a, p.b]); if (!pocket.free(...s) || !pocket.free(...t)) continue; const i = pocket.has(...s), o = pocket.has(...t); if (i === o) continue; const tight = beside([p.a, p.b], 2.6).some((q) => !pocket.free(...q)), d = (tight ? 12 : 0) + Math.hypot((p.a[0] + p.b[0]) / 2 - near[0], (p.a[1] + p.b[1]) / 2 - near[1]) + (p.ok === false ? 1000 : 0) + (p.built ? 3000 : 0); if (d < least) { least = d; best = p; } }
  return best;
}
export function makeWay({ from, to, walls, gates = [], shapes = [], lab = null, wet = null, room = 0.42 }) {
  const G = lay({ pts: [from, to, ...walls.flat(), ...gates.flat()], walls: [...walls, ...gates], lab, more: 4 }), { w, h, shut } = G;
  for (const s of shapes) { const half = s.half || 0, r = s.r + room, u = [Math.sin(s.heading || 0) * half, Math.cos(s.heading || 0) * half]; G.stamp(s.x, s.z, half + r, (x, z) => off([s.x - u[0], s.z - u[1]], [s.x + u[0], s.z + u[1]], x, z) < r); }
  const free = (c) => c >= 0 && !shut[c], close = ([x, z]) => { let c = G.at(x, z); if (free(c)) return c; let best = -1, least = 9; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const q = G.at(x + i * CELL, z + j * CELL), d = Math.hypot(i, j); if (free(q) && d < least) { least = d; best = q; } } return best; };
  const a = close(from), b = close(to); if (a < 0 || b < 0) return null; const came = new Int32Array(w * h).fill(-2), through = new Int16Array(w * h).fill(-1), far = new Float32Array(w * h).fill(Infinity), links = new Map(), H = [];
  gates.forEach((g, k) => { const [p, q] = beside(g).map((s) => G.at(...s)); if (free(p) && free(q)) { links.set(p, [...(links.get(p) || []), [q, k]]); links.set(q, [...(links.get(q) || []), [p, k]]); } });
  const bx = b % w, bz = (b - bx) / w, left = (c) => { const i = c % w; return Math.hypot(i - bx, (c - i) / w - bz); };
  const push = (c, d) => { let i = H.length; H.push([d, c]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= H.length) break; if (k + 1 < H.length && H[k + 1][0] < H[k][0]) k++; if (H[k][0] >= H[i][0]) break; [H[k], H[i]] = [H[i], H[k]]; i = k; } } return top; };
  far[a] = 0; came[a] = -1; push(a, left(a)); const wets = new Map(), dry = (c) => { if (!wet) return true; let v = wets.get(c); if (v === undefined) wets.set(c, v = !wet(G.x(c % w), G.z((c - c % w) / w))); return v; };
  while (H.length) {
    const [, c] = pop(); if (c === b) break; const i = c % w, j = (c - i) / w, d = far[c], go = (n, more, k = -1) => { if (d + more < far[n] - 1e-6 && (n === b || dry(n))) { far[n] = d + more; came[n] = c; through[n] = k; push(n, d + more + left(n)); } };
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { if ((!x && !y) || i + x < 0 || i + x >= w || j + y < 0 || j + y >= h) continue; const n = (j + y) * w + i + x; if (shut[n] || (x && y && (shut[j * w + i + x] || shut[(j + y) * w + i]))) continue; go(n, x && y ? 1.414 : 1); }
    for (const [n, k] of links.get(c) || []) go(n, 4.5, k);
  }
  if (came[b] === -2) return null; const way = []; for (let c = b; c >= 0; c = came[c]) way.unshift({ x: G.x(c % w), z: G.z((c - c % w) / w), gate: through[c] });
  // (straight where it can be: from each place to the furthest that can be seen from it, but never past a gate)
  const sees = (p, q) => { const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.2); for (let i = 1; i < n; i++) if (!free(G.at(p.x + (q.x - p.x) * i / n, p.z + (q.z - p.z) * i / n))) return false; return true; };
  const out = []; let i = 0; while (i < way.length - 1) { let k = i + 1; if (way[k].gate < 0) while (k + 1 < way.length && way[k + 1].gate < 0 && sees(way[i], way[k + 1])) k++; out.push(way[k]); i = k; }
  if (out.length && out[out.length - 1].gate < 0 && free(G.at(...to))) Object.assign(out[out.length - 1], { x: to[0], z: to[1] }); return out;
}
