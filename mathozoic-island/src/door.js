// THE CONTROL ROOM'S DOOR BY HAND, once the power is out: pushed open and pulled shut, moving as its sounds have it (Sound Lab: DINO — DOOR
// PUSHED OPEN, DOOR PULLED SHUT): it sticks, gives, slides and slows to its stop. Plain numbers, no page (tests/door.test.mjs).
export const DOOR = { open: 1.5, shut: 1.25, sticks: 0.35, stuck: 0.05, slows: 1.3, near: 1.75, room: 0.48, others: [0.36, 0.9], away: 2.3 };
// (room: how far from it you stand, at least, to shut it: a little less than where your hands take you to, hand.js stand. others: in the doorway, along the way through it and across: someone beside its frame is not in its way)
// how far open (0 to 1) it is t seconds after it is pushed, and after it is pulled
export function openAt(t) {
  const D = DOOR; if (t <= 0) return 0; if (t >= D.open) return 1; if (t < D.sticks) return D.stuck * (t / D.sticks) ** 2;
  // (at one speed, then slowing evenly to a stop: v so that the whole of it adds up to 1)
  const go = D.slows - D.sticks, slow = D.open - D.slows, v = (1 - D.stuck) / (go + slow / 2); if (t < D.slows) return D.stuck + v * (t - D.sticks); const s = t - D.slows; return D.stuck + v * go + v * (s - s * s / (2 * slow));
}
export function shutAt(t) { const u = Math.max(0, Math.min(1, t / DOOR.shut)); return 1 - (u < 0.25 ? 2 * u * u : 0.125 + (u - 0.25) * 0.875 / 0.75); }   // (begun gently, home with a knock)
// a door moved by hand. .use() starts it the other way (nothing while it moves), .step(dt) -> how far open; .moving, .open (where it is going)
export function makeDoor() {
  const D = { open: false, moving: false, t: 0, at: 0, use() { if (D.moving) return false; D.open = !D.open; D.moving = true; D.t = 0; return true; }, step(dt) { if (!D.moving) return D.at; D.t += dt; D.at = D.open ? openAt(D.t) : shutAt(D.t); if (D.t >= (D.open ? DOOR.open : DOOR.shut)) D.moving = false; return D.at; },
    // (told where you are, in the plan; `just` until you have stepped away or gone through)
    just: false, side: 0, where(p, door) { const s = Math.sign(p[1] - door[1]); if (D.moving) { if (!D.just) { D.just = true; D.side = s; } } else if (D.just && (s !== D.side || Math.hypot(p[0] - door[0], p[1] - door[1]) > DOOR.away)) D.just = false; return D.just; } };
  return D;
}
// may the sign be shown, and what it says: 'open', 'shut' or null. (just: you moved it yourself and have stood there since: you are not at once
// asked to undo it. p: you in the lab's own plan, metres: the door stands across z = door[1];
// facing: how squarely you look at it, 1 straight; still: you are not walking; others: everybody else, in the plan too)
export function offer({ door, moving, open, p, facing, still, just = false, others = [] }) {
  if (moving || just) return null; const dx = p[0] - door[0], dz = p[1] - door[1], d = Math.hypot(dx, dz); if (d > DOOR.near || facing < 0.45) return null;
  if (!open) return 'open';
  // (never shut on anyone, nor with your partner on the other side of it; and not offered to someone just walking through)
  if (!still || Math.abs(dz) < DOOR.room || others.some((q) => (Math.abs(q[1] - door[1]) < DOOR.others[0] && Math.abs(q[0] - door[0]) < DOOR.others[1]) || Math.sign(q[1] - door[1]) !== Math.sign(dz))) return null;
  return 'shut';
}
