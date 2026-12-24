// SMALL THINGS FOR THE LAB'S BENCHES AND DESKS, made in code in the kit's own surfaces (a kit piece, `labThing`, a variant
// each; nothing in pi-nebula/ knows of them): microscope, tubes (a rack of sample tubes), supply (a bench power supply),
// solder (a soldering station), scope (an oscilloscope), meter (a hand meter and its leads), tablet, cable (a coil), mug,
// clipboard. Each stands on y = 0, facing +z, and is a few hundred triangles at most (tests: the page's own count). A
// number after the name turns it that many degrees ('mug 40'), so a desk does not look ruled. The ball cuts them solid.
import * as THREE from 'three';
import { PIECES } from '../../pi-nebula/kit/catalog.js';
import { circle, lathe } from '../../pi-nebula/kit/geo.js';
import { SCREEN_RECT } from '../../pi-nebula/kit/tex.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const PAPER = { c: '#dcd9cf', r: 0.9, m: 0, w: 0.1 }, BOARD = { c: '#6b4a2e', r: 0.7, m: 0, w: 0.4 }, CASE = { c: '#a9adb0', r: 0.5, m: 0.1, w: 0.4 }, LEAD = { c: '#b3261c', r: 0.5, m: 0, w: 0.1 }, GLASS = { c: '#a9c3c9', r: 0.12, m: 0, w: 0 }, COFFEE = { c: '#2a1509', r: 0.2, m: 0, w: 0 }, GOLD = { c: '#c6923a', r: 0.35, m: 0.8, w: 0.3 };
// a whole piece turned by some degrees about its own upright line
export function turned(p, deg) { if (!deg) return; const m = new THREE.Matrix4().makeRotationY(deg * PI / 180), q = V(0, 0, 0); for (const part of p.parts) part.geo.applyMatrix4(m); for (const L of p.lights) { L.at = q.set(...L.at).applyMatrix4(m).toArray(); if (L.dir) L.dir = q.set(...L.dir).transformDirection(m).toArray(); } }

// (a readout's own colours: dimmer than the lamps, so they keep their colour)
const DIGIT = { green: [0.12, 1.5, 0.35], amber: [1.7, 0.75, 0.06], red: [1.9, 0.22, 0.08], blue: [0.12, 0.85, 1.9] };
// flat shapes of light (two triangles each) on a face: at = its middle, tip = how far the face leans back
const lit = (p, name, w, h, x, y, z, tip = 0, spin = 0) => { const g = new THREE.PlaneGeometry(w, h); g.rotateZ(spin); g.rotateX(-tip); g.translate(x, y, z); return p.add('glow', g, DIGIT[name] || name); };
// numbers as a readout shows them, each h high, from their middle; up and out are the face's own ways
const SEGS = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd' };
function readout(p, name, text, h, [x, y, z], tip = 0) {
  const w = h * 0.5, t = h * 0.13, step = h * 0.72, n = [...text].filter((c) => c !== '.').length, c = Math.cos(tip), s = Math.sin(tip); let u = -(n - 1) / 2 * step;
  const put = (a, b, ww, hh) => lit(p, name, ww, hh, x + a, y + b * c, z - b * s, tip);
  for (const ch of text) { if (ch === '.') { put(u - step / 2, -h / 2, t, t); continue; } for (const q of SEGS[ch]) { const [a, b, up] = { a: [0, 0.5, 0], g: [0, 0, 0], d: [0, -0.5, 0], f: [-0.5, 0.25, 1], b: [0.5, 0.25, 1], e: [-0.5, -0.25, 1], c: [0.5, -0.25, 1] }[q]; put(u + a * w, b * h, up ? t : w - t, up ? h / 2 - t * 0.6 : t); } u += step; }
}
// a wire through some points
function wire(p, surf, r, pts, n = 12) {
  const q = new THREE.CatmullRomCurve3(pts.map((a) => V(...a))).getPoints(n), path = q.map((a, i) => { const t = q[Math.min(i + 1, q.length - 1)].clone().sub(q[Math.max(i - 1, 0)]).normalize(), up = Math.abs(t.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), y = up.addScaledVector(t, -up.dot(t)).normalize(); return { p: a, x: V(0, 0, 0).crossVectors(y, t), y }; });
  return p.sweep(surf, circle(r, 6), path, { caps: true });
}
const knob = (p, x, y, z, r, surf = 'black', deep = 0.016) => { p.cyl(surf, r, deep, [x, y, z + deep / 2], [PI / 2, 0, 0], 12); lit(p, 'soft', r * 0.16, r * 0.6, x, y + r * 0.55, z + deep + 0.0006); };

const MAKE = {
  microscope(p) {
    p.slab('white2', -0.09, 0.09, 0, 0.035, -0.13, 0.12, { r: 0.012 }); p.slab('black', -0.07, 0.07, 0.035, 0.045, 0.0, 0.11, { r: 0 });
    p.cyl('black', 0.03, 0.035, [0, 0.062, 0.045], null, 12); { const g = new THREE.CircleGeometry(0.02, 10); g.rotateX(-PI / 2); g.translate(0, 0.081, 0.045); p.add('glow', g, 'soft'); }      // (its lamp)
    p.box('white2', [0.06, 0.27, 0.055], [0, 0.165, -0.095], [0.08, 0, 0], { r: 0.01 }); p.box('white2', [0.06, 0.055, 0.2], [0, 0.3, -0.02], [0, 0, 0], { r: 0.01 });
    p.slab('black', -0.075, 0.075, 0.135, 0.15, -0.045, 0.105, { r: 0.004 }); p.slab(GLASS, -0.035, 0.035, 0.15, 0.153, 0.032, 0.058, { r: 0 }); for (const s of [-1, 1]) p.slab('chrome', s * 0.055 - 0.004, s * 0.055 + 0.004, 0.15, 0.156, 0.0, 0.07, { r: 0 });
    for (const s of [-1, 1]) { p.cyl('black', 0.026, 0.03, [s * 0.045, 0.11, -0.095], [0, 0, PI / 2], 12); p.cyl('chrome', 0.014, 0.02, [s * 0.068, 0.11, -0.095], [0, 0, PI / 2], 8); }
    p.cyl('black', 0.036, 0.022, [0, 0.264, 0.045], [0.18, 0, 0], 14); for (const [x, z, h] of [[0, 0.045, 0.075], [0.024, 0.066, 0.05], [-0.024, 0.066, 0.055]]) { p.cyl('chrome', 0.011, h, [x, 0.253 - h / 2, z], null, 8); p.cyl('orange', 0.0116, 0.006, [x, 0.24, z], null, 8); }
    p.box('white2', [0.075, 0.05, 0.075], [0, 0.345, 0.03], [0, 0, 0], { r: 0.01 });
    for (const s of [-1, 1]) { p.cyl('white2', 0.017, 0.075, [s * 0.031, 0.375, 0.075], [0.95, 0, 0], 10); p.cyl('black', 0.02, 0.028, [s * 0.031, 0.402, 0.113], [0.95, 0, 0], 10); }
  },
  tubes(p) {
    for (const s of [-1, 1]) p.slab('white2', s * 0.135 - 0.006, s * 0.135 + 0.006, 0, 0.09, -0.04, 0.04, { r: 0 }); for (const y of [0.012, 0.07]) p.slab('white2', -0.13, 0.13, y, y + 0.006, -0.04, 0.04, { r: 0 });
    const FILL = ['#2f8fb5', '#b5472f', '#2f8fb5', '#caa53a', '#5b9b4d', '#caa53a', '#2f8fb5', '#5b9b4d', '#b5472f', '#5b9b4d'], CAP = ['blue2', 'orange', 'white2', 'yellow', 'black'];
    for (let i = 0; i < 10; i++) { const x = -0.1 + (i % 5) * 0.05, z = i < 5 ? -0.02 : 0.02, f = FILL[i]; p.lathe(GLASS, [[0.003, 0.02], [0.0095, 0.03], [0.0095, 0.13]], 8, [x, 0, z]);
      p.lathe({ c: f, r: 0.25, m: 0, w: 0 }, [[0.0103, 0.03], [0.0103, 0.062 + (i * 7 % 5) * 0.011]], 8, [x, 0, z]); p.cyl(CAP[(i * 3) % 5] === 'blue2' ? { c: '#2f6f8c', r: 0.5 } : CAP[(i * 3) % 5], 0.0125, 0.02, [x, 0.137, z], null, 8); }
  },
  supply(p) {
    p.slab(CASE, -0.14, 0.14, 0.012, 0.16, -0.12, 0.12, { r: 0.008 }); for (const x of [-0.11, 0.11]) p.slab('black', x - 0.015, x + 0.015, 0, 0.012, -0.1, 0.1, { r: 0 }); p.slab('black', -0.13, 0.13, 0.02, 0.152, 0.12, 0.126, { r: 0 });
    for (const [x, t, c] of [[-0.062, '12.0', 'green'], [0.062, '3.4', 'amber']]) { p.slab('dark', x - 0.055, x + 0.055, 0.1, 0.143, 0.126, 0.128, { r: 0 }); readout(p, c, t, 0.026, [x, 0.1215, 0.1287]); }
    for (const x of [-0.085, -0.035, 0.035]) knob(p, x, 0.062, 0.126, 0.015); p.slab('red', 0.075, 0.1, 0.055, 0.075, 0.126, 0.132, { r: 0 });
    for (const [x, s] of [[-0.06, 'red'], [-0.02, 'cable'], [0.06, 'yellow']]) p.cyl(s, 0.008, 0.02, [x, 0.034, 0.135], [PI / 2, 0, 0], 8);
    wire(p, LEAD, 0.0035, [[-0.06, 0.034, 0.145], [-0.065, 0.028, 0.18], [-0.1, 0.004, 0.21], [-0.17, 0.004, 0.2], [-0.21, 0.004, 0.14]]); wire(p, 'cable', 0.0035, [[-0.02, 0.034, 0.145], [-0.02, 0.026, 0.18], [-0.05, 0.004, 0.23], [-0.15, 0.004, 0.23], [-0.23, 0.004, 0.18]]);
    for (const [x, z, s] of [[-0.215, 0.115, 'red'], [-0.245, 0.16, 'black']]) p.box(s, [0.012, 0.012, 0.05], [x, 0.008, z], [0, 0.5, 0], { r: 0 });
  },
  solder(p) {
    p.slab('dark', -0.15, 0.0, 0.008, 0.1, -0.09, 0.08, { r: 0.008 }); p.slab('black', -0.14, -0.01, 0, 0.008, -0.08, 0.07, { r: 0 }); p.slab('black', -0.135, -0.015, 0.052, 0.09, 0.08, 0.083, { r: 0 }); readout(p, 'red', '350', 0.026, [-0.075, 0.071, 0.0838]); knob(p, -0.105, 0.03, 0.08, 0.013); p.cyl('chrome', 0.008, 0.012, [-0.045, 0.03, 0.086], [PI / 2, 0, 0], 8);
    // the stand: a weighted foot, a brass sponge in its cup, the iron resting in its spring
    p.slab('black', 0.03, 0.15, 0, 0.018, -0.09, 0.09, { r: 0.004 }); p.lathe('gun', [[0.03, 0.018], [0.034, 0.05], [0.03, 0.05], [0.027, 0.03], [0.001, 0.03]], 12, [0.09, 0, 0.045]); p.lathe(GOLD, [[0.026, 0.036], [0.02, 0.052], [0.001, 0.056]], 8, [0.09, 0, 0.045]);
    p.slab('gun', 0.084, 0.096, 0.018, 0.1, -0.05, -0.04, { r: 0 }); const lean = 0.95, d = V(0, Math.cos(lean), Math.sin(lean)), at = (k) => [0.09, 0.1 + d.y * k, -0.04 + d.z * k];
    for (const k of [-0.03, -0.01, 0.01, 0.03]) p.cyl('chrome', 0.017 + k * 0.08, 0.006, at(k), [lean, 0, 0], 8); p.cyl('chrome', 0.004, 0.1, at(-0.02), [lean, 0, 0], 6); p.cyl('orange', 0.0125, 0.03, at(0.055), [lean, 0, 0], 8); p.cyl('black', 0.011, 0.09, at(0.115), [lean, 0, 0], 8);
    wire(p, 'cable', 0.004, [at(0.158), [0.09, 0.2, 0.13], [0.06, 0.12, 0.2], [0.01, 0.016, 0.2], [-0.03, 0.014, 0.13], [-0.045, 0.03, 0.092]], 16);
    p.cyl('white2', 0.02, 0.003, [-0.1, 0.1015, -0.02], null, 12); p.cyl('chrome', 0.016, 0.026, [-0.1, 0.116, -0.02], null, 12); p.cyl('white2', 0.02, 0.003, [-0.1, 0.1305, -0.02], null, 12);   // (a reel of solder on top)
  },
  scope(p) {
    p.slab(CASE, -0.17, 0.17, 0.014, 0.2, -0.07, 0.07, { r: 0.01 }); for (const x of [-0.13, 0.13]) p.slab('black', x - 0.018, x + 0.018, 0, 0.014, -0.05, 0.06, { r: 0 }); p.slab('black', -0.158, 0.05, 0.03, 0.188, 0.07, 0.075, { r: 0 }); p.slab({ c: '#0a1a20', r: 0.25 }, -0.148, 0.04, 0.042, 0.178, 0.075, 0.0765, { r: 0 });
    // (its trace: a wave dying away, and a square one under it; a cross of faint lines)
    const at = (u, v) => [-0.148 + u * 0.188, 0.042 + v * 0.136]; for (const v of [0.25, 0.5, 0.75]) lit(p, [0.03, 0.12, 0.14], 0.18, 0.0009, -0.054, at(0, v)[1], 0.0769); for (const u of [0.2, 0.4, 0.6, 0.8]) lit(p, [0.03, 0.12, 0.14], 0.0009, 0.13, at(u, 0)[0], 0.11, 0.0769);
    const line = (name, f, n) => { for (let i = 0; i < n; i++) { const a = at(0.04 + i / n * 0.92, f(i / n)), b = at(0.04 + (i + 1) / n * 0.92, f((i + 1) / n)), w = Math.hypot(b[0] - a[0], b[1] - a[1]); lit(p, name, w + 0.001, 0.0024, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.0773, 0, Math.atan2(b[1] - a[1], b[0] - a[0])); } };
    line('blue', (t) => 0.66 + 0.24 * Math.sin(t * 22) * Math.exp(-t * 2.2), 26); line('amber', (t) => (Math.floor(t * 5.999) % 2 ? 0.16 : 0.34), 24);
    for (let i = 0; i < 6; i++) knob(p, 0.082 + (i % 2) * 0.05, 0.16 - (i >> 1) * 0.036, 0.07, i < 2 ? 0.014 : 0.01); for (let i = 0; i < 3; i++) p.cyl('chrome', 0.0075, 0.018, [0.078 + i * 0.032, 0.045, 0.079], [PI / 2, 0, 0], 8);
    p.sweep('black', circle(0.007, 6), [[-0.1, 0.2], [-0.1, 0.225], [0.1, 0.225], [0.1, 0.2]].map(([x, y], i) => { const k = [0, 0.7, -0.7, 0][i], t = i === 0 ? V(0, 1, 0) : i === 3 ? V(0, -1, 0) : V(0.7, k, 0).normalize(), y2 = V(0, 0, 1); return { p: V(x, y, 0), x: V(0, 0, 0).crossVectors(y2, t), y: y2 }; }));
    wire(p, 'cable', 0.0035, [[0.078, 0.045, 0.09], [0.08, 0.035, 0.12], [0.07, 0.004, 0.16], [0.0, 0.004, 0.17], [-0.06, 0.004, 0.14]]); p.box('black', [0.09, 0.01, 0.012], [-0.1, 0.007, 0.125], [0, 0.35, 0], { r: 0 });
  },
  meter(p) {
    p.slab('orange', -0.045, 0.045, 0, 0.03, -0.09, 0.09, { r: 0.008 }); p.slab('dark', -0.038, 0.038, 0.03, 0.034, -0.083, 0.083, { r: 0 }); p.slab({ c: '#1b2a22', r: 0.3 }, -0.031, 0.031, 0.034, 0.0355, -0.074, -0.032, { r: 0 }); readout(p, 'green', '5.02', 0.022, [0, 0.0362, -0.053], PI / 2);
    p.cyl('black', 0.021, 0.012, [0, 0.04, 0.012], null, 14); p.slab('white2', -0.002, 0.002, 0.046, 0.0475, -0.005, 0.012, { r: 0 }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; p.slab('white2', Math.sin(a) * 0.028 - 0.0015, Math.sin(a) * 0.028 + 0.0015, 0.034, 0.0348, 0.012 - Math.cos(a) * 0.028 - 0.0015, 0.012 - Math.cos(a) * 0.028 + 0.0015, { r: 0 }); }
    for (const [s, x] of [[LEAD, 0.02], ['cable', -0.02]]) { const k = Math.sign(x); wire(p, s, 0.003, [[x, 0.036, 0.066], [x, 0.045, 0.1], [x * 2.2, 0.004, 0.13], [x * 5.5, 0.004, 0.1], [x * 6, 0.004, 0.02]]); p.box(s === LEAD ? 'red' : 'black', [0.011, 0.011, 0.08], [x * 6 + k * 0.004, 0.0065, -0.02], [0, -k * 0.12, 0], { r: 0 }); p.box('chrome', [0.003, 0.003, 0.02], [x * 6 + k * 0.01, 0.0065, -0.068], [0, -k * 0.12, 0], { r: 0 }); }
  },
  tablet(p) { p.slab('black', -0.13, 0.13, 0, 0.009, -0.09, 0.09, { r: 0.004 }); p.screen(SCREEN_RECT.status, 0.236, 0.156, [0, 0.0095, 0], [-PI / 2, 0, 0], 0.85); p.cyl('white2', 0.0045, 0.15, [0.155, 0.0045, 0.0], [PI / 2, 0, 0.12], 6); },
  cable(p) {
    const pts = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * PI * 2 * 3.1, k = i / 44; pts.push([Math.cos(a) * (0.115 + 0.012 * Math.sin(k * 9)), 0.009 + 0.034 * k + 0.004 * Math.sin(a * 2), Math.sin(a) * (0.1 + 0.01 * Math.cos(k * 7))]); } pts.push([0.15, 0.02, 0.09], [0.2, 0.008, 0.09]); wire(p, 'cable', 0.009, pts, 52);
    p.box('orange', [0.05, 0.024, 0.026], [0.225, 0.012, 0.092], [0, 0.1, 0], { r: 0 }); p.box('chrome', [0.018, 0.012, 0.014], [0.255, 0.012, 0.089], [0, 0.1, 0], { r: 0 }); for (const a of [0.6, 3.4]) p.box('orange', [0.045, 0.056, 0.012], [Math.cos(a) * 0.115, 0.028, -Math.sin(a) * 0.1], [0, a, 0], { r: 0 });   // (two ties round it)
  },
  mug(p) {
    // (cup, coffee and band with the same sides, or the band's corners would stand off the cup's flats)
    const round = (surf, pts) => p.add('solid', lathe(pts, 14), surf); round('white2', [[0.001, 0], [0.036, 0], [0.04, 0.006], [0.041, 0.095], [0.0365, 0.095], [0.0355, 0.075]]); round(COFFEE, [[0.0358, 0.0765], [0.001, 0.0765]]); round('orange', [[0.0414, 0.03], [0.0416, 0.052]]);
    wire(p, 'white2', 0.0055, [[0.037, 0.078, 0], [0.06, 0.08, 0], [0.07, 0.055, 0], [0.06, 0.028, 0], [0.037, 0.026, 0]], 9);
  },
  clipboard(p) {
    p.slab(BOARD, -0.115, 0.115, 0, 0.005, -0.16, 0.16, { r: 0 }); p.slab(PAPER, -0.104, 0.104, 0.005, 0.0075, -0.14, 0.15, { r: 0 }); p.slab('chrome', -0.045, 0.045, 0.005, 0.017, -0.158, -0.128, { r: 0 });
    const ink = (x0, x1, z, h = 0.0032) => { const g = new THREE.PlaneGeometry(x1 - x0, h); g.rotateX(-PI / 2); g.translate((x0 + x1) / 2, 0.0081, z); p.add('solid', g, { c: '#34383f', r: 0.9 }); }; ink(-0.09, 0.02, -0.108, 0.008); for (let i = 0; i < 9; i++) ink(-0.09, 0.09 - ((i * 37) % 60) / 1000, -0.085 + i * 0.017); for (const [x, h] of [[-0.07, 0.03], [-0.04, 0.045], [-0.01, 0.022], [0.02, 0.05]]) { const g = new THREE.PlaneGeometry(0.018, h); g.rotateX(-PI / 2); g.translate(x, 0.0081, 0.138 - h / 2); p.add('solid', g, { c: '#2f6f8c', r: 0.9 }); }
    p.cyl('orange', 0.0045, 0.13, [0.075, 0.0125, 0.08], [PI / 2, 0, 0.5], 6); p.cyl('chrome', 0.003, 0.014, [0.075 - Math.sin(0.5) * 0.071, 0.0125, 0.08 + Math.cos(0.5) * 0.071], [PI / 2, 0, 0.5], 6);
  },
};
export const THING_KINDS = Object.keys(MAKE);
PIECES.labThing = { name: 'Small lab thing', group: 'Wormhole lab', at: 'free', variants: THING_KINDS, accepts: (v) => THING_KINDS.includes(v.split(' ')[0]), foot: [0.4, 0.4, 0.4], build: (p, v) => { const [kind, deg] = v.split(' '); MAKE[kind](p); for (const part of p.parts) part.geo.userData.cut = 'whole'; turned(p, +deg || 0); } };
