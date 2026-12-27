// HOW SCARY IT IS, chosen on the slides' safety briefing (slides.js 'safety') and kept in the save (save.js SCARES). The game's maker: "if it's a small child playing then it can stay day
// time with all the dinosaurs being friendly", and "If it is on scary then I'd like to go all out with having a thunderstorm at night with a Tyrannosaurus stalking around your base." What
// comes by night is others' (systems.js); here is only the day that stays. Plain numbers, no page (tests/scare.test.mjs).
//   shownHour(scare, hour) -> the hour the island is lit by. Friendly: always day: the sun goes over from morning to afternoon and back the way it came, as slowly as any sun, while the
//   island's own clock runs on (days are counted, food and water run down, the animals live by it). Else the hour itself
export const DAY = { middle: 12, swing: 4, from: 8 };               // (hours: between 8 in the morning and 4 in the afternoon; at `from` by the island's clock, where a new game lands, it is morning)
export const shownHour = (scare, hour) => (scare === 'friendly' ? DAY.middle - DAY.swing * Math.cos((hour - DAY.from) / 24 * Math.PI * 2) : hour);
