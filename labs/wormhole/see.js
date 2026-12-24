// WHICH ROOMS ARE DRAWN (plain numbers, no three.js, so the tests read it as it is). A room whose walls the ball left
// whole is seen only through its own openings, as a person sees (the station's rule, pi-nebula/kit/seethrough.js), and
// from inside such a room nothing else is; so:
//   before the experiment   indoors: the room the eye is in and what shows through its open doors and the control room's
//                           window; outdoors: the outside of the building, and what shows through the lobby's glass front;
//                           indoors with that front in view, the yard too (`yard`: of the outside, only what is before the front)
//   after it                the cut-open rooms and the outside are always there, the whole rooms only when an open door shows
// With the roof lifted off, or the eye up in a ceiling, everything is drawn.
import { roomsSeen, screenRect, cut, SCREEN } from '../../pi-nebula/kit/seethrough.js';
import { PLAN, ROOF, inFoot, whole } from './plan.js?v=3';

export const ROOMS = [...PLAN.rooms.map((r) => r.id), 'hall'];
export const PORTALS = [...PLAN.doors.map(([x, z, way, a, b]) => ({ a, b, door: [x, z], box: way === 'h' ? [[x - 0.55, 0, z - 0.25], [x + 0.55, 2.25, z + 0.25]] : [[x - 0.25, 0, z - 0.55], [x + 0.25, 2.25, z + 0.55]] })),
  { a: 'control', b: 'machine', box: [[-1.72, PLAN.window.y[0], PLAN.window.z - 0.25], [1.72, PLAN.window.y[1], PLAN.window.z + 0.25]] }];
// the hallway's windows into the rooms beside it: what a person sees through them is drawn with them
for (const w of PLAN.windows) { const s = PLAN.pane.side, [y0, y1] = PLAN.pane.y, a = [w.from + s, w.to - s]; PORTALS.push({ a: 'hall', b: w.room, box: w.ax === 'x' ? [[a[0], y0, w.at - 0.25], [a[1], y1, w.at + 0.25]] : [[w.at - 0.25, y0, a[0]], [w.at + 0.25, y1, a[1]]] }); }
// the lobby's glass fronts: from the hallway into it, and from it to the yard ('out': the ground, the sky, what stands before its doors)
for (const w of PLAN.fronts) { const s = PLAN.front.side; PORTALS.push({ a: w.a, b: w.b, box: [[w.at - 0.25, 0, w.from + s], [w.at + 0.25, PLAN.front.y, w.to - s]] }); }
// the lab's own lights: on before the experiment; after it the power is out, unless asked for
export const lightsOn = (after, asked = false) => !after || !!asked;
export function roomAt(x, z) {
  const r = PLAN.rooms.find((q) => x >= q.x[0] && x <= q.x[1] && z >= q.z[0] && z <= q.z[1]); if (r) return r;
  const { outer: o } = PLAN.hall; return x >= o.x[0] && x <= o.x[1] && z >= o.z[0] && z <= o.z[1] ? PLAN.hall : null;
}
// eye { x, y, z }; pm: the camera's projection times its view (16 numbers); ball: { r, x, y, z }, or null before the
// experiment; roof: is it on; shut(portal): is a shut door in it -> { rooms: the ids drawn, out: is the outside drawn, yard: only as much of it as shows through the lobby }
export function seen({ eye, pm, ball = null, roof = true, shut = () => false }) {
  const all = { rooms: new Set(ROOMS), out: true }; if (!roof) return all;
  const closed = (P) => !!P.door && shut(P);                 // (the window never is)
  const at = roomAt(eye.x, eye.z), tall = at && at.h > 4 ? ROOF.tall : ROOF.low, isWhole = (id) => !ball || (id !== 'hall' && whole(ball, PLAN.rooms.find((r) => r.id === id), 0.3));
  if (inFoot(eye.x, eye.z) && eye.y < tall + 0.05 && (!at || eye.y > at.h - 0.02 || eye.y < 0)) return all;
  const inside = at && eye.y >= 0 && eye.y < at.h ? at.id : null;
  if (inside && isWhole(inside)) {
    const rooms = roomsSeen({ start: inside, portals: PORTALS, eye, pm, shut: closed }), yard = rooms.delete('out'); let out = false;
    if (ball && [...rooms].some((id) => !isWhole(id))) { out = true; for (const id of ROOMS) if (!isWhole(id)) rooms.add(id); }
    return { rooms, out: out || yard, yard: yard && !out };
  }
  // (from outdoors, in through the lobby's front, if the eye is on that side of it)
  if (!ball) { if (eye.x < PLAN.fronts.at(-1).at) return { rooms: new Set(), out: true }; const rooms = roomsSeen({ start: 'out', portals: PORTALS, eye, pm, shut: closed }); rooms.delete('out'); return { rooms, out: true }; }
  const rooms = new Set(ROOMS.filter((id) => !isWhole(id)));
  for (const P of PORTALS) { if (!P.door || shut(P) || isWhole(P.a) === isWhole(P.b)) continue; const r = screenRect(P.box, pm); if (r && cut(r, SCREEN)) { const id = isWhole(P.a) ? P.a : P.b; rooms.add(id); if (id === 'control' || id === 'machine') { rooms.add('control'); rooms.add('machine'); } } }
  return { rooms, out: true };
}
