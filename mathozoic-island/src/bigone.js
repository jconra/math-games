// THE BIG ONE IN THE STORM (danger.js; Scary): its steps are felt before anything of it is seen, a bolt shows its shape at the edge of the trees, it leans on the wall, and it puts its head in where the ball cut the
// building open, and can come no further. The game's maker: "I'd like to go all out with having a thunderstorm at night with a Tyrannosaurus stalking around your base."; "I don't even think it always has to be the
// same T-Rex." Where it goes and when it leans is the simulation's (people.js); here is what of that is heard, felt and broken. The numbers: rules_danger.js `lean`, `step`.
//   const R = makeBigOne(G, { M, runs, tell, line, safe, night })      R.on(e) -> true if that event of isle.minds was its      R.step(dt)  after the view has moved      R.back  it has been here before      R.shake  how much the picture shivers now, metres
import { DANGER } from './rules_danger.js?v=1';

export const madeOf = (look) => (/stone/.test(look) ? 'stone' : /steel|iron|electric/.test(look) ? 'steel' : 'wood');
// (how much a step so far off is felt: all of it beside you, a third at a third of the way, nothing beyond)
export const felt = (d, far = DANGER.step.far) => Math.max(0, 1 - d / far) ** 2;
export function makeBigOne(G, { M, runs, tell, line, safe, night }) {
  const { isle, sounds, me, camera, view, carry } = G, tries = new Map(), C = DANGER; let amp = 0, t = 0, since = 9, struck = -99, told = 0, wet = 0;
  function lean(e) {
    const id = String(e.piece).replace(/[ablm]$/, ''); let p = null, look = ''; for (const r of runs()) for (const q of r.pieces) if (q.id === id) { p = q; look = q.look || r.look || ''; } if (!p) return;
    const kind = madeOf(look), most = C.lean[kind], n = (tries.get(id) || 0) + 1, at = { x: (p.a[0] + p.b[0]) / 2, y: isle.heightAt(p.a[0], p.a[2]) + 1.4, z: (p.a[2] + p.b[2]) / 2 }, gives = most > 0 && n >= most; tries.set(id, n); tell({ what: 'wall', piece: id, gave: gives, kind });
    if (gives) { tries.delete(id); sounds.play('wood gives', { at }); setTimeout(() => isle.fence.takeDown([id]), 160); bump(0.8, at); line('look out', 5); }
  }
  const off = (e) => Math.hypot(e.x - me.pos.x, e.z - me.pos.z), bump = (k, at) => { const f = felt(at ? off(at) : 0) * k; if (f > amp * Math.exp(-since * 7)) { amp = f; since = 0; } };
  const R = {
    back: false, get shake() { return amp * Math.exp(-since * 7) * C.step.shake; },
    on(e) {
      if (e.what === 'step') { const d = off(e); if (d < C.step.far * 1.6) { sounds.play('big step', { at: { x: e.x, y: isle.heightAt(e.x, e.z), z: e.z }, k: Math.min(1, e.kg / 5000) * (e.k || 1) }); bump(Math.min(1, e.kg / 6000), e); } return true; }
      if (e.what === 'leant') { lean(e); return true; } if (e.what === 'lean') { const p = e.x === undefined ? null : { x: e.x, z: e.z }; if (p) sounds.play('claws on wood', { at: { x: p.x, y: isle.heightAt(p.x, p.z) + 1.4, z: p.z }, k: 0.45 }); return true; }
      if (e.what === 'edge') {          // (it stands at the edge of the trees: a bolt, so that it is seen, if you look that way at all)
        const n = night(); if (R.back && n.name && told !== n.day) { told = n.day; carry.word(`${n.name} is back`, 4); } if (t - struck > 25) { const x = e.x - me.pos.x, z = e.z - me.pos.z, d = Math.hypot(x, z) || 1; if ((x * Math.sin(view.yaw) + z * Math.cos(view.yaw)) / d > 0.3 || d < 30) { struck = t; isle.weather?.strike?.(true); } } line(safe(me.pos) ? 'stay quiet' : 'get inside', 25); return true;
      }
      if (e.what === 'head in') { line('stay quiet', 20); return true; } return false;
    },
    step(dt) { t += dt; since += dt; const s = R.shake; if (s > 0.0004) { camera.position.y += s * Math.sin(since * 46); camera.position.x += s * 0.4 * Math.sin(since * 31 + 1); camera.updateMatrixWorld(); } const w = Math.min(1, amp * Math.exp(-since * 2.6) * 1.6); if (isle.weather && isle.weather.shiver && (w > 0.01 || wet)) isle.weather.shiver(wet = w > 0.01 ? w : 0); },
    // (nobody is on foot: no trembling is left standing in the puddles under the plan)
    rest() { amp = 0; if (wet) { wet = 0; isle.weather?.shiver?.(0); } },
  }; return R;
}
