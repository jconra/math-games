// NESTS, EGGS AND A BABY THAT KNOWS YOU (Mathozoic Island). Plain JavaScript, no page (tests/eggs.test.mjs). Like tame.js, whose list of animals that know people it shares:
// everything here is asked for by the page, in the same message, { type: 'folk', eggs: { ... } }, any of:
//   watch: [{ id, kind, x, y, how }]   the nests the page keeps (labs/dino/nests.js) that somebody is near to just now, all of them each time: a grown female of that kind (none: a male) keeps about each.
//                                      how: 'friendly' (she only stands and watches), or 'stern' (with someone at the nest she comes back to it, calls, and walks at them a few steps, no more)
//   take: { x, y }                     one egg out of a nest laid in the run itself, never one of its last `LEFT`
//   hatch: { token, kind, form, sex, x, y, h }   an egg you kept warm has hatched: a baby of that kind, of the size the run's own hatch at, tame from its first breath
//   led: { id, on, graze }                    a baby at somebody's heels (the page walks it, tame.js ride): it drinks as it goes along
//   guard, thief                       the nests of hunters, and the two parents of each: parents.js
//   feed: { id, n }                    n berries from somebody's low hand, eaten there and then
// and it says, in each frame, with all else that tame.js says (folkNow): nests: [{ x, y, n, k, form, days }] those laid in the run within SEEN metres of a person
// With none of this asked for no animal is asked anything here and no number is drawn: a run is the same run. A baby that hatched with you does not count in its kind's numbers (behaviour.js crowdOf): the wild lay as many eggs as ever.
//
// ---- THE STAND-INS, every number of this file, metres and seconds: the game's maker has settled none of them yet ----
export const LEFT = 2;                                  // eggs that always stay in a nest
export const MUM = {
  from: 420, unseen: 60,                                // a grown one no further off than this is the mother; more than `unseen` from everybody she may be set down by her nest as the page comes near it
  about: [6, 15], strays: 26, back: 14,                 // she lives her own life within `strays` of the nest, and walks back to within `back` of it
  sees: 24, looks: [7, 12], own: [9, 18],               // someone so near the nest: she stands and looks at them so long, then minds her own things so long
  at: 13, off: 20, stand: 2.4, calls: 3.2, step: 5, waits: [6, 10],   // STERN: someone within `at` of the nest: back to it, a call (`calls` seconds), at them for `step` seconds at a walk, never nearer than `stand` from her nose; then she waits; done with it past `off`
};
export const LED = { water: 0.7, food: 0.12, full: 0.985, hunters: ['raptor', 'midhunter', 'tyrant', 'fisher'], hunts: 0.6 };        // a baby at your heels finds its own water; it is never emptier than `food` of its reserves (nobody dies); a hatched hunter catches its insects and lizards by itself and never has less than `hunts`: it grows on that, but slower than on the meat you toss it, and is hungry for that (the egg thief eats meat too, but has berries from your hand)
const SEEN = 160;
import { SPECIES } from './species.js?v=39';
import { TICK, TPD, secs } from './world.js?v=38';
import { makeAnimal, fitGenes, fitMass, IDLE, WANDER, REST, FOLLOW, SHOW } from './animals.js?v=41';
import { goTo, stop, wake, makeCall, WHY_STAYS } from './behaviour.js?v=45';
import { CALL_WARNING } from './runlog.js?v=39';
import { eatsPlants } from './firstherd.js?v=9';
import { tellGuard, stepGuard, mindParent, actParent, guardNow, meatMum } from './parents.js?v=2';
import { folkOf, pressed, berryFood, hookEggs, phase, end, nearest, round, put, say } from './tame.js?v=10';

const dice = (n, salt) => { const s = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453; return s - Math.floor(s); }, among = ([p, q], a, salt) => p + (q - p) * dice(a.id + a.tm.k++, salt);
const kindOf = (id) => SPECIES.findIndex((s) => s.id === id);

export function tellEggs(sim, m) {
  const F = sim.folk; if (m.guard || m.thief) tellGuard(sim, m);
  if (m.watch) { const by = new Map(m.watch.map((q) => [q.id, q])); for (const a of [...F.mine]) if (a.tm.mum && !meatMum(a)) { const q = by.get(a.tm.mum.id); if (q) { a.tm.mum.how = q.how; by.delete(q.id); } else let_(sim, a); } for (const q of by.values()) bind(sim, q); }
  if (m.take) { let best = null, bd = 3; for (const q of sim.nests) { const d = Math.hypot(q.x - m.take.x, q.y - m.take.y); if (q.alive && q.n > LEFT && d < bd) { bd = d; best = q; } } if (best) { best.n--; say(sim, { id: 0 }, 'egg', { x: best.x, y: best.y, left: best.n }); } }
  if (m.hatch) hatch(sim, m.hatch);
  if (m.led) { const a = F.mine.find((b) => b.id === m.led.id); if (a && a.tm.tame) { a.tm.led = !!m.led.on; a.tm.grazes = m.led.on ? m.led.graze || 0 : 0; wake(sim, a); } }
  if (m.feed) { const a = F.mine.find((b) => b.id === m.feed.id); if (a && a.alive && a.tm.tame) { wake(sim, a); const one = snack(a), n = Math.max(0, Math.round(m.feed.n)); a.energy = Math.min(Math.max(a.energy, LED.full * a.eMax), a.energy + n * one); a.tm.ate += n; a.tm.feeds++; say(sim, a, 'fed', { berries: n, food: Math.round(a.energy / a.eMax * 1000) / 1000 }); } }
}
// (one that eats meat has no berries: what it is given is worth to it what the berries are to a plant eater of its weight. A hatched hunter: three pieces when it is hungry)
// (a small one holds little: no one berry is more than BITE of all it can hold, so that a meal is a handful of them, not one)
const BITE = 0.1, snack = (a) => (eatsPlants(SPECIES[a.k]) ? Math.min(berryFood(a), BITE * a.eMax) : BITE * a.eMax);
export const mealOf = (a) => Math.max(0, Math.floor((LED.full - a.energy / a.eMax) * a.eMax / snack(a) + 1e-6));

// ---- a baby ----
// (its genes are of two of its kind that live now, gene by gene the one's or the other's, by dice of its own egg's; of a kind that has nobody left, as that kind begins)
function hatch(sim, q) {
  const k = kindOf(q.kind); if (k < 0) return null; const w = sim.world; let lin = -1; for (const l of sim.lines) if (l.k === k && l.ended < 0 && l.parent < 0) lin = l.id; if (lin < 0) lin = sim.addLine(k, -1);
  const form = q.form | 0, grown = sim.animals.filter((b) => b.k === k && b.alive && b.grow >= 1 && b.form === form), n = [...String(q.token)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 99991, 7), one = (sex, salt) => { const L = grown.filter((b) => b.sex === sex); return L.length ? L[Math.floor(dice(n, salt) * L.length)].g : null; }, base = sim.lines[lin].base, mum = one(1, 1) || base, dad = one(0, 2) || base, g = Float32Array.from(mum, (v, i) => (dice(n + i, 3) < 0.5 ? v : dad[i]));
  const a = makeAnimal(sim, k, lin, g, q.x, q.y, 0); a.sex = q.sex ? 1 : 0; a.form = form; fitGenes(sim, a); sim.animals.push(a); sim.lines[lin].n++; a.grow = Math.max(0, q.grow || 0); a.born = sim.tick; fitMass(sim, a);
  wake(sim, a); put(sim, a, q.x, q.y, q.h || 0); a.homeX = q.x; a.homeY = q.y; a.v = 0; a.state = IDLE; a.why = 0; a.target = a.threat = a.food = a.route = null; a.thinkAt = sim.tick; a.last = sim.tick; a.next = Math.min(a.next, sim.tick + 1); if (sim.nextDue > a.next) sim.nextDue = a.next; a.energy = 0.6 * a.eMax; a.water = 1; a.health = 1;
  const t = folkOf(sim, a); t.trust = 1; t.tame = true; t.egg = String(q.token); t.led = true; t.order = 'follow'; t.who = q.who ?? null; sim.folk.kept = -1; say(sim, a, 'hatched', { token: q.token }); return a;
}

// ---- who is at the nest ----
function bind(sim, q) {
  const F = sim.folk, k = kindOf(q.kind); let best = null, bd = Infinity; if (k < 0) return;
  for (const a of sim.animals) { if (a.k !== k || !a.alive || a.grow < 1 || (a.tm !== null && (a.tm.tame || a.tm.mum || a.tm.food)) || pressed(a) || a.inW > 0) continue; const d = Math.hypot(a.x - q.x, a.y - q.y) + (a.sex ? 0 : MUM.from / 2); if (d < bd) { bd = d; best = a; } }
  if (!best || Math.hypot(best.x - q.x, best.y - q.y) > MUM.from) return;
  const a = best, w = sim.world, clear = (x, y, r) => !F.people.some((p) => p && Math.hypot(p[0] - x, p[1] - y) < r);
  // (nobody can see her, nor the nest: she is there already)
  if (Math.hypot(a.x - q.x, a.y - q.y) > MUM.strays && clear(a.x, a.y, MUM.unseen * 1.5) && clear(q.x, q.y, MUM.unseen)) for (let i = 0; i < 24; i++) { const u = i * 2.4 + a.id, r = a.len / 2 + MUM.about[0] + (MUM.about[1] - MUM.about[0]) * ((i % 5) / 4), x = q.x + Math.cos(u) * r, y = q.y + Math.sin(u) * r; if (!w.canWalk(x, y, a)) continue; wake(sim, a); put(sim, a, x, y, u + 2); a.homeX = x; a.homeY = y; a.route = null; break; }
  const t = folkOf(sim, a); t.mum = { id: q.id, x: q.x, y: q.y, how: q.how, step: '', until: 0, own: 0 }; wake(sim, a);
}
// (nobody near the nest any more: she is as wild as before, and nothing is kept of it)
function let_(sim, a) { const F = sim.folk, t = a.tm, i = F.mine.indexOf(a); if (t.on && !t.food) end(sim, a); t.mum = null; if (!t.tame && !(t.trust > 0) && !t.food && i >= 0) { F.mine.splice(i, 1); a.tm = null; } }

// WHAT SHE DOES, after her own thinking (tame.js mindFolk). What presses her comes first, and food held out to her; else true: she is at this; false: at her own life; undefined: let tame.js say
function mind(sim, a, m) {
  if (m.mum !== null && m.mum.N !== undefined) return mindParent(sim, a, m);
  const q = m.mum, tick = sim.tick, F = sim.folk; if (m.led && a.water < LED.water) a.water = LED.water; if (m.led) { const least = LED.hunters.includes(SPECIES[a.k].id) ? LED.hunts : LED.food; if (a.energy < least * a.eMax) a.energy = least * a.eMax; if (m.grazes > 0 && a.energy < LED.full * a.eMax) a.energy = Math.min(LED.full * a.eMax, a.energy + m.grazes * a.eMax * 24 * (tick - a.last) / TPD); } if (!q || m.food || m.tame) return undefined;
  const leave = () => { if (m.on) end(sim, a); q.step = ''; return false; }; if ((pressed(a) && !(m.on && m.ph === 'warn' && a.state === SHOW)) || a.inW > 0) { m.on = false; m.ph = ''; q.step = ''; return false; } if (a.water < 0.35) q.dry = true; else if (a.water > 0.9) q.dry = false; if (q.dry) return leave();
  const p = nearest(F, q.x, q.y), pd = p ? p.d : Infinity, home = Math.hypot(a.x - q.x, a.y - q.y), me = p ? Math.hypot(p.p[0] - a.x, p.p[1] - a.y) : Infinity, nose = a.len / 2;
  const at = (ph, s = 0) => { if (m.ph !== ph) phase(sim, a, ph, s); if (p) { m.lx = p.p[0]; m.ly = p.p[1]; } a.thinkAt = Math.min(a.thinkAt, tick + secs(2)); a.target = null; a.food = null; return true; };
  // STERN, and someone at the nest: back to it, a call, a few steps at them, and again after a while
  if (q.how !== 'friendly' && (pd < MUM.at || (q.step && pd < MUM.off))) {
    const next = (s, secs_) => { q.step = s; q.until = tick + secs(secs_); }; if (!q.step) next('back', 60);
    if (q.step === 'back' && (me < nose + 8 || tick > q.until)) next('warn', MUM.calls);
    else if (q.step === 'warn' && tick > q.until) next('at', MUM.step); else if (q.step === 'at' && (tick > q.until || me < nose + MUM.stand + 0.1)) next('see', among(MUM.waits, a, 31)); else if (q.step === 'see' && tick > q.until) next(me < nose + 8 ? 'warn' : 'back', me < nose + 8 ? MUM.calls : 60);
    if (q.step === 'warn' && m.ph !== 'warn') makeCall(sim, a, CALL_WARNING);
    const s = q.step; m.v = s === 'back' ? 1.7 : 0.9; m.free = s === 'back' || s === 'at'; const k = (nose + MUM.stand) / Math.max(0.1, me); if (p) { m.sx = p.p[0] + (a.x - p.p[0]) * Math.min(1, k); m.sy = p.p[1] + (a.y - p.p[1]) * Math.min(1, k); }
    at(s === 'see' ? 'see' : s === 'warn' ? 'warn' : 'comes'); a.state = s === 'warn' ? SHOW : m.free ? FOLLOW : IDLE; a.why = WHY_STAYS; return true;
  }
  q.step = '';
  // someone about: she looks at them a while, then minds her own things a while, looking up again
  if (pd < MUM.sees || me < MUM.sees * 0.6 + nose) { if (m.ph !== 'see' && tick > q.own) { at('see', among(MUM.looks, a, 32)); } else if (m.ph === 'see' && m.until && tick > m.until) { q.own = tick + secs(among(MUM.own, a, 33)); end(sim, a); } if (m.ph === 'see') { at('see'); m.free = false; a.state = IDLE; a.why = WHY_STAYS; return true; } }
  // (asleep she sleeps; gone too far, she walks back)
  if (a.state === REST && !m.on) return false; if (m.ph !== 'nears' ? home > MUM.strays + nose : home > MUM.back + nose) { m.free = true; m.v = a.walk; m.sx = q.x + (a.x - q.x) / home * (MUM.back + nose - 2); m.sy = q.y + (a.y - q.y) / home * (MUM.back + nose - 2); at('nears'); m.lx = q.x; m.ly = q.y; a.state = WANDER; a.why = WHY_STAYS; return true; }
  if (m.on) end(sim, a); return false;
}
function act(sim, a, m, dt) {
  if (m.mum !== null && m.mum.N !== undefined) return actParent(sim, a, m, dt);
  if (!m.mum || !['comes', 'nears', 'see', 'warn'].includes(m.ph)) return false; if (m.free && Math.hypot(m.sx - a.x, m.sy - a.y) > 0.3) goTo(sim, a, m.sx, m.sy, m.ph === 'comes' && m.mum.step === 'back' ? 1.35 : 1, dt); else { stop(a); round(sim, a, m.lx, m.ly, dt); } return true;
}
// the nests laid in the run, near people
function told(sim) {
  const F = sim.folk, half = sim.world.width / 2, out = []; for (const q of sim.nests) { if (!q.alive || q.n < 1 || q.dry) continue; const p = nearest(F, q.x, q.y); if (p && p.d < SEEN) out.push({ x: Math.round((q.x - half) * 100) / 100, z: Math.round((q.y - half) * 100) / 100, n: q.n, k: q.k, form: q.form | 0, days: Math.round((q.hatchAt - sim.tick) / TPD * 100) / 100 }); } return { nests: out, ...(F.guard ? { guard: guardNow(sim) } : null) };
}
hookEggs({ tell: tellEggs, step: stepGuard, mind, act, told, meal: mealOf });
