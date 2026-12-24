// THE MACHINE ROOM: the wormhole machine (machines.js `column`) in the middle, a railing round it with a gate on the door's
// side, a striped line on the floor nobody crosses, warning lamps; the coolant mains arriving from the pump room (drawn in
// pump.js, both sides of the wall in one); its cables down three walls and in along the floor to its foot, and overhead on a
// tray; a few things along the edges. (A room's file: README.md says what each export is.)

// the railing's middle, the line's edges (all from the column's middle), and the gate's half width in degrees, toward the door
export const ROUND = { rail: 3.5, line: [3.82, 3.98], gate: 8.6, high: 1.05 };
// where the railing's posts stand, in degrees round from the capacitor room's side (90: the window; -90: the door), clear of
// every pipe and cable that runs in under it
export const POSTS = [0, 33, 62, 90, 116, 151, 180, -164, -135, -107, -90 - ROUND.gate, -90 + ROUND.gate, -62, -33];

export function furnish({ P, N, W, S, E }) {
  return [
    P('labConduit', -5.76, -3, W, 'four left close'), P('labConduit', -3, -5.76, N, 'four right close'), P('labConduit', 5.76, -3, E, 'four right'), P('labConduit', 5.76, 3, E, 'four left'),
    P('jbox', -6, -1, W, 'plain', { off: [0, 1.2, 0] }), P('jbox', 6, 5, E, 'plain', { off: [0, 1.2, 0] }), P('breaker', 3, -6, N, 'switches', { off: [0.4, 1.15, 0] }), P('extinguisher', -3, -6, N, 'red', { off: [-0.74, 0.85, 0] }),
    P('wormhole', 0, 0, 0, 'column'), P('labSign', 6, 1.42, E, 'COIL POWER', { off: [0, 1.95, 0.02] }), P('crate', -5.2, 2.95, W, 'small'), P('cabinet', 4.6, -5.58, N, 'double'), P('crate', -5.0, -5.1, N, 'cart'),
    P('labRailing', 0, 0, 0, 'round'), P('labTray', -5.76, 0, W, 'over'), P('labMain', -4, 6, N, 'machine'), P('labCollar', -5, 6, S, 'cold', { off: [0, 2.2, 0] }), P('labCollar', -3, 6, S, 'warm', { off: [0, 2.2, 0] }),
    ...[-4.6, 4.6].map((x) => P('labBeacon', x, -5.4, N, 'high', { off: [0, 3.1, 0] })),
  ];
}
// (its walls: no ribs where the copper bars and the tray go through; the floor by the machine is tread plate)
export const shell = { bare: { 1: [[-0.7, 0.7]], 3: [[-0.7, 0.7]] }, mix: ['plain', 'dark', 'plain'], floor: (x, z) => (Math.hypot(x, z) < 3.2 ? 'tread' : 'deck') };
export const views = { machine: { label: 'Machine', tip: 'In the machine room.', from: () => [[3.1, 1.7, 5.3], [0, 3.2, 0], 74] } };

// ── the parts only this room has ──
const RAD = Math.PI / 180, AMBER = [2.3, 0.72, 0.05];
// a path through points, the sweep's y along `up`
function pathOf({ THREE }, pts, up = [0, 1, 0]) { const U = new THREE.Vector3(...up); return pts.map((p, i) => { const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(), y = U.clone().addScaledVector(t, -U.dot(t)).normalize(); return { p, x: new THREE.Vector3().crossVectors(y, t), y }; }); }
const curve = ({ THREE }, pts, n) => new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), false, 'centripetal').getPoints(n);

// four fat cables down a wall, across the floor between two low steel edges, and in to the foot of the column, 3 m along the
// wall to its left or its right as you face it. Its back at z = 0 (the panel's face), the column's middle at x = +-3, z = 5.76.
// ('close': less far round it, where two such runs share a corner.) Where people walk round the railing they go under a low ramp
function conduit(p, v, T) {
  const { THREE, circle, line, bend, PI } = T, s = v.includes('left') ? -1 : 1, FOOT = 2.66, round = v.endsWith('close') ? 32 : 47;
  const end = (x) => { const a = (round - s * x / 0.36 * 5.5) * RAD; return [s * 3 - s * FOOT * Math.sin(a), 5.76 - FOOT * Math.cos(a), s * Math.sin(a), Math.cos(a)]; };
  const over = (x, r) => { const [ex, ez, dx, dz] = end(x); return curve(T, [[x, r, 1.25], [x, r, 1.95], [ex - dx * 0.85, r, ez - dz * 0.85], [ex, r + 0.02, ez]], 8); };
  for (let i = 0; i < 4; i++) {
    const x = -0.36 + i * 0.24, r = 0.055, R = 0.28, z = 0.1;
    const path = [...line([x, 2.9, z], [x, R + r, z], [0, 0, 1], 0.7), ...bend([x, R + r, z + R], R, [0, 0, -1], [0, -1, 0], 0, PI / 2, 4).slice(1), ...line([x, r, z + R], [x, r, 1.25], [0, 1, 0], 0.7).slice(1)];
    for (let k = 0; k < path.length; k++) { const a = path[Math.max(0, k - 1)].p, b = path[Math.min(path.length - 1, k + 1)].p, t = b.clone().sub(a).normalize(), y = new THREE.Vector3(1, 0, 0); path[k].y = y; path[k].x = new THREE.Vector3().crossVectors(y, t); }
    p.sweep(i === 1 ? 'orange' : 'cable', circle(r, i === 1 ? 7 : 6), path); p.sweep(i === 1 ? 'orange' : 'cable', circle(r, i === 1 ? 7 : 6), pathOf(T, over(x, r)));
  }
  for (const x of [-0.47, 0.47]) p.sweep('rail', T.rrect(0.014, 0.11, 0, 1), pathOf(T, over(x, 0.057)));
  for (const y of [0.9, 1.7, 2.5]) p.slab('black', -0.5, 0.5, y - 0.04, y + 0.04, 0, 0.18, { r: 0 });
  p.slab('black', -0.56, 0.56, 0.115, 0.14, 1.1, 1.75, { r: 0 }); for (const x of [-1, 1]) p.box('black', [0.24, 0.025, 0.65], [x * 0.665, 0.065, 1.425], [0, 0, -x * 0.56], { r: 0 }); for (const z of [1.13, 1.68]) p.slab('yellow', -0.56, 0.56, 0.14, 0.142, z, z + 0.04, { r: 0 });
}
// the tray overhead: from a plate in the wall across to the top of the column, 5.5 m up, hung from the ceiling, five cables
// lying in it and going up into the column's head. Its back at z = 0 (the panel's face), the column's middle at z = 5.76
function tray(p, v, T) {
  const { circle, CERAMIC, PI } = T, y = 5.42, to = 3.72;
  p.slab('black', -0.44, 0.44, y - 0.2, y + 0.36, -0.04, 0.08, { r: 0.02 }); for (const q of [y - 0.16, y + 0.27]) p.slab('yellow', -0.4, 0.4, q, q + 0.05, 0.08, 0.086, { r: 0.002 });
  for (const s of [-1, 1]) { p.slab('rail', s * 0.31 - 0.012, s * 0.31 + 0.012, y - 0.05, y + 0.07, 0.08, to, { r: 0, cell: 1.2 }); for (const z of [1.2, 3.1]) p.slab('black', s * 0.33 - 0.012, s * 0.33 + 0.012, y - 0.08, 7.0, z - 0.012, z + 0.012, { r: 0 }); }
  for (const z of [1.2, 3.1]) p.slab('black', -0.35, 0.35, y - 0.09, y - 0.05, z - 0.03, z + 0.03, { r: 0 }); for (let z = 0.3; z < to; z += 0.3) p.slab('rail', -0.3, 0.3, y - 0.04, y - 0.015, z - 0.02, z + 0.02, { r: 0 });
  [[-0.23, 0.05, 'cable'], [-0.11, 0.05, 'orange'], [0.02, 0.06, 'cable'], [0.14, 0.042, 'cable'], [0.235, 0.042, 'orange']].forEach(([x, r, c], i) => { p.cyl(CERAMIC, r + 0.025, 0.05, [x, y - 0.015 + r, 0.1], [PI / 2, 0, 0], 10); p.sweep(c, circle(r, 5), pathOf(T, curve(T, [[x, y - 0.015 + r, 0.06], [x, y - 0.015 + r, 2.0], [x, y + r, 3.35], [x, y + 0.3, 3.82 + (i % 2) * 0.04], [x, 6.76, 4.02]], 11), [1, 0, 0])); });
}
// a warning lamp: a dark foot, an amber glass with three bars over it, a cap. It lights the wall and the floor near it (kit
// glow, so it is dark when the power is out). Stands at `at`
function lamp(p, at, k = 1, strength = 0.9) {
  const [x, y, z] = at; p.cyl('black', 0.075 * k, 0.05 * k, [x, y + 0.025 * k, z], null, 10); p.cyl('black', 0.066 * k, 0.03 * k, [x, y + 0.205 * k, z], null, 10);
  const g = p.cyl('black', 0.055 * k, 0.14 * k, [x, y + 0.12 * k, z], null, 10), part = p.parts.pop(); part.geo.deleteAttribute('color'); part.geo.deleteAttribute('aRMW'); p.add('glow', g, AMBER);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; p.box('black', [0.01 * k, 0.15 * k, 0.01 * k], [x + Math.cos(a) * 0.064 * k, y + 0.12 * k, z + Math.sin(a) * 0.064 * k], null, { r: 0 }); }
  p.light([x, y + 0.12 * k, z], strength, [1, 0.42, 0.06], null, 4);
}
// THE RAILING round the column: posts, a yellow rail at the height of the hand, a bare one under it; a gate toward the door
// with a NO ENTRY plate; a warning lamp on four of the posts; and on the floor outside it a ring of yellow and black
function railing(p, v, T) {
  const { THREE, circle } = T, { rail: R, line: [r0, r1], gate, high } = ROUND, at = (d, r, y) => new THREE.Vector3(Math.cos(d * RAD) * r, y, Math.sin(d * RAD) * r);
  const arc = (y, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const d = a + (b - a) * i / n; return { p: at(d, R, y), x: at(d, 1, 0), y: new THREE.Vector3(0, 1, 0) }; }), from = -90 + gate, to = 270 - gate;
  p.sweep('yellow', circle(0.032, 6), arc(high - 0.03, from, to, 38)); p.sweep('rail', circle(0.016, 4), arc(0.56, from, to, 32));
  for (const d of POSTS) { const g = Math.abs(Math.abs(d + 90) - gate) < 0.1, q = at(d, R, 0); p.box('black', [0.055, high - (g ? 0 : 0.04), 0.055], [q.x, high / 2 - (g ? 0 : 0.02), q.z], [0, -d * RAD, 0], { r: 0, cell: 2 }); p.box('black', [0.15, 0.02, 0.15], [q.x, 0.01, q.z], [0, -d * RAD, 0], { r: 0 }); }
  for (const d of [-90 - gate, -90 + gate, 62, 116]) { const q = at(d, R, high); lamp(p, [q.x, q.y, q.z], 1, 0.7); }
  // the gate: flat, between its two posts
  const w = R * Math.sin(gate * RAD) - 0.06, z = -R * Math.cos(gate * RAD); for (const [y, h] of [[high - 0.05, 0.05], [0.18, 0.04]]) p.slab('yellow', -w, w, y - h / 2, y + h / 2, z - 0.02, z + 0.02, { r: 0 }); for (const s of [-1, 1]) p.slab('yellow', s * (w - 0.02) - 0.02, s * (w - 0.02) + 0.02, 0.16, high - 0.03, z - 0.02, z + 0.02, { r: 0 });
  p.slab('white2', -0.33, 0.33, 0.5, 0.86, z - 0.034, z - 0.02, { r: 0 }); for (const y of [0.42, 0.93]) p.slab('rail', -w, w, y - 0.012, y + 0.012, z - 0.012, z + 0.012, { r: 0 }); p.decal('label:NO ENTRY', 0.6, 0.15, [0, 0.61, z - 0.0355], [0, Math.PI, 0], '#26282b'); p.decal('solid', 0.6, 0.07, [0, 0.79, z - 0.0355], [0, Math.PI, 0], '#c4391d'); p.slab('black', w - 0.12, w - 0.02, 0.6, 0.76, z - 0.05, z + 0.05, { r: 0.006 });
  // the line: painted, so it lies flat: a dark ring, slanting yellow bars on it
  const sw = p.decal('solid', 1, 1, [0, 0, 0]), uv = sw.attributes.uv; p.parts.pop(); const u = (uv.getX(0) + uv.getX(1) + uv.getX(2)) / 3, w0 = (uv.getY(0) + uv.getY(1) + uv.getY(2)) / 3;
  const paint = (quads, y, c) => { const P = [], ix = []; for (const q of quads) { const b = P.length / 3; for (const [d, r] of q) P.push(Math.cos(d * RAD) * r, y, Math.sin(d * RAD) * r); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(), n = P.length / 3; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? w0 : u)), 2)); g.setIndex(ix); p.add('decal', g, c); };
  const N = 80, st = 360 / N, M = 48, sm = 360 / M; paint(Array.from({ length: M }, (_, i) => [[i * sm, r0], [i * sm, r1], [(i + 1) * sm, r1], [(i + 1) * sm, r0]]), 0.005, '#1c1d1f'); paint(Array.from({ length: N }, (_, i) => [[i * st, r0], [(i + 0.55) * st, r1], [(i + 1.05) * st, r1], [(i + 0.5) * st, r0]]), 0.006, '#c9a032');
}
export const parts = {
  labConduit: { name: 'Cables', variants: ['four left', 'four right', 'four left close', 'four right close'], foot: [1, 2.9, 4], loose: true, build: conduit },
  labTray: { name: 'Cable tray', variants: ['over'], foot: [0.9, 0.5, 4], loose: true, build: tray },
  labRailing: { name: 'Railing and line', variants: ['round'], foot: [8, 1.3, 8], sizes: { round: [-3.98, 3.98, -3.98, 3.98, 0, 1.27] }, build: railing },
  labBeacon: { name: 'Warning lamp', variants: ['high'], foot: [0.3, 0.4, 0.3], hung: true, build: (p) => lamp(p, [0, 0, 0], 1.8, 1.6) },
};
