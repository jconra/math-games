// FEEDING A PLANT EATER UNTIL IT TRUSTS YOU, as a page asks for it (Mathozoic Island, slice 5): isle.tame. The rules, and every number of them, are the simulation's
// (labs/ecosystem-rt/tame.js, tamerules.js TAME); this tells it where people stand and what they hold out, says back what each animal does about it, and draws that: its mouth to the
// food, its chewing, the berries, the trough. Places are the land's own metres. README.md, "Taming".
//
//   offers(x, z, r)       who near there could be offered food, the nearest first: [{ id, kind, name, x, z, off, may, why, wants, day, trust, tame }]; why not: 'full', 'afraid', 'asleep',
//                         'busy', 'meat', 'other' (it eats insects), 'swims', 'flies', 'water', 'far' (out of its notice); wants: how many berries it would eat now; day: how many are its food for a day
//   hold({ id, berries, at })   food held out to that one: at() -> { x, y, z, wx, wz }: the palm, and the way it points, asked each frame; berries: how many lie in the hand. Again with more: the next handful
//                         soon() -> { x, z, wx, wz } or null: you are still walking to where the palm will be: it stands, turns to that place and watches you, and comes once soon() is null
//                         (at() with bare: true: nothing is drawn in the hand yet).  reach(id, high, at): how far before its middle its mouth is as it eats from a palm so high over the ground at { x, z }, metres
//   letGo()               the hand comes back
//   putDown({ x, z, berries, id }) -> 'h1'       berries on the ground, for that one or whoever comes;   takeUp('h1') -> how many were left
//   trough({ x, z, heading }) , fill(berries)    a trough there (one), and berries into it;   trough(null): taken away
//   wait(on)              the hand is still held out with nothing in it (a question is being asked): it waits for more, looking at you
//   nudge(id, at, secs)   its nose goes to at() -> { x, y, z } for so long: a tame one's own hello
//   note(id, data)        what a page keeps with an animal that knows you (its name, what is on its back): small plain data, saved with it and found again with it; note(id): that, or {}
//   ride(id, at, after)   a tame one with a rider: at() -> { x, z, h, v, y? } where the page has walked it, each frame (mathozoic-island/src/mount.js); after(body): once its body is posed for the
//                         picture; ride(0): he is down
//   A HUNTER (labs/ecosystem-rt/hunters.js): `good` 'meat' or 'fish' in hold, putDown and fill (berries then counts pieces); offers say eats: 'meat', meal: pieces at a time, and why 'sleeps' or 'drowsy' for one with darts in it;
//                         looks(fn): fn(good) -> { geometry, material, size } how a piece of it is drawn.   isle.drowse(id, n, { from: { x, z } }) -> { need, has, asleep } | null: n more sleeping darts are in it (0: only asks)
//   own(id)               yours at once, with nothing fed (a try page's, or an address of a game's: ?tame=)
//   lead(id, at)          a baby at somebody's heels (Mathozoic Island's heel.js walks it): at() -> { x, z, h, v, y?, mood?, play?: { clip, t, k, from?: { clip, t } }, off? (it is on something, or in somebody's arms, not on the ground), floor?: (x, z) -> the height of what it stands on there, or null: the ground, look? }, asked each frame, as many as there are; lead(id): its own again (behind(id): how many metres the simulation has it from there: it hears of it a little later, so let one go that stands, and once that is next to nothing, or it is drawn back there).  small(id, k): drawn k times its size (a hatchling's first day)
//   bring(id, x, z)       one left far behind out of sight, put down there if it can stand there
//   foods()               what lies about: [{ id, kind, x, z, heading, berries, by }]
//   of(id), list()        an animal that has been fed, all of them: { id, kind, name, model (the file it is drawn with), kg, trust, tame, ph, doing, order, need, stuck, wants, food, water, health (each 0 to 100), fed (berries), sitting (berries from your hand since you held it out), feedings, needs (feedings in all; null far from everybody), x, z, at }
//   order(id, what, { x, z, r, who })     a tame one: 'follow' (who: the place in isle.people's list of the one it goes with; without it, whoever is nearest), 'stay' (where it is), 'home' (about x, z)
//   runs(id, v)           how fast it can go with you, metres a second (a page's own table); asked again and again it is told once
//   over(id, at)          one that goes with you is to go over a bridge: it walks to `at`, { x, z }, and waits there for its turn (the page walks it over, `lead`); over(id): it goes on by itself.  bar(id, q)   something a page has
//                         built that no animal walks through (a bridge): { a: [x, z], b: [x, z], r } from a to b, half as thick as r; bar(id): gone
//   net(id, on)           your net is over it, or is taken off (true: it was told). holds(a): whether a net holds one of its weight: '' or 'big', 'small', 'yours', 'no' (it swims or flies); under(id): the seconds it still lies there, 0: not in a net
//   way(k), ways          how long it takes: 'sitting', 'days', 'size'
//   tell(k), look(id)     how one can tell: 'nothing' but what it does, or 'light': a small mark of light over the one you look at (look(id), each frame)
//   on(fn)                fn({ what, id, ... }), on the frame it is seen: 'come', 'eat', 'ate' (berries, food, left), 'trust' (trust), 'tame', 'full', 'startled', 'no way', 'lost' (cause)
import { TAME } from '../ecosystem-rt/tamerules.js?v=4';
import { TICK } from '../ecosystem-rt/world.js?v=38';
import { dartsFor } from './darts.js?v=6';
import { eatsPlants } from './notice.js?v=7';
import { hash01, MOOD } from './driver.js?v=10';

// what is drawn, and how: seconds its head takes to a hand (and per metre of its length; `low` times that to the ground), how high the food lies over the ground, a berry's size;
// room: metres its mouth keeps to the side of whoever it stands before while it is not eating, when it is nearer to them than `over`;  level: it looks at a face as if it were at least so far from its head;  mark: the mark of light hangs so high over its feet, a share of its length and metres;  beside: it keeps its head up with someone so near before it, metres past half its length
export const DRAW = { reach: 0.75, perMetre: 0.055, back: 0.9, low: 1.4, heap: 0.07, rim: 0.42, berry: 0.028, face: 1.55, up: 0.7, room: 0.8, over: 1.7, level: 7, mark: [0.42, 0.4], beside: 2.5 };
export const DOES = { look: 'looking at what you hold', come: 'coming to you', stop: 'stopped, watching you', eat: 'eating', chew: 'chewing', ask: 'waiting for more', startled: 'startled', waits: 'waiting for you to step back', follow: 'coming along', home: 'going back to the lab', greet: 'come to meet you', stay: 'going back to its place', stung: 'drowsy', drowsy: 'drowsy', asleep: 'asleep', rises: 'waking up', goes: 'going its way', meets: 'going to meet a hunter', roars: 'roaring at a hunter', net: 'under your net' };
// (a hunter's own doings, hunters.js: what it stands in, and what it looks at then: the place the simulation says, or its own feet)
const HUNTER = { stung: ['flinch', 'at'], drowsy: ['heavy', 'low'], asleep: ['rest', ''], rises: ['hand', ''], goes: ['', ''], meets: ['', 'at'], roars: ['roars', 'at'] };
const NONE = {}, clamp = (x) => Math.max(0, Math.min(1, x)), smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };

// (mouth: mouthto.js; work: what is drawn, tamework.js; both given, so that this file runs in a test with neither)
export function makeTaming({ L, SPECIES, nameOf, saved = null, heightAt, post, bodyOf, mouth, work = null }) {
  const half = L.world / 2, fns = [], K = new Map(), foods = new Map(); let running = false, awake = false, F = null, keep = saved && Array.isArray(saved.list) ? saved.list : [], heard = 0, wait = [], hand = null, handSent = null, tell = 'nothing', looked = 0, sinceTold = 9, way = saved && TAME.ways[saved.way] ? saved.way : TAME.way, trough = null, nextId = 1, now = 0, sat = { id: 0, n: 0 }, rider = null, told = null, sinceRide = 9; const leads = new Map(), young = new Map(), runs = new Map(), barred = new Map();          // (leads: babies at somebody's heels, which the page walks: lead, below; young: how much smaller than its kind's young a hatchling still is)
  const notes = new Map(); for (const q of keep) if (q.note) notes.set(q.id, { ...q.note });
  const people = [], send = (m) => { if (running) post({ type: 'folk', ...m }); }, wake = () => { if (!awake) { awake = true; if (way !== TAME.way) send({ way }); } };
  const foodSent = (f) => ({ ...(f.id === 'hand' ? { keep: !!(hand && hand.keep), soon: !!f.soon } : {}), id: f.id, kind: f.kind, good: f.good || 'berries', x: f.x + half, y: f.z + half, n: f.n, forId: f.forId || 0, wx: f.wx || 0, wy: f.wz || 0, out: f.out || 0 });
  // (what lay about when the game was saved: put back as the run begins)
  if (saved) for (const f of saved.foods || []) { foods.set(f.id, { ...f }); nextId = Math.max(nextId, 1 + (parseInt(String(f.id).slice(1), 10) || 0)); if (f.kind === 'trough' && (f.good || 'berries') === 'berries') trough = foods.get(f.id); awake = true; } if (keep.length) awake = true;
  // (how far before it its mouth is with food `high` metres over the ground at `at`: that is lower for it if it stands above that place; and no farther than its neck bends to there)
  const outFor = (id, high, at = null) => { const r = bodyOf(id), B = r && r.body; if (!B || !B.o.visible) return 0; const h = at && mouth.over ? mouth.over(B, [at.x, heightAt(at.x, at.z) + high, at.z]) : high, o = mouth.out(B, h, true); return o > 0 ? o : 0; };

  // ---- what a page asks ----
  const near = (id) => (F && F.round.find((q) => q.id === id)) || null, mine = (id) => (F && F.mine.find((q) => q.id === id)) || null;
  function offers(x, z, r = 12, animals = null) {
    wake(); const out = []; for (const a of animals || items) { if (a.shore) continue; const off = Math.hypot(a.x - x, a.z - z); if (off > r + (a.len || a.long) / 2) continue; const n = near(a.id), m = mine(a.id), why = n ? n.why : a.swim ? 'swims' : !eatsPlants(SPECIES[a.k]) ? (SPECIES[a.k].meat ? 'meat' : 'other') : 'far';
      out.push({ id: a.id, kind: a.sp.id, name: nameOf(a), x: a.x, z: a.z, off, may: !why, why, wants: n ? n.wants : 0, day: n ? n.day : 0, kg: n ? n.kg : 0, needs: n ? n.feeds : 0, trust: m ? m.trust : 0, tame: !!(m && m.tame), ...(n && n.eats ? { eats: n.eats, meal: n.meal } : null) }); }
    return out.sort((p, q) => p.off - q.off);
  }
  const card = (m) => { const a = items.find((q) => q.id === m.id), n = near(m.id), sp = SPECIES[m.k]; return { id: m.id, kind: sp.id, name: a ? nameOf(a) : sp.name, model: a ? a.model : null, kg: a ? Math.round(a.kg) : null, trust: m.trust, tame: m.tame, called: (notes.get(m.id) || NONE).name || '', ph: m.ph, doing: DOES[m.ph] || '', order: m.order, led: leads.has(m.id), need: m.need, stuck: m.stuck, wants: n ? n.wants : null, food: Math.round((1 - m.hunger) * 100), water: Math.round(m.water * 100), health: Math.round(m.health * 100), hurt: !!m.hurt, guard: !!m.guard, bank: !!m.bank, fords: !!m.fords, grow: m.grow, whole: m.whole, egg: m.egg, mum: m.mum, meal: m.meal, walk: m.walk, top: m.top, turn: m.turn, fed: m.ate, sitting: sat.id === m.id ? sat.n : 0, feedings: m.feeds, needs: n ? n.feeds : null, x: a ? a.x : null, z: a ? a.z : null, at: m.food, ...(m.meat ? { meat: true, byHand: m.byHand, asleep: m.slp > 0, darts: m.dz, dartsNeeded: m.dn } : null) }; };
  const api = {
    ways: TAME.ways, does: DOES, rules: TAME, offers: (x, z, r) => offers(x, z, r), of: (id) => { const m = mine(id); return m ? card(m) : null; }, yours: (id) => !!mine(id)?.tame, list: () => (F ? F.mine.map(card) : []), get lost() { return F ? F.lost.map((q) => ({ ...q, name: SPECIES[q.k].name })) : []; },
    hold({ id = 0, berries = TAME.mouthful, at, soon = null, good = 'berries' }) { wake(); const p = at(), fresh = !hand || hand.id !== id; if (hand && fresh) api.letGo(); if (fresh) sat = { id, n: 0 }; hand = { ...(hand || {}), key: 'hand', id, at, soon, good, n: berries, first: berries, out: hand && hand.out ? hand.out : 0 }; hand.out = hand.out || outFor(id, p.y - heightAt(p.x, p.z), (soon && soon()) || p); handSent = null; tellHand(true); },
    reach(id, high, at = null) { const a = items.find((q) => q.id === id); return outFor(id, high, at) || (a ? (TAME.mouths[a.sp.id] ?? TAME.mouth) * a.len : 0); },
    letGo() { if (!hand) return; hand = null; handSent = null; send({ gone: 'hand' }); },
    wait(on) { if (!hand || !!hand.keep === !!on) return; hand.keep = !!on; send({ food: { id: 'hand', keep: !!on } }); },
    nudge(id, at, secs = 2.5) { const k = K.get(id); if (k) k.nudge = { at, t: secs }; return !!k; },
    note(id, data) { if (data) { notes.set(id, { ...(notes.get(id) || {}), ...data }); for (const k in notes.get(id)) if (notes.get(id)[k] == null) delete notes.get(id)[k]; } return notes.get(id) || {}; },
    own(id) { wake(); send({ own: id }); },
    net(id, on = true) { wake(); send({ net: { id, ...(on ? null : { off: true }) } }); return running; }, holds(a) { const sp = SPECIES[a.k] || SPECIES.find((s) => s.id === a.kind) || NONE, kg = a.kg || 0; return mine(a.id)?.tame ? 'yours' : sp.sea || sp.flies || a.swim || a.water ? 'no' : kg > TAME.net.most ? 'big' : kg < TAME.net.least ? 'small' : ''; }, under: (id) => { const k = K.get(id); return k && k.net ? Math.max(0.1, (k.net - k.t) * TICK) : 0; }, tug: (id) => K.get(id)?.tug || 0,
    ride(id, at = null, after = null) { if (rider && rider.id !== id) send({ ride: { id: rider.id, off: true } }); rider = id && mine(id)?.tame ? { id, at, after } : null; sinceRide = 9; return !!rider; }, get ridden() { return rider ? rider.id : 0; },
    // (nests, eggs, babies)
    lead(id, at = null, { graze } = {}) { if (at && mine(id)?.tame) { if (!leads.has(id) || graze !== undefined) send({ eggs: { led: { id, on: true, graze: graze || 0 } } }); leads.set(id, at); return true; } if (leads.delete(id)) { send({ ride: { id, off: true } }); send({ eggs: { led: { id, on: false } } }); } return false; }, led: (id) => leads.has(id), behind: (id) => { const a = leads.has(id) && items.find((q) => q.id === id); return a && a.own ? Math.hypot(a.own[0] - a.x, a.own[1] - a.z) : 0; }, small(id, k) { if (k >= 1) young.delete(id); else young.set(id, k); },
    bring(id, x, z) { const m = mine(id); if (!m || !m.tame || (rider && rider.id === id)) return false; send({ bring: { id, x: x + half, y: z + half } }); return true; },
    get held() { return hand ? { id: hand.id, berries: hand.n, ...(hand.soon && hand.soon() ? { soon: true } : {}) } : null; },
    putDown({ x, z, berries = TAME.mouthful, id = 0, good = 'berries' }) { wake(); const f = { id: 'h' + nextId++, kind: 'heap', good, x, z, n: berries, first: berries, forId: id, out: id ? outFor(id, DRAW.heap, { x, z }) : 0 }; foods.set(f.id, f); send({ food: foodSent(f) }); return f.id; },
    takeUp(id) { const f = foods.get(id); if (!f) return 0; foods.delete(id); if (trough === f) { trough = null; for (const g of [...foods.values()]) if (g.of === id) { foods.delete(g.id); send({ gone: g.id }); } } send({ gone: id }); return f.n; },
    trough(at) { wake(); let had = 0; if (trough) { had = api.takeUp(trough.id); trough = null; } if (!at) return null; trough = { id: 't' + nextId++, kind: 'trough', x: at.x, z: at.z, heading: at.heading || 0, n: at.berries ?? had, first: 60 }; foods.set(trough.id, trough); send({ food: foodSent(trough) }); return trough.id; },
    fill(n, good = 'berries') { if (!trough) return 0; if (good !== 'berries') { let g = [...foods.values()].find((f) => f.of === trough.id && f.good === good); if (!g) { g = { id: trough.id + good, of: trough.id, kind: 'trough', good, x: trough.x, z: trough.z, heading: trough.heading, n: 0, first: 12 }; foods.set(g.id, g); } g.n += n; send({ food: foodSent(g) }); return g.n; } trough.n += n; send({ food: foodSent(trough) }); return trough.n; },
    foods: () => [...foods.values()].map((f) => { const q = F && F.foods.find((g) => g.id === f.id); return { id: f.id, kind: f.kind, good: f.good || 'berries', x: f.x, z: f.z, heading: f.heading || 0, berries: f.n, by: q ? q.by : 0 }; }),
    over(id, at = null) { send({ over: at ? { id, x: at.x + half, y: at.z + half } : { id, off: true } }); }, bar(id, q = null) { if (!q && !barred.has(id)) return; if (q) barred.set(id, ['bar ' + id, q.a[0], q.a[1], q.b[0], q.b[1], q.r, false]); else barred.delete(id); if (running) post(q ? { type: 'fence', put: [barred.get(id)], take: [] } : { type: 'fence', put: [], take: ['bar ' + id] }); },
    runs(id, v) { const m = mine(id); if (!m || !m.tame) return false; if (runs.get(id) !== v) { runs.set(id, v); send({ runs: { id, v } }); } return true; },
    order(id, what, o = {}) { const m = mine(id); if (!m || !m.tame) return false; send({ order: { id, what, x: o.x === undefined ? undefined : o.x + half, y: o.z === undefined ? undefined : o.z + half, r: o.r, who: o.who } }); return true; },
    way(k) { if (k && TAME.ways[k]) { way = k; wake(); send({ way }); } return way; }, tell(k) { if (k) tell = k; return tell; }, looks(fn) { work?.looks?.(fn); }, look(id) { looked = id || 0; }, on(fn) { fns.push(fn); return () => fns.splice(fns.indexOf(fn), 1); },
  };

  // ---- what the simulation is told ----
  function tellHand(all = false) { if (!hand) return; const to = hand.soon ? hand.soon() : null, p = to || hand.at(), q = [p.x, p.z, p.wx || 0, p.wz || 0, to ? 1 : 0]; if (!all && handSent && q[4] === handSent[4] && Math.hypot(q[0] - handSent[0], q[1] - handSent[1]) < 0.06 && Math.hypot(q[2] - handSent[2], q[3] - handSent[3]) < 0.1) return; handSent = q; const f = { id: 'hand', kind: 'hand', good: hand.good, x: p.x, z: p.z, n: hand.n, forId: hand.id, wx: p.wx, wz: p.wz, out: hand.out, soon: !!to }, m = foodSent(f); if (!all) delete m.n; send({ food: m }); }
  let sinceLed = 9; function tellPeople(list, dt) {
    if (!(dt > 0)) return; for (let i = 0; i < Math.max(list.length, people.length); i++) { const q = list[i]; if (!q) { people[i] = null; continue; } const p = people[i] || (people[i] = { x: q.x, y: q.y, z: q.z, v: 0 }), v = Math.hypot(q.x - p.x, q.z - p.z) / dt; p.v += ((v > 12 ? 0 : v) - p.v) * Math.min(1, dt * 5); p.x = q.x; p.y = q.y; p.z = q.z; }
    if (rider && (sinceRide += dt) >= 0.1) { sinceRide = 0; const q = rider.at(); if (q) send({ ride: { id: rider.id, x: q.x + half, y: q.z + half, h: Math.atan2(Math.cos(q.h), Math.sin(q.h)), v: q.v } }); }
    if (leads.size && (sinceLed += dt) >= 0.1) { sinceLed = 0; for (const [id, at] of leads) { const q = at(); if (q) send({ ride: { id, x: q.x + half, y: q.z + half, h: Math.atan2(Math.cos(q.h), Math.sin(q.h)), v: q.v } }); } }
    if (!awake || (sinceTold += dt) < 0.2) return; sinceTold = 0; send({ people: Array.from(people, (p) => (p ? [p.x + half, p.z + half, p.v] : null)) }); tellHand();
  }
  // ---- what it says back (island.js onMsg): kept till the drawing has come to that tick ----
  function heardOf(folk, tick) {
    if (!folk) return; F = folk; if (folk.keep) keep = folk.keep; for (const q of folk.log) if (q.n > heard) { heard = q.n; wait.push(q); if (q.what === 'back' && notes.has(q.was)) { notes.set(q.id, notes.get(q.was)); notes.delete(q.was); } }
    for (const m of folk.mine) { let k = K.get(m.id); if (!k) K.set(m.id, k = { id: m.id, q: [], ph: '', at: 0, food: 0, u: 0, up: 0, chew: 0, ct: 0, look: null, spot: null, seen: 0 }); const l = k.q.length ? k.q[k.q.length - 1] : k; if (l.ph !== m.ph || l.at !== m.at || !l.net !== !m.net) k.q.push({ ph: m.ph, at: m.at, until: m.until, food: m.food, net: m.net || 0 }); else l.net = m.net || 0; k.m = m; k.seen = tick; }
    for (const f of folk.foods) { const g = f.id === 'hand' ? hand : foods.get(f.id); if (g && !wait.some((q) => q.what === 'ate' && q.food === f.id)) g.sim = f.n; }
  }

  // ---- each frame ----
  let items = [];
  const spotOf = (food) => { if (food === 'hand') { if (!hand) return null; const p = hand.at(); return { x: p.x, y: p.y + DRAW.berry, z: p.z, hand: true }; } const f = foods.get(food); return f ? { x: f.x, y: heightAt(f.x, f.z) + (f.kind === 'trough' ? DRAW.rim : DRAW.heap), z: f.z, kind: f.kind } : null; };
  // before the animals' clips are chosen: what each is at, by the tick that is drawn (t), and the mood it stands in
  function before(list, t, dt) {
    items = list; now += dt;
    while (wait.length && wait[0].tick <= t + 0.5) { const q = wait.shift(); if (q.what === 'ate') { if (q.food === 'hand' && sat.id === q.id) sat.n += q.berries; const g = q.food === 'hand' ? hand : foods.get(q.food); if (g) g.eaten = now; if (g) g.n = g.kind === 'trough' ? Math.max(0, g.n - q.berries) : q.left;          /* (a trough may have been filled since that bite) */ if (q.food !== 'hand' && g && g.kind === 'heap' && !(g.n > 0)) { foods.delete(q.food); send({ gone: q.food }); } } for (const fn of [...fns]) fn(q); }
    if (!K.size) return; const byId = new Map(list.map((a) => [a.id, a]));
    // (one with a rider is where the page has it this very frame, whatever the simulation has heard of it yet)
    if (rider) { const a = byId.get(rider.id), q = a && rider.at(); if (q) { a.x = q.x; a.z = q.z; a.y = q.y ?? heightAt(q.x, q.z); a.v = q.v; a.h = Math.atan2(Math.cos(q.h), Math.sin(q.h)); } }
    for (const [id, k] of young) { const a = byId.get(id); if (a) { a.scale *= k; a.len *= k; } } for (const [id, at] of leads) { const a = byId.get(id), q = a && at(); if (q) { a.own = [a.x, a.z]; a.x = q.x; a.z = q.z; a.y = q.y ?? heightAt(q.x, q.z); a.v = q.v; a.h = Math.atan2(Math.cos(q.h), Math.sin(q.h)); a.led = q; } }
    for (const k of K.values()) {
      const a = byId.get(k.id); if (!a) { if (k.seen < t - 60) K.delete(k.id); continue; }
      while (k.q.length && k.q[0].at <= t) { const p = k.q.shift(); k.ph = p.ph; k.at = p.at; k.until = p.until; k.food = p.food || k.food; k.net = p.net || 0; k.ct = p.ph === 'chew' ? 0 : k.ct; }
      if (k.nudge && (k.nudge.t -= dt) <= 0) k.nudge = null;
      const still = a.v < 0.15, nose = k.nudge && still ? k.nudge.at() : null, eats = (k.ph === 'eat' && still) || !!nose, len = a.len; k.t = t; const spot = nose || (k.food && spotOf(k.food)); if (spot) k.spot = spot;
      // (the head goes down or out to the food in its own time, and comes up again a little slower; it chews with its head up)
      if (eats && spot) k.low = spot.kind === 'heap' ? DRAW.low : 1; const secs = (DRAW.reach + DRAW.perMetre * len) * (k.low || 1) * (0.9 + 0.2 * hash01(a.id, 77, 1)); k.u = clamp(k.u + (eats && spot ? dt / secs : -dt / (secs * DRAW.back)));
      const nibbles = eats && !nose && k.u > 0.97, chews = k.ph === 'chew' && k.u < 0.6; k.chew += ((nibbles ? 0.55 : chews ? 1 : 0) - k.chew) * Math.min(1, dt * 4); if (k.chew > 0.01) k.ct += dt; else k.ct = 0; k.nib = nibbles ? k.ct : 0;
      // (standing, it looks at your face, and levelly: at a thing so near and low its head would sink and its horns point at you)
      // (while whoever holds food out still walks round to its head it looks to where they will stand: turned to them, its head would lie across their way)
      const face = nearestTo(a.x, a.z), goes = hand && hand.id === k.id && hand.soon ? hand.soon() : null, to = goes ? { x: goes.x, y: heightAt(goes.x, goes.z), z: goes.z } : face, H = HUNTER[k.ph], looks = still && k.ph && !H && !['eat', 'chew', 'home', 'stay'].includes(k.ph), fd = face ? Math.max(0.1, Math.hypot(face.x - a.x, face.z - a.z)) : 0, fk = to ? Math.max(1, (len * 0.5 + DRAW.level) / Math.max(0.1, Math.hypot(to.x - a.x, to.z - a.z))) : 1, at = looks && to ? { x: a.x + (to.x - a.x) * fk, y: to.y + DRAW.face, z: a.z + (to.z - a.z) * fk } : H ? hunterLooks(H[1], k, a, t) : null;
      k.up = clamp(k.up + (at ? dt : -dt) / DRAW.up); if (at) k.look = k.look ? mixTo(k.look, at, dt) : { ...at }; else if (k.up <= 0) k.look = null;
      { const by = still && !a.led /* (a baby at your heels, or in your arms: so small that a step aside of `room` would wring its neck) */ && a.pose !== 5 && face && fd < len * 0.5 + 3.5; k.face = by ? face : k.in > 0 ? k.face : null; k.in = clamp((k.in || 0) + (by ? dt : -dt) / 0.8); }          // (5: asleep)
      // (under a net it lies on its belly, awake, whatever it is at: island.js, lielow.js)
      a.tm = k; if (k.net) { a.mood = 'rest'; a.low = true; const left = (k.net - t) * TICK, long = left > 6 ? 2.3 : 1.25, u = ((now + hash01(a.id, 5, 3) * long) % long) / (left > 6 ? 0.9 : 0.8), to = !['look', 'eat', 'chew'].includes(k.ph) && a.pose === 5 && u < 1 ? Math.sin(u * Math.PI) : 0; k.tug = (k.tug || 0) + (to - (k.tug || 0)) * Math.min(1, dt * 12); } else if (k.tug) k.tug = 0; if (k.net) { /* tugged at: hold(), below */ } else if (H) { if (H[0] && (still || H[0] === 'rest')) a.mood = H[0]; }
      else if (k.ph && !['startled', 'home', 'stay', 'ride', 'warn', 'nears', 'comes', 'keeps'].includes(k.ph)) a.mood = still && k.ph === 'eat' && spot && !spot.hand ? 'heap' : 'hand';
      // (and one that knows you, at its own idling right beside you: it does not put its nose, and its horns, down to the ground through you)
      else if (a.led) { a.mood = a.led.mood || 'idle'; if (a.led.look) { k.look = { ...a.led.look }; k.up = 1; } }
      else if (face && fd < len * 0.5 + DRAW.beside && k.m && (k.m.tame || k.m.trust > 0) && ['idle', 'graze', 'feed', 'guard'].includes(MOOD[a.state] || 'idle')) a.mood = 'hand';          // (walking slowly too: a mind at rest walks slowly with its nose to the ground)
    }
  }
  // (what one with darts in it, or on guard, looks at: a drowsy one the ground before its feet, its head swinging a little, lower the more there are in it)
  const hunterLooks = (how, k, a, t) => { const m = k.m, l = a.len, c = Math.cos(a.h), s = Math.sin(a.h); if (how === 'at' && m) return { x: m.lx, y: heightAt(m.lx, m.lz) + DRAW.face, z: m.lz }; if (how !== 'low' || !m) return null; const w = Math.min(1, m.dz / Math.max(1, m.dn)), sway = Math.sin(t * 0.55 + a.id) * 0.25 * l * w, far = l * (1.6 - 0.7 * w); return { x: a.x + c * far - s * sway, y: heightAt(a.x, a.z) + l * 0.22 * (1 - w), z: a.z + s * far + c * sway }; };
  const mixTo = (p, q, dt) => { const s = 1 - Math.exp(-dt * 6); p.x += (q.x - p.x) * s; p.y += (q.y - p.y) * s; p.z += (q.z - p.z) * s; return p; };
  const nearestTo = (x, z) => { let b = null, bd = Infinity; for (const p of people) { if (!p) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return b; };
  const lookOf = (a) => { const k = a.tm; return k && k.look && k.up > 0 ? { x: k.look.x, y: k.look.y, z: k.look.z, up: smooth(k.up) } : null; };
  // (after the pose is on and the ground is kept clear of)
  function hold(B, a) {
    const k = a.tm; if (!k) return; if (k.tug > 0.01) { B.o.rotation.z += 0.15 * k.tug * Math.sin(now * 12); B.o.rotation.y += 0.09 * k.tug * Math.sin(now * 7.7 + 1); B.o.rotation.x -= 0.05 * k.tug * (1 + Math.sin(now * 12 + 1.4)); B.o.position.y += 0.012 * a.len * k.tug; B.o.updateMatrixWorld(true); }          // (under a net it throws itself from side to side, and lies still between)
    const s = k.spot, w = smooth(k.u); mouth.to(B, null, 0, null); let at = null, how = w;
    // (between two mouthfuls it swings its head aside, out of your face, to the side the hand was on, and back to the hand to eat. Drawn straight back its head would fold down, horns first)
    if (k.face && k.in > 0) { const m = mouth.at(B), f = k.face, dx = a.x - f.x, dz = a.z - f.z, d = Math.hypot(dx, dz) || 1, off = m ? ((m[0] - f.x) * dx + (m[2] - f.z) * dz) / d : 9, sx = -dz / d, sz = dx / d; if (m && off < DRAW.over) { if (!k.side) { const q = s || { x: m[0], z: m[2] }, l = (q.x - f.x) * sx + (q.z - f.z) * sz; k.side = l < 0 ? -1 : 1; } const lat = ((m[0] - f.x) * sx + (m[2] - f.z) * sz) * k.side, go = Math.max(0, DRAW.room - lat) * smooth(k.in) * smooth((DRAW.over - off) / 0.5) * k.side; if (go) { at = { x: m[0] + sx * go, y: m[1] + 0.12 * Math.abs(go), z: m[2] + sz * go }; how = 1; } } } else k.side = 0;
    if (s && w > 0) { const y = s.y + (k.nib ? 0.018 * Math.sin(k.ct * 6.1) : 0); at = at ? { x: at.x + (s.x - at.x) * w, y: at.y + (y - at.y) * w, z: at.z + (s.z - at.z) * w } : { x: s.x, y, z: s.z }; }
    if (at || k.chew > 0.01) mouth.to(B, at, how, k.chew > 0.01 ? { t: k.ct, k: k.chew } : null);
    // EGGS (mathozoic-island/src/hatch.js): one that has just hatched lies curled up in its shell: whoever leads it lays that over whatever pose it has, last of all
    if (a.led && a.led.laid) a.led.laid(B, a);
    if (a.led && a.led.after) a.led.after(B, a);          // (one on a rope: the rope is laid from its neck as it is drawn now)
    if (rider && rider.id === a.id && rider.after) rider.after(B, a);          // (its body as it is drawn this very frame: whoever sits on it is put there now)
  }

  // ---- what lies about, and the mark of light, as they are to be drawn now ----
  // (how many of a food's berries are to be seen: they go one by one while a mouth is at them)
  const shown = (g, key) => { let n = g.n; for (const k of K.values()) if (k.food === key && k.ph === 'eat' && k.u > 0.97 && k.until > k.at) n -= Math.floor(Math.min(TAME.mouthful, g.n) * clamp((k.t - k.at - 4 * DRAW.reach) / Math.max(1, k.until - k.at - 4 * DRAW.reach))); return Math.max(0, n); };
  function update(dt, camera) {
    if (!work) return; const list = []; if (hand && hand.n > 0) { const p = hand.at(); if (!p.bare) list.push({ kind: 'hand', good: hand.good, x: p.x, y: p.y, z: p.z, h: Math.atan2(p.wx || 0, p.wz || 1), n: shown(hand, 'hand') }); } for (const f of foods.values()) list.push({ kind: f.kind, good: f.good, x: f.x, z: f.z, n: shown(f, f.id), first: f.first });
    const a = tell === 'light' && looked ? items.find((q) => q.id === looked) : null, r = a && bodyOf(a.id), top = r && r.body ? mouth.at(r.body) : null, m = a && mine(a.id); work.update(dt, camera, list, trough, a && top ? { x: a.x + (top[0] - a.x) * 0.45, y: a.y + DRAW.mark[0] * a.len + DRAW.mark[1], z: a.z + (top[2] - a.z) * 0.45, by: top, id: a.id, trust: m ? m.trust : 0 } : null);
  }

  // ---- a sleeping dart ---- (labs/dino/darts.js: how many it takes. has: what the simulation last said, and those sent since)
  const sent = new Map(); function drowse(id, n = 1, { from = null } = {}, friendly = false) {
    const a = items.find((q) => q.id === id), sp = a && SPECIES[a.k]; if (!a || friendly || !sp.meat || sp.sea || sp.flies || a.swim || eatsPlants(sp)) return null; const m = mine(id); if (m && m.tame) return null; const need = dartsFor(a.kg), s = sent.get(id);
    if (s && (now - s.t > 2.5 || (m && m.dz >= s.has))) sent.delete(id); if (m && m.slp > 0) return { need, has: need, asleep: true }; let has = Math.max(m ? m.dz : 0, sent.get(id)?.has || 0); if (n > 0) { wake(); has = Math.min(need, has + n); sent.set(id, { has, t: now }); const f = from || { x: a.x + Math.cos(a.h), z: a.z + Math.sin(a.h) }; send({ dart: { id, n, need, x: f.x + half, y: f.z + half } }); }
    return { need, has, asleep: has >= need };
  }

  return {
    drowse, api, before, lookOf, hold, update, wake, leads, rides: (id) => (rider && rider.id === id ? rider.at() || null : null), told: heardOf, people: tellPeople, mouth, K, get folk() { return F; },
    // (a clip the page asks of one it leads, over whatever the driver has it at: k, how much of it)
    posed(pose) { for (const [id] of leads) { const a = items.find((q) => q.id === id), p = a && a.led && a.led.play, P = pose.get(id); if (p && P && p.k > 0) pose.set(id, { ...P, a: { clip: p.clip, t: p.t, w: p.k }, b: p.k < 1 ? (p.from ? { ...p.from, w: 1 - p.k } : { ...P.a, w: 1 - p.k }) : null, c: null }); } },
    starts() { running = false; runs.clear(); heard = 0; wait = []; F = null; K.clear(); return keep.length ? keep : null; },
    began() { running = true; if (barred.size) post({ type: 'fence', put: [...barred.values()], take: [] }); if (!awake) return; if (way !== TAME.way) send({ way }); for (const f of foods.values()) send({ food: foodSent(f) }); if (hand) { handSent = null; tellHand(true); } },
    saved: () => (keep.length || foods.size ? { tame: { v: 1, way, list: keep.map((q) => (notes.has(q.id) ? { ...q, note: notes.get(q.id) } : q)), foods: [...foods.values()].map(({ id, kind, good, of, x, z, n, first, forId, heading, out }) => ({ id, kind, good, of, x, z, n, first, forId, heading, out })) } } : {}),
    dispose() { if (work) work.dispose(); },
  };
}
