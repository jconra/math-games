// SOMETHING AT THE WALL, as it is seen, heard and told from inside (danger.js): the logs it claws shake and knock, splinters and a little dust fly on both sides, it catches the top in a leap and looks
// over (labs/dino/minding.js draws that), and your partner looks there and says so, with where it is in a few words on the screen. Where animals go and what they try is the simulation's; what a wall
// does when it is struck is isle.fence.struck. Each blow is heard and seen on the frame it lands, once. The numbers: rules_danger.js `clawed`.
// EACH BLOW TAKES SOMETHING OF THE PIECE (rules_danger.js `wear`; how much there is of it: labs/dino/fence.js STRONG), on the frame it is seen, and at nothing it gives way, inwards: "B: now and then: a piece they have
// clawed at for a long time gives way, and you mend it". Not on Friendly. Mending: mend.js.
//   const W = makeClawed(G, { M, line, tell })      W.wears(id, what, e) -> what is left of it, 0 as it gives way, null: nothing was taken (what: a name in `wear`; whatever else is to strike a wall one day comes in here)
//   W.on(e) -> true if that event of isle.minds was its      W.heard   where your partner looks just now, or null      W.step(dt)
import { DANGER } from './rules_danger.js?v=12';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// (what it is made of, as far as claws and weight go: the gate of a stone wall is of logs)
export const madeOf = (look, gate = false) => (/stone/.test(look) && !gate ? 'stone' : /steel|iron|electric/.test(look) ? 'steel' : 'wood');
// (which side of you a place is: yaw the way the view looks, a heading, 0 along +z)
export const sideOf = (dx, dz, yaw) => { const a = wrap(Math.atan2(dx, dz) - yaw); return Math.abs(a) < 0.6 ? '' : Math.abs(a) > 2.2 ? 'behind you' : a < 0 ? 'on your right' : 'on your left'; };
const AWAY = new Set(['off', 'struck', 'lit', 'faced', 'sees', 'falls', 'goes']);
export const wordsOf = (gate, side) => `Something is at the ${gate ? 'gate' : 'wall'}${side ? ', ' + side : ''}`;

export function makeClawed(G, { M, line, tell = () => {} }) {
  const { isle, sounds, carry, me, view } = G, C = DANGER.clawed, C2 = DANGER.wear, spot = { x: 0, y: 0, z: 0 }; let t = 0, told = -99, until = -1;
  const bits = () => isle.felled?.bits, PALE = [0.74, 0.6, 0.42], BARK = [0.36, 0.28, 0.2], GREY = [0.6, 0.58, 0.54];
  // (splinters and dust, so high over the ground, on both faces of it: the inner one is what you see from the yard)
  function burst(w, high, n, dust) {
    const B = bits(); if (!B) return; const stone = madeOf(w.look, w.gate) !== 'wood'; for (const s of [0.34, -0.34]) { const x = w.at[0] + w.n[0] * s, z = w.at[2] + w.n[1] * s, at = [x, w.at[1] + high, z], ground = isle.heightAt(x, z); if (stone) { if (dust) B.puff({ at, r: 0.2, n: dust, colour: GREY, chips: 2, chip: GREY, ground, push: 0.35 }); continue; } B.puff({ at, r: 0.22, n: dust, colour: PALE.map((v) => v * 0.8), chips: n, chip: PALE, ground, push: 0.5 }); B.puff({ at, r: 0.2, n: 0, chips: Math.round(n * 0.6), chip: BARK, ground, push: 0.42 }); }
  }
  const from = (e) => { const a = M.of(e.id) || (e.x === undefined ? null : e); return a ? [a.x, a.z] : null; };          // (where it stands itself: some events give the piece's own middle)
  function tells(w) {
    const dx = w.at[0] - me.pos.x, dz = w.at[2] - me.pos.z, d = Math.hypot(dx, dz); Object.assign(spot, { x: w.at[0], y: w.at[1] + 1.8, z: w.at[2] }); until = t + C.looks; if (d > C.far || t - told < C.every) return; told = t; const side = sideOf(dx, dz, view.yaw); carry.word(wordsOf(w.gate, side), C.word); line(side === 'behind you' && d < C.near ? 'behind you' : 'what was that', C.every);
  }
  // ---- what it takes of the wood ---- a bout of claws is told of as it begins, and each time they are seen to rake a share of it goes; what was not seen (the page asleep, a frame missed) goes at its end
  const owed = new Map(), few = Math.max(1, Math.ceil(C2.claw / 3));
  function take(id, piece, n, e) {
    if (!(n > 0) || M.setting?.() === 'friendly') return null; const q = isle.fence.hurt?.(piece, n); if (!q) return null; if (q.left > 0) return q.left; const w = isle.fence.wall(q.id), at = w && { x: (w.a[0] + w.b[0]) / 2, y: w.a[1] + 1.4, z: (w.a[2] + w.b[2]) / 2 };
    sounds.play(w && madeOf(w.look, w.gate) !== 'wood' ? 'piece down' : 'wood gives', { at }); W.gives(q.id, e); tell({ what: 'wall', piece: q.id, gave: true, kind: madeOf(w.look, w.gate) }); setTimeout(() => isle.fence.takeDown([q.id]), 160); line('look out', 5); G.saved?.(); return 0;
  }
  const pay = (id, all = true) => { const o = owed.get(id); if (!o) return null; const n = all ? o.n : Math.min(o.n, few); o.n -= n; if (o.n <= 0) owed.delete(id); return take(id, o.piece, n, { id }); }, owes = (e, what) => { pay(e.id); if (e.piece) owed.set(e.id, { piece: e.piece, n: C2[what], t }); };
  const W = {
    wears: (id, what, e = {}) => take(e.id, id, C2[what], e),
    get heard() { return t < until ? spot : null; },
    on(e) {
      if (AWAY.has(e.what)) owed.delete(e.id);          // (driven off in the middle of it)
      // (one feels its way along it: a push, and the logs creak. And one has found a way in: where, in words as well)
      if (e.what === 'press') { const S = DANGER.scout, w = isle.fence.struck(e.piece, { from: from(e), k: S.push, hold: 0 }); if (w) sounds.play('fence pushed', { at: { x: w.at[0], y: w.at[1] + 1.1, z: w.at[2] }, k: S.k * (madeOf(w.look, w.gate) === 'wood' ? 1 : 0.5) }); return true; }
      if (e.what === 'found') { const S = DANGER.scout.found, y = isle.heightAt(e.x, e.z) + 1, dx = e.x - me.pos.x, dz = e.z - me.pos.z; sounds.play('raptor found it', { at: M.mouth?.(e.id) || { x: e.x, y, z: e.z } }); if (Math.hypot(dx, dz) < S.far) { Object.assign(spot, { x: e.x, y: y + 0.6, z: e.z }); until = t + C.looks; const side = sideOf(dx, dz, view.yaw); carry.word('A raptor has found a way in' + (side ? ', ' + side : ''), S.word); line(side === 'behind you' ? 'behind you' : 'look out', 4); } return true; }
      if (e.what === 'peeks') { if (Math.hypot(e.x - me.pos.x, e.z - me.pos.z) < DANGER.scout.peeks) { Object.assign(spot, { x: e.x, y: isle.heightAt(e.x, e.z) + 1.4, z: e.z }); until = t + C.looks; line('look out', 14); } return true; }
      if (e.what === 'leap') { owes(e, 'top'); return false; } if (!['claw', 'rake', 'top', 'lands', 'lean', 'leant'].includes(e.what)) return false; const F = isle.fence, f = from(e);
      if (e.what === 'claw') { owes(e, 'claw'); const w = F.wall(e.piece); if (w) tells({ ...w, at: [(w.a[0] + w.b[0]) / 2, w.a[1], (w.a[2] + w.b[2]) / 2] }); return true; }
      if (e.what === 'lands') { const y = isle.heightAt(e.x, e.z); bits()?.puff({ at: [e.x, y + 0.08, e.z], r: 0.45, n: 7, ground: y, push: 0.5 }); return true; }
      if (e.what === 'leant') return false;          // (whether it gives is bigone.js's)
      const [k, high, n, dust, hold] = C[e.what], w = F.struck(e.piece, { from: f, k, hold }); if (!w) return true; const at = { x: w.at[0], y: w.at[1] + Math.min(high, w.tall), z: w.at[2] };
      burst(w, Math.min(high, w.tall - 0.1), n, dust); sounds.play('claws on wood', { at, k: (e.what === 'lean' ? 0.45 : 1) * (madeOf(w.look, w.gate) === 'wood' ? 1 : 0.5) }); if (e.what === 'lean') tells(w); if (e.what === 'rake') pay(e.id, false); else if (e.what === 'top') pay(e.id); return true;
    },
    // (a piece that gives: said just before it is taken down, so that it goes over inwards as it breaks)
    gives(id, e) { const w = isle.fence.struck(id, { from: from(e), topple: C.topple }); if (w) for (const high of [0.5, 1.2, 1.9]) burst(w, high, 14, 5); },
    step(dt) { t += dt; for (const [id, o] of [...owed]) if (t - o.t > 4.5) pay(id); },
  };
  return W;
}
