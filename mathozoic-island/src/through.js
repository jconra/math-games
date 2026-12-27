// YOUR PARTNER AND YOUR FENCES: they let themselves through a gate and leave it as it was. They follow you as they always do (comes.js) until a fence that stands is between the two of
// you; then the way round is found on foot (pens.js makeWay), through whichever gate is on it: up to it, open it if it is shut, through, and shut it behind them if it was. Nobody is
// ever shut in or out, for no ring is built without a gate (plans.js).
//   const T = makeThrough({ isle, plans, partner, target, shapes, lab, wet, top, played, gates })      gates: gates.js, whose shut waits until nobody is in the way (left out: it shuts at once); target(): [x, z] where they are going (you, or the lab's door while you are inside); top: their fastest, metres a second
//   T.step(dt) -> { to: [x, z] | null, v, face, look: null } while it leads them, or null: nothing is in the way
import { beside, makeWay } from './pens.js?v=2';

const EACH = 0.35, AGAIN = 1.6, OPENS = 0.55, NEAR = 1.35;      // (seconds between two looks; how far the one they follow may move before the way is found again; seconds a leaf takes to be out of the way; how near a gate they open it)
const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
export const crosses = (a, b, p, q) => side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0;
export function makeThrough({ isle, plans, partner, target, shapes = () => [], lab = null, wet = null, top = 5.9, played = () => {}, gates = null }) {
  const shuts = (P) => { if (gates) { gates.shut(P); return; } isle().fence.shut(P.id); plans.look(); played('gate shuts', P); }, opens = (P, p) => { if (gates) { gates.open(P, p); return; } isle().fence.open(P.id, p); plans.look(); played('gate opens', P); };
  let looked = 0, way = null, goal = null, at = null, G = null; const pos = () => [partner.pos.x, partner.pos.z], stands = () => plans.runs.flatMap((R) => R.pieces.filter((p) => p.built));
  function find(L, from, to) {
    const walls = L.filter((p) => !p.gate), gates = L.filter((p) => p.gate); way = makeWay({ from, to, walls: walls.map((p) => [p.a, p.b]), gates: gates.map((p) => [p.a, p.b]), shapes: shapes(from, to), lab, wet }); goal = to; at = 0; if (way) for (const w of way) if (w.gate >= 0) w.piece = gates[w.gate]; return way;
  }
  const T = {
    get way() { return way; }, get at() { return at; }, get leads() { return !!way || !!G; },
    step(dt) {
      const p = pos();
      // (at a gate: opened, and gone through to the far side; then shut again, if it was, once they are clear of it)
      if (G) {
        G.t += dt; const [x, z] = G.far, d = Math.hypot(x - p[0], z - p[1]), P = G.piece; if (d < 0.35 || G.t > 6) { if (G.shut && d < 1) { const t = target(), l = P.b[0] - P.a[0], m = P.b[1] - P.a[1], n = Math.hypot(l, m) || 1, off = Math.abs((t[0] - P.a[0]) * m / n - (t[1] - P.a[1]) * l / n); if (off > 0.8 || Math.hypot(t[0] - (P.a[0] + P.b[0]) / 2, t[1] - (P.a[1] + P.b[1]) / 2) > 2) shuts(P); } G = null; way = null; looked = 0; return { to: null, v: 0, face: null, look: null }; }
        if (G.t < G.wait) return { to: null, v: 0, face: Math.atan2(x - p[0], z - p[1]), look: null }; return { to: G.far, v: 1.7, face: null, look: null };
      }
      if ((looked -= dt) <= 0) {
        looked = EACH; const L = stands(), to = target(); if (!L.length) { way = null; return null; } const cut = L.some((q) => crosses(q.a, q.b, p, to)); if (way && (Math.hypot(goal[0] - to[0], goal[1] - to[1]) > AGAIN || !cut)) way = null; if (cut && !way) find(L, p, to);
      }
      if (!way || !way.length) return null; const W = way[at]; if (!W) { way = null; return null; }
      if (W.piece) { const [a, b] = beside([W.piece.a, W.piece.b], 0.95), near = Math.hypot(a[0] - p[0], a[1] - p[1]) < Math.hypot(b[0] - p[0], b[1] - p[1]) ? a : b, far = near === a ? b : a, d = Math.hypot(near[0] - p[0], near[1] - p[1]); if (d > NEAR && !W.there) return { to: near, v: Math.min(top, 1.5 + d * 0.5), face: null, look: null }; const now = isle().fence.run(W.piece.id.split('.')[0])?.pieces.find((q) => q.id === W.piece.id), shut = !!now && !now.open; if (shut) opens(W.piece, p); G = { piece: W.piece, far, shut, t: 0, wait: shut ? OPENS : 0 }; return { to: null, v: 0, face: Math.atan2(far[0] - p[0], far[1] - p[1]), look: null }; }
      const d = Math.hypot(W.x - p[0], W.z - p[1]), end = Math.hypot(goal[0] - p[0], goal[1] - p[1]); if (d < 0.45) { at++; return T.step(0); } return { to: [W.x, W.z], v: Math.min(top, 1.4 + end * 0.45), face: null, look: null };
    },
    forget() { way = null; G = null; looked = 0; },
  };
  return T;
}
