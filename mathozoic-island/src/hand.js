// YOUR HANDS TO THE DOOR: asked to push it open or pull it shut, you step up to it, turn to it and put a hand to each leaf; it starts as they
// touch it, and they go with the leaves as far as arms reach. All in the lab's own plan, metres. Plain numbers, no page (tests/hand.test.mjs).
//   const H = makeHands({ door: [x, z], half })      the doorway's middle, and half its width (each leaf slides that far aside)
//   H.begin(p, open)                                 you at p; open: to be opened (else shut)
//   H.step(dt, { p, at, off }) -> { to, v, face, touch, hands, share }      at: how far open the door is (0 to 1); off: radians you still are from
//        facing it. to: where to walk at v (null: stand); face: which way, +1 along z or -1; touch: true once, on the frame the hands are on it;
//        hands: [your left, your right] as [x, y, z] (y over the floor) or null; share: how much they are on it. H.on while it lasts; H.let(): let go
export const HANDS = { stand: 0.56, near: 0.1, late: 1.3, v: 1.25, reach: 0.3, high: 1.12, in: 0.1, far: 0.5, rest: 0.28, facing: 0.3 };
export function makeHands({ door, half }) {
  const H = { on: false }, out = { to: null, v: 0, face: 1, touch: false, hands: null, share: 0 }; let s = 1, x = 0, open = true, t = 0, step = '', let_ = 0;
  H.begin = (p, o) => { H.on = true; open = o; s = Math.sign(p[1] - door[1]) || 1; x = Math.max(-0.12, Math.min(0.12, p[0] - door[0])); t = 0; let_ = 0; step = 'go'; };
  H.let = () => { if (H.on) let_ ||= 1e-6; };
  H.step = (dt, { p, at, off = 0 }) => {
    const D = HANDS; out.touch = false; out.to = null; out.v = 0; out.face = -s; out.hands = null; out.share = 0; if (!H.on) return out; t += dt; const to = [door[0] + x, door[1] + s * D.stand], d = Math.hypot(p[0] - to[0], p[1] - to[1]);
    if (step === 'go') { if (let_) { H.on = false; return out; } if ((d < D.near && Math.abs(off) < D.facing) || t > D.late) { step = 'reach'; t = 0; } else if (d >= D.near) { out.to = to; out.v = Math.min(D.v, 0.3 + d * 2.4); } }
    if (step === 'reach' && t >= D.reach) { step = 'with'; t = 0; out.touch = true; }
    if (step !== 'go') {
      // (each hand a little out from the leaf's inner edge: with it as it slides away, till the arm is out; waiting for it there as it comes in)
      const edge = half * at + D.in, w = Math.min(D.far, edge); if (step === 'with' && !let_ && (open ? edge > D.far + 0.06 : at < 0.02 && t > 0.3)) let_ = 1e-6; if (let_) let_ += dt; if (let_ > D.rest) { H.on = false; return out; }
      const y = D.high + (open ? 0.03 * Math.min(1, at * 3) : 0), z = door[1] + s * 0.07; out.share = let_ ? 1 - let_ / D.rest : 1;
      out.hands = [[door[0] - s * w, y, z], [door[0] + s * w, y, z]];             // (your left is toward +x as you face along +z)
    }
    return out;
  };
  return H;
}
