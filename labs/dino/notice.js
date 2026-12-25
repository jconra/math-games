// A PLANT EATER NOTICES A PERSON (Mathozoic Island). The game's maker, asked what one should do when you walk right up to it, chose: "it lifts its head and
// watches you, then goes on eating". Who notices, when, and for how long is here: plain JavaScript, no three.js, tested headless (tests/notice.test.mjs).
// How the neck turns is keepclear.js's (stance.hold's `look`).
//
// ONLY DRAWN. The simulation is not told, and no dice of its own or of the driver's are thrown: every number here is the animal's own, from its id.
//   const notice = makeNotice({ takes: (animal) => whether it is one that would look (a plant eater, on its feet) })
//   each frame:  notice.people([{ x, y, z }, ...], dt)       where each person's feet are, each always at his own place in the list (null: not there)
//                notice.before(dt, animals, crowd.drivers, 99)   before the driver's step (driver.js); no more than so many look at once; animals: { id, x, z, len, v, young, pose (the state the driver is told) }
//                notice.after(poses, dt)                     after it: the driver's poses, a walk that begins half way through a look joined on
//                notice.of(id) -> { x, y, z, up } | null     what this one looks at now, and how far its head has come up (0..1)
//
// WHAT HAPPENS. In each animal the urge to look grows while a person is near: by how near, by how fast that person goes, and by how watchful this one is. Once it is
// over the line it waits for its turn (no two lift their heads together), stops chewing, and goes over to its standing clip, its head up (its feet are in the same
// place in both, on every rig). It watches for a few seconds, then goes back to what it was at. Each look makes it care a little less, till it is left alone a while.
// Anything the simulation has it do, a walk, a fright, lying down, ends the look at once: the driver simply plays that.
import { MOOD, STILL, CYCLES, GAP, hash01, phaseGap, ownSpeed } from './driver.js?v=6';

// THE NUMBERS, all stand-ins till the game's maker has seen it, in this one place
export const LOOK = {
  // how near a walking person is noticed at all, metres: from + perMetre x the animal's length (nose to tail), never more than `most`; a running one from `run` times as far
  reach: { from: 9, perMetre: 1.1, most: 30, run: 1.5 },
  // how fast the urge grows at arm's length, a second: a person standing still, and more for each metre a second he goes (up to `most`)
  urge: { still: 0.4, perSpeed: 0.7, most: 3.8, fade: 0.05 },
  // how watchful one is: from the least to the most (its own number); the least ones never look at a person who walks by
  care: [0.02, 1.5],
  // each look: how long it is held, seconds (a young one longer); and how much less it cares after each, and how long till that has worn off by half when nobody is near
  hold: [3, 6], young: 1.7, used: 1, forget: 90,
  // two heads never go up, or down, nearer together than this (seconds, each time its own)
  beat: [0.35, 1.5],
  // how long its head takes to come up, and to go down again (times as long), seconds: from + perMetre x its length; and in a fright (a person at a run) this much sooner
  lift: { from: 0.55, perMetre: 0.055, most: 1.5, down: 1.35, run: 0.35 },
  face: 1.55,          // (what it looks at: a person's face, metres over his feet)
};
const WALK = 1.6, RUN = 5, JUMP = 12;    // m/s: what counts as a walk and a run; faster than JUMP a person was set down there, he did not go there
const CAN = new Set(['idle', 'graze', 'drink', 'guard']), LEAVES = new Set(['Eat', 'Drink', 'Idle', 'Sniff', 'LookAround']);   // (what it may be doing, and which clips it can leave half way)
const BACK = { graze: 'Eat', drink: 'Drink' };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const own = (id, n, salt) => hash01(id, n, 9100 + salt), between = ([a, b], k) => a + (b - a) * k;

// which kinds would look: those that live on plants first of all (species.js), on the land. A meat eater takes no notice of people (yet), nor does the small mammal, which eats insects
export const eatsPlants = (sp) => !sp.meat && !sp.sea && !sp.flies && Math.max(sp.eats.low || 0, sp.eats.shrub || 0, sp.eats.high || 0) > Math.max(sp.eats.insects || 0, sp.eats.fish || 0, sp.eats.carrion || 0);
export const reachOf = (len) => Math.min(LOOK.reach.most, LOOK.reach.from + LOOK.reach.perMetre * len);
export const careOf = (id) => between(LOOK.care, own(id, 0, 1));
export const liftTime = (len) => Math.min(LOOK.lift.most, LOOK.lift.from + LOOK.lift.perMetre * len);
// how much a person at distance d going at v moves an animal of this length to look, a second (0: nothing at all). Gradual in both
export function pull(d, v, len) {
  const fast = clamp((v - WALK) / (RUN - WALK), 0, 1), near = clamp(1 - d / (reachOf(len) * (1 + (LOOK.reach.run - 1) * fast)), 0, 1);
  return near ** 1.5 * Math.min(LOOK.urge.most, LOOK.urge.still + LOOK.urge.perSpeed * v);
}

export function makeNotice({ takes = (a) => a.plants } = {}) {
  const K = new Map(), who = [], M = new Map(); let now = 0, upFree = 0, downFree = 0, some = false;
  // (what is kept of an animal: how strong its urge to look is, how used to people it is (`used`), how many times it has looked (n), its look while it lasts, the clip
  // put into its driver while that fades in (`mine`), and one the driver dropped half way (`ghost`))
  const of = (id) => { let m = K.get(id); if (!m) K.set(id, m = { id, urge: 0, used: 0, n: 0, look: null, mine: null, ghost: null, at: now }); return m; };
  const clip = (d, name, t, end) => ({ clip: name, t, dur: d.sp[name][0], loop: true, ts: 1, rev: false, own: ownSpeed(d.id, name), end, ran: 0 });
  // the driver's animal goes over to a clip, the one it was in fading out over `secs`
  const over = (m, d, c, secs) => { d.prev = d.cur; d.cur = c; d.fade = 0; d.fadeT = secs; m.mine = { d, c, secs, f: 0, was: null }; return c; };
  // (where in a looping clip to begin: from its own start, where its head is up, or as soon after as no neighbour of its kind is at)
  function startIn(d, name, drivers, m) {
    const dur = d.sp[name][0], beside = []; for (const o of drivers.values()) if (o !== d && o.model === d.model && o.cur && o.cur.clip === name) beside.push(o.cur.t); let best = 0, gap = -1;
    for (let k = 0; k < 8; k++) { const t = (own(d.id, m.n, 20) * 0.1 + k * GAP * 1.5) % dur, g = beside.reduce((q, u) => Math.min(q, Math.abs(phaseGap(t, u, dur))), dur); if (g > gap) { gap = g; best = t; } if (g >= GAP * 1.2) break; } return best;
  }
  const pullOf = (p, a) => pull(Math.max(0, Math.hypot(a.x - p.x, a.z - p.z) - a.len * 0.25), p.v, a.len);
  function begin(m, a, d, p) {
    const fast = clamp((p.v - WALK) / (RUN - WALK), 0, 1); let c = d.cur, back = null;
    if (c.clip === 'Idle') c.end = 1e9; else { back = BACK[d.mood] || null; c = over(m, d, clip(d, 'Idle', own(a.id, m.n, 3) * d.sp.Idle[0], 1e9), liftTime(a.len) * (0.85 + 0.3 * own(a.id, m.n, 2)) * (1 - LOOK.lift.run * fast)); }
    // (used to people, it looks for less long)
    m.look = { p, d, c, back, left: between(LOOK.hold, own(a.id, m.n, 4)) * (a.young ? LOOK.young : 1) / (1 + 0.3 * m.used) }; m.n++; m.urge = 0; upFree = now + between(LOOK.beat, own(a.id, m.n, 5));
  }
  const over1 = (m) => { m.used += LOOK.used; m.look = null; M.delete(m.id); };
  function end(m, a, drivers) {
    const { d, c, back } = m.look; over1(m); downFree = now + between(LOOK.beat, own(a.id, m.n, 6)); if (!back || !d.sp[back] || d.want !== 's:' + d.mood || BACK[d.mood] !== back) { c.end = c.ran; return; }
    const [, few, many] = CYCLES[d.mood][back], e = clip(d, back, startIn(d, back, drivers, m), 0); e.end = e.dur * between([few, many], own(a.id, m.n, 7)); over(m, d, e, liftTime(a.len) * LOOK.lift.down * (0.85 + 0.3 * own(a.id, m.n, 8)));
  }
  return {
    people(list, dt) {
      some = false; for (let i = 0; i < Math.max(list.length, who.length); i++) {
        const q = list[i]; if (!q) { who[i] = null; continue; } some = true; let p = who[i]; if (!p) who[i] = p = { x: q.x, y: q.y, z: q.z, v: 0 };
        if (dt > 0) { const v = Math.hypot(q.x - p.x, q.z - p.z) / dt; p.v += ((v > JUMP ? 0 : v) - p.v) * Math.min(1, dt * 4); } p.x = q.x; p.y = q.y; p.z = q.z;
      }
    },
    before(dt, animals, drivers, most = 99) {
      if (!(dt > 0) || (!some && !K.size)) return; now += dt; const far = LOOK.reach.most * LOOK.reach.run; let due = null;
      for (const a of animals) {
        let near = null, best = 0, m = K.get(a.id); if (some && takes(a)) for (const p of who) { if (!p) continue; const dx = a.x - p.x, dz = a.z - p.z; if (dx * dx + dz * dz > far * far) continue; const g = pullOf(p, a); if (g > best) { best = g; near = p; } }
        if (!near && !m) continue; m = m || of(a.id); m.at = now; m.used *= 0.5 ** (dt / LOOK.forget * (near ? 0.25 : 1));
        const d = drivers.get(a.id), can = d && d.cur && takes(a) && a.v < STILL && !d.lying && !d.rising && CAN.has(MOOD[a.pose ?? a.state] || 'idle');
        if (m.look) {
          const L = m.look; if (!can || d !== L.d) { if (d === L.d && d.cur === L.c) L.c.end = L.c.ran + 1; over1(m); continue; }   // (the driver goes over to its walk in a moment, by itself)
          if (near && near !== L.p && best > 1.5 * (who.includes(L.p) ? pullOf(L.p, a) : 0)) L.p = near;
          // (someone who keeps coming, or runs, is watched for longer)
          if (!d.prev) L.left -= dt * (1 - 0.6 * clamp(L.p.v / 3, 0, 1)); if ((L.left <= 0 && now >= downFree && !d.prev) || !who.includes(L.p)) end(m, a, drivers); continue;
        }
        m.urge = clamp(m.urge + (best * careOf(a.id) / (1 + 2.5 * m.used) - LOOK.urge.fade * (1 - Math.min(1, 4 * best))) * dt, 0, 1.6); if (!near && m.urge <= 0 && m.used < 0.05 && !m.ghost && !m.mine) { K.delete(a.id); continue; }
        // (one that scratches itself, or shakes, ends that first; one just going over from clip to clip gets there first)
        if (near && can && m.urge >= 1 && now >= upFree && !d.prev && d.sp.Idle && LEAVES.has(d.cur.clip) && (!due || m.urge > due[0].urge)) due = [m, a, d, near];
      }
      if (due && M.size < most) begin(...due);
      M.clear(); for (const m of K.values()) { if (now - m.at > 5) { K.delete(m.id); continue; } if (m.look) M.set(m.id, m.look); const q = m.mine; if (!q) continue;
        // (it stops chewing: the clip it leaves comes to rest)
        const p = q.d.prev; if (q.d.cur !== q.c || !p) { m.mine = null; continue; } p.ts *= Math.exp(-dt / 0.12); q.f = q.d.fade; q.was = { clip: p.clip, t: p.t, loop: p.loop }; }
    },
    // (a walk that begins while its head is still on its way: the driver knows two clips at a time, and drops the one it was leaving, at a jerk; that one goes out here)
    after(poses, dt) {
      for (const m of K.values()) {
        const q = m.mine; if (q && q.d.cur !== q.c) { if (q.d.prev === q.c && q.was) m.ghost = { ...q.was, d: q.d, k: 1 - q.f, secs: q.secs }; m.mine = null; } if (m.look && m.look.d.cur !== m.look.c) over1(m);
        const g = m.ghost, p = g && poses.get(m.id); if (!g) continue; g.k -= dt / clamp(0.8 * g.secs, 0.4, 0.8); if (g.k <= 0 || !p) { m.ghost = null; continue; } const w = smooth(g.k);   // (at the pace it was going)
        // (the driver has just begun that very clip again: it goes on from where the other is, the two as one)
        if (p.a.clip === g.clip) { if (g.d && g.d.cur && g.d.cur.clip === g.clip) g.d.cur.t = g.t; m.ghost = { ...g, d: null }; poses.set(m.id, { ...p, a: { ...p.a, t: g.d ? g.t : p.a.t, w: p.a.w * (1 - w) + w }, b: p.b && { ...p.b, w: p.b.w * (1 - w) } }); continue; }
        poses.set(m.id, { ...p, a: { ...p.a, w: p.a.w * (1 - w) }, b: p.b && { ...p.b, w: p.b.w * (1 - w) }, c: { clip: g.clip, t: g.t, w, loop: g.loop } });
      }
    },
    of(id) { const L = M.get(id); return L ? { x: L.p.x, y: L.p.y + LOOK.face, z: L.p.z, up: L.d.prev ? smooth(L.d.fade) : 1 } : null; },
    // (nobody looks any more, now: each goes on with what the driver has for it, its neck coming back by itself)
    clear() { for (const { look: L } of K.values()) if (L && L.d.cur === L.c) L.c.end = L.c.ran; K.clear(); M.clear(); who.length = 0; some = false; }, get kept() { return K; },
  };
}
