// A HUNTER'S NEST AND ITS TWO PARENTS (Mathozoic Island). Plain JavaScript, no page (tests/parents.test.mjs). Every number: parentrules.js. Asked for by the page in tame.js's own message, { type: 'folk', eggs: { ... } }:
//   guard: [{ id, kind, form, x, y }]     the nests of hunters the page keeps (labs/dino/nests.js), all of them, from the day there are any: each has two grown ones of that kind. fresh: true: the page has only just opened
//                                         (they are set down at once, on their way home if somebody is near: else only where nobody can see it)
//   thief: { id, on }                     somebody has an egg of that nest in his arms (on), or has it no more
// and it says, with the nests of the run (eggs.js told): guard: [{ id, two: [{ id, at: 'home' | 'off' | 'back', why, sure, asleep }] }]
// THEIR DAY. One goes off to drink or hunt, the other stays; when it has waited long for the other it goes all the same, and nobody is there. Out there each lives as any wild one of its kind does (behaviour.js). They are more than the run
// would have had: none is taken from where it lives, and they do not count in their kind's numbers (behaviour.js crowdOf).
// SOMEBODY ABOUT (the player: people[0]; not whoever walks with him, who keeps off: the page sees to that): each grows surer of him, by its eyes, nose and ears (parentrules.js sense). It lifts its head and looks; it turns to him and calls; it
// comes, at a walk; it crouches; it springs, and strikes. At every one of these he may still go. On Friendly it only looks. On Adventure one comes and the other stands by the nest; on Scary both come. The blow is people.js's own.
// MEAT that smells (people.js `smell`) draws one, and after a while the other. DARTS are hunters.js's: a parent with one in it is any drowsy hunter, and is a parent again when it has got over it.
// With no such nest told of no animal is asked anything here, and a run is the same run.
import { SPECIES } from './species.js?v=39';
import { TPD, secs } from './world.js?v=38';
import { makeAnimal, fitGenes, fitMass, IDLE, WANDER, REST, DRINK, FLEE, FIGHT } from './animals.js?v=41';
import { goTo, stop, wake, hideAt, WHY_STAYS } from './behaviour.js?v=46';
import { inObstacle } from './physics.js?v=36';
import { CALL_WARNING } from './runlog.js?v=39';
import { folkOf, phase as tamePhase, end, put, creep, round } from './tame.js?v=11';
import { MIND, hookNests, inner, call } from './people.js?v=13';
import { PARENT, sense } from './parentrules.js?v=1';
export { PARENT };

const P = PARENT, hours = (h) => Math.round(h * TPD / 24), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, x, y) => Math.hypot(a.x - x, a.y - y);
const dice = (n, salt) => { const s = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453; return s - Math.floor(s); }, own = (a, salt) => dice(a.id + 7 * a.tm.k++, salt), from = ([p, q], a, salt) => p + (q - p) * own(a, salt);
const DARTED = new Set(['stung', 'drowsy', 'asleep', 'rises', 'goes']), drugged = (m) => m.dz > 0 || m.slp > 0 || m.net > 0 || DARTED.has(m.ph);
const free = (sim, a, x, y) => sim.world.canWalk(x, y, a) && !(sim.world.obstacles && sim.T.trees > 0 && inObstacle(sim.world.obstacles, sim.T, x, y, 0, a.bodyS, a.bodyR, a.m));
const you = (sim) => sim.folk.people[0] || null, off = (p, x, y) => (p ? Math.hypot(p[0] - x, p[1] - y) : Infinity);
export const meatMum = (a) => a.tm !== null && a.tm.mum !== null && a.tm.mum.N !== undefined;

// ---- what the page tells ----
export function tellGuard(sim, m) {
  const F = sim.folk; F.guard ||= []; if (m.guard) for (const q of m.guard) { const R = P.kinds[q.kind], k = SPECIES.findIndex((s) => s.id === q.kind); if (!R || k < 0) continue; let N = F.guard.find((n) => n.id === q.id); if (!N) { N = { id: q.id, kind: q.kind, k, form: q.form | 0, x: q.x, y: q.y, R, two: [null, null], lost: [-1e9, -1e9], thief: false, comer: 0, n: 0 }; F.guard.push(N); } if (m.fresh) fill(sim, N, true); }
  if (m.thief) { const N = F.guard.find((n) => n.id === m.thief.id); for (const n of F.guard) n.thief = false; if (N) N.thief = !!m.thief.on; }
}
// (every tick there are any: the two of each nest are there, set down where nobody sees it)
export function stepGuard(sim) { if (sim.tick % 8) return; for (const N of sim.folk.guard) { for (let i = 0; i < 2; i++) { const a = N.two[i]; if (a && !a.alive) { N.two[i] = null; N.lost[i] = sim.tick; if (N.comer === a.id) N.comer = 0; } } if (!N.two[0] || !N.two[1]) fill(sim, N, false); } }
function fill(sim, N, fresh) {
  const F = sim.folk, near = F.people.some((p) => p && off(p, N.x, N.y) < (fresh ? 70 : P.unseen)); if (near && !fresh) return;
  for (let i = 0; i < 2; i++) {
    if (N.two[i] || sim.tick - N.lost[i] < P.again2 * TPD) continue; const a = born(sim, N, i), w = sim.world, seen = (x, y) => !fresh && F.people.some((p) => p && off(p, x, y) < P.unseen * 0.8); let at = null;
    for (let j = 0; j < 60 && !at; j++) { const th = dice(N.k * 31 + i * 7 + j, 3) * 6.283, r = near ? 62 + 30 * dice(j + i, 5) : a.len / 2 + P.about + 1 + (j % 8) + Math.floor(j / 15) * 4, x = N.x + Math.cos(th) * r, y = N.y + Math.sin(th) * r; if (free(sim, a, x, y) && !seen(x, y) && w.stretchAt(x, y, a.m) === w.stretchAt(N.x, N.y, a.m) && !N.two.some((b) => b && dist(b, x, y) < (a.len + b.len) / 2)) at = [x, y, th]; }
    if (!at) { sim.animals.splice(sim.animals.indexOf(a), 1); sim.lines[a.lin].n--; continue; }
    put(sim, a, at[0], at[1], at[2] + 1); a.homeX = at[0]; a.homeY = at[1]; const m = folkOf(sim, a);
    m.mum = { id: N.id, x: N.x, y: N.y, N, i, at: near ? 'back' : 'home', trip: null, sure: 0, since: sim.tick, goAt: sim.tick + hours(i ? P.home[1] * (0.8 + 0.4 * dice(sim.tick + N.k, 9)) : 0.4 + 1.6 * dice(sim.tick + N.k, 8)), step: '', until: 0, wonder: 0, alarm: -1e9, met: 0 }; a.water = i ? 0.95 : 0.7; a.energy = (i ? 0.85 : 0.75) * a.eMax; N.two[i] = a; if (near) a.miT = sim.tick + secs(8); wake(sim, a);
  }
}
// (a grown one in its prime, of the genes of its kind as it lives now)
function born(sim, N, i) {
  let lin = -1; for (const l of sim.lines) if (l.k === N.k && l.ended < 0 && l.parent < 0) lin = l.id; if (lin < 0) lin = sim.addLine(N.k, -1); const g = Float32Array.from(sim.lines[lin].base, (v, j) => v * (0.97 + 0.06 * dice(N.k * 7 + i * 3 + j, 4)));
  const a = makeAnimal(sim, N.k, lin, g, N.x, N.y, 1); a.sex = i ? 0 : 1; a.form = N.form; fitGenes(sim, a); a.grow = 1; a.born = sim.tick - Math.round(P.prime * a.lifeSteps); fitMass(sim, a); a.health = 1; a.lastBred = sim.tick; sim.animals.push(a); sim.lines[lin].n++; return a;
}

// ---- how sure it is of him, this step ----
const HIM = { k: 0, ht: 1.5, m: 40, state: 0, cell: 0, v: 0 };
function feels(sim, a, q, dt) {
  const M = sim.minds, S = P.sure, N = q.N, p = you(sim), was = q.sure; if (!p || M === null || M.scare === null || sim.tick < a.miT || M.down || inner.safe(M, p)) { q.sure = Math.max(0, was - 0.2 * dt); return Infinity; }
  const d = dist(a, p[0], p[1]), dn = off(p, N.x, N.y), mp = M.people[0], v = mp ? Math.hypot(mp[2], mp[3]) : p[2] || 0; HIM.ht = S.tall; const hid = hideAt(sim, HIM, sim.world.cellAt(p[0], p[1]));
  const s = sense(N.R, { d: Math.max(0, d - a.len * 0.3), off: wrap(Math.atan2(p[1] - a.y, p[0] - a.x) - a.h), light: sim.light, hid, v, asleep: a.state === REST && !a.mi }), top = N.thief ? 1.3 : dn > N.R.warns ? P.most.far : dn > N.R.comes ? P.most.near : 1.3;
  // (one it has its eye on it does not lose for a bush)
  const on = Math.max(s, a.mi && a.mi.nest && d < N.R.sees ? 0.25 : 0); q.sure = on > 0.02 && was < top ? Math.min(top, was + on * S.gain * (M.scare === 'scary' ? S.scary : 1) * dt) : Math.max(on > 0.02 ? Math.min(was, top) : 0, was - S.fades * dt * (was > top ? 2 : 1)); return d;
}

// ---- THEIR DAY, after its own thinking (eggs.js mind). true: it is at this; false: at its own life, or minds somebody (people.js); undefined: a dart is in it (hunters.js) ----
const still = (sim, a, state) => { a.state = state; a.why = WHY_STAYS; a.target = null; a.food = null; a.thinkAt = Math.max(a.thinkAt, sim.tick + secs(2)); return true; };
const lets = (a, m) => { if (m.on) { m.on = false; m.ph = ''; } return false; };
function walks(sim, a, m, x, y, v) { if (m.ph !== 'nears') { tamePhase(sim, a, 'nears'); m.best = Infinity; m.bestAt = sim.tick; } m.on = true; m.free = true; m.sx = x; m.sy = y; m.v = v; m.lx = x; m.ly = y; const d = dist(a, x, y); if (d < m.best - 1) { m.best = d; m.bestAt = sim.tick; } return still(sim, a, WANDER); }
const held = (sim, m) => sim.tick - m.bestAt > secs(14);
export function mindParent(sim, a, m) {
  const q = m.mum, N = q.N, tick = sim.tick, other = N.two[1 - q.i], since = Math.max(0, tick - a.last) * 0.5; a.lastBred = tick; if (tick - a.born > P.prime * a.lifeSteps) a.born = tick - Math.round(P.prime * a.lifeSteps);
  if (drugged(m)) { q.sure = 0; q.trip = null; q.at = dist(a, N.x, N.y) < 30 ? 'home' : 'back'; if (N.comer === a.id) N.comer = 0; return undefined; }
  if (a.mi !== null) { if (a.mi.nest) feels(sim, a, q, since); return lets(a, m); }          // (it has somebody in mind, or eats at a rack: people.js)
  // (struck, or something after it: as any animal)
  if (a.hitAt > m.hit) { m.hit = a.hitAt; q.alarm = tick + secs(20); } if (tick < q.alarm || (a.state === FLEE && a.threat !== null) || (a.state === FIGHT && a.target !== null && a.target.target === a) || a.inW > 0) { q.trip ||= { what: 'hunt', until: tick + secs(60), at: [a.x, a.y], out: true }; if (q.at === 'home') q.at = 'off'; return lets(a, m); }
  const home = dist(a, N.x, N.y); feels(sim, a, q, since); if (a.health < 1) a.health = Math.min(1, a.health + P.mends * since * 2 / TPD);
  // SOMEBODY: from here on people.js asks `nesting`, below (its own hunting of people is another thing, and far from the nest it is as any of its kind)
  if (q.sure >= P.at.look && tick >= a.miT && !sim.minds.down && !inner.safe(sim.minds, you(sim)) && (home < N.R.sees || N.thief) && (N.thief || off(you(sim), N.x, N.y) < N.R.sees * 1.15)) { lets(a, m); const w = inner.begin(sim, a, 'watch', P.look); w.nest = q; w.who = 0; const p = you(sim); inner.look(w, p[0], p[1]); inner.say(sim, a, 'watch', { who: 0, nest: N.id }); q.said = 0; return false; }
  if (q.at === 'home') {
    a.homeX = N.x; a.homeY = N.y;
    // (meat on the air: it lifts its nose, and goes; the other one after it, if there is any left)
    const c = smelt(sim, a, N); if (c && a.energy < P.meat.full * a.eMax && !(q.shun === c && tick < q.shunT)) { if (!q.wonder) q.wonder = tick + secs(other && meatMum(other) && other.tm.mum.at !== 'home' ? from(P.meat.second, a, 21) : from(P.meat.wonders, a, 22)); else if (tick > q.wonder) { q.wonder = 0; q.trip = { what: 'meat', c, until: tick + secs(240) }; q.at = 'off'; q.since = tick; m.ph = ''; return mindParent(sim, a, m); } } else q.wonder = 0;
    // (its turn: it goes when the other is there; and in the end though it is not)
    const need = a.water < P.dry || a.energy < 0.15 * a.eMax, there = other && other.alive && meatMum(other) && other.tm.mum.at === 'home' && !drugged(other.tm) && other.mi === null; if (((tick > q.goAt || a.water < P.thirsty) && there || tick > q.goAt + (q.wait ||= hours(from(N.R.waits, a, 23))) || need) && (a.health > P.hurt + 0.1 || a.water < P.dry)) { if (goes(sim, a, q, N)) return mindParent(sim, a, m); q.goAt = tick + hours(0.5); }
    return keeps(sim, a, m, q, N, home);
  }
  if (q.at === 'back') { if (home < a.len / 2 + P.about + 5 || (held(sim, m) && m.ph === 'nears' && home < 30)) { q.at = 'home'; q.since = tick; q.wait = 0; q.goAt = tick + hours(from(P.home, a, 24) * (sim.light < MIND.dark ? P.night : 1)); m.ph = ''; return keeps(sim, a, m, q, N, home); } if (held(sim, m)) { m.bestAt = tick; m.best = Infinity; a.route = null; q.side = (q.side || 0) + 1; } const th = Math.atan2(a.y - N.y, a.x - N.x) + (q.side || 0) * 1.3, r = a.len / 2 + P.about; let x = N.x + Math.cos(th) * r, y = N.y + Math.sin(th) * r; if (!free(sim, a, x, y)) { const s = spot(sim, a, N, th); if (s) [x, y] = s; } return walks(sim, a, m, x, y, 1.15); }
  // OFF
  const T = q.trip; if (!T || tick > T.until || (a.health < P.hurt && T.what !== 'meat')) return homeward(sim, a, m, q);
  if (T.what === 'meat') { const c = T.c; if (T.ate) { T.rest ||= tick + secs(from(P.meat.rests, a, 51)); if (tick > T.rest) return homeward(sim, a, m, q); return rests(sim, a, m, c, T); } if (c.n < 1) return homeward(sim, a, m, q); if (dist(a, c.x, c.y) > P.meat.near + a.len) { if (held(sim, m) && m.ph === 'nears') { q.shun = c; q.shunT = tick + hours(3); return homeward(sim, a, m, q); } return walks(sim, a, m, c.x, c.y, 1.15); } lets(a, m); T.ate = true; if (!inner.eatsAt(sim, a, c, P.meat.stays)) { q.shun = c; q.shunT = tick + hours(3); return homeward(sim, a, m, q); } return false; }
  if (T.what === 'drink') { const at = dist(a, T.at[0], T.at[1]); if (T.wet || at < 1.6 || (held(sim, m) && at < 8)) { T.wet = true; if (a.water > 0.985) return homeward(sim, a, m, q); if (m.ph !== 'keeps') tamePhase(sim, a, 'keeps'); m.on = true; m.free = false; m.lx = T.wx; m.ly = T.wy; a.water = Math.min(1, a.water + sim.drinkSec * since * (Math.abs(wrap(Math.atan2(m.ly - a.y, m.lx - a.x) - a.h)) < 0.5 ? 1 : 0)); return still(sim, a, DRINK); } if (held(sim, m) && m.ph === 'nears') { T.what = 'hunt'; T.out = true; return lets(a, m); } return walks(sim, a, m, T.at[0], T.at[1], 1.1); }
  // (hunting: out so far at a walk, and then as any wild one, about there)
  if (!T.out) { if (dist(a, T.at[0], T.at[1]) < 6 || (held(sim, m) && m.ph === 'nears')) { T.out = true; end(sim, a); a.homeX = a.x; a.homeY = a.y; return false; } return walks(sim, a, m, T.at[0], T.at[1], 1.2); }
  if (home < 40 && a.state !== FLEE) { const g = far(sim, a, N, own(a, 25) * 6.283); if (g) { T.at = g; T.out = false; } } return lets(a, m);
}
// (fed, it stands about by the meat for a while: it looks one way, and then another)
function rests(sim, a, m, c, T) { if (m.ph !== 'keeps' || sim.tick > T.turn) { if (m.ph !== 'keeps') tamePhase(sim, a, 'keeps'); T.turn = sim.tick + secs(from([9, 22], a, 52)); const th = a.h + (own(a, 53) - 0.5) * 2.4; T.look = [a.x + Math.cos(th) * 9, a.y + Math.sin(th) * 9]; } m.on = true; m.free = false; m.lx = T.look[0]; m.ly = T.look[1]; return still(sim, a, IDLE); }
const homeward = (sim, a, m, q) => { if (a.energy < P.fed * a.eMax) a.energy = P.fed * a.eMax; if (a.water < 0.7) a.water = Math.max(a.water, 0.6); q.trip = null; q.at = 'back'; q.side = 0; m.ph = ''; return walks(sim, a, m, q.x, q.y, 1.15); };
// (somewhere that far off that it can walk to, about that way)
function far(sim, a, N, th) { const w = sim.world, st = w.stretchAt(a.x, a.y, a.m); for (let j = 0; j < 14; j++) { const t = th + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.45, r = P.off[0] + (P.off[1] - P.off[0]) * dice(j + a.id, 6), x = N.x + Math.cos(t) * r, y = N.y + Math.sin(t) * r; if (free(sim, a, x, y) && w.stretchAt(x, y, a.m) === st) return [x, y]; } return null; }
function goes(sim, a, q, N) {
  const w = sim.world, tick = sim.tick; let T = null; if (a.water < P.thirsty + 0.12) { const r = w.waterRoute(a.x, a.y, a.m), e = r && r[r.length - 1]; if (e) { const n = w.waterDir ? w.waterDir(e[0], e[1]) : null, wet = n || toWater(w, e[0], e[1]); T = { what: 'drink', at: [e[0], e[1]], wx: wet[0], wy: wet[1], until: tick + hours(6) }; } }
  if (!T) { const g = far(sim, a, N, own(a, 26) * 6.283); if (!g) return false; T = { what: 'hunt', at: g, out: false, until: tick + hours(from(P.hunt, a, 27)) }; } q.trip = T; q.at = 'off'; q.since = tick; q.wait = 0; a.tm.ph = ''; return true;
}
const toWater = (w, x, y) => { let b = [x + 1, y], bd = 0; for (let i = 0; i < 16; i++) for (const r of [1.5, 3, 5]) { const px = x + Math.cos(i * 0.3927) * r, py = y + Math.sin(i * 0.3927) * r, dp = w.depthAt(px, py) / r; if (dp > bd) { bd = dp; b = [px, py]; } } return b; };
// (what smells near enough: the nearest there is any of, that it could get to)
function smelt(sim, a, N) { if (sim.lures === null || !sim.lures.length) return null; let b = null, bd = Math.min(P.meat.far, a.nose * 2.5 * (sim.reachK || 1)); for (const c of sim.lures) { const d = dist(a, c.x, c.y); if (c.n > 0 && d < bd && sim.world.stretchAt(c.x, c.y, a.m) === sim.world.stretchAt(a.x, a.y, a.m) && !(sim.minds && sim.minds.base && Math.hypot(c.x - sim.minds.base.x, c.y - sim.minds.base.y) < 30)) { bd = d; b = c; } } return b; }
// (a place by the nest, never in it, and not where the other one stands)
function spot(sim, a, N, th0) { const o = N.two.find((b) => b && b !== a && b.alive); for (let j = 0; j < 14; j++) { const th = th0 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.45, r = a.len / 2 + P.about + (j % 3) * 1.2, x = N.x + Math.cos(th) * r, y = N.y + Math.sin(th) * r; if (free(sim, a, x, y) && !(o && dist(o, x, y) < (a.len + o.len) * 0.55)) return [x, y]; } return null; }
// AT THE NEST: it stands and looks about, walks a few steps round it, lies down; each in its own time
function keeps(sim, a, m, q, N, home) {
  const tick = sim.tick, dark = sim.light < MIND.dark; if (m.ph === 'nears' && !(dist(a, m.sx, m.sy) < 0.7 || held(sim, m))) return walks(sim, a, m, m.sx, m.sy, 0.8);
  if (m.ph !== 'keeps' || tick > q.until) {
    const o = N.two[1 - q.i], lay = !q.step || q.step === 'lie' || (o && o.alive && meatMum(o) && o.tm.mum.at === 'home' && o.tm.mum.step === 'lie') /* (never both: one of them has its eyes open) */, r = own(a, 28); q.step = !lay && own(a, 29) < (dark ? P.liesNight : a.tired > 0.5 ? P.lies * 1.6 : P.lies) ? 'lie' : 'stand'; q.until = tick + secs(from(q.step === 'lie' ? P.lie : P.stand, a, 30));
    if ((m.ph === 'keeps' && !lay && r < P.legs) || home > a.len / 2 + P.about + 7) { const s = spot(sim, a, N, Math.atan2(a.y - N.y, a.x - N.x) + (own(a, 31) < 0.5 ? -1 : 1) * (0.5 + 1.1 * own(a, 32))); if (s && dist(a, s[0], s[1]) > 1) { m.ph = ''; return walks(sim, a, m, s[0], s[1], 0.8); } }
    // (it looks outward, some way or other; now and then at its eggs)
    tamePhase(sim, a, 'keeps'); const w = Math.atan2(a.y - N.y, a.x - N.x) + (own(a, 33) < 0.25 ? Math.PI : (own(a, 34) - 0.5) * 2.6); m.lx = a.x + Math.cos(w) * 12; m.ly = a.y + Math.sin(w) * 12;
  }
  m.on = true; m.free = false; if (home < a.bodyS + 1.2) { const s = spot(sim, a, N, a.h); if (s) return walks(sim, a, m, s[0], s[1], 0.8); } return still(sim, a, q.step === 'lie' ? REST : IDLE);
}
export function actParent(sim, a, m, dt) { if (m.ph === 'nears') { const d = dist(a, m.sx, m.sy); if (d > 3) goTo(sim, a, m.sx, m.sy, m.v, dt); else creep(sim, a, m.sx, m.sy, Math.min(1, m.v), dt); return true; } if (m.ph !== 'keeps') return false; stop(a); if (a.state !== REST) round(sim, a, m.lx, m.ly, dt * 0.6); return true; }

// ---- SOMEBODY AT THE NEST (people.js mindPeople, for one whose mind is on that) ----
// (how near a straight walk there passes by the middle of the nest)
const past = (a, x, y, N) => { const dx = x - a.x, dy = y - a.y, k = Math.max(0, Math.min(1, ((N.x - a.x) * dx + (N.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a.x + dx * k - N.x, a.y + dy * k - N.y); };
const nearer = (o, a, p, k) => !!o && o.alive && meatMum(o) && !!o.mi && !!o.mi.nest && o.mi.ph !== 'back' && o.tm.mum.sure > k * 0.6 && dist(o, p[0], p[1]) < dist(a, p[0], p[1]) - 1.5;
const resting = (o) => !o || !o.alive || !o.mi || o.mi.ph === 'back';
hookNests((sim, a, w, h) => {
  const M = sim.minds, q = w.nest, N = q.N, R = N.R, tick = sim.tick, due = w.until && tick >= w.until, p = M.people[0], ph = w.ph, S = inner, friendly = M.scare === 'friendly', nose = a.len * 0.45;
  const over = () => { if (N.comer === a.id) N.comer = 0; if (q.met) S.say(sim, a, 'gives up', { nest: N.id }); q.met = 0; S.done(sim, a, 0); q.at = 'back'; q.trip = null; q.side = 0; }, watch = (s) => { w.v = 0; S.phase(sim, a, 'watch', s); };
  if (ph === 'strike') { w.v = 0; if (due) { const f = from(P.back, a, 41), th = Math.atan2(a.y - w.ly, a.x - w.lx); let g = null; for (const t of [0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) { const x = a.x + Math.cos(th + t * w.side) * f, y = a.y + Math.sin(th + t * w.side) * f; if (sim.world.canWalk(x, y, a) && past(a, x, y, N) > a.bodyS + 1.4) { g = [x, y]; break; } } g ||= S.away(sim, a, w.lx, w.ly, f); /* (back from him, and never over the nest) */ if (g) S.go(w, g[0], g[1], h.slow * 1.5); S.phase(sim, a, 'back', 8); q.sure = Math.min(q.sure, 0.9); } return; }
  if (!p || M.down || S.safe(M, p) || tick < a.miT) return over();
  const d = dist(a, p[0], p[1]), dn = off(p, N.x, N.y), lim = N.thief ? R.gives : R.comes + (q.met ? P.over : 0), turned = Math.abs(wrap(Math.atan2(p[1] - a.y, p[0] - a.x) - a.h)); if (N.thief && dn > R.gives) N.thief = false; S.look(w, p[0], p[1]);
  if (ph === 'lunge') {
    const lead = Math.min(0.9, d / h.dash); S.go(w, p[0] + p[2] * lead, p[1] + p[3] * lead, S.springs(a, p, h));
    if (d < S.bitesAt(a) || dist(a, w.sx, w.sy) < nose + 0.5) { w.blows++; w.v = 0; M.lungeAt = tick; S.say(sim, a, 'strike', { who: 0, harm: Math.round(from(h.harm, a, 42)), push: h.push, x: a.x, y: a.y, nest: N.id }); S.phase(sim, a, 'strike', 1.3); } else if (due || S.stuck(sim, a)) { M.lungeAt = tick; w.v = 0; S.phase(sim, a, 'back', from(P.waits, a, 43)); w.sx = a.x; w.sy = a.y; } return;
  }
  if (friendly) { w.v = 0; if (ph !== 'watch') watch(P.look); if (due && (q.sure < P.at.look || tick - w.first > secs(20))) { over(); a.miT = tick + secs(from(P.again, a, 44)); } return; }
  const may = q.sure >= P.at.come && dn < lim && S.canGet(sim, a, p[0], p[1]) && !(N.comer && N.comer !== a.id && M.scare !== 'scary' && !(N.thief && resting(N.two[1 - q.i])) /* (the one that came stands back from its blow, and an egg goes: then the other) */) && !(M.scare !== 'scary' && N.comer !== a.id && nearer(N.two[1 - q.i], a, p, P.at.come)) /* (of the two, the one that is nearer to him) */ && !S.minded(sim, a, p[0], p[1], -1);
  if (ph === 'back') { if (dist(a, w.sx, w.sy) < 1 || S.stuck(sim, a)) w.v = 0; if (due) { if (w.v > 0 || !w.rested) { w.v = 0; w.rested = true; S.phase(sim, a, 'back', from(P.waits, a, 45)); w.at0 = tick; } else { w.rested = false; watch(1); } } return; }
  if (ph === 'crouch') { w.v = 0; if (dn > lim + P.over || d - nose > R.spring * 2) { S.say(sim, a, 'gives up', { nest: N.id }); return watch(from(P.stays, a, 46)); } if (due) { S.phase(sim, a, 'lunge', Math.max(3.5, 0.5 + (d - S.bitesAt(a)) / (h.dash * 0.55))); S.say(sim, a, 'lunge', { who: 0 }); } return; }
  if (ph === 'drive') {          // (at him, at a walk, its head low)
    if (!may && !(q.sure > 0.7 && dn < lim)) { if (N.comer === a.id) N.comer = 0; w.v = 0; return watch(from(P.stays, a, 47)); }
    if (d - nose < R.spring && turned < 0.5 && !S.fenced(sim, a, p)) { const busy = M.mine.some((b) => b !== a && b.mi && (b.mi.ph === 'crouch' || b.mi.ph === 'lunge' || b.mi.ph === 'strike')); w.v = 0; if (busy || tick - M.lungeAt < secs(3)) return; M.lungeAt = tick; S.phase(sim, a, 'crouch', P.crouch * (N.thief ? 0.7 : 1)); S.say(sim, a, 'crouch', { who: 0 }); return; }
    if (S.stuck(sim, a) || due) { w.v = 0; return watch(2); } S.go(w, p[0], p[1], R.drive * (N.thief ? 1.25 : 1)); return;
  }
  if (ph === 'warn') { w.v = 0; if (!due) return; if (may) return comes(); return watch(from(P.again, a, 48)); }
  // (it stands and looks)
  w.v = 0; if (ph !== 'watch') return watch(P.look);
  if (q.sure >= P.at.warn && (!q.said || tick > q.said) && turned < 0.6) { q.said = tick + secs(from(P.again, a, 49)); q.met = 1; { const o = N.two[1 - q.i]; if (o && o.alive && meatMum(o) && o.tm.mum.step === 'lie') o.tm.mum.until = Math.min(o.tm.mum.until, tick + secs(1.5)); } /* (it wakes the other) */ S.phase(sim, a, 'warn', P.calls); call(sim, a, CALL_WARNING); S.say(sim, a, 'warn', { who: 0, nest: N.id }); return; }
  if (may && q.said && turned < 0.6) return comes();
  if (due && q.sure < P.at.look) return over(); if (due && tick - w.first > secs(30) && q.sure <= P.most.far + 0.01) { over(); q.sure = 0; a.miT = tick + secs(from(P.again, a, 50)); } return;
  // (seen it for a while, and he comes no nearer: it lets him be, and looks up again)
  function comes() { N.comer = a.id; q.met = 1; S.phase(sim, a, 'drive', P.drives); S.say(sim, a, 'comes', { who: 0, nest: N.id }); S.go(w, p[0], p[1], R.drive); }
});
// what is told back
export const guardNow = (sim) => sim.folk.guard.map((N) => ({ id: N.id, thief: N.thief, two: N.two.map((a) => (a && a.alive && meatMum(a) ? { id: a.id, at: a.tm.mum.at, why: a.tm.mum.trip ? a.tm.mum.trip.what : '', sure: Math.round(a.tm.mum.sure * 100) / 100, asleep: a.state === REST || a.tm.slp > 0 } : null)) }));
