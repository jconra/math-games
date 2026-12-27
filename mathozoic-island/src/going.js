// A LONG WAY ON FOOT, for whoever goes somewhere by themselves (your partner at a job: jobs.js): found over the land a little at a time, round trunks, boulders, water, steep banks and the
// lab, through the gates of your fences (never over them), and then walked with an eye to what has come into it meanwhile, an animal above all. Never off a cliff. Plain numbers, no page
// (tests/going.test.mjs).
//   const G = makeGoing({ land, shapes, walls, gates, clear, lab, through })
//        land: { heightAt, waterDepthAt }; shapes(x, z, r): what stands still there (labs/dino/walk.js shapes); walls(), gates(): the pieces of fence that stand, { a, b, id }; clear(ax, az, bx, bz): can someone
//        walk straight there now (stops.js); lab: { x, z, r }; through(piece, far): someone at a gate, who opens it, goes through and shuts it: .step(dt) -> { to, v, face } or null when it is done
//   G.to([x, z], { near })       go there, `near` metres off is there (again with the same place: nothing changes)          G.stop()
//   G.step(dt, [x, z], { v, turning }) -> { to: [x, z] | null, v, face }     each frame; and G.state: 'looks' | 'walks' | 'there' | 'lost'
import { makeRound } from './round.js?v=1';
import { inside } from '../../labs/dino/walk.js?v=5';
import { beside } from './pens.js?v=2';

// cell: metres between two places looked at; side: how far off a trunk the way goes; up, down: metres of climb and of drop for each metre along; deep: water (and `wades`, for whoever is looking for a way out of it: they stand deeper already); greedy: how much rather toward it than about (more so the farther it is: a long way need not be the shortest); most: places
// looked at before it is given up; a: how many of them at a time, and ms: again in the same frame while it took less than this, six times at the most; held: seconds of getting nowhere; tries: ways looked for before it is given up
export const GO = { cell: 1, side: 0.45, up: 0.8, down: 0.75, deep: 0.55, wades: 0.9, greedy: 1.3, most: 9000, a: 30, ms: 1.4, reach: 140, held: 0.55, tries: 6, tile: 9, round: 7.5 };
const now = () => performance.now(), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const seg = ([ax, az], [bx, bz], x, z) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)); return Math.hypot(x - ax - dx * t, z - az - dz * t); };

// THE LOOKING: over the whole way at once, in squares; what is asked of the land is kept as long as the search lasts
export function makeLook({ land, shapes, walls = () => [], gates = () => [], lab = null, R = GO }) {
  const S = { on: false, n: 0 }, h = R.cell / 2; let tiles, points, open, best, from, o, to, bars, W, D, near, done, greedy = R.greedy, deep = R.deep;
  const tile = (x, z) => { const i = Math.floor(x / R.tile), j = Math.floor(z / R.tile), k = i + ':' + j; let t = tiles.get(k); if (!t) { t = shapes((i + 0.5) * R.tile, (j + 0.5) * R.tile, R.tile * 0.71 + 1.6); tiles.set(k, t); } return t; };
  // the ground's height where someone can stand, or NaN
  function stands(x, z, side = R.side) {
    if (lab && Math.hypot(x - lab.x, z - lab.z) < lab.r + 0.35) return NaN; if (!(land.waterDepthAt(x, z) < deep)) return NaN;
    for (const s of tile(x, z)) if (inside(s, x, z, side * (s.low ? 0.8 : 1))[0] > 0) return NaN; for (const p of W) if (Math.abs(p.a[0] - x) + Math.abs(p.a[1] - z) < 9 && seg(p.a, p.b, x, z) < side + 0.1) return NaN; for (const p of D) if (Math.abs(p.a[0] - x) + Math.abs(p.a[1] - z) < 9 && seg(p.a, p.b, x, z) < side + 0.1) return NaN;
    for (const b of bars) if (Math.hypot(b[0] - x, b[1] - z) < b[2]) return NaN; return land.heightAt(x, z);
  }
  const point = (i, j) => { const k = i * 65536 + j; let v = points.get(k); if (v === undefined) { v = stands(o[0] + i * h, o[1] + j * h); points.set(k, v); } return v; };
  const slope = (a, b, l) => b - a <= l * R.up + 0.03 && a - b <= l * R.down + 0.03;
  // (someone held up is touching what holds them, and someone at work stands at a trunk: the first and the last step or two are not asked about)
  const loose = (x, z) => Math.hypot(x - o[0], z - o[1]) < 1.1 || Math.hypot(x - to[0], z - to[1]) < Math.max(1.1, near);
  const key = (i, j) => (i + 512) * 1024 + (j + 512), at = (i, j) => [o[0] + i * R.cell, o[1] + j * R.cell], left = (i, j) => Math.hypot(at(i, j)[0] - to[0], at(i, j)[1] - to[1]);
  // how far it is from here at the least, by the gates: with a fence between, straight at it would be the wrong way to look first (every square along it would be felt before the gate is)
  const cuts = (a, b, p, q) => { const d = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return d(a, b, p) * d(a, b, q) < 0 && d(p, q, a) * d(p, q, b) < 0; }, fenced = (a, b) => W.some((w) => cuts(a, b, w.a, w.b)) || D.some((w) => cuts(a, b, w.a, w.b));
  const guess = (i, j) => { const l = left(i, j); if (!ports.length) return l; const p = at(i, j); if (!fenced(p, to)) return l; let m = Infinity; for (const q of ports) { const v = len(p, q.a) + 2.3 + len(q.b, to) + (fenced(p, q.a) ? 12 : 0); if (v < m) m = v; } return Math.max(l, m); };
  const push = (f, i, j) => { let k = open.length; open.push([f, i, j]); while (k) { const p = (k - 1) >> 1; if (open[p][0] <= f) break; [open[k], open[p]] = [open[p], open[k]]; k = p; } }, pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < open.length && open[a][0] < open[m][0]) m = a; if (b < open.length && open[b][0] < open[m][0]) m = b; if (m === k) break; [open[k], open[m]] = [open[m], open[k]]; k = m; } } return top; };
  // a height for the step's end, even where nobody was asked to stand (a loose end)
  const high = (i, j, x, z) => { const v = point(i, j); return v === v ? v : loose(x, z) && land.waterDepthAt(x, z) < deep ? land.heightAt(x, z) : NaN; };
  const steps = (i, j, I, J) => { const [x, z] = at(i, j), [X, Z] = at(I, J), l = Math.hypot(X - x, Z - z) / 2, a = high(i * 2, j * 2, x, z), m = high(i + I, j + J, (x + X) / 2, (z + Z) / 2), b = high(I * 2, J * 2, X, Z); return a === a && m === m && b === b && slope(a, m, l) && slope(m, b, l); };
  // straight there, felt every third of a metre
  function free(a, b) { const l = len(a, b), n = Math.max(1, Math.ceil(l / 0.35)); let h0 = land.heightAt(a[0], a[1]); for (let i = 1; i <= n; i++) { const [x, z] = lerp(a, b, i / n); let v = stands(x, z); if (v !== v) { if (!loose(x, z) || !(land.waterDepthAt(x, z) < deep)) return false; v = land.heightAt(x, z); } if (!slope(h0, v, l / n)) return false; h0 = v; } return true; }
  let ports = [];
  Object.assign(S, {
    begin(a, b, { near: q = 0, bars: B = [] } = {}) { deep = Math.max(R.deep, Math.min(R.wades, land.waterDepthAt(a[0], a[1]) + 0.08)); tiles = new Map(); points = new Map(); o = [...a]; to = [...b]; near = q; bars = B; W = walls().map((p) => ({ a: p.a, b: p.b })); D = gates(); ports = D.flatMap((p) => { const [m, n] = beside([p.a, p.b], 1.15); return [{ p, a: m, b: n }, { p, a: n, b: m }]; }); open = []; best = new Map([[key(0, 0), 0]]); from = new Map(); done = new Set(); S.n = 0; S.on = true; greedy = R.greedy + Math.min(1, guess(0, 0) / 70); push(guess(0, 0), 0, 0); },
    // -> null still looking, false: none, or [{ at: [x, z], gate: the piece gone through on the way to it }, ...]
    work(many = R.a) {
      if (!S.on) return false; let end = null;
      while (many-- > 0) {
        if (!open.length || S.n > R.most) { S.on = false; return false; } const [, i, j] = pop(), k0 = key(i, j), g = best.get(k0); if (done.has(k0)) continue; done.add(k0); S.n++;
        if (left(i, j) <= Math.max(near, R.cell * 1.45) && (left(i, j) <= near || free(at(i, j), to))) { end = [i, j]; break; }
        const go = (I, J, c, port) => { if (Math.hypot(I, J) * R.cell > R.reach) return; const v = g + c, k = key(I, J); if (v >= (best.get(k) ?? Infinity) - 1e-6) return; if (!port && !steps(i, j, I, J)) return; best.set(k, v); from.set(k, [i, j, port || null]); push(v + guess(I, J) * greedy, I, J); };
        for (let q = 0; q < 8; q++) { const a = [1, 1, 0, -1, -1, -1, 0, 1][q], b = [0, 1, 1, 1, 0, -1, -1, -1][q]; go(i + a, j + b, Math.hypot(a, b) * R.cell, null); }
        // (a gate near by: through it, to the square nearest its other side)
        if (ports.length) { const p = at(i, j); for (const q of ports) if (len(p, q.a) < 0.75 * R.cell + 0.2) go(Math.round((q.b[0] - o[0]) / R.cell), Math.round((q.b[1] - o[1]) / R.cell), len(q.a, q.b) + 1.5, q); }
      }
      if (!end) return null; S.on = false; const way = []; let c = [...end, null]; const last = at(end[0], end[1]);
      while (c) { const f = from.get(key(c[0], c[1])); way.push({ at: at(c[0], c[1]), port: f ? f[2] : null }); c = f || null; } way.reverse(); if (len(last, to) > near || !near) way.push({ at: [...to], port: null });
      // (a gate: up to one side of it, and out at the other; then straight where it can be, but never past a gate)
      const all = [way[0]]; for (const w of way.slice(1)) { if (w.port) all.push({ at: w.port.a, port: null, keep: true }, { at: w.port.b, port: w.port, keep: true }); all.push({ at: w.at, port: null }); }
      const out = [all[0]]; let i = 0; while (i < all.length - 1) { let j = i + 1; while (j < all.length - 1 && !all[j].keep && !all[j + 1].port && j - i < 14 && free(all[i].at, all[j + 1].at)) j++; out.push(all[j]); i = j; }
      return out.slice(1).map((w) => ({ at: w.at, gate: w.port ? w.port.p : null }));
    }, free: (a, b) => free(a, b),
  });
  return S;
}

export function makeGoing({ land, shapes, walls = () => [], gates = () => [], clear, lab = null, through = null, R = GO }) {
  const look = makeLook({ land, shapes, walls, gates, lab, R }), round = makeRound({ clear }); let goal = null, near = 0, way = null, i = 0, aim = 0, eyes = 0, held = 0, was = null, meant = 0, tries = 0, bars = [], detour = null, T = null, marks = [], t = 0, best = null;
  const G = {
    state: 'there', get way() { return way; }, get at() { return i; }, get goal() { return goal; }, looks: 0, rounds: 0,
    to(p, { near: n = 0.12 } = {}) { if (goal && len(goal, p) < 0.05 && G.state !== 'lost') { near = n; return; } goal = [...p]; near = n; way = null; detour = null; T = null; tries = 0; bars = []; G.state = 'looks'; look.on = false; round.on = false; fresh(); },
    stop() { goal = null; way = null; detour = null; T = null; look.on = false; round.on = false; G.state = 'there'; fresh(); },
    step(dt, me, { v = 1.6, turning = false } = {}) {
      t += dt; const NO = { to: null, v: 0, face: null }; if (!goal || G.state === 'lost') return NO; if (!T && len(me, goal) <= near) { G.state = 'there'; way = null; return NO; } if (G.state === 'there') G.state = way ? 'walks' : 'looks';
      // (at a gate: whoever knows how sees them through)
      if (T) { const g = T.step(dt); if (g) return g; T = null; i++; fresh(); }
      if (!way) { if (!look.on) { look.begin(me, goal, { near: near > 0.5 ? near : 0, bars }); G.looks++; } let w = look.work(); for (let k = 0, s = now(); w === null && k < 5 && now() - s < R.ms; k++) w = look.work(); if (w === null) return { ...NO, face: tries ? null : Math.atan2(goal[0] - me[0], goal[1] - me[1]) }; if (!w) { if (bars.length) { bars = []; tries++; if (tries < R.tries) return NO; } G.state = 'lost'; return NO; } way = w; i = 0; aim = 0; eyes = 0; detour = null; G.state = 'walks'; fresh(); }
      // (held up on it: round what has come there, a few metres on; and if there is no way round, another way altogether)
      if (round.on) { const w = round.work(); if (w === null) return NO; if (w) { detour = w; G.rounds++; fresh(); } else again(me); }
      if (!way) return NO; if (detour) { while (detour.length && len(me, detour[0]) < 0.18) detour.shift(); if (!detour.length) { detour = null; eyes = 0; fresh(); } }
      while (i < way.length - 1 && !way[i].gate && !way[i + 1].gate && len(me, way[i].at) < 0.5) { i++; eyes = 0; } const w = way[i]; if (!w) { G.state = 'looks'; way = null; return NO; }
      if (w.gate && through) { T = through(w.gate, w.at); return NO; }
      if (way[i + 1]?.gate && len(me, w.at) < 0.3) { i++; if (through) { T = through(way[i].gate, way[i].at); return T.step(dt) || NO; } }
      // (as far along it as they can see to walk straight)
      if ((eyes -= dt) <= 0) { eyes = 0.25; aim = i; for (let k = i + 1; k < Math.min(way.length, i + 6) && !way[k].gate && len(me, way[k].at) < 13; k++) if (clear(me[0], me[1], ...way[k].at) && look.free(me, way[k].at)) aim = k; } if (aim > i && !detour) { i = aim; } const to = detour ? detour[0] : way[i].at, last = !detour && i === way.length - 1, d = len(me, to);
      if (last && d < 0.05) { G.state = 'there'; return NO; }
      const pace = last ? Math.min(v, 0.35 + d * 1.6) : detour ? Math.min(v, 1.9) : v; if (stuck(dt, me, pace, turning)) { bar(me, to); return NO; } return { to, v: pace, face: null };
    },
  };
  function fresh() { held = 0; was = null; meant = 0; marks = []; best = null; }
  // did they get where they meant to since the last picture; and are they any nearer than some seconds ago
  function stuck(dt, me, v, turning) { const came = was ? len(me, was) : 0, should = was && !turning ? meant * dt : 0; was = [...me]; meant = v; held = should > 0.004 && came < should * 0.3 ? held + dt : Math.max(0, held - 2 * dt); if (!marks.length || t - marks[marks.length - 1][0] > 0.4) marks.push([t, [...me]]); while (marks.length > 1 && t - marks[1][0] > 3.5) marks.shift(); return held > R.held || (!turning && v > 0.6 && t - marks[0][0] > 3.5 && len(me, marks[0][1]) < 0.5); }
  function bar(me, to) { fresh(); const k = [...Array(way.length - i).keys()].map((q) => q + i).find((q) => !way[q].gate && !way[q + 1]?.gate && len(me, way[q].at) > 1.6), p = k == null ? to : way[k].at, d = len(me, p), g = d > R.round ? lerp(me, p, R.round / d) : p; if (detour) { again(me, detour[0]); return; } if (k != null && k > i && d < R.round) i = k; round.bars.length = 0; round.begin(me, g); }
  function again(me, to = way?.[i]?.at) { if (to) { const d = len(me, to) || 1, p = lerp(me, to, Math.min(1, 0.8 / d)); bars.push([p[0], p[1], 0.7]); } way = null; detour = null; round.on = false; if (++tries >= R.tries) G.state = 'lost'; else G.state = 'looks'; }
  return G;
}
