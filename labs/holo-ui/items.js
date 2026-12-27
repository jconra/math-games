// THE THINGS: each a small solid model made in code (no pictures of things anywhere). At rest it is a blue wireframe turning
// slowly in its slot; under the pointer it gains its real texture (the game's maker: "wireframe that get a flash of texture
// or something as a wave over them or maybe they spin around when you hover over").
//   Under the pointer it spins round once while a wave of texture passes over it, and comes to rest textured (his pick
//   of the three looks tried, 2026-12-24).
//   const v = new ItemView('axe')   v.group, v.size (its width in the group's units), v.hot, v.update(dt, alpha)
//   modelOf(id) -> its geometry, about 1 across (position, normal, uv, aCell which picture, aBary its lines); atlas() the
//   one sheet of pictures they all wear; solidMaterial() the same for a lit thing lying in the world.
// Only the lines a person would draw are in the wireframe: a flat face's cut into two triangles leaves its middle line out.
import * as THREE from 'three';
import { on } from './dials.js?v=2';
import { TOOLS } from './swing.js?v=3';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const rnd = (s) => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const CELL = { bark: 0, rings: 1, handle: 2, stone: 3, flint: 4, steel: 5, fibre: 6, berry: 7, leaf: 8, hide: 9, leather: 10, rope: 11, ore: 12, rust: 13, cord: 14, wood: 15,
  // (what the island's ore, machines and guns are made of: copper as metal and as green ore, sulfur, a solar cell, fire, the lab's white and its black, brass)
  copper: 16, green: 17, sulfur: 18, panel: 19, ember: 20, white: 21, dark: 22, brass: 23, his: 24 };
// (the sheet is four pictures wide and six high. `his` and over: not one of them but the game's maker's own sheet for his tools, histools.js, its uv as he made it)
export const HIS_SHEET = { value: null };

// ── building ──
class Maker {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.b = []; this.M = new THREE.Matrix4(); this.stack = []; }
  at(m) { this.stack.push(this.M.clone()); this.M.multiply(m); return this; } end() { this.M.copy(this.stack.pop()); return this; }
  // a triangle; no: which of its sides (opposite corner 0, 1, 2) are left out of the wireframe
  tri(P, U, cell, no = [0, 0, 0], N = null) {
    const q = P.map((v) => v.clone().applyMatrix4(this.M)), f = N ? null : q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize(), nm = N && new THREE.Matrix3().getNormalMatrix(this.M);
    for (let i = 0; i < 3; i++) { const n = N ? N[i].clone().applyMatrix3(nm).normalize() : f; this.p.push(q[i].x, q[i].y, q[i].z); this.n.push(n.x, n.y, n.z); this.uv.push(...U[i]); this.c.push(cell); for (let k = 0; k < 3; k++) this.b.push(no[k] ? 1 : k === i ? 1 : 0); }
  }
  quad(a, b, c, d, cell, U = [[0, 0], [1, 0], [1, 1], [0, 1]], N = null, no = [0, 0, 0, 0]) {          // (no: its sides ab, bc, cd, da)
    this.tri([a, b, c], [U[0], U[1], U[2]], cell, [no[1], 1, no[0]], N && [N[0], N[1], N[2]]); this.tri([a, c, d], [U[0], U[2], U[3]], cell, [no[2], no[3], 1], N && [N[0], N[2], N[3]]);
  }
  // a skin through rings of points: rows of the same count, each closed round (loop) or not (eu, ev: only every so many
  // of its long lines and of its rings are in the wireframe)
  skin(rows, cell, { loop = true, u = 1, v = 1, flat = false, eu = 1, ev = 1 } = {}) {
    const R = rows.length, C = rows[0].length, K = loop ? C : C - 1, nor = rows.map((r, j) => r.map((_, i) => { const a = rows[Math.max(0, j - 1)][i], b = rows[Math.min(R - 1, j + 1)][i], l = r[loop ? (i + C - 1) % C : Math.max(0, i - 1)], k = r[loop ? (i + 1) % C : Math.min(C - 1, i + 1)]; const n = k.clone().sub(l).cross(b.clone().sub(a)); return n.lengthSq() < 1e-12 ? V(0, 1, 0) : n.normalize(); }));
    for (let j = 0; j + 1 < R; j++) for (let i = 0; i < K; i++) { const k = (i + 1) % C; this.quad(rows[j][i], rows[j][k], rows[j + 1][k], rows[j + 1][i], cell, [[i / K * u, j / (R - 1) * v], [(i + 1) / K * u, j / (R - 1) * v], [(i + 1) / K * u, (j + 1) / (R - 1) * v], [i / K * u, (j + 1) / (R - 1) * v]], flat ? null : [nor[j][i], nor[j][k], nor[j + 1][k], nor[j + 1][i]], [j % ev, k % eu, (j + 1) % ev && j + 2 < R, i % eu].map((q) => (q ? 1 : 0))); }
  }
  // turned on a lathe round y: profile [[r, y], ...]; squash: how flat in z; warp(angle, y) -> radius times
  lathe(profile, seg, cell, { squash = 1, warp = () => 1, u = 2, v = 1, flat = false, eu = 1, ev = 1 } = {}) { this.skin(profile.map(([r, y]) => Array.from({ length: seg }, (_, i) => { const a = -i / seg * TAU, k = r * warp(a, y); return V(Math.cos(a) * k, y, Math.sin(a) * k * squash); })), cell, { u, v, flat, eu, ev }); }
  // a cap of rings across the end of a round thing
  disc(ring, up, cell, rings = 2) {
    const m = ring.reduce((a, p) => a.add(p), V(0, 0, 0)).divideScalar(ring.length), n = ring.length, N = [up, up, up, up];
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], f = (p, k) => p.clone().lerp(m, k / rings), w = (q, k) => { const t = q / n * TAU, r = 0.48 * (1 - k / rings); return [0.5 + Math.cos(t) * r, 0.5 + Math.sin(t) * r]; };
      const q = [f(a, j), f(b, j), f(b, j + 1), f(a, j + 1)], U = [w(i, j), w(i + 1, j), w(i + 1, j + 1), w(i, j + 1)]; const back = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).dot(up) < 0; if (back) { q.reverse(); U.reverse(); }
      if (j === rings - 1) { const T = back ? [q[2], q[3], m] : [q[0], q[1], m], W = back ? [U[2], U[3], [0.5, 0.5]] : [U[0], U[1], [0.5, 0.5]]; this.tri(T, W, cell, [1, 1, 0].map((v, k) => (k === 2 ? 0 : 1)), [up, up, up]); } else this.quad(...q, cell, U, N, [0, 1, 1, 1]); }
  }
  // a tube along points
  tube(pts, r, seg, cell, { u = 1, v = null, caps = true, eu = 1, ev = 1 } = {}) {
    const curve = new THREE.CatmullRomCurve3(pts), n = Math.max(2, pts.length * (pts.length < 4 ? 2 : 1)), rad = typeof r === 'function' ? r : () => r, T = [], fr = curve.computeFrenetFrames(n), L = curve.getLength();
    const rows = Array.from({ length: n + 1 }, (_, j) => { const c = curve.getPointAt(j / n), R = rad(j / n); T.push(c); return Array.from({ length: seg }, (_, i) => { const a = i / seg * TAU; return c.clone().addScaledVector(fr.normals[j], Math.cos(a) * R).addScaledVector(fr.binormals[j], Math.sin(a) * R); }); });
    this.skin(rows, cell, { u, v: v ?? Math.max(1, L * 4), eu, ev }); if (caps) { this.disc(rows[0], fr.tangents[0].clone().negate(), cell, 1); this.disc(rows[n], fr.tangents[n], cell, 1); }
  }
  // a faceted lump: a ball of flat faces pushed in and out
  lump(r, detail, cell, seed, rough = 0.2, sq = [1, 1, 1]) {
    const g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position, seen = new Map(), R = rnd(seed);
    const f = (i) => { const v = V().fromBufferAttribute(a, i), k = v.toArray().map((q) => q.toFixed(3)).join(); if (!seen.has(k)) seen.set(k, 1 + (R() - 0.5) * 2 * rough); return v.multiplyScalar(r * seen.get(k)).multiply(V(...sq)); };
    for (let i = 0; i < a.count; i += 3) this.tri([f(i), f(i + 1), f(i + 2)], [[0.1, 0.1], [0.9, 0.15], [0.5, 0.9]], cell);
  }
  build(size = 1) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aCell', new THREE.Float32BufferAttribute(this.c, 1)); g.setAttribute('aBary', new THREE.Float32BufferAttribute(this.b, 3));
    g.computeBoundingSphere(); const s = g.boundingSphere.clone(), k = size * 0.5 / s.radius; g.translate(-s.center.x, -s.center.y, -s.center.z); g.scale(k, k, k); g.userData.scale = s.radius * 2; g.userData.mid = s.center; g.computeBoundingSphere(); return g;
  }
}
const T = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
const lash = (m, y, r, n, cell = CELL.cord, step = 0.028) => { for (let i = 0; i < n; i++) { const a = y + (i - (n - 1) / 2) * step; m.lathe([[r, a - step * 0.5], [r * 1.22, a], [r, a + step * 0.5]], 8, cell, { u: 3, v: 0.4, eu: 8, ev: 2 }); } };
const log = (m, len, r, seed, seg = 12) => {
  const R = rnd(seed), w = Array.from({ length: seg }, () => 1 + (R() - 0.5) * 0.13), wob = (y) => 1 + 0.05 * Math.sin(y * 7 + seed), rows = [-0.5, -0.24, 0.05, 0.3, 0.5].map((t) => Array.from({ length: seg }, (_, i) => { const a = -i / seg * TAU, k = r * w[i] * wob(t); return V(Math.cos(a) * k, t * len, Math.sin(a) * k); }));
  m.skin(rows, CELL.bark, { u: 3, v: 2, eu: 2, ev: 2 }); m.disc(rows[4], V(0, 1, 0), CELL.rings, 3); m.disc(rows[0], V(0, -1, 0), CELL.rings, 3);
  m.at(T(r * 0.86, len * 0.12, r * 0.2, 0, 0, -0.95)); m.lathe([[r * 0.34, 0], [r * 0.27, r * 0.75]], 7, CELL.bark, { u: 1 }); m.disc(Array.from({ length: 7 }, (_, i) => V(Math.cos(-i / 7 * TAU) * r * 0.27, r * 0.75, Math.sin(-i / 7 * TAU) * r * 0.27)), V(0, 1, 0), CELL.rings, 1); m.end();
};
// (held: the handle as thick as a hand closes round; the one in the slots stouter, to read small)
const axe = (m, iron, held) => {
  m.tube([V(0.03, -0.5, 0), V(-0.015, -0.25, 0), V(0.012, 0.05, 0), V(0, 0.47, 0)], held ? (t) => held.thick(t * 0.97 - 0.5) + (t < 0.06 ? 0.006 : 0) : (t) => 0.034 - 0.008 * t + (t < 0.08 ? 0.01 : 0), 8, CELL.handle, { u: 1, v: 2, eu: 2, ev: 2 });
  // the head: a wedge from the poll to a curved edge
  const c = iron ? CELL.steel : CELL.flint, th = iron ? 0.045 : 0.06, prof = iron ? [[-0.09, 0.055, 0.055], [0.03, 0.05, 0.05], [0.14, 0.09, 0.075], [0.24, 0.15, 0.12]] : [[-0.13, 0.05, 0.05], [-0.02, 0.075, 0.07], [0.12, 0.10, 0.09], [0.23, 0.115, 0.105]];
  const row = (x, u, d, k) => [V(x, u, 0.001 + k), V(x + 0.012 * (iron ? 1 : 0), 0, th * 0.1 + k), V(x, -d, 0.001 + k), V(x, -d, -0.001 - k), V(x + 0.012 * (iron ? 1 : 0), 0, -th * 0.1 - k), V(x, u, -0.001 - k)];
  m.at(T(0, 0.33, 0)); const rows = prof.map(([x, u, d], i) => row(x, u, d, [th * 0.8, th, th * 0.55, 0.0015][i])); m.skin(rows, c, { flat: true, u: 2, v: 1 }); const a = rows[0]; m.quad(a[0], a[5], a[4], a[1], c); m.quad(a[1], a[4], a[3], a[2], c); m.end();
  if (iron) { lash(m, 0.24, 0.036, 1, CELL.steel); lash(m, 0.42, 0.036, 1, CELL.steel); lash(m, -0.3, 0.04, 6, CELL.leather); } else { lash(m, 0.24, 0.037, 3); lash(m, 0.425, 0.034, 2); m.at(T(0, 0.33, 0, 0, 0, 0.75)); m.lathe([[0.09, -0.016], [0.1, 0], [0.09, 0.016]], 8, CELL.cord, { squash: 0.75 }); m.end(); m.at(T(0, 0.33, 0, 0, 0, -0.75)); m.lathe([[0.09, -0.016], [0.1, 0], [0.09, 0.016]], 8, CELL.cord, { squash: 0.75 }); m.end(); }
};
const BUILD = {
  wood(m) { m.at(T(0, 0, 0, 0.3, 0.2, 1.15)); log(m, 1, 0.2, 5); m.end(); },
  stone(m) { m.lump(0.42, 1, CELL.stone, 11, 0.17, [1.1, 0.78, 0.92]); },
  fibre(m) {
    const R = rnd(4);
    for (let i = 0; i < 19; i++) { const a = i * 2.39996, r = 0.085 * Math.sqrt(i / 19), out = 0.1 + r * 3.2, tw = R() * 0.2, top = 0.5 + R() * 0.12, w = 0.02 + R() * 0.009, d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x), rows = [-0.5, -0.2, 0.02, 0.26, 1].map((t) => { const y = t < 1 ? t : top, k = r + out * Math.pow(Math.max(0, y - 0.02) / 0.5, 1.7) * 0.8 + 0.1 * Math.pow(Math.max(0, -y) / 0.5, 2) * (0.5 + r * 5), ww = w * (t === 1 ? 0.12 : 1), c = d.clone().multiplyScalar(k).addScaledVector(s, tw * Math.max(0, y) * 0.4); c.y = y; return [c.clone().addScaledVector(s, -ww), c.clone().addScaledVector(d, 0.008), c.clone().addScaledVector(s, ww)]; }); m.skin(rows, CELL.fibre, { loop: false, u: 1, v: 1, eu: 2, ev: 9 }); }
    lash(m, 0.0, 0.112, 4, CELL.cord, 0.034);
  },
  berries(m) {
    const at = [[0, 0, 0], [0.23, 0.05, 0.05], [-0.2, 0.03, 0.1], [0.06, 0.0, 0.24], [0.02, 0.03, -0.23], [0.1, -0.22, 0.09], [-0.12, -0.2, -0.06], [0.03, -0.38, 0.02]];
    at.forEach(([x, y, z], i) => { m.at(T(x, y, z, i, i * 1.7, 0)); const r = 0.125 + (i % 3) * 0.008; m.lathe(Array.from({ length: 7 }, (_, j) => { const t = -Math.PI / 2 + j / 6 * Math.PI; return [Math.max(0.0015, Math.cos(t) * r), Math.sin(t) * r]; }), 10, CELL.berry, { u: 1, v: 1, eu: 2, ev: 2 }); m.end(); });
    m.tube([V(0, 0.02, 0), V(0.02, 0.24, 0.02), V(-0.03, 0.42, 0)], 0.016, 5, CELL.handle);
    for (const [ry, l] of [[0.4, 0.42], [2.9, 0.36], [4.6, 0.3]]) { m.at(T(0, 0.27, 0, 0, ry, 0)); const row = (t, w) => { const c = V(t * l, 0.13 * Math.sin(t * 2.6), 0); return [c.clone().add(V(0, 0.03 * w / 0.1, -w)), c, c.clone().add(V(0, 0.03 * w / 0.1, w))]; }; m.skin([row(0.02, 0.008), row(0.25, 0.075), row(0.5, 0.1), row(0.75, 0.072), row(1, 0.004)], CELL.leaf, { loop: false }); m.end(); }
  },
  spear(m) {
    m.at(T(0, 0, 0, 0, 0, -0.72)); m.tube([V(0, -0.62, 0), V(0.012, -0.2, 0), V(-0.008, 0.2, 0), V(0, 0.45, 0)], 0.021, 8, CELL.handle, { v: 4, eu: 4, ev: 8 });
    const h = [[0.45, 0.028, 0.016], [0.5, 0.066, 0.026], [0.58, 0.058, 0.022], [0.7, 0.032, 0.013], [0.79, 0.002, 0.002]]; m.skin(h.map(([y, w, d]) => [V(w, y, 0), V(w * 0.35, y, -d), V(-w * 0.35, y, -d), V(-w, y, 0), V(-w * 0.35, y, d), V(w * 0.35, y, d)]), CELL.flint, { flat: true }); lash(m, 0.435, 0.03, 4, CELL.cord, 0.026); lash(m, -0.12, 0.026, 5, CELL.leather, 0.03); m.end();
  },
  axe(m) { m.at(T(0, 0, 0, 0, 0, -0.6)); axe(m, false); m.end(); },
  ironaxe(m) { m.at(T(0, 0, 0, 0, 0, -0.6)); axe(m, true); m.end(); },
  skin(m) {
    // (a wineskin's shape: a low slack belly, a long neck that leans, one seam down its edge, a cork, a strap from neck to belly)
    const lean = (y) => 0.62 * Math.pow(Math.max(0, y + 0.16), 2), P = [[-0.5, 0.02], [-0.47, 0.19], [-0.37, 0.32], [-0.22, 0.37], [-0.06, 0.33], [0.09, 0.225], [0.21, 0.135], [0.32, 0.082], [0.42, 0.058], [0.46, 0.074]]; m.at(T(-0.03, 0, 0, 0, 0, 0.1));
    m.skin(P.map(([y, r]) => Array.from({ length: 14 }, (_, i) => { const a = -i / 14 * TAU; return V(lean(y) + Math.cos(a) * r * (1 + 0.06 * Math.sin(y * 9)), y, Math.sin(a) * r * 0.5); })), CELL.leather, { eu: 7, ev: 3, u: 2, v: 2 }); m.at(T(lean(0.42), 0.42, 0, 0, 0, -0.5)); lash(m, -0.03, 0.062, 2, CELL.cord); m.lathe([[0.044, 0.02], [0.05, 0.1], [0.034, 0.12], [0.002, 0.123]], 8, CELL.handle, { eu: 2 }); m.end();
    m.tube([V(lean(0.36) - 0.05, 0.36, 0), V(-0.12, 0.47, 0.02), V(-0.36, 0.34, 0.03), V(-0.46, 0.08, 0.03), V(-0.33, -0.16, 0)], 0.02, 6, CELL.leather, { eu: 3 }); m.end();
  },
  hide(m) {
    // (a stretched skin: four legs, a neck and a tail, a little curled)
    const N = 26, R = (a) => { const pull = (c, w, k) => k * Math.exp(-Math.pow(Math.atan2(Math.sin(a - c), Math.cos(a - c)) / w, 2)); return 0.31 + pull(0.78, 0.26, 0.2) + pull(2.36, 0.26, 0.2) + pull(-0.7, 0.24, 0.22) + pull(-2.44, 0.24, 0.22) + pull(1.57, 0.2, 0.14) + pull(-1.57, 0.12, 0.16) + 0.012 * Math.sin(a * 9); };
    const z = (x, y) => 0.05 * Math.sin(x * 6) + 0.16 * (x * x) - 0.1 * y * y, rows = [0.012, 0.3, 0.6, 0.85, 1].map((k) => Array.from({ length: N }, (_, i) => { const a = i / N * TAU, r = R(a) * k, x = Math.cos(a) * r, y = Math.sin(a) * r; return V(x, y, z(x, y)); }));
    m.at(T(0, 0, 0, -0.25, 0.25, 0.1)); const put = (dz, cell, flip) => { for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) { const k = (i + 1) % N, q = [rows[j][i], rows[j + 1][i], rows[j + 1][k], rows[j][k]].map((p) => p.clone().add(V(0, 0, dz))), U = q.map((p) => [0.5 + p.x * 0.8, 0.5 + p.y * 0.8]); if (flip) { q.reverse(); U.reverse(); } m.quad(...q, cell, U, null, flip ? [1, 1, 1, 1] : [i % 2 ? 1 : 0, j % 2 ? 0 : 1, k % 2 ? 1 : 0, j % 2 ? 1 : 0]); } }; put(0.012, CELL.hide, false); put(-0.012, CELL.leather, true); m.end();
  },
  rope(m) {
    const pts = []; for (let i = 0; i <= 78; i++) { const a = i / 24 * TAU, k = i / 78; pts.push(V(Math.cos(a) * (0.33 + 0.018 * Math.sin(a * 2.3)), -0.15 + 0.3 * k + 0.012 * Math.sin(a * 3), Math.sin(a) * (0.33 + 0.018 * Math.cos(a * 1.7)))); }
    const e = pts[pts.length - 1]; pts.push(V(e.x * 1.05, e.y - 0.02, e.z + 0.16), V(e.x * 1.0, e.y - 0.16, e.z + 0.26), V(e.x * 0.8, e.y - 0.3, e.z + 0.24));
    m.at(T(0, 0, 0, 0.5, 0, 0.12)); m.tube(pts, 0.047, 6, CELL.rope, { u: 1, v: 26, eu: 3, ev: 5 }); for (const a of [0.7, 2.8, 4.9]) { m.at(T(Math.cos(a) * 0.335, 0, Math.sin(a) * 0.335, 0, -a, 0)); m.at(T(0, 0, 0, Math.PI / 2, 0, 0)); m.lathe([[0.085, -0.03], [0.098, 0], [0.085, 0.03]], 8, CELL.cord, { squash: 2.35, u: 3 }); m.end(); m.end(); } m.end();
  },
  ore(m) { m.lump(0.4, 1, CELL.ore, 23, 0.2, [1.02, 0.86, 0.95]); [[0.3, 0.2, 0.18, 0.13], [-0.27, 0.12, 0.24, 0.11], [0.05, 0.33, -0.12, 0.12], [-0.1, -0.2, 0.31, 0.12], [0.32, -0.16, -0.14, 0.12], [-0.33, -0.05, -0.16, 0.13]].forEach(([x, y, z, r], i) => { m.at(T(x, y, z, i, i * 2, 0)); m.lump(r, 0, CELL.rust, 40 + i, 0.22); m.end(); }); },
};
const made = {};
export const modelOf = (id) => { if (!made[id]) { const m = new Maker(); BUILD[id](m); made[id] = m.build(); } return made[id]; };
// a tool as it is held: its true size (TOOLS, swing.js: metres for one of the model's units), its handle along y, its blade
// toward x, its middle where the model's own is: so a place on the handle is the same place in swing.js's sums
const HELD = { axe: (m) => axe(m, false, TOOLS.axe), ironaxe: (m) => axe(m, true, TOOLS.ironaxe), spear: (m) => { m.at(T(0, 0, 0, 0, 0, 0.72)); BUILD.spear(m); m.end(); } };
export function toolModel(id) { if (!HELD[id]) return null; const m = new Maker(); HELD[id](m); const g = m.build(1), k = TOOLS[id].k, c = g.userData.mid; g.scale(k * g.userData.scale, k * g.userData.scale, k * g.userData.scale); g.translate(c.x * k, c.y * k, c.z * k); return g; }
export const logModel = (len, r, seed) => { const m = new Maker(); log(m, len, r, seed); const g = m.build(); g.scale(g.userData.scale, g.userData.scale, g.userData.scale); return g; };

export { Maker, BUILD, HELD, SWAY, T, lash };          // (a file of its own may add a thing: things.js)

// ── the pictures: one sheet of 24, painted here ──
let sheet = null;
export function atlas() {
  if (sheet) return sheet;
  const S = 256, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 6; const g = c.getContext('2d'), R = rnd(77), r = (a, b) => a + (b - a) * R();
  const cell = (id, paint) => { g.save(); g.translate((id % 4) * S, Math.floor(id / 4) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); paint(); g.restore(); };
  const base = (col) => { g.fillStyle = col; g.fillRect(0, 0, S, S); }, hsl = (h, s, l, a = 1) => `hsla(${h}, ${s}%, ${l}%, ${a})`;
  const specks = (n, a, b, col) => { for (let i = 0; i < n; i++) { g.fillStyle = col(); const q = r(a, b); g.beginPath(); g.ellipse(r(0, S), r(0, S), q, q * r(0.5, 1), r(0, 3), 0, TAU); g.fill(); } };
  const grain = (n, col, wob = 5, lo = 0.6, hi = 2) => { for (let i = 0; i < n; i++) { const x = r(0, S), p = r(0, 6); g.strokeStyle = col(); g.lineWidth = r(lo, hi); g.beginPath(); for (let y = -4; y <= S + 4; y += 16) g.lineTo(x + Math.sin(y / S * TAU + p) * wob, y); g.stroke(); } };
  cell(CELL.bark, () => { base('#4b3a2c'); grain(150, () => hsl(r(20, 34), r(16, 30), r(12, 40), 0.7), 6, 1, 5); grain(36, () => 'rgba(16,10,7,.85)', 7, 2, 5); specks(60, 2, 7, () => hsl(r(70, 95), 18, r(30, 45), 0.35)); });
  cell(CELL.rings, () => { base('#c9a574'); for (let q = 124; q > 3; q -= r(4, 9)) { g.strokeStyle = hsl(28, 48, r(28, 46), 0.75); g.lineWidth = r(1, 3); g.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 40 * TAU, k = q * (1 + 0.025 * Math.sin(t * 3 + 1)); g.lineTo(128 + Math.cos(t) * k, 128 + Math.sin(t) * k); } g.stroke(); } g.strokeStyle = '#3f2d1f'; g.lineWidth = 16; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(70,40,20,.8)'; g.lineWidth = 2; for (const a of [0.4, 2.1, 4.4]) { g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88); g.stroke(); } });
  cell(CELL.handle, () => { base('#94693f'); grain(130, () => hsl(r(24, 34), r(34, 48), r(24, 50), 0.55), 3); });
  cell(CELL.wood, () => { base('#a57a4d'); grain(120, () => hsl(r(24, 34), r(34, 46), r(30, 55), 0.5), 4); });
  cell(CELL.stone, () => { base('#86888a'); specks(900, 1, 5, () => hsl(r(30, 220), r(2, 8), r(34, 72), 0.4)); specks(26, 8, 24, () => hsl(r(60, 95), 16, r(38, 52), 0.22)); });
  cell(CELL.flint, () => { base('#4a5156'); specks(300, 3, 22, () => hsl(r(195, 215), r(4, 12), r(20, 48), 0.35)); for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(205,220,230,.32)'; g.lineWidth = r(0.7, 1.8); g.beginPath(); g.arc(r(0, S), r(0, S), r(20, 70), r(0, 6), r(0, 6) + 1); g.stroke(); } });
  cell(CELL.steel, () => { base('#9aa3aa'); grain(200, () => hsl(205, 6, r(48, 82), 0.3), 1, 0.5, 1.5); specks(80, 1, 4, () => 'rgba(60,45,35,.35)'); });
  cell(CELL.fibre, () => { base('#8d9447'); grain(150, () => hsl(r(52, 78), r(30, 46), r(28, 60), 0.6), 2); });
  cell(CELL.berry, () => { const G = g.createRadialGradient(100, 90, 8, 128, 128, 170); G.addColorStop(0, '#c23a4c'); G.addColorStop(1, '#5e1025'); g.fillStyle = G; g.fillRect(0, 0, S, S); specks(180, 1, 4, () => hsl(r(340, 358), 60, r(18, 46), 0.35)); g.fillStyle = '#2c0a12'; g.fillRect(0, 0, S, 14); });
  cell(CELL.leaf, () => { base('#4a7030'); specks(200, 3, 12, () => hsl(r(80, 105), r(30, 44), r(22, 42), 0.4)); g.strokeStyle = '#9db56c'; g.lineWidth = 5; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, S); g.stroke(); g.lineWidth = 2; for (let y = 10; y < S; y += 26) { g.beginPath(); g.moveTo(128, y); g.lineTo(10, y + 48); g.moveTo(128, y); g.lineTo(246, y + 48); g.stroke(); } });
  cell(CELL.hide, () => { base('#8a6240'); for (let i = 0; i < 3600; i++) { const x = r(0, S), y = r(0, S), a = Math.atan2(y - 128, x - 128) + r(-0.4, 0.4); g.strokeStyle = hsl(r(22, 34), r(26, 42), r(20, 54), 0.5); g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); } specks(22, 10, 26, () => 'rgba(48,30,18,.28)'); });
  cell(CELL.leather, () => { base('#7b5233'); specks(700, 1, 4, () => hsl(r(20, 30), r(28, 42), r(18, 44), 0.35)); grain(24, () => 'rgba(40,24,14,.4)', 14, 0.7, 1.6); });
  const twist = (a, b, w) => { base(a); g.lineWidth = w; for (let i = -S; i < S * 2; i += w * 2) { g.strokeStyle = b; g.beginPath(); g.moveTo(0, i); g.lineTo(S, i + S); g.stroke(); g.strokeStyle = 'rgba(40,26,12,.75)'; g.lineWidth = w * 0.22; g.beginPath(); g.moveTo(0, i + w * 0.55); g.lineTo(S, i + S + w * 0.55); g.stroke(); g.lineWidth = w; } specks(300, 0.6, 2, () => 'rgba(235,214,160,.4)'); };
  cell(CELL.rope, () => twist('#a48a5a', '#c3a872', 32)); cell(CELL.cord, () => twist('#b69c6c', '#d4bd8c', 16));
  cell(CELL.ore, () => { base('#5a4c46'); specks(700, 1, 6, () => hsl(r(8, 26), r(6, 26), r(18, 44), 0.45)); specks(40, 4, 14, () => 'rgba(168,86,44,.4)'); });
  cell(CELL.rust, () => { base('#a6562c'); specks(500, 1, 7, () => hsl(r(12, 30), r(40, 66), r(22, 54), 0.45)); specks(60, 1, 4, () => 'rgba(255,214,170,.5)'); });
  cell(CELL.copper, () => { base('#b8693f'); grain(180, () => hsl(r(14, 26), r(44, 62), r(38, 66), 0.3), 1, 0.5, 1.6); specks(40, 2, 10, () => 'rgba(70,120,96,.22)'); });
  cell(CELL.green, () => { base('#2f7d63'); for (let q = 0; q < 9; q++) { const x = r(0, S), y = r(0, S); for (let k = r(30, 70); k > 3; k -= r(4, 8)) { g.strokeStyle = hsl(r(150, 178), r(38, 62), r(22, 56), 0.7); g.lineWidth = r(2, 5); g.beginPath(); g.ellipse(x, y, k, k * 0.8, q, 0, TAU); g.stroke(); } } specks(260, 1, 5, () => hsl(r(155, 200), r(30, 60), r(24, 60), 0.4)); });
  cell(CELL.sulfur, () => { base('#d8c23a'); specks(420, 1, 9, () => hsl(r(48, 58), r(60, 86), r(42, 76), 0.4)); specks(40, 2, 7, () => 'rgba(120,96,40,.35)'); });
  cell(CELL.panel, () => { base('#16285c'); g.strokeStyle = 'rgba(190,212,240,.75)'; g.lineWidth = 3; for (let q = 0; q <= S; q += S / 4) { g.beginPath(); g.moveTo(q, 0); g.lineTo(q, S); g.moveTo(0, q); g.lineTo(S, q); g.stroke(); } g.lineWidth = 1; for (let q = 0; q < S; q += 10) { g.strokeStyle = 'rgba(120,150,220,.3)'; g.beginPath(); g.moveTo(0, q); g.lineTo(S, q); g.stroke(); } });
  cell(CELL.ember, () => { const G = g.createRadialGradient(128, 150, 6, 128, 128, 170); G.addColorStop(0, '#ffe7a0'); G.addColorStop(0.4, '#ff9a2e'); G.addColorStop(1, '#a72c08'); g.fillStyle = G; g.fillRect(0, 0, S, S); specks(90, 2, 12, () => hsl(r(12, 44), 95, r(40, 70), 0.35)); });
  cell(CELL.white, () => { base('#c9ccca'); specks(260, 1, 5, () => hsl(r(30, 210), 4, r(56, 90), 0.3)); g.strokeStyle = 'rgba(60,66,72,.55)'; g.lineWidth = 3; g.strokeRect(14, 14, S - 28, S - 28); });
  cell(CELL.dark, () => { base('#33383c'); specks(300, 1, 6, () => hsl(r(190, 220), 6, r(14, 38), 0.35)); });
  cell(CELL.brass, () => { base('#c39a45'); grain(160, () => hsl(r(38, 48), r(44, 62), r(38, 68), 0.3), 1, 0.5, 1.6); });
  sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.NoColorSpace; sheet.anisotropy = 4; sheet.flipY = false; return sheet;
}
const CELL_UV = `vec2 cellUv( vec2 uv, float cell ) { vec2 f = 0.02 + 0.96 * fract( uv ); return ( vec2( mod( cell + 0.5, 4.0 ) - 0.5, floor( ( cell + 0.5 ) / 4.0 ) ) + f ) / vec2( 4.0, 6.0 ); }
// (a point of a thing: its picture on the sheet; or on his own sheet, plain)
vec3 cellAt( vec2 uv, float cell ) { if ( cell > 23.5 ) return textureGrad( uHis, uv, dFdx( uv ), dFdy( uv ) ).rgb; return textureGrad( uSheet, cellUv( uv, cell ), dFdx( uv ) * vec2( 0.24, 0.16 ), dFdy( uv ) * vec2( 0.24, 0.16 ) ).rgb; }`;
// (until his sheet is there, the colour of a haft)
export function hisSheet(tex) { if (tex) HIS_SHEET.value = tex; if (!HIS_SHEET.value) { HIS_SHEET.value = new THREE.DataTexture(new Uint8Array([112, 84, 58, 255]), 1, 1); HIS_SHEET.value.needsUpdate = true; } return HIS_SHEET; }
// a lit thing lying in the world, wearing the same sheet
let solid = null;
export function solidMaterial() {
  if (solid) return solid; const m = solid = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSheet = { value: atlas() }; sh.uniforms.uHis = hisSheet(); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell; varying float vCell; varying vec2 vIt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCell = aCell; vIt = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uSheet, uHis; varying float vCell; varying vec2 vIt;\n${CELL_UV}`).replace('#include <map_fragment>', 'vec3 it = cellAt( vIt, vCell ); diffuseColor.rgb *= pow( it, vec3( 2.2 ) );');
  }; return m;
}

// ── the look ──
let TURN = 1; on('turning', (v) => { TURN = v; });
const VS = `attribute float aCell; attribute vec3 aBary; varying vec3 vB, vN, vE; varying vec2 vU; varying float vC, vS;
void main() { vB = aBary; vU = uv; vC = aCell; vS = dot( position, normalize( vec3( 0.42, 1.0, 0.18 ) ) ) + 0.5; vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4( position, 1.0 ); vE = -e.xyz; gl_Position = projectionMatrix * e; }`;
const HEAD = `varying vec3 vB, vN, vE; varying vec2 vU; varying float vC, vS; uniform float uFront, uAlpha, uPx; uniform sampler2D uSheet, uHis;`;
const SOLID = `${HEAD} ${CELL_UV}
void main() {
  if ( vS > uFront * 1.08 - 0.04 || uAlpha < 0.01 ) discard;
  vec3 n = normalize( vN ), e = normalize( vE ); if ( ! gl_FrontFacing ) n = -n;
  vec3 t = cellAt( vU, vC );
  vec3 l = normalize( vec3( -0.45, 0.75, 0.62 ) ); float d = max( dot( n, l ), 0.0 ), s = pow( max( dot( n, normalize( l + e ) ), 0.0 ), 38.0 );
  float shine = abs( vC - 7.0 ) < 0.5 || abs( vC - 16.0 ) < 0.5 || abs( vC - 23.0 ) < 0.5 ? 0.6 : abs( vC - 5.0 ) < 0.5 ? 0.6 : abs( vC - 4.0 ) < 0.5 ? 0.32 : 0.07, rim = pow( 1.0 - abs( dot( n, e ) ), 3.0 );
  vec3 c = t * ( 0.42 + 0.95 * d + 0.12 * n.y ) + s * shine + vec3( 0.25, 0.62, 1.0 ) * rim * 0.42;
  gl_FragColor = vec4( c, 1.0 ) * uAlpha;
}`;
// (a line's width by how fast the corner's number changes across the screen, so it is as thin near as far)
const WIRE = `${HEAD} uniform float uDim;
void main() {
  vec3 w = vB / max( fwidth( vB ), vec3( 1e-5 ) ); float q = min( min( w.x, w.y ), w.z ), big = 1.0 / max( max( max( fwidth( vB.x ), fwidth( vB.y ) ), fwidth( vB.z ) ), 1e-5 ), few = smoothstep( 0.0, 11.0 * uPx, big ), line = ( 1.0 - smoothstep( uPx * 0.32, uPx * 0.32 + 0.95, q ) ) * mix( 0.3, 1.0, few ), soft = exp( -q * 0.6 / uPx ) * few;
  vec3 n = normalize( vN ), e = normalize( vE ); float rim = pow( 1.0 - abs( dot( n, e ) ), 2.0 ), near = gl_FrontFacing ? 1.0 : 0.2;
  float front = uFront * 1.08 - 0.04, done = step( vS, front ), band = uFront > 0.001 && uFront < 0.999 ? exp( -pow( ( vS - front ) * 13.0, 2.0 ) ) : 0.0;
  float k = ( line * 0.92 + soft * 0.12 ) * near + rim * 0.2 * near + 0.03; k *= mix( 1.0, line * 0.16, done );
  vec3 c = mix( vec3( 0.2, 0.62, 1.0 ), vec3( 0.6, 0.88, 1.0 ), line * near * 0.7 ) * k + vec3( 0.75, 0.95, 1.0 ) * band * ( 0.75 + line );
  gl_FragColor = vec4( c, clamp( k * 0.3 + band * 0.4, 0.0, 0.7 ) ) * uAlpha * uDim;
}`;
const PRE = { transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, toneMapped: false };
export const PX = { value: 1.1 };
const SWAY = new Set(['spear', 'axe', 'ironaxe', 'hide']);
const ease = (t) => t * t * (3 - 2 * t);
export class ItemView {
  constructor(id, { order = 22, depth = true } = {}) {
    this.id = id; this.group = new THREE.Group(); this.spin = new THREE.Group(); this.group.add(this.spin); const g = modelOf(id);
    this.u = { uFront: { value: 0 }, uAlpha: { value: 1 }, uDim: { value: 1 }, uPx: PX, uSheet: { value: atlas() }, uHis: hisSheet() };
    this.solid = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: SOLID, ...PRE, depthWrite: true, depthTest: true })); this.wire = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: WIRE, ...PRE, depthWrite: false, depthTest: true }));
    this.solid.renderOrder = order; this.wire.renderOrder = order + 1; this.solid.frustumCulled = this.wire.frustumCulled = false; this.spin.add(this.solid, this.wire);
    this.k = 0; this.turn = (id.length * 1.7) % 6; this.hot = false; this.size = 1; this.goalSize = null; this.goal = null; this.lively = 0; this.dim = 1; this.was = false; this.whirl = 0;
  }
  // k: how far the change has got (0 wire, 1 textured); the wave and the spin both read it
  update(dt, alpha = 1) {
    const up = this.hot;
    if (up && !this.was) this.whirl = 1; this.was = up;
    this.k = up ? Math.min(1, this.k + dt / 0.8) : Math.max(0, this.k - dt / 0.38);
    const e = ease(this.k);
    // the slow turn at rest stops while it is looked at; the one spin eases out to rest where it began
    if (TURN || this.hot || this.lively) this.turn += dt * (this.lively || (up ? 0 : 0.55));
    let whirl = 0; if (this.whirl) { if (up) whirl = (1 - Math.pow(1 - this.k, 2.4)) * TAU; else if (this.k <= 0) this.whirl = 0; }
    // (a flat or a thin thing sways instead of turning, or half the time it would be seen edge-on)
    this.spin.rotation.set(0.16, (SWAY.has(this.id) ? Math.sin(this.turn) * 0.75 : this.turn) + whirl, 0);
    this.u.uFront.value = ease(Math.min(1, Math.max(0, (this.k - 0.12) / 0.88)));
    if (this.goal) { const f = 1 - Math.exp(-dt * 11); this.group.position.lerp(this.goal, f); } if (this.goalSize != null) this.size += (this.goalSize - this.size) * (1 - Math.exp(-dt * 11));
    const s = this.size * (0.86 + 0.14 * alpha) * (1 + 0.1 * e); this.group.scale.setScalar(Math.max(1e-4, s)); this.group.visible = alpha > 0.01; this.u.uAlpha.value = alpha; this.u.uDim.value = this.dim;
    this.solid.visible = this.k > 0;
  }
  dispose() { this.solid.material.dispose(); this.wire.material.dispose(); }
}
