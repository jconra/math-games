// UP FROM THE TABLE: you, or your partner, still in the chair you were picked in (people.js P.sitter), lean over your feet, rise, step out from between the chairs and stand clear of
// them (chairs.js GETS_UP, checked against the room by tests/who.test.mjs). The lean and its times are Pi Nebula's (seatsteps.js), the steps the walk everyone here walks.
//   const R = makeRising({ P, people, ways, at, heading, seat, stands })     seat: the chair's number; stands: true: on to the place you stop at (you); false: only out into the open (your partner)
//   R.sits          still in the chair          R.done: up, out, and let go: P is walked by whoever walks them
//   R.sit(dt, { look, do })                     in the chair, as on the slides
//   R.up(dt, { look, others })                  a frame of getting up and out; from its first call they are on their way
//   R.stand         where they will stop, in the world, and R.faces: the way they then look; R.side: 1 or -1, which side of the table
//   R.seen(dt)      where the view behind you takes you to be: there from the first, so that it goes one way only, and you walk into it
import * as THREE from 'three';
import { SIT, leanOf } from '../../pi-nebula/src/seatsteps.js';
import { STAND } from '../../pi-nebula/src/player.js';
import { GETS_UP, UP } from './chairs.js?v=1';
// pace: m/s out from the chairs; legs: by how much of the rise their legs are their own again
export const RISES = { pace: 1.25, legs: 0.8 };
const ss = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function makeRising({ P, people, ways, at, heading, seat, stands = true }) {
  const S = P.sitter, M = P.moves, G = GETS_UP[seat], point = ([x, z]) => at([x, 0, z]), out = [...G.out, ...(stands ? [G.stand] : [])].map(point), step = { move: 'rise', secs: SIT.rise }; let t = 0, i = 0, k = 0, from = null, legs = 1; const at3 = new THREE.Vector3();
  const before = S.at.clone().add(new THREE.Vector3(Math.sin(S.heading) * UP.before, 0, Math.cos(S.heading) * UP.before)), free = (pos, dx, dz) => { pos.x += dx; pos.z += dz; return Math.hypot(dx, dz); };
  P.low = 1;
  const R = {
    sits: true, done: false, stand: point(G.stand), faces: heading(G.faces), side: Math.sign(G.stand[0]),
    seen(dt) { if (!R.done) return at3.copy(R.stand); k = Math.min(1, k + dt / 0.5); return k < 1 ? at3.lerpVectors(R.stand, P.pos, ss(k)) : P.pos; },
    sit(dt, say) { S.step(dt, say); },
    up(dt, { look = null, others = [] } = {}) {
      if (R.done) return false;
      if (t < SIT.rise) {
        if (R.sits) { R.sits = false; from = { h: S.heading + S.turned }; M.sitting = false; M.talk = null; M.hold = null; M.bow = 0; P.c.play(STAND, { fade: SIT.rise * 0.8 }); P.clip = STAND; }
        t += dt; const u = Math.min(1, t / SIT.rise), e = ss(u); P.pos.lerpVectors(S.at, before, e).setY(P.drawnY); P.heading = from.h + wrap(S.heading - from.h) * e; P.low = 1 - e; M.lean = u < 1 ? leanOf(step, u) : 0;
        if (M.bed) { M.bed.legs = M.bed.footK = legs = 1 - ss(u / RISES.legs); if (legs <= 0) M.bed = null; }
        P.c.root.position.set(P.pos.x, P.drawnY, P.pos.z); P.c.root.rotation.set(0, P.heading, 0); people.heed(P, look); P.c.update(dt); return true;
      }
      // (between the chairs there is less room than a walker keeps to a thing: this way is known to be clear, and nothing holds them on it)
      P.low = 0; const q = out[i], last = i === out.length - 1, d = Math.hypot(q.x - P.pos.x, q.z - P.pos.z);
      if (d < (last ? stands ? 0.07 : 0.3 : 0.26)) { if (!last) i++; else { R.done = true; people.heed(P, look); if (stands) people.walk(dt, P, null, 0, { face: R.faces, others }); return false; } }
      const was = Object.getOwnPropertyDescriptor(ways, 'move'); ways.move = free; try { people.walk(dt, P, [out[i].x, out[i].z], last && stands ? Math.max(0.35, Math.min(RISES.pace, d * 2.2)) : RISES.pace, { others }); } finally { if (was) Object.defineProperty(ways, 'move', was); else delete ways.move; }
      people.heed(P, look); return true;
    },
  };
  return R;
}
