// THE FISH BY THE BANK: where one stands to fish, and how the few that are seen there swim. Plain sums, no page and nothing drawn (tests/fish.test.mjs); fish.js draws them.
//   bankAt(p, { depthAt, heightAt }, R, look)      p: { x, z }; R: rules_fish.js FISH -> the nearest bank within R.look metres where the spear reaches water a fish can be in, or null:
//       { x, z the point in the water, stand: [x, z], yaw the way you look from there, out: [x, z], level the water's height, depth, gap how far you are from where one stands }
//   const S = makeShoal(R, rand, depthAt, heightAt)     S.to(bank | null, n) where they are, and how many      S.step(dt, { x, z, speed, wet })  you, each frame      S.fright()  all off at once      S.darts how often any by the bank were (it is heard)
//       S.list: { x, z, under (metres below the surface), slope (how much higher the surface is there than at the bank), h heading, v, long, k (0 not there, 1 there), near (it is by the bank) }      S.near how many are by the bank
//       S.call() one comes to the point the spear goes to, and stays: S.called, S.there (it is)      S.taken() that one is on the spear: it is out of the list      S.go(n) so many swim off, S.more(n) so many more come (till S.let())      S.point = [x, z]   where the spear will really be: the called one goes there
// THEY NEVER POP: they swim in from the deeper water, small and far under at first, and are gone the same way. No two swim, turn or wait together
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function bankAt(p, { depthAt, heightAt }, R, look = null) {
  // the nearest water, looked for in rings; then the way that is deeper from there
  let q = null; const wet = (x, z) => depthAt(x, z) > 0.05; if (wet(p.x, p.z)) q = [p.x, p.z]; for (let r = 0.75; !q && r <= R.look; r += r < 3 ? 0.75 : 1.5) { let best = 0; for (let i = 0, n = 16; i < n; i++) { const x = p.x + Math.sin(i / n * TAU) * r, z = p.z + Math.cos(i / n * TAU) * r, d = depthAt(x, z); if (d > 0.05 && d > best) { best = d; q = [x, z]; } } } if (!q) return null;
  // (its edge, on the straight way to it)
  const l = Math.hypot(q[0] - p.x, q[1] - p.z); let e = q; if (l > 0.1) for (let s = 0; s <= l; s += 0.1) { const x = p.x + (q[0] - p.x) * s / l, z = p.z + (q[1] - p.z) * s / l; if (wet(x, z)) { e = [x, z]; break; } }
  let ox = 0, oz = 0; for (const r of [0.6, 1.2, 1.8]) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, d = Math.min(0.6, depthAt(e[0] + Math.sin(a) * r, e[1] + Math.cos(a) * r)); ox += Math.sin(a) * d; oz += Math.cos(a) * d; } const m = Math.hypot(ox, oz); if (m < 0.05) return null; const a0 = Math.atan2(ox, oz);
  // the first place from the dry side on from which the spear reaches water deep enough; a little to a side if straight out will not do (or if you are seen better so: look, the way the camera looks)
  let best = null; for (const turn of look === null ? [0, 0.35, -0.35, 0.7, -0.7] : [0, 0.35, -0.35, 0.7, -0.7].sort((a, b) => Math.abs(Math.cos(look - a0 - a)) * 0.6 + Math.abs(a) * 0.25 - Math.abs(Math.cos(look - a0 - b)) * 0.6 - Math.abs(b) * 0.25)) {
    const yaw = a0 + turn, dx = Math.sin(yaw), dz = Math.cos(yaw);
    for (let s = -1.4; s <= 1.2 && !best; s += 0.1) { const x = e[0] + dx * s, z = e[1] + dz * s, w = depthAt(x, z), X = x + dx * R.out, Z = z + dz * R.out, d = depthAt(X, Z); if (w > R.deep.feet || d < R.deep.least || depthAt(x + dx * (R.out - 0.45), z + dz * (R.out - 0.45)) < 0.1) continue; const level = heightAt(X, Z) + d, high = heightAt(x, z) - level; if (high > R.high || high < -0.3) continue;          // (a water higher than the ground beside it is a fall's)
      // (and room to hang still: where the water goes down over stones there is none)
      let room = 0; for (const r of [0.9, 1.6]) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, u = X + Math.sin(a) * r, v = Z + Math.cos(a) * r, w = depthAt(u, v); if (w >= R.deep.least && Math.abs(heightAt(u, v) + w - level) <= R.step) room++; } if (room < 5) continue;
      best = { x: X, z: Z, stand: [x, z], yaw: wrap(yaw), out: [dx, dz], level, depth: d }; } if (best) break;
  }
  if (!best) return null; best.gap = Math.hypot(best.stand[0] - p.x, best.stand[1] - p.z); return best;
}
// (looked for again from where you stand now; in a narrow stream it is not always found from its own edge: then it is the one you had, while you are still at it)
export function bankStill(was, p, land, R) { const b = bankAt(p, land, R); if (b || !was) return b; const gap = Math.hypot(was.stand[0] - p.x, was.stand[1] - p.z); return gap < 1.6 ? { ...was, gap } : null; }
export function makeShoal(R, rand = Math.random, deepAt = () => 1, heightAt = null) {
  // (water that stands higher or lower than the bank's is another water, over a fall or down a rapid: to these fish it is dry land, or they would hang in the air above it)
  const depthAt = (x, z) => { const d = deepAt(x, z); return heightAt && P && d > 0 && Math.abs(heightAt(x, z) + d - P.level) > R.step ? 0 : d; };
  const rnd = (a, b) => a + rand() * (b - a), L = []; let P = null, want = 0, off = 0, called = null, extra = 0, point = null;
  // a place for one to swim to: before the bank, to one side or the other, where it is deep enough; `far` ones off in the deeper water
  function spot(f, far = false) {
    const good = (x, z, m) => { if (depthAt(x, z) < R.deep.least) return false; for (let i = 1; i < 8; i++) if (depthAt(x + (P.x - x) * i / 8, z + (P.z - z) * i / 8) < m) return false; return true; };          // (and water all the way to the bank's: one from the next pool would never come)
    let best = null, deep = 0;
    // (far: out in the deeper water, or up or down the stream where it is narrow; the deepest of a few there are)
    if (far) { for (let i = 0; i < 24; i++) { const u = rnd(-0.4, 6.2), v = rnd(-6, 6), x = P.x + P.out[0] * u + P.out[1] * v, z = P.z + P.out[1] * u - P.out[0] * v, d = Math.min(1.4, depthAt(x, z)) + Math.min(4.6, Math.hypot(u, v)) * 0.5; if (good(x, z, 0.2) && d > deep) { deep = d; best = [x, z]; } } return best || [P.x, P.z]; }
    for (let i = 0; i < 14; i++) { const u = rnd(-0.1, 1.9), v = (rand() < 0.5 ? -1 : 1) * rnd(i < 7 ? 0.45 : 0, 2.1),          // (to your left and right: straight ahead your own back hides them)
      x = P.x + P.out[0] * u + P.out[1] * v, z = P.z + P.out[1] * u - P.out[0] * v; if (good(x, z, 0.2) && !(L.some((o) => o !== f && o.to && Math.hypot(o.to[0] - x, o.to[1] - z) < 0.42) && i < 9)) return [x, z]; } return [P.x, P.z];
  }
  const away = (f, secs) => { f.state = 'off'; f.to = spot(f, true); f.wait = secs; f.near = false; };
  function add(there = false) { const f = { x: 0, z: 0, under: 0.6, h: rnd(-3, 3), v: 0, vy: 0, long: rnd(...R.long), k: 0, near: false, state: 'off', to: null, wait: 0, own: rnd(0, 9), pace: rnd(0.75, 1.25), side: rand() < 0.5 ? -1 : 1 }; L.push(f); const q = spot(f, true); f.x = q[0]; f.z = q[1]; away(f, there ? rnd(0, 1.2) : rnd(0.4, 3)); f.h = Math.atan2(-P.out[0], -P.out[1]); return f; }
  const goal = () => point || [P.x, P.z];
  const S = {
    darts: 0, list: L, get place() { return P; }, get near() { return L.reduce((n, f) => n + (f.near ? 1 : 0), 0); }, get called() { return called; }, get there() { return !!called && Math.hypot(called.x - goal()[0], called.z - goal()[1]) < 0.09; },
    to(p, n) {
      if (!p) { want = 0; if (P) for (const f of L) if (f.state !== 'off') away(f, 99); else f.wait = 99; called = null; if (!L.some((f) => f.k > 0)) { L.length = 0; P = null; } return; }
      // (another bank: they come along, if it is near; else those have to be gone first)
      const far = P ? Math.hypot(P.x - p.x, P.z - p.z) : 0; const other = far > 9 || !!P && Math.abs(P.level - p.level) > R.step; if (other && L.some((f) => f.k > 0)) { for (const f of L) if (f.state !== 'off') away(f, 99); return; } if (other) L.length = 0; if (P && far > 0.6) for (const f of L) if (f.state === 'by') { f.wait = Math.min(f.wait, rnd(0, 1.5)); } P = p; want = n += extra;
      // (sent off for good, as you went away from the bank, and you are back: they come again)
      let short = n - L.filter((q) => q.state !== 'off').length; for (const f of L) if (short > 0 && f.state === 'off') { short--; if (f.wait > 20) f.wait = rnd(0.4, 3); }
      while (L.length < n) add(); const more = L.length - n; if (more > 0) for (const f of L.filter((q) => q.state !== 'off' && q !== called).slice(0, more - L.filter((q) => q.state === 'off').length)) away(f, 99);
    },
    call() { if (!P || (called && called.near)) return; let least = 9; called = null; for (const f of L) if (f.near) { const d = Math.hypot(f.x - P.x, f.z - P.z); if (d < least) { least = d; called = f; } } if (called) { called.to = goal(); called.wait = 0; } }, let() { if (called) called.wait = rnd(0.3, 1); called = null; extra = 0; point = null; }, set point(q) { point = q; },
    fright(secs = 0) { off = Math.max(off, 0.01 + secs); if (L.some((f) => f.near && f.state === 'by')) S.darts++; for (const f of L) if (f.state !== 'off') away(f, rnd(...R.off)); else f.wait = Math.max(f.wait, rnd(...R.off)); called = null; },
    taken() { const f = called; if (!f) return null; L.splice(L.indexOf(f), 1); called = null; return f; },
    // (a card is up that speaks of the `n` there are by the bank: no more come while it is, and those still on their way go off again. go: so many of them swim off, and stay off)
    only(n) { want = n; let over = L.filter((q) => q.state !== 'off').length - n; for (const f of L.filter((q) => q.state !== 'off' && !q.near)) if (over-- > 0) away(f, 99); },
    go(n) { want = Math.max(1, want - n); for (const f of L.filter((q) => q.near && q !== called).slice(0, n)) away(f, 14); }, more(n) { extra = n; want += n; for (let i = 0; i < n; i++) add().wait = 0.5 + i * 0.5; },
    step(dt, you = null) {
      if (!P) return; if (you && !you.still) { const d = Math.hypot(you.x - P.x, you.z - P.z); if (d < 6 && (you.speed > R.runs || (you.wet > R.deep.feet + 0.06 && you.speed > R.wades))) S.fright(0.3); } off = Math.max(0, off - dt);
      for (let i = L.length; i--;) {
        const f = L[i]; f.own += dt; if (f.state === 'by' && !f.near && f !== called) { if ((f.lost = (f.lost || 0) + dt) > 8) { away(f, 0.4); f.to = [f.x, f.z]; f.close = true; f.lost = 0; } } else f.lost = 0; if (f.state === 'off') { if (off <= 0 && (f.wait -= dt) <= 0 && L.filter((q) => q.state !== 'off').length < want) { f.state = 'by'; f.to = spot(f); } }
        const near = Math.hypot(f.x - P.x, f.z - P.z) < 3; f.near = f.state === 'by' && near && f.k > 0.5; let dx = f.to[0] - f.x, dz = f.to[1] - f.z, d = Math.hypot(dx, dz); const mine = f === called;
        if (mine) f.to = goal(); else if (f.state === 'by' && d < 0.14) { if ((f.wait -= dt) <= 0) { f.to = spot(f); f.wait = rnd(0.8, 4.5); } }
        // (kept a body's width from the next one)
        let px = 0, pz = 0; for (const o of L) if (o !== f) { const a = f.x - o.x, b = f.z - o.z, m = Math.hypot(a, b); if (m < 0.34 && m > 1e-4) { px += a / m * (0.34 - m); pz += b / m * (0.34 - m); } }
        const go = f.state === 'off' ? (f.k > 0.02 ? 2.6 : 0) : near ? (mine ? 0.55 : 0.26 * f.pace) : 1.0 * f.pace, v = d < 0.03 ? 0 : Math.min(go, d * (mine ? 1.6 : 1.1) + (f.state === 'off' ? 1 : 0.02)); f.v += (v - f.v) * Math.min(1, dt * (f.state === 'off' ? 9 : 2.2));
        // (it goes where its nose points: it turns, and quickly only when it is off. Waiting, it hangs there side-on to the bank and turns a little this way and that)
        const rest = Math.atan2(P.out[1] * f.side, -P.out[0] * f.side) + 0.35 * Math.sin(f.own * 0.5 + f.side), to = d > (mine ? 0.1 : 0.16) ? Math.atan2(dx, dz) : rest, turn = wrap(to - f.h) * Math.min(1, dt * (f.state === 'off' ? 11 : 2.6)); f.h = wrap(f.h + clamp(turn, -dt * 9, dt * 9)); f.bend = turn / Math.max(dt, 1e-4);
        const along = Math.max(0, Math.cos(wrap(Math.atan2(dx, dz) - f.h))), sx = Math.sin(f.h) * f.v * along * dt + (d < 0.25 ? dx * Math.min(1, dt * 1.5) : 0) + (mine ? 0 : px * dt * 1.4), sz = Math.cos(f.h) * f.v * along * dt + (d < 0.25 ? dz * Math.min(1, dt * 1.5) : 0) + (mine ? 0 : pz * dt * 1.4); let held = false; if (depthAt(f.x + sx, f.z + sz) > 0.18) { f.x += sx; f.z += sz; } else if (f.state === 'off') held = true; else if (f.state === 'by' && !mine) f.to = spot(f);
        // (how far under: near the surface by the bank, never out of it nor in the ground; down as it goes)
        const deep = depthAt(f.x, f.z), at = f.state === 'off' ? Math.min(deep * 0.8, 0.9) : mine ? R.under : clamp(deep * 0.34 + 0.04 * Math.sin(f.own * 0.7), 0.11, 0.24); f.under += (at - f.under) * Math.min(1, dt * 1.6); f.under = Math.min(f.under, Math.max(0.06, deep - 0.05)); if (heightAt && deep > 0) f.slope = heightAt(f.x, f.z) + deep - P.level;          // (a river's own slope)
       
        const out = Math.hypot(f.x - P.x, f.z - P.z); f.k = clamp(f.k + (f.state === 'off' ? (out > 3.6 || deep > 1 || d < 0.5 || held ? -dt / 0.7 : 0) : dt / 0.8)); if (f.state === 'off' && f.k <= 0) { if (L.length > want) { L.splice(i, 1); if (want && L.length === want) for (const o of L) if (o.wait > 20) o.wait = rnd(...R.off); continue; } const q = f.close ? [P.x, P.z] : spot(f, true); f.close = false; f.x = q[0]; f.z = q[1]; }
      }
      if (!want && !L.length) P = null;
    },
  };
  return S;
}
