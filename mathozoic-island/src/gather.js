// GATHERING, IN THE GAME: walk up to a tree, a boulder, a berry bush or fresh water, and one sign of light says what can be done there. E (or a click, or a tap) and
// it goes: the best axe to hand by itself, a few steps to where the blows are seen, the question on a card beside it (or, with the math off, a ring that fills while the
// key is held), the swings, the fall, and what it gives up the beam into the bar. The parts are others': the island's (labs/dino/island.js: which tree, its fall, its stump,
// what grows back), the Hologram UI Lab's (ask.js the card and the ring, grip.js the swing, beam.js), Mathwood's questions (mathwood-valley/src/math/gathering.js) and
// carry.js. This file is the order they go in; reach.js has its rules, bite.js where the axe meets the bark, bend.js the stoop.
//   const G = makeGather({ ... })          G.math: questions, or the ring
//   G.use()        the key at the sign: true if there was something here to use          G.pressed(x, y, touch) a press at a point of the canvas: true if it was the card's
//   G.before(dt, { move, run, yaw, on })   first each frame -> { move, run, yaw, clip } how you are walked: as you push, or by itself to where you work. on: may you do anything
//   G.update(dt, { H, W })                 after carry.update and the camera: blows, falls, what lies ready, the sign (G.sign: signs.js `use`, or null)
//   G.mate(dt)     your partner while a tree is cut: { to, v, face, look }, or null: their own business
//   G.busy         you are at it: the page leaves your heading and the camera's swing alone         G.draw(renderer), G.warm(renderer)
//   G.more         others who have something here to use, and who work at it by themselves (build.js: a planned fence, a gate): asked for what is here, its sign, the key, how you are walked and where
//                  your partner is. Their things have `use` (and `by`: whose they are, where there are several). They share the one sign, the card and the ring
//   G.bare         what a tree or a boulder says and does while you carry no axe: { sign(t, S), use(t) } (craft.js), or left out: "No axe"
//   G.lying()      what is felled and not yet taken, as heaps for the save: the island does not keep a tree that lies (only its stump), so it is there as logs when the page is
//                  opened again
// ONE JOB AT A TIME (J): 'ask' the card is up, 'come' on the way to where you stand for it, 'work' the swings or the hand in the leaves. Walking off lets go of it at any moment
// before the last blow. A question answered stays answered for that thing (`paid`), and one put away unanswered is the same when you come back (`dealt`).
import * as THREE from 'three';
import { STAND } from '../../pi-nebula/src/player.js';
import { ITEMS, bestTool, swingsFor } from '../../labs/holo-ui/logic.js?v=9';
import { spotOf } from '../../labs/holo-ui/unit.js?v=1';
import { PAGES } from '../../labs/holo-ui/holo.js?v=10';
import { makeAsk } from '../../labs/holo-ui/ask.js?v=15';
import { besideOf, quicken, CUT, WAYS } from '../../labs/holo-ui/swing.js?v=3';
import { piecesOf } from '../../labs/dino/boulders.js?v=11';
import { shapes as stones } from '../../labs/dino/rock.js?v=4';
import { inside, BODY } from '../../labs/dino/walk.js?v=6';
import { TRUNK_SHARE } from '../../labs/dino/jungle.js?v=11';
import { deal, answer, fix } from '../../mathwood-valley/src/math/gathering.js?v=2';
import { askBush } from './berrysum.js?v=11';
import { RULES } from './rules.js?v=13';
import { GOES } from './carry.js?v=30';
import { turnTo } from './people.js?v=18';
import { heardTree, heardStone } from './sounds.js?v=21';
import { toolFor, rocky, inFront, woodOf, rocksOf, stonesOf, berriesOf, swingsBy, swingsWith, tooThick, axeAt, restOf, fallWay, watchFrom, roundTo, offBoots, wrap } from './reach.js?v=22';
import { barkAt, middleOf, stoneAt, makeBite } from './bite.js?v=3';
import { standAt, contact } from './stand.js?v=3';
import { makeBend } from './bend.js?v=3';
import { makeArms } from './arms.js?v=3';
import { isSown } from '../../labs/dino/gather.js?v=6';          // (a bush you planted bears more than a wild one: rules_farm.js)
import { FARM } from './rules_farm.js?v=1';
import { counting } from './counted.js?v=4';
import { bring } from './step.js?v=4';
import { makeHold } from './holdsign.js?v=1';

// how high over the thing's foot the card hangs, metres; the heights over your feet the axe is swung at (grip.js: lower or higher than these the arms do not go)
export const UP = { tree: 1.45, stone: 1.0, site: 1.0, berries: 1.0 }, BLOW = { low: 0.4, high: 1.2 };
const SIDES = [1.1, 0.8, 0.5, -1.1, -0.8, -0.5];       // (at the water: how far you turn from the way the view looks, the best first)
const REST = 1.2, WAIT = 9, HELD_UP = 0.7, SETTLE = 0.26, LOOK = 0.1;              // (seconds: with the key let go, how long till you put the axe down, the blows done still done; the longest walk to where you stand; held up on it; standing before you turn or stoop, as long as player.js fades one clip into the next; between two looks at what is near)
// FROM THE KEY TO THE FIRST BLOW about a second and a quarter (the critics, movement-2: it was three and a half, and a child holding the key let go): a tool goes up, or the hand down, while the last LUNGE metres are
// still walked and the turn is made, all in one; the first blow of a job is drawn quicker than the others (QUICK); and the place is no farther round from the view than NEAR_BY (radians), if there is room. LUNGE: metres, and more for each metre a second you come at; CLOSE: a place at a stone is hardly ever farther off than this (stand.js); TO_HAND: seconds a tool takes into the hand for a job
const LUNGE = [0.7, 0.2], CLOSE = 1.1, QUICK = 0.8, TO_HAND = 0.16, NEAR_BY = [0.9, 1.65];
const BETTER = 'Needs a better axe', WORD = { tree: 'Chop', stone: 'Split', berries: 'Pick', water: 'Drink' }, FULL = 'Full: drop something first', clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a);
const BARK = [0.34, 0.25, 0.16], WOOD = [0.8, 0.62, 0.4], GREY = [0.62, 0.6, 0.55];

// (A PLACE WHERE ORE IS DUG, kind 'site', is ore.js's: it comes by `more`, without `use`, and says what it is itself: { word, gives, face(b, y) as a boulder's, high, blow(edge, how far through), dug(job), asks(question) }.
// Everything else of the work, the question, the ring, where you stand, the pick and your partner, is the boulder's)
export function makeGather({ scene, camera, canvas, input, me, partner, view, ways, carry, sounds, isle, centre, player, math = true, floor, begun = [], saved = () => {} }) {
  const front = new THREE.Scene(), ask = counting(makeAsk(front), { player, saved: () => saved() }) /* (every answer on it counts in the shared levels) */, bend = makeBend(me, floor), V = new THREE.Vector3(), E = new THREE.Vector3(), key = () => (input.touch ? 'Tap' : 'E');
  ask.you = () => (view.own ? null : me.pos);          // (every ring hangs beside you, never over your own head and hands)
  let arms = makeArms(me.c), grip = carry.grip;      // (another body while the slides are still up: G.recast)
  const dealt = new Map(), paid = new Map(), felled = [], bites = []; let J = null, near = null, looked = 0, held = false, ringOver = 0, sizes = { W: 1, H: 1 }, wayOut = null, seed = 1; const press = makeHold({ use: () => { if (!J && near) G.use(); }, drags: (e) => input.drags?.(e) }); try { fix(player); } catch (e) { console.warn('the math levels could not be read', e); }
  for (const { id, ...q } of begun) paid.set(id, q);          // (what you had begun when the page was left: its question is answered, and so many blows are in it)
  const at = (t, up = 1) => V.set(t.x, (t.y ?? floor(t.x, t.z)) + up, t.z).clone(), play = (name, where, size) => sounds.play(name, { at: where, values: size == null ? null : { size } });
  // (whether the island stands still while a question is up: rules.js pauses)
  const still = (on) => { if (RULES.pauses) isle()?.pause(on || document.hidden); };
  const L = () => isle(), numberOf = (id) => +id.slice(1), boulder = (id) => L().boulders?.list.find((s) => s.n === numberOf(id));

  // ── what is here ── (every tenth of a second; which of it the sign is for, every look)
  function here() {
    const I = L(), p = me.pos, out = []; if (!I) return out; const N = I.near(p.x, p.z, 3.2);
    // (a very great palm is cut higher than an axe is swung: about one tree in a hundred, and it is left alone)
    for (const t of N.trunks) if (axeAt(t) && tooHigh(t) < 0.12) out.push({ kind: 'tree', id: t.id, x: t.x, z: t.z, r: t.r, height: t.height, of: t.kind });
    for (const b of N.boulders) if (!b.site && b.size >= RULES.stone.least && b.size <= RULES.stone.most) out.push({ kind: 'stone', id: b.id, x: b.x, z: b.z, r: b.r, heading: b.heading, half: b.half, size: b.size, high: b.height });
    for (const b of N.bushes) if (b.berries) out.push({ kind: 'berries', id: b.id, x: b.x, z: b.z, y: b.y, r: b.r, height: b.height, reach: 1.1 });
    if (100 - carry.vital.drink >= RULES.thirsty) { const w = carry.fresh(1.3); if (w) out.push({ kind: 'water', id: 'water', x: w.x, z: w.z, y: w.level, level: w.level, r: 0.15, reach: 1.3, last: 0.4 }); }
    // (what is felled and split and not yet taken, and what you put down)
    for (const f of felled) if (f.n > 0 && f.places) { if (f.lies) { const { from: a, to: b, r0, r1 } = f.lies; out.push({ kind: 'left', id: f.id + f.id2, f, x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, r: (r0 + r1) / 2, heading: Math.atan2(b[0] - a[0], b[2] - a[2]), half: Math.hypot(b[0] - a[0], b[2] - a[2]) / 2 }); } else for (const q of f.places) out.push({ kind: 'left', id: f.id + f.id2, f, x: q.x, z: q.z, r: q.r }); }
    for (const q of carry.ground.list) if (!q.going && Math.hypot(q.x - p.x, q.z - p.z) < 3) out.push({ kind: 'heap', id: 'heap' + q.x + q.z, p: q, x: q.x, z: q.z, r: 0.25, last: q.fresh ? 3 : 0 });          // (what you put down to have room for this tree is not the next thing you pick up)
    for (const m of G.more) m.here(p, out);
    return out;
  }
  const things = { list: [] }; const what = { tree: 'wood', stone: 'rock', berries: 'berries' }, gives = (t) => t.gives || what[t.kind], wayOf = (t) => WAYS[toolFor(t)] || WAYS.axe, full = (id) => !!id && carry.fits(id, 1) === 0;          // (nothing comes of a stump: clear.js)
  function signOf(t) {
    if (!t) return null; const touch = input.touch, S = { key: key(), text: '', dull: false, up: 0, aside: 12, at: null };
    if (t.use) { S.beast = t.beast; const s = by(t).sign(t, S); if (s && !s.at) s.at = E.set(t.x, (t.y ?? floor(t.x, t.z)) + 0.9, t.z).clone(); /* (a part that does not say where: over the thing itself. With none, signs.js stopped every frame) */ return s; }
    if (t.kind === 'left' || t.kind === 'heap') { const id = t.kind === 'left' ? t.f.id2 : t.p.id; S.text = full(id) ? FULL : 'Pick up the ' + (ITEMS[id]?.name || id).toLowerCase(); const s = side(t); S.at = E.set(s[0], floor(s[0], s[1]) + 0.55, s[1]).clone(); return S; }
    if (t.kind === 'water') { S.text = WORD.water; S.at = E.set(t.x, t.level + 0.5, t.z).clone(); return S; }
    const kind = toolFor(t), axe = kind && bestTool(carry.inv, kind); S.text = t.word || WORD[t.kind]; if (tooThick(t, axe)) { S.text = BETTER; S.dull = true; } else if (full(gives(t))) { S.text = FULL; } else if (kind && !axe) { S.text = 'No ' + kind; S.dull = true; } else if (!G.math) { if (touch) S.key = 'Hold'; else S.text = 'Hold to ' + S.text.toLowerCase(); }
    // (no axe, no pick: what one takes, and once you have that, the making of it: craft.js)
    if (kind && !axe && G.bare) G.bare.sign(t, S);
    const s = side(t), y = floor(t.x, t.z), up = t.kind === 'tree' ? 1.35 : rocky(t) ? clamp(t.high + 0.15, 0.7, 1.5) : clamp(t.height * 0.75, 0.8, 1.3); S.at = t.kind === 'tree' ? E.set(t.x, y + up, t.z).clone() : E.set((s[0] + t.x) / 2, y + up, (s[1] + t.z) / 2).clone(); S.aside = 16; return S;
  }
  const by = (t) => t.by || G.more.find((m) => m.use && t.use) || null, others = () => G.more.some((m) => m.busy);
  const side = (t) => { const [m, ox, oz] = inside(t, me.pos.x, me.pos.z, 0); return m > 0 ? [me.pos.x, me.pos.z] : [me.pos.x + ox * m, me.pos.z + oz * m]; };

  const tooHigh = (t) => { const I = L(), s = I.felled.spotOf(numberOf(t.id)); return s ? s.y + I.felled.upOf(s) - floor(t.x, t.z) - BLOW.high : 0; };

  // ── where to stand, and where the blow goes ── the thing's own surface at the height of the blow, on the side the axe comes to, from a bearing b
  function aimAt(t, b) {
    const I = L(); let T, y, reach; if (t.kind === 'tree') { const s = I.felled.spotOf(numberOf(t.id)), C = I.felled.cutOf(s.kind, s.hi), m = middleOf(C, s); y = m[1]; T = { x: m[0], z: m[2], y, radius: C.face.r * s.size }; reach = (c, h) => barkAt(C, s, c, h); T.s = s; T.C = C; }
    else { const s = t.kind === 'site' ? t : boulder(t.id), g = floor(s.x, s.z); y = t.seam ?? g + clamp(t.high * 0.6, 0.3, 0.75); T = { x: s.x, z: s.z, y, radius: t.r }; reach = faceOf(t); }
    let spot = null; for (let i = 0; i < 3; i++) { spot = grip.spot(b, T); T.side = contact(spot[2], wayOf(t)); const g = floor(spot[0], spot[1]); T.high = clamp(y, g + BLOW.low, g + BLOW.high); T.radius = Math.max(0.05, reach(T.side, T.high)); }
    // (grip.js has the blow CUT over the foot it is given)
    T.miss = Math.abs(T.high - y); T.y = T.high - CUT; T.b = b; T.spot = grip.spot(b, T); return T;
  }
  const room = (x, z, t, all = false) => { const I = L(); return !ways.near(x, z).some((s) => (all || !(Math.abs(s.x - t.x) < 0.01 && Math.abs(s.z - t.z) < 0.01)) && !(s.site && s.low) && inside(s, x, z, BODY + 0.02)[0] > 0) && I.waterDepthAt(x, z) < 0.5 && Math.abs(floor(x, z) - floor(t.x, t.z)) < 0.9 + 0.3 * t.r; }, canStand = (x, z, t, all) => room(x, z, t, all) && Math.hypot(partner.pos.x - x, partner.pos.z - z) > 0.95;
  const faceOf = (t) => { if (t.face) return t.face; const s = boulder(t.id); return (b, y) => stoneAt(stones, s, b, y); };
  // (a boulder is wide and flat: you stand clear of it, an axe's reach from its face, stand.js. One so shut in by others that there is no such place: as to a trunk)
  const byStone = (t, not = []) => { const s = t.kind === 'site' ? t : boulder(t.id); return standAt({ x: s.x, z: s.z, way: wayOf(t), face: faceOf(t), high: t.high, foot: floor, clear: (x, z) => canStand(x, z, t, true), from: [me.pos.x, me.pos.z], view: view.own ? null : view.yaw, reach: grip.span, blow: BLOW, not, looks: t.looks ?? null, at: t.seam ?? null, close: CLOSE }); };
  function standFor_(t) {
    if (rocky(t)) { const T = byStone(t); if (T) return T; }
    const own = Math.atan2(me.pos.x - t.x, me.pos.z - t.z); if (t.kind === 'berries' || t.kind === 'water') return null;
    const good = (b) => { const T = aimAt(t, b), [x, z] = T.spot; return canStand(x, z, t) && T.miss < 0.12 ? T : null; }; const seen = view.own ? null : view.yaw + Math.PI; let T = null;
    if (seen == null) { for (const k of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1]) if ((T = good(own + k))) break; } else { const b = beside(seen, own, (q) => !!good(q)); T = good(b); }
    return T || aimAt(t, own);
  }

  // (seen from the side, by the shortest way round: NEAR_BY; no room there: swing.js looks farther)
  const beside = (seen, own, ok) => { const now = clamp(wrap(seen - own), ...NEAR_BY); return ok(seen - now) ? seen - now : besideOf(seen, own, ok); };

  // (a tree you have begun: where you stood for it, so the next blow goes into the same notch)
  const again = (t) => { const p = paid.get(t.id); if (!p || p.b == null || t.kind !== 'tree') return null; const T = aimAt(t, p.b); return T.miss < 0.12 && canStand(T.spot[0], T.spot[1], t) ? T : null; };

  // ── the job ──
  function begin(t) {
    if (J || grip.busy || bend.on) return true; const id = gives(t), kind = toolFor(t);
    if (t.use) { by(t).use(t); return true; }
    if (t.kind === 'heap') { if (full(t.p.id)) carry.room(); else carry.ground.lift(t.p); return true; }
    if (t.kind === 'left') { if (full(t.f.id2)) carry.room(); else gain(t.f); return true; }
    if (t.kind === 'water') { J = { t, state: 'come', auto: true, time: 0 }; J.to = toWater(t); return true; }
    if (kind && G.bare && !bestTool(carry.inv, kind)) { G.bare.use(t); return true; }
    if (tooThick(t, bestTool(carry.inv, kind))) return true; if (full(id)) { carry.room(); return true; }
    if (kind) { const axe = bestTool(carry.inv, kind); if (!axe) return true; if (carry.hand !== axe) { carry.hold(axe); play('to hand', at(me.pos, 1)); } }
    J = { t, state: 'come', auto: G.math, time: 0, done: 0, into: 0, wait: REST, seed: seed++ }; if (t.kind === 'berries') J.to = toBush(t); else { J.T = again(t) || standFor_(t); J.to = J.T.spot; }
    const p = paid.get(t.id), foot = at(t, 0); J.foot = foot;
    if (G.math && !p && !t.free) {
      let q = dealt.get(t.id); if (!q) { bring(player, t.kind === 'site' ? 'ore' : t.kind, { big: t.kind === 'tree' && t.r > RULES.cuts.axe /* (one that only a better axe goes through) */ }); q = deal(player, t.kind === 'site' ? 'ore' : t.kind, { rand: Math.random }); if (t.asks) q = t.asks(q); if (t.kind === 'berries') q = askBush(q, { n: bushGives(t.id, t.height) }); } dealt.set(t.id, q); J.state = 'ask'; J.q = q; J.wide = t.r; still(true); play('card opens');
      ask.open({ at: foot, up: UP[t.kind], wide: J.wide, who: () => (view.own ? null : me.pos), to: { x: J.to[0], z: J.to[1] }, q, pick: (i, how) => { answer(player, q, i, { ms: how.ms, helped: how.helped, now: Date.now() }); saved(); play(how.right ? 'right' : 'wrong'); }, left: () => { still(false); play('card shuts'); if (J && J.q === q) J = null; },
        done: () => { still(false); play('card shuts'); if (!J || J.q !== q) return; dealt.delete(t.id); paid.set(t.id, { swings: q.chops ? swingsFor(q.chops) : null, chops: q.chops, done: 0 }); go(); } });
    } else go();
    return true;
  }
  // (answered, or no question to answer: to work as soon as you stand there)
  function go() {
    const t = J.t; let p = paid.get(t.id); J.state = 'come'; J.time = 0; J.stuck = false; J.on = J.not = null; if (t.kind === 'berries') { if (!G.math) ring(t); return; } if (!p) paid.set(t.id, p = { swings: null, chops: null, done: 0 });
    J.swings = swingsWith((p && p.swings) || t.swings || swingsBy(t.kind, t.kind === 'tree' ? t.r : t.size || 0), bestTool(carry.inv, toolFor(t))); J.chops = p ? p.chops : null;
    // (begun with another tool: as far through it as it was)
    if (p.of && p.of !== J.swings) p.done = Math.min(J.swings - 1, Math.floor(p.done * J.swings / p.of)); p.of = J.swings; J.done = p.done; ring(t);
  }
  function ring(t) { ringOver = 0; ask.count({ at: J.foot, wide: 0, ringUp: () => (view.own ? 1.3 : t.kind === 'tree' ? 2.0 : (t.high || t.height) + 0.35) }); fill(); }
  function fill() { const n = J.swings || 12, part = J.t.kind === 'berries' ? J.into : clamp((J.done + J.into) / n), done = Math.floor(part * n + 1e-6), c = J.chops, num = c ? Math.round(done * c / n) : G.math ? '' : null; J.part = part; ask.fill(part, { ticks: c && c <= 36 ? c : n, number: num, word: c ? (num === 1 ? 'chop' : 'chops') : '' }); }
  const letGo = () => { if (!J) return; if (ask.isOpen) { ask.shut(); if (!J || J.state === 'ask') return; } const p = paid.get(J.t.id); if (p) { p.done = J.done; saved(); } if (J.bite) J.bite.to(p ? J.done / J.swings : 0); ask.ringOff(); quiet(); if (grip.busy) grip.stop(); if (bend.on) bend.stop(); stay(J.t); J = null; };

  // ── walking there ── to a place, round the thing itself; then the last of the way as the axe comes up (the feet are stepped to their places by grip.js)
  function toWater(t) {
    const dx = t.x - me.pos.x, dz = t.z - me.pos.z, d = Math.hypot(dx, dz), I = L(); if (d < 0.05) return [me.pos.x, me.pos.z, me.heading]; const yaw = Math.atan2(dx, dz), wet = (x, z, a) => I.waterDepthAt(x + Math.sin(a) * 0.45, z + Math.cos(a) * 0.45) > 0.13;
    // (the first place the hand reaches water from; or on by half a metre at most, the shoes hardly wet, to where you can stand side-on to the view, the left hand, which drinks, toward it)
    let to = null, first = null, best = 9; for (let s = 0; s <= d + 1.4 && best > 0; s += 0.08) {
      const x = me.pos.x + dx / d * s, z = me.pos.z + dz / d * s; if (first != null && (view.own || s - first > 0.5 || I.waterDepthAt(x, z) > 0.1)) break; if (t.level - floor(x, z) <= -0.35 || !wet(x, z, yaw)) continue;
      if (first == null) { first = s; to = [x, z, yaw]; } if (view.own) break; const k = SIDES.findIndex((k) => Math.abs(wrap(view.yaw + k - yaw)) < 1.5 && wet(x, z, view.yaw + k)); if (k >= 0 && k < best) { best = k; to = [x, z, view.yaw + SIDES[k]]; }
    }
    return to || [me.pos.x + dx / d * Math.max(0, d - 0.35), me.pos.z + dz / d * Math.max(0, d - 0.35), yaw];
  }
  function toBush(t) { const own = Math.atan2(me.pos.x - t.x, me.pos.z - t.z), far = t.r * 0.72 + 0.36, at = (b) => [t.x + Math.sin(b) * far, t.z + Math.cos(b) * far, b + Math.PI], ok = (b) => { const p = at(b); return canStand(p[0], p[1], t); }; if (!view.own) { const b = beside(view.yaw + Math.PI, own, ok); if (ok(b)) return at(b); } for (const k of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 3]) if (ok(own + k)) return at(own + k); return at(own); }
  function steer(dt) {
    let [x, z, yaw] = J.to; const t = J.t, q = J.on ||= { x: me.pos.x, z: me.pos.z, t: 0 }; let dx = x - me.pos.x, dz = z - me.pos.z, d = Math.hypot(dx, dz); J.time += dt; J.there = false;
    // (held up on the way: most of a second without getting on is enough to know. At a boulder another place is tried; else it is done from here, if this is near enough)
    q.t = me.turning?.on || d < (J.T ? 0.3 : 0.1) ? 0 : q.t + dt; if (Math.hypot(me.pos.x - q.x, me.pos.z - q.z) > 0.08) { q.x = me.pos.x; q.z = me.pos.z; q.t = 0; }
    if (q.t > HELD_UP && !J.stuck) { q.t = 0; (J.not ||= []).push([x, z]); const T = rocky(t) && J.not.length < 4 && byStone(t, J.not); if (T) { J.T = T; J.to = T.spot; [x, z, yaw] = J.to; dx = x - me.pos.x; dz = z - me.pos.z; d = Math.hypot(dx, dz); } else J.stuck = true; }
    const R = t.r + (t.half || 0) + BODY + 0.12, k0 = clamp(((t.x - me.pos.x) * dx + (t.z - me.pos.z) * dz) / (d * d || 1)), off = Math.hypot(me.pos.x + dx * k0 - t.x, me.pos.z + dz * k0 - t.z), barred = d > 0.05 && (rocky(t) ? through(t, x, z) : t.kind === 'tree' && off < R && k0 > 0.02 && k0 < 0.98);
    // (the last of the way is one step with the tool going up: swing. You walk on while it is still coming to your hand)
    const lunge = LUNGE[0] + LUNGE[1] * me.speed, bush = t.kind === 'berries'; if ((J.T || bush) && J.state === 'come' && d < (bush || grip.g >= 1 ? lunge : 0.3) && (!barred || d < 0.3 || t.kind === 'tree' /* (round it: onTo) */)) { J.there = true; return { move: { x: 0, y: 0, mag: 0 }, run: false, yaw }; }
    // (both feet are down first, the walk's last step faded out, and only then the turn: a shoe that is up when a turn or a stoop begins stays up. The last short way at a
    // trunk or a stone is the axe's own: grip.js steps the feet there)
    const near = J.T ? 0.3 : 0.1; if (d < near || ((J.stuck || J.time > WAIT) && d < 0.7)) { J.still = me.speed < 0.15 ? (J.still || 0) + dt : 0; const set = J.still > SETTLE || !!me.turning?.on; J.there = set && Math.abs(wrap(yaw - me.heading)) < 0.15 && !me.turning?.on; return { move: { x: 0, y: 0, mag: 0 }, run: false, yaw, face: set ? yaw : null }; } J.still = 0;
    if (J.stuck || J.time > WAIT) { J.lost = J.state === 'come'; return { move: { x: 0, y: 0, mag: 0 }, run: false, yaw }; }
    let ax = x, az = z; if (t.kind === 'tree' || rocky(t)) { if (barred) { const a = Math.atan2(me.pos.x - t.x, me.pos.z - t.z), b = Math.atan2(x - t.x, z - t.z), c = a + clamp(wrap(b - a), -0.6, 0.6), m = Math.max(R + 0.05, Math.min(Math.hypot(me.pos.x - t.x, me.pos.z - t.z), R + 0.4)); ax = t.x + Math.sin(c) * m; az = t.z + Math.cos(c) * m; } }
    const v = J.T && J.state === 'come' ? Math.min(2, 1.1 + d * 3) : Math.min(1.7, 0.3 + d * 3); return { move: { x: 0, y: 1, mag: clamp(v / 1.6 / 1.25, 0.1, 1) }, run: false, yaw: Math.atan2(ax - me.pos.x, az - me.pos.z) };
  }

  // (does the straight way there go through the stone?)
  const through = (t, x, z) => { const n = Math.ceil(Math.hypot(x - me.pos.x, z - me.pos.z) / 0.1); for (let i = 1; i < n; i++) if (inside(t, me.pos.x + (x - me.pos.x) * i / n, me.pos.z + (z - me.pos.z) * i / n, BODY)[0] > 0) return true; return false; };

  // ── before you are walked ──
  const CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'KeyH', 'Escape', 'ArrowLeft', 'ArrowRight', 'Slash'], TURNS = new Set(['ArrowLeft', 'ArrowRight']) /* (they turn Help's pages, and do not walk then) */, NONE = { x: 0, y: 0, mag: 0 }; let wasHelp = false;
  function before(dt, { move, run, yaw, on = true }) {
    aside(ask.isOpen || G.more.some((m) => m.page) || (!!carry.A.low && carry.open) /* (such a page is as wide as the screen, and has an x) */);
    press.step(dt); held = input.held('KeyE') || input.held('Enter') || press.on; if (ask.isOpen) for (const c of CODES) if (input.tap(c)) ask.press(c); input.taken = ask.isOpen && ask.helping ? TURNS : null; carry.numbers = !ask.isOpen; carry.hush = !!ask.ring.want || ask.isOpen || others() || !!carry.asked;          // (asked: the view from above is wanted)
    if (ask.helping !== wasHelp) { wasHelp = ask.helping; if (wasHelp && J) play('help opens'); }
    if (!on || carry.open) letGo(); const push = move.mag > 0.08, out = { move, run, yaw, clip: null, clipSpeed: 1, face: null };
    grip.quick = J && J.T ? TO_HAND : 0;
    if (bend.on) { const u = bend.stepped; if (u != null && J && J.from) onTo(J.to, u); const said = bend.update(dt); if (said) bent(said); if (bend.on) { if (push) { bend.stop(); if (J) letGo(); } if (u == null && J?.to) me.heading = turnTo(me.heading, J.to[2], 5 * dt); return { ...out, move: NONE, run: false, clip: STAND }; } }
    // (an axe at work: the feet are planted, so nothing walks till it is back at the side; a push lets go of it)
    if (grip.busy) {
      const g = grip.job; if (push && !J) grip.stop(); if (push && J && J.state === 'work') { grip.stop(); J.quit = true; }
      if (!g.out && J && J.from) onTo(g.stand, clamp(g.k || 0));
      return { ...out, move: NONE, run: false, clip: STAND };
    }
    for (const m of G.more) { const o = m.before(dt, out, push); if (o) return o; }
    if (J && J.quit) letGo(); if (wayOut) { if (wayOut.h.state === 'falling' && !push) return { ...out, move: NONE, run: false, clip: STAND }; wayOut = null; }
    if (!J) return out; if (push) { letGo(); return out; }
    if (J.state === 'ask' || J.state === 'come') { const s = steer(dt); if (J.lost) { letGo(); return out; } if (J.state === 'come' && J.there) start(); return { ...out, ...s }; }
    return { ...out, move: NONE, run: false };
  }
  // (on a phone on its side the round buttons lie where the card's Help is: they are put by while it is up, or a thumb on Help would change the view)
  let put = false; const aside = (on) => { if (on === put) return; put = on; for (const id of ['eyes', 'bag', 'menu']) { const b = document.getElementById(id); if (b) b.style.visibility = on ? 'hidden' : ''; } };
  // stood where you work: the axe up, or the hand down
  function start() {
    const t = J.t, go = J.auto || held; if (!go) { letGo(); return; } J.state = 'work'; if (t.kind === 'water') { bend.start('drink', { x: me.pos.x + Math.sin(J.to[2]) * 0.42, y: Math.max(t.level, floor(me.pos.x, me.pos.z) - 0.4), z: me.pos.z + Math.cos(J.to[2]) * 0.42 }, { times: 2 }); return; }
    if (t.kind === 'berries') { const b = J.to[2] + Math.PI, r = t.r * 0.62; bend.start('pick', { x: t.x + Math.sin(b) * r, y: t.y + clamp(t.height * 0.6, 0.5, 1.05), z: t.z + Math.cos(b) * r }, { times: G.math ? 2 : 9, step: { to: J.to, sole: grip.sole } }); setOff(J.to); J.into = 0; return; }
    if (J.T.b == null || Math.hypot(J.T.spot[0] - me.pos.x, J.T.spot[1] - me.pos.z) > 1.25) { J.T = aimAt(t, Math.atan2(me.pos.x - t.x, me.pos.z - t.z)); J.to = J.T.spot; } swing();
  }
  // (the last step, half a second of it, goes on out of the pace you came at: fast, that pace over the step's own. At a trunk it is taken round the trunk, never through it: arc)
  function setOff(to) { J.from = [me.pos.x, me.pos.z, me.heading]; const t = J.t, a = Math.atan2(me.pos.x - t.x, me.pos.z - t.z), r = Math.hypot(me.pos.x - t.x, me.pos.z - t.z); J.arc = t.kind === 'tree' ? [a, wrap(Math.atan2(to[0] - t.x, to[1] - t.z) - a), r, Math.hypot(to[0] - t.x, to[1] - t.z) - r] : null; J.fast = Math.min(3, me.speed * 0.5 / Math.max(0.05, Math.hypot(to[0] - me.pos.x, to[1] - me.pos.z))); }
  function onTo(to, u) { const k = ease(u) + J.fast * u * (1 - u) ** 2; const A = J.arc; if (A) { const a = A[0] + A[1] * k, r = A[2] + A[3] * k; me.pos.x = J.t.x + Math.sin(a) * r; me.pos.z = J.t.z + Math.cos(a) * r; } else { me.pos.x = J.from[0] + (to[0] - J.from[0]) * k; me.pos.z = J.from[1] + (to[1] - J.from[1]) * k; } me.heading = wrap(J.from[2] + wrap(to[2] - J.from[2]) * ease(u)); }
  function swing() { const t = J.t, T = J.T, p = paid.get(t.id); if (p) { p.b = T.b; p.side = T.side; } const g = grip.chop({ x: T.x, y: T.y, z: T.z, radius: T.radius }, J.swings - J.done, J.seed + J.done, T.b); quicken(g.plan, QUICK); setOff(g.stand); J.job = g; if (t.kind === 'tree' && !J.bite) { J.bite = bites.find((b) => b.id === t.id && !b.done && !b.falling); if (!J.bite) { J.bite = makeBite(scene, { C: T.C, s: T.s, b: T.side, y: T.high }); J.bite.id = t.id; bites.push(J.bite); } } }
  // what the hand has done, down there
  function bent(said) {
    const t = J && J.t; if (!t) return; const hand = me.c.bones.WristL.getWorldPosition(V.set(0, 0, 0)).clone();
    if (t.kind === 'water') { if (said === 'up') { J.drinking?.h?.stop?.(0.06); J.drinking = play('drink', hand); } if (said === 'sip' && !J.drunk) { J.drunk = true; carry.drink(); } if (said === 'done') { stay(t); J = null; } return; }
    if (said === 'dip' && G.math && !J.got) pick(); if (said === 'done') { if (!J.got) letGo(); else { stay(t); J = null; } }
  }
  // (how many berries that bush gives: what is asked about it is about as many)
  const bushGives = (id, height) => (isSown(numberOf(id)) ? FARM.gives.bush : berriesOf(height));
  function pick() { const t = J.t, b = L().pick(t.id); J.got = true; paid.delete(t.id); if (!b) return; const n = bushGives(t.id, b.height), f = [], y = b.height, hand = me.c.bones.WristL.getWorldPosition(V.set(0, 0, 0)).toArray(); play('picked', V.clone()); const own = L().berries.hang?.(numberOf(t.id), Math.min(n, carry.fits('berries', n)), hand); if (own) { gain({ id: t.id, id2: 'berries', n, places: own, bush: true, of: numberOf(t.id), spread: [0.07, 0.07, 0.07] }); saved(); return; } for (let i = 0; i < 5; i++) { const a = J.to[2] + Math.PI + (i - 2) * 0.55; f.push([b.x + Math.sin(a) * t.r * 0.7, b.y + y * (0.5 + 0.09 * ((i * 3) % 5)), b.z + Math.cos(a) * t.r * 0.7]); } gain({ id: t.id, id2: 'berries', n, places: f, bush: true }); saved(); }

  // ── each frame, once the axe is where it is ──
  function update(dt, { W = 1, H = 1, tall = W < 700 } = {}) {
    sizes = { W, H }; if (J && J.state === 'work' && J.T) work(dt); if (J && J.t.kind === 'berries' && !G.math) leaves(dt);
    if (ringOver > 0 && (ringOver -= dt) <= 0) ask.ringOff(); for (const f of felled) step(f, dt); for (let i = felled.length; i--;) if (felled[i].over) felled.splice(i, 1);
    for (let i = bites.length; i--;) { const b = bites[i]; b.update(dt); if (b.done || Math.hypot(b.at[0] - me.pos.x, b.at[2] - me.pos.z) > 60) { b.dispose(); bites.splice(i, 1); } }
    if (looked <= dt) open();
    lying(dt);
    // the sign
    if ((looked -= dt) <= 0) { looked = LOOK; things.list = J || others() ? [] : here(); } const free = !J && !others() && !carry.open && !bend.on && !grip.busy && !wayOut && me.speed < 1.9; near = free ? inFront({ me: me.pos, yaw: view.yaw, things: things.list, shapes: ways.near(me.pos.x, me.pos.z).filter((s) => !s.site), was: near }) : null; G.sign = signOf(near);
    view.over = grip.busy; carry.seen = view.own && !view.bodyShown && (grip.busy || bend.on || G.more.some((m) => m.arms)); arms.show(carry.seen); ask.update(dt, camera, { W, H, held: false, touch: input.touch, top: tall ? 64 : 0, tall }); carry.hung = [G.sign && G.signPanel, ask.ring, ask.card].map((P) => P && hungAt(P)).filter(Boolean); /* (and your partner's name, which only says where a line is written, never that it waits) */ carry.named = G.namePanel?.want ? hungAt(G.namePanel) : null; mouse();
    // (through your own eyes, unless you look elsewhere yourself: the head goes up to the question, down to the work, and after the tree as it goes over)
    if (view.own && performance.now() - input.lookedAt > 700) {
      let p = null, much = 0.72; if (wayOut && wayOut.h.state === 'falling') { const t = wayOut.t, o = falling(wayOut); p = [t.x + o[0], floor(t.x, t.z) + 1.5 + o[1], t.z + o[2]]; much = 0.6; } else if (J && J.T && J.state === 'work') p = [J.T.x + Math.sin(J.T.side) * J.T.radius, J.T.high, J.T.z + Math.cos(J.T.side) * J.T.radius]; else if (J && J.state === 'ask' && J.there) p = [J.t.x, me.pos.y + 1.45, J.t.z];
      if (p) { const dx = p[0] - me.pos.x, dz = p[2] - me.pos.z, k = 1 - Math.exp(-dt * 3.5), up = clamp(Math.atan2(p[1] - me.pos.y - 1.62, Math.max(0.3, Math.hypot(dx, dz) - view.lean)) * much, -1.1, 0.7); view.yaw += wrap(Math.atan2(dx, dz) - view.yaw) * k * (wayOut ? 0.6 : 1); view.pitch += (up - view.pitch) * k; }
    }
  }
  // where a panel of light in the world lies on the screen: [x, y, half its width, half its height], pixels from the middle, y up; null: nowhere
  PAGES.set('question', () => (ask.isOpen ? hungAt(ask.card) : null));
  function hungAt(P) { if (!P.group.visible) return null; const v = P.group.getWorldPosition(E).applyMatrix4(camera.matrixWorldInverse); if (v.z > -0.2) return null; const k = sizes.H / (2 * -v.z * Math.tan(camera.fov * Math.PI / 360)), s = P.group.scale.x * k; return [v.x * k, v.y * k, P.w / 2 * s, P.h / 2 * s]; }
  // what you have put down is seen among the ferns: the leaves between it and the eye make way, as they do for you (labs/dino/kinds.js setLies); one heap at a time, the nearest
  const lie = { p: null, k: 0 };
  function lying(dt) {
    let p = null, far = 9; for (const q of carry.ground.list) { const d = Math.hypot(q.x - me.pos.x, q.z - me.pos.z); if (d < far) { far = d; p = q; } }
    // (eggs.js: a baby of yours at your heels is seen among them as well)
    for (const m of G.more) { const q = m.lies?.(), d = q && q.y > -1e5 ? Math.hypot(q.x - me.pos.x, q.z - me.pos.z) : 99; if (d < far || (q?.first && d < 13)) { far = q.first ? -1 : d; p = q; } }          // (first: your partner, hurt, danger.js: before anything that only lies there)
    if (p === lie.p) lie.k = p ? Math.min(1, lie.k + dt * 2.5) : 0; else if ((lie.k -= dt * 4) <= 0) { lie.k = 0; lie.p = p; }
    const q = lie.p, F = L()?.plants?.flora; if (F?.setLies) { if (q) F.setLies(q.x - camera.position.x, q.y + 0.15 - camera.position.y, q.z - camera.position.z, (q.wide || 0.75) * ease(lie.k)); else F.setLies(0, 0, 0, 0); }
  }
  // a tree you have begun wears its notch whenever you are near it, also after the page was closed or you were far off
  function open() {
    const I = L(); if (!I || !I.felled) return; for (const [id, p] of paid) {
      if (!(p.done > 0) || p.side == null || id[0] !== 't' || (J && J.t.id === id) || bites.some((b) => b.id === id)) continue; const s = I.felled.spotOf(numberOf(id)); if (!s || Math.hypot(s.x - me.pos.x, s.z - me.pos.z) > 45) continue;
      const N = makeBite(scene, { C: I.felled.cutOf(s.kind, s.hi), s, b: p.side }); if (N.done) { paid.delete(id); continue; } N.id = id; N.at0(p.done / (p.of || p.swings || swingsBy('tree', s.height * TRUNK_SHARE[s.kind]))); bites.push(N); return;
    }
  }
  function work(dt) {
    const t = J.t, T = J.T, go = (J.auto || held) && !J.quit; if (carry.hits) { J.done = Math.min(J.swings, J.done + carry.hits); J.into = 0; blow(); }
    if (go && !J.auto && grip.busy) fills(); else quiet();
    if (go) { J.wait = REST; if (!grip.busy && J.done < J.swings) swing(); J.into = Math.max(grip.into, J.into * Math.exp(-dt * 8)); }
    else { grip.stop(); J.into *= Math.exp(-dt * 8); if (!grip.busy && !G.math && (J.wait -= dt) <= 0) { letGo(); return; } }
    fill(); if (J.done >= J.swings) { quiet(); if (!J.auto) play('ring full'); ringOver = 0.45; paid.delete(t.id); const j = J; J = null; if (t.kind === 'tree') fell(j); else if (t.dug) { stay(t); t.dug(j); } else split(j); }
  }
  function blow() {
    const t = J.t, I = L(), e = grip.edge(E); if (t.kind === 'tree') { J.bite?.to(J.done / J.swings); play('chop', e); I.felled?.bits.puff({ at: [e.x, e.y, e.z], r: 0.07, n: 0, chips: 11, chip: Math.random() < 0.7 ? WOOD : BARK, ground: floor(e.x, e.z), push: 0.45 }); }
    else if (t.blow) t.blow(e, J.done / J.swings);
    else { play('strike', e); I.felled?.bits.puff({ at: [e.x, e.y, e.z], r: 0.12, n: 3, colour: GREY, chips: 12, chip: GREY, ground: floor(e.x, e.z), push: 0.4 }); }
  }
  // (a hand in the leaves while the key is held; let go, it comes out)
  let filling = null; const quiet = () => { if (filling) { filling.h?.stop?.(0.05); filling = null; } }, fills = () => { filling ||= play('ring fills') || { h: null }; };
  function leaves(dt) { if (J.state !== 'work' || J.got) return; if (held && bend.k > 0.6) { fills(); J.into = Math.min(1, J.into + dt / RULES.swings.berries); } else { quiet(); if (!held) { J.into = Math.max(0, J.into - dt * 0.9); if (J.into <= 0) { bend.stop(); letGo(); return; } } } fill(); if (J.into >= 1) { quiet(); play('ring full'); ringOver = 0.35; pick(); bend.finish?.(); } }

  // ── down it goes ──
  function crownOf(t) { const I = L(), s = I.felled.spotOf(numberOf(t.id)), r = I.plants.flora.recipeOf(s.kind); return { r: Math.min(r.crown?.r?.[0] ?? 3, 9) * s.size, from: t.height * (/^palm/.test(s.kind) ? 0.78 : /^tall/.test(s.kind) ? 0.62 : 0.4) }; }
  function wayFor(t, people) { const I = L(), N = I.near(t.x, t.z, t.height + 4); return fallWay({ tree: t, crown: crownOf(t), you: J ? J.to : [me.pos.x, me.pos.z], look: view.own ? null : view.yaw, people, lab: { x: centre[0], z: centre[2], r: centre[3] }, animals: N.animals.filter((a) => a.air < 3).map((a) => ({ x: a.x, z: a.z, r: a.half + a.wide / 2 })), shapes: [...N.trunks, ...N.boulders], height: floor }); }
  function fell(j) {
    const t = j.t, w = wayFor(t, [partner.pos]), h = L().fell(t.id, w.way); if (!h) return; const big = heardTree(t.height), f = { id: t.id, id2: 'wood', h, n: woodOf(t.r), big, t, bite: j.bite, at: at(t, 1.2) }; f.cracks = play('cracks', f.at, big); felled.push(f); wayOut = f; J = null; watch = f; watched = 0; saved();
  }
  function split(j) { const t = j.t, h = L().split(t.id); if (!h) return; stay(t); play('splits', at(t, 0.5), heardStone(t.size)); const f = { id: t.id, id2: 'rock', h, n: rocksOf(t.size), t, at: at(t, 0.5) }; f.with = { ...f, id2: 'stone', n: stonesOf(piecesOf(t.size)) }; felled.push(f, f.with); f.with.with = f; saved(); }
  function step(f, dt) {
    const h = f.h; if (f.id2 === 'rock' && h.state === 'breaking') { const b = L().boulders?.broken.get(numberOf(f.id)); if (b && b.T) for (const p of b.T.pieces) for (const q of [me.pos, partner.pos]) offBoots(p, [q.x - b.s.x, q.z - b.s.z]); } if (f.bite && f.id2 === 'wood') { const F = L().felled.falls.get(numberOf(f.id)); if (F) f.bite.fall(F.F.matrix()); if (h.state === 'gone') f.bite.gone(0); }
    if (f.id2 === 'wood' && !f.landed && h.state !== 'falling') { f.landed = true; const F = L().felled.falls.get(numberOf(f.id))?.F, m = F ? F.at([f.t.x, floor(f.t.x, f.t.z) + f.t.height * 0.5, f.t.z]) : f.at.toArray(); f.cracks?.h?.stop?.(0.06); play('lands', V.set(...m).clone(), f.big); }
    // (the big stones are the big pieces, the small ones the small)
    const mine = (L) => { if (!f.with) return L; const by = L.map((p, i) => [p.r, i]).sort((a, b) => b[0] - a[0]).map((q) => q[1]), k = Math.max(1, Math.min(L.length - 1, Math.round(L.length * 0.6))); return (f.id2 === 'rock' ? by.slice(0, k) : by.slice(k)).map((i) => L[i]); };
    if (f.with && !f.places && h.state === 'breaking') { const b = L().boulders?.broken.get(numberOf(f.id)); if (b && restful(b.T)) { f.places = mine(b.T.pieces).map((p) => ({ get x() { return b.s.x + p.at[0]; }, get y() { return b.y + p.at[1]; }, get z() { return b.s.z + p.at[2]; }, r: p.r })); gain(f); } } else if (f.with && h.pieces && !f.still) { f.still = true; f.places &&= mine(h.pieces).map((p) => ({ x: p.x, y: p.y, z: p.z, r: p.r })); }
    if (!f.places && (h.state === 'down' || h.lies || h.pieces)) { if (f.id2 === 'wood') { f.lies = h.lies; f.places = { along: [h.lies.from, h.lies.to] }; } else f.places = mine(h.pieces).map((p) => ({ x: p.x, y: p.y, z: p.z, r: p.r })); gain(f); }
    if (h.state === 'gone') { f.over = true; if (f.n) saved(); f.n = 0; }
  }
  // (the pieces have fallen and only settle now: the light goes up at once. They come to a dead stop some seconds later, and that wait was dead time)
  const restful = (T) => T && T.t > 0.9 && (T.t > 2.4 || T.pieces.every((p) => Math.hypot(...p.v) < 0.55 && Math.hypot(...p.w) * p.r < 0.7));
  // up the beam, as much as fits; the rest is still there, whole, to come back for
  function gain(f) {
    const lay = (left) => { const r = restOf(f, left, me.pos); if (r) carry.ground.put(f.id2, r.n, r.x, r.z); };          // (a bush is bare from here on: what does not fit lies there)
    const n = f.n, k = Math.min(n, carry.fits(f.id2, n)), secs = Math.min(4.5, GOES[f.id2].secs(k)); if (!k) { carry.full(); lay(n); if (f.bush) saved(); return; }
    let begun = false; const { left } = carry.take(f.id2, n, f.places, { spread: f.spread, onRun: (u) => { if (f.spread) L().berries.leave(f.of, u >= 1 ? 1 : Math.min(0.999, u + 0.12 / secs)); if (!begun) { begun = true; if (!f.n && !f.bush && !(f.with && f.with.n)) { if (f.h.clear) f.h.clear(secs); else L().clearFallen(f.id, secs); } } if (f.bite && !f.n) f.bite.gone(1 - clamp(u * 1.6)); }, }); lay(left); f.n = f.bush ? 0 : left; saved();
  }

  // ── your partner ── clear of what you are at and out of your view of it, to watch; and there till you walk on, or till it is long over
  let watch = null, watched = 0, spot = null, spotFor = null, round = 0, from = null; const stay = (t) => { watch = { t }; watched = 0; from = [me.pos.x, me.pos.z]; };
  function mate(dt) {
    if (!J && !watch) for (const m of G.more) { const g = m.mate(dt); if (g) return g; }
    if (!J && watch) { watched += dt; const fell = watch.h, over = fell ? watched > 9 || (fell.state !== 'falling' && watched > 1.2 && watch.landed && (watch.since = (watch.since || 0) + dt) > 1.2) : watched > 6 || Math.hypot(me.pos.x - from[0], me.pos.z - from[1]) > 0.8; if (over && !fell) watch = null; else if (over) stay(watch.t); }
    const t = J ? J.t : watch ? watch.t : null; if (!t) { spot = spotFor = null; return null; }
    if (spotFor !== t.id) { spotFor = t.id; const tree = t.kind === 'tree', I = L(), to = J && J.to || [me.pos.x, me.pos.z], eye = view.own ? null : [camera.position.x + to[0] - me.pos.x, camera.position.z + to[1] - me.pos.z];          // (the view as it will be, once you stand there)
      spot = watchFrom({ now: partner.pos, tree: tree ? t : { x: t.x, z: t.z, r: t.r + (t.half || 0), height: 0 }, crown: tree ? crownOf(t) : { r: 0, from: 0 }, way: tree ? wayFor(t, []).way : [0, 1], you: to, eye, ok: (x, z) => room(x, z, t) && Math.abs(I.heightAt(x, z) - me.pos.y) < 1.6 }); round = spot ? roundTo(t, [partner.pos.x, partner.pos.z], spot, eye) : 0; }
    const look = watch && watch.h && !J ? V.set(t.x, floor(t.x, t.z) + 1.5, t.z).add(E.set(...falling(watch))) : J && J.T ? V.set(J.T.x, J.T.high, J.T.z) : at(t), face = Math.atan2(t.x - partner.pos.x, t.z - partner.pos.z); if (!spot) return { to: null, v: 0, face, look };
    const dx = spot[0] - partner.pos.x, dz = spot[1] - partner.pos.z, d = Math.hypot(dx, dz); if (d < 0.25) return { to: null, v: 0, face, look };
    // (round the tree and you, never between you and the work, nor between the eye and you)
    const a = Math.atan2(partner.pos.x - t.x, partner.pos.z - t.z), b = Math.atan2(spot[0] - t.x, spot[1] - t.z), turn = Math.abs(wrap(b - a)) < 0.35 ? wrap(b - a) : round > 0 ? (wrap(b - a) + 6.2832) % 6.2832 : round < 0 ? -((wrap(a - b) + 6.2832) % 6.2832) : wrap(b - a), c = a + clamp(turn, -0.5, 0.5), now = Math.hypot(partner.pos.x - t.x, partner.pos.z - t.z), then = Math.hypot(spot[0] - t.x, spot[1] - t.z), R = Math.max(t.r + 2.1, now + clamp(then - now, -0.6, 0.6)), to = Math.abs(turn) < 0.35 ? spot : [t.x + Math.sin(c) * R, t.z + Math.cos(c) * R]; return { to, v: Math.min(2.4, 0.4 + d * 1.4), face, look: d > 1 ? null : look };
  }
  const falling = (f) => { const F = L().felled.falls.get(numberOf(f.id))?.F; if (!F) return [0, 0, 0]; const p = F.at([f.t.x, floor(f.t.x, f.t.z) + f.t.height * 0.55, f.t.z]); return [p[0] - f.t.x, p[1] - floor(f.t.x, f.t.z) - 1.5, p[2] - f.t.z]; };

  // ── the pointer ── a press on the card; the sign or the ring held down with the math off; the mouse over the card
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), aim = (x, y) => { ndc.set(x / sizes.W * 2 - 1, 1 - y / sizes.H * 2); ray.setFromCamera(ndc, camera); return ray; };
  const on = (P, x, y, pad) => { const m = P.meet(aim(x, y)); return m && m.x > -pad && m.y > -pad && m.x < P.w + pad && m.y < P.h + pad ? m : null; }; let last = null, hot = false;
  function pressed(x, y, touch) { if (!ask.isOpen) return false; const m = on(ask.card, x, y, 0); if (!m) return false; const r = ask.card.at(m.x, m.y, touch ? 6 : 0); if (r) ask.click(r); return true; }
  // (before input.js sees it: a thumb on the ring is not the thumb that walks; and what turns out to be a look round is given to it: holdsign.js)
  canvas.addEventListener('pointerdown', (e) => { if (G.math || press.on || carry.open || e.button === 2 /* (that one takes aim, also over a sign) */) return; const [x, y] = spotOf(e, canvas), pad = e.pointerType === 'touch' ? 26 : 6; if (!((G.sign && !G.sign.dull && near && (what[near.kind] || near.hold) && G.signPanel && on(G.signPanel, x, y, pad)) || ((J || others()) && ask.ring.group.visible && on(ask.ring, x, y, pad)))) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.pointerType === 'touch') input.touch = true; press.down(e, !!J || !near); try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } }, true);
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(k, (e) => press.up(e, k !== 'pointerup'), true); canvas.addEventListener('pointermove', (e) => { press.move(e); last = e.pointerType === 'touch' ? null : e; }); canvas.addEventListener('pointerleave', () => { last = null; });
  function mouse() { if (!ask.isOpen && !hot) return; const m = ask.isOpen && last && !last.buttons ? on(ask.card, ...spotOf(last, canvas), 0) : null, r = m && ask.card.at(m.x, m.y); ask.card.setHot(r ? r.id : null); hot = !!r; canvas.style.cursor = hot ? 'pointer' : ''; }

  // (for the save: every tree and stone begun, and how far: { id, swings, chops, done, b, side }; the one you are at as it is this moment)
  const kept = () => [...paid].map(([id, p]) => ({ id, ...p, done: J && J.t.id === id ? J.done : p.done })).filter((q) => q.chops || q.swings || q.done > 0);
  const G = {
    math, ask, bend, front, begun: kept, sign: null, signPanel: null, namePanel: null, felled, bites, before, update, mate, pressed, more: [], get held() { return held; }, get job() { return J; }, get near() { return near; }, get things() { return things.list; },
    get busy() { return !!J || grip.busy || bend.on || !!wayOut || others(); },
    // (busy with something the view from above has to wait for: being carried by one of your animals is not, it stands still with the island)
    get tied() { return !!J || grip.busy || bend.on || !!wayOut || G.more.some((m) => m.busy && !m.lifted); }, get working() { return grip.busy; },
    // (1: your legs are laid on sloping ground by slope.js; 0: the axe's swing or the crouch has the feet on it already. aims: how far up a weapon is, wield.js: the legs alone are laid then)
    get aims() { return G.more.reduce((k, m) => Math.max(k, m.aims || 0), 0); }, get flat() { return G.more.some((m) => m.lifted && m.aims === undefined) ? 0 : 1 - Math.max(grip.w || 0, bend.k); }, stands: standFor_, use() { if (ask.isOpen || J || bend.on || wayOut || others()) return true; return near ? begin(near) : false; }, letGo,
    lying: () => felled.filter((f) => f.n > 0).map((f) => { const p = f.lies ? f.lies.from : f.places ? [f.places[0].x, 0, f.places[0].z] : [f.t.x + 0.9, 0, f.t.z]; return { id: f.id2, n: f.n, x: +p[0].toFixed(2), z: +p[2].toFixed(2), turn: 0 }; }),
    draw(renderer) { if (!ask.card.group.visible && !ask.ring.group.visible) return; const auto = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(front, camera); renderer.autoClear = auto; },
    get arms() { return arms; },          // (armour.js: made again as the bracers go on or come off)
    recast() { arms = makeArms(me.c); arms.make(); grip = carry.grip; },
    // everything drawn once behind the notice
    warm(renderer) { arms.make(); const q = deal({ ...player, levels: {}, skill: {} }, 'tree', { seed: 1 }), f = at(me.pos, 0); f.z -= 3; ask.open({ at: f, up: 1.4, wide: 0.1, q }); ask.count({ at: f, ringUp: 1.4 }); ask.card.open = ask.ring.open = 1; ask.update(0, camera, { W: sizes.W, H: sizes.H }); G.draw(renderer); ask.shut(); ask.ringOff(); for (const P of [ask.card, ask.ring]) { P.open = 0; P.group.visible = false; } },
  };
  return G;
}
