// HOW FAR THE CHILD IS IN MATH, ONE STEP FOR THE WHOLE GAME: every question asked anywhere moves it, and every asker asks from it (G.grade(), systems.js). In school years times ten: 0 kindergarten, 10 first
// grade, 20 second ... It is a ladder of Mathwood's own levels (mathwood-valley/src/levels/), with their rules, but slower up and no higher than what is done IN THE HEAD (the game's maker, 2027-01-01, at "65% of 20 x 14":
// "I think the math is getting too hard too fast. I am not even comfortable doing math like this in my head"). To begin with it looks for the child: a school year up after so many right answers at it (RIGHTS: 1, 3, 8, 12, so fourth grade after 24);
// a miss has that step asked once more, and missed again it stays at the last one answered right. From then on a right answer is one point up and a miss four down, which settles where about four in five are right.
//   stepOf(player)                   the step now, 0 to 49 (fourth grade), nothing moved      finding(player) -> still looking
//   heard(player, at, right, { now, helped })    one question's first answer: at: its own point on the scale (counted.js mathOf). Right on one far under the step says nothing: it is known already.
//                                    Right with Help open says "a little too hard" (the game's maker: "if people hit the help button does it automatically adjust the difficulty to lower it?"): while it
//                                    still looks nothing moves the first time, and the second such at one step has found the child there; from then on it is four points down, as a miss
//   bring(player, kind, { big })      before a tree, a boulder, a bush or ore is asked about (each has a ladder of its own, gathering.js, harder after every fifth right answer there): one where nothing was missed yet, nor Help wanted,
//                                    (collecting stays easy: one short step, no harder than EASY, but at a great tree, `big`. The game's maker, 2027-01-01: "It's not much fun collecting berries when I have to think about the question too long. For a more complex task like using the fabricator then I think it qualifies for a more complex question")
//                                    is at least BEHIND under this step; by its own answers it comes up to it (AHEAD over it at the most), and none goes over TOP
// No page (tests/step.test.mjs).
import { addPlace, PLACE } from '../../mathwood-valley/src/levels/places.js';
import { levelsOf, stateOf, isMet, isPlaced, levelHere, recordLevel, skipLevel, setLevelAt } from '../../mathwood-valley/src/levels/model.js';
import { PLACE_OF } from '../../mathwood-valley/src/math/gathering.js?v=2';

const ID = 'island', YEAR = 10, NEAR = 8, HELPED = 2, RIGHTS = [1, 3, 8, 12, 12], TOP = 49, EASY = 30, BEHIND = 10, AHEAD = 3, NAMES = ['Kindergarten', 'First grade', 'Second grade', 'Third grade', 'Fourth grade'], OF = ['add', 'add', 'mul', 'mul', 'div'];
addPlace({ id: ID, name: 'The island', short: 'Island', math: 'All of it', pic: 'tree', levels: NAMES.map((title, i) => ({ id: 'y' + i, title, line: 'Whatever is asked on the island.', grade: i * YEAR, strand: OF[i], count: YEAR, gen: {} })), example: () => null });
const P = PLACE[ID], at = (id) => P.levels.findIndex((l) => l.id === id);
// (an island of before there was one step: from its trees, which everything went by)
function meet(player, now) {
  levelsOf(player); if (isMet(player, ID)) return paced(player, stateOf(player, ID), now); const T = PLACE_OF.tree, g = T.levels.find((l) => l.id === levelHere(player, T.id))?.grade ?? 0, i = Math.min(P.levels.length - 1, Math.floor(g / YEAR)), placed = isPlaced(player, T.id); return setLevelAt(player, ID, 'y' + i, { placed, into: placed ? Math.min(YEAR - 1, Math.floor(g - i * YEAR)) : 0, now });
}
// (a game of before, when every right answer was a school year: no higher than its right answers reach now)
function paced(player, s, now) { if (s.paced) return s; s.paced = true; let k = 0, n = s.r; while (k < P.levels.length - 1 && (n -= RIGHTS[k]) >= 0) k++; return s.n && at(s.id) > k ? setLevelAt(player, ID, P.levels[k].id, { now }) : s; }
const gradeOf = (s) => Math.min(TOP, P.levels[Math.max(0, at(s.id))].grade + (s.placed ? s.into : 0));
export function stepOf(player) { levelsOf(player); return isMet(player, ID) ? gradeOf(stateOf(player, ID)) : Math.min(TOP, PLACE_OF.tree.levels.find((l) => l.id === levelHere(player, PLACE_OF.tree.id))?.grade ?? 0); }
export const finding = (player) => !isPlaced(player, ID);
export function heard(player, point, right, { now = Date.now(), helped = false } = {}) {
  const s = meet(player, now), g = gradeOf(s), i = at(s.id), under = g - point, near = s.placed ? NEAR : YEAR; if (right && helped && s.placed) { if (under <= near) { skipLevel(player, ID, { now }); skipLevel(player, ID, { now }); } return; } if (right && helped) { const B = s.base; B.help = B.helpAt === s.id ? B.help + 1 : 1; B.helpAt = s.id; if (B.help >= HELPED) setLevelAt(player, ID, s.id, { now }); return; } if (!right && point > g + NEAR) return; const from = under <= near ? i : Math.max(0, i - (under <= 2 * NEAR ? 2 : 3)); if (from === i && under > near) return;
  if (!s.placed && right && from === i && s.base.phase === 'climb') { const B = s.base; B.rights = B.rightsAt === s.id ? B.rights + 1 : 1; B.rightsAt = s.id; if (B.rights < RIGHTS[i]) return; }
  recordLevel(player, ID, { right, level: P.levels[from].id, now });
}
export function bring(player, kind, { big = false, now = Date.now() } = {}) {
  const Q = PLACE_OF[kind]; if (!Q) return; meet(player, now); const L = Q.levels, g = stepOf(player), met = isMet(player, Q.id), s = met && stateOf(player, Q.id); if (met && s.keep) return;
  const i = L.findIndex((l) => l.id === levelHere(player, Q.id)), upTo = (v) => L.reduce((m, l, n) => (l.grade <= v + 0.05 ? n : m), 0), most = upTo(Math.min(big ? TOP : EASY, g + AHEAD)), sure = !met || (s.h.every((h) => h[0]) && !s.k), k = Math.min(most, sure ? Math.max(met ? i : 0, upTo(g - BEHIND)) : i);
  if (!met || !s.placed || k !== i) setLevelAt(player, Q.id, L[k].id, { placed: true, into: met && k === i ? s.into : met && k < i && s.paced ? L[k].count - 1 : 0, now }); stateOf(player, Q.id).paced = true;
}
