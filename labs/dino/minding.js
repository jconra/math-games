// ANIMALS THAT MIND YOU, as a page asks for it (Mathozoic Island, the nights): isle.minds, isle.hit, isle.scareOff, isle.hunters. The rules, and every number of them, are the simulation's
// (labs/ecosystem-rt/people.js, mindrules.js MIND); this tells it how scary it is, where people, the lab and what hunters mind are, says back what each animal has in mind, and draws that: which clip it
// stands or goes in, where it looks, a leap at the fence, a big one's weight against the wall. Places are the land's own metres. README.md, "Animals that mind you". With no setting given nothing is said to the simulation.
//
//   isle.minds.setting('friendly' | 'adventure' | 'scary')     from then on the wild takes people so; setting(): what it is now; setting(null): as if there were none
//   isle.minds.base({ x, z, r, cut, solid })     the lab: nothing comes within r; cut: the heading its open side looks; solid: [[x, z, r], ...] what stands about it that an animal must walk round
//   isle.minds.call({ kind, n, bold, not })      a pack of so many, or a big one ('tyrant'), is drawn to the lab; bold: false: they stand off and call; not: the id of one that shall not be it;   dismiss(): they go home
//   isle.minds.add({ x, z, r, kind, force }) -> id     something hunters mind: 'light', 'sound', 'wire' ...: they stop at its edge and go round; force 1: always, less: that share of the times;   move(id, { ... }), remove(id), things()
//   isle.smell({ x, z, s, r, piece, at, id }) -> id     FOOD THAT SMELLS there: a rack of meat, a bait. s kg of it, eaten in pieces of so many kg (piece), r how near its middle one can come (metres); hungry meat eaters in reach of their noses come and eat (the simulation's own smell: the more, the
//                                        farther), never through a closed fence nor under a light, and a pack at the lab goes there first. at(x, z) -> { x, y, z }: the bite it takes, for one that stands there. The same id again: it is as it says now; s: 0: none left there.   isle.smell(null, id): it is gone.   isle.smells()
//                                        told of it on isle.minds.on: 'smells' (it sets out), 'feeds' (it begins), 'eats' (smell: the id, left: so many pieces)
//   isle.minds.taken(x, z)               what lies dead just there is taken away (food for somebody's pack)
//   isle.minds.down(on)                  whoever they are after has fallen: they lose interest (on: true), and mind people again (false)
//   isle.minds.of(id), list()            what one has in mind: { id, kind, name, called (its own name in the island's stories), x, z, mind, ph, who, siege, health }; mind: 'watching', 'stalking', 'testing', 'warning', 'leaving', 'shut in' (inside a closed ring, along the wall till there is a way out)
//   isle.minds.mouth(id) -> { x, y, z }  where the mouth of one is drawn;     isle.minds.head(id): the same
//   isle.minds.on(fn)                    fn({ what, id, ... }) on the frame it is seen: 'watch', 'sees' (who), 'stalk', 'calls', 'crouch', 'lunge', 'strike' (who, harm, push, x, z: told of a moment before it is there), 'threat' (who: face to face: it turns to them, threatens and calls) and then 'crouch' or 'runs off', 'bites' (its jaws have come down: a blow lands then), 'warn', 'shove', 'gives way', 'gives up', 'comes' (at whoever is at its nest, parents.js; with its 'watch' and 'warn' comes nest: that nest's id), 'called' (count, ids),
//                                        'none', 'edge', 'tries' (piece), 'claw' (piece), 'leap' (piece), 'rake' (piece, x, z: its claws strike the wood, each time), 'top' (it has caught hold of the top and looks over) and 'lands', 'lean' (piece), 'leant' (piece, times), 'through', 'way in', 'head in', 'lit' (by), 'faced' (by), 'goes', 'gone', 'struck' (left), 'falls' (x, z, kg), 'off', 'shut in', 'way out', 'let out' (a wild one inside a ring as it closes); and of a heavy one 'step' (side, x, z, kg) as each foot comes down
//   isle.hit(id, { harm, from: { x, z }, push }) -> true if there is such a one     it is struck: it flinches, a light one runs, one badly hurt limps and goes for good; at none it falls, and lies as the wild ones do. No blood
//   isle.scareOff(id, from, why, secs)   it takes fright and goes, away from there, and minds nobody for so long
//   isle.hunters(x, z, r) -> [{ id, kind, name, x, z, off, mind, health, siege }], the nearest first: every hunter with somebody or the lab in mind
import { MIND, WORD as WORDS } from '../ecosystem-rt/mindrules.js?v=9';
import { hash01, BLOW } from './driver.js?v=10';
import { nameOf as calledOf } from '../ecosystem-rt/story.js?v=34';
import { capsuleOf } from '../ecosystem-rt/physics.js?v=36';

// what is drawn, and how: a leap at the fence (where there is no wall to measure: metres up as a share of its hips' height, metres on, degrees its body comes up. At a wall: as high as it takes for its mouth to be `over` the points, `past` its middle, whatever its size and the wall's; `hold`: seconds into the leap when it catches the top, lets go, and is down), claws on the wood (degrees up), a big one's weight against the wall (metres on, degrees down), and how long a look takes to come round (seconds). A blow at somebody (strike): its Attack begins so many seconds before it is there (`told`, or as soon as it is known), so far in that its jaws have closed so many after (`shut`). One whose head stays above you in that clip goes down at the hips too, its tail up: its jaws come to so high over your feet (`chest`), by at most so many degrees (`tip`), in so long (`down`), and up again (`up`: from, to)
export const DRAWN = { leap: { up: 1.08, on: 0.35, tip: 26, at: [0.12, 0.62], over: 0.2, past: 0.14, most: 2.3, hold: [0.42, 1.04, 1.38] }, claw: { tip: 17, up: 0.1, blow: BLOW, at: [0.65, 2.15] }, lean: { on: 0.075, tip: 5 }, strike: { on: 0.12, jaws: 0.45, told: 0.3, shut: 0.18, chest: 1.25, tip: 9, down: 0.24, up: [0.1, 0.6] }, face: 1.5, up: 0.55, heavy: 1500, /* (eating at a rack: seconds till its mouth is there, and more a metre of it; one longer than `low` has its head down to it) */ eats: { reach: 0.5, perMetre: 0.08, low: 4 } };
const STAND = { shut: 'eyes', out: 'eyes', watch: 'eyes', stop: 'low', stalk: 'low', crouch: 'low', edge: 'eyes', look: 'smell', circle: 'smell', at: 'eyes', test: 'claw', press: 'smell', follow: 'eyes', snatch: 'smell', nose: 'eyes', peek: 'eyes', leap: 'claw', strike: 'eyes', over: 'smell', fetch: 'eyes', eat: 'hand', lean: 'eyes', prowl: 'smell', in: 'eyes', head: 'smell', flinch: 'flinch', warn: 'warn', giveway: 'eyes', leave: 'eyes', come: 'eyes', back: 'eyes', off: 'eyes', lunge: 'eyes', drive: 'eyes', shove: 'eyes' };
const LOOKS = new Set(['watch', 'stop', 'stalk', 'crouch', 'follow', 'snatch', 'press', 'nose', 'peek', 'edge', 'at', 'over', 'head', 'warn', 'lunge', 'drive', 'back', 'circle', 'lean', 'leap']);
const clamp = (x) => Math.max(0, Math.min(1, x)), smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); }, DEG = Math.PI / 180;

export function makeMinding({ L, SPECIES, nameOf, heightAt, post, bodyOf, mouth, wall = () => null }) {
  const half = L.world / 2, K = new Map(), fns = [], things = new Map(), food = new Map(), people = []; let running = false, scare = null, base = null, F = null, heard = 0, wait = [], items = [], nextId = 1, sinceTold = 9, fallen = false, ways = null;
  const send = (m) => { if (running && scare !== null) post({ type: 'mind', ...m }); }, sentThing = (t) => ({ id: t.id, x: t.x + half, y: t.z + half, r: t.r, kind: t.kind, force: t.force });
  const sentFood = (f) => ({ id: f.id, x: f.x + half, y: f.z + half, r: f.r, piece: f.piece, s: f.s });
  // (a heading of the page's, 0 along +z, as an animal's h in the simulation, and the other way about: the same sum)
  const turned = (h) => Math.atan2(Math.cos(h), Math.sin(h)), baseSent = () => base && { x: base.x + half, y: base.z + half, r: base.r, cut: base.cut === undefined ? undefined : turned(base.cut), solid: (base.solid || []).map((s) => [s[0] + half, s[1] + half, s[2]]) };
  const all = () => { send({ scare, base: baseSent(), down: fallen }); for (const t of things.values()) send({ thing: sentThing(t) }); for (const f of food.values()) send({ smell: sentFood(f) }); };
  const card = (m) => { const a = items.find((q) => q.id === m.id), sp = SPECIES[m.k], k = K.get(m.id); return { id: m.id, kind: sp.id, name: a ? nameOf(a) : sp.name, called: calledOf(m.id), x: a ? a.x : m.x, z: a ? a.z : m.z, heading: a ? Math.PI / 2 - a.h : 0, len: a ? a.len : 0, kg: a ? a.kg : 0, ph: (k && k.ph) || m.ph, mind: WORDS[(k && k.ph) || m.ph] || 'watching', who: m.who, siege: m.siege, health: m.health }; };
  const list = () => (F ? F.mine.filter((m) => !m.over).map(card) : []);
  const api = {
    rules: MIND, setting(s) { if (s === undefined) return scare; if (s === scare) return scare; if (s === null) { send({ scare: null, dismiss: true }); scare = null; return null; } scare = s; all(); return scare; },
    base(b) { if (b) { base = { ...(base || {}), ...b }; send({ base: baseSent() }); } return base; },
    call({ kind = 'raptor', n = 1, bold = true, not = 0, id = 0, ids, from, first, quiet, follow, takes } = {}) { send({ call: { kind, n, bold, not, id, ids, from, first, quiet, follow, takes: takes && { x: takes.x + half, y: takes.z + half, piece: takes.piece || null } } }); }, dismiss() { send({ dismiss: true }); },
    add({ x, z, r = 6, kind = 'light', force = 1 }) { const t = { id: 'm' + nextId++, x, z, r, kind, force }; things.set(t.id, t); send({ thing: sentThing(t) }); return t.id; },
    move(id, o) { const t = things.get(id); if (!t) return false; if (Object.keys(o).every((k) => Math.abs(o[k] - t[k]) < 0.3 || o[k] === t[k])) return true; Object.assign(t, o); send({ thing: sentThing(t) }); return true; }, remove(id) { if (things.delete(id)) send({ noThing: id }); }, things: () => [...things.values()].map((t) => ({ ...t })),
    taken(x, z) { send({ taken: { x: x + half, y: z + half } }); },
    down(on) { fallen = !!on; send({ down: fallen }); }, list, of: (id) => list().find((m) => m.id === id) || null, words: WORDS,
    mouth(id) { const r = bodyOf(id), at = r && r.body && r.body.o.visible && mouth ? mouth.at(r.body) : null; if (at) return { x: at[0], y: at[1], z: at[2] }; const a = items.find((q) => q.id === id); return a ? { x: a.x + Math.cos(a.h) * a.len * 0.45, y: a.y + a.len * 0.25, z: a.z + Math.sin(a.h) * a.len * 0.45 } : null; }, head: (id) => api.mouth(id),
    on(fn) { fns.push(fn); return () => fns.splice(fns.indexOf(fn), 1); },
  };
  const there = (id) => items.some((a) => a.id === id && !a.swim);
  function hit(id, { harm = 10, from = null, push = 0 } = {}) { if (!there(id)) return false; const a = items.find((q) => q.id === id), f = from || { x: a.x, z: a.z }; first(); send({ hit: { id, harm, x: f.x + half, y: f.z + half, push } }); return true; }
  function scareOff(id, from = null, why = '', secs = 0) { if (!there(id)) return false; const a = items.find((q) => q.id === id), f = from || { x: a.x + Math.cos(a.h), z: a.z + Math.sin(a.h) }; first(); send({ off: { id, x: f.x + half, y: f.z + half, secs, why } }); return true; }
  // ---- food that smells ----
  function smell(o, id = null) { if (o === null) { if (food.delete(id)) send({ noSmell: id }); return null; } const f = food.get(o.id) || { id: o.id || 's' + nextId++, r: 0.4, piece: 1, s: 0, at: null }; Object.assign(f, o, { id: f.id }); food.set(f.id, f); send({ smell: sentFood(f) }); return f.id; }
  function first() { if (scare === null) api.setting('friendly'); }          // (a page that strikes one before it has said how scary it is)
  const hunters = (x, z, r = 40) => list().map((m) => ({ ...m, off: Math.hypot(m.x - x, m.z - z) })).filter((m) => SPECIES.find((s) => s.id === m.kind).meat && m.off < r).sort((p, q) => p.off - q.off);

  // ---- what the simulation is told of people (index: each keeps his place; `h`: which way he looks, a heading of the page's) ----
  function tellPeople(L2, facing, dt) {
    if (!(dt > 0)) return; for (let i = 0; i < Math.max(L2.length, people.length); i++) { const q = L2[i]; if (!q) { people[i] = null; continue; } const p = people[i] || (people[i] = { x: q.x, y: q.y, z: q.z, vx: 0, vz: 0, h: 0 }), vx = (q.x - p.x) / dt, vz = (q.z - p.z) / dt, k = Math.hypot(vx, vz) > 12 ? 0 : 1, w = Math.min(1, dt * 5); p.vx += (vx * k - p.vx) * w; p.vz += (vz * k - p.vz) * w; p.x = q.x; p.y = q.y; p.z = q.z; if (facing && facing[i] !== undefined) p.h = facing[i]; }
    if (scare === null || (sinceTold += dt) < 0.25) return; sinceTold = 0; send({ people: Array.from(people, (p) => (p ? [p.x + half, p.z + half, p.vx, p.vz, turned(p.h)] : null)) });
  }
  // ---- what it says back (island.js onMsg): kept till the drawing has come to that tick ----
  function heardOf(M, tick) {
    if (!M) { F = null; return; } F = M; for (const q of M.log) if (q.n > heard) { heard = q.n; wait.push(q); }
    for (const m of M.mine) { let k = K.get(m.id); if (!k) K.set(m.id, k = { id: m.id, q: [], ph: '', at: 0, until: 0, up: 0, look: null, tip: 0, on: 0 }); const l = k.q.length ? k.q[k.q.length - 1] : k; if (l.ph !== m.ph || l.at !== m.at) k.q.push({ ph: m.ph, at: m.at, until: m.until }); k.m = m; k.seen = tick; }
    for (const k of K.values()) if (k.seen !== tick && !k.gone) { k.gone = true; k.q.push({ ph: '', at: tick, until: 0 }); } else if (k.seen === tick) k.gone = false;
  }
  let items2 = null; const nearestTo = (a) => { let b = null, d = 40; for (const p of people) if (p) { const o = Math.hypot(p.x - a.x, p.z - a.z); if (o < d) { d = o; b = p; } } return b; };
  // ---- each frame, before the animals' clips are chosen: what each is at by the tick that is drawn (t), and the mood it stands or goes in ----
  function before(L2, t, dt) {
    items = L2; while (wait.length && wait[0].tick <= t + 0.5) { const q = wait.shift(); if (q.what === 'eats' && food.has(q.smell)) { const f = food.get(q.smell); f.s = Math.min(f.s, q.left * f.piece); } if (q.piece && K.has(q.id)) K.get(q.id).piece = q.piece; for (const fn of [...fns]) fn(q); } if (!K.size) return; const byId = (items2 = new Map(L2.map((a) => [a.id, a])));
    for (const k of K.values()) {
      const a = byId.get(k.id); while (k.q.length && k.q[0].at <= t) { const p = k.q.shift(); k.ph = p.ph; k.at = p.at; k.until = p.until; } if (!a) { if (k.gone) K.delete(k.id); continue; }
      const ph = k.ph, still = a.v < 0.15, m = k.m, D = DRAWN.strike, off = ph === 'strike' ? Math.max(0, D.shut - (t - k.at) / 2) : k.q.length && k.q[0].ph === 'strike' ? D.shut + (k.q[0].at - t) / 2 : Infinity; k.t = t; a.blow = off <= D.shut + D.told ? off : undefined; if (!ph) { k.up = clamp(k.up - dt / DRAWN.up); k.tip *= Math.exp(-dt * 6); k.on *= Math.exp(-dt * 6); if (k.gone && k.up <= 0 && !k.q.length) { K.delete(k.id); continue; } a.mi = k; continue; }
      a.mi = k; const low = ph === 'stalk' || ph === 'circle' || ph === 'in' || ph === 'prowl' || ph === 'head' || ph === 'at' || ph === 'nose' || ph === 'follow'; a.mood = still ? (ph === 'eat' && a.len > DRAWN.eats.low ? 'heap' : STAND[ph] || 'eyes') : ph === 'lunge' || ph === 'shove' ? 'chase' : low && a.v < (a.len > 5 ? 1.12 : 0.8) ? 'stalk' : 'goes';
      // (whom it looks at: him, where he is this frame; else the place the simulation has it look at)
      const p = ph === 'leap' ? nearestTo(a) : m.who >= 0 && people[m.who] ? people[m.who] : null, at = LOOKS.has(ph) ? (p ? { x: p.x, y: p.y + DRAWN.face, z: p.z } : { x: m.lx, y: heightAt(m.lx, m.lz) + DRAWN.face, z: m.lz }) : null, far = at ? Math.hypot(at.x - a.x, at.z - a.z) : 0, fk = far > 0.1 ? Math.max(1, a.len * 0.9 / far) : 1;
      k.up = clamp(k.up + (at && far > 0.5 ? (ph === 'leap' ? dt * 2.5 : dt) : -dt) / DRAWN.up); if (at) { const g = { x: a.x + (at.x - a.x) * fk, y: at.y, z: a.z + (at.z - a.z) * fk }; if (!k.look) k.look = g; else { const s = 1 - Math.exp(-dt * 5); k.look.x += (g.x - k.look.x) * s; k.look.y += (g.y - k.look.y) * s; k.look.z += (g.z - k.look.z) * s; } }
    }
    for (const id of [...K.keys()]) if (!K.get(id)) K.delete(id);
  }
  // ---- a heavy one's feet coming down, wherever it is (seen or not): of every one of his walks the left at the clip's start, the right at its half (rigs/night/danger/rig/feet.mjs) ----
  const STRIDE = { Walk: [0, 0.487], Stalk: [0, 0.487], Run: [0, 0.48], Limp: [0, 0.55] };
  function tread(pose, clips) {
    if (!fns.length || !items2) return; for (const k of K.values()) { const a = items2.get(k.id); if (!a) continue; if (a.blow !== undefined) bites(k, a, pose.get(k.id), clips); else { k.bite = null; if (k.ph === 'test' || k.ph === 'leap') blows(k, a, pose.get(k.id), clips); } }
    for (const k of K.values()) { const a = items2.get(k.id), p = a && a.kg > DRAWN.heavy && pose.get(k.id), F = p && p.a && STRIDE[p.a.clip], c = F && clips[a.model]; if (!c || a.v < 0.1) { k.stride = null; continue; } const u = p.a.t / c.clips[p.a.clip][0], w = k.stride; k.stride = u; if (w === null || w === undefined || p.a.w < 0.4) continue; const side = u < w - 0.5 ? 0 : w < F[1] && u >= F[1] ? 1 : -1; if (side >= 0) { const q = { what: 'step', id: k.id, side, x: a.x + Math.cos(a.h) * a.len * 0.05, z: a.z + Math.sin(a.h) * a.len * 0.05, kg: a.kg, k: p.a.clip === 'Run' ? 1 : 0.8 }; for (const fn of [...fns]) fn(q); } }
  }
  // ---- its jaws, as they close on whoever it strikes at: on the frame its head is seen to have come down ----
  function bites(k, a, pose, clips) { const c = pose && pose.a && pose.a.clip === 'Attack' && clips[a.model], u = c ? pose.a.t / c.clips.Attack[0] : null, w = k.bite; k.bite = u; if (u !== null && w !== null && w !== undefined && w < BLOW && u >= BLOW) { const q = { what: 'bites', id: k.id, x: a.x, z: a.z }; for (const fn of [...fns]) fn(q); } }
  // ---- its claws on the wood, on the frame they are seen to strike (its blow's own clip, or the clock for one whose body is not there); and in a leap the moment it has the top, and is down again ----
  function blows(k, a, pose, clips) {
    const s = (k.t - k.at) / 2, was = k.sawAt === k.at ? k.saw : -1, tell = (what) => { const q = { what, id: k.id, piece: k.piece, x: a.x, z: a.z }; for (const fn of [...fns]) fn(q); }, passed = (at) => was < at && s >= at; k.saw = s; k.sawAt = k.at;
    if (k.ph === 'leap') { if (passed(DRAWN.leap.hold[0])) tell('top'); if (passed(DRAWN.leap.hold[2])) tell('lands'); return; }
    const c = pose && pose.a && pose.a.clip === 'Attack' && clips[a.model]; if (!c) { k.blow = null; if (DRAWN.claw.at.some(passed)) tell('rake'); return; }
    const u = pose.a.t / c.clips.Attack[0], w = k.blow; k.blow = u; if (w !== null && w !== undefined && pose.a.w > 0.4 && w < DRAWN.claw.blow && u >= DRAWN.claw.blow) tell('rake');
  }
  // ---- a leap at a wall that stands: how far up and on its body has to be for its mouth to be over the points, its body `tip` degrees up (kept as it is measured: its neck moves) ----
  function overTop(B, a, k, tip) {
    const w = k.piece && wall(k.piece); if (!w) return null; const [ax, ay, az] = w.a, dx = w.b[0] - ax, dz = w.b[2] - az, l = Math.hypot(dx, dz) || 1, u = clamp(((a.x - ax) * dx + (a.z - az) * dz) / (l * l)), off = Math.abs((a.x - ax) * -dz + (a.z - az) * dx) / l, top = ay + (w.b[1] - ay) * u + w.tall + 0.1, m = mouth ? mouth.at(B) : null, h = m ? m[1] - a.y : a.len * 0.42, f = m ? (m[0] - a.x) * Math.cos(a.h) + (m[2] - a.z) * Math.sin(a.h) : a.len * 0.42, c = Math.cos(tip * DEG), s = Math.sin(tip * DEG), Z = DRAWN.leap;
    return { up: Math.max(0.3, Math.min(Z.most, top + Z.over - a.y - (h * c + f * s))), on: Math.max(-0.4, Math.min(1.6, off + Z.past - (f * c - h * s))) };
  }
  const lookOf = (a) => { const k = a.mi; return k && k.look && k.up > 0 ? { x: k.look.x, y: k.look.y, z: k.look.z, up: smooth(k.up) } : null; };
  // (how far it goes down to whoever it strikes at, degrees: from where its mouth is in its clip this frame)
  const dip = (B, a, k) => { const D = DRAWN.strike, p = people[k.m.who], m = p && mouth ? mouth.at(B) : null; if (!m) return 0; const f = (m[0] - a.x) * Math.cos(a.h) + (m[2] - a.z) * Math.sin(a.h); return f > 0.5 ? Math.max(0, Math.min(D.tip, Math.atan2(m[1] - p.y - D.chest, f) / DEG)) : 0; };
  // (how far a blow may throw it on, metres: no farther than till its jaws, and its chest, are at whoever stands or walks right before it: never on into him)
  const roomFor = (a) => { if (!a.sp) return 9; const [S, R] = capsuleOf(a.len, a.sp.shape.body), w = R + MIND.body.you, c = Math.cos(a.h), n = Math.sin(a.h); let g = 9; for (const p of people) { if (!p) continue; const f = (p.x - a.x) * c + (p.z - a.z) * n, l = (p.z - a.z) * c - (p.x - a.x) * n; if (f > 0 && Math.abs(l) < w) g = Math.min(g, f - Math.max(a.len * DRAWN.strike.jaws, S + Math.sqrt(w * w - l * l))); } return Math.max(0, g); };
  // ---- its mouth at the food it stands before: there, a bite, and up again as it is over ----
  function feeds(B, a, k, dt) {
    if (!mouth || !mouth.to) return; const E = DRAWN.eats, f = k.ph === 'eat' && a.v < 0.15 && k.m.smell ? food.get(k.m.smell) : null; if (!f && !(k.eatU > 0)) return; if (f) { const m = f.at ? f.at(a.x + Math.cos(a.h) * a.len * 0.4, a.z + Math.sin(a.h) * a.len * 0.4) : { x: f.x, y: heightAt(f.x, f.z) + 0.15, z: f.z }; if (m) k.eatAt = k.eatAt ? { x: k.eatAt.x + (m.x - k.eatAt.x) * Math.min(1, dt * 5), y: k.eatAt.y + (m.y - k.eatAt.y) * Math.min(1, dt * 5), z: k.eatAt.z + (m.z - k.eatAt.z) * Math.min(1, dt * 5) } : m; }
    k.eatU = clamp((k.eatU || 0) + (f ? dt : -dt) / (E.reach + E.perMetre * a.len)); const there = k.eatU > 0.97; k.eatT = there ? (k.eatT || 0) + dt : 0; mouth.to(B, null, 0, null); if (k.eatU > 0 && k.eatAt) mouth.to(B, k.eatAt, smooth(k.eatU), there ? { t: k.eatT, k: 0.8 } : null); else k.eatAt = null;
  }
  // ---- after its pose is on: the leap that falls short, its weight against the wall ----
  function hold(B, a, dt = 1 / 60) {
    const k = a.mi; if (!k) return; feeds(B, a, k, dt); const s = (k.t - k.at) / 2, F0 = k.F0 ||= { tip: 0, up: 0, on: 0 }, W = { tip: 0, up: 0, on: 0 }, hip = a.len * 0.27; let quick = 5;
    const over = k.ph === 'leap' ? overTop(B, a, k, DRAWN.leap.tip) : null;
    if (over) { const [on, let1, down] = DRAWN.leap.hold, e = s < on ? Math.sin(clamp((s - 0.1) / (on - 0.1)) * Math.PI / 2) : s < let1 ? 1 : 1 - clamp((s - let1) / (down - let1)) ** 2, slip = clamp((s - on) / (let1 - on)), grip = s > on && s < let1 ? 1 : 0; W.up = e * (over.up - 0.14 * slip * slip + grip * 0.025 * Math.sin(s * 27)); W.on = e * over.on; W.tip = -e * (DRAWN.leap.tip + grip * 2 * Math.sin(s * 23)); quick = 26; }
    else if (k.ph === 'leap') { const [p, q] = DRAWN.leap.at, u = clamp((s - p) / q); W.up = 4 * u * (1 - u) * DRAWN.leap.up * hip * 1.6; W.on = Math.sin(u * Math.PI) * DRAWN.leap.on; W.tip = -DRAWN.leap.tip * Math.sin(Math.min(1, u * 1.4) * Math.PI * (u < 0.98 ? 0.8 : 0)); quick = 22; }
    else if (k.ph === 'test') { W.tip = -DRAWN.claw.tip * smooth(s / 0.5) * (0.85 + 0.15 * Math.sin(s * 5.2)); W.up = DRAWN.claw.up * smooth(s / 0.5); W.on = 0.12; }
    else if (k.ph === 'lean' && k.until) { const T = MIND.lean.secs, u = clamp(s / T); W.on = a.len * DRAWN.lean.on * smooth(u / 0.45) * (u > 0.86 ? smooth((1 - u) / 0.14) : 1) * (1 + 0.06 * Math.sin(s * 9)); W.tip = DRAWN.lean.tip * smooth(u / 0.45) * (1 - smooth((u - 0.86) / 0.14)); quick = 7; }
    else if (a.blow !== undefined) { const D = DRAWN.strike, on = k.ph === 'strike', u = on ? s - D.shut : -a.blow; if (on) W.on = a.len * D.on * Math.sin(clamp(s / 0.7) * Math.PI); W.tip = dip(B, a, k) * (u < 0 ? smooth(1 + u / D.down) : 1 - smooth((u - D.up[0]) / (D.up[1] - D.up[0]))); quick = 5; F0.tip += (W.tip - F0.tip) * (1 - Math.exp(-dt * 18)); W.tip = F0.tip; }
    const w = 1 - Math.exp(-dt * quick); for (const n in W) F0[n] += (W[n] - F0[n]) * w; if (k.ph === 'strike') F0.on = Math.min(F0.on, roomFor(a)); if (Math.abs(F0.tip) < 0.05 && Math.abs(F0.on) < 0.003 && Math.abs(F0.up) < 0.003) return;
    B.o.position.y += F0.up; B.o.position.x += Math.cos(a.h) * F0.on; B.o.position.z += Math.sin(a.h) * F0.on; B.o.rotateX(F0.tip * DEG); if (F0.tip < 0) { const l = a.len * 0.16 * Math.sin(-F0.tip * DEG); B.o.position.y += l * 0.35; }
  }
  return { api, hit, scareOff, hunters, smell, smells: () => [...food.values()].filter((f) => f.s > 0).map((f) => ({ ...f })), told: heardOf, people(L2, dt) { tellPeople(L2, ways, dt); }, set facing(v) { ways = v; }, before, tread, lookOf, hold, began() { running = true; F = null; wait = []; heard = 0; K.clear(); if (scare !== null) all(); }, dispose() { K.clear(); fns.length = 0; }, own: (id, n) => hash01(id, n, 77) };
}
