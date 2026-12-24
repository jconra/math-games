// THE MACHINE ROOM: the wormhole machine (machines.js `column`) in the middle, its cables down four walls, a few things along
// the edges. (A room's file: README.md says what each export is.)

export function furnish({ P, N, W, E }) {
  return [
    P('labConduit', -5.76, -3, W, 'four'), P('labConduit', -5.76, 3, W, 'four'), P('labConduit', 5.76, -3, E, 'four'), P('labConduit', 5.76, 3, E, 'four'),
    P('jbox', -6, -1, W, 'plain', { off: [0, 1.2, 0] }), P('jbox', 6, 5, E, 'plain', { off: [0, 1.2, 0] }), P('breaker', 3, -6, N, 'switches', { off: [0.4, 1.15, 0] }), P('extinguisher', -3, -6, N, 'red', { off: [-0.4, 0.85, 0] }),
    P('wormhole', 0, 0, 0, 'column'), P('labSign', 6, 1.42, E, 'COIL POWER', { off: [0, 1.95, 0.02] }), P('crate', -4.9, 4.9, W, 'small'), P('cabinet', 4.6, -5.58, N, 'double'), P('crate', -5.0, -5.1, N, 'cart'),
  ];
}
// (its walls: no ribs where the copper bars go through; the floor by the machine is tread plate)
export const shell = { bare: { 3: [[-0.7, 0.7]] }, mix: ['plain', 'dark', 'plain'], floor: (x, z) => (Math.hypot(x, z) < 3.2 ? 'tread' : 'deck') };
export const views = { machine: { label: 'Machine', tip: 'In the machine room.', from: () => [[3.1, 1.7, 5.3], [0, 3.2, 0], 74] } };

// ── the parts only this room has ──
// four fat cables down a wall and out across the floor toward the machine. Its back at z = 0 (the panel's face)
function conduit(p, v, { THREE, circle, line, bend, PI }) {
  for (let i = 0; i < 4; i++) {
    const x = -0.36 + i * 0.24, r = 0.055, R = 0.28, z = 0.1;
    const path = [...line([x, 2.9, z], [x, R + r, z], [0, 0, 1], 0.4), ...bend([x, R + r, z + R], R, [0, 0, -1], [0, -1, 0], 0, PI / 2, 8).slice(1), ...line([x, r, z + R], [x, r, 2.0], [0, 1, 0], 0.4).slice(1)];
    let y = null; for (let k = 0; k < path.length; k++) { const a = path[Math.max(0, k - 1)].p, b = path[Math.min(path.length - 1, k + 1)].p, t = b.clone().sub(a).normalize(); y = new THREE.Vector3(1, 0, 0); path[k].y = y; path[k].x = new THREE.Vector3().crossVectors(y, t); }
    p.sweep(i === 1 ? 'orange' : 'cable', circle(r, 12), path, { caps: true });
  }
  for (const y of [0.9, 1.7, 2.5]) p.slab('black', -0.5, 0.5, y - 0.04, y + 0.04, 0, 0.18, { r: 0.01 });
  p.slab('black', -0.5, 0.5, 0, 0.13, 1.1, 1.2, { r: 0.01 });
}
export const parts = {
  labConduit: { name: 'Cables', variants: ['four'], foot: [1, 2.9, 2], loose: true, build: conduit },
};
