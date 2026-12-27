// YOUR PARTNER AND YOUR FENCES: they let themselves through a gate and leave it as it was. They follow you as they always do (comes.js) until a fence that stands is between the two of
// you; then the way round is found on foot (pens.js makeWay), through whichever gate is on it: up to it, open it if it is shut, through, and shut it behind them if it was. Nobody is
// ever shut in or out, for no ring is built without a gate (plans.js). Held up on that way, by an animal above all, they look for another, round whatever stands there now; and when there is none they
// are left to come as they do where there is no fence, for a while, and then look again.
//   const T = makeThrough({ isle, plans, partner, target, shapes, lab, wet, top, played, gates })      gates: gates.js, whose shut waits until nobody is in the way (left out: it shuts at once); target(): [x, z] where they are going (you, or the lab's door while you are inside);
//        shapes(from, to): what stands there now to be walked round, animals, and a gate's open leaf too (walk.js still); top: their fastest, metres a second
//   T.step(dt) -> { to: [x, z] | null, v, face, look: null } while it leads them, or null: nothing is in the way
//   T.kept: a fence is between you and they have found no way to you (comes.js, follow.js: after a good while they go on from your own tracks, where nobody sees it)
import { beside, makeWay } from './pens.js?v=2';

const EACH = 0.35, AGAIN = 1.6, OPENS = 0.55, NEAR = 1.35;      // (seconds between two looks; how far the one they follow may move before the way is found again; seconds a leaf takes to be out of the way; how near a gate they open it)
// (held: seconds of meaning to walk and hardly moving, under `share` of the way they should have come, that are taken for being held up; tries: other ways looked for before they are left to it; rest: seconds of that; none: seconds before a way is looked for again where none was found)
const HELD = { secs: 0.8, share: 0.3, tries: 3, rest: 6, none: 1.5 };
const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
export const crosses = (a, b, p, q) => side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0;
export function makeThrough({ isle, plans, partner, target, shapes = () => [], lab = null, wet = null, top = 5.9, played = () => {}, gates = null }) {
  const shuts = (P) => { if (gates) { gates.shut(P); return; } isle().fence.shut(P.id); plans.look(); played('gate shuts', P); }, opens = (P, p) => { if (gates) { gates.open(P, p); return; } isle().fence.open(P.id, p); plans.look(); played('gate opens', P); };
  let looked = 0, way = null, goal = null, at = null, G = null, was = null, meant = 0, held = 0, tries = 0, rest = 0, kept = false; const pos = () => [partner.pos.x, partner.pos.z], stands = () => plans.runs.flatMap((R) => R.pieces.filter((p) => p.built));
  function find(L, from, to) {
    const walls = L.filter((p) => !p.gate), gates = L.filter((p) => p.gate); way = makeWay({ from, to, walls: walls.map((p) => [p.a, p.b]), gates: gates.map((p) => [p.a, p.b]), shapes: shapes(from, to), lab, wet }); goal = to; at = 0; if (way) for (const w of way) if (w.gate >= 0) w.piece = gates[w.gate]; return way;
  }
  // where they go just now, or null: nothing is in the way, or there is no way
  function lead(dt, p) {
    // (at a gate: opened, and gone through to the far side; then shut again, if it was, once they are clear of it)
    if (G) {
      G.t += dt; const [x, z] = G.far, d = Math.hypot(x - p[0], z - p[1]), P = G.piece; if (d < 0.35 || G.t > 6) { if (G.shut && d < 1) { const t = target(), l = P.b[0] - P.a[0], m = P.b[1] - P.a[1], n = Math.hypot(l, m) || 1, off = Math.abs((t[0] - P.a[0]) * m / n - (t[1] - P.a[1]) * l / n); if (off > 0.8 || Math.hypot(t[0] - (P.a[0] + P.b[0]) / 2, t[1] - (P.a[1] + P.b[1]) / 2) > 2) shuts(P); } G = null; way = null; looked = 0; return { to: null, v: 0, face: null, look: null }; }
      if (G.t < G.wait) return { to: null, v: 0, face: Math.atan2(x - p[0], z - p[1]), look: null }; return { to: G.far, v: 1.7, face: null, look: null };
    }
    if ((looked -= dt) <= 0) {
      looked = EACH; const L = stands(), to = target(), cut = L.some((q) => crosses(q.a, q.b, p, to)); if (!cut) { way = null; tries = 0; kept = false; return null; } if (way && Math.hypot(goal[0] - to[0], goal[1] - to[1]) > AGAIN) way = null; if (!way && !find(L, p, to)) { looked = HELD.none; kept = true; }
    }
    if (!way || !way.length) return null; const W = way[at]; if (!W) { way = null; return null; }
    if (W.piece) { const [a, b] = beside([W.piece.a, W.piece.b], 0.95), near = Math.hypot(a[0] - p[0], a[1] - p[1]) < Math.hypot(b[0] - p[0], b[1] - p[1]) ? a : b, far = near === a ? b : a, d = Math.hypot(near[0] - p[0], near[1] - p[1]); if (d > NEAR && !W.there) return { to: near, v: Math.min(top, 1.5 + d * 0.5), face: null, look: null }; const now = isle().fence.run(W.piece.id.split('.')[0])?.pieces.find((q) => q.id === W.piece.id), shut = !!now && !now.open; if (shut) opens(W.piece, p); G = { piece: W.piece, far, shut, t: 0, wait: shut ? OPENS : 0 }; return { to: null, v: 0, face: Math.atan2(far[0] - p[0], far[1] - p[1]), look: null }; }
    const d = Math.hypot(W.x - p[0], W.z - p[1]), end = Math.hypot(goal[0] - p[0], goal[1] - p[1]); if (d < 0.45) { at++; return lead(0, p); } return { to: [W.x, W.z], v: Math.min(top, 1.4 + end * 0.45), face: null, look: null };
  }
  const T = {
    get way() { return way; }, get at() { return at; }, get leads() { return !!way || !!G; }, get kept() { return kept; },
    step(dt) {
      // (what they meant to do since the last picture, and did: held up at an open leaf nobody had told them of one stood with her nose against it for as long as you were on the other side)
      const p = pos(); if (was && meant > 0 && dt > 0 && !partner.turning?.on) held = Math.hypot(p[0] - was[0], p[1] - was[1]) < meant * dt * HELD.share ? held + dt : Math.max(0, held - 2 * dt); was = p; meant = 0;
      if (rest > 0) { rest -= dt; return null; }
      if (held > HELD.secs) { held = 0; if (G && G.shut) shuts(G.piece); G = null; way = null; looked = 0; if (++tries > HELD.tries) { tries = 0; rest = HELD.rest; kept = true; return null; } }
      const g = lead(dt, p); if (g && g.to) meant = g.v; return g;
    },
    forget() { way = null; G = null; looked = 0; was = null; meant = held = tries = rest = 0; kept = false; },
  };
  return T;
}
