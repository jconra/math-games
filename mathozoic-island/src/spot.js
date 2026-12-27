// Where a building may go, in words and on the grid: plain sums for placing.js, no page needed. reason(why): what the sign says of isle.build.can's reasons, the first of them.
import { widthOf, wrap } from '../../labs/holo-ui/type.js?v=3';

export const WHY = { water: 'Too deep here', cliff: 'Too steep here', tree: 'A tree is in the way', boulder: 'A boulder is in the way', bush: 'A bush is in the way', fence: 'The fence is in the way', building: 'Too close to the next one', lab: 'Too close to the lab', edge: 'Too far out' };
export const reason = (why) => { const w = why[0]; return !w ? '' : w.say || WHY[w] || 'It cannot stand here'; };
// the middle of a footprint so that its edges lie on whole metres
export function snapped(w, d, turn, [x, z]) { const [a, b] = turn % 2 ? [d, w] : [w, d], on = (v, s) => (Math.round(s) % 2 ? Math.floor(v) + 0.5 : Math.round(v)); return [on(x, a), on(z, b)]; }
// a building's name under its figure, in so much room: whole, on one line or two, a little smaller if it must be (names that touch cannot be read)
export function nameOn(name, room) { for (const size of [8, 7.5, 7]) { const lines = wrap(name, size, room); if (lines.length < 3 && lines.every((t) => widthOf(t, size) <= room)) return { lines, size }; } return { lines: wrap(name, 7, room).slice(0, 2), size: 7 }; }
