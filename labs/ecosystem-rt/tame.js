// A PLANT EATER FED UNTIL IT TRUSTS YOU (Mathozoic Island, slice 5). Plain JavaScript, no page (tests/tame.test.mjs).
//
// The simulation knows of people only what a page tells it, in one message, { type: 'folk', ... } (engine.js; tellFolk), any of:
//   people: [[x, y, v], ...]       where each stands, metres from the map's corner, and how fast they go (m/s); each keeps his place in the list, null while he is away. Told by itself it changes nothing at all
//   food: { id, kind, x, y, n, forId, wx, wy, out }   food there is: 'hand' (held out), 'heap' (put down) or 'trough'; n berries of it; for that one
//                                  animal alone (0: whichever comes); wx, wy the way the hand points (the side it is taken from); out: how far that animal's mouth is
//                                  from its middle as it feeds, when the page knows its model (else MOUTH of its length)
//                                  soon: true: whoever holds it is still walking to that place: it stands and turns to it, and does not come yet
//   gone: id                       that food is no longer there
//   order: { id, what, x, y, r }   a tame one: 'follow' (x, y left out: the nearest person), 'stay' (about x, y; left out: where it is), 'home' (about x, y, r metres round)
//   way: 'sitting'                 how long it takes (TAME.ways)
//   ride: { id, x, y, h, v }       a tame one with a rider: it is where the page has walked it (the rider steers, the page walks it: labs/dino/mount.js); off: true: he is down, and it is its own again
//   runs: { id, v }                how fast a tame one can go with you, metres a second (a page's own table of its kinds), where that is more than its own legs' best; it is never out of breath at it
//   bring: { id, x, y }            a tame one that goes with someone, left far behind and out of sight, set down there if it can stand there (as the page does with a partner)
// and it says, in each frame (folkNow): every animal that has been fed, what it is doing about it, its trust, 0 to 1, whether it is tame, its hunger, water and
// health; for the animals near a person whether each could be offered food, and why not; and what has happened since (events).
// With no food told of and nothing tamed no animal is asked anything here, and a run is the same run (sim.folk null, or people alone).
//
// WHAT IT DOES. An animal that sees food held out looks, comes in stages (the less it trusts, the more often it stops), puts its mouth to it, chews, and asks for
// more while there is any and it wants it. It wants food as the simulation has it hungry (its reserves, never a number of its own), and what it eats of yours is eaten there,
// by the same mouthful rule as its grazing. All that is wild goes on under this: its own thinking runs as ever, and whatever presses (a hunter, thirst, a fight, sleep) comes first.
import { SPECIES } from './species.js?v=39';
import { TICK, TPD, TPY, DAYX, secs } from './world.js?v=38';
import { PLANT_KCAL } from './costs.js?v=38';
import { makeAnimal, fitGenes, fitMass, IDLE, WANDER, GRAZE, TO_WATER, DRINK, REST, FLEE, STALK, CHASE, FIGHT, COURT, FOLLOW, HERD, GUARD, RIVAL, SHOW, BOUT, CALLING } from './animals.js?v=41';
import { goTo, steer, turnTo, stop, gain, wake, speedFor, hookFolk, CAUSES, WHY_STAND, WHY_BEHIND, WHY_STAND_WITH, WHY_TO_MOTHER, WHY_BETWEEN, WHY_HELD_OUT, WHY_FED, WHY_STARTLED, WHY_WITH_YOU, WHY_STAYS } from './behaviour.js?v=46';
import { eatsPlants } from './firstherd.js?v=9';
import { inObstacle } from './physics.js?v=36';
import { wadeOf } from './sea.js?v=46';
import { TAME } from './tamerules.js?v=4';          // (every number, the stand-ins)
export { TAME };

export const PH = ['', 'look', 'come', 'stop', 'eat', 'chew', 'ask', 'startled', 'follow', 'home', 'greet', 'stay', 'waits', 'ride', 'guard'];
const smooth = (x) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// (its own number for each thing it does, from who it is and how many times it has: no dice of the run's)
const own = (a, n, salt) => { const s = Math.sin(a.id * 12.9898 + n * 78.233 + salt * 37.719) * 43758.5453; return s - Math.floor(s); }, from = ([p, q], a, salt) => p + (q - p) * own(a, a.tm.k++, salt);

// ---- hunger: what a berry is to it, by the simulation's own mouthful rule, and how many it would still eat ----
// (one that eats meat has no berries: a piece of meat, and how many a meal is to it and how many meals till it is yours, are hunters.js's)
let meat = null; export function hookMeat(h) { meat = h; } const meaty = (a) => meat !== null && a.k !== undefined && meat.meaty(a);
export const mealOf = (a) => (meaty(a) ? meat.mealOf(a) : TAME.mouthful), goodFor = (a, good) => (meaty(a) ? meat.goods.includes(good) : !meat || !meat.goods.includes(good));
export const berryFood = (a) => meaty(a) ? meat.foodOf(a) : TAME.berry * DAYX * PLANT_KCAL * 0.9 * a.digest;           // (as shrubs are to it: behaviour.js eatHere)
export const wantsOf = (a) => Math.max(meaty(a) && !(a.tm !== null && a.tm.tame) ? meat.mealOf(a) : 0, Math.floor((TAME.full - a.energy / a.eMax) * a.eMax / berryFood(a)));          // (a wild hunter eats whenever there is meat)
export const dayOf = (a) => Math.max(1, Math.round(a.restSec * TPD * TICK / berryFood(a)));   // (berries that would feed it for a day, lying still)
// how much one feeding moves its trust, by how long it is to take
export function gainOf(a, m, day) {
  const W = TAME.ways[m.way] || TAME.ways.sitting; if (m.way === 'days') return Math.max(0, 1 / W.days - (m.day === day ? (m.won ?? 1 / W.days) : 0));          // (what is left of today's share)
  return 1 / feedsOf(a, m.way);
}
export const feedsOf = (a, way) => { if (meaty(a)) return meat.mealsOf(a); const W = TAME.ways[way] || TAME.ways.sitting; return way === 'size' ? Math.max(1, Math.min(W.most, Math.round(W.feeds * Math.pow(Math.max(0.2, a.m / W.kg), W.power)))) : way === 'days' ? W.days : W.feeds; };

// ---- who could be offered food just now, and why not ----
const PRESSED = new Set([FLEE, STALK, CHASE, FIGHT, COURT, GUARD, RIVAL, SHOW, BOUT, CALLING]), AFRAID = new Set([WHY_STAND, WHY_BEHIND, WHY_STAND_WITH, WHY_TO_MOTHER, WHY_BETWEEN]);
export const pressed = (a) => PRESSED.has(a.state) || (a.state === HERD && AFRAID.has(a.why));
// (a hunter: only one that knows you, or any on Friendly, which the run knows: hunters.js)
export function whyNot(a, sim = null) {
  if (a.tm !== null && a.tm.net > 0) return eatsPlants(SPECIES[a.k]) ? (wantsOf(a) < 1 ? 'full' : '') : 'net';          // (under a net it is neither afraid of you nor asleep nor busy: it has nowhere to go)
  const sp = SPECIES[a.k]; if (sp.sea) return 'swims'; if (a.flies) return 'flies'; if (!eatsPlants(sp)) { if (!sp.meat) return 'other'; if (!meaty(a)) return 'meat'; if (a.tm !== null) { if (a.tm.slp > 0 || a.tm.ph === 'rises') return 'sleeps'; if (a.tm.dz > 0) return 'drowsy'; if (a.tm.ph === 'meets' || a.tm.ph === 'roars') return 'busy'; } if (!meat.takes(sim, a)) return 'meat'; }
  if (a.state === FLEE || (a.state === HERD && AFRAID.has(a.why))) return 'afraid'; if (pressed(a)) return 'busy'; if (a.state === REST && !(a.tm !== null && a.tm.on)) return 'asleep'; if (a.inW > 0) return 'water'; if (a.water < TAME.thirst[0]) return 'thirsty';
  return wantsOf(a) < 1 ? 'full' : '';
}

// ---- what a page tells ----
const newFolk = () => ({ people: [], foods: new Map(), mine: [], lost: [], way: TAME.way, log: [], n: 0, keepAt: -1e9 });
const say = (sim, a, what, more) => { const F = sim.folk; F.log.push({ n: ++F.n, tick: sim.tick, id: a.id, what, ...more }); if (F.log.length > 60) F.log.shift(); };
export function folkOf(sim, a) {
  if (a.tm === null) { a.tm = { trust: 0, tame: false, since: -1e9, knows: false, dn: 1, dz: 0, dzAt: 0, slp: 0, way: meaty(a) ? 'size' : sim.folk.way, ph: '', at: 0, until: 0, on: false, food: 0, feeds: 0, ate: 0, day: -1, k: 0, stops: 0, sx: 0, sy: 0, lx: a.x, ly: a.y, out: TAME.mouth * a.len, had: 0, rest: -1e9, scared: -1e9, hit: a.hitAt, order: '', ox: 0, oy: 0, or: 0, need: '', free: true, due: 0, was: -1e9, alone: 0, far: false, v: 0, way0: 0, won: 0, best: Infinity, bestAt: 0, bx: 0, by: 0, ford: null, bank: false, more: 0, via: null, off: -1e9, offX: 0, offY: 0, hurt: false, guard: false, foe: null, ride: false, rh: 0, left: TAME.low.left, egg: undefined, mum: null, led: false, net: 0 }; sim.folk.mine.push(a); }
  return a.tm;
}
export function tellFolk(sim, m) {
  const F = sim.folk || (sim.folk = newFolk());
  if (m.people) F.people = m.people; if (m.way && TAME.ways[m.way]) { F.way = m.way; for (const a of F.mine) if (!a.tm.tame && !meaty(a)) a.tm.way = m.way; }
  if (m.food) { const was = F.foods.get(m.food.id), f = { forId: 0, wx: 0, wy: 0, out: 0, good: 'berries', ...was, ...m.food }; f.by = was ? was.by : null; F.foods.set(f.id, f); if (!was && f.kind === 'hand' && f.forId) { const a = F.mine.find((b) => b.id === f.forId); if (a) a.tm.rest = -1e9; } }          // (a hand held out anew: whatever it had given up on before was another place)
  if (m.gone !== undefined) F.foods.delete(m.gone); if (m.eggs && eggs !== null) eggs.tell(sim, m.eggs);
  if (m.order) { const a = sim.animals.find((b) => b.id === m.order.id); if (a && a.tm !== null && a.tm.tame) { const t = a.tm; t.order = m.order.what; t.who = m.order.who ?? null; t.ox = m.order.x ?? a.x; t.oy = m.order.y ?? a.y; t.or = m.order.r || (t.order === 'home' ? TAME.home.r : TAME.stay.r); t.due = 0; t.was = sim.tick; /* (whoever told it is there: it does not run up to them for that) */ t.alone = 0; t.bank = false; t.ford = t.via = null; t.off = -1e9; F.kept = -1; /* (told back at once with what is kept: a game saved right after knows it) */ if (t.on && !t.food) end(sim, a); wake(sim, a); } }
  if (m.ride) { const q = m.ride, a = F.mine.find((b) => b.id === q.id); if (a && a.alive && a.tm.tame) { const t = a.tm; if (q.off) { if (t.ride) { t.ride = false; end(sim, a); F.kept = -1; } } else { t.ride = true; t.sx = q.x; t.sy = q.y; t.rh = q.h; t.v = q.v; } wake(sim, a); } }
  if (m.over) { const a = F.mine.find((b) => b.id === m.over.id); if (a && a.tm.tame) { a.tm.via = m.over.off ? null : [m.over.x, m.over.y]; wake(sim, a); } }          // (one that is to go over a bridge: it waits its turn there, till the page walks it over, or lets it be)
  if (m.runs) { const a = F.mine.find((b) => b.id === m.runs.id); if (a) a.tm.run = m.runs.v; }
  if (m.dart && meat !== null) meat.dart(sim, m.dart); if (m.net) netted(sim, m.net);
  if (m.own) { const a = sim.animals.find((b) => b.id === m.own); if (a && a.alive && (!SPECIES[a.k].meat || meaty(a))) { const t = folkOf(sim, a); t.trust = 1; t.tame = true; F.kept = -1; say(sim, a, 'own'); } }          // (for a try page, or an address of a game's: yours at once)
  if (m.bring) { const a = F.mine.find((b) => b.id === m.bring.id), O = sim.world.obstacles, { x, y } = m.bring; if (a && a.alive && a.tm.tame && sim.world.canWalk(x, y, a) && !(O && sim.T.trees > 0 && inObstacle(O, sim.T, x, y, a.h, a.bodyS, a.bodyR, a.m)) && labAt(sim, a, x, y) <= 0) { wake(sim, a); put(sim, a, x, y, a.h); a.route = null; say(sim, a, 'brought'); } }
}
// (a body set down at a place: where it is, where it came from and the square it stands on)
function put(sim, a, x, y, h) { const w = sim.world; a.x = a.x0 = x; a.y = a.y0 = y; a.h = h; a.vx = a.vy = 0; a.cell = w.cellAt(x, y); a.bank = w.bank[a.cell]; }

// ---- every tick there are people, before the animals step: who takes notice of which food ----
export function stepFolk(sim) {
  const F = sim.folk; if (F.guard !== undefined) eggs.step(sim); if (!F.foods.size && !F.mine.length) return;
  for (let i = F.mine.length - 1; i >= 0; i--) { const a = F.mine[i]; if (!a.alive) { F.mine.splice(i, 1); F.lost.push({ id: a.id, k: a.k, form: a.form, tame: a.tm.tame, cause: CAUSES[a.cause] || '', tick: sim.tick }); say(sim, a, 'lost', { cause: CAUSES[a.cause] || '', tame: a.tm.tame, trust: a.tm.trust }); for (const f of F.foods.values()) if (f.by === a) f.by = null; } }
  back(sim, F);
  // (one that goes with someone, or meets them about the lab, is not asleep to it for the length of a mouthful)
  for (const a of F.mine) { const m = a.tm; if (!m.tame || m.on || !m.order || m.need || a.next <= sim.tick + 1) continue; const p = whose(F, a); if (!p) continue; if (m.bank && sim.tick % 6) continue; if (m.order === 'follow' || m.hurt ? !waitsOff(sim, m, p) && shortOf(sim, a, p) > (a.state === REST ? TAME.follow.wakes : TAME.follow.start) : greets(sim, a, m)) wake(sim, a); }
  for (const f of F.foods.values()) {
    if (f.by !== null && (!f.by.alive || f.by.tm.food !== f.id)) f.by = null; if (f.by !== null || !(f.n > 0)) continue;
    let best = null, bd = TAME.see[f.kind] || TAME.see.hand;
    if (f.forId) { const a = sim.animals.find((b) => b.id === f.forId); if (a && free(sim, a, f) && Math.hypot(a.x - f.x, a.y - f.y) < bd + a.len / 2) best = a; }
    else for (const a of sim.animals) { const d = Math.hypot(a.x - f.x, a.y - f.y); if (d < bd && free(sim, a, f)) { bd = d; best = a; } }
    if (best !== null) notices(sim, best, f);
  }
}
// YOU ARE BACK (people[0]: the player; not whoever works there) where some of yours live, after `again` seconds away: each of them will come to meet you once, the nearest first, each in its own time after the one before
function back(sim, F) {
  const T = TAME.home, you = F.people[0], tick = sim.tick; let fresh = null;
  for (const a of F.mine) { const m = a.tm; if (!m.tame || m.order !== 'home') continue; if (!you || Math.hypot(you[0] - m.ox, you[1] - m.oy) > m.or + T.sees) { m.due = 0; continue; } if (tick - m.was > secs(T.again)) (fresh ||= []).push(a); m.was = tick; }
  if (fresh === null) return; const off = (a) => Math.hypot(a.x - you[0], a.y - you[1]); fresh.sort((a, b) => off(a) - off(b) || a.id - b.id); let t = tick; for (const a of fresh) { t += secs(from(T.after, a, 11)); a.tm.due = t; }
}
// (its turn has come to meet you: not from too far off, and nobody gets up for it in the night)
const greets = (sim, a, m) => { const you = sim.folk.people[0]; return m.order === 'home' && m.due > 0 && sim.tick >= m.due && !!you && Math.hypot(you[0] - a.x, you[1] - a.y) < TAME.home.greet + a.len / 2 && (a.state !== REST || m.on || sim.light > TAME.home.light); };
// (where it stands with you then: on its own side of you, but not in the place of one that is there before it)
function beside(sim, a, you, r) {
  let w = Math.atan2(a.y - you[1], a.x - you[0]); for (let n = 0; n < 3; n++) for (const b of sim.folk.mine) { const q = b.tm; if (b === a || !b.alive || q.ph !== 'greet' || q.due > a.tm.due) continue; const u = Math.atan2(q.sy - you[1], q.sx - you[0]), need = (a.bodyR + b.bodyR + TAME.home.room) / Math.min(r, standOf(b)), d = wrap(w - u); if (Math.abs(d) < need) w = u + (d < 0 ? -need : need); }
  return [you[0] + Math.cos(w) * r, you[1] + Math.sin(w) * r];
}
// (how far before its middle its mouth is at its food, for food nobody has measured it for)
export const mouthOf = (a) => (TAME.mouths[SPECIES[a.k].id] ?? TAME.mouth) * a.len;
const free = (sim, a, f) => whyNot(a, sim) === '' && goodFor(a, f.good) && !(a.tm !== null && a.tm.ride) && (a.tm === null || ((a.tm.food === 0 || !a.tm.on) && a.tm.ph !== 'startled' && sim.tick - a.tm.rest > 0 && sim.tick - a.tm.scared > secs(TAME.scare.again)));
function notices(sim, a, f) { const m = folkOf(sim, a); f.by = a; m.food = f.id; m.out = f.out > 0 ? f.out : mouthOf(a); m.had = 0; m.stops = 0; m.lx = f.x; m.ly = f.y; phase(sim, a, 'look', from(TAME.look, a, 1) * (m.tame ? 0.4 : 1)); wake(sim, a); }
function phase(sim, a, ph, s = 0) { const m = a.tm; if (m.ph !== ph) { m.ph = ph; m.at = sim.tick; } m.until = s ? sim.tick + Math.max(1, secs(s)) : 0; m.on = ph !== ''; a.route = null; if (ph === 'come' || ph === 'eat' || ph === 'startled') say(sim, a, ph); }
// (done with it: back to what it would do by itself)
function end(sim, a) { const m = a.tm; m.food = 0; m.ph = ''; m.on = false; a.state = IDLE; a.why = 0; a.route = null; a.thinkAt = sim.tick; a.homeX = a.x; a.homeY = a.y; }

const standOf = (a) => TAME.follow.near + a.len * 0.5;   // (how far from you it stands, its middle to yours)
// (the one it was told to go with: people keep their places in the list, null while one is away; told of nobody by name, whoever is nearest)
const whose = (F, a) => { const m = a.tm; if (m.who === null || m.who === undefined || (m.order !== 'follow' && !m.hurt)) return nearest(F, a.x, a.y); const p = F.people[m.who]; return p ? { p, d: Math.hypot(p[0] - a.x, p[1] - a.y) } : null; };
const nearest = (F, x, y) => { let b = null, bd = Infinity; for (const p of F.people) { if (!p) continue; const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; b = p; } } return b && { p: b, d: bd }; };
// (the place it stands at with someone, and how far it is short of it: with him in the lab, the edge of the lab's ground)
let PX = 0, PY = 0; const shortOf = (sim, a, p) => { const s = standOf(a); if (p.d <= s) { PX = a.x; PY = a.y; return 0; } const k = s / p.d; [PX, PY] = outside(sim, a, p.p[0] + (a.x - p.p[0]) * k, p.p[1] + (a.y - p.p[1]) * k); return Math.hypot(PX - a.x, PY - a.y); };
// (given up on getting to him, till he has moved or a while has passed; and is it getting any nearer to where it is going? With no step nearer for `give.after` seconds it is not)
const waitsOff = (sim, m, p) => sim.tick < m.off && Math.hypot(p.p[0] - m.offX, p.p[1] - m.offY) < TAME.give.moved;
// (a: one on a long way, round a river or a cliff: as long as it is walking on it is getting there)
const stuckFor = (sim, m, ph, left, a = null) => { if (m.ph !== ph || left < m.best - 1 || (a !== null && Math.hypot(a.x - m.bx, a.y - m.by) > 15)) { m.best = left; m.bestAt = sim.tick; if (a !== null) { m.bx = a.x; m.by = a.y; } } return sim.tick - m.bestAt > secs(TAME.give.after); };
const mend = (a, k) => { if (a.tm.tame && a.health < 1) a.health = Math.min(1, a.health + k); };
function move(sim, a, by) { const m = a.tm, was = m.trust; m.trust = Math.max(0, Math.min(1, was + by)); if (m.trust > 0.999) m.trust = 1; if (m.trust >= 1 && !m.tame) { m.tame = true; m.since = sim.tick; say(sim, a, 'tame'); } else if (m.trust !== was) say(sim, a, 'trust', { trust: m.trust }); }

// ---- UNDER A NET ---- (the page's own, thrown over it: { net: { id } } it is over it, { net: { id, off: true } } it is taken off. It lies there, hears and minds nobody, is hurt by nobody's net, and eats out of a hand
// that is near enough. While it eats, and is about to, the time does not run: the net gives as many handfuls as you have. Then it wriggles free and runs a little way; one that trusts you by then stays with you)
export const holdsNet = (a) => { const sp = SPECIES[a.k], N = TAME.net; return a.alive && !sp.sea && !a.flies && a.inW <= 0 && a.m <= N.most && a.m >= N.least && !(a.tm !== null && (a.tm.tame || a.tm.ride || a.tm.slp > 0 || a.tm.net > 0)); };
function netted(sim, q) {
  const a = sim.animals.find((b) => b.id === q.id); if (!a) return; if (q.off) { if (a.tm !== null && a.tm.net > 0) unnet(sim, a, 'taken'); return; } if (!holdsNet(a)) { say(sim, a, 'no net'); return; }
  const m = folkOf(sim, a), hunts = meaty(a) && meat.hunts(a), T = TAME.net; m.net = sim.tick + secs(hunts ? T.hunter : T.secs); m.hit = a.hitAt; m.food = 0; m.lx = a.x + Math.cos(a.h) * a.len; m.ly = a.y + Math.sin(a.h) * a.len; if (meaty(a)) meat.calms(sim, a); a.target = null; a.food = null; a.threat = null; m.free = false; phase(sim, a, 'net'); m.at = sim.tick; say(sim, a, 'netted', { secs: hunts ? T.hunter : T.secs }); wake(sim, a);
}
function unnet(sim, a, why) {
  const m = a.tm; m.net = 0; m.food = 0; say(sim, a, 'net off', { why }); a.state = IDLE; m.at = sim.tick; if (meaty(a)) { m.at = sim.tick; meat.rises(sim, a, m); wake(sim, a); return; } if (m.tame) { end(sim, a); m.rest = sim.tick + secs(2); wake(sim, a); return; }
  // (off it goes, away from whoever is nearest: by the way that is open)
  const p = nearest(sim.folk, a.x, a.y), th = p ? Math.atan2(a.y - p.p[1], a.x - p.p[0]) : a.h, w = sim.world, O = w.obstacles; m.scared = sim.tick; m.far = false; phase(sim, a, 'startled', 8); m.at = sim.tick; m.lx = p ? p.p[0] : a.x; m.ly = p ? p.p[1] : a.y; m.sx = a.x; m.sy = a.y;
  for (const t of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.6]) { const x = a.x + Math.cos(th + t) * TAME.net.off, y = a.y + Math.sin(th + t) * TAME.net.off; if (w.canWalk(x, y, a) && labAt(sim, a, x, y) <= 0 && !(O && sim.T.trees > 0 && inObstacle(O, sim.T, x, y, th + t, a.bodyS, a.bodyR, a.m))) { m.sx = x; m.sy = y; break; } } wake(sim, a);
}
function underNet(sim, a, m) {
  const F = sim.folk, T = TAME, tick = sim.tick, since = Math.max(0, tick - a.last), due = m.until && tick >= m.until; let f = (m.food && F.foods.get(m.food)) || null; if (m.food && !f) m.food = 0; if (f && f.kind !== 'hand') { m.food = 0; f = null; }
  // (a hunter has bitten it: the net is off, and it runs for its life)
  if (a.hitAt > m.hit) { m.hit = a.hitAt; unnet(sim, a, 'hurt'); return false; } if (a.inW > 0) { unnet(sim, a, 'water'); return false; }
  const near = f && !f.soon && f.n > 0 && Math.hypot(a.x - f.x, a.y - f.y) < m.out + T.net.hand; if (f || m.ph === 'eat' || m.ph === 'chew') m.net += since; if (f) { m.lx = f.x; m.ly = f.y; }
  if (m.ph === 'eat') { if (!near) phase(sim, a, 'net'); else if (due) { bite(sim, a, m, f); if (m.ph === '') phase(sim, a, 'net'); } }
  else if (m.ph === 'chew') { if (due) phase(sim, a, near ? 'eat' : 'net', near ? T.eat : 0); }
  else if (near) { if (m.ph !== 'look') phase(sim, a, 'look', from(T.net.looks, a, 1)); else if (due) phase(sim, a, 'eat', T.eat); } else if (m.ph !== 'net' && !(f && m.ph === 'look')) phase(sim, a, 'net'); else if (m.ph === 'look') m.until = tick + secs(T.net.looks[0]);
  if (tick >= m.net) { unnet(sim, a, 'free'); return false; }
  m.on = true; m.free = false; a.state = REST; a.why = m.ph === 'eat' || m.ph === 'chew' ? WHY_FED : WHY_STAYS; a.target = null; a.food = null; a.threat = null; a.thinkAt = Math.max(a.thinkAt, tick + secs(1)); return true;
}
// (one mouthful: what it eats, and what that does for its trust)
function bite(sim, a, m, f) {
  const T = TAME, tick = sim.tick, full = mealOf(a), n = Math.min(full, f.n, wantsOf(a)); if (n < 1) { say(sim, a, 'full'); m.rest = tick + secs(60); end(sim, a); return; }
  f.n -= n; gain(sim, a, n * berryFood(a), 0); m.ate += n; m.feeds++; m.had++; const day = Math.floor(tick / TPD), part = Math.min(1, n / full), won = m.tame ? 0 : m.way === 'days' ? Math.min(gainOf(a, m, day), part / T.ways.days.days) : gainOf(a, m, day) * part; if (m.day !== day) m.won = 0; m.won += won; mend(a, T.mend.handful * part); say(sim, a, 'ate', { berries: n, food: f.id, left: f.n, good: f.good }); if (meaty(a)) meat.ate(sim, a, m); if (won > 0) move(sim, a, won); m.day = day; phase(sim, a, 'chew', from(T.chew, a, 6));
}

// ---- each step of an animal that has been fed, after its own thinking (behaviour.js stepOne): what it does about people, if nothing presses ----
function mindFolk(sim, a) {
  const F = sim.folk, m = a.tm, tick = sim.tick, T = TAME, was = m.on; if (F === null) return false; if (m.net > 0) return underNet(sim, a, m) || m.on;
  if (eggs !== null) { const s = eggs.mind(sim, a, m); if (s !== undefined) return s; }          // (a mother at her nest, a baby at your heels: eggs.js)
  if (meaty(a)) { const s = meat.mind(sim, a, m); if (s !== undefined) return s; }          // (drowsy, asleep, on its way, on guard: hunters.js)
  if (T.fade > 0 && !m.tame && m.trust > 0) m.trust = Math.max(0, m.trust - T.fade * (tick - a.last) / TPD);
  const near = nearest(F, a.x, a.y); if (m.tame) cared(sim, a, m, near);
  // (ridden: it goes where its rider has it go, and nothing else has it)
  if (m.ride) { m.food = 0; m.on = true; m.ph = 'ride'; m.free = true; a.state = m.v > 0.15 ? FOLLOW : IDLE; a.why = WHY_WITH_YOU; a.thinkAt = tick + secs(2); a.target = null; a.food = null; return true; }
  if (a.hitAt > m.hit) { m.hit = a.hitAt; if (!m.tame && m.trust > 0 && near && near.d < T.hurt.by) move(sim, a, -T.hurt.lose); }
  // (told to stay by the lab, and grown and well, it stands its ground before a hunter much smaller than itself, and looks at it: TAME.guard)
  if (m.guard && a.state === FLEE && a.threat && a.threat.alive && a.threat.m < T.guard * a.m) { m.foe = a.threat; m.food = 0; phase(sim, a, 'guard', 4); } else if (m.ph === 'guard' && (!m.guard || tick >= m.until)) { m.foe = null; end(sim, a); }
  if (m.ph === 'guard') { m.free = false; m.lx = m.foe.x; m.ly = m.foe.y; a.state = IDLE; a.why = WHY_STAYS; a.target = null; a.food = null; return true; }
  // (what presses comes first; what it was about to eat is let go)
  if (pressed(a) || a.inW > 0) { if (m.on) { const s = a.state, w = a.why; m.food = 0; m.ph = ''; m.on = false; a.state = s; a.why = w; } return false; }
  // (the food gone from before it: it looks at you a moment longer, then goes on with its day)
  const f = (m.food && F.foods.get(m.food)) || null; if (m.food && !f) { m.food = 0; if (m.ph !== 'chew' && m.ph !== 'startled') phase(sim, a, 'ask', 3); }
  // (thirst comes before any food of yours, or it would stand by berries it cannot get to till it died of it)
  if (m.food && m.ph !== 'eat' && a.water < T.thirst[0]) { m.rest = tick + secs(60); end(sim, a); return false; }
  // STARTLED: someone runs at it while it is thinking about food
  if (!m.tame && m.on && m.ph !== 'startled' && near && near.p[2] > T.scare.fast && near.d < T.scare.near + a.len / 2) {
    m.scared = tick; m.food = 0; m.far = false; move(sim, a, -T.scare.lose); phase(sim, a, 'startled', 6 + 0.5 * a.len); const dx = a.x - near.p[0], dy = a.y - near.p[1], d = Math.hypot(dx, dy) || 1; m.sx = a.x + dx / d * T.scare.off; m.sy = a.y + dy / d * T.scare.off; m.lx = near.p[0]; m.ly = near.p[1];
  }
  if (m.on && (m.food || m.ph === 'chew' || m.ph === 'ask' || m.ph === 'startled')) feeding(sim, a, m, m.food ? f : null, near);
  if (m.tame && !m.food && m.ph !== 'chew' && m.ph !== 'ask' && m.ph !== 'startled') minding(sim, a, m, near);
  if (!m.on) return was;
  a.thinkAt = Math.min(a.thinkAt, tick + secs(2)); a.target = null; a.food = null;
  const still = m.ph !== 'come' && m.ph !== 'startled' && !(m.free && (m.ph === 'follow' || m.ph === 'home' || m.ph === 'greet' || m.ph === 'stay'));
  a.state = m.ph === 'eat' && f && f.kind !== 'hand' ? GRAZE : still ? IDLE : m.ph === 'follow' || m.ph === 'greet' ? FOLLOW : WANDER;
  a.why = m.ph === 'startled' ? WHY_STARTLED : m.ph === 'eat' || m.ph === 'chew' ? WHY_FED : m.ph === 'follow' || m.ph === 'greet' ? WHY_WITH_YOU : m.ph === 'home' || m.ph === 'stay' ? WHY_STAYS : WHY_HELD_OUT;
  return true;
}
// ONE THAT TRUSTS YOU DOES NOT DIE OF OLD AGE (it stays in the prime of its life), and hurt it mends, faster lying down; `hurt`: from when it is badly hurt till it is well, it limps, and comes to you (behaviour.js die: no hunter kills it)
function cared(sim, a, m, near) {
  const T = TAME, most = T.age * a.lifeSteps, since = Math.max(0, sim.tick - a.last); if (sim.tick - a.born > most) a.born = sim.tick - Math.round(most);
  if (a.health < 1 && a.energy > 0.1 * a.eMax) mend(a, T.mend.day * (a.state === REST ? 2 : 1) * since / TPD);
  if (m.hurt ? a.health > T.low.well : a.health < T.low.hurt) { m.hurt = !m.hurt; if (!m.hurt) { a.leg = 0; a.limp = 0; a.bleed = 0; a.wound = 0; } say(sim, a, m.hurt ? 'hurt' : 'well'); } if (m.hurt) a.leg = 2;
  // (told to stay somewhere away from the lab, and nobody has come by for a long while: it walks home. One on a rope is led, `ride`, and waits)
  const c = sim.world.clearing; if (near !== undefined && m.order === 'stay' && c && !m.ride && !m.led && Math.hypot(m.ox - c.x, m.oy - c.y) > c.r + T.stay.away) { m.alone = near && near.d < T.stay.by ? 0 : m.alone + since * TICK; if (m.alone > T.stay.forgot) { m.order = 'home'; m.ox = c.x; m.oy = c.y; m.or = T.home.r; m.alone = 0; m.due = 0; m.off = -1e9; sim.folk.kept = -1; say(sim, a, 'goes home'); } }
  m.guard = (m.order === 'home' || m.order === 'stay') && !m.hurt && a.grow >= 1;
}
// how near people may be to food that lies there, for it to come
export const apartOf = (m, f) => (f.kind === 'hand' ? 0 : f.kind === 'trough' ? (m.tame ? 0 : TAME.apart.trough * (1 - m.trust)) : TAME.apart.least + (TAME.apart.tame - TAME.apart.least) * m.trust);
// (which way round the food there is ground for it to stand on: by the lab, a cliff or deep water not every side is; radians from the side it comes from, null: none)
const ROUND = [0, 0.4, -0.4, 0.7, -0.7, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, Math.PI];
const fits = (sim, a, f, m, w) => { const x = f.x + Math.cos(w) * m.out, y = f.y + Math.sin(w) * m.out, O = sim.world.obstacles; return sim.world.canWalk(x, y, a) && !(O && sim.T.trees > 0 && inObstacle(O, sim.T, x, y, w + Math.PI, a.bodyS, a.bodyR, a.m)); };
function sideOf(sim, a, m, f, ang) {
  if (m.side !== undefined && m.sideOf === f.id && fits(sim, a, f, m, m.side)) return m.side - ang; m.side = undefined; const most = f.kind === 'hand' ? 0.7 : Math.PI;      // (the side it has chosen it keeps, while that is free)
  for (const t of ROUND) if (Math.abs(t) <= most && fits(sim, a, f, m, ang + t)) { if (t) { m.side = ang + t; m.sideOf = f.id; } return t; }
  // (a trunk or a stone on every side: as near as it gets from here, if that is ground at all, and not the lab's)
  const c = sim.world.clearing; for (const t of ROUND) { const x = f.x + Math.cos(ang + t) * m.out, y = f.y + Math.sin(ang + t) * m.out; if (Math.abs(t) <= most && sim.world.canWalk(x, y, a) && !(c && Math.hypot(x - c.x, y - c.y) < c.r + a.bodyR)) return t; } return null;
}
// (the lab's own ground, which no animal walks on, physics.js clearingPosts: how far inside its edge a body's middle would be there; and the place at that edge nearest to x, y: round it, if that is on the other side; for the lab's very middle, on the animal's own side)
const labAt = (sim, a, x, y) => { const c = sim.world.clearing; return c ? c.r + a.bodyS + a.bodyR + 0.2 - Math.hypot(x - c.x, y - c.y) : -1; };
function outside(sim, a, x, y) { if (labAt(sim, a, x, y) <= 0) return [x, y]; const c = sim.world.clearing, far = Math.hypot(x - c.x, y - c.y) > c.r * 0.35, w = far ? Math.atan2(y - c.y, x - c.x) : Math.atan2(a.y - c.y, a.x - c.x), R = c.r + a.bodyS + a.bodyR + 0.6; return [c.x + Math.cos(w) * R, c.y + Math.sin(w) * R]; }
function feeding(sim, a, m, f, near) {
  const T = TAME, tick = sim.tick, due = m.until && tick >= m.until;
  if (f) {
    m.lx = f.x; m.ly = f.y;
    // (where it stands to eat: its mouth's reach from the food, on the side it comes from, no further round a hand than it can be reached from the front)
    let ang = Math.atan2(a.y - f.y, a.x - f.x); if (f.wx || f.wy) { const w = Math.atan2(f.wy, f.wx), off = wrap(ang - w), most = m.ph === 'eat' || m.ph === 'chew' || m.ph === 'ask' ? 1.3 : 0.7; ang = w + Math.max(-most, Math.min(most, off)); }
    const turn = m.ph === 'eat' || m.ph === 'chew' || m.ph === 'ask' ? 0 : sideOf(sim, a, m, f, ang); if (turn === null) { m.rest = tick + secs(30); say(sim, a, 'no way'); end(sim, a); return; } ang += turn; m.sx = f.x + Math.cos(ang) * m.out; m.sy = f.y + Math.sin(ang) * m.out;
    // (people too near to food that lies there: it stands and waits for them to step back)
    if (f.kind !== 'hand' && m.ph !== 'chew') { const p = nearest(sim.folk, f.x, f.y), room = meaty(a) && f.kind !== 'trough' ? meat.apart : apartOf(m, f); if (p && p.d < room * (m.ph === 'eat' ? 0.5 : 1)) { if (m.ph !== 'waits') phase(sim, a, 'waits'); m.lx = p.p[0]; m.ly = p.p[1]; return; } if (m.ph === 'waits') phase(sim, a, 'stop', from(T.stop, a, 2)); }
  }
  const gap = Math.hypot(m.sx - a.x, m.sy - a.y), turned = Math.abs(wrap(Math.atan2(m.ly - a.y, m.lx - a.x) - a.h));
  // (near enough to eat: its mouth reaches the food. A little too near is near enough: it draws its head in, and does not turn round to back away)
  const over = f ? m.out - Math.hypot(a.x - f.x, a.y - f.y) : 0, by = gap - Math.abs(over) < 0.1, ready = gap < 0.16 || (by && over > 0 && over < T.close * a.len), stays = gap < 0.35 || ready;
  if (f && by && over >= T.close * a.len && (m.ph === 'come' || m.ph === 'eat')) { phase(sim, a, 'ask', from(T.ask, a, 9)); return; }
  switch (m.ph) {
    case 'look': case 'stop': if (due && !(f && f.soon) && (turned < 0.6 || tick - m.at > secs(T.turns))) phase(sim, a, 'come'); break;          // (held from turning by a trunk beside it: walking turns it)
    case 'come': {
      if (f && f.soon) { phase(sim, a, 'look', T.look[0]); break; }
      if (tick - m.at > secs(90)) { m.rest = tick + secs(30); say(sim, a, 'no way'); end(sim, a); break; }          // (first: one that cannot turn to the food either gives up)
      if (ready || (gap < 1.2 && tick - m.at > secs(20))) { if (turned > 0.2) break; if (f && f.n > 0) phase(sim, a, 'eat', T.eat); else phase(sim, a, 'ask', from(T.ask, a, 3)); break; }
      // (its stops, by how far it has still to go: fewer the more it trusts)
      const n = m.trust >= T.bold ? 0 : m.trust >= T.bold / 2 ? 1 : 2; if (!m.way0) m.way0 = gap; if (m.stops < n && gap < m.way0 * T.stops[T.stops.length - n + m.stops] && gap > 1.5) { m.stops++; phase(sim, a, 'stop', from(T.stop, a, 4) * (1.2 - m.trust)); }
      break;
    }
    case 'eat': {
      if (!f || !(f.n > 0)) { phase(sim, a, 'ask', from(T.ask, a, 5)); break; } if (gap > 1.6 && !ready) { phase(sim, a, 'come'); break; } if (due) bite(sim, a, m, f); break;
    }
    case 'chew': if (!due) break;
      if (f && f.kind === 'trough' && m.had >= T.visit) { m.rest = tick + secs(from(T.again, a, 7)); end(sim, a); break; }
      if (wantsOf(a) < 1) { say(sim, a, 'full'); m.rest = tick + secs(60); end(sim, a); break; }
      if (f && f.n > 0) phase(sim, a, stays ? 'eat' : 'come', stays ? T.eat : 0); else phase(sim, a, 'ask', f || (meaty(a) && m.feeds > 1) ? from(T.ask, a, 8) : 3); break;
    case 'ask': if (f && f.n > 0 && !f.soon && !(by && over >= T.close * a.len)) { phase(sim, a, stays ? 'eat' : 'come', stays ? T.eat : 0); break; } if (near && !f) { m.lx = near.p[0]; m.ly = near.p[1]; } if (due && !(f && (f.keep || f.soon) && tick - m.at < secs(T.patient))) { m.rest = tick + secs(4); end(sim, a); } break;          // (keep: the hand is still held out, empty for the moment)
    case 'startled': if (m.far ? due : gap < 1.5 || due) { m.rest = tick + secs(2); if (m.until && !m.far) { m.far = true; m.sx = a.x; m.sy = a.y; m.until = tick + secs(4); } else { m.far = false; end(sim, a); } } break;
  }
  if (m.ph !== 'come' && m.ph !== 'stop') m.way0 = 0;
}

// ---- a tame one: with you, about the lab, or where it was told to stay; its own needs first ----
function minding(sim, a, m, near) {
  const T = TAME, tick = sim.tick, e = a.energy / a.eMax;
  // (thirsty or hungry it looks after itself, by its own wild thinking, and comes back after)
  if (m.need === 'water' ? a.water > T.thirst[1] : m.need === 'food' ? e > T.hunger[1] : false) m.need = ''; if (!m.need) m.need = a.water < T.thirst[0] ? 'water' : e < T.hunger[0] ? 'food' : '';
  const order = m.hurt ? 'follow' : m.order; if (order !== 'follow') m.bank = false; if (m.need || !order) { if (m.on) end(sim, a); return; }
  const off = (x, y) => Math.hypot(a.x - x, a.y - y), go = (ph, x, y) => { if (m.ph !== ph) phase(sim, a, ph); [m.sx, m.sy] = outside(sim, a, x, y); m.free = Math.hypot(m.sx - a.x, m.sy - a.y) > 0.8; m.more = 0; };
  // (somewhere it cannot get to: it lets it be for a while, and is at its own life)
  const stand = standOf(a), leave = (p) => { m.off = tick + secs(T.give.rest); m.offX = p ? p.p[0] : 0; m.offY = p ? p.p[1] : 0; end(sim, a); };
  if (order === 'follow') {
    near = whose(sim.folk, a);
    if (!near) { if (m.on) end(sim, a); return; }
    if (m.via) { m.bank = false; m.lx = near.p[0]; m.ly = near.p[1]; if (off(...m.via) > (m.on && m.free ? 0.9 : 1.8)) { go('follow', ...m.via); m.v = Math.max(near.p[2], 1.4); } else { m.free = false; if (m.ph !== 'follow') phase(sim, a, 'follow'); } return; }
    if (waitsOff(sim, m, near)) { if (m.on) end(sim, a); return; }
    const asleep = a.state === REST && !m.on, short = shortOf(sim, a, near), px = PX, py = PY;
    const out = m.on && outOf(sim, a, near, stand), W = out || (m.on ? short > 0.9 : short > (asleep ? T.follow.wakes : T.follow.start)), R = W ? waters(sim, a, m, near) : null; m.bank = R !== null && R.bank && R.dry;
    if (R !== null) {
      m.lx = near.p[0]; m.ly = near.p[1]; const d = off(R.x, R.y);
      if (!R.bank) { if (stuckFor(sim, m, 'follow', R.more + d, a)) { leave(near); return; } go('follow', R.x, R.y); m.more = R.more; m.v = near.p[2]; }
      else if (d > (m.on ? (m.free ? 1.2 : 3) : T.river.graze)) { go('follow', R.x, R.y); m.v = 0; } else if (near.d < T.river.look) { m.free = false; if (m.ph !== 'follow') phase(sim, a, 'follow'); } else if (m.on) end(sim, a);
      return;
    }
    if (W) { if (near.p[2] > 0.3) m.best = Infinity; if (stuckFor(sim, m, 'follow', short)) { leave(near); return; } go('follow', out ? near.p[0] : px, out ? near.p[1] : py); m.lx = near.p[0]; m.ly = near.p[1]; m.v = near.p[2]; }
    else if (m.on) { if (near.p[2] > 0.3) { m.free = false; m.lx = near.p[0]; m.ly = near.p[1]; m.until = 0; } else if (!m.until) { m.free = false; m.until = tick + secs(from([1.5, 4], a, 9)); } else if (tick >= m.until) end(sim, a); }
    return;
  }
  const d = off(m.ox, m.oy), home = order === 'home';
  if (home && greets(sim, a, m)) {
    const you = sim.folk.people[0], far = off(you[0], you[1]); m.lx = you[0]; m.ly = you[1]; m.v = you[2];
    if (far > stand + 0.5) { if (m.ph === 'greet' && tick - m.at > secs(T.give.after)) { m.due = 0; end(sim, a); return; } go('greet', ...beside(sim, a, you, stand)); } else { m.free = false; if (m.ph !== 'greet') phase(sim, a, 'greet'); }
    if (m.free) m.until = 0; else if (!m.until) m.until = tick + secs(from(T.home.long, a, 10)); else if (tick >= m.until) { m.due = 0; end(sim, a); } return;
  }
  if (m.ph === 'greet') end(sim, a);
  const c = sim.world.clearing, in1 = Math.max(m.or * 0.55, c && Math.hypot(m.ox - c.x, m.oy - c.y) < c.r ? c.r + a.bodyS + a.bodyR + 2.5 : 0); // (a fence stands between it and the lab, and there is a way in, an open gate: it lives inside)
  const outer = home && sim.world.fence !== null && sim.world.fence.crosses(a.x, a.y, m.ox, m.oy) && wayIn(sim, a, m);
  if (m.on ? d > in1 || outer : (outer || d > Math.max(m.or, in1 + 4)) && tick >= m.off) { if (stuckFor(sim, m, order, d, home && d > m.or ? a : null)) { leave(null); return; } go(order, m.ox, m.oy); m.lx = m.ox; m.ly = m.oy; m.v = 0; } else if (m.on) end(sim, a);
}

// WATER BETWEEN IT AND WHOEVER IT GOES WITH, too deep for one that is too heavy to swim (ford.js, tamerules.js `river`): null: none, and it comes straight; { x, y, more }: the next place on its way round by a ford, and how much
// farther it is from there; { x, y, bank, dry }: there is no such way, and that is as near as it gets. dry: whoever it goes with is on land (up on a bridge or in a boat he is still on his way, and it only stands and waits)
function waters(sim, a, m, p) {
  const T = TAME.river, w = sim.world, W = a.m > T.big && !a.flies && w.ford ? w.ford() : null; if (W === null) { m.ford = null; return null; }
  const deep = T.legs * wadeOf(a) / 0.7, px = p.p[0], py = p.p[1], age = m.ford ? sim.tick - m.ford.at : Infinity; let f = m.ford;
  if (f && age > secs(T.again) && (Math.hypot(px - f.gx, py - f.gy) > 8 || (f.bank && age > secs(20)))) f = null;
  if (f === null) {
    if (W.free(a.x, a.y, px, py, deep)) { m.ford = null; return null; }
    const q = W.way(a.x, a.y, px, py, a.m, deep); f = { at: sim.tick, gx: px, gy: py, k: 0, deep, pts: null, bank: null, dry: true };
    if (q !== null && q !== 'wet' && q.long <= T.most + p.d) f.pts = q.pts; else { f.dry = q !== 'wet' && W.depth(px, py) <= deep; f.bank = W.bank(a.x, a.y, px, py, a.m, deep, a.bodyS + 0.6); }
    m.ford = f;
  }
  if (f.bank !== null) return { x: f.bank[0], y: f.bank[1], bank: true, dry: f.dry, more: 0 };
  const P = f.pts; while (f.k < P.length && (Math.hypot(P[f.k][0] - a.x, P[f.k][1] - a.y) < 2.5 || (f.k + 1 < P.length && Math.hypot(P[f.k][0] - a.x, P[f.k][1] - a.y) < 14 && W.free(a.x, a.y, P[f.k + 1][0], P[f.k + 1][1], deep) && w.clearLine(a.x, a.y, P[f.k + 1][0], P[f.k + 1][1], a.m, true)))) f.k++;
  if (f.k >= P.length) { m.ford = null; return null; } let more = 0; for (let i = f.k + 1; i < P.length; i++) more += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return { x: P[f.k][0], y: P[f.k][1], bank: false, dry: true, more };
}
// (a big one that waded to you does not stop with its legs in the river while you stand on land: it comes out, as far as there is room beside you)
function outOf(sim, a, p, stand) { const w = sim.world; if (a.m <= TAME.river.big || !w.ford || p.d <= stand + 1.5 || p.d > 40) return false; const W = w.ford(); return W.depth(a.x, a.y) > 0.3 && W.depth(p.p[0], p.p[1]) < 0.1; }
const wayIn = (sim, a, m) => { const w = sim.world, [x, y] = outside(sim, a, m.ox, m.oy), c = w.stretchAt(a.x, a.y, a.m); return c >= 0 && w.stretchAt(x, y, a.m) === c; };

// ---- and the step itself ----
// (the pace that takes it over this ground at v metres a second: trees and slopes hold a big body back, behaviour.js steer, so it steps out for them. `most`: how hard it goes at the very most, 2 being all its own legs have)
export function paceFor(sim, a, v, most = TAME.follow.hard) { const w = sim.world, sl = w.slopeAt(a.x, a.y); v /= Math.max(0.4, (sim.S.balance.refuges ? 1 - a.forestK * w.forest[a.cell] : 1) * (sl > 0 ? Math.max(0.35, 1 - sl / 45) : 1)); return v <= a.walk ? Math.max(0.35, v / a.walk) : Math.min(most, 1 + (v - a.walk) / Math.max(0.1, a.vtop - a.walk)); }
// (one of yours goes with you as fast as the page says it can run, on whatever ground you run over: so hard that it comes to that there)
const hardest = (sim, a, m) => { if (!(m.run > a.walk)) return TAME.follow.hard; const w = sim.world, sl = w.slopeAt(a.x, a.y), k = Math.max(0.4, (sim.S.balance.refuges ? 1 - a.forestK * w.forest[a.cell] : 1) * (sl > 0 ? Math.max(0.35, 1 - sl / 45) : 1)); return Math.max(TAME.follow.hard, 1 + (m.run / k - a.walk) / Math.max(0.1, a.vtop - a.walk)); };
// (it turns where it stands as fast as it turns walking, never at once: a body this size swings round in seconds)
export function round(sim, a, x, y, dt) { const dh = wrap(Math.atan2(y - a.y, x - a.x) - a.h), t = a.turn * 1.5 * dt; if (Math.abs(dh) > 0.03) turnTo(sim, a, wrap(a.h + Math.max(-t, Math.min(t, dh)))); }
export function creep(sim, a, x, y, pace, dt) { const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy); if (d < 0.12) { stop(a); return d; } if (d > 3) return goTo(sim, a, x, y, pace, dt); a.route = null; a.soar = false; steer(sim, a, Math.atan2(dy, dx), Math.min(pace, Math.max(0.4, d / 1.6)), d, dt); return d; }
// (on its way by a ford: it turns where it stands before it goes on another way, at a run it would swing out into the deep; where there is water on this piece of the way it walks; and it never steps where the river is too deep for it)
function wades(sim, a, m, v, dt) {
  const W = sim.world.ford(), dx = m.sx - a.x, dy = m.sy - a.y, d = Math.hypot(dx, dy), to = Math.atan2(dy, dx), dh = Math.abs(wrap(to - a.h)), deep = m.ford.deep; a.route = null; if (!W.free(a.x, a.y, m.sx, m.sy, 0)) v = Math.min(v, 1.15 * a.walk); else v = Math.min(v, Math.max(a.walk, a.turn * 9, d * 0.45));
  const step = v * dt, h = a.h + Math.max(-a.turn * dt, Math.min(a.turn * dt, wrap(to - a.h))); if (dh > 0.45 || (dh > 0.04 && Math.max(W.depth(a.x + Math.cos(h) * step, a.y + Math.sin(h) * step), W.depth(a.x + Math.cos(h) * step * 2, a.y + Math.sin(h) * step * 2)) > deep + 0.05)) { const h0 = a.h; stop(a); round(sim, a, m.sx, m.sy, dt); if (Math.abs(wrap(a.h - h0)) > 1e-3) return; v = 0.6 * a.walk; /* (a trunk beside it and no room to turn on the spot: it turns as it walks on) */ }
  a.soar = false; steer(sim, a, to, paceFor(sim, a, v, hardest(sim, a, m)), d + 0.5, dt);
}
function actFolk(sim, a, dt) {
  const m = a.tm, T = TAME; if (m.net > 0) { stop(a); return; } if (eggs !== null && eggs.act(sim, a, m, dt)) return; if (meat !== null && meat.act(sim, a, m, dt)) return;          // (eggs.js, hunters.js)
  switch (m.ph) {
    case 'ride': { const w = sim.world; a.x = m.sx; a.y = m.sy; a.h = m.rh; a.cell = w.cellAt(a.x, a.y); a.bank = w.bank[a.cell]; break; }
    case 'come': if (Math.hypot(m.sx - a.x, m.sy - a.y) < 0.16 || (Math.hypot(m.lx - a.x, m.ly - a.y) < m.out && Math.hypot(m.sx - a.x, m.sy - a.y) < TAME.close * a.len)) { stop(a); round(sim, a, m.lx, m.ly, dt); } else creep(sim, a, m.sx, m.sy, paceFor(sim, a, a.walk * (T.pace[0] + (T.pace[1] - T.pace[0]) * m.trust)), dt); break;
    case 'startled': if (m.far) { stop(a); round(sim, a, m.lx, m.ly, dt); } else goTo(sim, a, m.sx, m.sy, 1.3, dt); break;
    case 'follow': case 'home': case 'greet': case 'stay': if (m.free) { const d = Math.hypot(m.sx - a.x, m.sy - a.y) + m.more; let v = Math.max(0.6 * a.walk, m.v + (d - 1) * 0.3); if (m.ph === 'greet') v = Math.min(v, Math.max(m.v, a.walk + ((m.run || a.vtop) - a.walk) * (T.home.keen[0] + (T.home.keen[1] - T.home.keen[0]) * own(a, 0, 12)))); else if (m.ph !== 'follow') { const p = nearest(sim.folk, a.x, a.y); v = Math.min(v, a.walk * T.home.pace[p && p.d < T.home.greet ? 0 : 1]); }          /* (to meet you each at a pace of its own; home it walks, a little faster where nobody sees it) */ if (m.ph === 'follow' && m.ford !== null && m.ford.pts !== null) { wades(sim, a, m, m.hurt ? Math.min(v, 0.75 * a.walk) : v, dt); break; } creep(sim, a, m.sx, m.sy, paceFor(sim, a, m.hurt ? Math.min(v, 0.75 * a.walk) : v, hardest(sim, a, m)), dt);          // (badly hurt, it limps)
      break; }   // eslint-disable-line no-fallthrough
    default: stop(a); if (Math.hypot(m.lx - a.x, m.ly - a.y) > 0.3 * a.len) round(sim, a, m.lx, m.ly, dt);
  }
}
// (one of yours lives among people now, by the lab: on whatever way it goes of itself, it goes round whoever stands or walks in it, by the nearer side, and never through them. want: the way it means to go; most: how far)
const NEAR_YOU = { come: 1, look: 1, eat: 1, chew: 1, ride: 1 };
function roundYou(sim, a, want, most, dt) {
  const m = a.tm, F = sim.folk; if (F === null || NEAR_YOU[m.ph] || m.ride) return want; let on = false;
  for (let k = 0; k < 2; k++) for (const p of F.people) {
    if (!p) continue; const dx = p[0] - a.x, dy = p[1] - a.y, d = Math.hypot(dx, dy), clear = a.bodyR + TAME.round, far = a.len / 2 + 1.5 + a.v; if (d > far + clear || d < 1e-6) continue; const along = dx * Math.cos(want) + dy * Math.sin(want), side = dy * Math.cos(want) - dx * Math.sin(want); if (along < -a.bodyS * 0.5 || Math.abs(side) >= clear || (most < d - clear - a.bodyS && k === 0)) continue;
    const to = Math.atan2(dy, dx), now = wrap(to - a.h), s = Math.abs(side) > clear * 0.35 ? Math.sign(side) : Math.sign(now) || 1; want = wrap(to - s * (d <= clear ? 1.9 : Math.asin(clear / d) + 0.04)); on = true;
  }
  // (what it wants is right where you stand: after a while it thinks of something else)
  if (on) { if ((m.rnd = (m.rnd || 0) + dt) > 8) { m.rnd = 0; a.route = null; if (!m.on) wake(sim, a); } } else if (m.rnd) m.rnd = Math.max(0, m.rnd - dt * 0.5); return want;
}
hookFolk({ mind: mindFolk, act: actFolk, round: roundYou });
// (nests, eggs and babies are eggs.js's, which sim.js asks for: it is handed what it needs of this file and hands back its own part)
let eggs = null; export function hookEggs(h) { eggs = h; } export { phase, end, nearest, put, say };

// ---- what is told back ----
const R3 = (x) => Math.round(x * 1000) / 1000;
export function folkNow(sim) {
  const F = sim.folk, w = sim.world.width / 2, ROUND = 26, mine = F.mine.filter((a) => a.alive).map((a) => { const m = a.tm; return { id: a.id, k: a.k, form: a.form, trust: R3(m.trust), tame: m.tame, way: m.way, ph: m.ph, at: m.at, until: m.until, food: m.food, order: m.order, need: m.need, feeds: m.feeds, ate: m.ate, free: m.free, hurt: m.hurt, guard: m.guard, bank: (m.bank && m.order === 'follow' && !m.ride) || undefined, fords: (m.ford !== null && m.ford.pts !== null && m.order === 'follow' && !m.ride && m.on) || undefined, net: m.net || undefined, lx: m.lx - w, lz: m.ly - w, hunger: R3(1 - a.energy / a.eMax), water: R3(a.water), health: R3(a.health), grow: R3(a.grow), whole: Math.round(a.adult), egg: m.egg, meal: m.egg && eggs !== null ? eggs.meal(a) : undefined, mum: m.mum ? m.mum.id : undefined, stuck: m.on && m.free && a.noWayT > sim.tick - secs(12), walk: R3(a.walk), top: R3(a.vtop), turn: R3(a.turn), ...(meaty(a) ? meat.now(a, m) : null) }; });
  const round = []; for (const a of sim.animals) { if (!a.alive || SPECIES[a.k].sea) continue; const p = nearest(F, a.x, a.y); if (!p || p.d > ROUND + a.len / 2) continue; round.push({ id: a.id, k: a.k, off: R3(p.d), why: whyNot(a, sim), wants: SPECIES[a.k].meat && !meaty(a) ? 0 : wantsOf(a), ...(meaty(a) ? { eats: 'meat', meal: mealOf(a) } : null), day: dayOf(a), kg: Math.round(a.m), feeds: feedsOf(a, a.tm ? a.tm.way : F.way) }); }
  const out = { mine, round, foods: [...F.foods.values()].map((f) => ({ id: f.id, kind: f.kind, good: f.good, n: f.n, by: f.by ? f.by.id : 0 })), log: F.log.slice(-20), way: F.way, lost: F.lost.slice(-10), ...(eggs !== null ? eggs.told(sim) : null) };
  if (!sim.tameAt && (sim.tick - F.keepAt >= secs(5) || F.kept !== F.n)) { F.keepAt = sim.tick; F.kept = F.n; out.keep = keepFolk(sim); } return out;
}
// what is kept of the animals that know you, for a saved game: who each is (its number, kind, sex, genes: every run begins with the same animals, so the same one is there again), where, how it is
export function keepFolk(sim) {
  const w = sim.world.width / 2; if (!sim.folk) return [];
  return sim.folk.mine.filter((a) => a.alive && (a.tm.trust > 0 || a.tm.tame)).map((a) => { const m = a.tm; return { id: a.id, kind: SPECIES[a.k].id, form: a.form, sex: a.sex, genes: Array.from(a.g, R3), x: R3(a.x - w), z: R3(a.y - w), h: R3(a.h), age: sim.tick - a.born, grow: R3(a.grow), food: R3(a.energy / a.eMax), water: R3(a.water), health: R3(a.health), trust: R3(m.trust), tame: m.tame, way: m.way, feeds: m.feeds, ate: m.ate, today: m.day === Math.floor(sim.tick / TPD) ? R3(m.won) || 0.001 : 0, order: m.order, who: m.who, egg: m.egg, ox: R3(m.ox - w), oz: R3(m.oy - w), or: m.or, alone: Math.round(m.alone) || undefined }; });
}
// AS A RUN BEGINS (world.tame: what keepFolk gave the last time). Each is found again by its number and what it was born with, and set down where it was, as it was; one that was born in the
// earlier run, and so is not among those this one begins with, is made again from its genes, its age and its size: its parents, its scars and its name in the island's story are lost.
// (world.tameAt: a page that opens its run at an hour of the day has them set down as the run gets there (sim.js runTo), not at sunrise: they would live those hours alone at every opening, older each time.
// What was found is then in the middle of its wild day, asleep or running: that is let go of)
export function startFolk(sim, list) {
  if (!Array.isArray(list) || !list.length) return []; sim.folk = sim.folk || newFolk(); const w = sim.world, half = w.width / 2, got = [];
  for (const q of list) {
    const k = SPECIES.findIndex((s) => s.id === q.kind); if (k < 0 || !Array.isArray(q.genes)) continue;
    let a = sim.animals.find((b) => b.id === q.id && b.k === k && b.sex === q.sex && b.form === q.form && b.alive && b.g.length === q.genes.length && q.genes.every((g, i) => Math.abs(g - b.g[i]) < 0.002)), found = !!a;
    if (!a) { let lin = -1; for (const l of sim.lines) if (l.k === k && l.ended < 0 && l.parent < 0) lin = l.id; if (lin < 0) lin = sim.addLine(k, -1); const g = Float32Array.from(q.genes); a = makeAnimal(sim, k, lin, g, q.x + half, q.z + half, Math.max(0.05, q.grow)); a.sex = q.sex; a.form = q.form; fitGenes(sim, a); sim.animals.push(a); sim.lines[lin].n++; }
    a.grow = Math.max(0.05, Math.min(1, q.grow)); a.born = sim.tick - q.age; fitMass(sim, a);
    let x = q.x + half, y = q.z + half; if (!w.canWalk(x, y, a)) { const p = w.nearOpen ? w.nearOpen(x, y, a.m) : null; if (p) { x = p[0]; y = p[1]; } } wake(sim, a); if (w.canWalk(x, y, a)) { put(sim, a, x, y, q.h || 0); a.homeX = x; a.homeY = y; } a.v = 0; a.state = IDLE; a.why = 0; a.target = a.threat = a.food = a.route = null; a.thinkAt = sim.tick; a.last = sim.tick; a.next = Math.min(a.next, sim.tick + 1); a.inW = 0; if (sim.nextDue > a.next) sim.nextDue = a.next;
    a.energy = Math.max(0.05, q.food) * a.eMax; a.water = Math.max(0.05, q.water); a.health = Math.max(0.05, Math.min(1, q.health));
    const m = folkOf(sim, a); m.trust = q.trust; m.tame = !!q.tame; m.way = TAME.ways[q.way] ? q.way : TAME.way; m.egg = q.egg; m.feeds = q.feeds || 0; m.ate = q.ate || 0; m.day = q.today ? Math.floor(sim.tick / TPD) : -1; m.won = q.today === true ? 1 : +q.today || 0;          /* (an older save has only true: the whole of that day's share) */ m.order = q.order || ''; m.who = q.who ?? null; m.ox = (q.ox || 0) + half; m.oy = (q.oz || 0) + half; m.or = q.or || TAME.home.r; m.alone = q.alone || 0; if (m.tame) cared(sim, a, m); if (q.id !== a.id) say(sim, a, 'back', { was: q.id }); got.push({ id: a.id, was: q.id, found });
  }
  return got;
}
