// for the tests of the cut and the notch (gather.test.mjs here, and the game's): a tree that gives wood grown as the island draws it, its bark's outline at any height, and how
// far a place is past it
import { growPlant, woodOf } from '../../flora/lib/grow.js?v=50';
import { treeSupport, onSupport } from '../../flora/lib/support.js?v=46';
import { RECIPE } from '../../flora/lib/recipes.js?v=49';
import { KINDS } from '../jungle.js?v=4';
import { hugFoot } from '../cut.js?v=2';
// (kinds.js, which has the island's kinds, needs three.js: the fig's stems as they are there; the palm and the crowned tree have the library's own)
const FIG = { ...RECIPE.banyan, id: 'fig',
  axes: RECIPE.banyan.axes.filter((a) => a.tag !== 'pillar').map((a) => (a.tag === 'trunk' ? { ...a, len: 5.4, r0: 0.8, r1: 0.62, flare: 1.9, flareH: 2.0, wander: 0.12 } : a.tag === 'limb' && a.keep && a.n === 7 ? { ...a, n: 5, even: false, el: [0.4, 0.95], len: [8, 12.5], rOf: 0.42, strength: 0.05, wander: 0.55 } : a.tag === 'aroot' ? { ...a, n: 2, len: [1.6, 4.5] } : a)) };
export const WOODY = { fig: [FIG, 0.85], crown: [RECIPE.roundCrown, 0.5], palm: [RECIPE.palm, 0.5], ivy: [RECIPE.beech, 0.5, 'ivyClimbing'] };          // (the last with ivy up its trunk and hanging by it, as the island's tallIvy: kinds.js joins the two)
export function plantOf(k, quality = 'potato') {
  const [r, , wears] = WOODY[k], seed = 3 + KINDS.indexOf(k === 'ivy' ? 'tallIvy' : k), p = growPlant(r, { seed, quality, vary: 0 }), support = wears && treeSupport(woodOf(r, { seed }), { limbs: false }), v = wears && hugFoot(p, growPlant(onSupport(RECIPE[wears], support), { seed, quality, vary: 0, support }), support), at = {};
  const both = (a, b) => { const o = new a.constructor(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  for (const [n, f, size] of [['position', 'position', 3], ['normal', 'normal', 3], ['uv', 'uv', 2], ['aWind', 'wind', 4], ['aCard', 'card', 3], ['aFace', 'face', 3], ['aColA', 'colA', 4], ['aColC', 'colC', 4]]) at[n] = { array: v ? both(p[f], v[f]) : p[f], size };
  return { index: v ? Uint32Array.from([...p.index, ...Array.from(v.index, (i) => i + p.position.length / 3)]) : p.index, at };
}
// the bark's outline at a height, as [x, z, x, z] pieces (closed where the bark's two edges do not quite meet)
export function outline({ index, at }, y) {
  const P = at.position.array, W = at.aWind.array, out = [], pts = [], id = (x, z) => { let p = pts.find((p) => Math.hypot(p.x - x, p.z - z) < 4e-4); if (!p) pts.push(p = { x, z, n: 0 }); p.n++; };
  for (let f = 0; f < index.length; f += 3) { const t = [index[f], index[f + 1], index[f + 2]], q = []; if (W[t[0] * 4 + 3] <= 200) continue; for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], ya = P[a * 3 + 1] - y, yb = P[b * 3 + 1] - y; if ((ya >= 0) === (yb >= 0)) continue; const k = ya / (ya - yb); q.push(P[a * 3] + (P[b * 3] - P[a * 3]) * k, P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * k); } if (q.length === 4) { out.push(q); id(q[0], q[1]); id(q[2], q[3]); } }
  const odd = pts.filter((p) => p.n % 2); while (odd.length > 1) { const a = odd.pop(), far = (b) => Math.hypot(b.x - a.x, b.z - a.z), b = odd.splice(odd.reduce((j, o, i) => (far(o) < far(odd[j]) ? i : j), 0), 1)[0]; out.push([a.x, a.z, b.x, b.z]); } return out;
}
// metres outside it (under 0: inside)
export function past(S, x, z) { let n = 0, m = 1e9; for (const [a, b, c, d] of S) { if ((b > z) !== (d > z) && x < a + (c - a) * (z - b) / (d - b)) n++; const u = c - a, v = d - b, l = u * u + v * v, t = l ? Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / l)) : 0; m = Math.min(m, Math.hypot(x - a - u * t, z - b - v * t)); } return n % 2 ? -m : m; }
// the furthest any place on the triangles `list` ([a, b, c] corners of P) is past the bark of `tree`
export function furthest(tree, P, list) {
  const at = new Map(), S = (y) => { const k = Math.round(y * 1e3); if (!at.has(k)) at.set(k, outline(tree, k / 1e3 + 1.7e-5)); return at.get(k); }; let far = -1;
  for (const t of list) for (const c of [[0.98, 0.01, 0.01], [0.01, 0.98, 0.01], [0.01, 0.01, 0.98], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.34, 0.33, 0.33], [0.25, 0.75, 0], [0.75, 0.25, 0], [0, 0.25, 0.75], [0, 0.75, 0.25], [0.75, 0, 0.25], [0.25, 0, 0.75]]) { const p = [0, 1, 2].map((j) => c[0] * P[t[0] * 3 + j] + c[1] * P[t[1] * 3 + j] + c[2] * P[t[2] * 3 + j]); far = Math.max(far, past(S(p[1]), p[0], p[2])); } return far;
}
