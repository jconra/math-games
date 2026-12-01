// HENS ON THE DRY WORLDS: THE PLAIN RULES OF A FLOCK (no three.js, no page: the tests run it in node). Where the flocks
// live and which worlds have them: src/planet/herdsplan.js (herdHomes, HERD_WORLDS); the drawing: src/planet/herds.js.
// The game's maker, 2026-12-01, of other farm animals on the worlds: "Like maybe some chickens", and "I imagined the
// chickens on the drier worlds.. since they could manage with eating bugs and stuff."
//
// MATHWOOD'S OWN HENS, THEIR WAYS: the town's chickens' steps (mathwood-valley/src/townlife.js: think, begin, pickTarget,
// animate) followed line for line, with its very numbers (mathwood-valley/src/chickenways.js CHICKEN, which the town's
// flock reads too). Each hen has its flock's spot and wanders within CHICKEN.roam of it: a few steps at a potter, then
// it pecks at the ground or stands and looks about; something coming close and it runs (the Run clip: legs going, wings
// flapping) for a second or two, its neighbours within CHICKEN.panic with it, and keeps going while the thing is still
// close; then it slows, stands, shakes its feathers, and wanders back. A short run, never a deer's long bolt. What is the
// planet's own (the town has wagons, a horse and a dog; the planet has her on foot and the ship):
//   - HER ON FOOT is the town's person on foot (CHICKEN.scare.foot; half as near while she stands still).
//   - THE SHIP COMING DOWN (herdsplan.js's rule: low, in the air, dropping) is a mover too, as a wagon on the move is in
//     the town: it scares a hen within HENS.ship metres of it (straight, its height counted), and the hen runs from it
//     and keeps running while it is within 1.3 times that. Down and standing, it scares only a hen under it, within
//     HENS.pad of its middle (a wagon standing still scares only those against it), and no hen walks in there (its hull
//     and its ramp). A flock
//     whose spot it came down on is given a new spot out of its way (herdsplan.js's run, as a herd sent off).
//   - Where a hen may step: herdsplan.js standTest (not up a cliff, on rock, in a tree, in water deeper than a hoof, on
//     the wreck, the pods or the walks to them), with the hens' own pad; the ground repeats (every distance by wrapD).
//
//   makeFlock(def, ctx)        a flock at its home: { id, animal: 'hen', ramp, home, mid (its spot), deer: [hens] ... }
//   stepFlock(H, dt, ctx)      its hens' steps (ctx: { rand, free, P, movers }); hen.clip / .fade / .speed / .ruffle
//                              say what the drawing plays (the town's animate)
//   startle(H, x, z)           every hen of it runs away from (x, z) now (the Planet Lab's row, the rigs)
import { CHICKEN } from '../../../mathwood-valley/src/chickenways.js';
import { wrapD } from './land.js';

// THE PLANET'S OWN NUMBERS FOR HENS
//   flock      how many hens a flock has (the town keeps two or three by each door and the square; a coop's run six)
//   pad        metres from where the ship stands (its middle) that no hen walks within (the Medic's hull and its ramp)
//   spot       a flock's spot within pad + this of where the ship stands, or of it low over the ground: a new spot
//   ship       metres from the ship coming down within which a hen runs from it (its middle; straight, its height counted):
//              a few metres off its hull, as a wagon scares those along its sides. (At 24, the Medic setting down by the
//              ramp's flock sent all of it off, and as she stepped out it was 20 m from her and more: dots in the game's
//              picture; at 18 only the hens nearest the hull run, and the flock is still by the ramp's foot)
//   most       per quality level, the most hens a flock draws (the same homes on every level)
//   back       a hen's back over the ground (m), for the line of sight to it (herdsplan.js inSight)
export const HENS = { flock: [5, 8], pad: 14, spot: 2, ship: 18, most: { low: 5, medium: 6, high: 8 }, back: 0.35 };
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function makeFlock(def, { rand, free, most = Infinity, P }) {
  const rr = (a, b) => a + rand() * (b - a);
  const n = Math.max(1, Math.min(def.does + 1, most));   // (does: the flock's others, drawn as a herd's are)
  const H = { id: def.id, animal: 'hen', ramp: !!def.ramp, home: { x: def.x, z: def.z }, mid: { x: def.x, z: def.z }, r: CHICKEN.roam, state: 'calm', t: 0, deer: [],
    dist: 1e9, show: false, every: 1, shadows: false, flight: 0, acc: 0 };
  for (let i = 0; i < n; i++) {
    const kind = CHICKEN.kinds[Math.floor(rand() * CHICKEN.kinds.length)];
    const c = { kind, i, size: rr(CHICKEN.size[0], CHICKEN.size[1]), x: def.x, z: def.z, h: rand() * Math.PI * 2, v: 0, want: 0, state: 'stand', t: rr(0.5, 3),
      tx: 0, tz: 0, from: -1, n: 0, clip: 'Idle', fade: 0, speed: 1, ruffle: false, ruffled: false };
    // a free place near its spot to start from
    for (let k = 0; k < 12; k++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * H.r * 0.8, x = def.x + Math.sin(a) * r, z = def.z + Math.cos(a) * r;
      if (free(x, z)) { c.x = x; c.z = z; break; }
    }
    H.deer.push(c);
  }
  H.animals = H.deer;
  return H;
}

// THE MOVERS (made once for the plan, set each frame by herdsplan.js): [0] her on foot, [1] the ship coming down
export function makeMovers() { return [0, 1].map(() => ({ on: false, x: 0, z: 0, y: 0, px: 0, pz: 0, vx: 0, vz: 0, v: 0, scare: 0, seen: false, ship: false })); }
export function setMover(m, dt, x, z, scare, P) {
  if (!m.seen) { m.px = x; m.pz = z; m.seen = true; }
  m.vx = dt > 0 ? wrapD(x - m.px, P) / dt : 0; m.vz = dt > 0 ? wrapD(z - m.pz, P) / dt : 0; m.v = Math.hypot(m.vx, m.vz);
  if (m.v > 40) { m.v = m.vx = m.vz = 0; }   // (a jump to another place isn't speed)
  m.px = x; m.pz = z; m.x = x; m.z = z; m.scare = scare; m.on = true;
}

// how far a mover is from a hen: across the ground, and for the ship coming down its height over the hen counted too
function moverD(c, m, P, ground) {
  const d = Math.hypot(wrapD(c.x - m.x, P), wrapD(c.z - m.z, P));
  return m.ship ? Math.hypot(d, m.y - ground(c.x, c.z)) : d;
}

// a new place to walk to, near its spot (and where a hen may go)
function pickTarget(H, c, { rand, free, P }) {
  const s = H.mid, rr = (a, b) => a + rand() * (b - a);
  for (let k = 0; k < 8; k++) {
    // mostly a short way from where it is, drawn back toward its spot when it has strayed
    const a = rand() * Math.PI * 2, r = rr(0.5, 2.2);
    let x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
    const ox = wrapD(x - s.x, P), oz = wrapD(z - s.z, P), dh = Math.hypot(ox, oz);
    if (dh > H.r) { x = s.x + ox * H.r / dh * 0.8; z = s.z + oz * H.r / dh * 0.8; }
    if (free(x, z)) { c.tx = x; c.tz = z; return true; }
  }
  return false;
}
function begin(H, c, state, ctx) {
  const rr = (a, b) => a + ctx.rand() * (b - a);
  c.state = state;
  if (state === 'walk') { if (!pickTarget(H, c, ctx)) return begin(H, c, 'stand', ctx); c.want = rr(CHICKEN.walk[0], CHICKEN.walk[1]); }
  else if (state === 'peck') { c.want = 0; c.v = 0; c.t = 1.4 * Math.ceil(rr(1.01, 4)); play(c, 'Peck', 0.2); }
  else if (state === 'stand') { c.want = 0; c.v = 0; c.t = rr(2, 6); }
  else if (state === 'settle') {
    // it slows to a stop, then stands and shakes its feathers (animate starts Idle just before its ruffle)
    c.want = 0; c.t = rr(CHICKEN.settle[0], CHICKEN.settle[1]); c.ruffled = false;
  }
  else if (state === 'run') { c.want = rr(CHICKEN.run[0], CHICKEN.run[1]); c.t = rr(CHICKEN.calm[0], CHICKEN.calm[1]); }
}
// (what the drawing plays: the town's ch.play(name, fade, speed))
function play(c, name, fade, speed = 1) { c.clip = name; c.fade = fade; c.speed = speed; }
// the clip for its pace (Walk or Run at the speed that keeps its feet on the ground), or for what it is doing standing
function animate(c) {
  const st = CHICKEN.stride;
  if (c.v > 0.04) {
    if (c.v < CHICKEN.runFrom) play(c, 'Walk', 0.15, c.v / st.Walk);
    else play(c, 'Run', 0.12, c.v / st.Run);
  } else if (c.state === 'peck') play(c, 'Peck', 0.2);
  else if (c.state === 'settle' && !c.ruffled) {
    // stopped after a scare: Idle from just before its wing ruffle (once)
    play(c, 'Idle', 0.2); c.ruffle = true; c.ruffled = true;
  } else play(c, 'Idle', 0.25);
}
// the nearest mover close enough to scare this hen (its index, or -1)
function threat(c, { movers, P, ground }) {
  let best = -1, bd = 1e9;
  for (let i = 0; i < movers.length; i++) {
    const m = movers[i]; if (!m.on) continue;
    const d = moverD(c, m, P, ground), r = m.ship ? m.scare : m.scare * (m.v > 0.4 ? 1 : 0.5);
    if (d < r && d < bd) { bd = d; best = i; }
  }
  return best;
}

function think(H, c, dt, ctx) {
  const { movers, P, free } = ctx, s = H.mid;
  const th = threat(c, ctx);
  if (th >= 0 && c.state !== 'run') {
    if (!H.deer.some((o) => o.state === 'run')) H.flight++;
    begin(H, c, 'run', ctx); c.from = th;
    // one bolts, and the ones beside it go too
    for (const o of H.deer) {
      if (o !== c && o.state !== 'run' && Math.hypot(wrapD(o.x - c.x, P), wrapD(o.z - c.z, P)) < CHICKEN.panic) { begin(H, o, 'run', ctx); o.from = th; }
    }
  }
  let wantH = c.h;
  switch (c.state) {
    case 'run': {
      const m = c.from >= 0 ? movers[c.from] : null;
      if (m && m.on) {
        // away from it, with a little dodge either way, and back toward its spot if it has run far
        const ax = wrapD(c.x - m.x, P), az = wrapD(c.z - m.z, P);
        wantH = Math.atan2(ax, az) + Math.sin(c.n * 0.07) * 0.4;
        // something coming faster than it can run: out of its way, to the side, rather than straight ahead of it
        if (m.v > c.v + 0.5) {
          const side = m.vx * az - m.vz * ax > 0 ? 1 : -1;
          wantH = Math.atan2(ax - side * m.vz, az + side * m.vx);
        }
        const hx = wrapD(s.x - c.x, P), hz = wrapD(s.z - c.z, P), dh = Math.hypot(hx, hz);
        if (dh > H.r * 1.8) wantH += wrapA(Math.atan2(hx, hz) - wantH) * 0.5;
        if (moverD(c, m, P, ctx.ground) < m.scare * 1.3) c.t = Math.max(c.t, 0.3);   // (still too close: keep going)
      }
      if ((c.t -= dt) <= 0) begin(H, c, 'settle', ctx);
      break;
    }
    case 'walk': {
      const dx = wrapD(c.tx - c.x, P), dz = wrapD(c.tz - c.z, P), d = Math.hypot(dx, dz);
      wantH = Math.atan2(dx, dz);
      if (d < 0.15) begin(H, c, ctx.rand() < 0.6 ? 'peck' : 'stand', ctx);
      else if (d < 0.5) c.want = Math.max(0.12, Math.min(c.want, d * 0.6));   // (slowing as it gets there)
      break;
    }
    case 'peck': case 'stand':
      if ((c.t -= dt) <= 0) begin(H, c, 'walk', ctx);
      break;
    case 'settle':   // (its time counts once it has stopped, so the feather shake is seen)
      if (c.v <= 0.04 && (c.t -= dt) <= 0) begin(H, c, 'walk', ctx);
      break;
    default: break;
  }
  // turn, then go: a step where it may not go turns it instead (where it stands now is not fit, the ship come down by
  // it: any step out is taken, so it can leave)
  const turn = c.state === 'run' ? CHICKEN.turn.run : CHICKEN.turn.walk;
  c.h += wrapA(wantH - c.h) * Math.min(1, turn * dt);
  c.v += (c.want - c.v) * Math.min(1, (c.want > c.v ? 7 : 5) * dt);
  if (c.v > 0.02) {
    const step = c.v * dt, nx = c.x + Math.sin(c.h) * step, nz = c.z + Math.cos(c.h) * step;
    if (!free(c.x, c.z) || free(nx, nz)) { c.x = nx; c.z = nz; }
    else { c.h += (c.n & 1 ? 1 : -1) * 1.2; if (c.state === 'walk') begin(H, c, 'stand', ctx); }
  }
  c.n++;
  animate(c);
}

export function stepFlock(H, dt, ctx) {
  for (const c of H.deer) think(H, c, dt, ctx);
  H.state = H.deer.some((c) => c.state === 'run') ? 'flee' : 'calm';
}

// every hen of the flock runs away from (x, z) now, a short run as from someone come too close (the lab's Startle)
export function startle(H, x, z, ctx) {
  const P = ctx.P;
  if (!H.deer.some((o) => o.state === 'run')) H.flight++;
  for (const c of H.deer) { begin(H, c, 'run', ctx); c.from = -1; c.h = Math.atan2(wrapD(c.x - x, P), wrapD(c.z - z, P)) + (ctx.rand() - 0.5) * 0.6; }
  H.state = 'flee';
}
