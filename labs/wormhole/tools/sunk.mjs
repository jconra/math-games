// WHAT IS SUNK INTO WHAT, asked of the drawn shapes themselves, in the page (tools/remake.mjs check): a ceiling lamp that something
// covers or crosses, and a thing hung on a wall or a slant whose body goes into it. (tests/lamps.test.mjs asks the same of the
// plan's plain numbers, with no page.) sunk({ rooms, expand, builtPiece, placeMatrix, onWall (is this piece drawn from the wall's
// face: how far in that is), isHung, grid }): { lamps, hung }, in words,
// a line a fault: which, by what, how deep in metres.
// (a pipe or a conduit goes through its wall, brackets and a ladder are let into theirs, the lobby's name is a panel over the wall)
const THROUGH = new Set(['breaker', 'jbox', 'labCollar', 'labGland', 'hallBrace', 'hallLadder', 'hallHatch', 'lobbyName']);
const SHELL = new Set(['wall', 'labWall1', 'trim', 'labTrim1', 'rib', 'corner', 'filler', 'beam', 'ceiling', 'ceilbig', 'labCeiling', 'labCeilbig', 'labWindow', 'hallWindow', 'lobbyGlass']);
export const CLEAR = 0.06, UNDER = 0.35, DEEP = 0.035, LOST = 0.021;     // round a lamp's frame, under its face, and how far a thing's back may be let into its wall (a dark panel has a lip 2 cm proud), and any of its front
// a part's corners where it stands, its faces, and points all over it, `step` apart
function shape(geo, e, step = 0.03) {
  const p = geo.attributes.position.array, ix = geo.index.array, V = [], F = [], P = [], lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
  for (let i = 0; i < p.length; i += 3) { const [x, y, z] = [p[i], p[i + 1], p[i + 2]], q = [0, 1, 2].map((k) => e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]); V.push(q); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); } }
  for (let i = 0; i < ix.length; i += 3) F.push([V[ix[i]], V[ix[i + 1]], V[ix[i + 2]]]);
  return { V, F, P, lo, hi, step };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], meets = (a, b, m = 0) => [0, 1, 2].every((k) => a.lo[k] < b.hi[k] + m && b.lo[k] < a.hi[k] + m);
function points(s, box, face) {                                  // (those within a box: a wall is large and a lamp is small)
  const out = []; for (const [a, b, c] of s.F) {
    if ([0, 1, 2].some((k) => Math.max(a[k], b[k], c[k]) < box.lo[k] || Math.min(a[k], b[k], c[k]) > box.hi[k])) continue;
    const u = sub(b, a), v = sub(c, a); if (face) { const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (dot(w, face) < 0.35 * Math.hypot(...w)) continue; }
    const n = Math.min(400, Math.max(1, Math.ceil(Math.sqrt(Math.max(dot(u, u), dot(v, v), dot(sub(c, b), sub(c, b)))) / s.step)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const q = [0, 1, 2].map((k) => a[k] + u[k] * i / n + v[k] * j / n); if (q.every((t, k) => t > box.lo[k] && t < box.hi[k])) out.push(q); }
  } return out;
}
// a part with no hollow in its outline (a slab, a tipped box), as planes; null for any other. A face it was drawn without is made up
// from its own box, so an open back still counts as one
function solidOf(s) {
  if (s.planes !== undefined) return s.planes; const N = []; for (const [a, b, c] of s.F) { const u = sub(b, a), v = sub(c, a), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-9) continue; const m = n.map((t) => t / l), d = dot(m, a); if (!N.some((q) => dot(q.m, m) > 0.9999 && Math.abs(q.d - d) < 1e-4)) N.push({ m, d }); if (N.length > 60) return s.planes = null; }
  if (N.some(({ m, d }) => s.V.some((q) => dot(m, q) > d + 0.002))) return s.planes = null;
  // (one it was drawn without: the areas of a closed shape's faces cancel out, and what is left over says which way the open one looks)
  const open = [0, 0, 0]; let all = 0; for (const [a, b, c] of s.F) { const u = sub(b, a), v = sub(c, a), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; all += Math.hypot(...n); n.forEach((t, k) => { open[k] -= t; }); }
  const l = Math.hypot(...open); if (l > all * 0.02) { const m = open.map((t) => t / l); N.push({ m, d: Math.max(...s.V.map((q) => dot(m, q))) }); }
  for (let k = 0; k < 3; k++) for (const w of [1, -1]) { const m = [0, 0, 0]; m[k] = w; N.push({ m, d: w > 0 ? s.hi[k] : -s.lo[k] }); } return s.planes = N;
}
const depth = (planes, q) => Math.min(...planes.map(({ m, d }) => d - dot(m, q)));
export function sunk({ rooms, expand, builtPiece, placeMatrix, onWall, isHung, grid }) {
  const all = []; for (const r of rooms) { if (['roof', 'top', 'under', 'skin'].includes(r.id)) continue; for (const pl of expand(r.pieces)) { const b = builtPiece(pl.piece, pl.variant, true), o = pl.off || [0, 0, 0], e = placeMatrix({ ...pl, off: [o[0], o[1], o[2] + onWall(pl)] }, undefined, grid).elements; const parts = [...b.parts, ...(b.leaves || []).flatMap((l) => l.parts || [])].filter((q) => q.geo?.index).map((q) => Object.assign(shape(q.geo, e), { mat: q.mat })); if (!parts.length) continue; const lo = [0, 1, 2].map((k) => Math.min(...parts.map((q) => q.lo[k]))), hi = [0, 1, 2].map((k) => Math.max(...parts.map((q) => q.hi[k]))); all.push({ pl, room: r.id, parts, lo, hi, name: `${pl.piece} ${pl.variant || ''} at ${pl.cell}${pl.deck ? ' up' : ''}` }); } }
  const lamps = [], hung = []; let nLamps = 0, nHung = 0;
  for (const c of all) if (/^(lab)?[cC]eil/.test(c.pl.piece) && /^light/.test(c.pl.variant)) {
    nLamps++; const g = c.parts.filter((q) => q.mat === 'glow'), top = c.hi[1] > 5 ? 7 : 3, rim = top > 5 ? 0.08 : 0.045, lo = [0, 1, 2].map((k) => Math.min(...g.map((q) => q.lo[k]))), hi = [0, 1, 2].map((k) => Math.max(...g.map((q) => q.hi[k]))), m = rim + CLEAR, box = { lo: [lo[0] - m, top - UNDER, lo[2] - m], hi: [hi[0] + m, top - 0.003, hi[2] + m] };
    for (const o of all) if (o !== c && meets(o, box)) { let n = 0, into = 0; for (const q of o.parts) if (meets(q, box)) for (const t of points(q, box)) { n++; into = Math.max(into, Math.min(t[0] - box.lo[0], box.hi[0] - t[0], t[2] - box.lo[2], box.hi[2] - t[2])); } if (n) lamps.push(`${c.room}: the lamp ${c.name} has ${o.name} ${into.toFixed(2)} m in over its margin`); }
  }
  for (const h of all) if (isHung(h.pl) && !THROUGH.has(h.pl.piece)) { nHung++; for (const o of all) if (o !== h && (SHELL.has(o.pl.piece) || isHung(o.pl)) && meets(o, h)) {
    // (deep: how far any of it goes in; lost: how far a face of it that looks into the room does, so that a person sees it missing)
    const t = (h.pl.turn || 0) * Math.PI / 2, out = [Math.sin(t), 0, Math.cos(t)]; let deep = 0, lost = 0; for (const a of h.parts) for (const b of o.parts) if (meets(a, b)) {
      const K = solidOf(b); if (K) { for (const q of points(a, b)) deep = Math.max(deep, depth(K, q)); for (const q of points(a, b, out)) lost = Math.max(lost, depth(K, q)); } const H = solidOf(a); if (H) for (const q of points(b, a)) deep = Math.max(deep, depth(H, q)); }
    if (deep > DEEP || lost > LOST) hung.push(`${h.room}: ${h.name} is ${deep.toFixed(3)} m into ${o.name}${lost > 0.004 ? `, its front ${lost.toFixed(3)}` : ''}`);
  } }
  return { lamps, hung, nLamps, nHung };
}
