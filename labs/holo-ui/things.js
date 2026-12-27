// THE FIRST TOOLS AND THEIR PARTS, made in code as the lab's ten things are (items.js) and joining them: a stick, a vine, a sharp stone
// for the fist, two stone axes. Loading this file is enough: the slots, the bar, the beam and the closed hand (swing.js TOOLS, grip.js CARRY)
// then know them by their ids (recipes.js).
//   PIECES[id] -> the parts of a made thing, in the order of its recipe's units, each a model of its own in the thing's own frame
//   new Assembly(id, { n })  a thing as its parts: every part a wire (or a real, lit thing) that can be filled on its own
//     A.group, A.k = [..]   how far each part has come: 0 wire, 1 there      A.have = [..] is it to hand (a missing one is faint)      A.real[i] = true: the real
//     part is there, so its wire goes
//     A.update(dt, alpha)   A.size: metres (or a panel's pixels) for one of the model's units
//   pieceGeo(id, i)         a part's own geometry at true size in the tool's frame, for a lit mesh (makehands.js)
// THE LOOK. A stick is a dry branch, its bark gone; a vine a green stem with a leaf or two left on it; a stone from the ground is grey, and
// blue-grey where it has been struck. The same three can be seen in what is made of them.
import * as THREE from 'three';
import { Maker, BUILD, HELD, SWAY, T, lash, CELL, ItemView } from './items.js?v=6';
import { TOOLS } from './swing.js?v=3';
import { hisPiece } from './histools.js?v=2';
import { CARRY } from './grip.js?v=7';
import { SHADE } from './inventory.js?v=15';
import { SETS, units } from './recipes.js?v=6';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const rnd = (s) => { let a = s >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
Object.assign(SHADE, { stick: '#7cc8ee', vine: '#63d6d2', handaxe: '#6fa6ee', wedgeaxe: '#93bdf6', vineaxe: '#93bdf6' });

// ── the parts ──
// a branch along y from y0 to y1: r(t) its thickness from the thick end (t 0) to the thin, a little crooked, a twig broken off it
const MIDS = { wedgeaxe: [[0.035, -0.5], [-0.022, -0.22], [0.016, 0.08], [0, 0.47]], vineaxe: [[0.04, -0.5], [-0.026, -0.24], [0.018, 0.06], [0, 0.47]] };
const branch = (m, mid, r, { twig = 0.05, cell = CELL.wood } = {}) => {
  m.tube(mid.map(([x, y]) => V(x, y, 0)), r, 8, cell, { u: 1, v: 3, eu: 2, ev: 2 });
  if (twig != null) { const at = V(-0.012, twig, 0); m.at(T(at.x, at.y, r(0.5) * 0.7, 1.0, 0, 0.35)); m.lathe([[0.013, 0], [0.01, 0.045]], 6, cell, { u: 1, eu: 3 }); m.disc(Array.from({ length: 6 }, (_, i) => V(Math.cos(-i / 6 * TAU) * 0.01, 0.045, Math.sin(-i / 6 * TAU) * 0.01)), V(0, 1, 0), CELL.rings, 1); m.end(); }
};
// a stone with an edge: rows of eight points from its blunt end to its edge along x; each row [x, up, down, half its thickness]; from the
// row `struck` on it has been flaked
const blade = (m, prof, struck, seed, rough = 0.12) => {
  const R = rnd(seed), rows = prof.map(([x, u, d, th], j) => { const end = j === prof.length - 1, q = [[0.35, 1], [1, 0.62], [1, -0.55], [0.4, -1], [-0.4, -1], [-1, -0.55], [-1, 0.62], [-0.35, 1]]; return q.map(([z, y]) => V(x + (end ? -0.05 * y * y : (R() - 0.5) * 0.02), (y > 0 ? u : d) * y * (1 + (R() - 0.5) * rough), th * z * (1 + (R() - 0.5) * rough * 1.6))); });
  const s = Math.max(1, struck); m.skin(rows.slice(0, s + 1), CELL.stone, { flat: true, u: 1, v: 0.5 }); if (s < rows.length - 1) m.skin(rows.slice(s), CELL.flint, { flat: true, u: 1, v: 1 });
  const a = rows[0], c = a.reduce((q, p) => q.add(p), V(0, 0, 0)).divideScalar(8); for (let i = 0; i < 8; i++) m.tri([a[i], c, a[(i + 1) % 8]], [[0.2, 0.2], [0.5, 0.8], [0.8, 0.2]], CELL.stone, [0, 0, 0]);
};
const leaf = (m, x, y, z, ry, rz, l, w) => { m.at(T(x, y, z, 0, ry, rz)); const row = (t, k) => { const c = V(t * l, 0.16 * l * Math.sin(t * 2.6), 0); return [c.clone().add(V(0, 0.15 * k, -k)), c, c.clone().add(V(0, 0.15 * k, k))]; }; m.skin([row(0.02, 0.004), row(0.3, w * 0.8), row(0.55, w), row(0.8, w * 0.6), row(1, 0.003)], CELL.leaf, { loop: false }); m.end(); };
// a vine wound round the handle: n turns at a height, each a little out of line with the last; and one crossed over the head
const coils = (m, y, r, n, seed) => { const pts = [], R = rnd(seed), N = n * 10; for (let i = 0; i <= N; i++) { const a = i / 10 * TAU, k = r * (1.02 + 0.05 * Math.sin(a * 0.7 + seed)); pts.push(V(Math.cos(a) * k, y + (i / N - 0.5) * 0.034 * n + (R() - 0.5) * 0.004, Math.sin(a) * k)); } m.tube(pts, 0.0125, 5, CELL.fibre, { u: 1, v: 3 * n, eu: 5, ev: 1 }); };
const crossed = (m, y, r, th, seed) => { const pts = []; for (let i = 0; i <= 44; i++) { const a = i / 22 * TAU, s = Math.floor(i / 22) % 2 ? -1 : 1, c = Math.cos(a), z = Math.sin(a); pts.push(V(c * r * 1.05, y + s * c * 0.1, z * th * 1.12)); } m.tube(pts, 0.0125, 5, CELL.fibre, { u: 1, v: 8, eu: 5, ev: 1 }); };

const HEAD = [[-0.12, 0.052, 0.05, 0.034], [-0.03, 0.082, 0.076, 0.056], [0.07, 0.1, 0.092, 0.05], [0.16, 0.112, 0.104, 0.028], [0.225, 0.1, 0.096, 0.002]];
const CELT = [[-0.17, 0.028, 0.026, 0.02], [-0.07, 0.05, 0.047, 0.036], [0.05, 0.066, 0.06, 0.042], [0.15, 0.088, 0.08, 0.026], [0.215, 0.09, 0.084, 0.002]];
const FIST = [[-0.36, 0.11, 0.1, 0.1], [-0.25, 0.22, 0.2, 0.17], [-0.08, 0.27, 0.25, 0.17], [0.12, 0.23, 0.21, 0.12], [0.32, 0.14, 0.13, 0.07], [0.5, 0.03, 0.03, 0.012]];
const slim = (th) => (t) => th.thick(t * 0.97 - 0.5), stout = (t) => 0.036 - 0.006 * t;
// (each piece: (m, the tool as it is held, or null: the one in a slot, a little stouter))
const shaft = (y0, y1, seed) => (m, h) => { const r = h ? h.thick() : 0.021; m.tube([V(0, y0, 0), V(0.008 * seed, y0 + (y1 - y0) * 0.35, 0), V(-0.006 * seed, y0 + (y1 - y0) * 0.7, 0.004), V(0, y1, 0)], r, 8, CELL.wood, { v: 3, eu: 4, ev: 4 }); };
export const PIECES = {
  handaxe: [(m) => { m.at(T(0, 0, 0, 0, 0, Math.PI / 2)); blade(m, FIST.slice(0, 4), 1, 5); m.end(); }, (m) => { m.at(T(0, 0, 0, 0, 0, Math.PI / 2)); blade(m, FIST.slice(2), 0, 9); m.end(); }],
  wedgeaxe: [(m) => { m.at(T(0, 0.33, 0)); blade(m, CELT, 2, 3); m.end(); }, (m, h) => branch(m, MIDS.wedgeaxe, (t) => (h ? slim(h)(t) : stout(t)) + 0.026 * Math.exp(-Math.pow((t - 0.86) / 0.11, 2)))],
  vineaxe: [(m) => { m.at(T(0, 0.33, 0)); blade(m, HEAD, 2, 21); m.end(); }, (m, h) => branch(m, MIDS.vineaxe, h ? slim(h) : stout),
    (m) => { crossed(m, 0.33, 0.075, 0.056, 1); leaf(m, 0.05, 0.42, 0.05, 0.6, 0.5, 0.1, 0.026); }, (m, h) => { coils(m, 0.2, h ? 0.034 : 0.043, 3, 2); leaf(m, 0.03, 0.2, 0.03, -0.7, -0.4, 0.11, 0.028); }],
  // (two sticks, the one with the head on it first; a vine binds the head, two the sticks where they meet)
  spear: [(m) => { m.skin([[0.49, 0.022, 0.014], [0.53, 0.056, 0.024], [0.6, 0.047, 0.02], [0.69, 0.026, 0.012], [0.766, 0.002, 0.002]].map(([y, w, d]) => [V(w, y, 0), V(w * 0.35, y, -d), V(-w * 0.35, y, -d), V(-w, y, 0), V(-w * 0.35, y, d), V(w * 0.35, y, d)]), CELL.flint, { flat: true }); }, shaft(-0.083, 0.5, -1), shaft(-0.55, -0.02, 1),
    (m) => coils(m, 0.48, 0.032, 3, 4), (m) => coils(m, 0, 0.032, 2, 5), (m) => coils(m, -0.11, 0.032, 2, 6)],
};
// (set A's axe has the sharp stone for its head: the same head)
const whole = (id) => (m, h) => { for (const f of PIECES[id]) f(m, h); };
const lean = { wedgeaxe: -0.6, vineaxe: -0.6, handaxe: 0.35, spear: -0.72 };
BUILD.stick = (m) => { m.at(T(0, 0, 0, 0, 0, -0.95)); m.tube([V(0.03, -0.56, 0), V(-0.035, -0.2, 0.01), V(0.03, 0.18, -0.01), V(-0.02, 0.56, 0)], (t) => 0.05 - 0.014 * t, 8, CELL.wood, { u: 1, v: 3, eu: 2, ev: 2 }); m.at(T(0.0, 0.1, 0.02, 0.7, 0, -0.75)); m.lathe([[0.026, 0], [0.018, 0.15]], 6, CELL.wood, { eu: 3 }); m.disc(Array.from({ length: 6 }, (_, i) => V(Math.cos(-i / 6 * TAU) * 0.018, 0.15, Math.sin(-i / 6 * TAU) * 0.018)), V(0, 1, 0), CELL.rings, 1); m.end(); m.end(); };
BUILD.vine = (m) => {
  // (a length of vine lying in loose turns, its two ends free, leaves on it)
  const pts = []; for (let i = 0; i <= 52; i++) { const a = i / 20 * TAU, k = 0.34 + 0.05 * Math.sin(a * 1.4 + 1) - 0.0015 * i; pts.push(V(Math.cos(a) * k, -0.05 + 0.0022 * i + 0.03 * Math.sin(a * 2.2), Math.sin(a) * k)); } const e = pts[52]; pts.push(V(e.x * 1.3, e.y + 0.02, e.z + 0.14), V(e.x * 1.75, e.y - 0.02, e.z + 0.2));
  m.at(T(0, 0, 0, 0.45, 0, 0.1)); m.tube(pts, 0.026, 6, CELL.fibre, { u: 1, v: 24, eu: 3, ev: 3 }); [[0.36, 0.04, 0.06, 0.5, 0.5], [-0.3, 0.05, 0.2, 2.4, 0.4], [-0.12, 0.06, -0.33, 4.2, 0.5], [0.24, 0.07, -0.22, 5.2, 0.35], [-0.34, 0.06, -0.06, 3.3, 0.6]].forEach(([x, y, z, ry, rz]) => leaf(m, x, y, z, -ry, rz, 0.24, 0.075)); m.end();
};
for (const id of ['handaxe', 'wedgeaxe', 'vineaxe']) BUILD[id] = (m) => { m.at(T(0, 0, 0, 0, 0, lean[id])); whole(id)(m, null); m.end(); };
// each part by itself, upright, in the thing's own frame: 'vineaxe/2'
for (const id in PIECES) PIECES[id].forEach((f, i) => { BUILD[id + '/' + i] = (m) => f(m, null); });

// ── in the hand ── (swing.js says what each number is)
const at = (y) => 0.0265 - 0.0035 * Math.max(0, Math.min(1, (y + 0.5) / 0.97));
Object.assign(TOOLS, {
  wedgeaxe: { k: 0.68, mid: MIDS.wedgeaxe, edge: [0.21, 0.33], back: -0.17, high: 0.085, low: -0.41, carry: 0.1, thick: at },
  vineaxe: { k: 0.7, mid: MIDS.vineaxe, edge: [0.22, 0.33], back: -0.12, high: 0.085, low: -0.41, carry: 0.1, thick: at },
  // (the sharp stone lies in the fist by its blunt end, its point out past the thumb)
  handaxe: { k: 0.2, mid: [[0, -0.4], [0, -0.2], [0, 0.1], [0, 0.5]], edge: [0, 0.5], back: -0.36, high: 0, low: -0.2, carry: -0.13, thick: () => 0.16 },
});
Object.assign(CARRY, { wedgeaxe: CARRY.axe, vineaxe: CARRY.axe, handaxe: { upper: [13, 0], lower: [13, 12] } });
for (const id of ['handaxe', 'wedgeaxe', 'vineaxe']) { HELD[id] = (m) => whole(id)(m, TOOLS[id]); SWAY.add(id); } SWAY.add('stick');
const geos = {};
// (a part as a real thing, metres, where it sits in the tool: the tool's own middle line at x 0)
// (the game's maker's own where he made one and it has come: histools.js)
export function pieceGeo(id, i) { const his = hisPiece(id, i); if (his) return his; const key = id + '/' + i; if (geos[key]) return geos[key]; const m = new Maker(), k = TOOLS[id].k; PIECES[id][i](m, TOOLS[id]); const g = m.build(1), s = g.userData.scale * k, c = g.userData.mid; g.scale(s, s, s); g.translate(c.x * k, c.y * k, c.z * k); return (geos[key] = g); }

// ── A THING AS ITS PARTS ── each in the thing's own frame, turned and filled together
class Piece extends ItemView {
  update(dt, alpha) { this.group.visible = alpha > 0.01; this.u.uAlpha.value = alpha; this.u.uDim.value = this.dim; this.u.uFront.value = this.k; this.solid.visible = this.k > 0; this.group.scale.setScalar(Math.max(1e-4, this.size)); }
}
export class Assembly {
  constructor(id, { order = 24, depth = true, n = 99 } = {}) {
    this.id = id; this.group = new THREE.Group(); this.spin = new THREE.Group(); this.group.add(this.spin); this.size = 1; this.dim = 1; this.t = 0; this.pieces = PIECES[id].slice(0, n).map((_, i) => { const p = new Piece(id + '/' + i, { order: order + i * 2, depth }); this.spin.add(p.group); return p; });
    this.k = this.pieces.map(() => 0); this.want = this.pieces.map(() => 0); this.have = this.pieces.map(() => true); this.real = this.pieces.map(() => false); this.seen = this.pieces.map(() => 1); this.flash = this.pieces.map(() => 0); this.spin.rotation.z = 0;
  }
  // a part comes: the wave of texture goes over it
  fill(i, on = true) { this.want[i] = on ? 1 : 0; if (on) this.flash[i] = 1; }
  clear() { this.k.fill(0); this.want.fill(0); this.flash.fill(0); this.real.fill(false); this.seen.fill(1); }
  get done() { return this.k.every((k) => k >= 1); }
  update(dt, alpha = 1) {
    this.t += dt; this.group.scale.setScalar(this.size); this.pieces.forEach((p, i) => { const g = p.solid.geometry.userData; p.size = g.scale; p.group.position.set(g.mid.x, g.mid.y, g.mid.z); this.k[i] += Math.max(-dt / 0.3, Math.min(dt / 0.55, this.want[i] - this.k[i])); this.flash[i] = Math.max(0, this.flash[i] - dt / 0.7); const k = this.k[i]; p.k = k * k * (3 - 2 * k);
      // (a part that is missing is faint and comes and goes slowly; one asked for is brighter)
      p.dim = this.dim * (this.have[i] ? 1.15 + 1.3 * this.flash[i] : 0.3 + 0.16 * Math.sin(this.t * 3.2)); this.seen[i] = Math.max(0, Math.min(1, this.seen[i] + (this.real[i] ? -dt / 0.35 : dt / 0.35))); p.update(dt, alpha * this.seen[i]); });
  }
  dispose() { for (const p of this.pieces) p.dispose(); }
}
// (every part of a recipe has its piece, in the order of the recipe's units)
export const matched = () => Object.values(SETS).every((S) => Object.entries(S.of).every(([id, R]) => PIECES[id].length >= units(R).length || !console.error('things.js: ' + id + ' has ' + PIECES[id].length + ' pieces for ' + units(R).length + ' parts')));
