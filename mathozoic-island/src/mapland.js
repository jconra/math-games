// WHAT THE ISLAND'S MAP IS MADE OF, in plain sums with no page (tests/map.test.mjs): the land file as two grids the Hologram UI Lab's map can read, how
// much of it is island, and which of the things that stand on it are marked. map.js puts them on the screen.
import { WET } from '../../labs/holo-ui/maplogic.js?v=1';
import { EASE } from '../../labs/dino/clearing.js?v=1';

// THE LAND FILE L (labs/erosion/landfile.js: a height every 3.9 m over 4 km, its kind, the water's level) as grids: `near` every place of it, for the small map;
// `far` one place in four, for the large one, and wet if any of its four is, or a river would be thinner there than a dot of the screen. Heights are of what is seen from
// above: the ground, or the water's own surface. The lab's level round (L.clearing) is in them. `mid`, `reach`: the island's middle, and how far its
// furthest shore is from there. A few thousandths of a second at a time: run it on to its end, it returns { near, far, mid, reach }
const SEA = 0, RIVER = 5, LAKE = 6;
export function* landSteps(L, rows = 64) {
  const n = L.n, half = L.world / 2, C = L.clearing, data = new Float32Array(n * n); let x0 = n, x1 = 0, z0 = n, z1 = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i, kind = L.kind[k]; if (kind === SEA) { data[k] = L.sea + WET; continue; } if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < z0) z0 = j; if (j > z1) z1 = j;
      if ((kind === RIVER || kind === LAKE) && isFinite(L.water[k])) data[k] = L.water[k] + WET; else data[k] = L.height[k];
    }
    if (j % rows === rows - 1) yield;
  }
  if (C) { const r = C.r + EASE, at = (v) => Math.floor((v + half) / L.cell); for (let j = at(C.z - r); j <= at(C.z + r); j++) for (let i = at(C.x - r); i <= at(C.x + r); i++) { const k = j * n + i; if (data[k] < WET / 2) data[k] = C.lower(data[k], (i + 0.5) * L.cell - half, (j + 0.5) * L.cell - half); } }
  const m = n >> 1, few = new Float32Array(m * m), mid = { x: (x0 + x1 + 1) / 2 * L.cell - half, z: (z0 + z1 + 1) / 2 * L.cell - half }; let far = 0;
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < m; i++) { let h = 0, wet = 0; for (const k of [0, 1, n, n + 1]) { const v = data[2 * j * n + 2 * i + k], w = v > WET / 2; if (w) wet = WET; h += w ? v - WET : v; } few[j * m + i] = h / 4 + wet; }
    if (j % rows === rows - 1) yield;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (L.kind[j * n + i] !== SEA) { const x = (i + 0.5) * L.cell - half - mid.x, z = (j + 0.5) * L.cell - half - mid.z, d = x * x + z * z; if (d > far) far = d; }
  return { near: { n, cell: L.cell, data }, far: { n: m, cell: L.cell * 2, data: few }, mid, reach: Math.sqrt(far) };
}

// WHAT IS MARKED on the small map, of what stands near (the island's near(x, z, r)): every tree, the ones you can fell now brighter (kind 8), the rest dim (0):
// thin stems that give no wood, young trees, and the stumps of felled ones. A stump that a young tree already grows from is that tree's mark.
// animals: only if the rules say so (kind 7). -> [{ id, x, z, kind }]
export function marked({ trunks = [], stumps = [], animals = [] }, withAnimals = false) {
  const out = trunks.map((t) => ({ id: t.id, x: t.x, z: t.z, kind: t.wood ? 8 : 0 })), have = new Set(trunks.map((t) => t.id));
  for (const s of stumps) if (!have.has(s.id)) out.push({ id: 'stump ' + s.id, x: s.x, z: s.z, kind: 0 });
  if (withAnimals) for (const a of animals) if (!a.swims && !(a.air > 3)) out.push({ id: 'a' + a.id, x: a.x, z: a.z, kind: 7 }); return out;
}
// THE MARKS AS THEY ARE SHOWN, kept from look to look, so that nothing on the map comes or goes at once: list: [{ id, x, z, kind, on }]. One that is new inside the edge (in(x, z))
// comes up over a moment, one that is gone goes the same way, and one that is another thing now (a tree felled) goes over to it. seen(what was found), then step(dt) each frame
export const FADE = 0.5;                 // seconds
export function makeMarks(list = []) {
  const at = new Map(); let first = true;
  return { list,
    seen(found, within = () => true) {
      const now = new Set(); for (const f of found) { const key = f.id + ':' + f.kind; now.add(key); const q = at.get(key); if (q) { q.want = 1; q.tx = f.x; q.tz = f.z; } else { const m = { ...f, tx: f.x, tz: f.z, want: 1, on: first || !within(f.x, f.z) ? 1 : 0 }; at.set(key, m); list.push(m); } }
      for (const [key, q] of at) if (!now.has(key)) q.want = within(q.x, q.z) ? 0 : -1; first = false;
    },
    step(dt) {
      const k = 1 - Math.exp(-dt * 7); for (let i = list.length; i--;) { const q = list[i]; if (q.kind === 7) { q.x += (q.tx - q.x) * k; q.z += (q.tz - q.z) * k; } if (q.want > 0) q.on = Math.min(1, q.on + dt / FADE); else { q.on = q.want < 0 ? 0 : q.on - dt / FADE; if (q.on <= 0) { at.delete(q.id + ':' + q.kind); list[i] = list[list.length - 1]; list.pop(); } } }
    },
    clear() { at.clear(); list.length = 0; first = true; } };
}
