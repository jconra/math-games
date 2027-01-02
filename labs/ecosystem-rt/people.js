// ANIMALS THAT MIND YOU (Mathozoic Island, the nights): how each kind takes a person, by how scary the game is. Plain JavaScript, no page (tests/people.test.mjs). Every number: mindrules.js.
//
// The simulation knows of it only what a page tells it, in one message, { type: 'mind', ... } (engine.js; tellMind), any of:
//   scare: 'friendly' | 'adventure' | 'scary'     how they take people from now on; null: as if there were none
//   people: [[x, y, vx, vy, h], ...]     where each stands outdoors (metres from the map's corner), how he goes (m/s) and which way he looks (radians, as an animal's h); each keeps his place in the list, null while he is indoors
//   base: { x, y, r, cut }               the lab: no animal stands within r of it; cut: the way (radians) its open side looks
//   thing: { id, x, y, r, kind, force }  something hunters mind (a light, a sound, a wire); noThing: id     it is gone
//   call: { kind, n, bold, ids, from, first, quiet, follow, takes }     a pack, or a big one, is drawn to the lab: the nearest there are; bold: false: they call and watch and come no nearer. Of small ones: ids: these sooner than others; from: out of the trees on that side (radians);
//                                        first: one goes and looks there first; quiet: they do not call; follow: it only goes along the fence with whoever is inside; takes: { x, y, piece } one of them goes off with what hangs on that piece, or lies there ('takes').   dismiss: true    they go home
//   worn: [[piece, share], ...]          how much of a piece of fence is clawed away (0: it is whole again): they go back to where it gives
//   smell: { id, x, y, r, s, piece }     food that smells there (a rack of meat, a bait): s kg of it, r how near its middle one can come, eaten in pieces of so many kg; the same id again: it is as it says now; noSmell: id     it is gone
//   hit: { id, harm, x, y, push }        that one is struck from x, y        off: { id, x, y, secs, why }    frightened off from there        down: true    whoever they were after has fallen: they lose interest
// and it says, in each frame (mindsNow): what each that has someone in mind is at (its phase, since when, till when, where it looks), and what has happened since (log).
// With nothing told, or no one near, no animal is asked anything here, and a run is the same run (sim.minds null).
//
// ON FRIENDLY nobody is ever hunted, charged or shoved: a big hunter someone comes near turns away. The one line that begins a hunt is `wants` below, and it asks MIND.hunts of the setting; the one that begins a shove asks for any other setting.
// WHAT THE PAGE DECIDES: whether a blow lands. The simulation says that one came at someone and struck ('strike', where and when); the page, which knows where he is this very moment and what stands between, says whether it struck him.
// NOTHING COMES INTO THE LAB, ever: its ground is the simulation's own closed ring (physics.js clearingPosts), and someone on it is nobody's prey.
import { SPECIES } from './species.js?v=39';
import { TICK, TPD, secs } from './world.js?v=38';
import { IDLE, WANDER, TO_FOOD, REST, FLEE, STALK, CHASE, FIGHT, COURT, FEED, GUARD, RIVAL, SHOW, BOUT, CALLING } from './animals.js?v=41';
import { stop, steer, wake, die, hookMinds, mouthful, CAUGHT } from './behaviour.js?v=46';
import { inObstacle } from './physics.js?v=36';
import { CALL_GROUND, CALL_WARNING } from './runlog.js?v=39';
import { paceFor, creep, round } from './tame.js?v=11';
import { makeGround, SPAN } from './labground.js?v=2';
import { MIND, WORD, lifeOf } from './mindrules.js?v=9';
import { MEAT } from './hunterrules.js?v=2';
export { MIND, WORD, lifeOf };

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, x, y) => Math.hypot(a.x - x, a.y - y);
// (its own number for each thing it does, from who it is and how many times it has: no dice of the run's)
const own = (a, n, salt) => { const s = Math.sin(a.id * 12.9898 + n * 78.233 + salt * 37.719) * 43758.5453; return s - Math.floor(s); }, from = ([p, r], a, salt) => p + (r - p) * own(a, a.mi ? a.mi.k++ : 0, salt);
const HUNT = SPECIES.map((s) => MIND.hunters[s.id] || null), PLANT = SPECIES.map((s) => !s.meat && !s.sea && !s.flies && s.id !== 'mammal'), BUSY = new Set([STALK, CHASE, FIGHT, COURT, RIVAL, SHOW, BOUT, GUARD]);
const GROWN = 0.95;

const newMinds = () => ({ scare: null, people: [], things: new Map(), base: null, mine: [], log: [], n: 0, call: null, lungeAt: -1e9, testAt: -1e9, down: false, worn: new Map(), ring: null, ringAt: -1e9, ringN: -1, ground: new Map(), land: new Map(), pens: new Map(), sig: 0, sigN: 0, sigAt: -1 });
const say = (sim, a, what, more) => { const M = sim.minds; M.log.push({ ...more, n: ++M.n, tick: sim.tick, id: a.id, k: a.k, what }); if (M.log.length > 80) M.log.shift(); };
const nearest = (M, x, y, ok = null) => { let b = null, bd = Infinity; for (let i = 0; i < M.people.length; i++) { const p = M.people[i]; if (!p || (ok && !ok(p))) continue; const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; b = { i, p, d }; } } return b; };
const night = (sim) => sim.light < MIND.dark;

export function tellMind(sim, m) {
  const M = sim.minds || (sim.minds = newMinds());
  if (m.scare !== undefined) { M.scare = m.scare; if (!m.scare || m.scare === 'friendly') for (const a of [...M.mine]) if (a.mi && (a.mi.siege || WORD[a.mi.ph] !== 'leaving')) homeward(sim, a); }
  if (m.people) M.people = m.people; if (m.base !== undefined) { M.base = m.base; M.ringAt = -1e9; M.ground.clear(); M.land.clear(); } if (m.down !== undefined) M.down = !!m.down;
  if (m.thing) M.things.set(m.thing.id, { ...(M.things.get(m.thing.id) || {}), ...m.thing }); if (m.noThing !== undefined) M.things.delete(m.noThing);
  if (m.taken) { const C = sim.carcasses; let b = -1, bd = 3; C.forEach((c, i) => { const d = Math.hypot(c.x - m.taken.x, c.y - m.taken.y); if (d < bd) { bd = d; b = i; } }); if (b >= 0) { C[b].meat = 0; C.splice(b, 1); } }
  if (m.smell) smells(sim, m.smell); if (m.noSmell !== undefined && sim.lures !== null) sim.lures = sim.lures.filter((c) => c.id !== m.noSmell || (c.meat = 0));
  if (m.worn) for (const [id, k] of m.worn) if (k > 0) M.worn.set(id, k); else M.worn.delete(id);
  if (m.call) callHere(sim, m.call); if (m.dismiss) { M.call = null; for (const a of [...M.mine]) if (a.mi && a.mi.siege) homeward(sim, a); }
  if (m.hit) { const a = sim.animals.find((b) => b.id === m.hit.id); if (a && a.alive) struck(sim, a, m.hit); } if (m.off) { const a = sim.animals.find((b) => b.id === m.off.id); if (a && a.alive) frighten(sim, a, m.off); }
}

// ---- what it has in mind: one record an animal, while it has someone in mind (a.mi), let go when it is over ----
function begin(sim, a, ph, s = 0) { const M = sim.minds; if (a.mi === null) { a.mi = { ph: '', at: sim.tick, until: 0, k: Math.floor(sim.tick / 7) % 9973, who: -1, first: sim.tick, sx: a.x, sy: a.y, lx: a.x + Math.cos(a.h) * 9, ly: a.y + Math.sin(a.h) * 9, v: 0, run: false, side: own(a, sim.tick, 3) < 0.5 ? -1 : 1, siege: false, bold: true, blows: 0, home: null, e0: 0, w0: 0, th: 0, piece: null, tries: 0, shy: -1e9, went: 0, met: false, legX: a.x, legY: a.y, leg: 6, best: Infinity, bestAt: sim.tick, inside: -1, wary: -1e9, mvAt: sim.tick, gx: 0, gy: 0, frights: 0, scared: -1e9 }; M.mine.push(a); } phase(sim, a, ph, s); return a.mi; }
function phase(sim, a, ph, s = 0) { const q = a.mi; if (q.ph !== ph) { q.ph = ph; q.at = sim.tick; q.best = Infinity; q.bestAt = sim.tick; } q.until = s ? sim.tick + Math.max(1, secs(s)) : 0; a.route = null; wake(sim, a); }
function done(sim, a, again = 0) { const M = sim.minds, i = M.mine.indexOf(a); if (i >= 0) M.mine.splice(i, 1); a.mi = null; a.miT = sim.tick + secs(again); a.state = IDLE; a.why = 0; a.target = null; a.food = null; a.route = null; a.thinkAt = sim.tick; stop(a); wake(sim, a); }
// (no way there, or held by a trunk or another's flank: it has not moved for a while though it means to)
const stuck = (sim, a) => a.noWayT === sim.tick || (a.mi.v > 0 && sim.tick - a.mi.mvAt > secs(2.5));
const go = (q, x, y, v) => { q.sx = x; q.sy = y; q.v = v; }, look = (q, x, y) => { q.lx = x; q.ly = y; };

// ---- every tick there is a setting, before the animals step: whoever is near someone, or at the fence, is not asleep to it for the length of a step ----
export function stepMinds(sim) {
  const M = sim.minds; if (sim.lures !== null) for (const c of sim.lures) { const n = pieces(c); if (n < c.n) { c.n = n; say(sim, c.eater || { id: 0, k: -1 }, 'eats', { smell: c.id, left: n }); } } for (let i = M.mine.length - 1; i >= 0; i--) { const a = M.mine[i]; if (!a.alive) { M.mine.splice(i, 1); continue; } if (a.tm !== null && a.tm.on) { done(sim, a); continue; } /* (food held out to it, or a dart in it: it has nobody else in mind now) */ if (a.next > sim.tick + 1) wake(sim, a); }
  if (M.scare === null || sim.tick % 4) return; for (const p of M.people) if (p) for (const a of sim.animals) { const h = HUNT[a.k]; if (a.mi !== null || a.next <= sim.tick + 1 || (h === null && !PLANT[a.k])) continue; const d = dist(a, p[0], p[1]); if (d < (h ? (a.state === REST ? h.room : h.see) : 14) + a.len / 2) wake(sim, a); }
}

// ---- who could be hunted, and what stands in the way ----
// (someone on the lab's own ground, by its door, is nobody's prey; nor someone it has no way to: a closed fence between)
const safe = (M, p) => M.base !== null && Math.hypot(p[0] - M.base.x, p[1] - M.base.y) < M.base.r - 0.4;
// (the ground round the lab for its size of body, made anew when the fence has changed)
function groundOf(sim, a) {
  const M = sim.minds, B = M.base, F = sim.world.fence; if (B === null) return null; if (M.sigAt !== sim.tick) { M.sigAt = sim.tick; let s = 0; if (F !== null) for (const p of F.pieces.values()) s += (p.gap ? 1 : 2) * (p.ax * 1.37 + p.ay * 2.11 + p.bx * 3.07 + p.by * 0.73); if (s !== M.sig) { M.sig = s; M.ground.clear(); M.sigN++; } }
  const half = Math.ceil(a.bodyR * 5) / 5, k = half + (a.m > 1000 ? 100 : 0); let G = M.ground.get(k); if (!G) { let O = M.land.get(k); const w = sim.world; if (!O) { O = new Map(); M.land.set(k, O); } const body = { m: a.m, flies: false, inW: 0, x: 0, y: 0 };
    G = makeGround(B, half, (x, y) => { const c = Math.round(x * 20) * 1e6 + Math.round(y * 20); let v = O.get(c); if (v === undefined) { v = w.canWalk(x, y, body) && !(w.obstacles && sim.T.trees > 0 && inObstacle(w.obstacles, sim.T, x, y, 0, 0.01, half, a.m)); O.set(c, v); } return v; }, F); M.ground.set(k, G); } return G;
}
// (is there a way from where it stands to there: by the fine ground round the lab, and beyond it by the simulation's own)
const canGet = (sim, a, x, y) => { const w = sim.world, G = groundOf(sim, a); if (G !== null && (G.inside(x, y) || G.inside(a.x, a.y))) { const g = G.of(x, y); return g !== 0 && g === G.of(a.x, a.y); } if (w.fence === null || w.fence.size === 0) return true; return w.stretchAt(x, y, a.m) === w.stretchAt(a.x, a.y, a.m); };
const prey = (sim, a, h, far = 1) => { const M = sim.minds; if (M.down || !h.spring) return null; const b = nearest(M, a.x, a.y, (p) => !safe(M, p) && canGet(sim, a, p[0], p[1])); return b && b.d < h.see * far + a.len / 2 ? b : null; };
// (does this one hunt people, just now: THE ONE LINE that a hunt begins by. By the setting, the hour, how hungry it is, and its own number for the day)
export function wants(sim, a) { const H = MIND.hunts[sim.minds.scare], k = H && H[SPECIES[a.k].id]; if (!k || a.grow < GROWN || a.health < 0.5 || (a.tm !== null && (a.tm.trust > 0 || a.tm.knows || a.tm.tame || a.tm.dz > 0))) return false; /* (nor one that knows people, or is drowsy: hunters.js) */ const n = night(sim); return own(a, Math.floor(sim.tick / TPD) * 2 + (n ? 1 : 0), 11) < (n ? k.night : k.day) && (n || a.energy < MIND.hungry[sim.minds.scare] * a.eMax); }
// (something it minds at that place: the thing itself, or null)
const minded = (sim, a, x, y, more = 0) => { for (const t of sim.minds.things.values()) if (Math.hypot(t.x - x, t.y - y) < t.r + more && ((t.force ?? 1) >= 1 || own(a, Math.floor(sim.tick / secs(20)), 13) < t.force)) return t; return null; };
// (a tame one, big enough, near enough: it faces them, and they give way)
const faced = (sim, a) => { const F = sim.folk, G = MIND.guard; if (F === null) return null; for (const b of F.mine) if (b.alive && b.tm.tame && !b.tm.hurt && b.grow >= 1 && b.m > a.m * (SPECIES[b.k].meat ? 1 : G.times) && dist(b, a.x, a.y) < (SPECIES[b.k].meat ? MEAT.near : G.near) + (a.len + b.len) / 2) return b; return null; };
function call(sim, a, why) { sim.calls.push({ x: a.x, y: a.y, k: a.k, lin: a.lin, why, r: sim.T.callReach * Math.pow(Math.max(0.05, a.m) / 1000, 0.3), tick: sim.tick, id: a.id }); sim.callN++; if (sim.calls.length > 300) sim.calls.splice(0, sim.calls.length - 200); }          // (heard by people: no other animal goes by it)

// ---- each step of an animal, after its own thinking (behaviour.js stepOne): does it mind someone, and what does it do about it ----
// (a hunter by its own nest: parents.js. It has the same record of what it has in mind, a.mi, with the nest in it, and these are what it does it with)
let nestMind = null; export function hookNests(f) { nestMind = f; }
export const inner = { begin: (...o) => begin(...o), phase: (...o) => phase(...o), done: (...o) => done(...o), go: (...o) => go(...o), look: (...o) => look(...o), say: (...o) => say(...o), stuck: (...o) => stuck(...o), safe: (...o) => safe(...o), canGet: (...o) => canGet(...o), minded: (...o) => minded(...o), away: (...o) => away(...o), springs: (...o) => springs(...o), bitesAt: (a) => bitesAt(a), fenced: (...o) => seenWay(...o),
  eatsAt(sim, a, c, most) { const at = byMeat(sim, a, c); if (!at || c.n < 1) return false; const q = begin(sim, a, 'fetch', most); q.meat = c; q.ate = 0; go(q, at[0], at[1], slowOf(a)); say(sim, a, 'smells', { smell: c.id }); return true; } };
function mindPeople(sim, a) {
  const M = sim.minds; if (a.mi === null && (M.scare === null || sim.tick < a.miT)) { if (M.scare === null || sim.lures === null || !toMeat(sim, a)) return false; } if (a.mi === null) { const pen = a.state !== FLEE && penned(sim, a);
    // (one that is shut in minds the wall: it hunts whoever it can get at, but does not only look up at you, guard its young or go round you: it keeps off people as it walks)
    if (!(HUNT[a.k] !== null ? (!pen || hungers(sim, a)) && notices(sim, a, HUNT[a.k]) : !pen && PLANT[a.k] && ((M.scare !== 'friendly' && guards(sim, a)) || inWay(sim, a))) && (sim.lures === null || !toMeat(sim, a))) { if (!pen) return false; shut(sim, a); } }
  const q = a.mi, h = HUNT[a.k]; if (a.inW > 0 && !q.siege && !q.shut && !q.nest) { done(sim, a, 20); return false; }
  if (q.siege || q.shut) { a.energy = Math.max(a.energy, q.e0); a.water = Math.max(a.water, q.w0); a.tired = Math.min(a.tired, 0.6); }          // (called away from its own night, it goes home fed no worse; and nothing starves behind your wall)
  if (q.v <= 0 || a.v > 0.2 || q.gx !== q.sx || q.gy !== q.sy) { if (a.v > 0.2 || q.v <= 0 || Math.hypot(q.gx - q.sx, q.gy - q.sy) > 2) q.mvAt = sim.tick; q.gx = q.sx; q.gy = q.sy; }
  a.thinkAt = sim.tick + secs(3); a.target = null; a.food = null; a.threat = null;
  if (q.nest && (q.ph === 'flinch' || q.ph === 'giveway')) q.nest = null; if (q.nest) nestMind(sim, a, q, h); else if (h !== null && (q.ph === 'warn' || meets(sim, a, q, h))) facing(sim, a, q, h); else if (q.step) stepping(sim, a, q, h); else if (q.meat && !q.siege) feeding(sim, a, q, h); else if (q.by) passes(sim, a, q); else if (q.ph === 'shut' || q.ph === 'out') pacing(sim, a, q, h); else if (h === null) young(sim, a, q); else if (q.ph === 'watch' || q.ph === 'giveway' || q.ph === 'leave' || q.ph === 'flinch') calm(sim, a, q, h); else if (['stalk', 'stop', 'crouch', 'lunge', 'strike', 'back'].includes(q.ph)) stalking(sim, a, q, h); else siege(sim, a, q, h);
  if (a.mi === null) return false;
  const ph = a.mi.ph; a.state = ph === 'lunge' || ph === 'shove' ? CHASE : ph === 'stalk' || ph === 'stop' || ph === 'crouch' ? STALK : ph === 'warn' ? SHOW : ph === 'strike' || ph === 'test' || ph === 'leap' ? FIGHT : a.mi.v > 0 ? WANDER : IDLE; a.why = 0; return true;
}
// a hunter that sees someone
function notices(sim, a, h) {
  const M = sim.minds; if (a.grow < 0.6 || (a.tm !== null && (a.tm.tame || a.tm.on || a.tm.trust > 0 || a.tm.knows || a.tm.dz > 0))) return false; const b = nearest(M, a.x, a.y); if (!b || b.d > h.see + a.len / 2) return false; const room = roomOf(M, h), near = b.d < room + a.len / 2;
  if (a.state === REST && !near) return false; if ((BUSY.has(a.state) || a.state === FLEE) && b.d > room * 0.6 + a.len / 2) return false;
  const p = h.spring && wants(sim, a) ? prey(sim, a, h) : null; if (!p && !near && M.scare === 'friendly') return false; const q = begin(sim, a, 'watch', from(p ? MIND.stalk.look : MIND.calm.look, a, 1)); q.who = (p || b).i; q.hunts = !!p; look(q, (p || b).p[0], (p || b).p[1]); say(sim, a, p ? 'sees' : 'watch', { who: q.who }); return true;
}

// ---- one that wants nothing of you: it looks, and gives way ----
// (on Friendly not from so far: you can come near enough to hold out a fish to it, hunters.js)
const roomOf = (M, h) => h.room * (M.scare === 'friendly' ? MIND.calm.friendly : 1);
function away(sim, a, x, y, far) { const w = sim.world, th = Math.atan2(a.y - y, a.x - x); for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) for (const k of [1, 0.55]) { const px = a.x + Math.cos(th + t) * far * k, py = a.y + Math.sin(th + t) * far * k; if (w.canWalk(px, py, a) && canGet(sim, a, px, py) && !minded(sim, a, px, py)) return [px, py]; } return null; }
function calm(sim, a, q, h) {
  const M = sim.minds, C = MIND.calm, tick = sim.tick, due = q.until && tick >= q.until;
  if (q.ph === 'flinch') { q.v = 0; if (!due) return; const g = away(sim, a, q.lx, q.ly, q.far || MIND.off.far); if (!g) { done(sim, a, 30); return; } // (one of a pack at the lab comes back when it has got over it, unless it is badly hurt or this was the third time)
    q.fled = true; go(q, g[0], g[1], q.fast || h.dash); if (!q.siege) phase(sim, a, 'giveway', q.offSecs || MIND.off.secs); else if (q.homing /* (it was going home already) */ || a.health < MIND.limps || ++q.frights > MIND.off.most) homeward(sim, a); else { q.scared = tick + secs(q.offSecs || MIND.off.secs); q.piece = null; phase(sim, a, 'off', 14); } return; }
  if (q.ph === 'leave') { leaving(sim, a, q, h); return; }
  const b = M.scare === null ? null : nearest(M, a.x, a.y);
  if (q.ph === 'watch') {
    if (!b) { done(sim, a, 8); return; } const p = q.hunts ? prey(sim, a, h, 1.3) : null; if (p) { q.who = p.i; look(q, p.p[0], p.p[1]); q.v = 0; if (due) { q.leg = 0; phase(sim, a, 'stalk'); say(sim, a, 'stalk', { who: q.who }); } return; }
    q.hunts = false; look(q, b.p[0], b.p[1]); q.v = 0; if (b.d < roomOf(M, h) + a.len / 2) { const g = away(sim, a, b.p[0], b.p[1], C.off); if (g) { go(q, g[0], g[1], h.slow); phase(sim, a, 'giveway', 30); say(sim, a, 'gives way', { who: b.i }); return; } } if (due) done(sim, a, from(C.again, a, 2)); return;
  }
  // (on its way off: quicker while someone is close behind it)
  if (!q.fled && b && b.d < roomOf(M, h) * 0.6 + a.len / 2) q.v = Math.min(h.dash, h.slow * 2.2); else if (!q.fled) q.v = h.slow;
  if (due || dist(a, q.sx, q.sy) < 2 || stuck(sim, a)) { if (q.fled && b && b.d < MIND.off.far * 0.6 && !due) { const g = away(sim, a, b.p[0], b.p[1], MIND.off.far * 0.5); if (g) { go(q, g[0], g[1], q.v); return; } } done(sim, a, q.fled ? 40 : from(C.again, a, 2)); }
}

// ---- a plant eater on its way, and somebody stands in it: it stops before them, looks, and goes round by the side that is free (on every setting: nobody is walked through) ----
// (its longest step is 8 seconds of its walk)
function someNear(sim, a) { const M = sim.minds; if (M.scare === null || !PLANT[a.k]) return false; const r = MIND.way.ahead + a.len / 2 + 9 * Math.max(a.v, a.walk); for (const p of M.people) if (p && Math.abs(p[0] - a.x) < r && Math.abs(p[1] - a.y) < r) return true; return false; }
function inWay(sim, a) {
  const M = sim.minds, W = MIND.way; if (a.v < 0.15 || a.state === FLEE || (a.tm !== null && (a.tm.tame || a.tm.on))) return false; const c = Math.cos(a.h), s = Math.sin(a.h);
  for (let i = 0; i < M.people.length; i++) { const p = M.people[i]; if (!p) continue; const dx = p[0] - a.x, dy = p[1] - a.y, f = dx * c + dy * s, l = dy * c - dx * s; if (f < 0 || f > a.bodyS + a.bodyR + W.ahead + a.v || Math.abs(l) > a.bodyR + W.side) continue; const q = begin(sim, a, 'watch', from(W.look, a, 41)); q.who = i; q.by = 1; look(q, p[0], p[1]); return true; }
  return false;
}
function passes(sim, a, q) {
  const W = MIND.way, p = sim.minds.people[q.who], due = q.until && sim.tick >= q.until; if (!p || sim.minds.scare === null) { done(sim, a, 1); return; }
  if (q.ph === 'watch') { q.v = 0; if (!due) return; const dx = p[0] - a.x, dy = p[1] - a.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, r = a.bodyR + W.room, l = dy * Math.cos(a.h) - dx * Math.sin(a.h), first = l > 0 ? -1 : 1, on = a.bodyS * 2 + 1.5;
    for (const k of [first, -first]) { const x = p[0] - uy * k * r, y = p[1] + ux * k * r; if (!sim.world.canWalk(x, y, a) || !canGet(sim, a, x, y)) continue; q.nx = x + ux * on; q.ny = y + uy * on; q.by = 2; go(q, x, y, a.walk); phase(sim, a, 'giveway', W.secs); return; }
    const g = away(sim, a, p[0], p[1], 12); if (g) { q.by = 3; go(q, g[0], g[1], a.walk); phase(sim, a, 'giveway', W.secs); } else done(sim, a, 4); return; }
  if (due || stuck(sim, a)) { done(sim, a, 2); return; }
  // (a trunk made it swerve towards them: it stops and looks again)
  { const c = Math.cos(a.h), s = Math.sin(a.h), dx = p[0] - a.x, dy = p[1] - a.y, f = dx * c + dy * s, l = dy * c - dx * s; if (f > 0 && f < a.bodyS + a.bodyR + 1.2 && Math.abs(l) < a.bodyR + 0.3) { q.v = 0; q.by = 1; look(q, p[0], p[1]); phase(sim, a, 'watch', from(W.look, a, 42)); return; } }
  if (dist(a, q.sx, q.sy) > 0.8) return; if (q.by === 2 && sim.world.canWalk(q.nx, q.ny, a) && canGet(sim, a, q.nx, q.ny)) { q.by = 3; go(q, q.nx, q.ny, a.walk); return; } done(sim, a, 1);
}

// ---- THE STALK. It stands and looks; walks nearer, low when it is near, with stops, coming round behind; crouches; comes at you; and goes off again ----
function lost(sim, a, q) { if (q.siege) { q.who = -1; q.v = 0; phase(sim, a, 'look', 2); } else { const b = nearest(sim.minds, a.x, a.y), g = b ? away(sim, a, b.p[0], b.p[1], MIND.calm.off * 1.4) : null; say(sim, a, 'gives up'); if (g) { q.hunts = false; go(q, g[0], g[1], HUNT[a.k].slow); phase(sim, a, 'giveway', 40); q.fled = true; } else done(sim, a, 60); } }
function stalking(sim, a, q, h) {
  const M = sim.minds, S = MIND.stalk, tick = sim.tick, due = q.until && tick >= q.until, p = M.people[q.who], ph = q.ph;
  if (ph === 'strike') { q.v = 0; if (due) { const f = from(MIND.back.far, a, 4), w = Math.atan2(a.y - q.ly, a.x - q.lx) + q.side * 0.7, g = sim.world.canWalk(q.lx + Math.cos(w) * f, q.ly + Math.sin(w) * f, a) ? [q.lx + Math.cos(w) * f, q.ly + Math.sin(w) * f] : away(sim, a, q.lx, q.ly, f); if (g) go(q, g[0], g[1], h.slow * 1.7); phase(sim, a, 'back', 9); } return; }
  if (!p || M.down || safe(M, p) || !h.spring) return lost(sim, a, q); const d = dist(a, p[0], p[1]), body = a.len / 2;
  if (ph === 'lunge') {
    look(q, p[0], p[1]); const lead = Math.min(0.9, d / h.dash); go(q, p[0] + p[2] * lead, p[1] + p[3] * lead, springs(a, p, h));          // (at him; and no farther than where its jaws have him: actPeople)
    if (d < bitesAt(a) || dist(a, q.sx, q.sy) < a.len * 0.45 + 0.5) { q.blows++; q.v = 0; M.lungeAt = tick; say(sim, a, 'strike', { who: q.who, harm: Math.round(from(h.harm, a, 5)), push: h.push, x: a.x, y: a.y }); phase(sim, a, 'strike', 1.3); }
    else if (due || stuck(sim, a)) { M.lungeAt = tick; phase(sim, a, 'back', 7); const g = away(sim, a, p[0], p[1], 8); if (g) go(q, g[0], g[1], h.slow); } return;
  }
  if (d > S.lose || (!q.siege && tick - q.first > secs(S.most)) || !canGet(sim, a, p[0], p[1]) || !wants2(sim, a, q)) return lost(sim, a, q);
  if (ph === 'back') { if (due || dist(a, q.sx, q.sy) < 1.5) { q.v = 0; look(q, p[0], p[1]); phase(sim, a, 'stop', from(MIND.back.wait, a, 6)); } return; }
  look(q, p[0], p[1]);
  // (a tame one that faces it, or a light over whoever it is after: it stays off, and in the end lets be)
  const g = faced(sim, a); if (g) { const w = away(sim, a, g.x, g.y, MIND.guard.near); say(sim, a, 'faced', { by: g.id }); q.first = tick; if (w) { go(q, w[0], w[1], h.slow * 1.6); phase(sim, a, 'back', 8); } else lost(sim, a, q); return; }
  if (minded(sim, a, p[0], p[1], -1)) { if (q.wary < 0) q.wary = tick; if (tick - q.wary > secs(25)) return lost(sim, a, q); } else q.wary = -1;
  // (does he look its way? then it stands still longer: it is seen)
  const seen = d < 30 && Math.abs(wrap(Math.atan2(a.y - p[1], a.x - p[0]) - p[4])) < 0.6;
  if (ph === 'crouch') { q.v = 0; if (due) { phase(sim, a, 'lunge', Math.max(3.5, 0.5 + (d - bitesAt(a)) / (h.dash * 0.55))); /* (from far off it has the time that way takes, a tree or two in it) */ say(sim, a, 'lunge', { who: q.who }); } return; }
  const close = d - body * 0.45 < h.spring[1] && !seenWay(sim, a, p), turn = secs(MIND.turn[M.scare] || 8), may = q.wary < 0 && tick - q.first > secs(close ? S.close[0] + (S.close[1] - S.close[0]) * own(a, q.first % 9973, 44) : S.least) && tick - M.lungeAt > turn && !M.mine.some((b) => b !== a && b.mi && (b.mi.ph === 'crouch' || b.mi.ph === 'lunge' || b.mi.ph === 'strike'));
  if (may && d - body * 0.45 < h.spring[0] && Math.abs(wrap(Math.atan2(p[1] - a.y, p[0] - a.x) - a.h)) < 0.5 && !seenWay(sim, a, p) && !labWay(sim, a, p)) { q.v = 0; M.lungeAt = tick; phase(sim, a, 'crouch', S.crouch); say(sim, a, 'crouch', { who: q.who, seen }); return; }
  // (somebody nearer than it would come by itself: it does not walk off to its own distance, its back to him. It turns to him where it stands, calls once, and springs when it may)
  if (close) { q.v = 0; q.leg = 0; if (!q.met) { q.met = true; call(sim, a, CALL_GROUND); say(sim, a, 'calls', { who: q.who }); } if (ph !== 'stop' || due) phase(sim, a, 'stop', 2);
    // (no room to turn there, a trunk or the wall at its flank: a few steps off, and round)
    if (Math.abs(wrap(Math.atan2(p[1] - a.y, p[0] - a.x) - a.h)) < 0.5) { q.askew = tick; q.wedged = 0; } else if (q.wedged > 1) turned(sim, a, p[0], p[1]); else if (tick - (q.askew ?? tick) > secs(5)) { q.askew = tick; q.wedged = (q.wedged || 0) + 1; const g = away(sim, a, p[0], p[1], 9); if (g) { go(q, g[0], g[1], h.slow * 1.4); phase(sim, a, 'back', 6); } } else q.askew ??= tick; return; }
  if (ph === 'stop') { q.v = 0; if (due) phase(sim, a, 'stalk'); return; }
  // (its next piece of the way: nearer, and round toward his back)
  const low = d < h.spring[0] * 2.4;
  if (!q.leg || Math.hypot(a.x - q.legX, a.y - q.legY) > q.leg || dist(a, q.sx, q.sy) < 0.8 || stuck(sim, a) || tick - q.at > secs(20)) {
    if (q.leg) { if (!q.met && d < 32) { q.met = true; call(sim, a, CALL_GROUND); say(sim, a, 'calls', { who: q.who }); } q.v = 0; q.leg = 0; phase(sim, a, 'stop', from(h.stop, a, 7) * (seen ? S.seen : 1)); return; }
    if (seenWay(sim, a, p)) { q.leg = from(h.legs, a, 8); q.legX = a.x; q.legY = a.y; q.at = tick; go(q, p[0], p[1], h.slow); return; }          // (a fence between: in by the gap)
    const by = roundLab(sim, a, q, p, h); if (by) { q.leg = Math.max(1, dist(a, by[0], by[1])); q.legX = a.x; q.legY = a.y; q.at = tick; go(q, by[0], by[1], h.slow); return; }          // (the lab between: round it)
    const b = Math.atan2(a.y - p[1], a.x - p[0]), off = wrap(p[4] + Math.PI - b), to = b + Math.max(-S.behind, Math.min(S.behind, off + q.side * 0.25)), hold = may ? h.spring[1] : h.spring[0] * 0.95, r = Math.max(hold, d - from(h.legs, a, 8)); let x = p[0] + Math.cos(to) * r, y = p[1] + Math.sin(to) * r;
    if (!sim.world.canWalk(x, y, a) || minded(sim, a, x, y)) { x = p[0] + Math.cos(b) * r; y = p[1] + Math.sin(b) * r; if (minded(sim, a, x, y)) { q.v = 0; phase(sim, a, 'stop', from(h.stop, a, 7)); return; } } q.leg = from(h.legs, a, 9); q.legX = a.x; q.legY = a.y; go(q, x, y, low ? h.sneak : h.slow); q.at = tick;
  }
}
const seenWay = (sim, a, p) => sim.world.fence !== null && sim.world.fence.crosses(a.x, a.y, p[0], p[1]);          // (it does not spring at a fence)
// (is the lab itself between them? How far round it he is from it, as an angle, or 0. Somebody close by its wall on the same side is not behind it)
const labWay = (sim, a, p) => { const B = sim.minds.base; if (!B) return 0; const dx = p[0] - a.x, dy = p[1] - a.y, k = Math.max(0, Math.min(1, ((B.x - a.x) * dx + (B.y - a.y) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(a.x + dx * k - B.x, a.y + dy * k - B.y) > B.r + a.bodyR) return 0; const t = wrap(Math.atan2(p[1] - B.y, p[0] - B.x) - Math.atan2(a.y - B.y, a.x - B.x)); return Math.abs(t) > 0.5 ? t : 0; };
// (the next piece of the way round it, the shorter way, the other if that is shut; from right opposite, its own side: [x, y], or null. Straight at him it would walk into the wall and stand there for good)
function roundLab(sim, a, q, p, h) {
  const t = labWay(sim, a, p); if (!t) return null; const leg = from(h.legs, a, 8) /* (thrown only here: away from the lab nothing is changed by this) */, B = sim.minds.base, th = Math.atan2(a.y - B.y, a.x - B.x), r0 = B.r + a.bodyS + a.bodyR + 1, way = Math.abs(t) > 2.6 ? (q.round ||= q.side) : (q.round = Math.sign(t));
  for (const s of [way, -way]) for (let k = 0; k < 5; k++) { const r = r0 + k * 1.5, u = th + s * Math.min(0.6, leg / r), x = B.x + Math.cos(u) * r, y = B.y + Math.sin(u) * r; if (sim.world.canWalk(x, y, a) && canGet(sim, a, x, y) && !seenWay(sim, a, [x, y]) && !minded(sim, a, x, y)) { q.round = s; return [x, y]; } } return null;
}
const wants2 = (sim, a, q) => !!sim.minds.scare && sim.minds.scare !== 'friendly' && (q.siege ? q.bold || sim.tick < (q.dares || 0) : true);

// ---- FACE TO FACE: somebody right before a hunter, whatever it was at. It turns to them, threatens and calls, and then it comes at them or runs (MIND.face) ----
const MEETS = new Set(['watch', 'giveway', 'stalk', 'stop', 'come', 'edge', 'circle', 'look', 'at', 'off', 'leave', 'back']);
const atFace = (sim, a) => { const M = sim.minds, p = nearest(M, a.x, a.y, (p) => !safe(M, p) && !seenWay(sim, a, p) && canGet(sim, a, p[0], p[1])); return p && p.d < MIND.face.at + a.len / 2 ? p : null; };
function meets(sim, a, q, h) {
  const M = sim.minds, F = MIND.face; if (!h.faces || M.down || !M.scare || M.scare === 'friendly' || !MEETS.has(q.ph) || q.shut || q.by || q.hole || a.health < MIND.limps) return false; const b = atFace(sim, a); if (b && behind(sim, a, q, b.p)) return false; if (!b || minded(sim, a, b.p[0], b.p[1], -1)) return false;
  if (sim.tick < (q.faceAt || 0)) { if (!q.fled || q.ph === 'off' || q.ph === 'giveway') return false; q.who = b.i; runs(sim, a, q, h, b.p); return true; }          // (it ran, and they came after it: on it goes)
  q.fled = false; q.faceAt = sim.tick + secs(from(F.again, a, 61)); q.v = 0; q.leg = 0; q.held = 0; q.piece = null; q.met = true; q.who = b.i; look(q, b.p[0], b.p[1]); phase(sim, a, 'warn', from(F.show, a, 62)); call(sim, a, CALL_WARNING); say(sim, a, 'threat', { who: b.i }); return true;
}
// how likely it comes at whoever stands there, 0 to 1: a share, never a yes or no by itself
export function dares(sim, a, p) {
  const M = sim.minds, F = MIND.face, n = (c, r) => { let k = 0; for (const o of c) if (o && o !== p && Math.hypot(o[0] - p[0], o[1] - p[1]) < r) k++; return k; }; if (!night(sim) && !wants(sim, a)) return 0; let mates = 0; for (const b of M.mine) if (b !== a && b.alive && b.k === a.k && b.mi && b.mi.ph !== 'leave' && dist(b, a.x, a.y) < F.pack) mates++;
  const d = dist(a, p[0], p[1]) || 1, at = Math.max(0, Math.min(1, (p[2] * (a.x - p[0]) + p[3] * (a.y - p[1])) / d / 4)); return Math.max(0, Math.min(0.95, ((F.fight[M.scare] || 0) + F.mate * mates - F.rush * at - F.two * n(M.people, 9)) * (a.mi && a.mi.siege && !a.mi.bold ? F.dared : 1) * Math.min(1, a.health * 1.2)));
}
function facing(sim, a, q, h) {
  const M = sim.minds, F = MIND.face, tick = sim.tick, p = M.people[q.who]; q.v = 0; if (!p || M.down || !M.scare || M.scare === 'friendly' || safe(M, p)) return lost(sim, a, q); look(q, p[0], p[1]); const d = dist(a, p[0], p[1]);
  if (tick < q.until) return; if (d > F.at * 2.2 + a.len / 2 && !(q.siege ? q.bold : q.hunts)) return lost(sim, a, q);          // (they have backed away: it lets it be)
  if (!q.chose) q.chose = own(a, q.k++, 63) < dares(sim, a, p) ? 'fight' : 'run';
  if (q.chose === 'fight') {
    const busy = tick - M.lungeAt < secs(MIND.turn[M.scare] || 8) || M.mine.some((b) => b !== a && b.mi && (b.mi.ph === 'crouch' || b.mi.ph === 'lunge' || b.mi.ph === 'strike')), to = Math.abs(wrap(Math.atan2(p[1] - a.y, p[0] - a.x) - a.h)) < 0.5;
    if (!busy && to && d - a.len * 0.225 < h.spring[0] * 1.3 && !seenWay(sim, a, p)) { q.chose = ''; q.dares = tick + secs(25); q.first = tick; M.lungeAt = tick; phase(sim, a, 'crouch', F.crouch); call(sim, a, CALL_GROUND); say(sim, a, 'crouch', { who: q.who, seen: true }); return; }
    if (q.held++ < F.holds) { phase(sim, a, 'warn', from(F.show, a, 64)); if (q.held === 1) call(sim, a, CALL_WARNING); return; }
  }
  q.chose = ''; say(sim, a, 'runs off', { who: q.who }); runs(sim, a, q, h, p);
}
function runs(sim, a, q, h, p) {
  const F = MIND.face, tick = sim.tick, g = away(sim, a, p[0], p[1], F.run); if (!g) return lost(sim, a, q); q.fled = true; q.hunts = false; q.faceAt = tick + secs(F.shy); go(q, g[0], g[1], h.dash * 0.85);
  if (q.siege) { q.scared = tick + secs(F.shy); phase(sim, a, 'off', 12); } else phase(sim, a, 'giveway', 20);
}
// ---- A PLANT EATER WITH ITS YOUNG: someone too near a small one is faced, called at, and only then shoved ----
const small = (sim, a, p) => { let b = null, bd = MIND.young.near; for (const y of sim.animals) if (y.alive && y.lin === a.lin && y.grow < 0.6 && y.tm === null && dist(y, a.x, a.y) < 24) { const d = dist(y, p[0], p[1]); if (d < bd) { bd = d; b = y; } } return b; };
function guards(sim, a) {
  const M = sim.minds, F = sim.folk; if (a.grow < 1 || a.tm !== null || a.state === FLEE || a.state === REST || BUSY.has(a.state) || a.m < 150) return false; const b = nearest(M, a.x, a.y); if (!b || b.d > 14 + a.len / 2 || safe(M, b.p) || !canGet(sim, a, b.p[0], b.p[1])) return false;
  if (F !== null) for (const f of F.foods.values()) if (Math.hypot(f.x - b.p[0], f.y - b.p[1]) < 25) return false; if (M.mine.some((o) => o.lin === a.lin && dist(o, b.p[0], b.p[1]) < 30)) return false;          // (nobody who offers food is warned off; and one of the herd is enough)
  if (!small(sim, a, b.p)) return false; const q = begin(sim, a, 'warn', MIND.young.warn); q.who = b.i; look(q, b.p[0], b.p[1]); call(sim, a, CALL_WARNING); say(sim, a, 'warn', { who: b.i }); return true;
}
function young(sim, a, q) {
  const M = sim.minds, Y = MIND.young, tick = sim.tick, due = q.until && tick >= q.until, p = M.people[q.who];
  if (q.ph === 'flinch' || q.ph === 'giveway' || q.ph === 'leave') { calm(sim, a, q, PLAIN); return; }
  if (q.ph === 'strike') { q.v = 0; if (due) done(sim, a, Y.again); return; } if (!p || safe(M, p) || M.down) { done(sim, a, 5); return; } const d = dist(a, p[0], p[1]); look(q, p[0], p[1]);
  if (q.ph === 'warn') { q.v = 0; if (!due) return; if (d > Y.clear + a.len / 2 || !small(sim, a, p)) { done(sim, a, 6); return; } if (seenWay(sim, a, p)) { done(sim, a, 20); return; } phase(sim, a, 'shove', 4); say(sim, a, 'shove', { who: q.who }); }
  go(q, p[0], p[1], Y.dash); if (d < a.len * 0.42 + 0.7) { q.v = 0; say(sim, a, 'strike', { who: q.who, harm: Math.round(from(Y.harm, a, 5)), push: Y.push, x: a.x, y: a.y, shove: true }); phase(sim, a, 'strike', 1.3); } else if (due) done(sim, a, Y.again);
}
const PLAIN = { slow: 1.2, dash: 4, room: 8, spring: null };

// ---- THE LAB, AND A PACK OR A BIG ONE DRAWN TO IT ----
// (what is a stretch of fence, and not the side of something built: the page names a piece 'f1.12' (fence.js), a building's side 'b3.0' (footprint.js))
const stretch = (p) => !p.gap && /^f\d/.test(p.id);
const WAYS = 72, wayAt = (th) => ((Math.round(th / (2 * Math.PI) * WAYS) % WAYS) + WAYS) % WAYS;
// (how far out the fence stands, each of 72 ways round the lab: its outermost piece; where there is none, as its neighbours; none at all: null)
export function ringOf(sim) {
  const M = sim.minds, F = sim.world.fence, B = M.base; if (M.ringAt > sim.tick - secs(5) && M.ringN === (F ? F.size : 0) && M.ringAt > 0) return M.ring; M.ringAt = sim.tick; M.ringN = F ? F.size : 0; M.ring = null; if (!F || !B) return null;
  const R = new Float32Array(WAYS); let n = 0; for (const p of F.pieces.values()) { if (!stretch(p) || Math.min(Math.hypot(p.ax - B.x, p.ay - B.y), Math.hypot(p.bx - B.x, p.by - B.y)) > 80) continue; const l = Math.hypot(p.bx - p.ax, p.by - p.ay), m = Math.max(1, Math.ceil(l / 0.7)); for (let i = 0; i <= m; i++) { const x = p.ax + (p.bx - p.ax) * i / m - B.x, y = p.ay + (p.by - p.ay) * i / m - B.y, k = wayAt(Math.atan2(y, x)), d = Math.hypot(x, y) + p.w; if (d > R[k]) { if (!R[k]) n++; R[k] = d; } } }
  if (!n) return null; const out = Float32Array.from(R); for (let k = 0; k < WAYS; k++) if (!R[k]) { let v = 0; for (let j = 1; j <= WAYS / 2 && !v; j++) v = Math.max(R[(k + j) % WAYS], R[(k - j + WAYS) % WAYS]); out[k] = v; } return (M.ring = out);
}
// (room for its body there, not among the trunks)
const free = (sim, a, x, y) => sim.world.canWalk(x, y, a) && !(sim.world.obstacles && sim.T.trees > 0 && inObstacle(sim.world.obstacles, sim.T, x, y, 0, a.bodyS, a.bodyR, a.m));
// (a place out there past the fence, that way, that it can stand at and that no light covers: [x, y], or null)
function placeAt(sim, a, th, over) { const M = sim.minds, B = M.base, R = ringOf(sim), w = sim.world, r0 = (R ? R[wayAt(th)] : MIND.siege.open - 6) + a.bodyS + a.bodyR + over; for (let k = 0; k < 9; k++) { const r = r0 + k * 2, x = B.x + Math.cos(th) * r, y = B.y + Math.sin(th) * r; if (free(sim, a, x, y) && !minded(sim, a, x, y, 1) && !(w.fence !== null && w.fence.hits(x, y, th, a.bodyS, a.bodyR) > 0) && canGet(sim, a, x, y)) return [x, y]; } return null; }
// (is there a way in: a gap, an open gate, or no fence at all? A place close by the lab it could get to; else null)
export function wayIn(sim, a) { const B = sim.minds.base, w = sim.world, th0 = Math.atan2(a.y - B.y, a.x - B.x), r = B.r + a.bodyS + a.bodyR + 1.2; for (let k = 0; k < 12; k++) { const th = th0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 6, x = B.x + Math.cos(th) * r, y = B.y + Math.sin(th) * r; if (w.canWalk(x, y, a) && canGet(sim, a, x, y) && !minded(sim, a, x, y)) return [x, y]; } return null; }
const between2 = (sim, a) => { const B = sim.minds.base; return sim.world.fence !== null && sim.world.fence.crosses(a.x, a.y, B.x, B.y); };
// it is called: the nearest of the kind, of one species, grown, and with no nest or young to mind; each keeps where it lived, and is set down out of sight in the trees if it lives far off
// (out of the trees, out of sight, from a side it can walk in from: not one with a river between, if there is another)
const comesFrom = (sim, a, th0, got) => { let far = null; const M = sim.minds, B = M.base, w = sim.world, Z = MIND.siege, fits = (x, y) => free(sim, a, x, y) && w.mainAt(x, y, a.m) && !M.people.some((p) => p && Math.hypot(p[0] - x, p[1] - y) < 60) && !got.some((b) => dist(b, x, y) < 3 + a.len); for (let j = 0; j < 90; j++) { const th = th0 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.08, r = Z.from[0] + (Z.from[1] - Z.from[0]) * own(a, j, 22), x = B.x + Math.cos(th) * r, y = B.y + Math.sin(th) * r; if (!fits(x, y)) continue; let dry = true; for (let s = r - 3; s > 24 && dry; s -= 3) dry = w.canWalk(B.x + Math.cos(th) * s, B.y + Math.sin(th) * s, a); if (dry) return [x, y]; far ||= [x, y]; } return far; };
function callHere(sim, c) {
  const M = sim.minds, B = M.base, w = sim.world, Z = MIND.siege; if (!B || !M.scare || M.scare === 'friendly') return; M.call = { ...c };
  const k = SPECIES.findIndex((s) => s.id === c.kind), may = (a) => a.k === k && a.alive && a.grow >= GROWN && a.mi === null && (a.tm === null || (a.id === c.id && a.tm.mum !== null && !(a.tm.slp > 0))) /* (a parent whose egg was taken: parents.js) */ && a.health > 0.45 && a.id !== c.not, far = (a) => dist(a, B.x, B.y) + (a.nest !== null || a.dependents > 0 ? 4000 : 0) - (a.id === c.id ? 1e6 : 0) - (c.ids && c.ids.includes(a.id) ? 1e5 * (c.ids.length - c.ids.indexOf(a.id)) : 0), A = sim.animals.filter(may).sort((p, q) => far(p) - far(q) || p.id - q.id); if (!A.length) { say(sim, { id: 0, k }, 'none'); return; }
  const pack = A.filter((a) => a.form === A[0].form).slice(0, Math.max(1, c.n || 1)), th0 = c.from ?? own(A[0], Math.floor(sim.tick / TPD), 21) * 2 * Math.PI, got = [];
  for (const a of pack) {
    const home = { x: a.x, y: a.y, h: a.h, hx: a.homeX, hy: a.homeY }; if (dist(a, B.x, B.y) > 320 || c.from !== undefined) { const at = comesFrom(sim, a, th0 + got.length * 0.05, got); if (!at) continue; wake(sim, a); put(sim, a, at[0], at[1], Math.atan2(B.y - at[1], B.x - at[0])); }
    if (a.tm !== null) { a.tm.on = false; a.tm.ph = ''; } got.push(a); const q = begin(sim, a, 'come'); q.siege = true; q.d0 = dist(a, B.x, B.y); q.bold = c.bold !== false; q.home = home; q.e0 = a.energy; q.w0 = Math.max(0.5, a.water); q.inW = a.inW; a.inW = 0; q.th = Math.atan2(a.y - B.y, a.x - B.x) + (got.length - 1) * 0.55 * q.side; q.side = got.length % 2 ? 1 : -1;
  }
  // (two or more small ones: the first is the one that is meant to be seen, the others go round by the sides and share the ring between them)
  if (got.length > 1 && got[0].m <= 1000) { got[0].mi.front = true; got.forEach((a, i) => { const q = a.mi; q.share = got.length > 2 ? 0.6 : 1; if (i) { q.side = i % 2 ? 1 : -1; q.th = got[0].mi.th + q.side * (0.35 + 0.3 * i); } }); }
  if (got.length && got[0].m <= 1000) { const f = got[0].mi, s = (got[1] || got[0]).mi; for (const a of got) a.mi.quiet = !!c.quiet; if (c.first !== undefined && !c.follow) { s.th = c.first; s.share = 1; } if (c.takes) { f.takes = c.takes; f.takesAfter = secs(from(MIND.takes.after, got[0], 83)); } if (c.follow) for (const a of got) a.mi.follow = true; }
  if (got.length) say(sim, got[0], 'called', { count: got.length, ids: got.map((a) => a.id) });
}
function put(sim, a, x, y, h) { const w = sim.world; a.x = a.x0 = x; a.y = a.y0 = y; a.h = h; a.vx = a.vy = 0; a.v = 0; a.cell = w.cellAt(x, y); a.bank = w.bank[a.cell]; a.route = null; }
function homeward(sim, a) { const q = a.mi; if (!q) return; if (!q.siege) { done(sim, a, 30); return; } if (q.ph === 'leave') return; q.homing = true; const h = HUNT[a.k]; q.who = -1; q.v = 0; q.sx = a.x; q.sy = a.y; phase(sim, a, 'leave'); q.leg = 0; q.fast = q.fled ? h.dash * 0.7 : h.slow * 1.5; say(sim, a, 'goes'); }
// off into the trees, and once nobody can see it, home
function leaving(sim, a, q, h) {
  if (q.in2 && steps(sim, a, q, h, 1)) return;
  // (shut in, the piece mended behind it and its own hole too: along the wall like any other, till there is a way out; then home as before)
  if (penned(sim, a)) { q.pen = true; along(sim, a, q, h); return; } if (q.pen) { q.pen = false; q.leg = 0; q.at = sim.tick; }
  const M = sim.minds, B = M.base, Z = MIND.siege, b = nearest(M, a.x, a.y), d = B ? dist(a, B.x, B.y) : 1e9, late = sim.tick - q.at, hid = (!b || b.d > 85) && d > Z.from[0] - 15;
  if (hid || (late > secs(150) && (!b || b.d > 45))) { const o = q.home; if (o && dist(a, o.x, o.y) > 35) { wake(sim, a); put(sim, a, o.x, o.y, o.h); a.homeX = o.hx; a.homeY = o.hy; } a.energy = Math.max(a.energy, q.e0); say(sim, a, 'gone'); done(sim, a, 60); return; }
  if (!q.leg || dist(a, q.sx, q.sy) < 3 || stuck(sim, a) || sim.tick - q.legAt > secs(40)) { const w = sim.world, th0 = B ? Math.atan2(a.y - B.y, a.x - B.x) : a.h, r = Math.min(Z.from[0], d + 40); q.leg = 1; q.legAt = sim.tick; for (const t of [0, 0.3, -0.3, 0.7, -0.7, 1.2, -1.2, 2, -2, 3]) { const x = (B ? B.x : a.x) + Math.cos(th0 + t) * r, y = (B ? B.y : a.y) + Math.sin(th0 + t) * r; if (w.canWalk(x, y, a) && canGet(sim, a, x, y)) { go(q, x, y, q.fast || h.slow * 1.4); return; } } q.v = 0; }
}
// ---- ONE THAT ONLY GOES ALONG WITH YOU (MIND.follow) ---- outside the fence, on your side of it: it goes when you go, and stops a step after you do. Nobody in there: it lies still by the wood where it is. It never tries anything
function following(sim, a, q, h) {
  const M = sim.minds, B = M.base, W = MIND.follow, R = ringOf(sim), tick = sim.tick, th = Math.atan2(a.y - B.y, a.x - B.x), d = dist(a, B.x, B.y); if (!R) { q.follow = false; return; }
  const b = nearest(M, a.x, a.y, (p) => Math.hypot(p[0] - B.x, p[1] - B.y) < R[wayAt(Math.atan2(p[1] - B.y, p[0] - B.x))] - 0.2), to = b ? Math.atan2(b.p[1] - B.y, b.p[0] - B.x) : th, off = wrap(to - th) * d, fast = b ? Math.hypot(b.p[2], b.p[3]) : 0; if (b) { look(q, b.p[0], b.p[1]); if (fast > 0.35) q.movedAt = tick; } else look(q, B.x, B.y);
  const near = d < R[wayAt(th)] + a.len + 2.5, goes = !near || (b && Math.abs(off) > (fast > 0.35 ? W.lag : W.lag * 3) && (q.going || fast > 0.35 || Math.abs(off) > 6));
  if (q.going && near && fast <= 0.35 && tick - (q.movedAt ?? -1e9) >= secs(W.stop) && Math.abs(off) < W.level) { q.going = false; q.v = 0; say(sim, a, 'one step more', { x: a.x, y: a.y }); phase(sim, a, 'follow'); return; }
  if (!goes) { if (!q.going || Math.abs(off) < 0.6) q.v = 0; if (q.ph !== 'follow') phase(sim, a, 'follow'); return; }
  q.going = true; if (q.ph !== 'follow') phase(sim, a, 'follow'); if (q.v > 0 && dist(a, q.sx, q.sy) > 0.8 && !stuck(sim, a) && tick - (q.legAt ?? -1e9) < secs(2)) return; q.legAt = tick;
  const at = placeAt(sim, a, th + Math.sign(off || 1) * Math.min(Math.abs(off), 5) / d, W.over); if (at) go(q, at[0], at[1], Math.min(W.fast, Math.max(h.slow, fast * 1.35) + Math.max(0, Math.abs(off) - W.lag) * 0.5)); else q.v = 0;
}
// ---- ONE THAT TAKES SOMETHING FOR NO REASON (MIND.takes) ---- a glove on the fence, for which it leaps, or on the ground; and off it goes with it, and is not seen again that night
function goesFor(sim, a, q, h) {
  const T = q.takes, F = sim.world.fence, B = sim.minds.base; q.takes = null; if (!T) return false;
  if (T.piece) { const p = F && F.pieces.get(T.piece); if (!p || p.gap) return false; const x = (p.ax + p.bx) / 2, y = (p.ay + p.by) / 2, l = Math.hypot(p.bx - p.ax, p.by - p.ay); let nx = -(p.by - p.ay) / l, ny = (p.bx - p.ax) / l; if (nx * (x - B.x) + ny * (y - B.y) < 0) { nx = -nx; ny = -ny; } const r = p.w + a.bodyS + a.bodyR + 0.14, sx = T.x + nx * r, sy = T.y + ny * r; if (!sim.world.canWalk(sx, sy, a) || !canGet(sim, a, sx, sy) || minded(sim, a, sx, sy)) return false; q.piece = p.id; q.px = T.x; q.py = T.y; q.nx = nx; q.ny = ny; q.tries = 0; q.taking = true; go(q, sx, sy, h.slow); phase(sim, a, 'at', 120); /* (it may hang on the other side of the ring) */ say(sim, a, 'wants it', { x: T.x, y: T.y }); return true; }
  const th = Math.atan2(a.y - T.y, a.x - T.x); for (let k = 0; k < 9; k++) { const t = th + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.4, sx = T.x + Math.cos(t) * a.len * 0.42, sy = T.y + Math.sin(t) * a.len * 0.42; if (!free(sim, a, sx, sy) || !canGet(sim, a, sx, sy) || minded(sim, a, sx, sy)) continue; if (ringOf(sim) && seenWay(sim, a, [T.x, T.y])) return false; q.tx = T.x; q.ty = T.y; q.taking = true; go(q, sx, sy, h.slow); phase(sim, a, 'snatch', 45); q.sniffs = false; say(sim, a, 'wants it', { x: T.x, y: T.y }); return true; } return false;
}
function snatching(sim, a, q, h) { const due = q.until && sim.tick >= q.until; if (q.turns) { q.v = 0; if (turned(sim, a, q.turns[0], q.turns[1]) || due) trotsOff(sim, a, q); return; } if (q.sniffs) { q.v = 0; if (due) offWith(sim, a, q); return; } if (dist(a, q.sx, q.sy) < 0.5 || stuck(sim, a) || due) { if (dist(a, q.tx, q.ty) > a.len * 0.42 + 1.2) { q.taking = false; stand0(sim, a, q); return; } q.v = 0; q.sniffs = true; look(q, q.tx, q.ty); phase(sim, a, 'snatch', MIND.takes.sniff); } }
function offWith(sim, a, q) { const g = q.piece ? [a.x + q.nx * 9, a.y + q.ny * 9] : null; q.taking = false; q.piece = null; say(sim, a, 'takes', { x: a.x, y: a.y }); /* (from the fence it turns on the spot first: on the move its head would come round through the wood) */ if (g) { q.turns = g; q.v = 0; look(q, g[0], g[1]); phase(sim, a, 'snatch', 5); } else trotsOff(sim, a, q); }
function trotsOff(sim, a, q) { q.turns = null; homeward(sim, a); if (a.mi) q.fast = MIND.takes.trot; }

// ---- LOOKING FOR THE WAY IN (MIND.scout) ---- small ones of a pack, where there is a fence: what one of them has not stood before or been called to it does not know of
const blindOf = (sim, a, q) => q.siege && q.bold && !q.knows && a.m <= 1000 && ringOf(sim) !== null;
// (is it still open there?) m: { x, y, th, r }: outside it, which way from the lab, how far out the fence is
const opens = (sim, m) => { const B = sim.minds.base, F = sim.world.fence; return F === null || !F.crosses(B.x + Math.cos(m.th) * (m.r + 1.5), B.y + Math.sin(m.th) * (m.r + 1.5), B.x, B.y); };
// (does it stand before an opening it could go in by: its middle, or null)
function opening(sim, a) {
  const B = sim.minds.base, R = ringOf(sim); if (!R) return null; const th = Math.atan2(a.y - B.y, a.x - B.x), d = dist(a, B.x, B.y); if (d > R[wayAt(th)] + MIND.scout.sees || between2(sim, a)) return null; const at = (t) => ({ th: t, r: R[wayAt(t)] }); if (!opens(sim, at(th)) || !wayIn(sim, a)) return null;
  const edge = (s) => { let t = 0; while (t < 0.5 && opens(sim, at(th + s * (t + 0.02)))) t += 0.02; return t; }, mid = th + (edge(1) - edge(-1)) / 2, m = at(mid); m.x = B.x + Math.cos(mid) * (m.r + 1.5); m.y = B.y + Math.sin(mid) * (m.r + 1.5); return m;
}
// (somebody behind the fence, and it has not had its head in yet: it goes by the rules of the opening, whoever stands there)
const behind = (sim, a, q, p) => { if (!q.siege || !q.bold || q.inside >= 0 || q.peeks > 0 || a.m > 1000) return false; const R = ringOf(sim), B = sim.minds.base; return R !== null && Math.hypot(p[0] - B.x, p[1] - B.y) < R[wayAt(Math.atan2(p[1] - B.y, p[0] - B.x))] - 0.2 && dist(a, B.x, B.y) > R[wayAt(Math.atan2(a.y - B.y, a.x - B.x))] - a.len * 0.7; };
const stand0 = (sim, a, q) => { q.v = 0; q.piece = null; look(q, sim.minds.base.x, sim.minds.base.y); phase(sim, a, 'look', 0.5); };
// (it has found one: it calls, always the same call, and the others come to it, each in its own time)
function finds(sim, a, q, m) {
  q.knows = m; q.peeks = 0; q.piece = null; if (q.inside >= 0 || dist(a, sim.minds.base.x, sim.minds.base.y) < m.r - 0.5) { q.peeks = 1; return stand0(sim, a, q); } say(sim, a, 'found', { x: m.x, y: m.y, quiet: !!q.quiet }); for (const b of sim.minds.mine) if (b !== a && b.k === a.k && b.mi && b.mi.siege && !b.mi.knows) { b.mi.hears = m; b.mi.hearAt = sim.tick + secs(from(MIND.scout.hear, b, 74)); } noses(sim, a, q, HUNT[a.k]);
}
const before = (sim, a, m, out) => { const B = sim.minds.base, r = m.r - a.len * 0.08 + out; return [B.x + Math.cos(m.th) * r, B.y + Math.sin(m.th) * r]; };
function noses(sim, a, q, h) { const P = MIND.scout.peek, at = before(sim, a, q.knows, P.back); q.left = Math.round(from(P.times, a, 75)); q.out = true; go(q, at[0], at[1], h.slow); phase(sim, a, 'nose', 40); }
// (somebody in there by the opening with his face to it: with the torch or without, it is never a throw of the dice)
const faces = (sim, a, q) => { const M = sim.minds, m = q.knows, o = before(sim, a, m, 0); if (M.down || dist(a, o[0], o[1]) > 4.3) return null; const b = nearest(M, a.x, a.y, (p) => !safe(M, p) && Math.hypot(p[0] - m.x, p[1] - m.y) < MIND.scout.shy.at && Math.abs(wrap(Math.atan2(a.y - p[1], a.x - p[0]) - p[4])) < 0.9); return b && b.d < MIND.scout.shy.at + a.len / 2 ? b : null; };
// (head in, look, and out again, so many times; then in. Somebody in there who faces it: it turns and runs, every time)
function peeking(sim, a, q, h) {
  const M = sim.minds, P = MIND.scout.peek, Y = MIND.scout.shy, B = M.base, tick = sim.tick, due = q.until && tick >= q.until, to = (out) => before(sim, a, q.knows, out);
  // (it turns where it stands, and then it runs: at a run it would come round in a bow through the yard)
  if (q.flees) { const g = q.flees; q.v = 0; look(q, g[0], g[1]); if (turned(sim, a, g[0], g[1]) || Math.abs(wrap(Math.atan2(g[1] - a.y, g[0] - a.x) - a.h)) < 0.5 || tick - q.fledAt > secs(4)) { q.flees = null; if (q.fled && q.shies >= MIND.scout.shy.most) { homeward(sim, a); return; } go(q, g[0], g[1], h.dash * 0.85); phase(sim, a, 'off', 9); } return; }
  const b = faces(sim, a, q); if (b && !(q.faced > 0)) q.faced = tick; if (b) look(q, b.p[0], b.p[1]); else if (q.ph !== 'in') q.faced = 0;          // (eye to eye, for a moment: then it hisses, and is gone)
  if (b && tick - q.faced < secs(Y.eyes)) { if (q.ph !== 'nose') { q.v = 0; if (q.ph === 'in') phase(sim, a, 'peek', 2); return; } }
  else if (b) { q.faced = 0; call(sim, a, CALL_WARNING); say(sim, a, 'shied', { who: b.i }); q.peeks = 0; for (const o of M.mine) if (o !== a && o.mi && o.mi.siege && o.mi.knows === q.knows && !(o.mi.peeks > 0)) o.mi.scared = Math.max(o.mi.scared, tick + secs(8)); q.shies = (q.shies || 0) + 1; const last = q.shies >= Y.most; if (last) q.fled = true; const th = q.knows.th + q.side * 0.5, r = q.knows.r + 16, x = B.x + Math.cos(th) * r, y = B.y + Math.sin(th) * r, g = sim.world.canWalk(x, y, a) ? [x, y] : away(sim, a, b.p[0], b.p[1], 16); q.scared = tick + secs(from(Y.secs, a, 76)); if (g) { q.flees = g; q.fledAt = tick; q.v = 0; look(q, g[0], g[1]); phase(sim, a, 'peek', 5); } else stand0(sim, a, q); return; }
  if (q.ph === 'nose') { if (dist(a, q.sx, q.sy) > 0.45 && !stuck(sim, a) && !due) return; if (dist(a, q.sx, q.sy) > 4) { q.peeks = 0; stand0(sim, a, q); return; } q.v = 0; look(q, B.x, B.y); phase(sim, a, 'peek', from(P.secs, a, 77) * (q.out ? 0.6 : 1)); if (!q.out) say(sim, a, 'peeks', { x: q.knows.x, y: q.knows.y }); return; }
  q.v = 0; if (!due) return; if (!q.out && --q.left <= 0) { q.peeks = 1; const w = wayIn(sim, a); if (!w) return stand0(sim, a, q); go(q, w[0], w[1], h.sneak * 1.6); phase(sim, a, 'in', 70); say(sim, a, 'way in'); return; }
  q.out = !q.out; const at = to(q.out ? P.back : 0); go(q, at[0], at[1], q.out ? h.slow : h.sneak); phase(sim, a, 'nose', 8);
}
// (round by the side, close along the wood, a push at it every few steps; and the one out front, which keeps to where somebody can see it)
function scouts(sim, a, q, h) {
  const M = sim.minds, B = M.base, C = MIND.scout, th = Math.atan2(a.y - B.y, a.x - B.x), d = Math.max(14, dist(a, B.x, B.y));
  if (q.front) { if (q.lapped || sim.tick - (q.edgeAt ?? sim.tick) > secs(C.front.after)) return false; const b = nearest(M, a.x, a.y), want = b ? wrap(Math.atan2(b.p[1] - B.y, b.p[0] - B.x) - th) : 0, far = Math.abs(want) > 0.35 && Math.abs(want) < 2, t = th + (far ? Math.sign(want) * Math.min(Math.abs(want), 9 / d) : 0), at = far || d > ringOf(sim)[wayAt(th)] + C.front.over[1] + a.len ? placeAt(sim, a, t, from(C.front.over, a, 78)) : null; if (at && dist(a, at[0], at[1]) > 1.5) { q.leg = 12; q.legX = a.x; q.legY = a.y; q.quick = false; go(q, at[0], at[1], h.slow); phase(sim, a, 'circle'); q.at = sim.tick; return true; } q.v = 0; phase(sim, a, 'look', from(C.front.look, a, 79)); return true; }
  if (q.lapped) return false;
  if (q.ph === 'circle' || q.ph === 'look') { const P = nearWood(sim, a); if (P && P.d < 3.2 + a.bodyS + a.bodyR && q.pressAt !== q.legX) { q.pressAt = q.legX; q.v = 0; look(q, P.x, P.y); phase(sim, a, 'press', from(C.press, a, 80)); say(sim, a, 'press', { piece: P.id, x: P.x, y: P.y }); return true; } }
  if (q.lapTh !== undefined) q.lap = (q.lap || 0) + Math.max(0, wrap(th - q.lapTh) * q.side); q.lapTh = th; if (q.lap > 2 * Math.PI * (q.share || 1)) { q.lapped = true; for (const b of M.mine) if (b.mi && b.mi.front && b.mi.siege && !M.mine.some((c) => c.mi && c.mi.siege && !c.mi.front && !c.mi.lapped && c.mi.ph !== 'leave')) b.mi.lapped = true; say(sim, a, 'been round'); return false; }
  const step = from(C.legs, a, 81); for (let j = 0; j < 8; j++) { const at = placeAt(sim, a, th + q.side * step * (1 + j * 0.5) / d, from(C.over, a, 82)); if (at) { q.leg = step * (1.7 + j); q.legX = a.x; q.legY = a.y; q.quick = true; go(q, at[0], at[1], h.slow); phase(sim, a, 'circle'); q.at = sim.tick; return true; } } return false;
}
function nearWood(sim, a) { let b = null; for (const p of sim.world.fence.pieces.values()) { if (!stretch(p)) continue; const ex = p.bx - p.ax, ey = p.by - p.ay, k = Math.max(0, Math.min(1, ((a.x - p.ax) * ex + (a.y - p.ay) * ey) / (ex * ex + ey * ey || 1))), x = p.ax + ex * k, y = p.ay + ey * k, d = dist(a, x, y); if (!b || d < b.d) b = { id: p.id, x, y, d }; } return b; }
function siege(sim, a, q, h) {
  const M = sim.minds, B = M.base, Z = MIND.siege, L = MIND.lean, tick = sim.tick, due = q.until && tick >= q.until, ph = q.ph, big = a.m > 1000, bodies = a.bodyS + a.bodyR; if (!B || !M.scare || M.scare === 'friendly') return homeward(sim, a);
  // (someone out here with them: the fence does not matter then. And inside with them, once they are in)
  // (at the wood, or on its way there, only for somebody right beside it)
  if (q.follow && ph !== 'come' && ph !== 'edge' && !(ph === 'off' && !due && dist(a, q.sx, q.sy) > 1.2)) return following(sim, a, q, h);
  if (ph === 'snatch') return snatching(sim, a, q, h); if (q.takes && ph === 'look' && tick > q.scared && tick - (q.edgeAt ?? tick) > q.takesAfter && goesFor(sim, a, q, h)) return;
  if (q.knows && !opens(sim, q.knows)) { q.knows = null; q.peeks = 0; q.lap = 0; q.lapped = false; if (ph === 'nose' || ph === 'peek') { stand0(sim, a, q); return; } }          // (mended, or the gate is shut: it has to look for another)
  const blind = blindOf(sim, a, q); if (blind && tick > q.scared && tick > (q.gaveTill ?? 0) && ph !== 'leap' && ph !== 'test' && ph !== 'come' && ph !== 'leave') { const m = opening(sim, a); if (m) { finds(sim, a, q, m); return; } }
  if (q.hears && tick >= q.hearAt) { if (!q.knows && opens(sim, q.hears)) { q.knows = q.hears; q.peeks = 0; } q.hears = null; if (q.knows && ['circle', 'look', 'press', 'edge', 'off'].includes(ph) && tick > q.scared) { stand0(sim, a, q); return; } }
  if (ph === 'nose' || ph === 'peek' || (ph === 'in' && q.knows && q.inside < 0 && a.m <= 1000 && dist(a, B.x, B.y) > q.knows.r + 0.3 && faces(sim, a, q))) return peeking(sim, a, q, h);
  if (q.bold && tick > q.scared && ph !== 'leap') { const p0 = prey(sim, a, h, 0.8), p = p0 && ((blind && seenWay(sim, a, p0.p)) || behind(sim, a, q, p0.p)) ? null : p0, at = ph === 'come' || ph === 'eat' || ph === 'test' || ph === 'lean' || ph === 'over'; if (p && (!at || p.d < a.len / 2 + MIND.stalk.beside)) { if (q.who !== p.i || tick - q.last > secs(60)) q.first = tick; q.last = tick; q.who = p.i; q.leg = 0; q.v = 0; look(q, p.p[0], p.p[1]); phase(sim, a, 'stop', from(h.stop, a, 7)); say(sim, a, 'sees', { who: p.i }); return; } }
  if (minded(sim, a, a.x, a.y, -0.3) && ph !== 'off') { const t = minded(sim, a, a.x, a.y, -0.3), g = away(sim, a, t.x, t.y, t.r); say(sim, a, 'lit', { by: t.id }); if (g) { go(q, g[0], g[1], h.slow * 1.8); q.piece = null; phase(sim, a, 'off', 8); return; } }
  if (tick > q.shy) { const g = faced(sim, a); if (g) { q.shy = tick + secs(MIND.guard.off); say(sim, a, 'faced', { by: g.id }); const w = away(sim, a, g.x, g.y, MIND.guard.near + 6); if (w) { go(q, w[0], w[1], h.slow * 1.8); q.piece = null; phase(sim, a, 'off', 9); return; } } }
  const face = () => { const b = nearest(M, a.x, a.y); if (b && b.d < 40) look(q, b.p[0], b.p[1]); else look(q, B.x, B.y); }, stand = (s) => { q.v = 0; face(); phase(sim, a, 'look', s); };
  switch (ph) {
    case 'come': { if (!q.moved && tick - q.at > secs(40) && dist(a, B.x, B.y) > Math.max(Z.from[1], q.d0) && !M.people.some((p) => p && dist(a, p[0], p[1]) < 60)) { q.moved = true; const at = comesFrom(sim, a, q.th, []); if (at) { put(sim, a, at[0], at[1], Math.atan2(B.y - at[1], B.x - at[0])); q.goal = null; phase(sim, a, 'look', 0.5); phase(sim, a, 'come'); return; } } /* (the way from where it lives leads off round half the island: it comes out of the trees like those from far off) */ const at = q.goal || (q.goal = placeAt(sim, a, q.th, Z.edge)); if (!at) { q.th += 0.4 * q.side; q.goal = null; if (tick - q.at > secs(20)) homeward(sim, a); return; } const d = dist(a, at[0], at[1]); go(q, at[0], at[1], d > 40 ? (big ? h.slow * 1.6 : Z.trot) : h.slow); if (d < 2.5 || stuck(sim, a) || tick - q.at > secs(big ? 150 : 110)) { q.v = 0; q.goal = null; face(); phase(sim, a, 'edge', 4 + 4 * own(a, q.k++, 24)); q.edgeAt ??= tick; say(sim, a, 'edge'); if (!M.mine.some((b) => b !== a && b.mi && b.mi.rung > tick - secs(25)) && !q.quiet && !q.follow) { q.rung = tick; call(sim, a, CALL_GROUND); } } return; }
    case 'edge': face(); q.v = 0; if (due) round1(sim, a, q, h); return;
    case 'circle': { const s = q.quick ? h.slow : big ? h.sneak : nearest(M, a.x, a.y)?.d < 26 ? h.sneak : h.slow; q.v = s; const far = Math.hypot(a.x - q.legX, a.y - q.legY); if (dist(a, q.sx, q.sy) < 1 || far > q.leg || stuck(sim, a) || tick - q.at > secs(30)) { if (blindOf(sim, a, q) && !q.lapped && !q.front) round1(sim, a, q, h); else stand(from(big ? h.stop : Z.look, a, 25)); } return; }
    case 'press': q.v = 0; if (due) round1(sim, a, q, h); return;
    case 'look': { q.v = 0; if (q.nod !== q.at) { q.nod = q.at; face(); if (q.front && own(a, q.k++, 73) < 0.4) { const o = M.mine.find((b) => b !== a && b.mi && b.mi.siege && b.mi.ph !== 'leave'); if (o) look(q, o.x, o.y); } } /* (the one out front: now and then it looks where one of the others is) */ if (!due) return; if (tick < q.scared) { stand(3 + 3 * own(a, q.k++, 38)); return; } if (q.bold && tick > q.shy) { if (sim.lures !== null && fetches(sim, a, q)) return; if (q.hole && !q.in2 && !q.done2 && draws(sim, a) && steps(sim, a, q, h, -1)) { say(sim, a, 'way in'); return; } if (q.knows && !(q.peeks > 0) && !M.mine.some((b) => b !== a && b.mi && (b.mi.ph === 'nose' || b.mi.ph === 'peek'))) { noses(sim, a, q, h); return; } if (q.knows && !(q.peeks > 0)) { stand(from(Z.look, a, 25)); return; }
      const wall = between2(sim, a), w = blind ? null : wayIn(sim, a); if (w && !(big && q.headed)) { go(q, w[0], w[1], wall ? h.slow : h.sneak); phase(sim, a, 'in', 70); say(sim, a, 'way in'); return; } if (!w && ringOf(sim) && (!blind || q.lapped || (q.front && tick - q.edgeAt > secs(MIND.scout.front.after))) && tick - M.testAt > secs(from(Z.test, a, 26)) && !M.mine.some((b) => b !== a && b.mi && ['at', 'test', 'leap', 'over', 'lean'].includes(b.mi.ph)) && !q.been && (q.broke || 0) < L.most && tryAt(sim, a, q, h)) return; } round1(sim, a, q, h); return; }
    case 'fetch': case 'eat': feeding(sim, a, q, h); if (a.mi === q && !q.meat && q.ph !== 'leave') stand(2); return;
    // (up to the fence, square to it)
    case 'at': { const P = piece(sim, q); if (!P) { stand(2); return; } if (dist(a, q.sx, q.sy) < 0.35 || (due && dist(a, q.sx, q.sy) < 1.2)) { q.v = 0; look(q, a.x + q.nx * -9, a.y + q.ny * -9); if (askew(a, q) > 0.25) { if (due && tick > q.until + secs(12)) { M.testAt = tick; q.piece = null; stand(2); } return; } if (big) phase(sim, a, 'over', from(L.over, a, 27)); else if (q.taking) { phase(sim, a, 'leap', Z.leap); say(sim, a, 'leap', { piece: q.piece, takes: true }); } else { phase(sim, a, 'test', Z.claw); say(sim, a, 'claw', { piece: P.id, x: P.x, y: P.y }); } } else if (due) { M.testAt = tick; q.piece = null; q.taking = false; stand(2); } return; }
    // (its wood has given way under its claws: it steps back, looks, and goes in by the gap)
    case 'test': q.v = 0; if (!piece(sim, q)) { say(sim, a, 'through'); q.piece = null; stand(2); q.gaveTill = tick + secs(2); /* (it steps back and looks at what gave, before it is a way in) */ return; } if (due) { if (++q.tries >= Z.tries || own(a, q.k++, 28) < 0.45) { phase(sim, a, 'leap', Z.leap); say(sim, a, 'leap', { piece: q.piece }); } else { phase(sim, a, 'test', Z.claw); q.at = tick; say(sim, a, 'claw', { piece: q.piece, x: piece(sim, q)?.x, y: piece(sim, q)?.y }); } } return;
    case 'leap': q.v = 0; if (due && q.taking) offWith(sim, a, q); else if (due) stepOff(sim, a, q, h, 4.5); return;
    case 'over': q.v = 0; { const b = nearest(M, a.x, a.y); if (b && b.d < 45) look(q, b.p[0], b.p[1]); else look(q, B.x, B.y); } if (due) { q.tries = 0; phase(sim, a, 'lean', L.secs); say(sim, a, 'lean', { piece: q.piece, begins: true }); } return;
    case 'lean': q.v = 0; { const P = piece(sim, q); if (!P) { say(sim, a, 'through'); q.hole = { x: q.px, y: q.py, nx: q.nx, ny: q.ny }; q.broke = (q.broke || 0) + 1; q.piece = null; stand(2.5); return; } if (q.pause) { if (due) { q.pause = false; phase(sim, a, 'lean', L.secs); q.at = tick; say(sim, a, 'lean', { piece: P.id, begins: true }); } return; } if (due) { q.tries++; say(sim, a, 'leant', { piece: P.id, times: q.tries, x: P.x, y: P.y }); if (q.tries >= 4) stepOff(sim, a, q, h, 6); else { q.pause = true; q.until = tick + secs(from(L.rest, a, 29)); } } } return;
    case 'off': if (due || dist(a, q.sx, q.sy) < 1.2 || stuck(sim, a)) stand(from(Z.look, a, 25)); return;
    // (in by the gap: round the lab, close by, looking and smelling; and out again)
    case 'in': if (dist(a, q.sx, q.sy) < 1.4 || due || stuck(sim, a)) { q.inside = tick; if (big && B.cut !== undefined && !q.headed) { const r = B.r + bodies + 0.4, x = B.x + Math.cos(B.cut) * r, y = B.y + Math.sin(B.cut) * r; if (sim.world.canWalk(x, y, a) && canGet(sim, a, x, y)) { q.headed = true; go(q, x, y, h.sneak); phase(sim, a, 'head', 60); return; } } phase(sim, a, 'prowl', 14); q.leg = 0; } return;
    case 'head': if (q.v > 0) { if (dist(a, q.sx, q.sy) < 1 || stuck(sim, a) || due) { q.v = 0; look(q, B.x, B.y); q.until = tick + secs(from(L.head, a, 30)); q.at = tick; say(sim, a, 'head in'); call(sim, a, CALL_GROUND); } } else if (due) round1(sim, a, q, h); return;
    default: {          // prowl
      if (q.v > 0 && dist(a, q.sx, q.sy) > 0.9 && !stuck(sim, a) && !due) return; if (q.v > 0) { q.v = 0; face(); phase(sim, a, 'prowl', from(Z.look, a, 31)); return; } if (!due) return;
      if (sim.lures !== null && fetches(sim, a, q)) return; if (tick - q.inside > secs(110) || !wayIn(sim, a)) { round1(sim, a, q, h); return; } const th = Math.atan2(a.y - B.y, a.x - B.x) + q.side * (3 + 5 * own(a, q.k++, 32)) / B.r, r = B.r + bodies + 0.8 + 1.6 * own(a, q.k++, 33), x = B.x + Math.cos(th) * r, y = B.y + Math.sin(th) * r; if (sim.world.canWalk(x, y, a) && canGet(sim, a, x, y) && !minded(sim, a, x, y)) { go(q, x, y, h.sneak * 1.3); phase(sim, a, 'prowl', 12); } else { q.side = -q.side; q.until = tick + 2; }
    }
  }
}
// A BIG ONE'S OWN HOLE: the piece it has pushed over is narrower than its body, but its body goes over the wall and only its legs through. It steps in by it, straight, and out by it again
// (dir -1: in, 1: out. False: something stands there again, or there is no room behind it)
const holeAt = (a, q, side) => { const r = a.bodyS + a.bodyR + 0.35; return [q.hole.x + q.hole.nx * r * side, q.hole.y + q.hole.ny * r * side]; };
// (held between a trunk and the wall, with no way to turn or go: after two tries it shoulders round all the same)
function turned(sim, a, x, y) { const d = wrap(Math.atan2(y - a.y, x - a.x) - a.h), t = a.turn * Math.max(1, sim.tick - a.last) * TICK; a.h = wrap(a.h + Math.max(-t, Math.min(t, d))); return Math.abs(d) < 0.1; }
function steps(sim, a, q, h, dir) {
  const F = sim.world.fence, [x0, y0] = holeAt(a, q, -dir), [x1, y1] = holeAt(a, q, dir), th = Math.atan2(y1 - y0, x1 - x0); if (F !== null && (F.crosses(x0, y0, x1, y1) || F.hits(x1, y1, th, a.bodyS, a.bodyR) > 0)) return false; if (!sim.world.canWalk(x1, y1, a) || (dir < 0 && !free(sim, a, x1, y1))) return false;          // (out again it stood there before)
  q.step = { dir, x: x1, y: y1, th, on: false, slides: (q.held || 0) > 2, at: sim.tick }; go(q, x0, y0, h.slow); phase(sim, a, q.ph === 'leave' ? 'leave' : 'in', 70); return true;
}
function stepping(sim, a, q, h) {
  const p = q.step; if (!p.on) { if (dist(a, q.sx, q.sy) < 0.6 || (stuck(sim, a) && dist(a, q.sx, q.sy) < 1.6)) { q.v = 0; look(q, p.x, p.y); if (Math.abs(wrap(p.th - a.h)) < 0.12) { p.on = true; p.at = sim.tick; } } else if (stuck(sim, a) && !p.slides) { q.step = null; q.held = (q.held || 0) + 1; if (p.dir < 0) q.done2 = true; q.mvAt = sim.tick; if (q.ph !== 'leave') { q.v = 0; phase(sim, a, 'look', 2); } return; } }
  if (sim.tick - p.at > secs(45)) { q.step = null; q.held = 3; if (p.dir < 0) q.done2 = true; if (q.ph !== 'leave') phase(sim, a, 'look', 2); return; }
  if (p.on && (a.x - p.x) * Math.cos(p.th) + (a.y - p.y) * Math.sin(p.th) >= -0.05) { q.step = null; q.in2 = p.dir < 0; q.been = true; if (p.dir > 0) q.done2 = true; a.route = null; q.way = null; q.v = 0; q.leg = 0; if (q.ph === 'leave') { q.legAt = -1e9; return; } if (q.in2) { q.inside = sim.tick; q.sx = a.x; q.sy = a.y; phase(sim, a, 'in', 1); } else phase(sim, a, 'look', 2); }
}
// (what it steps through for: any of you who is at home, or an animal of yours in there)
function draws(sim, a) { const M = sim.minds, B = M.base, far = (B && ringOf(sim) ? Math.max(...ringOf(sim)) : 0) + 1, in_ = (x, y) => Math.hypot(x - B.x, y - B.y) < far; return M.people.some((p) => p && in_(p[0], p[1])) || (sim.folk !== null && sim.folk.mine.some((b) => b.alive && b.tm.tame && in_(b.x, b.y))); }
// (on round the fence, each its own way about, and not on the heels of another)
function round1(sim, a, q, h) {
  if (q.in2 && steps(sim, a, q, h, 1)) return; if (blindOf(sim, a, q) && scouts(sim, a, q, h)) return;
  const M = sim.minds, B = M.base, Z = MIND.siege, big = a.m > 1000; let th = Math.atan2(a.y - B.y, a.x - B.x); const step = from(big ? h.legs : Z.walk, a, 34);
  if (M.mine.some((b) => { if (b === a || !b.mi || !b.mi.siege) return false; const o = wrap(Math.atan2(b.y - B.y, b.x - B.x) - th) * q.side; return o > 0 && o * dist(a, B.x, B.y) < Z.hold + step; }) && own(a, q.k++, 35) < 0.8) q.side = -q.side; else if (sim.lures !== null) { const c = smelt(sim), o = c ? wrap(Math.atan2(c.y - B.y, c.x - B.x) - th) : 0; if (Math.abs(o) > 0.3 && own(a, q.k++, 39) < MIND.meat.round) q.side = Math.sign(o); }          // (by the side its nose says)
  for (let j = 0; j < 8; j++) { const r = Math.max(14, dist(a, B.x, B.y)), t = th + q.side * step * (1 + j * 0.5) / r, over = q.bold ? h.gap + (big ? 0 : 3.5 * own(a, q.k, 36)) : 14 + 3 * own(a, q.k, 36), at = placeAt(sim, a, t, over); if (at) { q.leg = step * 1.7; q.legX = a.x; q.legY = a.y; q.quick = own(a, q.k++, 37) < 0.35; go(q, at[0], at[1], h.slow); phase(sim, a, 'circle'); q.at = sim.tick; return; } if (j === 3) q.side = -q.side; }
  q.v = 0; look(q, B.x, B.y); phase(sim, a, 'look', from(Z.look, a, 25));
}
// (the piece it is at: its middle; null once it is down)
const piece = (sim, q) => { const F = sim.world.fence, p = F && F.pieces.get(q.piece); return p && !p.gap ? { id: p.id, x: (p.ax + p.bx) / 2, y: (p.ay + p.by) / 2, w: p.w, p } : null; };
// (a piece's own name: an open gate's posts and leaves are told as f1.4a, f1.4b, f1.4l, f1.4m)
const whole = (id) => id.replace(/[ablm]$/, '');
function tryAt(sim, a, q, h) {
  const F = sim.world.fence, B = sim.minds.base, S = smelt(sim), near = (x, y) => (S ? MIND.meat.pull * Math.max(0, 1 - Math.hypot(x - S.x, y - S.y) / 20) : 0), L = []; for (const p of F.pieces.values()) { if (!stretch(p)) continue; const l = Math.hypot(p.bx - p.ax, p.by - p.ay); if (l < 0.8) continue; const x = (p.ax + p.bx) / 2, y = (p.ay + p.by) / 2, d = dist(a, x, y); if (d < 14 + a.len / 2 && Math.hypot(x - B.x, y - B.y) < 80) L.push([d - MIND.siege.weak * (sim.minds.worn.get(whole(p.id)) || 0) - near(x, y), p, x, y, l]); }
  L.sort((m, n) => m[0] - n[0]); for (const [, p, x, y, l] of L.slice(0, 5)) { let nx = -(p.by - p.ay) / l, ny = (p.bx - p.ax) / l; if (nx * (a.x - x) + ny * (a.y - y) < 0) { nx = -nx; ny = -ny; } const r = p.w + a.bodyS + a.bodyR + 0.14, sx = x + nx * r, sy = y + ny * r; if (!sim.world.canWalk(sx, sy, a) || !canGet(sim, a, sx, sy) || minded(sim, a, sx, sy) || F.crosses(a.x, a.y, sx, sy)) continue; q.piece = p.id; q.px = x; q.py = y; q.nx = nx; q.ny = ny; q.tries = 0; q.pause = false; sim.minds.testAt = sim.tick; go(q, sx, sy, a.m > 1000 ? h.sneak : h.slow); phase(sim, a, 'at', 16); say(sim, a, 'tries', { piece: p.id, x, y }); return true; }
  return false;
}
function stepOff(sim, a, q, h, far) { sim.minds.testAt = sim.tick; const x = a.x + q.nx * far + q.ny * q.side * 2, y = a.y + q.ny * far - q.nx * q.side * 2; q.piece = null; if (sim.world.canWalk(x, y, a)) go(q, x, y, h.slow); else go(q, a.x, a.y, 0); phase(sim, a, 'off', 7); }

// ---- FOOD THAT SMELLS: A RACK OF MEAT, A BAIT ---- (behaviour.js weighs it as it does a body: how far off it is smelt, whether it is worth the walk and the danger, never through a closed fence. Here: the last steps of the way,
// right up to it, and the eating; and what one of a pack at the lab makes of it: it goes for food it can get at before all else, tries the wall nearest to food it cannot, and when it has eaten it goes home)
const pieces = (c) => (c.meat < Math.min(1, c.piece * 0.5) ? 0 : Math.ceil(c.meat / c.piece - 1e-6));
function smells(sim, m) { const L = sim.lures || (sim.lures = []); let c = L.find((q) => q.id === m.id); if (!c) L.push(c = { lure: true, id: m.id, x: 0, y: 0, r: 0.4, piece: 1, bank: 2, meat: 0, kg0: 0, lin: -1, k: 0, born: sim.tick, sick: false, len: 1, by: -1, open: true, n: 0, eater: null }); for (const k of ['x', 'y', 'r', 'piece']) if (m[k] !== undefined) c[k] = m[k]; if (m.s !== undefined) { c.meat = c.kg0 = m.s; c.n = pieces(c); } }
// (of a pack at the lab: what there is to smell there, the most of it)
const smelt = (sim) => { const B = sim.minds.base; let b = null; if (sim.lures !== null && B) for (const c of sim.lures) if (c.n > 0 && Math.hypot(c.x - B.x, c.y - B.y) < 80 && (!b || c.meat > b.meat)) b = c; return b; };
// (where it stands to eat: as near as it can come, on the side it comes from; null: no way there, no room, or a light over it)
function byMeat(sim, a, c) {
  if (minded(sim, a, c.x, c.y)) return null; const F = sim.world.fence, th0 = Math.atan2(a.y - c.y, a.x - c.x); for (let i = 0; i < 6; i++) for (let k = 0; k < 13; k++) { const th = th0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.25, r = c.r + a.bodyS + a.bodyR + 0.12 + i * 0.3, x = c.x + Math.cos(th) * r, y = c.y + Math.sin(th) * r; if (free(sim, a, x, y) && !(F !== null && F.hits(x, y, th + Math.PI, a.bodyS, a.bodyR) > 0) && canGet(sim, a, x, y) && !minded(sim, a, x, y)) return [x, y]; } return null;
}
const slowOf = (a) => (HUNT[a.k] ? HUNT[a.k].slow : a.walk);
// (a wild one that its own thinking has brought near it)
function toMeat(sim, a) {
  const c = a.food; if (c === null || c.lure !== true || c.n < 1 || (a.state !== TO_FOOD && a.state !== FEED) || dist(a, c.x, c.y) > MIND.meat.near + a.len) return false;
  const at = byMeat(sim, a, c); if (!at) { a.shunC = c; a.shunCT = sim.tick + TPD / 4; a.food = null; a.state = IDLE; a.thinkAt = sim.tick; return false; } const q = begin(sim, a, 'fetch', MIND.meat.secs); q.meat = c; q.ate = 0; go(q, at[0], at[1], slowOf(a)); say(sim, a, 'smells', { smell: c.id }); return true;
}
function fetches(sim, a, q) { let b = null, at = null; for (const c of sim.lures) if (c.n > 0 && !(blindOf(sim, a, q) && seenWay(sim, a, [c.x, c.y])) && dist(a, c.x, c.y) < 90 && (!b || dist(a, c.x, c.y) < dist(a, b.x, b.y))) { const p = byMeat(sim, a, c); if (p) { b = c; at = p; } } if (!b) return false; q.meat = b; q.ate ||= 0; q.piece = null; go(q, at[0], at[1], slowOf(a)); phase(sim, a, 'fetch', MIND.meat.secs); say(sim, a, 'smells', { smell: b.id }); return true; }
function feeding(sim, a, q, h) {
  const M = sim.minds, c = q.meat, tick = sim.tick, due = q.until && tick >= q.until, near = c.r + a.bodyS + a.bodyR + 1.6, over = (shun) => { q.meat = null; if (shun) { a.shunC = c; a.shunCT = tick + TPD / 4; } if (q.siege) { if (q.ate >= MIND.meat.fill * a.m) homeward(sim, a); } else done(sim, a, shun ? 5 : 20); };
  if (c.n < 1) return over(false); if (!q.siege) { const b = nearest(M, a.x, a.y); if (h && b && !safe(M, b.p) && b.d < roomOf(M, h) * 0.8 + a.len / 2) { q.meat = null; done(sim, a); return; } }          // (somebody comes: what it makes of him goes by the rules above)
  if (q.ph === 'fetch') { const by = dist(a, c.x, c.y) < near; if (dist(a, q.sx, q.sy) > 0.4 && !(by && stuck(sim, a))) { if (due || stuck(sim, a)) over(true); return; } q.v = 0; look(q, c.x, c.y); if (Math.abs(wrap(Math.atan2(c.y - a.y, c.x - a.x) - a.h)) < 0.35 || due) { phase(sim, a, 'eat', MIND.meat.most); say(sim, a, 'feeds', { smell: c.id }); } return; }
  // (one of a pack was called away from its own night: it eats its fill of this, and its own hunger is as it was)
  const was = c.meat; q.v = 0; c.eater = a; if (q.siege) c.meat = Math.max(0, c.meat - MIND.meat.bite * TICK * Math.min(1, a.m / 50)); else mouthful(sim, a, c, TICK); q.ate += was - c.meat; if (due || c.meat >= was || (q.siege ? q.ate >= MIND.meat.fill * a.m : a.energy >= a.eMax * 0.985)) over(false);
}

// ---- SHUT IN: A WILD ONE THAT IS INSIDE WHEN THE RING CLOSES ---- (plant eaters and hunters alike, none that is tame or being fed. It wants out, and nothing of anybody: it goes along the wall, stops, looks out, goes on, calls,
// keeps away from people, goes hungry no further than it was; and by the first gate that is open, wide enough for it, or a piece that is down, it walks out on its own feet, a good way past the ring, and is let be. It is never put
// anywhere, and never hunts, warns or shoves for it. A hunter hungry for somebody it can get at goes by its own rules first)
// is it? on ground round the lab that is joined to no other, inside the ring (looked at now and then, and again when the fence has changed)
// (yours, or at food just now, or one that watches its egg, or a dart in it: not that one. Only to have looked at food once does not count)
const fed = (a) => { const m = a.tm; return m !== null && !!(m.tame || m.on || m.mum || m.slp > 0 || m.dz > 0); };
function penned(sim, a) {
  const M = sim.minds, B = M.base, F = sim.world.fence; if (B === null || F === null || F.size === 0 || fed(a) || SPECIES[a.k].flies || SPECIES[a.k].sea) return false; const d = dist(a, B.x, B.y); if (d > SPAN - 3) return false;
  const R = ringOf(sim); if (R === null || d > R[wayAt(Math.atan2(a.y - B.y, a.x - B.x))]) return false; const G = groundOf(sim, a), was = M.pens.get(a.id); if (was !== undefined && was.n === M.sigN && sim.tick - was.t < secs(2)) return was.v; const g = G.of(a.x, a.y), v = g === 0 ? !!was?.v : g !== G.out; M.pens.set(a.id, { t: sim.tick, n: M.sigN, v }); return v;
}
const hungers = (sim, a) => { const h = HUNT[a.k]; return !!(h.spring && wants(sim, a) && prey(sim, a, h)); };
function shut(sim, a) { const q = begin(sim, a, 'shut', 1 + 2 * own(a, sim.tick, 41)); q.shut = true; q.e0 = HUNT[a.k] ? a.energy : Math.min(a.energy, MIND.shut.food * a.eMax); q.w0 = Math.max(0.4, a.water); q.calls = sim.tick + secs(8 + 20 * own(a, sim.tick, 42)); outward(sim, a, q); say(sim, a, 'shut in'); return q; }
const outward = (sim, a, q) => { const B = sim.minds.base, d = dist(a, B.x, B.y) || 1; look(q, a.x + (a.x - B.x) / d * 9, a.y + (a.y - B.y) / d * 9); };
// (a place by the wall that way round, that it can stand at and get to)
function byWall(sim, a, th) { const B = sim.minds.base, R = ringOf(sim), r1 = R[wayAt(th)] - MIND.shut.wall - a.bodyR - Math.min(1.4, a.bodyS * 0.5); for (let k = 0; k < 5; k++) { const r = r1 - k * 0.9, x = B.x + Math.cos(th) * r, y = B.y + Math.sin(th) * r; if (r < B.r + a.bodyR) return null; if (free(sim, a, x, y) && canGet(sim, a, x, y)) return [x, y]; } return null; }
function along(sim, a, q, h) {
  const M = sim.minds, S = MIND.shut, B = M.base, tick = sim.tick, slow = h ? h.slow : Math.min(1.5, a.walk * 0.9), b = nearest(M, a.x, a.y), shy = b !== null && b.d < S.room + a.len / 2 && !safe(M, b.p);
  if (tick > (q.calls ||= tick + secs(20))) { q.calls = tick + secs(from(S.call, a, 43)); call(sim, a, CALL_GROUND); }
  if (q.v > 0 && !(shy && !q.shyT) && dist(a, q.sx, q.sy) > 0.7 && !stuck(sim, a) && tick < q.walkT) return; if (q.v > 0 && !shy) { q.v = 0; q.shyT = false; q.standT = tick + secs(from(S.look, a, 44)); outward(sim, a, q); return; }
  if (!shy && tick < (q.standT || 0)) return; if (shy && q.v > 0 && q.shyT && dist(a, q.sx, q.sy) > 0.7 && tick < q.walkT && !stuck(sim, a)) return;
  // (on round the same way; now and then back; and away from whoever is near, quicker)
  const th = Math.atan2(a.y - B.y, a.x - B.x); if (shy) { const o = wrap(Math.atan2(b.p[1] - B.y, b.p[0] - B.x) - th); if (o * q.side > 0) q.side = -q.side; } else if (own(a, q.k++, 45) < 0.14 || stuck(sim, a)) q.side = -q.side;
  for (let j = 0; j < 6; j++) { const step = from(S.walk, a, 46) * (shy ? 1.5 : 1) * (1 - j * 0.12) / Math.max(12, dist(a, B.x, B.y)), at = byWall(sim, a, th + q.side * step); if (at && dist(a, at[0], at[1]) > 1) { go(q, at[0], at[1], shy ? slow * 1.8 : slow); q.shyT = shy; q.walkT = tick + secs(14); return; } q.side = -q.side; }
  q.v = 0; q.standT = tick + secs(from(S.look, a, 44)); outward(sim, a, q);
}
// (the way out: along the ground's own way to somewhere out there, and from where that leaves the ring straight on)
function wayOut(sim, a) {
  const B = sim.minds.base, G = groundOf(sim, a), R = ringOf(sim), th0 = Math.atan2(a.y - B.y, a.x - B.x); if (R === null) return null; for (let k = 0; k < 12; k++) { const to = placeAt(sim, a, th0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 6, 4); if (!to) continue; const W = G.way(a.x, a.y, to[0], to[1]); if (!W) continue;
    let x = a.x, y = a.y; for (const [u, v] of W) { const n = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) / 0.5)); for (let i = 1; i <= n; i++) { const px = x + (u - x) * i / n, py = y + (v - y) * i / n, th = Math.atan2(py - B.y, px - B.x); if (Math.hypot(px - B.x, py - B.y) > R[wayAt(th)] + 0.3) { for (const t of [0, 0.3, -0.3, 0.6, -0.6]) { const at = placeAt(sim, a, th + t, MIND.shut.past); if (at) return at; } return to; } } x = u; y = v; } return to; } return null;
}
// (a wild hunter after it: it runs for its life like any other, and walks the wall again when that is over)
const chased = (sim, a) => sim.animals.some((b) => b.target === a && b.alive && b !== a && (b.state === CHASE || b.state === STALK) && dist(a, b.x, b.y) < 30);
function pacing(sim, a, q, h) {
  const M = sim.minds, tick = sim.tick; if (tick % 4 === 0 && chased(sim, a)) { done(sim, a, 6); return; } if (penned(sim, a)) { if (q.ph === 'out') { phase(sim, a, 'shut'); q.v = 0; q.standT = tick + secs(2); outward(sim, a, q); say(sim, a, 'shut in'); } if (h && tick % 8 === 0 && hungers(sim, a)) { done(sim, a); return; } along(sim, a, q, h); return; }
  const slow = h ? h.slow : Math.min(1.6, a.walk); if (q.ph === 'shut') { const at = wayOut(sim, a); if (!at) { if (ringOf(sim) === null || !M.base) done(sim, a, 5); else { q.v = 0; if (tick - q.at > secs(20)) done(sim, a, 5); } return; } phase(sim, a, 'out', 120); go(q, at[0], at[1], slow * 1.25); say(sim, a, 'way out'); return; }
  if (dist(a, q.sx, q.sy) < 1.2 || (q.until && tick >= q.until)) { say(sim, a, 'let out'); done(sim, a, 20); return; } if (stuck(sim, a) && tick - (q.triedAt || 0) > secs(4)) { q.triedAt = tick; const at = wayOut(sim, a); if (at) go(q, at[0], at[1], slow * 1.25); }
}

// ---- A BLOW TO ONE OF THEM, and one frightened off ----
// (it flinches; a light one runs, and one that has had enough; under a third of its strength it limps, and goes for good. At none it falls, and lies as the wild ones do)
function struck(sim, a, m) {
  if (a.tm !== null && a.tm.tame) return; if (a.tm === null || !a.tm.slp) lets(a); const life = lifeOf(a.m), was = a.health; a.health -= Math.max(0, m.harm) / life; a.hitAt = sim.tick; a.hitBy = null; say(sim, a, 'struck', { left: Math.max(0, a.health), harm: m.harm });
  if (a.health <= 0) { const q = a.mi || begin(sim, a, 'flinch'); q.felled = true; if (q.siege) { q.siege = false; } die(sim, a, CAUGHT); if (!a.alive) say(sim, a, 'falls', { x: a.x, y: a.y, kg: a.m }); return; }
  if (sim.hurtLog !== undefined) sim.hurtLog.push(a.x, a.y, a.k, a.m, a.id); if (a.health < MIND.limps) { a.leg = Math.max(a.leg, 8); } wake(sim, a);
  const runs = a.health < MIND.flees || (was > a.health && a.m < 400) || m.harm / life > MIND.light * 2, q = a.mi || begin(sim, a, 'flinch', 0.8);
  if (m.push && a.m < 400) { const d = dist(a, m.x, m.y) || 1, k = Math.min(1.2, m.push), x = a.x + (a.x - m.x) / d * k, y = a.y + (a.y - m.y) / d * k; if (sim.world.canWalk(x, y, a) && !(sim.world.fence !== null && sim.world.fence.crosses(a.x, a.y, x, y))) { a.x = x; a.y = y; } }
  if (runs) { q.v = 0; look(q, m.x, m.y); q.far = 60; q.fast = a.health < MIND.limps ? HUNT[a.k]?.slow || 1.2 : HUNT[a.k]?.dash || 4; q.fled = true; q.offSecs = MIND.off.secs; if (q.siege && a.health < MIND.limps) q.bold = false; phase(sim, a, 'flinch', 0.8); } else if (q.ph === 'flinch') { look(q, m.x, m.y); q.hunts = false; phase(sim, a, 'watch', 3); }
}
const lets = (a) => { const m = a.tm; if (m === null) return true; if (m.tame || m.slp > 0 || m.net > 0) return false; if (m.dz > 0) { m.on = false; m.ph = ''; } return true; };          // (a drowsy one can still be frightened off; one asleep hears nothing)
function frighten(sim, a, m) { if (!lets(a)) return; const q = a.mi || begin(sim, a, 'flinch', 0.5); q.v = 0; look(q, m.x, m.y); q.far = MIND.off.far; q.offSecs = m.secs || MIND.off.secs; q.fast = HUNT[a.k]?.dash || 4; q.fled = true; q.shy = sim.tick + secs(q.offSecs); say(sim, a, 'off', { why: m.why || '' }); phase(sim, a, 'flinch', 0.5); }

// (nothing in mind any more, and nobody minded for so long)
export function dropMind(sim, a, again = 0) { if (a.mi !== null) done(sim, a, again); else a.miT = sim.tick + secs(again); } export { frighten, call };
// (one of a kind that hunts people)
export const hunts = (a) => HUNT[a.k] !== null;

// ---- ITS BODY AND SOMEBODY'S ----
// (a step is half a second, over three metres of a spring: nobody is asked for in the middle of it by the rules above. So the spring ended where its middle was in yours, and it went off through you.)
// (how far its middle is from his when its jaws have him, and from how near it bites: the rule of `strike`)
const bitesAt = (a) => a.len * 0.45 + 0.9, endsAt = (a) => Math.min(a.len * MIND.body.ends[0] + MIND.body.ends[1], bitesAt(a) - MIND.body.bite);
// (how fast it springs: as many whole steps as its dash takes to be near enough for a bite, the last a short one that ends right before him. A blow is told of a little before that step is drawn to its end: danger.js asks there how near its mouth is)
function springs(a, p, h) {
  const Y = MIND.body, D = h.dash * TICK; for (let n = 1; n < 8; n++) { const t = n * TICK + Y.told, e = dist(a, p[0] + p[2] * t, p[1] + p[3] * t); if (e - bitesAt(a) > n * D) continue; const l = Math.max(0.15, e - endsAt(a)); return Math.min(D * (Math.hypot(p[2], p[3]) > Y.runs ? 1 : Y.quick), n > 1 ? Math.max(l / n, (l - Y.last * D) / (n - 1)) : l) / TICK; } return h.dash;
}
// (how deep somebody is in it, its middle at x, y and facing h: in its trunk, or in the thin line of its neck and head, or of its tail; both thicker toward the trunk, so that out is out)
function deepIn(a, x, y, h, px, py) {
  const Y = MIND.body, c = Math.cos(h), s = Math.sin(h), dx = px - x, dy = py - y, f = dx * c + dy * s, l = Math.abs(dy * c - dx * s), S = a.bodyS, thin = Y.you + Y.neck, nose = Math.max(S, endsAt(a) - thin - 0.02), tail = Math.max(S, a.len / 2 - Y.neck), bar = (from, to, r) => { const g = Math.max(from, Math.min(to, f)); return r + 0.1 * Math.min(nose - g, tail + g, 0.8) - Math.hypot(f - g, l); };
  return Math.max(a.bodyR + Y.you - Math.hypot(f - Math.max(-S, Math.min(S, f)), l), bar(S, nose, thin), bar(-tail, -S, thin));
}
// (its step from x, y, as far as it is out of everybody all the way, each where he will be by then; one who is in it already it may only leave)
function keepsOut(sim, a, x, y, dt) {
  const D = Math.hypot(a.x - x, a.y - y); if (D < 1e-4) return; const n = Math.ceil(D / 0.15), R = D + a.len / 2 + 6; let ok = n;
  for (const p of sim.minds.people) { if (!p || Math.abs(p[0] - x) > R || Math.abs(p[1] - y) > R) continue; const at = (i) => { const t = MIND.body.told + dt * i / n; return deepIn(a, x + (a.x - x) * i / n, y + (a.y - y) * i / n, a.h, p[0] + p[2] * t, p[1] + p[3] * t); }; let was = at(0); for (let i = 1; i <= ok; i++) { const d = at(i); if (d > 0 && d >= was) { ok = i - 1; break; } was = d; } }
  if (ok < n) { a.x = x + (a.x - x) * ok / n; a.y = y + (a.y - y) * ok / n; a.cell = sim.world.cellAt(a.x, a.y); a.bank = sim.world.bank[a.cell]; }
}
// (and one it turned its trunk into, as it swung round where it stood: it steps off him, sideways, where there is room)
function offHim(sim, a) {
  for (const p of sim.minds.people) { if (!p) continue; const c = Math.cos(a.h), s = Math.sin(a.h), dx = a.x - p[0], dy = a.y - p[1], f = Math.max(-a.bodyS, Math.min(a.bodyS, -(dx * c + dy * s))), nx = dx + c * f, ny = dy + s * f, l = Math.hypot(nx, ny), deep = a.bodyR + MIND.body.you - l; if (deep < 0.03) continue;
    const m = Math.min(deep, MIND.body.aside * TICK) / (l || 1), x = a.x + (l ? nx : -s) * m, y = a.y + (l ? ny : c) * m; if (free(sim, a, x, y)) { a.x = x; a.y = y; a.cell = sim.world.cellAt(x, y); a.bank = sim.world.bank[a.cell]; } }
}
// (somebody in its way, not him it springs at: by him on the side where there is room, its own side first)
function byHim(sim, a, q) {
  const Y = MIND.body, D = dist(a, q.sx, q.sy); if (D < 0.5) return null; const c = (q.sx - a.x) / D, s = (q.sy - a.y) / D, w = a.bodyR + Y.you + Y.by, M = sim.minds;
  for (let i = 0; i < M.people.length; i++) { const p = M.people[i]; if (!p || (i === q.who && q.ph === 'lunge')) continue; const dx = p[0] - a.x, dy = p[1] - a.y, f = dx * c + dy * s, l = dy * c - dx * s; if (f < 0 || f > Math.min(D, a.len + 3) || Math.abs(l) > w) continue; const k = l > 0 ? -1 : 1; for (const j of [k, -k]) { const x = p[0] - s * j * (w + 0.35), y = p[1] + c * j * (w + 0.35); if (free(sim, a, x, y) && canGet(sim, a, x, y)) return [x, y]; } } return null;
}

// ---- and the step itself ----
// (a spring is its dash (mindrules.js), whatever its own legs and the thicket: for those few steps it has it in it. Held to what it keeps up on a walk, most of a T. rex's springs were a trot, and out of time metres before him)
const SPRING = 60;
// (near the lab it goes by the fine ground: straight there when the way is open, else from corner to corner; far off as every animal goes)
function walk(sim, a, q, dt) {
  const G = groundOf(sim, a), pace = q.v < a.walk * 0.35 ? q.v / a.walk : q.ph === 'lunge' ? paceFor(sim, a, q.v, SPRING) : paceFor(sim, a, q.v); if (G === null || !G.inside(a.x, a.y)) { creep(sim, a, q.sx, q.sy, pace, dt); return; }
  let x = q.sx, y = q.sy; if (!G.inside(x, y)) { const B = sim.minds.base, th = Math.atan2(y - a.y, x - a.x); if (G.clear(a.x, a.y, a.x + Math.cos(th) * 6, a.y + Math.sin(th) * 6)) { creep(sim, a, x, y, pace, dt); return; } const o = Math.atan2(y - B.y, x - B.x); let e = null; for (let k = 0; k < 24 && !e; k++) { const t = o + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.13, px = B.x + Math.cos(t) * (SPAN - 4), py = B.y + Math.sin(t) * (SPAN - 4); if (G.room(px, py) && G.of(px, py) === G.of(a.x, a.y)) e = [px, py]; } if (!e) { a.noWayT = sim.tick; stop(a); return; } /* (at the edge of the fine ground already: on from there as every animal goes. It stood there for good) */ if (dist(a, e[0], e[1]) < 1.5 || dist(a, B.x, B.y) > SPAN - 5) { creep(sim, a, q.sx, q.sy, pace, dt); return; } x = e[0]; y = e[1]; }
  if (dist(a, x, y) < 0.6 || G.clear(a.x, a.y, x, y)) { q.way = null; straight(sim, a, x, y, pace, dt); return; }
  if (!q.way || q.wayN !== sim.minds.sigN || Math.hypot(q.wx - x, q.wy - y) > 0.8 || sim.tick - q.wayAt > secs(12)) { q.way = G.way(a.x, a.y, x, y); q.wx = x; q.wy = y; q.wayN = sim.minds.sigN; q.wayAt = sim.tick; q.wayK = 0; if (!q.way) { a.noWayT = sim.tick; stop(a); return; } }
  while (q.wayK < q.way.length - 1 && (dist(a, q.way[q.wayK][0], q.way[q.wayK][1]) < 0.7 || G.clear(a.x, a.y, q.way[q.wayK + 1][0], q.way[q.wayK + 1][1]))) q.wayK++;
  const p = q.way[q.wayK]; straight(sim, a, p[0], p[1], pace, dt);
}
function straight(sim, a, x, y, pace, dt) { const d = dist(a, x, y); if (d < 0.1) { stop(a); return; } a.route = null; a.soar = false; steer(sim, a, Math.atan2(y - a.y, x - a.x), Math.min(pace, Math.max(0.3, d / 1.2)), d, dt); }
// (square to the piece it is at: how far it still has to turn. Somebody aside of it is looked at with the head only: its body stays before the wood it leans on)
const askew = (a, q) => Math.abs(wrap(Math.atan2(-q.ny, -q.nx) - a.h)), AT_WOOD = new Set(['over', 'lean', 'test', 'leap']);
function actPeople(sim, a, dt) {
  const q = a.mi; if (q.step && !q.step.on && q.step.slides && dist(a, q.sx, q.sy) > 0.3) { const x = q.sx, y = q.sy; if (turned(sim, a, x, y)) { const l = Math.min(q.v * dt, dist(a, x, y)); a.x0 = a.x; a.y0 = a.y; a.x += Math.cos(a.h) * l; a.y += Math.sin(a.h) * l; a.v = q.v; a.vx = Math.cos(a.h) * q.v; a.vy = Math.sin(a.h) * q.v; a.cell = sim.world.cellAt(a.x, a.y); a.bank = sim.world.bank[a.cell]; } else stop(a); return; }
  if (q.step && q.step.on) { const p = q.step, v = Math.min(HUNT[a.k].slow, a.walk), l = Math.min(v * dt, Math.max(0, (p.x - a.x) * Math.cos(p.th) + (p.y - a.y) * Math.sin(p.th))); a.h = p.th; a.x0 = a.x; a.y0 = a.y; a.x += Math.cos(p.th) * l; a.y += Math.sin(p.th) * l; a.v = v; a.vx = Math.cos(p.th) * v; a.vy = Math.sin(p.th) * v; a.cell = sim.world.cellAt(a.x, a.y); a.bank = sim.world.bank[a.cell]; return; }
  if (q.v > 0 && dist(a, q.sx, q.sy) > 0.15) { const x = a.x, y = a.y, g = HUNT[a.k] === null ? null : byHim(sim, a, q), sx = q.sx, sy = q.sy; if (g) { q.sx = g[0]; q.sy = g[1]; } walk(sim, a, q, dt); if (g) { q.sx = sx; q.sy = sy; } if (HUNT[a.k] !== null) { keepsOut(sim, a, x, y, dt); offHim(sim, a); } return; } stop(a); if (HUNT[a.k] !== null) offHim(sim, a); if (q.siege && q.piece && AT_WOOD.has(q.ph)) { round(sim, a, a.x - q.nx * 20, a.y - q.ny * 20, dt); return; } if (dist(a, q.lx, q.ly) > (q.who >= 0 && !q.by ? 1 : 0.4 * a.len)) round(sim, a, q.lx, q.ly, dt); }          // (and to somebody it is after though he stands right beside it)
hookMinds({ mind: mindPeople, act: actPeople, near: someNear });

// ---- what is told back ----
const R2 = (x) => Math.round(x * 100) / 100;
export function mindsNow(sim) { const M = sim.minds, w = sim.world.width / 2; return { mine: M.mine.filter((a) => a.alive && a.mi).map((a) => { const q = a.mi, pen = q.ph === 'leave' && !!q.pen; /* (on its way home, but walled in: shut in like any other) */ return { id: a.id, k: a.k, ph: pen ? 'shut' : q.ph, at: q.at, until: q.until, who: q.who, siege: q.siege && !pen, moves: q.v > 0, lx: R2(q.lx - w), lz: R2(q.ly - w), health: R2(a.health), smell: q.meat ? q.meat.id : undefined }; }), log: M.log.slice(-24).map((e) => (e.x === undefined ? e : { ...e, x: R2(e.x - w), z: R2(e.y - w) })) }; }
