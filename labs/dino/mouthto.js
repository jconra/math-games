// AN ANIMAL'S MOUTH PUT TO A PLACE: a hand held out, berries on the ground, a trough. Its neck and head bend from wherever the clip and the ground (keepclear.js) have them, a
// share at each joint, until the mouth is there; and it chews: the jaw, where the model has one (jaw), and a small nod with it.
//   const mouth = makeMouth(stance)
//   after stance.hold(B, ...):   mouth.to(B, at, w, chew)    at: { x, y, z }; w: how far the way there its mouth is, 0 to 1 (eased by who calls); chew: { t, k } seconds into its chewing,
//                                and how hard, 0 to 1; null, 0, null: let go (nothing is done to an animal that was never fed)
//   mouth.at(B) -> [x, y, z]     where its mouth is now, in the world;     mouth.out(B, high)  how far before the rig's own point its mouth would be, put `high` metres over its feet;
//                                out(B, high, true): no farther than its neck really bends to there (tried, and nothing of it is seen)
//   mouth.over(B, [x, y, z]) -> metres     how high a place of the world is over its feet, as it stands (on a slope it leans)
//   mouth.skin(B, [x, y, z]) -> spot     the place on the skin of its head nearest to there (for a hand that pats it);     mouth.spot(B, spot) -> [x, y, z]  where that place is now
// The bones are given back before the next pose, as keepclear.js does with its own.
import * as THREE from 'three';

// the most a joint turns from its neighbour, radians (the head's own: twice that); how much of what is still missing each joint takes at a time, and how often
export const REACH = { joint: 26 * Math.PI / 180, head: 2, share: 0.4, rounds: 14 };
export const TRY = { from: 0.99, by: 0.07, least: 0.35, near: 0.12 };          // (how far out it is tried, shares of the neck stretched straight; and how near is there, metres)
export const CHEW = { jaw: 0.2, side: 0.05, nod: 0.025, secs: [0.75, 1.05] };          // (radians; a bite's own time)
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), ax = new THREE.Vector3(), one = new THREE.Quaternion();
const clampTurn = (q, most) => { const a = 2 * Math.acos(Math.min(1, Math.abs(q.w))); if (a > most) q.slerp(one.identity(), 1 - most / a); return q; };

export function makeMouth(stance) {
  const kept = new WeakMap(), spots = new WeakMap();
  // (which bones, and where on the head or the jaw its mouth is: the point furthest forward and low of the two: a beak's tip, a snout's end)
  function of(B) {
    let S = kept.get(B); if (S !== undefined) return S; const R = stance.of(B); if (!R) return null; if (!R.neck.at.length) { kept.set(B, null); return null; }
    // (picked with the rig as the model was made, once for every animal of that model: with its head down to graze the top of the skull is what reaches furthest forward)
    const posed = R.nodes.map((o) => [o.quaternion.clone(), o.position.clone()]), rest = B.M && B.M.scene ? R.nodes.map((o) => B.M.scene.getObjectByName(o.name)) : []; if (!spots.has(B.M || B)) R.nodes.forEach((o, i) => { if (rest[i]) { o.quaternion.copy(rest[i].quaternion); o.position.copy(rest[i].position); } });
    R.bones(); const head = R.neck.at[R.neck.at.length - 1], jawAt = R.nodes.findIndex((o) => o.name === 'jaw'), pts = R.neck.pts.filter((p) => p.n === head || p.n === jawAt); let best = null, bs = -Infinity;
    const place = (p) => { qa.fromArray(R.q, p.n * 4); v0.set(p.x, p.y, p.z).applyQuaternion(qa); return [R.p[p.n * 3 + 1] + v0.y, R.p[p.n * 3 + 2] + v0.z]; }, first = (ok) => { best = null; bs = -Infinity; for (const p of pts) { if (!ok(p)) continue; const [y, z] = place(p), s = z - 0.35 * y; if (s > bs) { bs = s; best = p; } } return best; };
    // (where there is a jaw, no higher than a little over its tip: a horn reaches further forward than any beak)
    if (first((p) => p.n === jawAt)) { const [jy, jz] = place(best), up = 0.12 * Math.hypot(jy - R.p[head * 3 + 1], jz - R.p[head * 3 + 2]); first((p) => place(p)[0] <= jy + up); } else first(() => true); if (spots.has(B.M || B)) best = spots.get(B.M || B); else spots.set(B.M || B, best); R.nodes.forEach((o, i) => { o.quaternion.copy(posed[i][0]); o.position.copy(posed[i][1]); }); R.bones(); if (!best) { kept.set(B, null); return null; }
    S = { R, best, pts, jaw: jawAt >= 0 ? R.nodes[jawAt] : null, joints: R.neck.at.map((i) => R.nodes[i]), was: [], on: false, Q: R.neck.at.map(() => new THREE.Quaternion()), G: R.neck.at.map(() => new THREE.Quaternion()), P: R.neck.at.map(() => new THREE.Vector3()), M: new THREE.Vector3(), pos: new THREE.Vector3() };
    S.all = S.jaw ? [...S.joints, S.jaw] : S.joints; S.was = S.all.map(() => new THREE.Quaternion()); const pose = B.pose; B.pose = (o) => { back(S); pose.call(B, o); }; kept.set(B, S); return S;
  }
  const back = (S) => { if (!S.on) return; S.on = false; S.all.forEach((b, i) => b.quaternion.copy(S.was[i])); };
  function where(S) { const { R, best } = S; R.bones(); qa.fromArray(R.q, best.n * 4); return S.M.set(best.x, best.y, best.z).applyQuaternion(qa).add(v0.fromArray(R.p, best.n * 3)); }
  const M = {
    // (in the rig's own frame, the world's point brought in: B.o has where it stands, how it leans and its size)
    to(B, at, w, chew = null) {
      if (!at && !chew && !kept.get(B)) return; const S = of(B); if (!S) return; back(S); if (!(at && w > 1e-3) && !chew) return;
      const { R, G, P, joints } = S, n = joints.length, o = B.o; S.all.forEach((b, i) => S.was[i].copy(b.quaternion)); S.on = true; const m = where(S);
      if (at && w > 1e-3) {
        for (let i = 0; i < n; i++) { P[i].fromArray(R.p, R.neck.at[i] * 3); G[i].identity(); S.Q[i].fromArray(R.q, R.neck.at[i] * 4); }
        v2.set(at.x, at.y, at.z).sub(o.position).applyQuaternion(qb.copy(o.quaternion).invert()).divideScalar(B.s); const goal = v2.clone().lerp(m, 1 - w);
        // (from the head down, each joint takes a share of the turn that would bring the mouth there; the head the most, so a neck does not kink at its root)
        for (let r = 0; r < REACH.rounds; r++) {
          for (let i = n - 1; i >= 0; i--) {
            v0.copy(m).sub(P[i]); v1.copy(goal).sub(P[i]); const a = v0.length(), b = v1.length(); if (a < 1e-4 || b < 1e-4) continue; ax.crossVectors(v0, v1); const s = ax.length(); if (s < 1e-9) continue; ax.divideScalar(s); qa.setFromAxisAngle(ax, Math.atan2(s, v0.dot(v1)) * REACH.share);
            // (no further from its neighbour than a neck goes)
            const most = REACH.joint * (i === n - 1 ? REACH.head : 1); qb.copy(qa).multiply(G[i]); if (i) { qc.copy(G[i - 1]).invert(); qb.premultiply(qc); clampTurn(qb, most); qb.premultiply(G[i - 1]); } else clampTurn(qb, most); qa.copy(qb).multiply(qc.copy(G[i]).invert());
            for (let j = i; j < n; j++) { G[j].premultiply(qa); if (j > i) P[j].sub(P[i]).applyQuaternion(qa).add(P[i]); } m.sub(P[i]).applyQuaternion(qa).add(P[i]);
          }
          if (m.distanceToSquared(goal) < 1e-6) break;
        }
        for (let i = 0; i < n; i++) { const u = R.up[R.neck.at[i]], k = u >= 0 ? R.neck.at.indexOf(u) : -1; qa.copy(G[i]).multiply(S.Q[i]); if (u >= 0) { qb.fromArray(R.q, u * 4); if (k >= 0) qb.premultiply(G[k]); qa.premultiply(qb.invert()); } joints[i].quaternion.copy(qa); }
      }
      if (chew && chew.k > 0) {
        R.bones(); const T = CHEW.secs[0] + (CHEW.secs[1] - CHEW.secs[0]) * (((R.a ? R.a.id : 1) * 0.618) % 1), f = chew.t / T, open = (0.5 - 0.5 * Math.cos(f * 2 * Math.PI)) * chew.k * (0.75 + 0.25 * Math.sin(f * 1.7)), side = Math.sin(f * 2 * Math.PI + 0.6) * chew.k;
        const twist = (node, x, y, ang) => { const i = R.nodes.indexOf(node), u = R.up[i]; ax.set(x, y, 0); if (u >= 0) ax.applyQuaternion(qa.fromArray(R.q, u * 4).invert()); node.quaternion.premultiply(qa.setFromAxisAngle(ax, ang)); };
        if (S.jaw) { twist(S.jaw, 1, 0, CHEW.jaw * open); twist(S.jaw, 0, 1, CHEW.side * side); } twist(joints[n - 1], 1, 0, (S.jaw ? -0.5 : 1.6) * CHEW.nod * open);
      }
      R.bent = true;
    },
    at(B) { const S = of(B); if (!S) return null; v1.copy(where(S)).multiplyScalar(B.s).applyQuaternion(B.o.quaternion).add(B.o.position); return [v1.x, v1.y, v1.z]; },
    skin(B, at) { const S = of(B); if (!S) return null; where(S); v2.fromArray(at).sub(B.o.position).applyQuaternion(qb.copy(B.o.quaternion).invert()).divideScalar(B.s); let near = null, least = Infinity; for (const p of S.pts) { qa.fromArray(S.R.q, p.n * 4); const d = v0.set(p.x, p.y, p.z).applyQuaternion(qa).add(v1.fromArray(S.R.p, p.n * 3)).distanceToSquared(v2); if (d < least) { least = d; near = p; } } return near; },
    spot(B, p) { const S = of(B); if (!S || !p) return null; where(S); qa.fromArray(S.R.q, p.n * 4); v1.set(p.x, p.y, p.z).applyQuaternion(qa).add(v0.fromArray(S.R.p, p.n * 3)).multiplyScalar(B.s).applyQuaternion(B.o.quaternion).add(B.o.position); return [v1.x, v1.y, v1.z]; },
    // (its neck swung down, or up, from its root as one piece: that far before the rig's own point its mouth is then, `high` metres over its feet; and how high it is as it stands)
    out(B, high, tried = false) { const S = of(B); if (S && tried) { const o = M.out(B, high); return M.tried(B, high, o); }
      if (!S) return null; const m = where(S), i = S.R.neck.at[0] * 3, x0 = S.R.p[i], y0 = S.R.p[i + 1], z0 = S.R.p[i + 2], L = Math.hypot(m.x - x0, m.y - y0, m.z - z0), dy = high / B.s - y0; return (z0 + Math.sqrt(Math.max(0.15 * L * L, L * L - dy * dy))) * B.s; },
    // (the neck put there and given back as it was)
    tried(B, high, o) {
      const S = kept.get(B), on = S.on, was = S.was.map((q) => q.clone()), now = S.all.map((b) => b.quaternion.clone()), at = new THREE.Vector3(); let best = o * TRY.from, least = Infinity;
      for (let k = TRY.from; k >= TRY.least; k -= TRY.by) { at.set(0, high, o * k).applyQuaternion(B.o.quaternion).add(B.o.position); M.to(B, at, 1); const q = M.at(B), off = Math.hypot(q[0] - at.x, q[1] - at.y, q[2] - at.z); if (off < least - 0.02) { least = off; best = o * k; } if (off < TRY.near) break; }
      back(S); S.was.forEach((q, i) => q.copy(was[i])); S.on = on; S.all.forEach((b, i) => b.quaternion.copy(now[i])); return best;
    },
    over(B, at) { return v2.fromArray(at).sub(B.o.position).applyQuaternion(qb.copy(B.o.quaternion).invert()).y; },
    high(B) { const S = of(B); return S ? where(S).y * B.s : null; },
  };
  return M;
}
