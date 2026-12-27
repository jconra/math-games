// SOMETHING AT THE WALL, as it is seen, heard and told from inside (danger.js): the logs it claws shake and knock, splinters and a little dust fly on both sides, it catches the top in a leap and looks
// over (labs/dino/minding.js draws that), and your partner looks there and says so, with where it is in a few words on the screen. Where animals go and what they try is the simulation's; what a wall
// does when it is struck is isle.fence.struck. Each blow is heard and seen on the frame it lands, once. The numbers: rules_danger.js `clawed`.
//   const W = makeClawed(G, { M, line })      W.on(e) -> true if that event of isle.minds was its      W.heard   where your partner looks just now, or null      W.step(dt)
import { DANGER } from './rules_danger.js?v=3';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// (what it is made of, as far as claws and weight go: the gate of a stone wall is of logs)
export const madeOf = (look, gate = false) => (/stone/.test(look) && !gate ? 'stone' : /steel|iron|electric/.test(look) ? 'steel' : 'wood');
// (which side of you a place is: yaw the way the view looks, a heading, 0 along +z)
export const sideOf = (dx, dz, yaw) => { const a = wrap(Math.atan2(dx, dz) - yaw); return Math.abs(a) < 0.6 ? '' : Math.abs(a) > 2.2 ? 'behind you' : a < 0 ? 'on your right' : 'on your left'; };
export const wordsOf = (gate, side) => `Something is at the ${gate ? 'gate' : 'wall'}${side ? ', ' + side : ''}`;

export function makeClawed(G, { M, line }) {
  const { isle, sounds, carry, me, view } = G, C = DANGER.clawed, spot = { x: 0, y: 0, z: 0 }; let t = 0, told = -99, until = -1;
  const bits = () => isle.felled?.bits, PALE = [0.74, 0.6, 0.42], BARK = [0.36, 0.28, 0.2], GREY = [0.6, 0.58, 0.54];
  // (splinters and dust, so high over the ground, on both faces of it: the inner one is what you see from the yard)
  function burst(w, high, n, dust) {
    const B = bits(); if (!B) return; const stone = madeOf(w.look, w.gate) !== 'wood'; for (const s of [0.34, -0.34]) { const x = w.at[0] + w.n[0] * s, z = w.at[2] + w.n[1] * s, at = [x, w.at[1] + high, z], ground = isle.heightAt(x, z); if (stone) { if (dust) B.puff({ at, r: 0.2, n: dust, colour: GREY, chips: 2, chip: GREY, ground, push: 0.35 }); continue; } B.puff({ at, r: 0.22, n: dust, colour: PALE.map((v) => v * 0.8), chips: n, chip: PALE, ground, push: 0.5 }); B.puff({ at, r: 0.2, n: 0, chips: Math.round(n * 0.6), chip: BARK, ground, push: 0.42 }); }
  }
  const from = (e) => { const a = M.of(e.id) || (e.x === undefined ? null : e); return a ? [a.x, a.z] : null; };          // (where it stands itself: some events give the piece's own middle)
  function tells(w) {
    const dx = w.at[0] - me.pos.x, dz = w.at[2] - me.pos.z, d = Math.hypot(dx, dz); Object.assign(spot, { x: w.at[0], y: w.at[1] + 1.8, z: w.at[2] }); until = t + C.looks; if (d > C.far || t - told < C.every) return; told = t; const side = sideOf(dx, dz, view.yaw); carry.word(wordsOf(w.gate, side), C.word); line(side === 'behind you' && d < C.near ? 'behind you' : 'what was that', C.every);
  }
  const W = {
    get heard() { return t < until ? spot : null; },
    on(e) {
      if (!['claw', 'rake', 'top', 'lands', 'lean', 'leant'].includes(e.what)) return false; const F = isle.fence, f = from(e);
      if (e.what === 'claw') { const w = F.wall(e.piece); if (w) tells({ ...w, at: [(w.a[0] + w.b[0]) / 2, w.a[1], (w.a[2] + w.b[2]) / 2] }); return true; }
      if (e.what === 'lands') { const y = isle.heightAt(e.x, e.z); bits()?.puff({ at: [e.x, y + 0.08, e.z], r: 0.45, n: 7, ground: y, push: 0.5 }); return true; }
      if (e.what === 'leant') return false;          // (whether it gives is bigone.js's)
      const [k, high, n, dust, hold] = C[e.what], w = F.struck(e.piece, { from: f, k, hold }); if (!w) return true; const at = { x: w.at[0], y: w.at[1] + Math.min(high, w.tall), z: w.at[2] };
      burst(w, Math.min(high, w.tall - 0.1), n, dust); sounds.play('claws on wood', { at, k: (e.what === 'lean' ? 0.45 : 1) * (madeOf(w.look, w.gate) === 'wood' ? 1 : 0.5) }); if (e.what === 'lean') tells(w); return true;
    },
    // (a piece that gives: said just before it is taken down, so that it goes over inwards as it breaks)
    gives(id, e) { const w = isle.fence.struck(id, { from: from(e), topple: C.topple }); if (w) for (const high of [0.5, 1.2, 1.9]) burst(w, high, 14, 5); },
    step(dt) { t += dt; },
  };
  return W;
}
