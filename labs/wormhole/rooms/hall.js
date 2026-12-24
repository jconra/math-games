// THE HALLWAY: a square ring, so things stand by its outer walls or the block's; each room's name beside its door. (A room's
// file: README.md. Its `room` is the plan's hall: { outer, inner } instead of { x, z }.)

export function furnish({ P, on, N, W, S, E }) {
  return [
    P('breaker', 3, -10, N, 'switches', { off: [0, 1.15, 0.02] }), P('extinguisher', -3, 10, N, 'red', { off: [0.4, 0.85, 0.02] }), P('jbox', 7, 10, N, 'plain', { off: [0.4, 1.2, 0] }), P('screen', -5, 10, N, 'status', { off: [0, 1.35, 0.02] }),
    P('screen', 5, -6, S, 'terminal', { off: [0, 1.35, 0.02] }), P('extinguisher', 18, -1, E, 'red', { off: [0, 0.85, 0.02] }), P('breaker', 14, 7, W, 'switches', { off: [0, 1.15, 0.02] }), P('jbox', -18, 3, W, 'plain', { off: [0, 1.2, 0] }),
    // (each room's name on the hallway's wall, beside its door)
    ...[[1.08, -10, N, 'CONFERENCE'], [1.08, 10, N, 'CONTROL ROOM'], [5.08, 10, N, 'CLOSET'], [11.08, 10, N, 'STORE ROOM'], [-6.92, 10, N, 'PUMP ROOM'], [-14, 1.08, E, 'FABRICATORS'], [14, 1.08, W, 'CAPACITORS'], [1.08, -6, S, 'MACHINE ROOM']].map(([x, z, t, w]) => P('labSign', x, z, t, w, { off: [0, 1.95, 0.03] })),
    P('chair', 17.35, 4, E, 'bench'), P('planter', 17.3, 8, E, 'long'), P('planter', -17.3, 2, W, 'long'), P('crate', -8.6, -9.15, N, 'long'),
    P('cabinet', 9.0, -9.58, N, 'double'), P('cabinet', 10.25, -9.58, N, 'double'), P('crate', 11.35, -9.25, N, 'small'), P('cabinet', -9.0, 13.58, S, 'double'), P('cabinet', 9.0, 13.58, S, 'double'), P('crate', 10.1, 13.25, S, 'small'), P('crate', -17.15, -5.0, W, 'long'), P('crate', -17.2, 8.0, W, 'cart'),
  ];
}
