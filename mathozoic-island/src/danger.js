// THE NIGHTS, AND WHAT CAN HAPPEN TO YOU (a system: systems.js). What animals do about people is the simulation's (labs/ecosystem-rt/people.js), told and drawn by the island (isle.minds); here is what
// the game makes of it: what each night brings (nights.js), a blow and what it takes (knock.js), waking up safe on the cot (cot.js), the pack left where you fell (leftpack.js), your partner hurt and
// helped up, mending, and the big one at the wall in the storm. The game's maker: "If it is on scary then I'd like to go all out with having a thunderstorm at night with a Tyrannosaurus stalking
// around your base. But if it's a small child playing then it can stay day time with all the dinosaurs being friendly." Nobody ever dies. The numbers: rules_danger.js. For others, at G.of.danger:
//   night          what tonight brings, by day already: { kind: 'quiet' | 'raptors' | 'storm', from, to (hours from the evening's own midnight: 21 is nine, 25.5 half past one), n, day, on (now), soon, over, id (the big one), name }
//   here()         every hunter at the base just now, isle.hunters' own cards      safe(p)  is that place inside the control room, where nothing comes
//   hurt(n, { from: { x, z }, push, who })     so much of your health (who 1: your partner's) is taken, with a shove away from there        heal(n)       health, food and water are carry.vital's
//   on(fn)         fn({ what, ... }): 'night' (what tonight brings, as it begins), 'comes', 'hit' (n, who), 'missed', 'fell', 'woke', 'pack' (taken back), 'wall' (piece, gave), 'goes'
//   pass(hours)    so many hours go by at once (behind closed eyes: say so with K.sleep, or it is seen)
import * as THREE from 'three';
import { cotLast, DANGER, keepsAwake } from './rules_danger.js?v=12';
import { comesIn, nowOf, smellOf, visitOf } from './nights.js?v=12';
import { makeKnock } from './knock.js?v=12';
import { makeCot, loadDanger } from './cot.js?v=13';
import { makeLeft } from './leftpack.js?v=18';
import { makeBigOne } from './bigone.js?v=12';
import { PACK } from './quality.js?v=20';
import { makeClawed } from './clawed.js?v=10';
import { makeHunted } from './hunted.js?v=13';
import { makeHurtPose } from './hurtpose.js?v=13';
import { free } from './free.js?v=2';
import { makePack } from './pack.js?v=1';
import { RAID } from './rules_nests.js?v=1';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), NOBODY = { x: 0, y: 0, mag: 0 };
// (does the straight way from a to b go through a stretch of fence that stands, or a shut gate? For a blow: none goes through)
export const through = (runs, a, b) => { for (const r of runs) for (const p of r.pieces) { if (!p.built || (p.gate && p.open)) continue; const ex = p.b[0] - p.a[0], ez = p.b[2] - p.a[2], dx = b.x - a.x, dz = b.z - a.z, o1 = ex * (a.z - p.a[2]) - ez * (a.x - p.a[0]), o2 = ex * (b.z - p.a[2]) - ez * (b.x - p.a[0]), o3 = dx * (p.a[2] - a.z) - dz * (p.a[0] - a.x), o4 = dx * (p.b[2] - a.z) - dz * (p.b[0] - a.x); if (o1 * o2 < 0 && o3 * o4 < 0) return p; } return null; };
// (what a blow from an animal does: the mouth where it is drawn, its size, and somebody: does it reach him?)
export const reaches = (mouth, len, p) => Math.hypot(mouth.x - p.x, mouth.z - p.z) < 0.75 + Math.min(1.9, len * 0.14);
// (when it lands: as its mouth is at him, or goes away from him again, or its time is up; b.m: where it was at its nearest, from him, which says whether it reached)
export const lands = (b, x, z, up, dt, H) => { const d = Math.hypot(x, z), low = up < H.tall, off = low && b.t > 0.1 && d > b.near + 0.03; if (d < b.near) { b.near = d; b.m = { x, z }; } b.t += dt; return b.bit || (low && d < H.at) || off || b.t >= H.within; }, HIM = { x: 0, z: 0 };
// (someone up on the lookout, so many metres over the ground: only the biggest hunters reach that high)
export const reachesUp = (high, kg) => !(high > 1.5) || kg > 1000;

// (is one of these after somebody, or at the fence? Not one that only looks up as you pass, or goes)
export const afterYou = (list) => list.some((m) => m.mind !== 'leaving' && (m.siege || m.mind === 'stalking' || m.mind === 'testing'));
// (is it for you, when your partner says look out? who it is after: 0 you, 1 them; how far apart you are; are you indoors)
export const meantForYou = (who, apart, indoors) => who === 0 || (who === 1 && !indoors && apart < 14);
// (a blow takes your hands off whatever they were at, and so does lying down on the cot: every part lets go as it does for the view from above (systems.js aside: what was paid for is finished or given back). The
// page of settings stays as it is. One that cannot let go does not keep the others from it)
export function letGoOf(of, build, oops = console.error) { for (const [name, s] of Object.entries(of)) if (name !== 'danger' && name !== 'settings') try { s?.aside?.(); } catch (e) { oops(e); } try { build?.stop?.(); } catch (e) { oops(e); } }

export async function make(G) {
  const { isle, sounds, carry, me, partner, people, gather, lab: L, address: Q } = G, had = G.had && typeof G.had === 'object' ? G.had : {}, num = (v, or) => (Number.isFinite(v) ? v : or), vital = carry.vital, C = DANGER, fns = [], tell = (e) => { for (const f of [...fns]) f(e); };
  const seed = num(+(Q.get('nseed') || NaN), num(had.seed, Math.floor(Math.random() * 1e9))) >>> 0, day = () => carry.needs.day, scare = () => G.scare() || 'adventure' /* (an old save, from before there was a choice) */, mate = { health: num(had.mate, C.mate.health), down: !!had.mateDown }, V = new THREE.Vector3(), head = () => people.headOf(partner, V.clone());
  let fixed = Q.get('night') || null, t = 0, safeFor = 0, called = null /* (not kept: an island opened again in the middle of a night has its animals where they live, and they come again) */, near = false, look = 0, said = {}, lastNight = '', restless = 0, big = had.big && typeof had.big === 'object' ? had.big : {}, hours = null;
  const cot = await makeCot(G), left = makeLeft(G, had.left, { load: loadDanger, on: () => tell({ what: 'pack' }) });
  const runs = () => isle.fence.runs().map((id) => isle.fence.run(id)).filter(Boolean), M = isle.minds, dirty = () => carry.own?.dirty?.();
  // ---- the lab, as the wild knows it ----
  const cut = Math.atan2(L.out[0], L.out[1]); M.base({ x: L.x, z: L.z, r: 13.5, cut }); M.setting(scare());

  // ---- what tonight brings ----
  const stormAt = (d) => { const W = G.of.weather; if (!W || !W.at) return null; let a = null, b = null; for (let h = 18; h < 30; h += 0.25) { const k = W.at(h < 24 ? d : d + 1, h % 24); if (k.q > 0.5 && k.s > C.nights.storm.from) { a ??= h; b = h; } } return a === null || b - a < 1 ? null : { from: a, to: b }; };
  let memo = {}; const storm = (d) => { const k = d + scare() + !!G.of.weather; if (!(k in memo)) memo = { ...(Object.keys(memo).length > 6 ? {} : memo), [k]: stormAt(d) }; return memo[k]; };
  // (what smells of meat about the base: a rack of it (isle.smell), what lies in the trough. As it is at the hour the rules say, and that evening's from then on: what is taken down later was smelt already)
  let smelt = had.smelt && typeof had.smelt === 'object' ? had.smelt : null; const pieces = () => runs().flatMap((r) => r.pieces.filter((p) => p.built)), offOf = (x, z) => pieces().reduce((d, p) => { const ex = p.b[0] - p.a[0], ez = p.b[2] - p.a[2], k = clamp(((x - p.a[0]) * ex + (z - p.a[2]) * ez) / (ex * ex + ez * ez || 1)); return Math.min(d, Math.hypot(p.a[0] + ex * k - x, p.a[2] + ez * k - z)); }, Infinity);
  const smellNow = () => smellOf([...(isle.smells?.() || []), ...(isle.tame?.foods?.() || []).filter((f) => f.good !== 'berries' && f.berries > 0).map((f) => ({ x: f.x, z: f.z, s: f.berries * C.nights.smell.piece }))], { lab: L, off: offOf, inside: (x, z) => !!G.of.stations?.yard?.(x, z) }), smell = (d) => (smelt && smelt.day === d ? smelt.kg : d === day() ? smellNow() : 0);
  const evening = (h) => { if (h >= C.nights.smell.at && !(smelt && smelt.day === day())) { smelt = { day: day(), kg: Math.round(smellNow() * 10) / 10 }; G.saved(); } };
  function tonight() {
    const h = isle.hour ?? 12; let n = nowOf(seed, day(), h, scare(), { storm, smell }); if (fixed && scare() !== 'friendly') { const at = n.h; n = { ...n, kind: fixed, n: n.n || 3, from: 20, to: 29, on: fixed !== 'quiet' && at >= 20 && at < 29, soon: fixed !== 'quiet' && at >= 19.5 && at < 29, over: at >= 29 }; }
    // (on Scary, the night after you took a hunter's egg: one of its parents comes for it, whatever else that night would have brought)
    { const o = scare() === 'scary' && !fixed && G.of.eggs?.owed?.(n.day); if (o) { const from = RAID.night.from, to = from + RAID.night.long; n = { ...n, kind: 'parent', of: o, n: 1, from, to, on: n.h >= from && n.h < to, soon: n.h >= from - C.nights.ahead && n.h < to, over: n.h >= to }; } }
    return { ...n, id: big.id || 0, name: big.name || '' };
  }
  // (a finished ring of fence; and the day the danger began: days of Friendly are not counted as time to build it)
  const fenced = () => runs().some((r) => r.closed && r.pieces.every((p) => p.built)); let since = Math.max(1, num(had.since, 1)); const bold = (d) => comesIn(d, since, fenced());
  // (hunters about the base by day, on Scary: nights.js visitOf. Made less scary in the middle of it, they go)
  let roam = null; function visits() {
    const h = isle.hour ?? 12, v = fixed ? null : visitOf(seed, day(), scare()), on = !!v && h >= v.from && h < v.to;
    if (roam && !(on && roam === v.day)) { roam = null; if (!called) M.dismiss(); } else if (on && !roam && !called) { roam = v.day; M.call({ kind: v.kind, n: Math.min(v.n, PACK.value), bold: bold(v.day) }); }
  }
  function nights() {
    if (scare() === 'friendly') since = day(); visits(); evening(isle.hour ?? 12); const n = tonight(), key = n.day + n.kind; if (n.soon && lastNight !== key) { lastNight = key; tell({ what: 'night', ...n }); }
    if (n.soon && !called && n.kind !== 'quiet') {
      // (not in the days there are to build a fence, before it is finished: then they only call and watch)
      if (n.kind === 'parent') { const two = isle.nests.two(n.of.nest) || [], a = two.find((q) => !q.asleep) || two[0]; if (!a) return; M.call({ kind: n.of.kind, n: 1, bold: true, id: a.id }); } else if (n.kind === 'raptors') pack.call(n.day, Math.min(n.n, PACK.value), bold(n.day)); else { const other = big.id && dice(n.day) < C.nights.storm.other; M.call({ kind: 'tyrant', n: 1, bold: bold(n.day), id: big.id && !other ? big.id : 0, not: other ? big.id : 0 }); if (n.pack) M.call({ kind: 'raptor', n: Math.min(n.pack, PACK.value), bold: bold(n.day) }); }
      called = { day: n.day, kind: n.kind, at: n.h }; G.saved(); tell({ what: 'comes', ...n });
    } else if (called && (!n.soon || called.day !== n.day || (n.kind !== called.kind && called.kind !== 'parent') /* (how scary it is was changed in the middle of it; or an egg taken when that night's own had set out already: they go, and its parent comes) */)) { M.dismiss(); pack.over(); tell({ what: 'goes', ...called }); called = null; G.saved(); }
  }
  const dice = (d) => { const s = Math.sin(seed % 977 + d * 12.9898) * 43758.5453; return s - Math.floor(s); };

  // ---- a blow ----
  let fell = false, packed = 0; const doorstep = () => ({ x: L.x + L.out[0] * 13.6, z: L.z + L.out[1] * 13.6, turn: 0 });
  const inside = (p) => G.indoors(p), safe = (p) => Math.hypot(p.x - L.x, p.z - L.z) < 13.2, P = (who) => (who === 1 ? partner : me);
  const letGo = () => { letGoOf(G.of, G.base?.build); if (carry.open) carry.own.show?.(false); gather.letGo?.(); };
  // (your partner, down: says so as soon as nothing else is being said, and again now and then while you are not beside them)
  let cry = 0, cried = 0; const cries = (dt) => { if (!mate.down || K.busy || (cry -= dt) > 0) return; if (cried && Math.hypot(partner.pos.x - me.pos.x, partner.pos.z - me.pos.z) < 3) { cry = 2; return; } cry = sounds.say(cried % 3 === 2 ? 'can you help me' : 'im hurt', { at: head }) ? (cried++, C.mate.calls) : 0.4; };
  // (what the dinosaur armour takes off it, yours or your partner's: armour.js)
  const onBone = (n, who, why) => { if (why !== 'animal' && why !== 'struck') return n; const k = G.of.armour?.takes(who) ?? 1; if (k < 1) sounds.play('blow on bone', { at: P(who).pos }); return n * k; };
  function hurt(n, { from = null, push = 1, who = 0, why = '', hunter = false } = {}) {
    if (scare() === 'friendly' && why === 'animal') return false; const F = from || { x: P(who).pos.x + Math.sin(P(who).heading), z: P(who).pos.z + Math.cos(P(who).heading) };
    if (who === 1) { if (mate.down) return false; n = onBone(n, who, why); mate.health = Math.max(0, mate.health - n * C.mate.harm); if (mate.health <= 0) { mate.down = true; mate.at = t; cry = cried = 0; } if (!mate.down) sounds.say('ow', { at: head }); else cries(0); tell({ what: 'hit', n, who, down: mate.down }); G.saved(); return true; }
    if (K.busy || safeFor > 0) return false; n = onBone(n, who, why); letGo();          // (first of all: what is given back then is in the pack with the rest)
    vital.health = Math.max(0, vital.health - n); safeFor = C.hit.safe; dirty(); const down = vital.health <= 0; sounds.play('knocked down', { at: me.pos, k: down ? 1 : 0.5 });
    // (what it comes to is written down this moment, and shown as the eyes close: a page shut meanwhile has lost nothing and won nothing)
    if (down) { fell = true; const at = safe(me.pos) || inside(me.pos) ? doorstep() : { x: me.pos.x, z: me.pos.z, turn: me.heading + 2.4 }; packed = left.leave(at, at.turn, { later: true }); vital.health = C.down.wake; vital.food = Math.max(vital.food, C.down.food); vital.drink = Math.max(vital.drink, C.down.food); if (mate.down || mate.health < C.mate.helped) { mate.down = false; mate.health = C.mate.helped; } } K.push(F, push, down); tell({ what: 'hit', n, who, fell: down, hunter }); if (!down && restless < t) { restless = t + 6; sounds.say('look out', { at: head }); } G.saved(); return true;
  }
  // (what your partner calls out is meant for you: you are the one it is after, or you are beside them. Alone, they call for themselves: jobs.js flees)
  const meant = (who) => meantForYou(who, Math.hypot(partner.pos.x - me.pos.x, partner.pos.z - me.pos.z), inside(me.pos));
  // A BLOW LANDS AS IT GETS TO YOU, not as it is told of: the last step of a spring is drawn for some tenths of a second yet, and you were thrown back before its jaws were there
  const blows = [];
  function blow(b, dt) {
    const e = b.e; if (K.on === 'dark' || K.on === 'shut') return true; if (e.who === 0 && G.of.tame?.mount?.on) return true; if (e.who === 0 ? G.of.canoe?.on : G.of.canoe?.aboard) return true; /* (out in the canoe nothing gets at you) */ const p = P(e.who).pos, a = M.of(e.id), m = M.mouth(e.id) || a || e; if ((e.who === 0 && K.busy) || inside(p) || safe(p) || (e.who === 1 && mate.down)) return true;
    if (!lands(b, m.x - p.x, m.z - p.z, m.y === undefined ? 0 : m.y - p.y, dt, C.hit)) return false;
    if (reaches(b.m, a ? a.len : 3, HIM) && reachesUp(G.of.defence?.high(P(e.who)) || 0, a?.kg || 0) && !through(runs(), a || e, p)) hurt(e.harm, { from: a || e, push: e.push, who: e.who, why: 'animal', hunter: !e.shove }); else { tell({ what: 'missed', who: e.who, id: e.id }); if (e.who === 0) line('that was close', 12); } return true;
  }
  M.on((e) => {
    if (K.on === 'dark' || K.on === 'shut') return;          // (hours go by in a moment then: nothing of them is heard, and no wall is tried)
    if (pack.on(e)) return; if (e.what === 'strike') {
      blows.push({ e, t: 0, near: Infinity, m: null, bit: false }); }
    else if (e.what === 'bites') { for (const b of blows) if (b.e.id === e.id) b.bit = true; }          // (a tall one's head has come down to you)
    else if (e.what === 'called' && called) { called.ids = e.ids; const c = M.of(e.ids[0]); if (called.kind === 'storm' && (!c || c.kind === 'tyrant') /* (not the raptors that come with it) */) { const same = big.id === e.ids[0]; big = { ...(same ? big : {}), id: e.ids[0], name: c ? c.called : '', kind: c ? c.name : '', nights: (same ? big.nights || 0 : 0) + 1 }; R.back = same; } }
    // (seen by one: by the lab the word is to go in, where nothing gets at you; farther out, that it has seen you)
    else if (e.what === 'sees') { if (!inside(me.pos) && meant(e.who)) line(Math.hypot(me.pos.x - L.x, me.pos.z - L.z) < C.homeward ? 'get inside' : 'its watching us', 25); }
    else if ((e.what === 'stalk' || (e.what === 'watch' && e.nest)) && meant(e.who)) line('its watching us', 25); else if (e.what === 'crouch') { if (meant(e.who)) line('look out', 9); } else if (e.what === 'edge') { if (!(called && called.kind === 'storm') || (M.of(e.id)?.kind ?? 'tyrant') !== 'tyrant') line(called && called.day === 1 ? 'did you hear that' : 'get inside', 40); else R.on(e); } else if (W.on(e)) { /* claws on the wall, a leap at it, a weight against it */ }
    else if (R.on(e)) { /* its steps, its weight, its look over the wall */ } else if (e.what === 'falls') hunted.on(e); else if (e.what === 'goes') line('its gone', 60); else if ((e.what === 'warn' || e.what === 'threat') && Math.hypot((M.of(e.id)?.x ?? 1e9) - me.pos.x, (M.of(e.id)?.z ?? 0) - me.pos.z) < 30) line('look out', 12);
  });
  const hour = () => isle.hour; function line(name, every) { if (mate.down || K.busy || (said[name] ?? -1e9) > t - every || (said.any ?? -1e9) > t - 2.5) return; if (sounds.say(name, { at: head })) { said[name] = t; said.any = t; } }

  const pack = makePack(G, had.pack, { M, seed, line, ring: fenced }), W = makeClawed(G, { M, line, tell }), R = makeBigOne(G, { M, runs, tell, line, safe, night: () => tonight(), wears: W.wears });

  // ---- down, and awake on the cot ----
  const spot = () => {          // (your head at the end by the wall, your partner at the side of it, and you on your feet between it and the door)
    const at = (x, z, y = 0) => { const q = G.worldOf([x, 0, z]); return new THREE.Vector3(q.x, G.floor(q.x, q.z) + y, q.z); }, [cx, cz] = C.cot.at, pillow = at(cx - C.cot.long * 0.4, cz, cot.lies + 0.2), feet = at(0.35, 7.95), mateAt = at(-0.28, 7.98), head = at(cx - 0.4, cz); return { feet, heading: L.heading, eye: pillow, look: mateAt.clone().setY(mateAt.y + 1.42), tilt: 0.42, mate: mateAt, mateHeading: Math.atan2(head.x - mateAt.x, head.z - mateAt.z) };
  };
  async function slept(how) {
    G.of.orders?.jobs?.breaks?.();          // (your partner is by the bed now: what they were at is let go of, what was on its way lies there as a heap, and the order goes on when you are up: they walk back to it)
    M.down(true); const h0 = hour(); M.dismiss(); left.show(); if (how === 'fell') { tell({ what: 'fell', pack: packed }); packed = 0; await pass(C.down.hours); fell = false; }
    else { const d = (C.sleep.wakes - h0 + 24) % 24; vital.health = Math.min(100, vital.health + C.mend.asleep * d / 2); mate.health = 100; mate.down = false; await pass(d); } dirty(); sounds.play('waking'); G.saved();
  }
  // (awake again: where your things are, and how to find them, once the partner's word is over)
  let lost = 0; const where = (dt) => { if (!(lost > 0) || K.busy || (lost -= dt) > 0) return; if (carry.telling || carry.open) { lost = 0.5; return; } lost = 0; carry.tell(G.input.touch ? 'Your things lie where you fell. Tap the small map' : 'Your things lie where you fell. Press M'); };
  const K = makeKnock(G, { spot, slept }); K.woke = (how) => { M.down(false); if (how === 'fell' && left.at) lost = 1.5; setTimeout(() => sounds.say(how === 'fell' ? 'easy now' : 'its morning', { at: head }), 900); tell({ what: 'woke', how }); };
  // (so many hours at once: the island runs on as fast as it can behind closed eyes, and then at its own pace again)
  // (and stops of itself at the very hour, isle.pass: a slow picture cannot run past it)
  function pass(h) { const to = isle.pass(h), t0 = performance.now(), end = ((isle.hour ?? 0) + h) % 24; return new Promise((done) => { const see = () => { if (isle.tick >= to) done(end); else if (performance.now() - t0 > 12000) { isle.setSpeed(1); done(end); } else setTimeout(see, 30); }; see(); }); }

  // ---- mending, by the island's own hours ----
  function mend() { const h = hour(); if (h == null) return; if (hours == null || K.busy) hours = h; const d = (h - hours + 24) % 24; hours = h; if (d <= 0 || d > 3) return; if (vital.food > C.mend.fed && vital.drink > C.mend.fed && vital.health < 100) { const a = Math.round(vital.health); vital.health = Math.min(100, vital.health + C.mend.hour * d); if (Math.round(vital.health) !== a) dirty(); } if (!mate.down) mate.health = Math.min(100, mate.health + C.mend.hour * d); }

  // ---- how you are walked: under a third, slower; and a blow's own step back. Your partner, hurt, sits it out; one press helps them up ----
  // (kneel: once a frame, and before they are walked: main.js lets go of what their hands hold just before that)
  const helpUp = () => { if (!mate.down) return; mate.down = false; mate.health = C.mate.helped; sounds.say('thanks', { at: head }); G.saved(); };
  let knelt = false; const kneel = (dt) => { if (knelt) return; knelt = true; sat.update(dt, mate.down && !K.busy); };
  const sat = makeHurtPose(partner, G.floor), low = { x: 0, y: 0, z: 0, wide: C.mate.seen, first: true }, J = {
    here(p, out) { if (K.busy) return; if (mate.down) out.push({ kind: 'mate', id: 'mate', x: partner.pos.x, z: partner.pos.z, r: 0.3, reach: 1.9, last: 0, use: true, by: J }); if (bedtime() && Math.hypot(cot.at.x - p.x, cot.at.z - p.z) < 3) out.push({ kind: 'cot', id: 'cot', x: cot.at.x, z: cot.at.z, r: 0.42, reach: 1.7, last: cotLast(G.planOf(p)[0]), use: true, by: J }); },
    sign(q, B) { if (q.kind === 'cot') { const no = J.why(); B.text = no || 'Sleep till morning'; B.dull = !!no; B.at = cot.at.clone().setY(cot.at.y + 0.95); return B; } B.text = 'Help up'; B.at = partner.pos.clone().setY(partner.pos.y + 1.35); return B; },
    why: () => (free(isle, S.here()).some((m) => keepsAwake(m, L, scare())) ? 'Not with something outside' : ''),          // (what is on its way home does not keep you awake, nor what the wall has shut in)
    lies: () => (mate.down ? Object.assign(low, { x: partner.pos.x, y: partner.pos.y + 0.45, z: partner.pos.z }) : null) /* (the leaves round them make way, gather.js lying) */,
    use(q) { if (q.kind === 'cot') { if (!J.why()) lieDown(); return; } helpUp(); },
    before(dt, o) { const k = K.before(dt); if (k) return { ...o, ...k }; if (vital.health < C.low.under && !G.of.tame?.mount?.on) { o.move = { ...o.move, mag: Math.max(o.move.mag > 0.08 ? 0.1 : 0, o.move.mag * C.low.slow) }; if (vital.health < C.low.under * 0.5) o.run = false; } return null; },
    mate(dt) { if (!K.on && (mate.down || sat.on)) kneel(dt); if (K.on === 'dark' || K.on === 'wake' || K.on === 'up') { const s = spot(); return { to: null, v: 0, face: s.mateHeading, look: s.eye }; } return mate.down || sat.on ? { to: null, v: 0, face: null, look: mate.down ? me.pos : null } : null; }, update() {}, get busy() { return K.busy; },
  }; const hunted = makeHunted(G, { M, may: () => scare() !== 'friendly', tell, had: had.meat }); gather.more.unshift(J); gather.more.push(left, hunted, pack);          // (first of all: a blow comes before whatever you were at)
  const lieDown = () => { letGo(); K.sleep(); };
  const bedtime = () => { const h = hour(); return h != null && scare() !== 'friendly' /* (there it is always day) */ && (h >= C.sleep.from || h < C.sleep.till); };

  // (it was closed with you on the ground: what was lost is written down already, and you wake where you would have)
  if (had.fell) { fell = true; K.wake(); }

  const S = {
    get holds() { return K.busy; }, /* (something is after you, or at the fence: no small talk now, orders.js) */ get near() { return near; }, /* (what your partner looks round at: something at the wall. main.js) */ get heard() { return W.heard; }, seed, K, cot, left, hunted, pack, get night() { return tonight(); }, here: () => isle.hunters(L.x, L.z, 90), safe, hurt, /* (metres the marker over your partner comes down with them) */ get sinks() { return C.mate.sinks * sat.k; }, kneel, help: helpUp, heal(n) { vital.health = Math.min(100, vital.health + n); dirty(); }, on(fn) { fns.push(fn); return () => fns.splice(fns.indexOf(fn), 1); }, pass, mate, get health() { return vital.health; }, get busy() { return K.busy; }, force(kind) { fixed = kind; called = null; }, sleep: () => lieDown(),
    step(dt) { t += dt; safeFor = Math.max(0, safeFor - dt); for (let i = blows.length; i--;) if (blow(blows[i], dt)) blows.splice(i, 1); if (mate.down && !K.busy && scare() === 'friendly') helpUp(); /* (the setting was changed, or the game opened, with them on the ground: nobody is hurt there) */ if (M.setting() !== scare()) M.setting(scare()); if ((look -= dt) <= 0) { look = 0.5; if (!K.busy) nights(); mend(); near = afterYou(isle.hunters(me.pos.x, me.pos.z, 70)); } K.edge(vital.health < C.low.under ? C.low.edge * (1 - 0.5 * vital.health / C.low.under) : 0); K.step(dt); kneel(dt); knelt = false; cries(dt); where(dt); cot.step(dt, bedtime()); left.step(dt); W.step(dt); R.step(dt); pack.step(dt); pack.feet(); },
    above(dt) { t += dt; K.clear(dt); R.rest(); if ((look -= dt) <= 0) { look = 0.5; nights(); } },
    plain: () => ({ seed, smelt, since, mate: Math.round(mate.health), mateDown: mate.down, big, left: left.plain(), fell, meat: hunted.plain(), pack: pack.plain() }),
  };
  return S;
}
