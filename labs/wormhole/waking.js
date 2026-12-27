// THE LAB WAKES UP, OR GOES DARK AGAIN: when each room's lamps catch, and how. Plain numbers and no page (tests/power.test.mjs); what is lit by them is calm.js's WAKE.
//   const W = makeWaking(rooms, light)      rooms: their names, in the order they wake (the control room first); light(i, k): room i's lamps at k, 0 to 1
//   W.set(on, { now })   on: they wake one after another; off: they go dark one after another, the last first. now: all at once, nothing seen of it (a saved game)
//   W.step(dt)           each frame       W.level(id) 0 to 1       W.on       W.busy: some room is still at it
//   W.onRoom(id, on)     yours to set: called on the frame a room's lamps catch, and on the frame they go
// GAP: seconds from one room to the next; CATCH: a lamp that catches, seconds and how bright (dark, a blink, dark, a longer one, and then up to its full light); DIES: one that goes
export const GAP = 0.62, CATCH = [[0, 0], [0.03, 0.55], [0.08, 0.6], [0.1, 0.03], [0.24, 0.02], [0.27, 0.8], [0.36, 0.72], [0.39, 0.12], [0.5, 0.1], [0.54, 0.82], [1.3, 1]], DIES = [[0, 1], [0.05, 0.35], [0.09, 0.7], [0.15, 0.12], [0.32, 0]];
export function along(list, t) { if (t <= list[0][0]) return list[0][1]; for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const [a, p] = list[i - 1], [b, q] = list[i]; return p + (q - p) * (t - a) / (b - a); } return list[list.length - 1][1]; }
export function makeWaking(rooms, light = () => {}) {
  const R = rooms.map((id) => ({ id, k: 0, from: 0, on: false, t: 0, wait: 0, going: false }));
  const W = {
    on: false, onRoom: null, rooms, level: (id) => R.find((r) => r.id === id)?.k ?? 0, get busy() { return R.some((r) => r.going); },
    set(on, { now = false } = {}) {
      if (on === W.on && !now) return; W.on = on; const n = R.length;
      R.forEach((r, i) => { if (now) { r.on = on; r.going = false; r.k = on ? 1 : 0; light(i, r.k); return; } if (r.on === on && !r.going) return; r.going = true; r.t = 0; r.from = r.k; r.wait = GAP * (on ? i : (n - 1 - i) * 0.5); });
    },
    step(dt) {
      R.forEach((r, i) => {
        if (!r.going) return; if (r.wait > 0 && (r.wait -= dt) > 0) return; if (r.on !== W.on) { r.on = W.on; W.onRoom?.(r.id, r.on); }
        // (a lamp caught half way: never darker than it stood as it comes on, nor brighter as it goes)
        r.t += dt; const L = W.on ? CATCH : DIES, k = along(L, r.t); r.k = W.on ? Math.max(k, r.from * (r.t < 0.1 ? 1 : 0)) : Math.min(k, r.from); if (r.t >= L[L.length - 1][0]) { r.going = false; r.k = W.on ? 1 : 0; } light(i, r.k);
      });
    },
  };
  return W;
}
