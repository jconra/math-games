// HERDS AS THE RUN LOG SEES THEM (it only watches). The game's maker: "Do herds ever split if they reach certain
// sizes? It seems like it should." Every two days the lab looks at each kind and finds its groups: animals of a kind
// that stand within LINK map units of one another, or of one another's neighbours, are one group. It then follows the
// groups from one look to the next:
//   a SPLIT is a group of at least SPLIT_MOST that two looks later is in two parts of at least PART each (and each
//   part at least a quarter of the old group), and is STILL in two parts at the look after that, so a herd that only
//   strings out and closes up again is not counted;
//   a JOIN is a group that holds at least PART animals from each of two groups that were apart at the last look.
// What it writes down (runlog.js): how many groups of three or more there were, how big they were on average and at
// most, how many split and how big they were when they did, and how many joined.
import { TPD } from './world.js?v=21';

export const LINK = 60, PART = 3, SPLIT_MOST = 6, EVERY = 2 * TPD;
const BUCKET = 64;

// (one look: for each kind, each animal's group, by union of neighbours within LINK)
// (round fourteen: `bySp`, for the labs' herds and packs with "Species keep to their own" on: each species of a kind its own groups.
// The run log keeps counting by kind)
export function groupsNow(sim, bySp = false) {
  const A = sim.animals, n = A.length, parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const w = sim.world, gw = Math.ceil(w.width / BUCKET), gh = Math.ceil(w.height / BUCKET), head = new Int32Array(gw * gh).fill(-1), next = new Int32Array(n);
  for (let i = 0; i < n; i++) { const b = ((A[i].y / BUCKET) | 0) * gw + ((A[i].x / BUCKET) | 0); next[i] = head[b]; head[b] = i; }
  const L2 = LINK * LINK;
  for (let i = 0; i < n; i++) {
    const a = A[i]; if (!a.alive) continue; const bx = (a.x / BUCKET) | 0, by = (a.y / BUCKET) | 0;
    for (let y = Math.max(0, by - 1); y <= Math.min(gh - 1, by + 1); y++) for (let x = Math.max(0, bx - 1); x <= Math.min(gw - 1, bx + 1); x++)
      for (let j = head[y * gw + x]; j >= 0; j = next[j]) {
        if (j <= i) continue; const b = A[j]; if (!b.alive || b.k !== a.k || (bySp && b.form !== a.form)) continue;
        const dx = b.x - a.x, dy = b.y - a.y; if (dx * dx + dy * dy > L2) continue;
        const ri = find(i), rj = find(j); if (ri !== rj) parent[ri] = rj;
      }
  }
  // (each animal's group as a number, and each group's size)
  const id = new Map(), size = new Map();
  for (let i = 0; i < n; i++) { if (!A[i].alive) continue; const r = find(i); id.set(A[i].id, r); size.set(r, (size.get(r) || 0) + 1); }
  return { id, size };
}

export function makeHerdWatch() { return { prev: null, pending: [] }; }

// (every EVERY steps: look, count, and compare with the last look)
export function watchHerds(sim) {
  const H = sim.herdWatch, now = groupsNow(sim), A = sim.animals;
  // the groups of three or more, by kind
  const kindOf = new Map(); for (const a of A) if (a.alive && !kindOf.has(now.id.get(a.id))) kindOf.set(now.id.get(a.id), a.k);
  for (const [g, s] of now.size) { if (s < PART) continue; const Y = sim.tally[kindOf.get(g)]; if (!Y) continue; Y.herdLooks++; Y.herdSizeSum += s; if (s > Y.herdBiggest) Y.herdBiggest = s; }
  for (const Y of sim.tally) Y.looks++;
  // splits begun at the last look that are still apart now
  for (const p of H.pending) {
    // (apart: no group now holds animals from both parts)
    const seen = new Map(); let together = false;
    p.parts.forEach((ids, part) => { for (const aid of ids) { const g = now.id.get(aid); if (g === undefined) continue; if (seen.has(g) && seen.get(g) !== part) together = true; seen.set(g, part); } });
    if (!together) { const Y = sim.tally[p.k]; if (Y) { Y.herdSplits++; Y.herdSplitSize += p.size; } }
  }
  H.pending = [];
  if (H.prev) {
    // each old group's animals, by the group they are in now
    const old = new Map();
    for (const a of A) { if (!a.alive) continue; const g0 = H.prev.id.get(a.id); if (g0 === undefined) continue; if (!old.has(g0)) old.set(g0, { k: a.k, by: new Map() }); const o = old.get(g0), g1 = now.id.get(a.id); if (!o.by.has(g1)) o.by.set(g1, []); o.by.get(g1).push(a.id); }
    for (const [g0, o] of old) {
      const size = H.prev.size.get(g0); if (size < SPLIT_MOST) continue;
      let left = 0; for (const ids of o.by.values()) left += ids.length;
      const parts = [...o.by.values()].filter((ids) => ids.length >= PART && ids.length >= left / 4).sort((p, q) => q.length - p.length);
      if (parts.length >= 2) H.pending.push({ k: o.k, size, parts: [parts[0], parts[1]] });
    }
    // joins: a group now made of PART or more from each of two groups that were apart
    const from = new Map();
    for (const a of A) { if (!a.alive) continue; const g0 = H.prev.id.get(a.id), g1 = now.id.get(a.id); if (g0 === undefined) continue; if (!from.has(g1)) from.set(g1, { k: a.k, by: new Map() }); const f = from.get(g1); f.by.set(g0, (f.by.get(g0) || 0) + 1); }
    for (const f of from.values()) { let big = 0; for (const c of f.by.values()) if (c >= PART) big++; if (big >= 2) { const Y = sim.tally[f.k]; if (Y) Y.herdJoins++; } }
  }
  H.prev = now;
}
