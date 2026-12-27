// THE ANIMAL DRIVER: which of the game's maker's clips each animal plays, how fast, from where, and when it changes.
// Plain JavaScript, no three.js: the page hands it what the Real-time Ecosystem Lab says each animal is doing (its state,
// its speed, where it stands) and it hands back, for each animal, the clip it is in and the one it is fading out of, each
// with its own time and weight. The page only puts those on the model (bodies.js), so all of this is tested headless.
//
// The game's maker's rule (2026-12-11): "One thing that I find that looks really bad is when 2 animals are going through
// the same animation at the exact same time ... So can we make sure that animations are always ran separately. And I hope
// that we are cycling through many of them (like sniffing and looking around)." So:
//   - every animal starts every looping clip at its own point, never within a few frames of a neighbour of its kind on
//     the same clip; a one-off (a look round, a shake) is never begun on the same moment as a neighbour's;
//   - every animal plays each clip a little faster or slower than the next (its own number per clip);
//   - when a herd changes what it is doing on one tick, each animal answers after its own short pause and blends over
//     its own time;
//   - two neighbours that drift onto the same frame of the same clip are pushed apart (the one ahead a little faster, the
//     one behind a little slower) until they are well apart again;
//   - standing, grazing, drinking or resting, each animal goes from clip to clip by weighted chance (Idle, LookAround,
//     Sniff, Scratch, Shake, RubLeft/RubRight, Eat, Curl ...), each for its own number of loops, never on a shared timer.
//
//   const crowd = makeCrowd({ info: (model) => ({ Idle: [seconds], Walk: [seconds, speed m/s], ... }) })
//   each frame: const out = crowd.step(dt, list)   list: [{ id, kind, model, state, v, x, z, s, hurt, meat, fly }]
//     (fly: a flying model: it takes off, flies, lands and perches by its speed; its answer's alt is its height)
//     (v: speed in m/s on the ground; s: the model's scale, so a clip's speed in metres is its speed times s)
//     (blow: it strikes at somebody, and its jaws are to close in so many seconds: its Attack begins at once, whatever it was at, so far
//      into it that they do, and plays to its end once, however long `blow` is still said; then it goes on as its mood says)
//   out.get(id) -> { a: { clip, t, w, loop }, b: { clip, t, w, loop } | null, mood }
// Clip lists and speeds come from models/clips.json (the rig's own numbers: seconds of each clip, metres a second of
// Walk, Run, Sniff, Stalk and Limp at the model's own size).

// the Real-time Ecosystem Lab's states (labs/ecosystem-rt/animals.js; a test checks these match its DOING list)
export const ST = { IDLE: 0, WANDER: 1, GRAZE: 2, TO_WATER: 3, DRINK: 4, REST: 5, FLEE: 6, STALK: 7, CHASE: 8, FIGHT: 9, FEED: 10, COURT: 11, FOLLOW: 12, HERD: 13, GUARD: 14,
  TO_FOOD: 15, CROSS: 16, SEEK: 17, RIVAL: 18, FISHING: 19, SHOW: 20, BOUT: 21, CALLING: 22, BREATHE: 23 };
// what each state looks like (its "mood"): what it plays standing still, and how it travels when it moves
export const MOOD = ['idle', 'idle', 'graze', 'idle', 'drink', 'rest', 'flee', 'stalk', 'chase', 'fight', 'feed', 'idle', 'idle', 'idle', 'guard',
  'idle', 'idle', 'idle', 'show', 'fish', 'show', 'fight', 'call', 'breathe'];

// standing still in a mood: each clip [weight, fewest loops, most loops]. A one-off clip (ONCE) plays once through.
export const CYCLES = {
  idle: { Idle: [4, 1, 2.5], LookAround: [2.5, 1, 1], Sniff: [1, 1, 2], Eat: [0.8, 1, 2.5], Scratch: [0.7, 1, 1], Shake: [0.5, 1, 1], RubLeft: [0.35, 1, 1], RubRight: [0.35, 1, 1] },
  graze: { Eat: [6, 1.5, 4], LookAround: [1.5, 1, 1], Sniff: [0.8, 1, 2], Idle: [0.8, 1, 2], Shake: [0.25, 1, 1], Scratch: [0.25, 1, 1] },
  feed: { Eat: [8, 2, 5], LookAround: [1.2, 1, 1], Idle: [0.5, 1, 1.5], Roar: [0.15, 1, 1] },
  drink: { Drink: [6, 1.5, 4], LookAround: [1, 1, 1], Idle: [0.4, 1, 1] },
  // (round eleven: fishing at the water's edge: the head dips to the water (Drink) and snaps (Eat), and it watches the water)
  fish: { Drink: [4, 1, 2.5], Eat: [3, 1, 2.5], LookAround: [1.2, 1, 1], Sniff: [0.6, 1, 1], Idle: [0.6, 1, 1.5] },
  rest: { Sleep: [3, 2, 5], Curl: [2, 2, 5] },
  fight: { Attack: [6, 1, 2.5], Threat: [1, 1, 1], Roar: [0.6, 1, 1] },
  show: { Threat: [4, 1, 1], Roar: [2, 1, 1], Idle: [1, 1, 1.5], LookAround: [0.5, 1, 1] },
  call: { Roar: [5, 1, 1], Idle: [1, 1, 1], LookAround: [1, 1, 1] },
  guard: { Idle: [2, 1, 2], LookAround: [3, 1, 1], Sniff: [1, 1, 1.5], Threat: [0.4, 1, 1] },
  flee: { LookAround: [1, 1, 1], Idle: [1, 1, 1.5] },
  chase: { Idle: [1, 1, 1.5], Threat: [1, 1, 1], Roar: [0.5, 1, 1] },
  stalk: { Stalk: [1, 1, 3] },
  // (round eleven, a flyer on the ground: perched, looking about; in the air: mostly gliding, a few beats now and then)
  perch: { Perch: [3, 1, 2], Idle: [2, 1, 2] },
  air: { Glide: [3, 1, 2], Fly: [1.2, 3, 8] },
  // (Mathozoic Island, slice 5: one that stands before someone's hand, or eats what they put down: taming.js. Its page names these itself, `mood` in the list)
  hand: { Idle: [1, 2, 5] }, heap: { Eat: [1, 3, 6] },
  // (and one that has people in mind: minding.js. eyes: it stands and looks, its head still; smell: it noses about; low: a stalk held; claw: at the fence, or a blow; warn: a mother before her young)
  eyes: { Idle: [1, 2, 5] }, smell: { LookAround: [3, 1, 1], Sniff: [2, 1, 1.5], Idle: [2, 1, 1.5] }, low: { Stalk: [1, 1, 3], Idle: [0.01, 1, 1] }, claw: { Attack: [1, 3, 6] }, flinch: { Hurt: [1, 1, 1] }, warn: { Threat: [3, 1, 1], Roar: [1, 1, 1] }, goes: { Idle: [1, 1, 2] },
  // (a hunter won over: taming.js. heavy: it stands, drowsy, its head hanging; roars: at what comes to the lab)
  heavy: { Idle: [1, 2, 5] }, roars: { Roar: [1, 1, 1] },
  // (round twelve: a swimmer at the top for air plays Surface (stepSwim); a land animal is never in this state)
  breathe: { Idle: [1, 1, 2] },
};
// the clips that play once through and are then followed by the next pick (the rest loop)
export const ONCE = new Set(['LookAround', 'Scratch', 'Shake', 'RubLeft', 'RubRight', 'Threat', 'Roar', 'Startle', 'Hurt', 'LieDown', 'Death', 'TakeOff', 'Land']);
// the clips that go along the ground, and so play at the animal's own speed
export const TRAVEL = new Set(['Walk', 'Run', 'Sniff', 'Stalk', 'Limp']);
export const STILL = 0.15;   // m/s: slower than this, an animal stands (its step's drift is not a walk)
export const GAP = 4 / 30;   // s: two neighbours on one clip are never nearer than this in it (four frames at 30 a second)
export const BLOW = 0.42;    // the share of his Attack, every model's, at which its head has come down
export const NEAR = 45;      // m: animals of a kind within this of one another are "neighbours" (seen together)

// a steady random number 0..1 from whole numbers (an animal's own number for a clip, the same every load)
export function hash01(a, b = 0, c = 0) { let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const nameNo = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h; };
// (a small seeded random stream, one an animal: its choices are its own and the same each run of the tests)
function stream(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// the animal's own speed for a clip: travelling clips 0.96-1.04 (the feet must keep to the ground), the rest 0.88-1.12
export const ownSpeed = (id, clip) => TRAVEL.has(clip) ? 0.96 + 0.08 * hash01(id, nameNo(clip), 1) : 0.88 + 0.24 * hash01(id, nameNo(clip), 1);

// WHICH CLIP, moving: the travelling clip for a speed, by the model's own clip speeds (scaled to its size). Walk or Run
// by which is nearer in its stride (with a margin so it does not flick between them); Stalk for a stalking hunter that
// has one; Sniff for a grazer or an idler drifting slowly; Limp for a hurt animal at a walk.
export function travelClip(mood, v, sp, s, was = '', hurt = false) {
  const has = (c) => sp[c] && sp[c][1] > 0, spd = (c) => sp[c][1] * s;
  if (mood === 'stalk' && has('Stalk')) return 'Stalk';
  const walk = has('Walk') ? spd('Walk') : 1, run = has('Run') ? spd('Run') : walk * 2.6, mid = Math.sqrt(walk * run);
  if ((mood === 'graze' || mood === 'idle' || mood === 'guard' || mood === 'feed') && has('Sniff') && v < walk * 0.45) return 'Sniff';
  const running = was === 'Run' ? v > mid * 0.88 : v > mid * 1.12;
  if (running && has('Run')) return 'Run';
  if (hurt && has('Limp') && v < walk * 1.3) return 'Limp';
  return 'Walk';
}
// how fast to play a travelling clip so the feet keep pace with the ground (clamped: a clip played far off its own
// speed looks wrong whatever it does)
export function travelScale(clip, v, sp, s) {
  const c = sp[clip]; if (!c || !(c[1] > 0)) return 1;
  return Math.max(0.3, Math.min(2.6, v / (c[1] * s)));
}
// a weighted pick from a mood's table (only the clips this model has); `avoid` a clip to leave out if anything else is left
export function pickFrom(table, sp, r, avoid = '') {
  let tot = 0; const list = [];
  for (const k in table) if (sp[k] && k !== avoid) { list.push(k); tot += table[k][0]; }
  if (!list.length) { for (const k in table) if (sp[k]) return k; return sp.Idle ? 'Idle' : Object.keys(sp)[0]; }
  let x = r * tot; for (const k of list) { x -= table[k][0]; if (x <= 0) return k; }
  return list[list.length - 1];
}
// (the circular difference of two times in a looping clip, -dur/2 .. dur/2)
export const phaseGap = (ta, tb, dur) => { let d = (ta - tb) % dur; if (d > dur / 2) d -= dur; if (d < -dur / 2) d += dur; return d; };

// THE FLYERS (round eleven): the engine moves a flyer over land and water alike but knows no height, so the driver gives it
// one. Travelling faster than FLY_V it takes off (TakeOff), climbs to its own cruising height and goes on mostly gliding with
// a few beats; when it slows to land it comes down, plays Land and stands perched (Perch, Idle) where it stopped, at a feeding
// spot or a resting place. Slow steps on the ground are a walk. `alt` in each animal's answer is its height above the ground.
// Fishing (the engine keeps a fishing flyer over the water, standing still) it skims: it stays up, low over the water, and
// circles where it is fishing, mostly gliding; `ox`, `oz` in its answer are how far the circle has taken it from where the
// engine has it, and `hd` the way it faces along the circle.
export const FLY_V = 2.2, LAND_V = 1.0;   // m/s: faster than FLY_V it flies; in the air, slower than LAND_V it comes down
export const CLIMB = 3.5, SINK = 2.6;     // m/s up and down
export const cruiseOf = (id) => 14 + 22 * hash01(id, 4242, 7);   // m: its own height in the air
export const skimOf = (id) => 2.2 + 2 * hash01(id, 4243, 7);     // m: its height skimming the water when it fishes
export const RING = 7, RING_V = 6;        // m round, m/s along: its circle as it fishes
export const FAST_FOR = 0.25, SLOW_FOR = 1.5;   // s: fast this long and it takes off; slow this long in the air and it comes down

// THE SWIMMERS (round twelve): the sea's four kinds have their own clips (Swim, SwimFast, Glide, TurnLeft, TurnRight, Idle,
// Bite, Hit, Die, Surface, Dive). Moving, the clip is by its speed (Swim or SwimFast, by the clips' own speeds at its size,
// played so its strokes keep pace with the water) and by its turn: turning faster than TURN_ON it plays TurnLeft or TurnRight
// (the body curves into the turn) until it is turning slower than TURN_OFF; now and then, cruising, it coasts a while (Glide).
// Slower than SWIM_STILL it hangs in the water (Idle: a shark's Idle is a slow swim, as a shark must keep moving). Up at the
// top for air (`surf`) a reptile plays Surface, from its start (DINO SOUND 4); leaving the top, or heading steeply down faster than 0.3 m/s (`dive`), it
// plays Dive once (no oftener than DIVE_GAP: a turtle grazing up and down near the top would otherwise dive all the time). Struck, it plays Hit once; biting (a kill, a meal of fish or the sea floor's
// food), Bite once now and then.
//   in the list: { swim: true, v, turn (radians a second, left +), surf, dive, hit, bite }
export const TURN_ON = 0.11, TURN_OFF = 0.05, SWIM_STILL = 0.12, DIVE_GAP = 20, SHORE_STILL = 0.02;
export const GLIDE_EVERY = [10, 26], GLIDE_FOR = [2.5, 6];   // s: a cruising swimmer coasts this often, for this long
export const BITE_EVERY = { feed: [1.8, 4], fish: [3, 9], graze: [3, 9] };   // s: between bites as it eats
export function swimClip(d, a) {
  const sp = d.sp, s = a.s, was = d.cur ? d.cur.clip : '';
  if (a.surf && sp.Surface) return 'Surface';
  if (a.v < SWIM_STILL) return sp.Idle ? 'Idle' : 'Glide';
  const sw = sp.Swim && sp.Swim[1] ? sp.Swim[1] * s : 1, fast = sp.SwimFast && sp.SwimFast[1] ? sp.SwimFast[1] * s : sw * 2.5, mid = Math.sqrt(sw * fast);
  if (was === 'SwimFast' ? a.v > mid * 0.85 : a.v > mid * 1.1) return 'SwimFast';
  const turning = was === 'TurnLeft' || was === 'TurnRight' ? Math.abs(a.turn) > TURN_OFF : Math.abs(a.turn) > TURN_ON;
  if (turning && sp.TurnLeft && sp.TurnRight) return a.turn > 0 ? 'TurnLeft' : 'TurnRight';
  if (d.gliding > 0 && sp.Glide && a.v < sw * 1.3) return 'Glide';
  return 'Swim';
}

// ONE ANIMAL
function makeDriver(id, model, sp) {
  const rnd = stream(id * 2654435761 + 12345);
  return { id, model, sp, rnd, cur: null, prev: null, fade: 0, fadeT: 0, mood: '', want: '', pending: null, left: 0, lying: false, rising: false, seen: 0, alt: 0, air: false, phase: '', ang: hash01(id, 4244, 7) * 6.283, ox: 0, oz: 0, hd: null, flipT: 0 };
}

export function makeCrowd({ info, near = NEAR, gap = GAP } = {}) {
  const D = new Map(), out = new Map();
  let frame = 0;
  // (a clip starts: where in it, its weight 0 fading in over its own time)
  function start(d, clip, nb, opt = {}) {
    const c = d.sp[clip], dur = c ? c[0] : 1, loop = !ONCE.has(clip) && !opt.once;
    // (the same looping clip again: it carries on where it is, only for longer; a jump in it would show)
    if (d.cur && d.cur.clip === clip && loop && d.cur.loop && opt.at == null) { d.cur.end = d.cur.ran + dur * (opt.loops ?? 1); return; }
    let t = 0;
    if (opt.at != null) t = opt.at;
    if (loop && opt.at == null) {
      // its own point in the loop, never within the gap of a neighbour on this clip (a dozen tries, then the widest gap)
      let best = 0, bestGap = -1;
      for (let k = 0; k < 12; k++) {
        const tt = d.rnd() * dur; let g = dur;
        for (const o of nb) if (o.cur && o.cur.clip === clip && o.cur.dur === dur) g = Math.min(g, Math.abs(phaseGap(tt, o.cur.t, dur)));
        if (g > bestGap) { bestGap = g; best = tt; }
        if (g >= gap * 3) break;
      }
      t = best;
    }
    if (d.cur && d.cur.clip !== clip) { d.prev = d.cur; d.fadeT = opt.fade ?? (0.25 + 0.3 * d.rnd()); d.fade = 0; }
    else if (!d.cur) { d.prev = null; d.fade = 1; d.fadeT = 0; }
    const loops = opt.loops ?? 1;
    d.cur = { clip, t, dur, loop, ts: opt.ts ?? 1, rev: !!opt.rev, own: ownSpeed(d.id, clip), end: loop ? dur * loops : Math.max(0.05, opt.rev ? t : dur - t), ran: 0 };
  }
  // a still clip from the mood's table; a one-off is never begun on the moment a neighbour begins the same one
  function pickStill(d, nb) {
    const table = CYCLES[d.mood] || CYCLES.idle;
    for (let k = 0; k < 4; k++) {
      const clip = pickFrom(table, d.sp, d.rnd(), d.cur ? d.cur.clip : '');
      const once = ONCE.has(clip);
      if (once && nb.some((o) => o.cur && o.cur.clip === clip && o.cur.t < Math.max(gap * 3, o.cur.dur * 0.3))) continue;
      const w = table[clip] || [1, 1, 1];
      start(d, clip, nb, { loops: w[1] + (w[2] - w[1]) * d.rnd() });
      return;
    }
    start(d, d.sp.Idle ? 'Idle' : pickFrom(table, d.sp, d.rnd()), nb, { loops: 1 + d.rnd() });
  }
  // what the animal should be in now, from its mood and speed (null: carry on with the still cycle)
  function wanted(d, a) {
    const moving = a.v >= STILL;
    if (d.mood === 'rest' && !moving) return d.lying ? null : 'LieDown';
    if (moving) return travelClip(d.mood, a.v, d.sp, a.s, d.cur ? d.cur.clip : '', a.hurt);
    if (d.mood === 'stalk') return d.sp.Stalk ? 'Stalk' : null;
    return null;
  }
  function stepOne(d, a, dt, nb) {
    d.seen = frame;
    const mood = a.mood || MOOD[a.state] || 'idle', moving = a.v >= STILL;
    // (a change of mood or of travelling clip waits for the animal's own short pause: a herd never turns as one)
    const target = (moving ? 'm:' : 's:') + mood;
    if (a.blow == null) d.struck = false;
    else if (!d.struck && d.cur && d.sp.Attack && !d.lying && !d.rising) { d.struck = d.blowing = true; start(d, 'Attack', nb, { once: true, at: Math.max(0, d.sp.Attack[0] * BLOW - a.blow * ownSpeed(d.id, 'Attack')), fade: 0.14 }); }
    if (d.blowing) { if (d.cur.ran < d.cur.end && mood !== 'flinch') { d.mood = mood; return; } d.blowing = false; d.want = ''; d.pending = { to: target, wait: 0 }; }
    if (target !== d.want) {
      if (!d.pending || d.pending.to !== target) d.pending = { to: target, wait: (moving !== (d.want[0] === 'm') ? 0.02 + 0.18 * d.rnd() : 0.05 + 0.45 * d.rnd()) };
    }
    // (lying down or getting up just as a neighbour does: it waits a moment longer, so the two are never in step)
    if (d.pending && d.pending.wait - dt <= 0 && d.cur && clashes(d, d.pending.to, nb)) d.pending.wait = 0.06 + 0.12 * d.rnd();
    if (d.pending) { d.pending.wait -= dt; if (d.pending.wait <= 0 || !d.cur) { d.want = d.pending.to; d.pending = null; const was = d.mood; d.mood = mood; changed(d, a, nb, was); } }
    else d.mood = d.want ? d.want.slice(2) : mood;
    // (moving: keep the travelling clip fitted to the speed; it changes walk to run and back by its own margin)
    const c = d.cur;
    if (d.want[0] === 'm' && c && TRAVEL.has(c.clip) && !d.rising) {
      const w = travelClip(d.mood, a.v, d.sp, a.s, c.clip, a.hurt);
      if (w !== c.clip) start(d, w, nb, { fade: 0.2 + 0.15 * d.rnd() });
      d.cur.ts = travelScale(d.cur.clip, Math.max(a.v, STILL), d.sp, a.s);
    } else if (d.want[0] === 's' && (d.mood === 'stalk' || d.mood === 'low') && c && c.clip === 'Stalk') d.cur.ts = 0.18;
    // (the clip's end: a one-off or a loop that has run its loops picks the next; lying down ends lying)
    const cc = d.cur;
    if (cc && cc.ran >= cc.end) {
      if (d.rising) { d.rising = false; d.lying = false; changed(d, a, nb, 'rest'); }
      else if (cc.clip === 'LieDown') { d.lying = true; pickStill(d, nb); }
      else if (d.want[0] === 's' && !((d.mood === 'stalk' || d.mood === 'low') && cc.clip === 'Stalk')) pickStill(d, nb);
      else if (cc.loop) cc.end = cc.ran + cc.dur;
    }
  }
  // A FLYER'S STEP: on the ground, taking off, in the air, coming down
  function stepFly(d, a, dt, nb) {
    d.seen = frame; d.mood = MOOD[a.state] || 'idle';
    // (it goes up after a moment fast, and comes down only after a while slow: the engine's speed drops to nothing between its
    // steps, and a flyer that landed at every such gap would hop)
    const fishing = a.state === ST.FISHING, fast = fishing || (d.air ? a.v >= LAND_V : a.v >= FLY_V), height = fishing ? skimOf(d.id) : cruiseOf(d.id), c = d.cur;
    d.flipT = fast === d.air ? 0 : d.flipT + dt;
    const up = d.air ? !(d.flipT > SLOW_FOR) : d.flipT > FAST_FOR;
    if (up && !d.air) { d.air = true; d.phase = 'takeoff'; start(d, d.sp.TakeOff ? 'TakeOff' : 'Fly', nb, { once: true, at: 0, fade: 0.2 }); }
    else if (!up && d.air && d.phase !== 'landing') { d.phase = 'down'; if (!c || c.clip !== 'Glide') start(d, d.sp.Glide ? 'Glide' : 'Fly', nb, { loops: 99 }); }
    // (fishing in the air: round its circle; otherwise the circle eases back to where the engine has it)
    const ring = fishing && d.air && d.phase !== 'takeoff' ? RING : 0, ease = Math.min(1, dt * 1.5);
    if (ring) d.ang += RING_V / RING * dt;
    // (DINO SOUND 2: never faster than it flies round the circle, so at 10x it does not leap onto or off its circle in a frame)
    const gx = ring * Math.cos(d.ang) - d.ox, gz = ring * Math.sin(d.ang) - d.oz, gap = Math.hypot(gx, gz), most = RING_V * 1.5 * dt, k = gap > 1e-9 ? Math.min(ease, most / gap) : 0;
    d.ox += gx * k; d.oz += gz * k; d.hd = ring ? d.ang + Math.PI / 2 : null;
    if (d.air) {
      if (d.phase === 'takeoff') { d.alt += CLIMB * 0.5 * dt; if (d.cur.ran >= d.cur.end) { d.phase = 'climb'; start(d, 'Fly', nb, { loops: 99 }); } }
      else if (d.phase === 'climb') { d.alt = d.alt < height ? Math.min(height, d.alt + CLIMB * dt) : Math.max(height, d.alt - SINK * dt); if (d.alt === height) { d.phase = 'cruise'; pickAir(d, nb); } }
      else if (d.phase === 'cruise') { if (Math.abs(d.alt - height) > 0.5) d.phase = 'climb'; else if (d.cur.ran >= d.cur.end) pickAir(d, nb); }
      else if (d.phase === 'down') { d.alt = Math.max(0, d.alt - SINK * dt); if (d.alt < 3) { d.phase = 'landing'; start(d, d.sp.Land ? 'Land' : 'Idle', nb, { once: true, at: 0, fade: 0.3 }); } }
      else if (d.phase === 'landing') { d.alt = Math.max(0, d.alt - SINK * 0.6 * dt); if (d.cur.ran >= d.cur.end) { d.air = false; d.alt = 0; d.phase = ''; d.want = ''; } }
      if (up && (d.phase === 'down' || d.phase === 'landing')) { d.phase = 'climb'; start(d, 'Fly', nb, { loops: 99 }); }
      return;
    }
    // on the ground: a walk when it steps along, else perched
    if (a.v >= STILL) { if (!c || c.clip !== 'Walk') start(d, d.sp.Walk ? 'Walk' : 'Idle', nb, { loops: 1 }); d.cur.ts = travelScale(d.cur.clip, Math.max(a.v, STILL), d.sp, a.s); if (d.cur.ran >= d.cur.end) d.cur.end = d.cur.ran + d.cur.dur; return; }
    if (!c || c.clip === 'Walk' || c.clip === 'Land' || c.ran >= c.end) pickPerch(d, nb);
  }
  // A SWIMMER'S STEP
  function stepSwim(d, a, dt, nb) {
    d.seen = frame; d.mood = MOOD[a.state] || 'idle';
    const c = d.cur, sp = d.sp;
    // (its glides: a timer of its own)
    if (d.gliding > 0) d.gliding -= dt; else { d.glideIn = (d.glideIn ?? GLIDE_EVERY[0] + (GLIDE_EVERY[1] - GLIDE_EVERY[0]) * d.rnd()) - dt; if (d.glideIn <= 0) { d.glideIn = undefined; d.gliding = GLIDE_FOR[0] + (GLIDE_FOR[1] - GLIDE_FOR[0]) * d.rnd(); } }
    // (struck: Hit once, at once; biting: Bite once, unless it is in the middle of one)
    const hit = !!a.hit && !d.wasHit; d.wasHit = !!a.hit;
    if (hit && sp.Hit) { start(d, 'Hit', nb, { once: true, at: 0, fade: 0.1 }); return; }
    const eatEvery = BITE_EVERY[d.mood];
    if (eatEvery && !a.surf) { d.biteIn = (d.biteIn ?? eatEvery[0] + (eatEvery[1] - eatEvery[0]) * d.rnd()) - dt; }
    const bite = (!!a.bite && !d.wasBite) || (eatEvery && d.biteIn <= 0); d.wasBite = !!a.bite;
    if (bite && sp.Bite && !(c && !c.loop && c.ran < c.end)) { d.biteIn = undefined; start(d, 'Bite', nb, { once: true, at: 0, fade: 0.15 }); return; }
    // (going down: off the top, or a steep dive begun)
    const dive = (d.wasSurf && !a.surf) || (!!a.dive && !d.wasDive); d.wasSurf = !!a.surf; d.wasDive = !!a.dive; d.sinceDive = (d.sinceDive ?? DIVE_GAP) + dt;
    if (dive && sp.Dive && d.sinceDive >= DIVE_GAP && !(c && !c.loop && c.ran < c.end)) { d.sinceDive = 0; start(d, 'Dive', nb, { once: true, at: 0, fade: 0.5 }); return; }
    // (a one-off runs to its end; then the swimming clip for its speed and turn, held at least a moment so it never flickers)
    if (c && !c.loop && c.ran < c.end) return;
    const w = swimClip(d, a);
    // (DINO SOUND 4: Surface from its start, under the water, so the picture shows it come up and its head break the surface, where
  // the breath is heard (breath.js); begun at a random point in its loop it could fade in with its head already out)
  if (!c || !c.loop || (c.clip !== w && (c.ran > 0.6 || w === 'SwimFast' || w === 'Surface' || c.clip === 'Surface'))) start(d, w, nb, { loops: 99, fade: w === 'Surface' || (c && c.clip === 'Surface') ? 0.8 : 0.25 + 0.2 * d.rnd(), ...(w === 'Surface' ? { at: 0 } : {}) });
    const k = d.cur, own = sp[k.clip];
    k.ts = (k.clip === 'Swim' || k.clip === 'SwimFast' || k.clip === 'TurnLeft' || k.clip === 'TurnRight') && own && own[1] > 0 ? Math.max(0.5, Math.min(2.2, Math.max(a.v, SWIM_STILL) / (own[1] * a.s))) : 1;
    if (k.ran >= k.end) k.end = k.ran + k.dur * 99;
  }
  // A TURTLE ON THE SAND (round thirteen): `shore`, where she is in her time ashore (the engine's: 1 up the beach, 2 digging, 3 laying,
  // 4 covering, 5 back down, 6 a hatchling's run). Crawl as she goes, fitted to her speed; Dig while she digs and covers; Idle as she
  // lays; still on the way, she rests a moment in Idle
  function stepShore(d, a, dt, nb) {
    d.seen = frame; d.mood = 'shore'; const sp = d.sp, c = d.cur, ph = a.shore;
    const w = (ph === 2 || ph === 4) && sp.Dig ? 'Dig' : ph === 3 || a.v < SHORE_STILL || !sp.Crawl ? 'Idle' : 'Crawl';
    if (!c || c.clip !== w || !c.loop) start(d, w, nb, { loops: 99, fade: 0.35 + 0.2 * d.rnd() });
    const k = d.cur, own = sp[k.clip];
    k.ts = k.clip === 'Crawl' && own && own[1] > 0 ? Math.max(0.4, Math.min(2.5, a.v / (own[1] * a.s))) : 1;
    if (k.ran >= k.end) k.end = k.ran + k.dur * 99;
  }
  function pickAir(d, nb) { const w = CYCLES.air, clip = pickFrom(w, d.sp, d.rnd(), d.cur ? d.cur.clip : ''), t = w[clip] || [1, 1, 1]; start(d, clip, nb, { loops: t[1] + (t[2] - t[1]) * d.rnd() }); }
  function pickPerch(d, nb) { const w = CYCLES.perch, clip = pickFrom(w, d.sp, d.rnd(), d.cur && d.cur.clip !== 'Land' ? d.cur.clip : ''), t = w[clip] || [1, 1, 1]; start(d, clip, nb, { loops: t[1] + (t[2] - t[1]) * d.rnd() }); }
  // (would this change begin lying down, or getting up, within a few frames of a neighbour doing the same?)
  function clashes(d, to, nb) {
    const ld = d.sp.LieDown; if (!ld) return false;
    const rising = d.lying && (to[0] === 'm' || to !== 's:rest'), lying = !d.lying && to === 's:rest';
    if (!rising && !lying) return false;
    const t0 = rising ? ld[0] : 0;
    return nb.some((q) => q.cur && q.cur.clip === 'LieDown' && q.cur.rev === rising && Math.abs(q.cur.t - t0) < gap * 1.5);
  }
  // what to begin when the mood or the moving/standing changes
  function changed(d, a, nb, was) {
    const moving = d.want[0] === 'm';
    // (getting up: lying down played backwards, then on)
    if (d.lying && (moving || d.mood !== 'rest')) { d.rising = true; const ld = d.sp.LieDown; start(d, 'LieDown', nb, { at: ld ? ld[0] : 1, rev: true, once: true, fade: 0.2 }); d.cur.ts = 1.3; return; }
    const w = wanted(d, a);
    // (first seen resting: it is already lying down)
    if (w === 'LieDown' && !d.cur) { d.lying = true; pickStill(d, nb); return; }
    if (w === 'LieDown') { if (d.sp.LieDown) start(d, 'LieDown', nb, { once: true, at: 0, fade: 0.4 }); else { d.lying = true; pickStill(d, nb); } return; }
    if (w) { start(d, w, nb, { loops: 1 }); if (TRAVEL.has(w)) d.cur.ts = travelScale(w, Math.max(a.v, STILL), d.sp, a.s); return; }
    pickStill(d, nb);
  }
  // THE PUSH APART: two neighbours of a kind on the same clip and within a few frames of each other in it: the one ahead
  // plays a little faster and the one behind a little slower, until they are well apart (it never lets them meet)
  function spread(list, near2) {
    const nudge = new Map(), soft = 2.5 / 30;
    for (const [d, nb] of near2) {
      const c = d.cur; if (!c) continue;
      // (only its nearest neighbour ahead in the clip and its nearest behind count, like beads on a ring pushing apart)
      let ga = Infinity, gb = Infinity, oa = null, ob = null;
      for (const o of nb) {
        const e = o.cur; if (!e || e.clip !== c.clip || e.dur !== c.dur || e.loop !== c.loop || e.rev !== c.rev) continue;
        // (a one-off begun a little after a neighbour's could catch it up at its own faster speed: the same push)
        const g = c.loop ? phaseGap(e.t, c.t, c.dur) : (e.t - c.t) * (c.rev ? -1 : 1);
        if (g >= 0 && g < ga) { ga = g; oa = o; } else if (g < 0 && -g < gb) { gb = -g; ob = o; }
      }
      const rd = c.ts * c.own; let p = 0;
      // (standing clips: the two are always kept apart, the one behind held back to the one ahead's tempo while they are
      // close. Walking and running: two at nearly one tempo are kept apart the same way; two at clearly different
      // tempos (different speeds over the ground) are helped through each other in a frame or two instead, since holding
      // one back would slide its feet)
      const travel = TRAVEL.has(c.clip);
      if (oa && ga < soft) { const ra = oa.cur.ts * oa.cur.own, rel = (rd - ra) / (rd + ra); p += travel && rel > 0.06 ? 0.5 : -(0.3 * (1 - ga / soft) + 0.05 + Math.max(0, rel) * 2.2); }
      if (ob && gb < soft) { const rb = ob.cur.ts * ob.cur.own, rel = (rb - rd) / (rd + rb); p += travel && rel > 0.06 ? -0.5 : 0.3 * (1 - gb / soft) + 0.05 + Math.max(0, rel) * 2.2; }
      if (p) nudge.set(d.id, 1 + Math.max(-0.6, Math.min(0.6, p)));
    }
    return nudge;
  }
  function step(dt, list) {
    frame++;
    // (each animal's neighbours: of its kind, within `near` metres; by a grid so a big crowd stays cheap)
    const cell = near, grid = new Map(), mine = [];
    for (const a of list) {
      let d = D.get(a.id);
      if (!d || d.model !== a.model) { const sp = info(a.model) || { Idle: [4] }; const old = d; d = makeDriver(a.id, a.model, sp); if (old && old.cur && sp[old.cur.clip]) d.cur = { ...old.cur, dur: sp[old.cur.clip][0], end: sp[old.cur.clip][0] }; D.set(a.id, d); }
      const key = a.kind + ':' + Math.floor(a.x / cell) + ':' + Math.floor(a.z / cell); let g = grid.get(key); if (!g) grid.set(key, g = []); g.push([d, a]); mine.push([d, a]);
    }
    const near2 = [], nn = near * near;
    for (const [d, a] of mine) {
      const nb = [], cx = Math.floor(a.x / cell), cz = Math.floor(a.z / cell);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const g = grid.get(a.kind + ':' + (cx + i) + ':' + (cz + j)); if (g) for (const [o, b] of g) if (o !== d && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= nn) nb.push(o); }
      near2.push([d, nb]);
    }
    for (let i = 0; i < mine.length; i++) (mine[i][1].shore ? stepShore : mine[i][1].swim ? stepSwim : mine[i][1].fly ? stepFly : stepOne)(mine[i][0], mine[i][1], dt, near2[i][1]);
    const nudge = spread(mine, near2);
    // (on through time: each its own speed, the push apart, and the fade from the clip before)
    out.clear();
    for (const [d] of mine) {
      const c = d.cur; if (!c) continue;
      const k = (nudge.get(d.id) || 1), adv = dt * c.ts * c.own * k;
      c.ran += Math.abs(adv);
      if (c.rev) c.t = Math.max(0, c.t - adv);
      else if (c.loop) c.t = (c.t + adv) % c.dur;
      else c.t = Math.min(c.dur, c.t + adv);
      if (d.prev) { d.fade += dt / Math.max(0.01, d.fadeT); const p = d.prev; if (p.loop) p.t = (p.t + dt * p.ts * p.own) % p.dur; else p.t = Math.max(0, Math.min(p.dur, p.t + dt * p.ts * p.own * (p.rev ? -1 : 1))); if (d.fade >= 1) { d.prev = null; d.fade = 1; } }
      const f = d.prev ? d.fade * d.fade * (3 - 2 * d.fade) : 1;
      out.set(d.id, { a: { clip: c.clip, t: c.t, w: f, loop: c.loop }, b: d.prev ? { clip: d.prev.clip, t: d.prev.t, w: 1 - f, loop: d.prev.loop } : null, mood: d.mood, lying: d.lying, alt: d.alt, ox: d.ox, oz: d.oz, hd: d.hd });
    }
    // (an animal no longer in the list is let go after a while: it may be back next frame, out of view and in again)
    if (frame % 120 === 0) for (const [id, d] of D) if (frame - d.seen > 600) D.delete(id);
    return out;
  }
  return { step, get drivers() { return D; }, forget: (id) => D.delete(id) };
}
