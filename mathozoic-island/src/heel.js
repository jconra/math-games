// A BABY AT YOUR HEELS: where it goes, how fast, and when it lies down. The page walks it itself (labs/dino/taming.js lead), for the island's own following keeps a grown animal's distance, and a baby is close: beside and a
// little behind you, off now and then to look at something and after you with little runs. Plain sums, no page (tests/heel.test.mjs).
//   const H = makeHeel({ x, z, h, size, top, rand })      size: { long, wide } metres      top: how fast it runs, m/s
//   H.step(dt, { you: { x, z, heading, speed }, people: [{ x, z }], shapes: [walk.js shapes near it], stay, call, bar }) -> { x, z, h, v, mood }
//     bar(x0, z0, x, z) -> [x, z]: walls it may be stopped by        stay: it is to keep where it is        call: come right up to your feet        mood: 'idle', 'rest' (lying down, then asleep)
//   H.at.made            how fast it really came along in the last second, m/s: next to nothing when something holds it, however much it wants to come
//   H.leap(x, z, h)       set down elsewhere (you left it far behind, and nobody saw)
// NOBODY IS WALKED THROUGH: it keeps `legs` from the middle of every person, steps out of the way of one who comes at it, and goes round trunks and all else that stands (inside, below).
//   atLab(lab, p), doorSpot(lab, n)     A SMALL ONE DOES NOT COME INTO THE LAB (its rooms are small, and it soon is not): while you are in there it waits beside the door, the second on the other side; lab: { x, z, r, out: [x, z] }
import { inside } from '../../labs/dino/walk.js?v=6';

// beside, back: metres from you to its place; start: how far off that it may be before it sets out, for a while, now a little, now more, so that it comes in runs; near: there; legs: from a person's middle to its own side; far: as fast as it can
export const HEEL = { beside: 0.62, back: 0.5, start: [0.5, 1.9], near: 0.16, legs: 0.42, far: 5, walk: 0.75, turn: 6.5, lies: [16, 30], roam: 1.0, dodge: 1.05, soft: 0.25 };
// (metres: so far out from the lab's round it stays, itself; where it waits: so far out before the door, so far to the side of the way, the next one that much further)
export const DOOR = { off: 0.35, out: 1.5, side: 1.5, apart: 1.1 };
export const atLab = (lab, p) => Math.hypot(p.x - lab.x, p.z - lab.z) < lab.r + DOOR.off;
export function doorSpot(lab, n = 0) { const [a, b] = lab.out, r = lab.r + DOOR.out, k = (n % 2 ? -1 : 1) * (DOOR.side + DOOR.apart * Math.floor(n / 2)); return { x: lab.x + a * r + b * k, z: lab.z + b * r - a * k, heading: Math.atan2(-a, -b), speed: 0 }; }
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function makeHeel({ x = 0, z = 0, h = 0, size = { long: 0.5, wide: 0.15 }, top = 4.5, rand = Math.random } = {}) {
  let own = 9; const S = { x, z, h, v: 0, side: 1, going: false, gap: 0.8, still: 0, lies: 20, roam: null, roamIn: 6, mood: 'idle', stuck: 0, made: 9 }; let mark = [x, z, 0]; const r = () => size.wide / 2 + 0.06;
  const again = () => { S.gap = HEEL.start[0] + (HEEL.start[1] - HEEL.start[0]) * rand(); S.lies = HEEL.lies[0] + (HEEL.lies[1] - HEEL.lies[0]) * rand(); };
  again();
  // (a step ended inside a trunk or somebody's legs is put beside it instead)
  function clear(px, pz, people, shapes) { for (let k = 0; k < 4; k++) { let moved = false; for (const s of shapes) { const [m, ux, uz] = inside(s, px, pz, r()); if (m > 1e-6) { px += ux * m; pz += uz * m; moved = true; } } for (const p of people) { const dx = px - p.x, dz = pz - p.z, d = Math.hypot(dx, dz), least = Math.min(own, HEEL.legs + r() * 0.5); if (d < least) { const ux = d > 1e-4 ? dx / d : 1, uz = d > 1e-4 ? dz / d : 0; px = p.x + ux * least; pz = p.z + uz * least; moved = true; } } if (!moved) break; } return [px, pz]; }
  return {
    get at() { return S; }, set size(q) { size = q; }, set top(v) { top = v; }, leap(px, pz, ph = S.h) { S.x = px; S.z = pz; S.h = ph; S.v = 0; S.going = false; S.roam = null; own = 0; S.made = 9; mark = [px, pz, 0]; },
    step(dt, { you, people = [you], shapes = [], stay = false, call = false, bar = null, waits = false }) {
      // (set down close against somebody: it moves off to its own distance by and by, never in one frame)
      if (own < 1) { let d = 9; for (const p of people) d = Math.min(d, Math.hypot(S.x - p.x, S.z - p.z)); own = Math.max(own + 0.45 * dt, Math.min(d, 1)); }
      if (!(dt > 0)) return { x: S.x, z: S.z, h: S.h, v: S.v, mood: S.mood }; const fx = Math.sin(you.heading), fz = Math.cos(you.heading), lx = fz, lz = -fx, off = (S.x - you.x) * lx + (S.z - you.z) * lz; if (Math.abs(off) > 0.45) S.side = off > 0 ? 1 : -1;
      const out = HEEL.beside + size.wide / 2, back = HEEL.back + (you.speed > 2.5 ? 0.35 : 0) - Math.min(0.35, size.long * 0.3), ahead = Math.min(0.9, you.speed * 0.3); let tx = you.x + lx * out * S.side - fx * back + fx * ahead, tz = you.z + lz * out * S.side - fz * back + fz * ahead; if (call) { tx = you.x + fx * (0.55 + size.long / 2) + lx * 0.12; tz = you.z + fz * (0.55 + size.long / 2) + lz * 0.12; }
      const dy = Math.hypot(you.x - S.x, you.z - S.z); let d = Math.hypot(tx - S.x, tz - S.z); if (waits) { tx = you.x; tz = you.z; d = Math.hypot(tx - S.x, tz - S.z); } /* (at the door: that very place) */
      // (you standing: it has a look about, a step or two off, now and then; then it lies down)
      if (you.speed > 0.25 || call || stay || waits) { S.roam = null; S.roamIn = 5 + 6 * rand(); } else if (!S.going && (S.roamIn -= dt) < 0) { if (S.roam) { S.roam = null; S.roamIn = 6 + 9 * rand(); } else if (S.still < S.lies - 4) { const a = rand() * Math.PI * 2; S.roam = [you.x + Math.sin(a) * (HEEL.roam + 0.5 * rand()), you.z + Math.cos(a) * (HEEL.roam + 0.5 * rand())]; S.roamIn = 2.5 + 3 * rand(); } }
      if (S.roam) { [tx, tz] = S.roam; d = Math.hypot(tx - S.x, tz - S.z); }
      // (somebody comes right at it: out of the way, to the nearer side)
      let dodge = null; for (const p of people) { const px = S.x - p.x, pz = S.z - p.z, pd = Math.hypot(px, pz), v = p.speed || 0; if (v < 0.3 || pd > HEEL.dodge + v * 0.3) continue; const ph = p.heading ?? you.heading, ux = Math.sin(ph), uz = Math.cos(ph), on = px * ux + pz * uz, side = px * uz - pz * ux; if (on > -0.1 && Math.abs(side) < 0.5 + r()) { const s = side >= 0 ? 1 : -1; dodge = [S.x + uz * s * 0.9 + ux * 0.3, S.z - ux * s * 0.9 + uz * 0.3, v]; } }
      if (dodge) { [tx, tz] = dodge; d = Math.hypot(tx - S.x, tz - S.z); }
      const wants = dodge || (!stay && (S.roam || call ? d > HEEL.near : S.going ? d > HEEL.near : d > (waits ? 0.45 : S.gap))); if (wants !== S.going && !dodge) { if (S.going) again(); S.going = !!wants; } if (dodge) S.going = true;
      let want = 0; if (S.going) { const run = dodge ? Math.max(1.4, dodge[2] * 1.2) : S.roam ? HEEL.walk * 0.8 : clamp(d * 1.9 + you.speed * 0.85, HEEL.walk, dy > HEEL.far ? top : Math.max(1.6, Math.min(top, you.speed * 1.3 + 1.6))); want = d < 0.5 && you.speed < 0.3 ? Math.min(run, 0.35 + d * 1.4) : run; }
      // (it goes the way it faces: turned well away it turns first, and only then sets out)
      const wantH = S.going && d > 0.05 ? Math.atan2(tx - S.x, tz - S.z) : S.v < 0.1 && !stay && dy < 2.4 && dy > 0.3 && S.mood !== 'rest' && Math.abs(wrap(Math.atan2(you.x - S.x, you.z - S.z) - S.h)) > 1.5 ? Math.atan2(you.x - S.x, you.z - S.z) : S.h, dh = wrap(wantH - S.h), most = HEEL.turn * dt * (S.v < 0.2 ? 0.5 : 1); S.h = wrap(S.h + clamp(dh, -most, most)); if (Math.abs(dh) > 1.0) want *= 0.25; else if (Math.abs(dh) > 0.5) want *= 0.65;
      const quick = want > S.v ? 7 : 11; S.v += clamp(want - S.v, -quick * dt, quick * dt); if (!S.going && S.v < 0.05) S.v = 0;
      const x0 = S.x, z0 = S.z; [S.x, S.z] = clear(S.x + Math.sin(S.h) * S.v * dt, S.z + Math.cos(S.h) * S.v * dt, people, shapes); const went = Math.hypot(S.x - x0, S.z - z0) / dt;
      // (held by something: along it, by the side it is nearer to)
      if (S.going && S.v > 0.5 && went < S.v * 0.35) { S.stuck += dt; if (S.stuck > 0.15) { S.side = -S.side; const a = S.h + (S.turnBy ||= rand() < 0.5 ? 1 : -1) * 1.3; [S.x, S.z] = clear(S.x + Math.sin(a) * S.v * dt, S.z + Math.cos(a) * S.v * dt, people, shapes); } } else { S.stuck = 0; S.turnBy = 0; } if (bar) [S.x, S.z] = bar(x0, z0, S.x, S.z);
      // (made: how fast it really came along, over the last second, from where it was to where it is. v is only how fast it goes; one held on a spot by a wall, or stepping to and fro before it, has v and makes nothing)
      if ((mark[2] += dt) >= 1) { S.made = Math.hypot(S.x - mark[0], S.z - mark[1]) / mark[2]; mark = [S.x, S.z, 0]; }
      const v = Math.hypot(S.x - x0, S.z - z0) / dt; S.still = you.speed < 0.25 || stay ? S.still + dt : 0; S.mood = !S.going && v < 0.1 && (S.still > S.lies || (stay && S.still > 4)) ? 'rest' : 'idle'; return { x: S.x, z: S.z, h: S.h, v: Math.min(v, S.v + 0.4), mood: S.mood };
    },
  };
}
