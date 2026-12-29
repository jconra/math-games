// THE PEOPLE: you, your partner and the scientists round the table, all of Pi Nebula's crew kit (kit/crew.js) in its researchers' clothes,
// each as cast.js has them and as they were changed on the slides. You and your partner are both walked by Pi Nebula's own walking (src/player.js), so what
// stops one stops the other; the scientists sit where they are. The small moves (the head turning, the hands of someone talking, the
// weight over from leg to leg) are the station people's (src/moves.js), each person at a pace and from a moment of their own.
import * as THREE from 'three';
import { makeCrew, HAIR_MEANS } from '../../pi-nebula/kit/crew.js';
import { makePlayer, shine, MOVE, STAND } from '../../pi-nebula/src/player.js';
import { addMoves, setHold } from '../../pi-nebula/src/moves.js';
import { handsAt, surfaceAhead } from '../../pi-nebula/src/atwork.js';
import { offStep } from './follow.js?v=7';
import { makeTurn, gait } from './steps.js?v=3';
import { CAST, EVERYONE, FACE, recipeOf } from './cast.js?v=7';
import { RESTS, restHold, makeFingers } from './resting.js?v=1';

// (who they all are, by the chairs they sit on: cast.js)
export const HEAD = 1.5, sat = (c) => FACE.sits[c.body === 'f' ? 'woman' : 'man'];                  // (how high eyes are over the feet, and over a chair's seat)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const turnTo = (a, b, most) => { const d = wrap(b - a); return wrap(a + Math.sign(d) * Math.min(Math.abs(d), most)); };
const dress = (c) => c.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });

// (the small moves read off someone standing calmly which way their palms and wrists lie: made of someone who had never stood, the hands lay on edge)
const standing = (c) => { c.play(STAND, { fade: 0 }); c.update(0); return addMoves(c); };
// SOMEONE AT THE TABLE, in their chair. S.step(dt, { look: a point, do: 'speak' | 'listen' | 'ready' | null }) each frame. was: the one whose place they take (the same
// person with another head or other hair, table.js): they go on from the very moment of it the other was in. S.turnsTo(a): that far round on their seat, radians, to someone beside them
export function sitter(c, def, seat, nr, floor, was = null) {
  const S = { id: def.id, c, moves: standing(c), sits: true, at: seat.at.clone(), heading: seat.heading, head: new THREE.Vector3(), up: 0, lean: 0 }, M = S.moves, f = [Math.sin(S.heading), Math.cos(S.heading)];
  c.root.position.copy(S.at).setY(floor); c.root.rotation.set(0, S.heading, 0); S.head.set(S.at.x + f[0] * FACE.ahead, S.at.y + sat(c), S.at.z + f[1] * FACE.ahead); dress(c);
  // (its own pace, and begun at a moment of its own)
  c.play('Sit_Listen', { fade: 0, speed: 0.84 + nr * 0.05 }); const a = c.person.cur; if (a) a.time = was ? was.c.person.cur.time : a.getClip().duration * ((nr * 0.37 + Math.random() * 0.2) % 1); if (was) goesOn(M, was.moves); c.update(0); M.sitting = true;
  // (the women's sitting clip holds the legs out straight, as on a low bench: here their feet are put on the floor, the knees bent, each a
  // little differently)
  const spot = (out, a, b, y) => out.set(S.at.x + f[0] * a + f[1] * b, y, S.at.z + f[1] * a - f[0] * b);
  if (c.body === 'f') { const g = (a, b) => spot(new THREE.Vector3(), a, b, floor + 0.085), k = [0.4, 0.46, 0.43][nr % 3]; M.bed = { crouch: true, hipsStay: true, k: 1, footK: 1, legs: 1, lean: 0, roll: 0, out: 0.12, feet: [g(k, 0.1), g(k - 0.07 + (nr % 2) * 0.12, -0.1)], pole: new THREE.Vector3(f[0], 0.55, f[1]), ahead: new THREE.Vector3(f[0], 0, f[1]) }; }
  // (nobody is seen laying their hands down as the room comes in sight: they lie there from the first frame)
  if (!was) M.snap = true;
  // (the hands: at rest in a way of their own, resting.js, the fingers bent for as long as they lie so, let go as they get up or talk; up to say they are ready)
  let t = was ? was.t : Math.random() * 5, want = null, late = 0, lies = false, bent = was ? was.bent : 1; const rest = RESTS[def.id], H = {}, both = [0, 0], fingers = (c.root.updateMatrixWorld(true), makeFingers(c.bones)), clip = c.person.update.bind(c.person); Object.defineProperty(S, 'bent', { get: () => bent });
  c.person.update = (dt) => { clip(dt); if (!lies && !bent) return; bent += ((lies ? 1 : 0) - bent) * (1 - Math.exp(-dt * 6)); if (!lies && bent < 0.002) bent = 0; lies = false; both[0] = both[1] = bent; both[nr % 2] *= 1 - S.up; fingers.bend(rest.hands, both, t); };
  const look = was ? was.look.clone() : new THREE.Vector3().copy(S.head).add(new THREE.Vector3(f[0] * 3, -0.2, f[1] * 3)), aim = look.clone(); S.look = look; Object.defineProperty(S, 't', { get: () => t });
  S.step = (dt, { look: at, do: doing }) => {
    t += dt; round(dt); if (at) aim.copy(at); look.lerp(aim, 1 - Math.exp(-dt * 7)); M.look = look; c.lookAt?.(look);
    if (doing !== want) { want = doing; late = 0; }
    late += dt;
    // (a speaker's own hands move: moves.js gives a sitter's arms to a talk only while they are not marked as sitting; the lean stays small)
    M.talk = doing === 'speak' ? 'speak' : doing ? 'listen' : null; M.sitting = doing !== 'speak';
    // (ready: a hand up from the lap, open, for most of a second)
    const up = doing === 'ready' && late < 0.75 ? 1 : 0; S.up += (up - S.up) * (1 - Math.exp(-dt * 9));
    M.bow = doing !== 'speak' && !up ? rest.bow : 0;                 // (leaning in over the table)
    if (doing !== 'speak' || S.up > 0.02) { restHold(rest, S.at, f, H); if (S.up > 0.002) handUp(S.up); setHold(M, H); lies = true; } else M.hold = null;
    c.update(dt);
  };
  // (turned on the seat, everything that was laid out by the way they face goes round with them: feet on the floor, hands in the lap)
  let turned = was ? was.turned : 0, turns = was ? was.turning : 0; Object.defineProperties(S, { turned: { get: () => turned }, turning: { get: () => turns } }); S.turnsTo = (a) => { turns = a; };
  function round(dt) {
    if (Math.abs(turns - turned) < 1e-4) return; turned += (turns - turned) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(turns - turned) < 2e-3) turned = turns; lay();
  }
  function lay() {
    const h = S.heading + turned; f[0] = Math.sin(h); f[1] = Math.cos(h); c.root.rotation.set(0, h, 0); const B = M.bed; if (B) { const k = [0.4, 0.46, 0.43][nr % 3]; spot(B.feet[0], k, 0.1, floor + 0.085); spot(B.feet[1], k - 0.07 + (nr % 2) * 0.12, -0.1, floor + 0.085); B.pole.set(f[0], 0.55, f[1]); B.ahead.set(f[0], 0, f[1]); }
  }
  if (turned) lay();
  // (k of the way from where that hand lies to beside their shoulder, open, the palm ahead)
  function handUp(k) { const i = nr % 2, g = i ? -1 : 1, to = (q, x, y, z) => { q[0] += (x - q[0]) * k; q[1] += (y - q[1]) * k; q[2] += (z - q[2]) * k; }; to(H.hands[i], S.at.x + f[1] * 0.27 * g + f[0] * 0.3, S.at.y + 0.76, S.at.z - f[0] * 0.27 * g + f[1] * 0.3); to(H.palms[i], f[0], 0.15, f[1]); to(H.fingers[i], 0, 1, 0); }
  return S;
}
// (one body's small moves gone on with by another: where the head was turned to, how far through a nod)
const goesOn = (M, old) => { for (const [k, v] of Object.entries(old)) if (typeof v === 'number' && k in M) M[k] = v; };
// SOMEONE STANDING BY THE TABLE (the head researcher, beside his screen): the same calls as a sitter's
export function stander(c, def, spot, nr, floor, was = null) {
  const S = { id: def.id, c, moves: standing(c), sits: false, at: spot.at.clone().setY(floor), heading: spot.heading, head: spot.at.clone().setY(floor + FACE.stands), up: 0, lean: 0 }, M = S.moves; c.root.position.copy(S.at); c.root.rotation.set(0, S.heading, 0); dress(c);
  c.play(STAND, { fade: 0, speed: 0.86 + nr * 0.03 }); const a = c.person.cur; if (a) a.time = was ? was.c.person.cur.time : a.getClip().duration * Math.random(); if (was) goesOn(M, was.moves); c.update(0);
  const look = was ? was.look.clone() : S.head.clone().add(new THREE.Vector3(Math.sin(S.heading) * 3, -0.2, Math.cos(S.heading) * 3)), aim = look.clone(); S.look = look; let t = 0; Object.defineProperty(S, 't', { get: () => t });
  S.step = (dt, { look: at, do: doing }) => { t += dt; if (at) aim.copy(at); look.lerp(aim, 1 - Math.exp(-dt * 7)); M.look = look; c.lookAt?.(look); M.talk = doing === 'speak' ? 'speak' : doing ? 'listen' : null; M.stand = 1; c.update(dt); };
  return S;
}
// a person of the cast put where they are: seats: the chairs, in the world (lab.places().seats); spot: a place in the plan, in the world
export const settle = (c, id, nr, { seats, floor, at, heading }, was = null) => { const C = CAST[id], def = { id }; return C.stand ? stander(c, def, { at: at([C.stand.at[0], 0, C.stand.at[1]]), heading: heading(C.stand.heading) }, nr, floor, was) : sitter(c, def, seats[C.seat], nr, floor, was); };

// the fastest anyone here runs, m/s: your partner, coming up from behind
export const SPRINT = 5.9;
// THE TWO OF YOU BEGUN EARLY, where it is known who they are (a saved game): their files asked for and their movements made to measure while the rooms are being built; makePeople then finds them done
// (what this game asks of the crew kit, as table.js does at the slides: hair as light as its colour says, brows and beard in the hair's colour)
const asks = (lib) => { lib.hairMeans = HAIR_MEANS; lib.faceHair = true; };
export function peopleAhead(lib, two) {
  asks(lib);
  for (const q of [two.me, two.partner]) { const r = recipeOf(q.id, q), hand = r.hand !== undefined ? r.hand : lib.handFor(r.suit), wait = (p) => p?.catch?.(() => {}); for (const [k, id] of Object.entries({ suit: r.suit, head: r.head, hair: r.hair, hand })) if (id && lib.fileOf(k, id)) wait(lib.part(k, id)); wait(lib.clipsFor(r.suit, hand)); }
}
// who: the two of you, { me, partner } (cast.js tidyTwo), or a call that gives a promise of it, while a new game's player still chooses. others: are the rest at the
// table; at, heading: a place and a way in the plan, in the world. table: those a new game's slides have made already (table.js): nobody is made twice
// (turn: a call that gives a promise, the next frame: one person at a time then, and a turn between; left out: all at once)
export async function makePeople({ lib, scene, walls, places, who, others = true, turn = null, table = null, at, heading }) {
  asks(lib);
  const two = typeof who === 'function' ? await who() : who, floor = places.way[0].y, seated = [], place = { seats: places.seats, floor, at, heading }, rest = others ? EVERYONE.filter((id) => id !== two.me.id && id !== two.partner.id) : [];
  // (someone at the table made already gets up as they are: the same body, the same small moves, player.js `made`)
  const walker = async (q) => { const S = table?.take(q.id), P = await makePlayer({ lib, recipe: recipeOf(q.id, q), walls, scene, made: S ? { c: S.c, moves: S.moves } : null }); P.id = q.id; P.name = q.name; P.sitter = S || null; if (S) { P.pos.copy(S.at).setY(floor); P.drawnY = floor; P.heading = S.heading; } dress(P.c); return P; };
  const [me, partner] = turn ? [await walker(two.me), await walker(two.partner)] : await Promise.all([walker(two.me), walker(two.partner)]);
  if (table) for (const id of rest) seated.push(table.take(id)); else { const made = await Promise.all(rest.map((id) => makeCrew(lib, recipeOf(id)))); for (const [i, c] of made.entries()) { scene.add(c.root); seated.push(settle(c, rest[i], EVERYONE.indexOf(rest[i]), place)); } }
  if (table) scene.add(table.group);
  // (nobody breathes as another does: each one's standing clip at its own pace and from its own moment)
  for (const [P, k] of [[me, 1.06], [partner, 0.91]]) { P.ownPace = k; P.shift = Math.random(); }
  const pace = (P) => { const p = P.c.person; if (p.curName === STAND && p.cur) { if (P.shift != null) { p.cur.time = p.cur.getClip().duration * P.shift; P.shift = null; } p.cur.timeScale = P.ownPace; } else P.shift ??= Math.random(); };
  const headOf = (P, out) => out.set(P.pos.x, P.drawnY + HEAD - (HEAD - 0.5 - sat(P.c)) * (P.low || 0), P.pos.z);      // (low: how much they still sit, rising.js)
  // the stance's own small life, and where someone looks: `at` a point, or null (ahead)
  const heed = (P, at, talk = null) => { const M = P.moves; if (at) { (P.sees ||= at.clone()).lerp(at, 0.2); M.look = P.sees; } else { M.look = null; P.sees = null; } P.c.lookAt?.(at ? P.sees : null); M.talk = talk; };
  const phase = (P) => { const p = P.c.person; return p.cur && /^(Walk|Run)$/.test(p.curName) ? (p.cur.time / p.cur.getClip().duration % 1 + 1) % 1 : null; };
  // the legs' own way of going at the speed they really have (steps.js gait): a clip and how fast, for makePlayer's update
  const legs = (P) => { if (!(P.speed > 0.15)) { P.gait = 'Walk'; return LEGS; } P.gait = gait(P.speed, P.gait); GO.clip = P.gait; GO.clipSpeed = Math.max(0.5, Math.min(2.2, P.speed / P.c.stride[P.gait])); return GO; }, LEGS = { clip: null, clipSpeed: 1 }, GO = { clip: 'Walk', clipSpeed: 1 };
  // SOMEONE STANDING TURNS WITH THEIR FEET (steps.js makeTurn): each shoe stands where it is till it is its turn to be lifted round. The shoes are
  // put there by Pi Nebula's own leg sums (moves.js M.bed, `crouch`: worn over the standing clip, the hips where that has them)
  const bone = (P, n) => { P.bones ||= {}; if (P.bones.of !== P.c) { P.bones = { of: P.c }; P.c.root.traverse((o) => { if (o.isBone) P.bones[o.name] = o; }); } return P.bones[n]; }, tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const ankle = (P, s) => { const L = bone(P, 'LowerLeg' + s); L.updateWorldMatrix(true, false); return tA.setFromMatrixPosition(L.matrixWorld).addScaledVector(tB.setFromMatrixColumn(L.matrixWorld, 1).normalize(), P.moves.body.b); };
  // Standing at ease they have their weight on one leg (moves.js THE STANCE, its share M.standNow): that goes first, in `settle` seconds, for it is
  // not worn with M.bed and would be gone between two pictures, a shoe with it; and it comes back by itself when the turn is done. Called away in
  // the middle of a turn, the shoes are let go in `letGo` seconds as they walk off
  const EASE = { settle: 0.2, letGo: 0.25, down: 0.16 }, soft = (u) => u * u * (3 - 2 * u), stance = (M, share, dt) => { M.standNow = 1 + (share - 1) * Math.exp(5 * dt); };      // (moves.js eases it toward 1 once more before it is drawn: allowed for)
  function turnOn(dt, P, to) {
    const T = P.turning ||= Object.assign(makeTurn(), { on: false, set: false, k: 0, off: 0, ys: [0, 0] });
    if (!T.on) { T.on = true; T.set = false; T.stood = P.moves.standNow; T.pre = T.stood > 0.02 ? 1 : 0; }
    if (!T.set) {
      if (T.pre > 0) { T.pre = Math.max(0, T.pre - dt / EASE.settle); stance(P.moves, T.stood * soft(T.pre), dt); return; }
      const h = P.heading, c = Math.cos(h), s = Math.sin(h), own = ['L', 'R'].map((q, i) => { const L = P.legs?.of === P.c && P.legs.short ? P.legs : null, a = L ? L.sides[i].to : ankle(P, q) /* (climbing, slope.js draws the steps shorter than the clip has them) */, x = a.x - P.pos.x, z = a.z - P.pos.z; T.ys[i] = a.y - P.drawnY; return [x * c - z * s, x * s + z * c]; });
      // (how the feet stand when at rest, kept from the last time they did. Stopped in the middle of a stride they are brought there first, steps.js `home`: they stayed half a metre apart, one shoe in the air, for as long as the turn took; and a stride's length up a hill is a knee's height)
      const eased = P.speed < 0.02 && T.stood > 0.5 && P.clip === STAND; if (eased) P.stands = { of: P.c, own: own.map((q) => [...q]), ys: [...T.ys] }; const w = P.moves.body.w, H = P.stands?.of === P.c ? P.stands : { own: [[w, 0.01], [-w, 0.02]], ys: [0.02, 0.02] }; T.rest = H; T.down = 0; T.start(h, own, eased ? null : H.own, T.ys.map((y, i) => y - H.ys[i])); T.set = true; T.k = 1; T.off = 0;
      T.bed ||= { crouch: true, hipsStay: true, k: 1, footK: 0, legs: 0, lean: 0, roll: 0, out: 0.12, feet: [new THREE.Vector3(), new THREE.Vector3()], pole: new THREE.Vector3(), toes: [new THREE.Vector3(), new THREE.Vector3()], n: 0, get ahead() { return this.toes[this.n++ & 1]; } };      // (ahead: asked for once a leg, the left first)
    }
    const r = T.step(dt, to), D = T.bed, h = T.from, c = Math.cos(h), s = Math.sin(h); P.heading = r.heading; T.k = r.busy ? 1 : Math.max(0, T.k - dt / 0.2); D.footK = D.legs = T.k; D.n = 0; D.pole.set(Math.sin(P.heading), 0, Math.cos(P.heading));
    const down = T.home ? soft(T.down = Math.min(1, T.down + dt / EASE.down)) : 0;          // (brought home: a shoe still in the air comes to the ground first, wherever it is)
    r.feet.forEach((f, i) => { D.feet[i].set(P.pos.x + f.x * c + f.z * s, P.drawnY + T.ys[i] + (T.rest.ys[i] - T.ys[i]) * down + f.up, P.pos.z - f.x * s + f.z * c); D.toes[i].set(Math.sin(f.heading), 0, Math.cos(f.heading)); if (T.was?.[i] > 0 && f.up === 0) P.landed = true; }); T.was = r.feet.map((f) => f.up); P.moves.bed = D; if (!r.busy && T.k === 0) turnOff(P);
  }
  const turnOff = (P) => { const T = P.turning; if (!T || !T.on) return; T.on = false; T.stop(); T.was = null; if (T.set && T.k > 0) T.off = 1; else if (T.set) { P.moves.bed = null; P.moves.standNow = 0; } T.set = false; };
  const letGo = (dt, P) => { const T = P.turning; if (!T || T.on || !(T.off > 0)) return; const D = T.bed; T.off = Math.max(0, T.off - dt / EASE.letGo); D.footK = D.legs = T.k * soft(T.off); D.n = 0; D.pole.set(Math.sin(P.heading), 0, Math.cos(P.heading)); if (T.off === 0) { if (P.moves.bed === D) P.moves.bed = null; /* (somebody struck, or bending down, wears their own by now) */ P.moves.standNow = 0; } };
  const People = {
    legs, turnOn, turnOff, letGo,
    lib, me, partner, seated, two, name: partner.name, recipe: recipeOf(two.me.id, two.me), all: [me.c, partner.c, ...seated.map((s) => s.c)], heed, headOf,
    // your partner walked toward a point at v m/s (0: they stand, turned toward `face` if given), as player.js walks anyone
    walk(dt, P, to, v, { face = null, others: who = [] } = {}) {
      let move = null, run = false, yaw = P.heading, turnTo_ = null;
      if (to && v > 0.05) { const dx = to[0] - P.pos.x, dz = to[1] - P.pos.z; if (Math.hypot(dx, dz) > 0.03) { yaw = Math.atan2(dx, dz); const off = Math.abs(wrap(yaw - P.heading));
        // (from standing, with where they are going well to one side of them or behind: round with a step or two first, unless they are in a hurry)
        if (P.speed < 0.25 && v < 2.2 && (off > 0.8 || (P.turning?.on && off > 0.45))) turnTo_ = yaw; else { run = v > MOVE.walk; move = { x: 0, y: 1, mag: Math.max(0.085, Math.min(1, v / (run ? MOVE.run : MOVE.walk) / 1.25)) }; } } }
      else if (face != null && P.speed < 0.2) turnTo_ = face;
      if (turnTo_ != null && (P.turning?.on || Math.abs(wrap(turnTo_ - P.heading)) > 0.12)) turnOn(dt, P, turnTo_); else if (P.turning?.on) { if (move) turnOff(P); else turnOn(dt, P, P.heading); } letGo(dt, P);
      // (behind you, they run a little faster than you can, or they would never come up with you: MOVE.run is player.js's own top speed, set for
      // this one step and put back)
      const top = MOVE.run; if (run && v > top) MOVE.run = Math.min(v, SPRINT); P.update(dt, { move, run, yaw, others: who, ...legs(P) }); MOVE.run = top; pace(P);
      // (never in step with you: follow.js offStep)
      if (P === me) return; const a = phase(me), b = phase(P), near = Math.hypot(me.pos.x - P.pos.x, me.pos.z - P.pos.z) < 12; if (a != null && b != null && near && P.c.person.curName === me.c.person.curName) P.c.person.cur.timeScale *= offStep(a, b);
    },
    pace, wear(P, env) { shine(P.c, env); },
    // somebody else was picked after all, or somebody at the table changed, while the slides were still up (stage.js recast): the two walkers take these two's bodies, as they sit there,
    // and everyone else stays in their chair
    recast(next) {
      for (const [P, q] of [[me, next.me], [partner, next.partner]]) { const S = table.take(q.id); P.wear(S.c, S.moves); P.id = q.id; P.name = q.name; P.sitter = S; P.pos.copy(S.at).setY(floor); P.drawnY = floor; P.heading = S.heading; P.clip = S.c.person.curName; dress(P.c); }
      seated.splice(0, seated.length, ...(others ? EVERYONE.filter((id) => id !== me.id && id !== partner.id).map((id) => table.take(id)) : [])); People.all.splice(0, People.all.length, me.c, partner.c, ...seated.map((s) => s.c)); Object.assign(People, { two: next, name: partner.name, recipe: recipeOf(me.id, next.me) });
    },
    // hands on what is in front of them (a console's top), or let go: kind null
    // (press: their right hand reaches in over it to a control and is down on it at 1)
    hold(P, kind, t, seed = 2.1, more = null, press = 0) { if (!kind) { P.holds = null; P.moves.hold = null; P.moves.bow = 0; return; } if (!P.holds || P.holds.kind !== kind) { const s = surfaceAhead((x, z, top, drop) => walls.floorAt(x, z, top, drop), [P.pos.x, P.pos.y, P.pos.z], P.heading, { from: 0.15, to: 0.9, lo: 0.6, hi: 1.15 }); P.holds = { kind, S: s && { at: [P.pos.x + Math.sin(P.heading) * s.d, s.y, P.pos.z + Math.cos(P.heading) * s.d], heading: P.heading, ...(more || {}) }, out: {} }; } if (!P.holds.S) return; const h = handsAt(kind, P.holds.S, t, seed, P.holds.out); if (press > 0) { const q = h.hands[1], S = P.holds.S, w = Math.min(1, press * 4), a = [S.at[0] + Math.sin(S.heading) * (0.06 + 0.2 * press) - Math.cos(S.heading) * 0.1, S.at[1] + 0.03 + 0.09 * Math.sin(Math.PI * Math.min(1, press * 1.02)), S.at[2] + Math.cos(S.heading) * (0.06 + 0.2 * press) + Math.sin(S.heading) * 0.1]; for (let i = 0; i < 3; i++) q[i] += (a[i] - q[i]) * w; } setHold(P.moves, h); P.moves.bow = h.lean * 0.6; },
    leave() { for (const s of seated.splice(0)) { scene.remove(s.c.root); s.c.dispose(); } People.all.length = 2; },
  };
  return People;
}
