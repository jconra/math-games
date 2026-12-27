// A GATE NEVER SHUTS THROUGH ANYBODY, you, your partner or an animal: asked to shut, it waits until its doorway and the ground its leaves swing over are clear, and shuts by itself then. A leaf already
// on its way stops before whoever steps into it, and goes on when they have gone (labs/dino/fencing.js W.held asks `bodies`). Used by build.js (your key at a gate) and through.js (your partner's hand).
//   const G = makeGates({ isle, people, played, changed })      isle(): the island; people(): [[x, z, r], ...] you and your partner; played(name, piece): its sound begins this frame; changed(): it stands otherwise
//   G.use(piece, from) -> what it did: 'opens' | 'shuts' | 'waits' (it shuts when they are clear) | 'stays' (it was waiting: it stays open)
//   G.open(piece, from), G.shut(piece)      G.waits(id) -> null, or who it waits for: 'you' | 'partner' | 'animal'      G.step(dt) each frame
const EACH = 0.12, ROOM = 0.12;          // (seconds between two looks at a doorway waited for; how much more than its own thickness is left to each, metres)
export const REACH = 6;
// (a long animal is a row of rounds along it, as wide as it is)
export const roundsOf = (a) => { const r = a.wide / 2, half = Math.max(0, a.half || 0), n = Math.max(0, Math.ceil(half / Math.max(0.3, r))), out = []; for (let i = -n; i <= n; i++) out.push([a.x + Math.sin(a.heading) * half * (n ? i / n : 0), a.z + Math.cos(a.heading) * half * (n ? i / n : 0), r]); return out; };
export function makeGates({ isle, people = () => [], played = () => {}, changed = () => {} }) {
  const waiting = new Map(), F = () => isle().fence, mid = (p) => [(p.a[0] + p.b[0]) / 2, (p.a[p.a.length - 1] + p.b[p.b.length - 1]) / 2], now = (id) => F().run(id.split('.')[0])?.pieces.find((q) => q.id === id); let looked = 0;
  // everybody by a gate: [x, z, r, who]
  const by = (p) => { const [x, z] = mid(p), L = people().map((q, i) => [q[0], q[1], q[2], i ? 'partner' : 'you']); for (const a of isle().near?.(x, z, REACH).animals || []) if (!(a.air > 2)) for (const q of roundsOf(a)) L.push([...q, 'animal']); return L; };
  const who = (p) => by(p).find(([x, z, r]) => F().inWay(p.id, 0, x, z, r + ROOM))?.[3] || null;
  const G = {
    open(p, from) { waiting.delete(p.id); const q = now(p.id); if (!q || q.open || !F().open(p.id, from)) return null; played('gate opens', p); changed(); return 'opens'; },
    shut(p) { const q = now(p.id); if (!q || !q.open) { waiting.delete(p.id); return null; } const w = who(p); if (w) { waiting.set(p.id, { p, w }); return 'waits'; } waiting.delete(p.id); F().shut(p.id); played('gate shuts', p); changed(); return 'shuts'; },
    use(p, from) { const q = now(p.id); if (!q) return null; if (!q.open) return G.open(p, from); if (waiting.has(p.id)) { waiting.delete(p.id); return 'stays'; } return G.shut(p); },
    waits: (id) => waiting.get(id)?.w || null, get waiting() { return waiting.size; },
    step(dt) { F().bodies ||= by; if (!waiting.size || (looked -= dt) > 0) return; looked = EACH; for (const { p } of [...waiting.values()]) G.shut(p); },
  };
  return G;
}
