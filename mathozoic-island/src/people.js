// THE PEOPLE: you, your partner and the scientists round the table, all of Pi Nebula's crew kit (kit/crew.js) in its researchers' clothes,
// stand-ins till the game's own people are chosen. You and your partner are both walked by Pi Nebula's own walking (src/player.js), so what
// stops one stops the other; the scientists sit where they are. The small moves (the head turning, the hands of someone talking, the
// weight over from leg to leg) are the station people's (src/moves.js), each person at a pace and from a moment of their own.
import * as THREE from 'three';
import { makeCrew } from '../../pi-nebula/kit/crew.js';
import { makePlayer, shine, MOVE, STAND } from '../../pi-nebula/src/player.js';
import { addMoves, setHold } from '../../pi-nebula/src/moves.js';
import { handsAt, surfaceAhead } from '../../pi-nebula/src/atwork.js';
import { offStep } from './follow.js?v=3';
import { makeTurn, gait } from './steps.js?v=1';

const MAN = { suit: 'fieldResearcherMan', head: 't2', hair: 'crop', colours: { job: 'explorer' } }, WOMAN = { suit: 'fieldResearcherWoman', head: 't3', hair: 'ponytail', colours: { job: 'explorer' } };
// (stand-in names, for the marker over your partner: the Hologram UI Lab's)
export const WHO = { man: { you: MAN, partner: WOMAN, name: 'Mara' }, woman: { you: WOMAN, partner: MAN, name: 'Sam' } };
// the five at the table, by the chairs they sit on (labs/wormhole/places.js SEATS), and what their hands do: 'lap' (as the
// clip has them), 'knees', or 'one' (one hand on the table's edge, the other on a knee: with both there the arms are held out straight, for the chairs stand well back). The two chairs nearest the door are left empty: they lie inside the ball and come through to the
// island; the last on the window side is yours, and you stand
export const SITTERS = [
  { id: 's1', seat: 5, hands: 'lap', recipe: { suit: 'researcherMan', head: 't4', hair: 'q_short', colours: { job: 'explorer', hair: '#8d8a86' } } },
  { id: 's2', seat: 3, hands: 'one', recipe: { suit: 'researcherWoman', head: 't9', hair: 'q_bob', colours: { job: 'explorer', hair: '#6b4127' } } },
  { id: 's3', seat: 2, hands: 'lap', recipe: { suit: 'researcherMan', head: 't8', hair: 'sidepart', colours: { job: 'explorer', hair: '#2e1f15' } } },
  { id: 's4', seat: 1, hands: 'knees', recipe: { suit: 'researcherWoman', head: 't5', hair: 'shortFull', colours: { job: 'explorer', hair: '#a9a49c' } } },
  { id: 's5', seat: 6, hands: 'knees', recipe: { suit: 'researcherWoman', head: 't7', hair: 'braidcrown', colours: { job: 'explorer', hair: '#17110d' } } },
];
export const HEAD = 1.5, SAT = 0.7;                  // (how high eyes are over the feet, and over a chair's seat)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const turnTo = (a, b, most) => { const d = wrap(b - a); return wrap(a + Math.sign(d) * Math.min(Math.abs(d), most)); };
const dress = (c) => c.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });

// SOMEONE AT THE TABLE. does({ look: a point, do: 'speak' | 'listen' | 'ready' | null }) each frame
function sitter(c, def, seat, nr, floor, walls) {
  const S = { id: def.id, c, moves: addMoves(c), at: seat.at.clone(), heading: seat.heading, head: new THREE.Vector3(), up: 0, lean: 0 }, M = S.moves, f = [Math.sin(S.heading), Math.cos(S.heading)], seed = nr * 7.3 + 1;
  c.root.position.copy(S.at).setY(floor); c.root.rotation.set(0, S.heading, 0); S.head.copy(S.at).setY(S.at.y + SAT); dress(c);
  // (its own pace, and begun at a moment of its own)
  c.play('Sit_Listen', { fade: 0, speed: 0.82 + nr * 0.085 }); const a = c.person.cur; if (a) a.time = a.getClip().duration * ((nr * 0.37 + Math.random() * 0.2) % 1); c.update(0); M.sitting = true;
  // (the women's sitting clip holds the legs out straight, as on a low bench: here their feet are put on the floor, the knees bent, each a
  // little differently)
  if (c.body === 'f') { const g = (a, b) => new THREE.Vector3(S.at.x + f[0] * a + f[1] * b, floor + 0.085, S.at.z + f[1] * a - f[0] * b), k = [0.4, 0.46, 0.34][nr % 3]; M.bed = { crouch: true, hipsStay: true, k: 1, footK: 1, legs: 1, lean: 0, roll: 0, out: 0.12, feet: [g(k, 0.1), g(k - 0.07 + (nr % 2) * 0.12, -0.1)], pole: new THREE.Vector3(f[0], 0.55, f[1]), ahead: new THREE.Vector3(f[0], 0, f[1]) }; }
  // (the hands: on the table, just past its edge in front of them; up to say they are ready)
  let t = Math.random() * 5, want = null, late = 0; const H = {}, edge = def.hands !== 'one' ? null : surfaceAhead((x, z, top, drop) => walls.floorAt(x, z, top, drop), [S.at.x, floor, S.at.z], S.heading, { from: 0.2, to: 0.9, lo: 0.6, hi: 0.95 }), rest = edge && { at: [S.at.x + f[0] * edge.d, edge.y + 0.02, S.at.z + f[1] * edge.d], heading: S.heading, apart: 0.24 }, knees = def.hands !== 'lap' && { hands: [0.11, -0.13].map((b, i) => [S.at.x + f[0] * (0.27 + (i ^ (nr & 1)) * 0.05) + f[1] * b, S.at.y + 0.17, S.at.z + f[1] * (0.27 + (i ^ (nr & 1)) * 0.05) - f[0] * b]), fingers: [[f[0], 0, f[1]], [f[0], 0, f[1]]] };
  const look = new THREE.Vector3().copy(S.head).add(new THREE.Vector3(f[0] * 3, -0.2, f[1] * 3)), aim = look.clone();
  S.step = (dt, { look: at, do: doing }) => {
    t += dt; if (at) aim.copy(at); look.lerp(aim, 1 - Math.exp(-dt * 7)); M.look = look; c.lookAt?.(look);
    if (doing !== want) { want = doing; late = 0; }
    late += dt;
    // (a speaker's own hands move: moves.js gives a sitter's arms to a talk only while they are not marked as sitting; the lean stays small)
    M.talk = doing === 'speak' ? 'speak' : doing ? 'listen' : null; M.sitting = doing !== 'speak';
    // (ready: a hand up from the lap, open, for most of a second)
    const up = doing === 'ready' && late < 0.75 ? 1 : 0; S.up += (up - S.up) * (1 - Math.exp(-dt * 9));
    M.bow = rest && doing !== 'speak' && !up ? 0.3 : 0;                 // (leaning in over the table)
    if (S.up > 0.02) { const h = handUp(S, f, S.up); setHold(M, h); } else if (knees && doing !== 'speak') { if (rest) { const h = handsAt('panel', rest, t, seed, H); ONE.hands[1] = h.hands[1]; ONE.hands[0] = knees.hands[0]; } setHold(M, rest ? ONE : knees); } else (M.hold = null);
    c.update(dt);
  };
  const ONE = { hands: [null, null], fingers: [[f[0], 0, f[1]], [f[0], 0, f[1]]] };
  const O = { hands: [null, null], lean: 0, share: [0, 1], palms: [null, null], fingers: [null, [0, 1, 0]] }, side = nr % 2 ? 1 : 0;
  function handUp(s, g, k) { const r = [-g[1], g[0]], sg = side ? 1 : -1, p = [s.at.x + r[0] * 0.27 * sg + g[0] * 0.3, s.at.y + 0.42 + 0.34 * k, s.at.z + r[1] * 0.27 * sg + g[1] * 0.3]; O.hands = side ? [null, p] : [p, null]; O.share = side ? [0, k] : [k, 0]; O.palms = side ? [null, [g[0], 0.15, g[1]]] : [[g[0], 0.15, g[1]], null]; O.fingers = side ? [null, [0, 1, 0]] : [[0, 1, 0], null]; return O; }
  return S;
}

// the fastest anyone here runs, m/s: your partner, coming up from behind
export const SPRINT = 5.9;
// (turn: a call that gives a promise, the next frame: one person at a time then, and a turn between; left out: all at once)
export async function makePeople({ lib, scene, walls, places, you = 'man', others = true, turn = null }) {
  const jobs = [MAN, WOMAN].map((recipe) => () => makePlayer({ lib, recipe, walls, scene })); jobs.push(...(others ? SITTERS.map((s) => () => makeCrew(lib, s.recipe)) : [])); const made = []; if (turn) for (const f of jobs) { made.push(await f()); await turn(); } else made.push(...await Promise.all(jobs.map((f) => f())));
  const [man, woman, ...sat] = made, seated = [];
  dress(man.c); dress(woman.c); for (const [i, c] of sat.entries()) { scene.add(c.root); seated.push(sitter(c, SITTERS[i], places.seats[SITTERS[i].seat], i, places.way[0].y, walls)); if (turn) await turn(); }
  // (the two of you are made whichever of them you are: `you` may be a call that says it only now, a promise, while a new game's player still chooses)
  if (typeof you === 'function') you = await you(); const W = WHO[you] || WHO.man, [me, partner] = W.you === MAN ? [man, woman] : [woman, man];
  // (nobody breathes as another does: each one's standing clip at its own pace and from its own moment)
  for (const [P, k] of [[me, 1.06], [partner, 0.91]]) { P.ownPace = k; P.shift = Math.random(); }
  const pace = (P) => { const p = P.c.person; if (p.curName === STAND && p.cur) { if (P.shift != null) { p.cur.time = p.cur.getClip().duration * P.shift; P.shift = null; } p.cur.timeScale = P.ownPace; } else P.shift ??= Math.random(); };
  const headOf = (P, out) => out.set(P.pos.x, P.drawnY + HEAD, P.pos.z);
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
  const EASE = { settle: 0.2, letGo: 0.25 }, soft = (u) => u * u * (3 - 2 * u), stance = (M, share, dt) => { M.standNow = 1 + (share - 1) * Math.exp(5 * dt); };      // (moves.js eases it toward 1 once more before it is drawn: allowed for)
  function turnOn(dt, P, to) {
    const T = P.turning ||= Object.assign(makeTurn(), { on: false, set: false, k: 0, off: 0, ys: [0, 0] });
    if (!T.on) { T.on = true; T.set = false; T.stood = P.moves.standNow; T.pre = T.stood > 0.02 ? 1 : 0; }
    if (!T.set) {
      if (T.pre > 0) { T.pre = Math.max(0, T.pre - dt / EASE.settle); stance(P.moves, T.stood * soft(T.pre), dt); return; }
      const h = P.heading, c = Math.cos(h), s = Math.sin(h), own = ['L', 'R'].map((q, i) => { const a = ankle(P, q), x = a.x - P.pos.x, z = a.z - P.pos.z; T.ys[i] = a.y - P.drawnY; return [x * c - z * s, x * s + z * c]; }); T.start(h, own); T.set = true; T.k = 1; T.off = 0;
      T.bed ||= { crouch: true, hipsStay: true, k: 1, footK: 0, legs: 0, lean: 0, roll: 0, out: 0.12, feet: [new THREE.Vector3(), new THREE.Vector3()], pole: new THREE.Vector3(), toes: [new THREE.Vector3(), new THREE.Vector3()], n: 0, get ahead() { return this.toes[this.n++ & 1]; } };      // (ahead: asked for once a leg, the left first)
    }
    const r = T.step(dt, to), D = T.bed, h = T.from, c = Math.cos(h), s = Math.sin(h); P.heading = r.heading; T.k = r.busy ? 1 : Math.max(0, T.k - dt / 0.2); D.footK = D.legs = T.k; D.n = 0; D.pole.set(Math.sin(P.heading), 0, Math.cos(P.heading));
    r.feet.forEach((f, i) => { D.feet[i].set(P.pos.x + f.x * c + f.z * s, P.drawnY + T.ys[i] + f.up, P.pos.z - f.x * s + f.z * c); D.toes[i].set(Math.sin(f.heading), 0, Math.cos(f.heading)); if (T.was?.[i] > 0 && f.up === 0) P.landed = true; }); T.was = r.feet.map((f) => f.up); P.moves.bed = D; if (!r.busy && T.k === 0) turnOff(P);
  }
  const turnOff = (P) => { const T = P.turning; if (!T || !T.on) return; T.on = false; T.stop(); T.was = null; if (T.set && T.k > 0) T.off = 1; else if (T.set) { P.moves.bed = null; P.moves.standNow = 0; } T.set = false; };
  const letGo = (dt, P) => { const T = P.turning; if (!T || T.on || !(T.off > 0)) return; const D = T.bed; T.off = Math.max(0, T.off - dt / EASE.letGo); D.footK = D.legs = T.k * soft(T.off); D.n = 0; D.pole.set(Math.sin(P.heading), 0, Math.cos(P.heading)); if (T.off === 0) { P.moves.bed = null; P.moves.standNow = 0; } };
  const People = {
    legs, turnOn, turnOff, letGo,
    lib, me, partner, seated, name: W.name, all: [me.c, partner.c, ...seated.map((s) => s.c)], heed, headOf,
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
    // hands on what is in front of them (a console's top), or let go: kind null
    // (press: their right hand reaches in over it to a control and is down on it at 1)
    hold(P, kind, t, seed = 2.1, more = null, press = 0) { if (!kind) { P.holds = null; P.moves.hold = null; P.moves.bow = 0; return; } if (!P.holds || P.holds.kind !== kind) { const s = surfaceAhead((x, z, top, drop) => walls.floorAt(x, z, top, drop), [P.pos.x, P.pos.y, P.pos.z], P.heading, { from: 0.15, to: 0.9, lo: 0.6, hi: 1.15 }); P.holds = { kind, S: s && { at: [P.pos.x + Math.sin(P.heading) * s.d, s.y, P.pos.z + Math.cos(P.heading) * s.d], heading: P.heading, ...(more || {}) }, out: {} }; } if (!P.holds.S) return; const h = handsAt(kind, P.holds.S, t, seed, P.holds.out); if (press > 0) { const q = h.hands[1], S = P.holds.S, w = Math.min(1, press * 4), a = [S.at[0] + Math.sin(S.heading) * (0.06 + 0.2 * press) - Math.cos(S.heading) * 0.1, S.at[1] + 0.03 + 0.09 * Math.sin(Math.PI * Math.min(1, press * 1.02)), S.at[2] + Math.cos(S.heading) * (0.06 + 0.2 * press) + Math.sin(S.heading) * 0.1]; for (let i = 0; i < 3; i++) q[i] += (a[i] - q[i]) * w; } setHold(P.moves, h); P.moves.bow = h.lean * 0.6; },
    leave() { for (const s of seated.splice(0)) { scene.remove(s.c.root); s.c.dispose(); } People.all.length = 2; },
  };
  return People;
}
