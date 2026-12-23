// THE KIT'S SHAPES, LIGHTER (this page only; nothing in pi-nebula/ knows of it). The station kit rounds every box with 108
// or more triangles and every cable with sixteen sides, which is right for a small room looked at closely and too much for
// a whole building on a phone. Import this before anything is built and the kit's own drawing tools (kit/piece.js: slab,
// box, sweep, lathe, cyl, glowSlab) make the same shapes from far fewer triangles:
//   a box     its six faces, one flat strip along each edge and one small triangle at each corner (44 triangles), the light
//             rolling over the edge as it did; a box under 15 cm, or a light strip, is a plain box (12)
//   a round   as many sides as keep it within TOL of the true round, never more than the kit asked for
//   a sweep   the points of its outline and its path that lie within TOL of a straight line between their neighbours left out
import { Piece } from '../../pi-nebula/kit/piece.js';
import { MeshData, put, sweep, lathe, cylinder } from '../../pi-nebula/kit/geo.js';
import { boxData, sides, thinProfile, thinPath, LONGEST } from './shapes.js?v=1';

function leanBox(size, at, o) { const d = boxData(size, at, o), m = new MeshData(); m.p = d.p; m.n = d.n; m.uv = d.uv; m.ix = d.ix; return m.geometry(); }
const K = Piece.prototype, step = (p, o) => ({ r: o.r, skip: o.skip, cell: Math.max(o.cell ?? 0.4, p.coarse ? LONGEST : 0.7) });
K.slab = function (surf, x0, x1, y0, y1, z0, z1, o = {}) { return this.add('solid', leanBox([x1 - x0, y1 - y0, z1 - z0], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], step(this, o)), surf); };
K.box = function (surf, size, at, rot, o = {}) { const g = leanBox(size, [0, 0, 0], step(this, o)); put(g, at, rot || [0, 0, 0]); return this.add('solid', g, surf); };
K.glowSlab = function (name, x0, x1, y0, y1, z0, z1) { return this.add('glow', leanBox([x1 - x0, y1 - y0, z1 - z0], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], { r: 0, cell: 9 }), name); };
K.sweep = function (surf, profile, path, o = {}) { const q = thinProfile(profile), R = Math.max(...profile.pts.map(([x, y]) => Math.hypot(x, y))); return this.add(o.mat || 'solid', sweep(q, thinPath(path, R, !!o.closed), o), surf); };
K.lathe = function (surf, pts, seg, at = [0, 0, 0], rot) { const g = lathe(pts, sides(Math.max(...pts.map((q) => q[0])), seg)); put(g, at, rot || [0, 0, 0]); return this.add('solid', g, surf); };
K.cyl = function (surf, r, h, at, rot, seg = 16) { const g = cylinder(r, h, [0, 0, 0], sides(r, seg)); put(g, at, rot || [0, 0, 0]); return this.add('solid', g, surf); };
