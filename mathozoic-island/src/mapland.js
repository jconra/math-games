// WHAT THE ISLAND'S MAP IS MADE OF, in plain sums with no page (tests/map.test.mjs): the land file as two grids the Hologram UI Lab's map can read, how
// much of it is island, and which of the things that stand on it are marked. map.js puts them on the screen.
import { WET } from '../../labs/holo-ui/maplogic.js?v=1';
import { EASE } from '../../labs/dino/clearing.js?v=2';

// THE LAND FILE L (labs/erosion/landfile.js: a height every 3.9 m over 4 km, its kind, the water's level) as grids: `near` every place of it, for the small map;
// `far` one place in four, for the large one, and wet if any of its four is, or a river would be thinner there than a dot of the screen. Heights are of what is seen from
// above: the ground, or the water's own surface. The lab's level round (L.clearing) is in them. `mid`, `reach`: the island's middle, and how far its
// furthest shore is from there. `wide`: what makeBeen, below, goes by: squares of SQUARE metres, how high each is and how many trees stand in it.
// A few thousandths of a second at a time: run it on to its end, it returns { near, far, mid, reach, wide }
export const SQUARE = 20; const SEA = 0, RIVER = 5, LAKE = 6, TALL = 4;          // (SQUARE: metres; TALL: a tree lower than this, metres, hides nothing)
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
  yield; const w = Math.round(L.world / SQUARE), cell = L.world / w, wide = { n: w, cell, high: new Float32Array(w * w), trees: new Uint16Array(w * w) }, T = L.trees || [], sq = (v) => Math.max(0, Math.min(w - 1, Math.floor((v + half) / cell)));
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const v = few[Math.floor((j + 0.5) * m / w) * m + Math.floor((i + 0.5) * m / w)]; wide.high[j * w + i] = v > WET / 2 ? v - WET : v; } yield; for (let i = 0; i < T.length; i += 6) if (T[i + 3] >= TALL) wide.trees[sq(T[i + 1]) * w + sq(T[i])]++;
  return { near: { n, cell: L.cell, data }, far: { n: m, cell: L.cell * 2, data: few }, mid, reach: Math.sqrt(far), wide };
}

// WHERE YOU HAVE BEEN. The game's maker, of the large map (2026-12-26): "C: it fills in as you walk: dark at first, and each place you have been to stays on it". A number a square of the land, 0 (never
// seen) to 255 (known): all of it close round where you stood, less and less out to rules.js map.seen.round, so its edge is soft; from high open ground further, over whatever lies lower and nothing hides.
//   const B = makeBeen(wide, { round, high }, had)     had: what plain() gave another day
//   B.look(x, z, y)     you stand here, y the ground's height: what can be seen from here is known from now on. The light runs out from you to it (step), nothing is there at once
//   B.known(x, z, r)    all of this round, at once (what a save from before there was such a map begins with)
//   B.step(dt)          -> true if anything on it changed: { n, cell, data } is what the map draws by (labs/holo-ui/maplogic.js seenAt)
//   B.plain()           for the save: a line of letters, mostly a few hundred, under 4,000 with the whole island walked
export const RUNS = 40, GROWS = 1.1;          // (how fast the light runs out from you, metres a second; seconds for a square to come up)
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// (four shades a square, equal ones in a row said once: a letter is a shade and how many, 1 to 15; more than that is the shade's own letter and two for how many)
export function pack(want) { let s = '', i = 0, end = want.length; const shade = (k) => Math.round(want[k] / 85); while (end && !shade(end - 1)) end--; while (i < end) { const v = shade(i); let k = 1; while (i + k < end && k < 4095 && shade(i + k) === v) k++; s += k < 16 ? LETTERS[(k - 1) * 4 + v] : LETTERS[60 + v] + LETTERS[k >> 6] + LETTERS[k & 63]; i += k; } return s; }
export function unpack(s, into) { let i = 0; for (let p = 0; p < s.length; p++) { const t = LETTERS.indexOf(s[p]); let k, v; if (t < 0) return false; if (t < 60) { v = t & 3; k = (t >> 2) + 1; } else { const a = LETTERS.indexOf(s[++p]), b = LETTERS.indexOf(s[++p]); if (!(a >= 0 && b >= 0)) return false; v = t - 60; k = a * 64 + b; } if (i + k > into.length) return false; into.fill(v * 85, i, i + k); i += k; } return true; }
export function makeBeen(wide, { round, high = 1 }, had = null) {
  const { n, cell, high: H, trees } = wide, half = n * cell / 2, want = new Uint8Array(n * n), data = new Uint8Array(n * n), now = new Float32Array(n * n), coming = new Map(), sq = (v) => Math.floor((v + half) / cell);
  if (had && had.n === n && typeof had.runs === 'string' && !unpack(had.runs, want)) want.fill(0); data.set(want); now.set(want);
  const each = (x, z, r, f) => { const a = sq(x), b = sq(z), R = Math.ceil(r / cell) + 1; for (let j = Math.max(0, b - R); j <= Math.min(n - 1, b + R); j++) for (let i = Math.max(0, a - R); i <= Math.min(n - 1, a + R); i++) { const px = (i + 0.5) * cell - half, pz = (j + 0.5) * cell - half; f(j * n + i, Math.hypot(px - x, pz - z), px, pz); } }, shows = (d, r) => 1 - ease(0.2, 1, d / r);
  // (is a square in plain sight from a height: nothing between stands over the line from your eyes to the bushes there; a wood stands 8 m over its ground)
  const clear = (x, z, y, px, pz, to, d) => { for (let q = 1, m = Math.floor(d / cell); q < m; q++) { const f = q / m, e = sq(z + (pz - z) * f) * n + sq(x + (px - x) * f); if (H[e] + (trees[e] > 5 ? 8 : 0) > y + 2 + (to + 4 - y) * f) return false; } return true; };
  return {
    n, cell, data, want, get coming() { return coming.size; }, seenOf: (x, z) => want[Math.max(0, Math.min(n - 1, sq(z))) * n + Math.max(0, Math.min(n - 1, sq(x)))] / 255,
    look(x, z, y) {
      const here = trees[Math.max(0, Math.min(n - 1, sq(z))) * n + Math.max(0, Math.min(n - 1, sq(x)))], far = round * (1 + (high - 1) * (1 - ease(1, 5, here)));
      each(x, z, far, (k, d, px, pz) => {
        let v = shows(d, round); if (d < far && far > round) { const r = round + (far - round) * ease(4, 24, y - H[k]); if (r > round && d < r && shows(d, r) * 255 > want[k] && clear(x, z, y, px, pz, H[k], d)) v = Math.max(v, shows(d, r)); }
        v = Math.round(v * 255); if (v > want[k]) { want[k] = v; if (!coming.has(k)) coming.set(k, d / RUNS); }
      });
    },
    known(x, z, r) { each(x, z, r, (k, d) => { const v = Math.round((1 - ease(0.6, 1, d / r)) * 255); if (v > want[k]) { want[k] = data[k] = now[k] = v; coming.delete(k); } }); },
    step(dt) { let did = false; for (const [k, wait] of coming) { if (wait > 0) { coming.set(k, wait - dt); continue; } now[k] = Math.min(want[k], now[k] + 255 * dt / GROWS); const v = Math.round(now[k]); if (v !== data[k]) { data[k] = v; did = true; } if (now[k] >= want[k]) coming.delete(k); } return did; },
    plain: () => ({ n, runs: pack(want) }),
  };
}

// WHAT IS MARKED on the small map, of what stands near (the island's near(x, z, r)): every tree, the ones you can fell now brighter (kind 8), the rest dim (0):
// thin stems that give no wood, young trees, and the stumps of felled ones. A stump that a young tree already grows from is that tree's mark.
// -> [{ id, x, z, kind }]
export function marked({ trunks = [], stumps = [] }) {
  const out = trunks.map((t) => ({ id: t.id, x: t.x, z: t.z, kind: t.wood ? 8 : 0 })), have = new Set(trunks.map((t) => t.id));
  for (const s of stumps) if (!have.has(s.id)) out.push({ id: 'stump ' + s.id, x: s.x, z: s.z, kind: 0 });
  return out;
}
// THE ANIMALS, where something in the game shows them ("It seems like this could be an upgrade you can get", 2026-12-26): what eats plants (kind 7) and what eats meat (9); not those that swim or are in the air
export const beasts = (animals = []) => animals.filter((a) => !a.swims && !(a.air > 3)).map((a) => ({ id: 'a' + a.id, x: a.x, z: a.z, kind: a.meat ? 9 : 7 }));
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
      const k = 1 - Math.exp(-dt * 7); for (let i = list.length; i--;) { const q = list[i]; if (q.kind === 7 || q.kind === 9) { q.x += (q.tx - q.x) * k; q.z += (q.tz - q.z) * k; } if (q.want > 0) q.on = Math.min(1, q.on + dt / FADE); else { q.on = q.want < 0 ? 0 : q.on - dt / FADE; if (q.on <= 0) { at.delete(q.id + ':' + q.kind); list[i] = list[list.length - 1]; list.pop(); } } }
    },
    clear() { at.clear(); list.length = 0; first = true; } };
}
