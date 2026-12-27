// WHICH ONE THEY TAKE, AND WHERE THEY STAND TO WATCH: the choices of your partner's jobs (jobs.js), plain arithmetic with no page (tests/orders.test.mjs).
//   choose(things, { from, home, far, bad, animals, room, keep, base, ok })    the nearest that may be taken, or null: { id, x, z, r }. home: where the work is; far: metres from it at most; bad: ids given up; animals: none
//                                                                              within `room` of it; keep: so many of them, the nearest to `base`, are left alone; ok(t): anything else asked of it
//   watchSpots({ lab, out, gates, height, free, from, to })                    [[x, z, the way they face], ...] the best first: beside a gate that stands, inside; else the highest ground round the lab
//   loadOf(id, R), tripsFor(want, load)
const len = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export function choose(things, { from, home, far = 60, bad = new Set(), animals = [], room = 3.5, keep = 0, base = home, ok = () => true }) {
  const left = keep ? new Set([...things].sort((a, b) => len(a.x, a.z, ...base) - len(b.x, b.z, ...base)).slice(0, keep).map((t) => t.id)) : null;
  // (near them first, and of two as near the one nearer home: the way back is walked with a load)
  const L = things.filter((t) => !bad.has(t.id) && !left?.has(t.id) && len(t.x, t.z, ...home) <= far).map((t) => [len(t.x, t.z, ...from) + 0.35 * len(t.x, t.z, ...home), t]).sort((a, b) => a[0] - b[0]);
  for (const [, t] of L) if (!animals.some((a) => len(a.x, a.z, t.x, t.z) < room + (a.half || 0) + (a.wide || 0) / 2) && ok(t)) return t; return null;
}
export function watchSpots({ lab, out, gates = [], height, free, from = 14.5, to = 24 }) {
  const L = []; for (const g of gates) { const mx = (g.a[0] + g.b[0]) / 2, mz = (g.a[1] + g.b[1]) / 2, l = len(...g.a, ...g.b) || 1, ux = (g.b[0] - g.a[0]) / l, uz = (g.b[1] - g.a[1]) / l, s = (lab.x - mx) * -uz + (lab.z - mz) * ux >= 0 ? 1 : -1, nx = -uz * s, nz = ux * s; for (const k of [1, -1]) { const x = mx + nx * 1.5 + ux * k * (l / 2 + 0.7), z = mz + nz * 1.5 + uz * k * (l / 2 + 0.7); if (free(x, z)) { L.push([x, z, Math.atan2(-nx, -nz)]); break; } } }
  // (more than one gate: the one nearest the door's way)
  const door = [lab.x + out[0] * from, lab.z + out[1] * from]; L.sort((a, b) => len(a[0], a[1], ...door) - len(b[0], b[1], ...door));
  const H = []; for (let k = 0; k < 28; k++) for (const r of [from, (from + to) / 2, to]) { const a = k / 28 * 6.2832, x = lab.x + Math.sin(a) * r, z = lab.z + Math.cos(a) * r; if (free(x, z)) H.push([height(x, z) - 0.05 * len(x, z, ...door), x, z, a]); }
  H.sort((a, b) => b[0] - a[0]); return [...L, ...H.slice(0, 6).map(([, x, z, a]) => [x, z, a])];
}
export const tripsFor = (want, load) => Math.ceil(want / load);
