// HOW FAR THE CHILD IS IN MATH, ONE STEP FOR THE WHOLE GAME: every question asked anywhere moves it, and every asker asks from it (G.grade(), systems.js). In school years times ten: 0 kindergarten, 10 first
// grade, 20 second ... It is a ladder of Mathwood's own levels (mathwood-valley/src/levels/), with their rules: to begin with it looks for the child, a school year up for each right answer; a miss has that
// step asked once more, and missed again it stays at the last one answered right. From then on a right answer is one point up and a miss four down, which settles where about four in five are right.
//   stepOf(player)                   the step now, 0 to 70, nothing moved      finding(player) -> still looking
//   heard(player, at, right, { now, helped })    one question's first answer: at: its own point on the scale (counted.js mathOf). Right on one far under the step says nothing: it is known already.
//                                    Right with Help open says "about here", not "harder": while it still looks nothing moves, and the third such at one step has found the child there
//   bring(player, kind)              before a tree, a boulder, a bush or ore is asked about (each has a ladder of its own, gathering.js): one not met yet, or still climbing below, begins from this step
// No page (tests/step.test.mjs).
import { addPlace, PLACE } from '../../mathwood-valley/src/levels/places.js';
import { levelsOf, stateOf, isMet, isPlaced, levelHere, recordLevel, setLevelAt } from '../../mathwood-valley/src/levels/model.js';
import { PLACE_OF } from '../../mathwood-valley/src/math/gathering.js?v=2';

const ID = 'island', YEAR = 10, NEAR = 8, HELPED = 3, NAMES = ['Kindergarten', 'First grade', 'Second grade', 'Third grade', 'Fourth grade', 'Fifth grade', 'Sixth grade'], OF = ['add', 'add', 'mul', 'mul', 'div', 'frac', 'words'];
addPlace({ id: ID, name: 'The island', short: 'Island', math: 'All of it', pic: 'tree', levels: NAMES.map((title, i) => ({ id: 'y' + i, title, line: 'Whatever is asked on the island.', grade: i * YEAR, strand: OF[i], count: YEAR, gen: {} })), example: () => null });
const P = PLACE[ID], at = (id) => P.levels.findIndex((l) => l.id === id);
// (an island of before there was one step: from its trees, which everything went by)
function meet(player, now) {
  levelsOf(player); if (isMet(player, ID)) return stateOf(player, ID); const T = PLACE_OF.tree, g = T.levels.find((l) => l.id === levelHere(player, T.id))?.grade ?? 0, i = Math.min(P.levels.length - 1, Math.floor(g / YEAR)), placed = isPlaced(player, T.id); return setLevelAt(player, ID, 'y' + i, { placed, into: placed ? Math.min(YEAR - 1, Math.floor(g - i * YEAR)) : 0, now });
}
const gradeOf = (s) => P.levels[Math.max(0, at(s.id))].grade + (s.placed ? s.into : 0);
export function stepOf(player) { levelsOf(player); return isMet(player, ID) ? gradeOf(stateOf(player, ID)) : PLACE_OF.tree.levels.find((l) => l.id === levelHere(player, PLACE_OF.tree.id))?.grade ?? 0; }
export const finding = (player) => !isPlaced(player, ID);
export function heard(player, point, right, { now = Date.now(), helped = false } = {}) {
  const s = meet(player, now), g = gradeOf(s), i = at(s.id), under = g - point, near = s.placed ? NEAR : YEAR; if (right && helped && !s.placed) { const B = s.base; B.help = B.helpAt === s.id ? B.help + 1 : 1; B.helpAt = s.id; if (B.help >= HELPED) setLevelAt(player, ID, s.id, { now }); return; } if (!right && point > g + NEAR) return; const from = under <= near ? i : Math.max(0, i - (under <= 2 * NEAR ? 2 : 3)); if (from === i && under > near) return; recordLevel(player, ID, { right, level: P.levels[from].id, now });
}
export function bring(player, kind, now = Date.now()) {
  const Q = PLACE_OF[kind]; if (!Q) return; const g = stepOf(player), met = isMet(player, Q.id), s = met && stateOf(player, Q.id); if (met && (s.placed || s.keep || s.base?.phase !== 'climb')) return; const i = Q.levels.findIndex((l) => l.id === levelHere(player, Q.id)); let k = i; while (k + 1 < Q.levels.length && Q.levels[k + 1].grade <= g + 0.05) k++; if (k > i) setLevelAt(player, Q.id, Q.levels[k].id, { placed: false, now });
}
