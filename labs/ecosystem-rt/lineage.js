// NEW SPECIES. The game's maker: "2 groups could drift apart and become new species, especially if we can show it in
// body size, shape and skin color."
// Nothing here pushes groups apart: the river does (few animals ever cross it), small groups drift faster than big
// ones, and each bank's land favours different bodies. Once a year the lab looks at every species for two groups whose
// average genes differ by more than the set gene gap (a slider) AND that are clearly two clumps, not one spread-out
// crowd; when it finds them, the smaller becomes a new species: from then on the two never breed together, the new
// one gets its own name (from what most sets it apart), its own line in the charts and its own branch in the family
// tree. Before that, a female already prefers mates whose genes are near her own.
// The same yearly look records each species' average and spread for every gene (the trait charts draw them).
import { NG, G, geneName } from './traits.js?v=17';
import { SPECIES } from './species.js?v=17';
import { TPY } from './world.js?v=17';

const SAMPLE_MOST = 260;
// what a gene's change is called in a name: [gene, when it is higher, when it is lower]
const WORDS = [['size', 'Big', 'Small'], ['neck', 'Long-necked', 'Short-necked'], ['legs', 'Long-legged', 'Short-legged'], ['tail', 'Long-tailed', 'Short-tailed'], ['head', 'Big-headed', 'Small-headed'],
  ['light', 'Pale', 'Dark'], ['pattern', 'Striped', 'Plain'], ['armour', 'Armoured', 'Thin-skinned'], ['speed', 'Swift', 'Slow'], ['reach', 'Tall', 'Low'], ['nightSight', 'Night', 'Day'],
  ['insulation', 'Shaggy', 'Sleek'], ['fat', 'Fat', 'Lean'], ['attack', 'Fierce', 'Mild'], ['boldness', 'Bold', 'Shy'], ['display', 'Showy', 'Drab'], ['intelligence', 'Clever', 'Simple'], ['herding', 'Herding', 'Lone'], ['defence', 'Protective', 'Careless']];
const HUES = ['Red', 'Rust', 'Orange', 'Gold', 'Yellow', 'Green', 'Green', 'Teal', 'Blue', 'Blue', 'Violet', 'Purple', 'Purple'];
export const hueName = (h) => HUES[Math.max(0, Math.min(12, Math.round(h * 12)))];

const d2 = (a, b) => { let s = 0; for (let i = 0; i < NG; i++) { const d = a[i] - b[i]; s += d * d; } return s; };
// (the animals of one species sorted into the two clumps that fit them best; how far apart the clumps' averages are,
// and how cleanly they separate: the gap between them measured in spreads along the line joining them)
export function twoGroups(M) {
  const step = Math.max(1, Math.floor(M.length / SAMPLE_MOST)), S = []; for (let i = 0; i < M.length; i += step) S.push(M[i].g);
  const n = S.length, mean = new Float64Array(NG); for (const g of S) for (let i = 0; i < NG; i++) mean[i] += g[i] / n;
  let far = 0, best = -1; for (let j = 0; j < n; j++) { const v = d2(S[j], mean); if (v > best) { best = v; far = j; } }
  let far2 = 0; best = -1; for (let j = 0; j < n; j++) { const v = d2(S[j], S[far]); if (v > best) { best = v; far2 = j; } }
  let c0 = Float64Array.from(S[far]), c1 = Float64Array.from(S[far2]); const side = new Uint8Array(n);
  for (let it = 0; it < 10; it++) {
    const s0 = new Float64Array(NG), s1 = new Float64Array(NG); let n0 = 0, n1 = 0;
    for (let j = 0; j < n; j++) { const one = d2(S[j], c1) < d2(S[j], c0); side[j] = one ? 1 : 0; const s = one ? s1 : s0; for (let i = 0; i < NG; i++) s[i] += S[j][i]; if (one) n1++; else n0++; }
    if (!n0 || !n1) return null;
    for (let i = 0; i < NG; i++) { c0[i] = s0[i] / n0; c1[i] = s1[i] / n1; }
  }
  // along the line from one clump's average to the other's: where each animal falls, and each clump's spread
  let len = 0; const ax = new Float64Array(NG); for (let i = 0; i < NG; i++) { ax[i] = c1[i] - c0[i]; len += ax[i] * ax[i]; } len = Math.sqrt(len) || 1e-9;
  let m0 = 0, m1 = 0, q0 = 0, q1 = 0, n0 = 0, n1 = 0;
  const proj = S.map((g) => { let p = 0; for (let i = 0; i < NG; i++) p += (g[i] - c0[i]) * ax[i]; return p / len; });
  for (let j = 0; j < n; j++) { if (side[j]) { m1 += proj[j]; n1++; } else { m0 += proj[j]; n0++; } } m0 /= n0; m1 /= n1;
  for (let j = 0; j < n; j++) { if (side[j]) q1 += (proj[j] - m1) ** 2; else q0 += (proj[j] - m0) ** 2; }
  const sd = Math.sqrt((q0 + q1) / n) || 1e-9;
  return { c0, c1, n0: n0 * step, n1: n1 * step, gap: Math.sqrt(d2(c0, c1) / NG), clean: (m1 - m0) / sd };
}
// (two groups compared: the gene gap between their averages, and how cleanly they separate)
function compare(A, B) {
  const n0 = A.length, n1 = B.length, c0 = new Float64Array(NG), c1 = new Float64Array(NG);
  for (const a of A) for (let i = 0; i < NG; i++) c0[i] += a.g[i] / n0;
  for (const a of B) for (let i = 0; i < NG; i++) c1[i] += a.g[i] / n1;
  let len = 0; const ax = new Float64Array(NG); for (let i = 0; i < NG; i++) { ax[i] = c1[i] - c0[i]; len += ax[i] * ax[i]; } len = Math.sqrt(len) || 1e-9;
  const pr = (a) => { let p = 0; for (let i = 0; i < NG; i++) p += (a.g[i] - c0[i]) * ax[i]; return p / len; };
  let m0 = 0, m1 = 0, q = 0; for (const a of A) m0 += pr(a) / n0; for (const a of B) m1 += pr(a) / n1;
  for (const a of A) q += (pr(a) - m0) ** 2; for (const a of B) q += (pr(a) - m1) ** 2;
  return { c0, c1, n0, n1, gap: Math.sqrt(d2(c0, c1) / NG), clean: (m1 - m0) / (Math.sqrt(q / (n0 + n1)) || 1e-9) };
}
// SHOULD THIS SPECIES BE COUNTED AS TWO? Two groups of at least `minGroup` animals each, whose average genes differ by
// more than the gene gap, that are clearly two clumps, and that something KEEPS APART:
//   the river (the animals of the west bank against those of the east), or
//   distance (two clumps living far from each other), or the time of day (one gone over to the night).
// A big family inside one herd is a clump too, but nothing keeps it apart, so it is never a new species.
export function findSplit(M, gap, minGroup) {
  if (!(gap > 0) || M.length < minGroup * 2) return null;
  const west = M.filter((a) => a.bank === 0), east = M.filter((a) => a.bank === 1);
  if (west.length >= minGroup && east.length >= minGroup) { const r = compare(west, east); if (r.gap > gap && r.clean > 3) return { ...r, why: 'kept apart by the river' }; }
  const r = twoGroups(M); if (!r || r.gap <= gap || r.n0 < minGroup || r.n1 < minGroup || r.clean <= 4.5) return null;
  // where each clump lives, and when it is awake
  let x0 = 0, y0 = 0, x1 = 0, y1 = 0, k0 = 0, k1 = 0;
  for (const a of M) { if (d2(a.g, r.c1) < d2(a.g, r.c0)) { x1 += a.x; y1 += a.y; k1++; } else { x0 += a.x; y0 += a.y; k0++; } }
  if (!k0 || !k1) return null;
  if (Math.hypot(x1 / k1 - x0 / k0, y1 / k1 - y0 / k0) > 600) return { ...r, why: 'living far apart' };
  if (Math.abs((r.c1[G.nightSight] - r.c1[G.daySight]) - (r.c0[G.nightSight] - r.c0[G.daySight])) > 0.3) return { ...r, why: 'one by day, one by night' };
  return null;
}
// (a name for a new species: what most sets it apart from the one it split from)
export function nameFor(base, mine, other, taken) {
  const kind = base.toLowerCase(), marks = WORDS.map(([k, up, down]) => [Math.abs(mine[G[k]] - other[G[k]]), mine[G[k]] > other[G[k]] ? up : down]);
  marks.push([Math.abs(mine[G.hue] - other[G.hue]) * 1.2, hueName(mine[G.hue])]);
  marks.sort((a, b) => b[0] - a[0]);
  for (const [, word] of marks) { const name = word + ' ' + kind; if (!taken.has(name)) return name; }
  for (let k = 2; ; k++) { const name = marks[0][1] + ' ' + kind + ' ' + k; if (!taken.has(name)) return name; }
}

// ---- once a year: every species' average and spread for every gene, then the look for new species ----
export function yearly(sim) {
  const L = sim.lines, by = L.map(() => []);
  for (const a of sim.animals) by[a.lin].push(a);
  if (sim.sea) for (const a of sim.sea.animals) by[a.lin].push(a);   // (round twelve: the sea's animals, for their kinds' genes and any split)
  const count = L.length;
  for (let li = 0; li < count; li++) {
    const ln = L[li], M = by[li]; if (ln.ended >= 0 && !M.length) continue;
    const hit = findSplit(M, sim.S.genetics.splitDistance, sim.S.genetics.minGroup);
    if (hit) {
      // the smaller clump is the new species; every animal (and every nest) goes with the clump it is nearer
      const small = hit.n1 <= hit.n0 ? hit.c1 : hit.c0, big = hit.n1 <= hit.n0 ? hit.c0 : hit.c1;
      const taken = new Set(L.map((l) => l.name)), name = nameFor(SPECIES[ln.k].name, small, big, taken);
      const id = sim.addLine(ln.k, ln.id, name, Float32Array.from(small));
      L[id].why = hit.why; ln.base = Float32Array.from(big); by.push([]);
      const stay = [];
      for (const a of M) { if (d2(a.g, small) < d2(a.g, big)) { a.lin = id; by[id].push(a); } else stay.push(a); }
      for (const nest of sim.nests) if (nest.alive && nest.lin === ln.id && d2(nest.momG, small) < d2(nest.momG, big)) nest.lin = id;
      if (sim.sea) for (const nest of sim.sea.nests) if (nest.alive && nest.lin === ln.id && d2(nest.momG, small) < d2(nest.momG, big)) nest.lin = id;
      by[li] = stay; ln.n = stay.length; L[id].n = by[id].length;
      sim.note('A new species: the ' + name + ' has split from the ' + ln.name + ', ' + hit.why + ' (' + by[id].length + ' animals)');
    }
  }
  for (let li = 0; li < L.length; li++) {
    const M = by[li], n = M.length; if (!n) continue;
    const row = new Float32Array(NG * 2);
    for (const a of M) for (let i = 0; i < NG; i++) row[i] += a.g[i];
    for (let i = 0; i < NG; i++) row[i] /= n;
    for (const a of M) for (let i = 0; i < NG; i++) { const d = a.g[i] - row[i]; row[NG + i] += d * d; }
    for (let i = 0; i < NG; i++) row[NG + i] = Math.sqrt(row[NG + i] / n);
    const t = sim.hist.traits[li]; while (t.rows.length < sim.hist.years - t.from) t.rows.push(t.rows.length ? t.rows[t.rows.length - 1] : row);
    t.rows.push(row);
  }
  sim.hist.years++;
}
export { TPY, geneName };
