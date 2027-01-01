// WHAT COMES NEXT: the game's steps from empty hands to the message home and what there is to do after it, one plain list in one place, and what of it is missing now; and when your partner says so. Plain, no page (tests/next.test.mjs).
//   next(f) -> { id, lines: [[line, words], ...], go } | null       f: what is so just now (below). First what cannot wait (URGENT), then the first of STEPS that is not done
//   const H = makeHints({ R })       R: rules_orders.js ORDERS.hints
//   (`free`: one can well do without it. Said `often` times in vain, or not to be done just now, what comes after it is said instead, till each of them has had its turn; and the quiet between two grows as long as nothing of it is done: whoever plays their own way is left to it)
//   STUCK (the game's maker, 2027-01-01: "the partner needs to be able to guide you if ... it seems like you are struggling"): f.mark is what is to be done next, in words (advise.js); as long as it stays the same nothing was done towards it, and after R.stuck seconds
//   of that whoever they are says it, one below you too, in the lab as well; and again, later each time. hold: not even then just now
//   H.step(dt, f (or a call that gives it), { above, busy, hold }) -> { id, line, text, go } | null       once each time something is to be said. above: they lead (1), are like you (0), or follow (-1: only the very first steps, FIRST); busy: either of you is at something
// A HINT is a line that was recorded (`line`, a name of sounds.js LINES) and the few words shown over them (and, third, when that way of saying it is true: left out, always); `go`: where they go ahead to, if you come ('water', 'trees', 'loose', 'ore', 'fence', 'bush', 'base', 'friend', 'nest', 'desk'), or null.
// f, all plain: { axe, pick, wood, parts: stones, sticks and vines enough for a tool; crate, bench, smelter, planned: a fence is drawn, fence: 0 to 1 of it stands, ring: one is closed, lacks: what the rest of it still wants that you have not got: 'wood', 'stone', 'iron' or null; ore, iron, copper; fabricator;
//   power, radio, message; friends: how many animals are yours; incubator, egg: one stands, and one was ever in it or hatched; way: the way home was opened; calls: home calls on the radio and nobody has answered yet; read: their first answer has been read (false: nothing is said of the way home yet); asked: they have asked for something that is not done yet; trees, digs: is there a tree near that your best axe goes through, have you a pick on you (false: that step is not proposed; not told: it is); drink, food, berries; hour, dark; friendly: nothing hunts here, so no fence is needed; far: metres from the base }
import { HOME } from './rules_home.js?v=13';
const NEEDS = HOME.power;
export const URGENT = [
  { id: 'water', on: (f) => f.drink < 38, lines: [['we should find water', 'We should find water.'], ['lets get water', "Let's get water."]], go: 'water' },
  { id: 'eat', on: (f) => f.food < 32 && f.berries > 2 /* (with one or two left: look for more) */, lines: [['lets eat', "Let's eat."]], go: null },
  { id: 'food', on: (f) => f.food < 32, lines: [['we should find food', 'We should find food.'], ['lets pick berries', "Let's pick berries."]], go: 'bush' },
  { id: 'home', on: (f) => f.dark && f.far > 60, lines: [['lets go back', "Let's go back."]], go: 'base' },
  { id: 'dusk', on: (f) => f.hour > 17.2 && f.hour < 19.6 && f.fence < 1 && f.axe, lines: [['its getting dark', "It's getting dark."], ['lets build a fence', "Let's build a small fence.", (f) => f.planned || f.wood >= 9]], go: 'fence' },
  // (the night can be slept through: whoever they are, they say so, soon after dark, and no more than `beds` times a night)
  { id: 'night', on: (f) => f.dark && !f.friendly, lines: [['im tired', "I'm tired. Let's sleep."], ['lets go back', "Let's go in and sleep."]], go: 'base' },
];
// (in the dark nobody is sent out among the hunters)
const out = (f) => f.dark && !f.friendly;
export const STEPS = [
  { id: 'parts', done: (f) => f.axe || f.parts, lines: [['look for stones', 'Look for stones.'], ['we need tools', 'We need tools.']], go: 'loose' },
  { id: 'axe', done: (f) => f.axe, lines: [['lets make an axe', "Let's make an axe."]], go: null },
  { id: 'wood', done: (f) => f.wood >= 6 || f.crate || f.fence > 0 || f.bench, can: (f) => f.trees !== false && !out(f), lines: [['lets gather wood', "Let's gather wood."]], go: 'trees' },
  { id: 'bench', done: (f) => f.bench, lines: [['lets build', 'A workbench next.'], ['we need tools', 'A workbench makes better tools.']], go: 'base' },
  // (2027-01-01, the game's maker: "you need to collect the hand saw before you can make things like the crate")
  { id: 'saw', free: true, done: (f) => f.saw !== false || f.crate, lines: [['we need tools', 'The saw in the lab cuts boards.']], go: null },
  { id: 'crate', free: true, done: (f) => f.crate, lines: [['lets build', 'A crate takes 12 boards.']], go: 'base' },
  { id: 'pick', done: (f) => f.pick || f.iron > 0, lines: [['we need tools', 'We need a pick for the ore.']], go: null },
  { id: 'friend', free: true, can: (f) => !out(f), done: (f) => f.friends > 0, lines: [['lets feed the dinosaurs', "Let's feed a dinosaur.", (f) => f.berries >= 5], ['lets pick berries', 'Dinosaurs like berries.', (f) => f.berries < 5]], go: 'friend' },
  { id: 'smelter', free: true, done: (f) => f.smelter, lines: [['we need more stone', 'A smelter takes big stones.'], ['lets build', 'A smelter next.']], go: 'base' },
  { id: 'ore', free: true, can: (f) => f.digs !== false && !out(f), done: (f) => f.ore > 0 || f.iron > 0 || f.power > 0, lines: [['lets gather ore', "Let's look for ore."], ['we need more ore', 'We need more ore.']], go: 'ore' },
  { id: 'power', done: (f) => f.power >= 1, lines: [['we need more power', 'We need power.'], ['we need more power', 'A water wheel makes power.']], go: null },
  // (the fence after the first power: a whole ring is more than a hundred logs, half an hour's work, and nothing gets at you in the lab. Before that it is only spoken of at dusk)
  { id: 'plan', free: true, done: (f) => f.planned || f.ring || f.friendly, lines: [['lets build a fence', "Let's build a small fence."]], go: 'base' },
  { id: 'fence', free: true, done: (f) => !f.planned || f.ring || f.fence >= 1, lines: [['we need more wood', 'The fence needs more wood.', (f) => f.lacks === 'wood'], ['we need more stone', 'The wall needs more stones.', (f) => f.lacks === 'stone'], ['we need more ore', 'The fence needs more iron.', (f) => f.lacks === 'iron'], ['lets build', "Let's go on with the fence.", (f) => !f.lacks]], go: 'fence' },
  { id: 'fabricator', free: true, done: (f) => f.power >= 3 || f.power < 1, lines: [['we need more power', 'The fabricator needs more power.']], go: null },
  // (to the desk they go ahead of you: it stands in the machine room, whose door is in the hall behind it, round the lab. A player who was told of the radio stood at the control room's window, saw it glow, and found no way to it)
  { id: 'radio', free: true, done: (f) => f.radio || f.power < 1, lines: [['come with me', 'Come. The radio might work now.']], go: 'desk' },
  { id: 'message', done: (f) => f.message, lines: [['we need more power', `A message home takes ${NEEDS.message} power.`, (f) => f.power < NEEDS.message], ['come with me', 'Come. We can send a message home.', (f) => f.power >= NEEDS.message]], go: (f) => (f.power >= NEEDS.message ? 'desk' : null) },
  { id: 'answer', done: (f) => !f.calls, lines: [['come with me', 'Come. The radio is calling.']], go: 'desk' },
  { id: 'asked', free: true, done: (f) => !f.asked, lines: [['lets go', "Let's do what home asked for."]], go: null },
  // (and after that, all of it to be left as well as done. Whole games played through, 2026-12-27: with the message sent the list was at its end, a partner who had led till then said nothing more, and iron and the incubator were never spoken of again)
  { id: 'iron', free: true, can: (f) => f.digs !== false && !out(f), done: (f) => f.iron >= 4 || f.incubator, lines: [['we need more ore', 'We need more iron.'], ['lets gather ore', "Let's look for iron."]], go: 'ore' },
  { id: 'incubator', free: true, done: (f) => f.incubator, lines: [['lets build', 'An incubator would hatch an egg.']], go: 'base' },
  { id: 'egg', free: true, can: (f) => !out(f), done: (f) => !f.incubator || f.egg, lines: [['come with me', "Come. Let's find a nest."]], go: 'nest' },
  { id: 'way', free: true, can: (f) => f.read !== false, done: (f) => f.way, lines: [['we need more power', `The way home takes ${NEEDS.way} power.`, (f) => f.power < NEEDS.way], ['come with me', 'Come. We can open the way home.', (f) => f.power >= NEEDS.way]], go: (f) => (f.power >= NEEDS.way ? 'desk' : null) },
];
// (the one everything before it leads to: said as often as the others, and then from the first again)
const GOAL = 'message';
// (but: those that have been said often enough for now)
export const next = (f, but = null) => URGENT.find((s) => s.on(f) && !but?.(s)) || STEPS.find((s) => !s.done(f) && !but?.(s)) || null;
// (what anybody is told at first, whoever leads: until there is an axe)
export const FIRST = ['parts', 'axe'], first = (f) => (f.axe ? null : STEPS.find((s) => FIRST.includes(s.id) && !s.done(f)) || null);
// (what is begun from above: the key for that belongs to these, stations.js `tells`)
export const BUILDS = new Set(['crate', 'plan', 'bench', 'smelter', 'dusk']);
const stillOn = (id, f) => { const s = URGENT.find((q) => q.id === id); return s ? s.on(f) : !STEPS.find((q) => q.id === id).done(f); };
export function makeHints({ R, rand = Math.random }) {
  let since = 1e9, asked = null, looks = 0, beds = 0, dark = null, eye = 0, slow = 1, mark = null, idle = 0, vain = 0; const bed = URGENT.find((s) => s.id === 'night'), told = new Map(), but = (f) => (s) => (s === bed ? beds >= R.beds : !!s.free && ((told.get(s.id) || 0) >= R.often || !!(s.can && !s.can(f))));
  // (in the dark, where something hunts, only what cannot wait; and when the last of them has had its turn too: from the first again)
  const goesOn = (f) => { if (out(f)) return URGENT.find((q) => q.on(f) && !but(f)(q)) || null; let s = next(f, but(f)); if (!s || (s.id === GOAL && (told.get(s.id) || 0) >= R.often)) { told.clear(); s = next(f, but(f)); } return s; }, H = {
    left: R.first, last: null, said: 0, get on() { return R.on; },
    // (called off for now: something else was said, or you asked for something: the quiet begins again)
    quiet(k = 1) { idle = 0; H.left = Math.max(H.left, R.every * k * 0.5); },
    step(dt, f, { above = 0, busy = false, hold = busy } = {}) {
      if (!R.on) return null; let now = null; const F = () => { now = typeof f === 'function' ? f() : f; if (!now.dark) beds = 0; return above < 0 ? first(now) || (bed.on(now) && beds < 1 ? bed : null) : goesOn(now); }; since += dt;
      // (it has just become dark: that is said soon, however long the quiet was to be)
      if ((eye -= dt) <= 0) { eye = 3; const s = F(); if (dark === false && now.dark && s === bed) H.left = Math.min(H.left, R.soon); dark = !!now.dark; if (now.mark != null) { if (now.mark !== mark) { mark = now.mark; idle = vain = 0; } else idle += 3; } now = null; }
      const help = !!R.stuck && !hold && idle >= R.stuck * Math.min(R.stuckMost, 1 + vain * 0.5); if (help) { idle = 0; vain++; above = Math.max(0, above); }
      // (what they asked for is done: what comes after it is said sooner, but never straight away)
      if (asked && (looks -= dt) <= 0) { looks = 3; F(); if (!stillOn(asked, now)) { asked = null; slow = 1; H.left = Math.min(H.left, Math.max(0, R.done - since)); } }
      if ((H.left -= dt) > 0 && !help) return null; if (busy && !help) { H.left = Math.max(0, H.left); return null; }
      // (never the same words twice running, but after a long while: another way of saying it, or what comes after it, or nothing for now)
      const s = F(), L = s && !(s.can && !s.can(now)) ? s.lines.filter((l) => (!l[2] || l[2](now)) && (help || l[0] + l[1] !== H.last || since > R.every * slow * 1.6)) : []; if (!L.length) { H.left = R.every * 0.25; return null; } const [line, text] = L[H.said ? Math.floor(rand() * L.length) : 0]; H.last = line + text; H.said++; since = 0; if (s === bed) beds++; if (asked) slow = Math.min(R.slowest, slow * R.slower); asked = s.id; told.set(s.id, (told.get(s.id) || 0) + 1); H.left = R.every * (above > 0 || !now.axe ? 1 : R.alike) * slow * (0.8 + 0.4 * rand()); return { id: s.id, line, text, go: typeof s.go === 'function' ? s.go(now) : s.go };
    },
  };
  return H;
}
