// WHAT IS BUILT ON THE ISLAND, as a page asks for it (Mathozoic Island): isle.build. A building of any footprint stands on the island's own ground: you, your partner, the camera and the
// animals are stopped by it as by a piece of fence, no plant grows through it, and it is in the island's save, so that a run begins with it. What it LOOKS like is the page's own
// (mathozoic-island/src/stations.js). The sums are footprint.js's.
//   put(b)         { id, x, z, turn, w, d, tall, round } stands from now on -> true          take(id)   it is gone, and the plants come back
//   can(b)         could it stand there: { ok, why: [...], ids } (footprint.js); by the time it is built also `animal`: one is in the way (beast(b))
//   seat(b)        { y, low } the height it sits level at, and how far the ground falls away under it          list()   all of them       get(id)
import { canStand, bars, solids, seatOf, touches, plain, read } from './footprint.js?v=1';

export function makeBuilt({ L, saved = null, clearing = null, near, heightAt, waterDepthAt, post, plants = () => null, besides = () => [] }) {
  const B = new Map(), told = new Map(); let running = false; if (Array.isArray(saved)) for (const q of saved) { const b = read(q); if (b) B.set(b.id, b); }
  const list = () => [...B.values()], land = { heightAt, depthAt: waterDepthAt, lab: clearing && { x: clearing.x, z: clearing.z, r: clearing.r }, half: L.world / 2 - 2, around: near };
  function tell() { if (!running) return; const now = new Map(list().flatMap(solids).map((s) => [s[0], s])), put = [], take = []; for (const [id, s] of now) if (!told.has(id)) { put.push(s); told.set(id, s); } for (const id of [...told.keys()]) if (!now.has(id)) { take.push(id); told.delete(id); } if (put.length || take.length) post({ type: 'fence', put, take }); }
  const clear = () => plants()?.keepOut?.([...list(), ...besides()]);          // (besides: what else nothing low grows through, the dug earth round what somebody planted, and the nests)
  const api = {
    can: (b, others = list()) => canStand(b, { ...land, others }), beast: (b) => near(b.x, b.z, Math.hypot(b.w, b.d) / 2 + 1).animals.some((a) => a.air < 2 && touches(b, { x: a.x, z: a.z, r: a.wide / 2, heading: a.heading, half: a.half }, 0.15)),
    put(b) { if (B.has(b.id)) return false; B.set(b.id, { id: b.id, x: b.x, z: b.z, turn: b.turn || 0, w: b.w, d: b.d, tall: b.tall, round: !!b.round }); tell(); clear(); return true; }, take(id) { if (!B.delete(id)) return false; tell(); clear(); return true; },
    seat: (b) => seatOf(b, heightAt), list, get: (id) => B.get(id) || null,
  };
  return { api, clear, get any() { return B.size > 0; }, near(x, z, r) { const out = []; for (const b of B.values()) if (Math.hypot(b.x - x, b.z - z) < r + Math.hypot(b.w, b.d) / 2) out.push(...bars(b, heightAt)); return out; },
    // (as a run begins: what stands goes with its settings, with the fence's pieces; told of the rest from the moment its world is there)
    starts() { running = false; told.clear(); const all = list().flatMap(solids); for (const s of all) told.set(s[0], s); return all; }, began() { running = true; tell(); }, saved: () => (B.size ? { built: list().map(plain) } : {}) };
}
