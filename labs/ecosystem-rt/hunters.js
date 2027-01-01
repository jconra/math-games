// A MEAT EATER THAT COMES TO TRUST YOU (Mathozoic Island). Plain JavaScript, no page (tests/hunters.test.mjs). Like tame.js, whose list of animals that know people it shares, and which does the feeding:
// this is what is different with one that would hunt you. Every number: hunterrules.js. It is asked for by the page, in tame.js's own message:
//   { type: 'folk', dart: { id, n, need, x, y } }     n more sleeping darts are in it (from x, y), and `need` of them put one of its weight to sleep (the page counts that: labs/dino/darts.js)
// DROWSY, THEN ASLEEP. Each dart makes it slower and its head heavier; it hunts nobody then, and can still be frightened off. With all it needs in it, it lies down (its own way of lying down) and sleeps. The darts wear off when no more come.
// NEVER A WILD ONE (hunterrules.js wildWon: false, the game maker's word): a hunter is yours only out of an egg you kept warm (eggs.js). The next three lines are how it is while that rule is on:
// MEAT BY ITS NOSE (food of the kind 'meat' or 'fish', tame.js's own `food`): it wakes, smells it, eats, looks at you, and goes its way. From then on this very animal knows you: it hunts you never again (people.js), and takes meat
//   from you awake. By its weight so many meals till it is yours. On Friendly, where nobody is hunted and there are no darts, one takes meat from you as it is.
// YOURS, it does all that a tame plant eater does (tame.js), and it is the best guard there is: it goes to meet what comes to the lab, and roars, and they run.
// With no dart, no meat and none of them yours no animal is asked anything here, and a run is the same run.
import { SPECIES } from './species.js?v=39';
import { DAYX, TPD, secs } from './world.js?v=38';
import { PLANT_KCAL } from './costs.js?v=38';
import { IDLE, REST, STALK, CHASE, FIGHT, FLEE, FOLLOW, WANDER, CALLING } from './animals.js?v=41';
import { goTo, stop, wake, WHY_STAYS } from './behaviour.js?v=46';
import { CALL_GROUND } from './runlog.js?v=39';
import { eatsPlants } from './firstherd.js?v=9';
import { inObstacle } from './physics.js?v=36';
import { folkOf, hookMeat, phase, end, nearest, round, say } from './tame.js?v=11';
import { frighten, dropMind, call, hunts } from './people.js?v=13';
import { MEAT, piecesOf, mealsOf } from './hunterrules.js?v=2';
export { MEAT };

export const meaty = (a) => { const sp = SPECIES[a.k]; return !!sp.meat && !sp.sea && !a.flies && !eatsPlants(sp); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, x, y) => Math.hypot(a.x - x, a.y - y), HUNTS = new Set([STALK, CHASE, FIGHT]);
const friendly = (sim) => sim !== null && sim.minds !== null && sim.minds.scare === 'friendly';
// (does it take food of people at all: one that is yours; and while wild ones may be won, hunterrules.js wildWon, one that knows you, or any of them on Friendly)
const takes = (sim, a) => meaty(a) && ((a.tm !== null && a.tm.tame) || (MEAT.wildWon && ((a.tm !== null && (a.tm.trust > 0 || a.tm.knows)) || friendly(sim))));
// (a piece of meat as the simulation counts a hunter's meat, but no more than its share of all it can hold: a raptor would be full of one)
const foodOf = (a) => Math.min(MEAT.piece * DAYX * PLANT_KCAL * 1.2, MEAT.fills * a.eMax / piecesOf(a.m));

// ---- a dart ----
function dart(sim, q) {
  const a = sim.animals.find((b) => b.id === q.id), D = MEAT.dart; if (!a || !a.alive || !meaty(a) || friendly(sim) || (a.tm !== null && a.tm.tame)) return;
  const m = folkOf(sim, a); if (m.slp > 0) return; m.dn = Math.max(1, q.need || 1); dropMind(sim, a, D.calm); m.food = 0; m.dz = Math.min(m.dn, m.dz + (q.n || 1)); m.dzAt = sim.tick; m.lx = q.x ?? a.x + Math.cos(a.h) * 9; m.ly = q.y ?? a.y + Math.sin(a.h) * 9; m.hit = a.hitAt; a.target = null; a.food = null; a.threat = null;
  const all = m.dz >= m.dn - 1e-6; say(sim, a, 'dart', { has: Math.ceil(m.dz), of: m.dn, asleep: all });
  // (under a net it lies there already: with too few in it, it keeps them; with enough it sleeps on where it lies, and the net has done its work)
  if (m.net > 0) { if (!all) { wake(sim, a); return; } m.net = 0; say(sim, a, 'net off', { why: 'asleep' }); }
  // (in the water it goes to the bank first, and lies down there)
  const bank = all && !m.dry ? dry(sim, a) : null; if (m.dry && all) { /* on its way there */ } else if (bank) { m.dry = true; phase(sim, a, 'drowsy', 45); m.sx = bank[0]; m.sy = bank[1]; m.free = true; } else if (all) lies(sim, a, m); else { phase(sim, a, 'stung', D.stung); m.away = false; }
  wake(sim, a);
}
function lies(sim, a, m) { m.dry = false; m.dzAt = sim.tick; m.slp = sim.tick + secs(MEAT.dart.sleeps); m.woken = 0; phase(sim, a, 'asleep'); say(sim, a, 'asleep'); }
// (the nearest dry ground for one that stands in water, or null: it is dry where it is, or none is near)
function dry(sim, a) { const w = sim.world, wet = (x, y) => w.depthAt(x, y) > 0.05, r = a.bodyS + 0.6, all = (x, y) => !wet(x, y) && !wet(x + r, y) && !wet(x - r, y) && !wet(x, y + r) && !wet(x, y - r); if (all(a.x, a.y)) return null; for (let d = 2; d < 40; d += 2) for (let i = 0; i < 16; i++) { const th = a.h + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8, x = a.x + Math.cos(th) * d, y = a.y + Math.sin(th) * d; if (all(x, y) && free(sim, a, x, y)) return [x, y]; } return null; }
// how much of its pace a drowsy one has left
const paceLeft = (a, m) => (m.dz > 0 ? 1 - MEAT.dart.slow * Math.min(1, m.dz / m.dn) : 1);

// ---- each step of one that knows people, after its own thinking (tame.js mindFolk): true: it is at this; false: at its own life; undefined: let tame.js say ----
const free = (sim, a, x, y) => { const w = sim.world, O = w.obstacles; return w.canWalk(x, y, a) && !(O && sim.T.trees > 0 && inObstacle(O, sim.T, x, y, a.h, a.bodyS, a.bodyR, a.m)); };
function off(sim, a, x, y, far) { const th = Math.atan2(a.y - y, a.x - x); for (const t of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8]) for (const k of [1, 0.6, 0.3]) { const px = a.x + Math.cos(th + t) * far * k, py = a.y + Math.sin(th + t) * far * k; if (free(sim, a, px, py)) return [px, py]; } return null; }
function goes(sim, a, m, far, secs_, ph = 'goes') { const p = nearest(sim.folk, a.x, a.y), g = off(sim, a, p ? p.p[0] : m.lx, p ? p.p[1] : m.ly, far); if (!g) { end(sim, a); return false; } phase(sim, a, ph, secs_); m.sx = g[0]; m.sy = g[1]; m.gx = a.x; m.gy = a.y; m.gAt = sim.tick; m.goN = 0; m.free = true; return true; }
const holds = (sim, a, state) => { a.state = state; a.why = WHY_STAYS; a.target = null; a.food = null; a.thinkAt = Math.max(a.thinkAt, sim.tick + secs(2)); return true; };
function mind(sim, a, m) {
  const D = MEAT.dart, tick = sim.tick, since = tick - a.last, due = m.until && tick >= m.until;
  // (what it was drowsy of wears off, once no more has come for a while)
  if (m.dz > 0 && !m.slp && tick - m.dzAt > secs(D.holds)) { m.dz = Math.max(0, m.dz - m.dn * Math.max(1, since) / secs(D.off)); if (m.dz <= 0) { say(sim, a, 'awake'); if (m.ph === 'drowsy' || m.ph === 'stung') end(sim, a); forget(sim, a, m); if (a.tm === null) return false; } }
  a.sl = paceLeft(a, m);
  // ASLEEP. A blow wakes it; so does meat laid by its nose, while wild ones may be won; and by itself it wakes when its time is up
  if (m.ph === 'asleep') {
    if (a.hitAt > m.hit) { m.hit = a.hitAt; up(sim, a, m, false); return holds(sim, a, IDLE); }
    if (!m.woken && MEAT.wildWon) for (const f of sim.folk.foods.values()) if (f.n > 0 && MEAT.goods.includes(f.good) && f.kind !== 'trough' && (!f.forId || f.forId === a.id) && dist(a, f.x, f.y) < a.len / 2 + MEAT.nose) { m.woken = tick + secs(MEAT.smells); m.lx = f.x; m.ly = f.y; say(sim, a, 'smells'); break; }
    // (it lies there till whoever laid it has stepped back from its nose, or has stood there long enough)
    if (m.woken && tick >= m.woken && tick < m.woken + secs(MEAT.waits)) { const p = nearest(sim.folk, a.x + Math.cos(a.h) * a.len / 2, a.y + Math.sin(a.h) * a.len / 2); if (p && p.d < MEAT.steps) { m.free = false; m.on = true; return holds(sim, a, REST); } }
    if (m.woken ? tick >= m.woken : tick >= m.slp) { up(sim, a, m, !!m.woken); return holds(sim, a, IDLE); }
    m.free = false; m.on = true; return holds(sim, a, REST);
  }
  if (m.ph === 'rises') { m.free = false; if (!due) return holds(sim, a, IDLE); if (m.fed1) { m.fed1 = false; phase(sim, a, 'ask', 6); m.food = 0; m.rest = tick; return holds(sim, a, IDLE); } if (goes(sim, a, m, MEAT.away, 30)) return holds(sim, a, WANDER); return false; }
  // (frightened off while it is drowsy: people.js has it, and it goes as fast as it still can)
  if (m.dz > 0 && a.mi !== null) { if (m.on) { m.on = false; m.ph = ''; } return false; }
  if (a.state === FLEE && (m.ph === 'stung' || m.ph === 'drowsy' || m.ph === 'goes')) { m.on = false; m.ph = ''; return false; }
  if (m.ph === 'stung') { m.free = false; if (!due) return holds(sim, a, IDLE); const far = D.goes * (1 - m.dz / m.dn); if (far > 2 && goes(sim, a, m, far, 25, 'drowsy')) return holds(sim, a, WANDER); phase(sim, a, 'drowsy'); m.free = false; return holds(sim, a, IDLE); }
  if (m.dry && m.ph !== 'drowsy') m.dry = false; if (m.dry) { m.dzAt = tick; if (dist(a, m.sx, m.sy) < 0.8 || due || a.noWayT > tick - 3) { lies(sim, a, m); return holds(sim, a, REST); } return holds(sim, a, WANDER); }
  if (m.ph === 'drowsy') { if (m.free && (dist(a, m.sx, m.sy) < 0.8 || due || a.noWayT > tick - 3)) { m.free = false; m.until = 0; m.lx = a.x + Math.cos(a.h) * a.len; m.ly = a.y + Math.sin(a.h) * a.len; } if (!m.free && m.dz >= m.dn - 1e-6) { lies(sim, a, m); return holds(sim, a, REST); } return holds(sim, a, m.free ? WANDER : IDLE); }
  if (m.dz > 0) { phase(sim, a, 'drowsy'); m.free = false; return holds(sim, a, IDLE); }
  // (held up among trunks: another way)
  if (m.ph === 'goes' && dist(a, m.gx, m.gy) > 1) { m.gx = a.x; m.gy = a.y; m.gAt = tick; } else if (m.ph === 'goes' && !due && tick - m.gAt > secs(3) && m.goN < 6) { m.gAt = tick; const th = a.h + (++m.goN % 2 ? 1 : -1) * (0.9 + 0.4 * m.goN), x = a.x + Math.cos(th) * 12, y = a.y + Math.sin(th) * 12; if (free(sim, a, x, y)) { m.sx = x; m.sy = y; a.route = null; a.noWayT = -1e9; return holds(sim, a, WANDER); } }
  if (m.ph === 'goes') { if (due || dist(a, m.sx, m.sy) < 1 || a.noWayT > tick - 3) { end(sim, a); a.miT = tick + secs(m.trust > 0 ? 5 : D.calm); forget(sim, a, m); return false; } return holds(sim, a, WANDER); }
  // (a wild one that knows you, done with its meal: it goes its way)
  if (!m.tame && m.ate1 && !m.on) { m.ate1 = false; m.rest = tick + secs(MEAT.rest); if (goes(sim, a, m, MEAT.away, 25)) return holds(sim, a, WANDER); }
  if (!m.tame) return undefined;
  // YOURS hunts nothing of yours, and nothing at all while it is with you and not hungry
  if (HUNTS.has(a.state) && a.target !== null && !(a.target.target === a && HUNTS.has(a.target.state)) && ((a.target.tm !== null && a.target.tm.tame) || (m.order && m.need !== 'food'))) { a.state = IDLE; a.target = null; a.food = null; a.why = 0; a.thinkAt = tick + secs(5); }
  return m.ride || m.led || m.food || m.hurt ? undefined : guards(sim, a, m, tick, due);
}
function up(sim, a, m, meal, net = false) { m.slp = 0; m.dz = 0; a.sl = 1; m.fed1 = meal; m.knows ||= meal; m.hit = a.hitAt; phase(sim, a, 'rises', MEAT.rises); if (!net) say(sim, a, 'wakes', { meal }); a.miT = sim.tick + secs(MEAT.dart.calm); }
// (nothing is left in it, and it was never fed: as wild as before, and nothing is kept of it)
function forget(sim, a, m) { a.sl = 1; if (m.tame || m.trust > 0 || m.knows || m.food || m.dz > 0 || m.slp || m.mum) return; const F = sim.folk, i = F.mine.indexOf(a); if (i >= 0) F.mine.splice(i, 1); a.tm = null; }

// ---- THE BEST GUARD ---- what has the lab, or somebody, in mind near it: it goes to meet them, as near as it can come, roars, and they run
const after = new Set(['come', 'edge', 'circle', 'look', 'at', 'test', 'leap', 'over', 'lean', 'in', 'prowl', 'head', 'stalk', 'stop', 'crouch', 'lunge', 'back']);
function foeOf(sim, a) { const G = MEAT.guard, M = sim.minds; if (M === null || !M.mine.length || a.grow < 0.95) return null; let b = null, bd = G.sees + a.len / 2; for (const o of M.mine) { if (!o.alive || !o.mi || !after.has(o.mi.ph) || (o.mi.scared > sim.tick) || a.m < o.m * G.weighs || !(meaty(o))) continue; const d = dist(a, o.x, o.y); if (d < bd) { bd = d; b = o; } } return b; }
function guards(sim, a, m, tick, due) {
  const G = MEAT.guard, mine = m.ph === 'meets' || m.ph === 'roars'; if (!mine && (m.on && (m.ph === 'eat' || m.ph === 'chew'))) return undefined;
  if (m.ph === 'roars') {
    if (m.foe && m.foe.alive) { m.lx = m.foe.x; m.ly = m.foe.y; }
    if (!m.roared && tick - m.at >= secs(G.out)) { m.roared = true; call(sim, a, CALL_GROUND); say(sim, a, 'roars', { x: a.x, y: a.y }); for (const o of [...sim.minds.mine]) if (o.alive && o.mi && after.has(o.mi.ph) && a.m >= o.m * G.weighs && dist(a, o.x, o.y) < G.carries + (a.len + o.len) / 2) frighten(sim, o, { x: a.x, y: a.y, secs: G.off, why: 'guard' }); }
    if (!due) return holds(sim, a, CALLING); m.foe = null; m.metAt = tick; end(sim, a); return undefined;
  }
  const b = tick - (m.metAt ?? -1e9) > secs(G.again) || mine ? foeOf(sim, a) : null; if (b === null) { if (mine) { m.foe = null; end(sim, a); } return undefined; }
  if (!mine) { phase(sim, a, 'meets', G.tries); m.foe = b; say(sim, a, 'meets', { foe: b.id }); }
  m.foe = b; const d = dist(a, b.x, b.y), F = sim.world.fence, gap = (a.len + b.len) / 2 + G.near; m.lx = b.x; m.ly = b.y; m.v = a.walk * 1.9; m.free = true;
  // (as far toward it as there is no fence between: at the wall it stands and roars over it)
  let k = Math.max(0, d - gap); if (F !== null) while (k > 0.5 && F.crosses(a.x, a.y, a.x + (b.x - a.x) / d * (k + a.len / 2), a.y + (b.y - a.y) / d * (k + a.len / 2))) k -= 1; m.sx = a.x + (b.x - a.x) / d * k; m.sy = a.y + (b.y - a.y) / d * k;
  if (k <= 0.6 || due || (a.noWayT > tick - 3 && tick - m.at > secs(1))) { if (d < G.carries + (a.len + b.len) / 2 /* (they hear it; till then it stands there and looks at them) */) { m.free = false; m.roared = false; phase(sim, a, 'roars', G.roar); return holds(sim, a, CALLING); } if (due) { m.metAt = tick; m.foe = null; end(sim, a); return undefined; } }
  return holds(sim, a, FOLLOW);
}
// ---- and the step itself ----
const MINE = new Set(['stung', 'drowsy', 'asleep', 'rises', 'goes', 'meets', 'roars']);
function act(sim, a, m, dt) {
  if (!MINE.has(m.ph)) return false; const d = m.free ? dist(a, m.sx, m.sy) : 0; if (m.ph === 'asleep' || m.ph === 'rises') { stop(a); return true; }
  if (m.free && d > 0.5) goTo(sim, a, m.sx, m.sy, m.ph === 'meets' ? 1.35 : m.dry ? Math.max(0.9, 0.55 / Math.max(0.1, a.sl) / Math.max(0.3, a.walk)) : 0.9, dt); else { stop(a); if (m.ph !== 'drowsy' && Math.abs(wrap(Math.atan2(m.ly - a.y, m.lx - a.x) - a.h)) > 0.05) round(sim, a, m.lx, m.ly, dt); } return true;
}
hookMeat({ hunts, calms: (sim, a) => { dropMind(sim, a, MEAT.dart.calm); }, rises: (sim, a, m) => { const dz = m.dz; up(sim, a, m, false, true); m.dz = dz; m.dzAt = sim.tick; } /* (out of a net: it did not sleep, and what darts are in it stay in it) */, meaty, takes, foodOf, mealOf: (a) => piecesOf(a.m), mealsOf: (a) => mealsOf(a.m), goods: MEAT.goods, apart: MEAT.apart, dart, mind, act, ate(sim, a, m) { if (!m.tame) m.ate1 = true; }, now: (a, m) => ({ meat: true, dz: Math.ceil(m.dz - 1e-6), dn: m.dn, slp: m.slp, byHand: a.m <= MEAT.byHand }) });
