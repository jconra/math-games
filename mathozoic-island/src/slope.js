// FEET ON THE GROUND WHERE IT SLOPES: the walking and standing clips are made for a level floor, so on a bank one shoe is in the earth and the other
// over it. After someone's pose is made for the picture, each leg is bent (or the whole body let down a little) so that its shoe is as high over the
// ground under it as the clip has it over the floor, and the shoe lies along the slope. bend() is plain numbers (tests/slope.test.mjs).
//   const S = makeSlope({ THREE, height(x, z), tilt })      height: the ground as it is drawn;
//   S.off()                       first thing in a step: the legs, the back and the body's height as the clips left them
//   S.on(dt, P, k, rests)         last thing, but before whatever lays the hands on a tool (labs/holo-ui/grip.js), which goes by the back as it is then: P (a player.js person) stood on the ground, k 0 (as on a floor) to 1; rests: they are at nothing, only standing there
// And WHO STANDS THERE STANDS UPRIGHT: the resting clip has the back 7 degrees behind the hips, which over straight legs is somebody at ease; over the bent
// knees of a hillside it is somebody sitting in the air. The back is brought up to the vertical as the ground gets steeper, and a little on into the hill
// for whoever faces up it; the arms go on hanging and the head stays level (trunk() is the sum)
// most: how far a shoe is raised or let down, metres; drop: the body, for the lower one; quick: how soon the body follows (1/s); jump: a shoe keeps
// to the ground as it swings (a runner's crosses a bank at 9 m/s: eased, it would be a hand's breadth in the earth) and only a true step in the
// ground is taken no faster than this, m/s; lean: how far a shoe tips, radians
// back: the trunk. from, full: the ground's rise a metre where it begins and where it is whole; up: how far forward it is brought, radians; into: and how much more a metre's rise ahead of them; most; ease: how soon, 1/s, twice over; slow: slower than this they stand, m/s
// up, down: how they walk there, climb() below ([walking, running]; full: the rise at which it is whole); round: the ground is asked for so far before and behind them, metres; even, nod: how soon the legs and the back follow it, 1/s (slow, or bumps
// are nodded at); spares: a shoe still in the air asks for the body to come down to it by so much less than its own height
export const SLOPE = { most: 0.55, drop: 0.3, quick: 16, jump: 9, lean: 0.8, flat: 0.13, back: { from: 0.09, full: 0.4, up: 0.2, into: 0.17, most: 0.33, ease: 9, slow: 0.25 },
  up: { full: 0.46, lean: [0.36, 0.32], ahead: 0.05, step: [0.7, 0.82], clear: 0.75, flat: [0.2, 0.2], soft: 0.01, gives: 2.2 }, down: { full: 0.5, lean: [0.1, 0], ahead: -0.01, step: [0.66, 0.8], clear: 0.8, flat: [0.5, 0.25], soft: 0.015, gives: 4 }, round: 1, even: 4.5, nod: 2, spares: 0.8 };
// HOW SOMEBODY CLIMBS, by the ground's rise along the way they go, metres a metre (minus: down), run 0 (walking) to 1 (pairs above: the two): much 0 to 1; lean: forward, radians; ahead: the hips before the feet, metres; step: how long a step is, of the clip's; clear: how much of
// the height a shoe is swung at is left out; flat: how much of its tipping up behind them; gives: how soon the body is up again after a step, 1/s; soft: how far the body is let down so that the knees stay bent, metres
export function climb(along, run = 0, R = SLOPE) { const q = along > 0 ? R.up : R.down, u = Math.max(0, Math.min(1, (Math.abs(along) - R.back.from) / (q.full - R.back.from))), k = u * u * (3 - 2 * u), of = ([a, b]) => a + (b - a) * run; return { much: k, lean: k * of(q.lean), ahead: k * q.ahead, step: 1 - k * (1 - of(q.step)), clear: k * q.clear, flat: k * of(q.flat), soft: k * q.soft, gives: q.gives }; }
// how far forward the back is brought, radians: rise: the ground's own, metres a metre; ahead: what of it lies before them (minus: they look down the hill)
export function trunk(rise, ahead, R = SLOPE.back) { const u = Math.max(0, Math.min(1, (rise - R.from) / (R.full - R.from))); return Math.min(R.most, u * u * (3 - 2 * u) * (R.up + R.into * Math.max(0, ahead))); }
// the knee of a leg of lengths a and b from hip h to ankle t, bent toward `pole` (arrays; the ankle brought in if it is out of reach)
export function bend(h, t, a, b, pole, out = {}) {
  let dx = t[0] - h[0], dy = t[1] - h[1], dz = t[2] - h[2], d = Math.hypot(dx, dy, dz) || 1e-6; const most = (a + b) * 0.998, least = Math.abs(a - b) + 0.03, r = Math.max(least, Math.min(most, d)); dx /= d; dy /= d; dz /= d;
  const along = (a * a - b * b + r * r) / (2 * r), up = Math.sqrt(Math.max(0, a * a - along * along)); let px = pole[0], py = pole[1], pz = pole[2]; const q = px * dx + py * dy + pz * dz; px -= dx * q; py -= dy * q; pz -= dz * q; const l = Math.hypot(px, py, pz) || 1;
  out.knee = [h[0] + dx * along + px / l * up, h[1] + dy * along + py / l * up, h[2] + dz * along + pz / l * up]; out.ankle = [h[0] + dx * r, h[1] + dy * r, h[2] + dz * r]; return out;
}
const BACK = [['Hips', 0, 0.4], ['Abdomen', 0.5, 0.35], ['Chest', 0.5, 0.25], ['Neck', -0.5, -0.5], ['Head', -0.5, -0.5], ['UpperArmL', -1, -1], ['UpperArmR', -1, -1]];          // (what of the lean each takes, standing and climbing; the head back up by all of it, the arms hanging and swinging as they did)
export function makeSlope({ THREE, height }) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), H = V(), K = V(), A = V(), T = V(), K2 = V(), F = V(), a = V(), b = V(), n = V(), up = new THREE.Vector3(0, 1, 0), dq = Q(), wq = Q(), pq = Q(), fq = Q(), tq = Q(), got = {}, worn = [], short = [];
  // (the ground's rise a metre along x and along z, over a stride about them)
  const hillAt = (P, e = 0.3) => { const { x, z } = P.pos; return [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)]; };
  const legs = (P) => { if (P.legs?.of === P.c) return P.legs; const by = {}; P.c.root.traverse((o) => { if (o.isBone) by[o.name] = o; }); P.legs = { of: P.c, k: 0, drop: 0, back: 0, lean: 0, soft: { back: [0], lean: [0] }, goes: 0, g: [0, 0, 0], low: 0, climbs: false, short: false, bent: [], y: null, was: V(), spine: BACK.map(([n, part, up]) => [by[n], part, up, Q()]).filter(([b]) => b), sides: ['L', 'R'].map((s) => ({ hip: by['UpperLeg' + s], knee: by['LowerLeg' + s], foot: by['Foot' + s], d: 0, tip: 0, air: 0, to: V(), keep: [Q(), Q(), Q()], at: V() })) }; return P.legs; };
  // (a bone turned by dq as the world sees it)
  const turned = (bone, q) => { bone.getWorldQuaternion(wq); bone.parent.getWorldQuaternion(pq); bone.quaternion.copy(pq.invert().multiply(q).multiply(wq)); bone.updateMatrixWorld(true); };
  // (on their feet and at rest, or turning there with steps: not down in a crouch of their own, or sitting or lying on something: hips and back are its affair then)
  const stands = (P) => P.speed < SLOPE.back.slow && /^Stand/.test(P.clip) && !(P.moves?.bed && !P.moves.bed.hipsStay);
  // (walking or running, with legs of the clip's own)
  const goes = (P) => /^(Walk|Run)/.test(P.clip) && !(P.moves?.bed && !P.moves.bed.hipsStay);
  // (how they climb: the rise along their way over a stride about them, evened out twice, so that a bump is not nodded at)
  function climbs(dt, P, L, k) {
    const e = 1 - Math.exp(-SLOPE.even * dt), on = k > 0 && goes(P); let g = 0; L.wants = 0; if (on || L.goes > 0) { const [gx, gz] = hillAt(P, SLOPE.round); g = gx * Math.sin(P.heading) + gz * Math.cos(P.heading); }
    if (on && L.goes === 0) L.g.fill(g); L.g[0] += (g - L.g[0]) * e; L.g[1] += (L.g[0] - L.g[1]) * e; L.g[2] += (L.g[1] - L.g[2]) * (1 - Math.exp(-SLOPE.nod * dt)); L.goes = on ? Math.min(1, L.goes + dt / 0.35) : Math.max(0, L.goes - dt / 0.25); if (!L.goes) { P.quick = 1; L.run = null; return null; }
    const r = /^Run/.test(P.clip) ? 1 : 0; L.run = L.run == null ? r : L.run + (r - L.run) * e; const C = climb(L.g[1], L.run), B = climb(L.g[2], L.run), w = L.goes * L.goes * (3 - 2 * L.goes) * k; L.wants = on ? k * B.lean : 0; C.ahead = B.ahead; C.step = 1 + (C.step - 1) * w; for (const n of ['much', 'ahead', 'clear', 'flat', 'soft']) C[n] *= w; P.quick = 1 / C.step; return C.much > 0 || C.ahead !== 0 ? C : null;
  }
  // (the back: before the legs, which hang from under it)
  function spine(dt, P, L, k) {
    const R = SLOPE.back; let want = 0;
    if (k > 0 && stands(P) && !P.moves?.hold) { const [gx, gz] = hillAt(P); want = k * trunk(Math.hypot(gx, gz), gx * Math.sin(P.heading) + gz * Math.cos(P.heading)); }
    const e = 1 - Math.exp(-R.ease * dt); for (const [n, w] of [['back', want], ['lean', L.wants]]) { const q = L.soft[n]; q[0] += (w - q[0]) * e; L[n] += (q[0] - L[n]) * e; if (!w && L[n] < 1e-3 && q[0] < 1e-3) L[n] = q[0] = 0; }          /* (both the same way, so that whoever stops walking is brought over from the one into the other) */ const lean = L.lean * (1 - (P.moves?.holdNow || 0)); if (L.back < 1e-3 && lean < 1e-3) return;          /* (with their hands on something, an egg in both arms, a lead rope, moves.js M.hold: those are laid already, and a back bent after them would take them off it) */
    P.c.root.updateMatrixWorld(true); a.set(Math.cos(P.heading), 0, -Math.sin(P.heading)); for (const [bone, part, up, was] of L.spine) { const r = L.back * part + lean * up; if (!r) continue; was.copy(bone.quaternion); L.bent.push([bone, was]); turned(bone, dq.setFromAxisAngle(a, r)); }
  }
  // (a shoe on its way: how much lower than the clip swings it. Up on its toe behind them it is laid flatter, s.tip, and the heel comes down by that; and of what is left between it and the ground, its
  // heel or its toe, the lower of the two, a part)
  const swung = (s, heel, C) => { s.foot.getWorldQuaternion(fq); const toe = Math.max(-1, Math.min(0, b.set(0, 1, 0).applyQuaternion(fq).y)), less = toe * (1 - C.flat); s.tip = Math.asin(less) - Math.asin(toe); const down = (less - toe) * 0.18; return down + C.clear * Math.max(0, Math.min(heel - down, heel + toe * 0.18) - 0.03); };
  // (climbing: the body as low as its legs need it to reach both shoes, and slowly up again, so that it does not bob with each step)
  function reach(P, L, C, F0, F1) {
    let most = 0; for (const s of L.sides) { s.hip.getWorldPosition(H); s.knee.getWorldPosition(K); s.foot.getWorldPosition(T); const long = (H.distanceTo(K) + K.distanceTo(T)) * 0.99, off = Math.hypot(s.to.x - H.x - F0 * C.ahead, s.to.z - H.z - F1 * C.ahead); most = Math.max(most, H.y - s.to.y - s.d - s.air * SLOPE.spares - Math.sqrt(Math.max(0, long * long - off * off))); }
    L.low = Math.max(most, L.low * Math.exp(-C.gives * L.dt)); return -L.low - C.soft;
  }
  return {
    off() { for (const L of short.splice(0)) { L.short = false; if (!worn.includes(L)) L.by.quick = 1; } /* (nobody asked for the ground under them since: indoors again, or held) */ for (const L of worn.splice(0)) { if (L.climbs) { L.short = true; short.push(L); } for (const [b, q] of L.bent.splice(0)) b.quaternion.copy(q); if (L.y && L.of.root.position.equals(L.y)) L.of.root.position.copy(L.was); L.y = null; if (L.bare) continue; for (const s of L.sides) if (s.hip) { s.hip.quaternion.copy(s.keep[0]); s.knee.quaternion.copy(s.keep[1]); s.foot.quaternion.copy(s.keep[2]); s.foot.position.copy(s.at); } } },
    on(dt, P, k = 1, rests = false) {
      const L = legs(P), root = P.c.root; if (!L.sides[0].foot) return; L.k = k; L.dt = dt; L.by = P; const C = climbs(dt, P, L, k); L.climbs = !!C; spine(dt, P, L, rests ? k : 0); const y0 = P.drawnY, e = 1 - Math.exp(-SLOPE.quick * dt); const still = stands(P), home = still && !!(P.turning?.on && P.turning.home) /* (feet being brought in from a stride, steps.js: the body is let down to them on a floor too) */, F0 = Math.sin(P.heading), F1 = Math.cos(P.heading); const free = 1 - (P.moves?.bed?.footK ?? 0) /* (of a turn on the spot the feet are its own) */; let low = 0, high = still ? 9 : 0, lack = -9, long = 0, any = Math.abs(L.drop) > 0.002; root.updateMatrixWorld(true);
      for (const [i, s] of L.sides.entries()) { s.foot.getWorldPosition(A); if (still) { s.hip.getWorldPosition(H); s.knee.getWorldPosition(K); long = (H.distanceTo(K) + K.distanceTo(A)) * 0.998; }
        // (a shoe that stands far off while they turn, people.js turnOn, is where it stands: over a floor the leg would fall short of it, and here the body can be let down to it)
        if (still && P.moves?.bed) A.lerp(P.moves.bed.feet[i], P.moves.bed.footK); s.air = Math.max(0, A.y - y0 - 0.02); if (C) { const z = ((A.x - P.pos.x) * F0 + (A.z - P.pos.z) * F1) * (1 - C.step) * free; A.x -= F0 * z; A.z -= F1 * z; A.y -= swung(s, A.y - y0, C) * free; s.tip *= free; } else s.tip = 0; s.to.copy(A); const want = k > 0 ? Math.max(-SLOPE.most, Math.min(SLOPE.most, height(A.x, A.z) - y0)) * k : 0; s.d += Math.max(-SLOPE.jump * dt, Math.min(SLOPE.jump * dt, want - s.d)); low = Math.min(low, s.d); high = Math.min(high, s.d); if (still && (s.d || home)) { const off = Math.hypot(A.x - H.x, A.z - H.z); lack = Math.max(lack, H.y - A.y - s.d - Math.sqrt(Math.max(0, long * long - off * off))); } if (Math.abs(s.d) > 0.004) any = true; }
      let down = Math.min(low * 0.8 + Math.max(0, high), -lack); if (C) down += (reach(P, L, C, F0, F1) - down) * C.much; L.drop += (Math.max(-SLOPE.drop, down) - L.drop) * e;          /* (standing: up with ground that is higher under both shoes, `high`, or both knees stay bent; and down by what the straight leg falls short of the lower ground, `lack`) */ if (!any && !C && !L.lean) { if (L.bent.length) { L.bare = true; worn.push(L); } return; } L.bare = false; worn.push(L); L.was.copy(root.position); root.position.y += L.drop; if (C) { const f = C.ahead * (1 - (P.moves?.holdNow || 0)); root.position.x += F0 * f; root.position.z += F1 * f; } L.y = (L.at ||= V()).copy(root.position); root.updateMatrixWorld(true);
      for (const s of L.sides) {
        s.keep[0].copy(s.hip.quaternion); s.keep[1].copy(s.knee.quaternion); s.keep[2].copy(s.foot.quaternion); s.at.copy(s.foot.position); s.hip.getWorldPosition(H); s.knee.getWorldPosition(K); s.foot.getWorldPosition(A); s.foot.getWorldQuaternion(fq); if (s.tip) fq.premultiply(dq.setFromAxisAngle(a.set(-F1, 0, F0), s.tip)); T.copy(s.to); T.y += s.d;
        // (the knee goes on bending the way it bends; a straight leg, the way they face)
        a.copy(H).add(A).multiplyScalar(0.5); a.subVectors(K, a); F.set(Math.sin(P.heading), 0, Math.cos(P.heading)); a.addScaledVector(F, 0.06);
        const shin = K.distanceTo(A), g = bend([H.x, H.y, H.z], [T.x, T.y, T.z], H.distanceTo(K), shin, [a.x, a.y, a.z], got); K2.fromArray(g.knee); T.fromArray(g.ankle);
        dq.setFromUnitVectors(a.subVectors(K, H).normalize(), b.subVectors(K2, H).normalize()); turned(s.hip, dq);
        // (these people's foot bone is no child of the shin: pi-nebula/kit/crew.js puts it at the shin's end each picture, and so is it here, along the shin's own axis)
        s.knee.getWorldPosition(K); a.setFromMatrixColumn(s.knee.matrixWorld, 1).normalize(); dq.setFromUnitVectors(a, b.subVectors(T, K).normalize()); turned(s.knee, dq); s.foot.position.copy(s.foot.parent.worldToLocal(A.copy(K).addScaledVector(b, shin))); s.foot.updateMatrixWorld(true);
        // (the shoe: as the clip holds it, laid along the slope the more the nearer it is to the ground)
        const h = 0.14; n.set(height(T.x - h, T.z) - height(T.x + h, T.z), 2 * h, height(T.x, T.z - h) - height(T.x, T.z + h)).normalize(); const off = T.y - (y0 + s.d), w = k * Math.max(0, Math.min(1, 1 - (off - SLOPE.flat) / 0.12)), ang = Math.min(SLOPE.lean, Math.acos(Math.min(1, n.y))); tq.identity(); if (ang > 1e-3 && w > 0) tq.setFromAxisAngle(a.crossVectors(up, n).normalize(), ang * w);
        s.foot.parent.getWorldQuaternion(pq); s.foot.quaternion.copy(pq.invert().multiply(tq.multiply(fq))); s.foot.updateMatrixWorld(true);
      }
    },
  };
}
