// HOW SCARY IT IS, chosen on the menu in the corner (setpage.js) and kept in the save (save.js SCARES). The game's maker: "if it's a small child playing then it can stay day
// time with all the dinosaurs being friendly", and "If it is on scary then I'd like to go all out with having a thunderstorm at night with a Tyrannosaurus stalking around your base." What
// comes by night is others' (systems.js); here is only the day that stays. Plain numbers, no page (tests/scare.test.mjs).
//   shownHour(scare, hour) -> the hour the island is lit by. Friendly: always day: the sun goes over from morning to afternoon and back the way it came, as slowly as any sun, while the
//   island's own clock runs on (days are counted, food and water run down, the animals live by it). Else the hour itself
export const DAY = { middle: 12, swing: 4, from: 8 };               // (hours: between 8 in the morning and 4 in the afternoon; at `from` by the island's clock, where a new game lands, it is morning)
export const shownHour = (scare, hour) => (scare === 'friendly' ? DAY.middle - DAY.swing * Math.cos((hour - DAY.from) / 24 * Math.PI * 2) : hour);
// CHANGED IN THE MIDDLE OF A GAME (setpage.js): the light goes over from the hour it showed to the one it is to show in OVER seconds, the short way round the clock. So it becomes day before a
// frightened child's eyes, and does not jump. const L = makeLight(); L(scare, hour, dt) -> the hour the island is lit by, each frame (`hour` itself while nothing holds it)
export const OVER = 5;
export function makeLight() {
  let kind, from = 0, t = OVER, was = null; const smooth = (x) => x * x * (3 - 2 * x);
  return (scare, hour, dt = 0) => { const to = shownHour(scare, hour); if (kind !== undefined && scare !== kind && was != null) { from = was; t = 0; } kind = scare; t = Math.min(OVER, t + dt); if (t >= OVER) return was = to; const way = ((to - from + 36) % 24) - 12; return was = (from + way * smooth(t / OVER) + 24) % 24; };
}
// THE THREE OF THEM, as the menu shows them (setpage.js; risksigns.js draws the signs). Which a new island begins with: RULES.scare
export const RISKS = [
  { value: 'friendly', big: 'Friendly', small: ['Always day.', 'Every dinosaur', 'is friendly.'], sign: 'friendly', colour: '#8df0b0' },
  { value: 'adventure', big: 'Adventure', small: ['Day and night.', 'Raptors test', 'your fence.'], sign: 'adventure', colour: '#ffd479' },
  { value: 'scary', big: 'Scary', small: ['Many storms,', 'many hunters,', 'a T. rex.'], sign: 'scary', colour: '#ff9a8a' }];
