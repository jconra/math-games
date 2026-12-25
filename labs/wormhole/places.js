// PLACES A GAME NEEDS, as plain numbers from the plan (no three.js): metres, x right, z down the page, y up from the floor. A
// `heading` is the way a person faces as Pi Nebula's walking has it (pi-nebula/src/player.js): 0 looks toward +z, a quarter turn
// toward +x. lab.js hands the same places out where the lab stands (lab.place, lab.heading).
import { PLAN, kept, radiusAt } from './plan.js?v=4';
import { KIT } from './place.js?v=1';
import { furnish } from './rooms/conf.js?v=3';

const Q = Math.PI / 2, tidy = (v) => +v.toFixed(4), wrap = (a) => tidy(Math.atan2(Math.sin(a), Math.cos(a)));
// (a thing's own place and turn, its nudge and the few degrees in its variant's name counted)
const stood = (p) => { const o = p.off || [0, 0, 0], c = [1, 0, -1, 0][p.turn], s = [0, 1, 0, -1][p.turn]; return { at: [tidy(p.cell[0] + o[0] * c + o[2] * s), 0, tidy(p.cell[1] - o[0] * s + o[2] * c)], heading: wrap(p.turn * Q + (+(p.variant || '').split(' ')[1] || 0) * Math.PI / 180) }; };
export const SEAT = 0.5;                                   // how high a meeting chair's seat is (rooms/conf.js chair)
// the conference room's chairs round the long table, from the door's end to the screen's: the west side, then the east
export const SEATS = furnish(KIT, PLAN.rooms.find((r) => r.id === 'conf')).filter((p) => p.piece === 'confChair').map((p) => ({ ...stood(p), side: p.turn === 1 ? 'west' : 'east' })).map((s) => ({ at: [s.at[0], SEAT, s.at[2]], heading: s.heading, side: s.side }));
const W = PLAN.walk, end = W.inside.at(-1), door = PLAN.doors.find((d) => d[3] === 'control');
// the way from the conference room round the hallway to the window: the filmed walk's own (plan.js walk), corner by corner
export const WAY = W.inside.map(([x, z]) => [x, 0, z]);
// where to stand to watch, in front of the control room's window, facing the machine
export const WINDOW = { at: [end[0], 0, end[1]], heading: Math.PI, look: [0, tidy((PLAN.window.y[0] + PLAN.window.y[1]) / 2), PLAN.window.z], beside: [[-0.75, 0, end[1] + 0.05], [0.72, 0, end[1] - 0.25]] };
// the control room's door: its middle, and a step inside it
export const DOOR = { id: 'control', at: [door[0], 0, door[1]], inside: [door[0], 0, door[1] - 1.1], heading: 0 };
// the way out of it, to the ball's edge and a step past it onto the ground (S: the ball)
export function wayOut(S = PLAN.sphere) { const r = radiusAt(S, 0), z = S.z + Math.sqrt(Math.max(0, r * r - (door[0] - S.x) ** 2)); return { edge: [door[0], 0, tidy(z)], path: [DOOR.inside, DOOR.at, [door[0], 0, tidy(z)], [door[0], 0, tidy(z + 1.2)]] }; }
export const inBall = (S, [x, y, z]) => kept(S, x, y, z);
