// THE EROSION LAB'S PIPELINE: the nine stages in order, each a generator that does a slice of its passes and then
// yields (how much it did), so the page can draw the land as it changes and stay responsive. Each stage's result is
// kept, so changing a slider runs again only from the stage it belongs to.
//   const PL = makePipeline(G)
//   PL.start(S, from)      begin a run from stage `from` (1..9) with settings S
//   PL.pump(budget)        do about `budget` cell-passes of work; returns true while there is more
//   PL.out()               what to draw: { land, n, lake, area, wet, alb, nrm, lgt, fall, boulders, baked, live }
//   PL.boulders(S)         the boulders picked again from the fallen-rock map (their sliders need no new run)
//   PL.times               ms each stage took this run (wall clock, including the preview frames between)
//   PL.read(name)          a kept result read back (tests)
import * as SH from './shaders.js?v=13';
import { noiseMap } from './rocklook.js?v=1';
import { FLORA_HEIGHT } from './presets.js?v=27';
import { rockBands, fillAndDrain, formTallShare, spikeReach, spikeRule, LUT_N } from './cpu.js?v=5';
import { distanceTo, drinkDistance, classify } from './landfile.js?v=2';
import { shrinkLakes, riverBeds } from './rivers.js?v=2';
import { pickWays, layWays, keepWay, mendPieces } from './way.js?v=2';

export const STAGES = ['', 'Big shapes', 'Rock layers', 'Rivers', 'Raindrops', 'Weathering', 'Crumble', 'Lakes', 'Colour', 'Light'];

const hex3 = (h) => { const v = parseInt(h.slice(1), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };

export function makePipeline(G) {
  const gl = G.gl;
  const P = {
    base: G.prog(SH.BASE), baseWide: G.prog(SH.BASE_WIDE), baseTiers: G.prog(SH.BASE_TIERS), baseBlocks: G.prog(SH.BASE_BLOCKS), baseCoast: G.prog(SH.BASE_COAST), baseBeach: G.prog(SH.BASE_BEACH), colourSand: G.prog(SH.COLOUR_SAND), height: G.prog(SH.HEIGHT), nospike: G.prog(SH.NOSPIKE), rockf: G.prog(SH.ROCKF), flow: G.prog(SH.FLOW), erode: G.prog(SH.ERODE), erodeUneven: G.prog(SH.ERODE_UNEVEN), wear: G.prog(SH.WEAR), up: G.prog(SH.UP),
    dinit: G.prog(SH.DROP_INIT), dstep: G.prog(SH.DROP_STEP), splat: G.prog(SH.SPLAT_FS, SH.SPLAT_VS), apply: G.prog(SH.APPLY),
    crumble: G.prog(SH.CRUMBLE), colour: G.prog(SH.COLOUR), light: G.prog(SH.LIGHT), under: G.prog(SH.UNDERCUT),
    clean: G.prog(SH.CLEAN), weather: G.prog(SH.WEATHER), billow: G.prog(SH.BILLOW), fall: G.prog(SH.FALL),
    chutes: G.prog(SH.CHUTES), chutesUneven: G.prog(SH.CHUTES_UNEVEN), slots: G.prog(SH.SLOTS), slotsTall: G.prog(SH.SLOTS_TALL), keepFall: G.prog(SH.KEEP_FALL), despike: G.prog(SH.DESPIKE),
    reach: G.prog(SH.REACH), spike: G.prog(SH.SPIKE), halve: G.prog(SH.HALVE),
    coneInit: G.prog(SH.CONE_INIT), cone: G.prog(SH.CONE), cut: G.prog(SH.CUT), skirt: G.prog(SH.SKIRT), smooth: G.prog(SH.SMOOTH),
  };
  const deltaFmt = G.ext.fblend ? 'rgba32f' : 'rgba16f';
  // the kept results (full size)
  const K = { n: 0, base: null, rockf: null, s3: null, s4: null, s5: null, s6: null, s7: null, wet: null, area: null, lake: null, alb: null, nrm: null, lgt: null, under: null, fall: null, bands: null,
    fallPx: null, boulders: new Float32Array(0), vegPx: null, trees: new Float32Array(0),
    lutH: G.tex(LUT_N, 1, 'rgba16f', { linear: true }), lutC: G.tex(LUT_N, 1, 'rgba8', { linear: true }), lutZ: [0, 1],
    vary: G.tex(256, 256, 'rgba8', { linear: true }), varyK: [1, 0, 1, 0], varyOf: null,
    zero: G.tex(1, 1, 'rgba32f', { data: new Float32Array([0, 0, 0, 0]) }), low: G.tex(1, 1, 'rgba32f', { data: new Float32Array([-1e6, 0, 0, 0]) }),
    before: null };
  const times = {};
  // (`version` goes up whenever what out() gives may have changed: the page draws the land again only then)
  let it = null, S = null, live = null, stage = 0, t0 = 0, version = 0;

  function alloc(n) {
    if (K.n === n) return;
    for (const k of ['base', 'rockf', 's3', 's4', 's5', 's6', 's7', 'wet', 'area', 'lake', 'alb', 'nrm', 'lgt', 'under', 'fall']) { if (K[k]) G.free(K[k]); K[k] = null; }
    freeBefore();
    K.n = n;
    for (const k of ['base', 'rockf', 's3', 's4', 's5', 's6', 's7', 'wet', 'under', 'fall']) K[k] = G.tex(n, n, 'rgba32f');
    K.area = G.tex(n, n, 'r32f'); K.lake = G.tex(n, n, 'r32f');
    K.alb = G.tex(n, n, 'rgba8', { linear: true }); K.nrm = G.tex(n, n, 'rgba8', { linear: true }); K.lgt = G.tex(n, n, 'rgba8', { linear: true });
  }
  function freeBefore() { if (K.before) { for (const k of ['alb', 'nrm', 'lgt']) G.free(K.before[k]); K.before = null; } }

  // ---- uniforms shared by many passes ----
  const common = (n) => ({ uN: n, uCell: S.world / n, uL: S.world, uLutH: K.lutH, uLutZ: K.lutZ });
  // (scattered forms standing by their width: the new way; off, as the lands tuned before it were made)
  const byWidth = () => !!(S.shapes.on && S.shapes.forms && S.shapes.formStand);
  const baseU = (n) => {
    const s = S.shapes;
    return { ...common(n), uSeed: s.seed >>> 0, uHeight: S.height, uScale: s.scale, uRough: s.rough, uRidge: s.ridge, uWarp: s.on ? s.warp : 0,
      uPlateau: s.on ? s.plateau : 0, uLevels: s.levels, uHigh: s.high, uSteep: s.steep, uBumps: s.on ? s.bumps : 0, uBumpSize: s.bumpSize, uOutlets: s.on ? (s.outlets || 0) : 0, uFloor: s.floor ?? 0.05,
      uForms: s.on && s.forms ? 1 : 0, uFormSize: s.formSize || 400, uFormCount: s.formCount ?? 0.5, uFormSpread: s.formSpread ?? 0.6, uFormSpires: s.formSpires ?? 0.3, uFormFloor: s.formFloor ?? 0.08,
      uFormStand: byWidth() ? 1 : 0, uFormTall: formTallShare(S), uCellFull: S.world / S.res,
      uFormInside: s.formInside ? 1 : 0, uSeaCliff: s.seaCliff || 0, uFormBlock: s.formBlock || 0, uFormBroken: s.formBroken ?? 0.05, uFormLedge: s.formLedge || 0, uFormTiers: s.formTiers || 1, uFormHeights: s.formHeights || 0, uFormSkirt: s.formSkirt || 0, uSkirtTan: Math.tan(Math.min(60, Math.max(10, S.crumble.scree)) * Math.PI / 180) / Math.max(1, (1 - (s.formFloor ?? 0.08)) * S.height), uIsland: s.on && s.island ? 1 : 0, uCoast: s.coast, uDetail: s.on ? s.detail : 0.35,
      uBeaches: s.beaches || 0, uBeachLong: s.beachLong ?? 0.12, uBeachWide: s.beachWide ?? 80, uBeachBack: s.beachBack ?? 600 };
  };
  const rockU = (n) => { const r = S.rock; return { ...common(n), uSeed: (r.seed ?? S.shapes.seed) >>> 0, uOn: r.on ? 1 : 0, uWobble: r.wobble, uWobbleSize: r.wobbleSize, uDip: Math.tan(Math.min(85, Math.max(0, r.dip)) * Math.PI / 180), uDipDir: r.dipDir * Math.PI / 180, uJoints: r.joints, uJointSize: r.jointSize, uPatch: r.patch || 0, uPatchSize: r.patchSize || 300 }; };

  // ---- STAGE 1: big shapes (and, when "Limit spikes" is on with a spike width set, the shapes limited too, before the
  // rivers work on them: see limitSpikes in cpu.js; the finished land's own limit is noSpikesOn, in stage 6) ----
  const spikesOn = () => !!(S.shapes.on && S.shapes.spikeOn && (S.shapes.spikeWidth || 0) > 0);
  // THE REACH PASSES: for a land n cells across, `run` (the lowest or highest within k cells each way along a direction)
  // and `chain` (several of those one after another, from a texture that is left as it was); `done` frees what was made.
  function reaches(n, U) {
    const pool = [], made = [], take = () => { if (pool.length) return pool.pop(); const t = G.tex(n, n, 'r32f'); made.push(t); return t; };
    // the lowest (lo) or highest of the cells within k each way along (dx, dy). Runs of `len` cells forward from each cell
    // and back from it, doubled each pass until two of them reach k; then the four together.
    const run = (src, dx, dy, k, lo) => {
      let len = 1, F = src, Bk = src;
      const step = (a, b, sx, sy, ex, ey) => { const dst = take(); G.run(P.reach, [dst], { ...U, uSrc: a, uSrc2: b, uA: [0, 0], uB: [sx, sy], uC: [0, 0], uD: [ex, ey], uLo: lo ? 1 : 0 }); return dst; };
      while (len * 2 <= k + 1) {
        const f2 = step(F, F, dx * len, dy * len, dx * len, dy * len), b2 = step(Bk, Bk, -dx * len, -dy * len, -dx * len, -dy * len);
        if (F !== src) pool.push(F); if (Bk !== src) pool.push(Bk);
        F = f2; Bk = b2; len *= 2;
      }
      const e = k + 1 - len, out = step(F, Bk, dx * e, dy * e, -dx * e, -dy * e);
      if (F !== src) pool.push(F); if (Bk !== src) pool.push(Bk);
      return out;
    };
    const chain = (src, steps) => { let cur = src; for (const [dx, dy, k, lo] of steps) { const nx = run(cur, dx, dy, k, lo); if (cur !== src) pool.push(cur); cur = nx; } return cur; };
    return { take, run, chain, done() { for (const t of made) G.free(t); } };
  }
  const SQUARE = (r) => [[1, 0, r, true], [0, 1, r, true], [1, 0, r, false], [0, 1, r, false]];
  const DIAMOND = (d) => [[1, 0, 1, true], [1, 1, d, true], [1, -1, d, true], [1, 0, 1, false], [1, 1, d, false], [1, -1, d, false]];
  function limitSpikesOn(T) {
    const n = T.w, { r, d } = spikeReach(S, n), U = common(n), M = reaches(n, U);
    const sq = M.chain(T, SQUARE(r)), di = M.chain(T, DIAMOND(d));
    const out = G.tex(n, n);
    G.run(P.spike, [out], { ...U, uLand: T, uSq: sq, uDi: di, uLimit: spikeRule(S, n).limit });
    G.copy(out, T); G.free(out); M.done();
  }
  // NO SPIKES ON THE FINISHED LAND (see noSpikes in cpu.js): the land's narrow gaps filled, everything thin taken off
  // that, and the land lowered to what may be left of each spike. T is a land (rock, loose ground, ...).
  function noSpikesOn(T) {
    const n = T.w, { r, d, R, limit } = spikeRule(S, n), U = common(n), M = reaches(n, U);
    const h = M.take(); G.run(P.height, [h], { uLand: T });
    const filled = M.chain(h, [[1, 0, R, false], [0, 1, R, false], [1, 0, R, true], [0, 1, R, true]]);
    const sq = M.chain(filled, SQUARE(r)), di = M.chain(filled, DIAMOND(d));
    const out = G.tex(n, n);
    G.run(P.nospike, [out], { uLand: T, uC: filled, uSq: sq, uDi: di, uLimit: limit });
    G.copy(out, T); G.free(out); M.done();
  }
  // (the shapes' pass: the plain one, or the one for forms kept clear of the map's edge or standing on skirts)
  // (and the one for forms that step down in tiers or differ in height)
  const baseP = () => (!byWidth() ? (S.shapes.island && (S.shapes.beaches || 0) > 0 ? P.baseBeach : S.shapes.island && (S.shapes.seaCliff || 0) > 0 ? P.baseCoast : P.base) : (S.shapes.formBlock || 0) > 0 ? P.baseBlocks : (S.shapes.formTiers || 1) >= 2 || (S.shapes.formHeights || 0) > 0 ? P.baseTiers
    : S.shapes.formInside || (S.shapes.formSkirt || 0) > 0 || (S.shapes.formLedge || 0) > 0 ? P.baseWide : P.base);
  function* stage1() {
    G.run(baseP(), [K.base], baseU(K.n));
    if (spikesOn()) limitSpikesOn(K.base);
    yield K.n * K.n * 8;
  }
  // ---- STAGE 2: rock layers (the band table on the processor, the wobble and cracks on the card) ----
  function bands() {
    // (the table reaches as far as the lean carries the bands across the land)
    const r = S.rock, H = S.height, lean = Math.tan(Math.min(85, Math.max(0, r.dip)) * Math.PI / 180) * S.world * 0.72;
    const zLo = -0.4 * H - 3 * r.wobble - lean, zHi = 1.4 * H + 3 * r.wobble + lean;
    return rockBands({ seed: (r.seed ?? S.shapes.seed) + 17, zLo, zHi, band: r.band, contrast: r.contrast, hardShare: r.hardShare, capZ: r.cap * H, capHard: r.capHard, capOn: r.on && r.capOn !== false,
      layersOn: r.on, trueBands: !!r.trueBands, hardColour: r.hardColour, softColour: r.softColour, stripeColour: r.stripeColour, capColour: r.capColour });
  }
  function lutUpload(b) {
    const h = new Float32Array(LUT_N * 4); for (let i = 0; i < LUT_N; i++) h[i * 4] = b.hard[i];
    // (half floats: the table goes up as 16-bit floats)
    G.upload(K.lutH, toHalf(h)); G.upload(K.lutC, b.colour);
    K.lutZ = [b.zLo, 1 / (b.zHi - b.zLo)];
  }
  function* stage2() {
    K.bands = bands(); lutUpload(K.bands);
    G.run(P.rockf, [K.rockf], rockU(K.n));
    yield K.n * K.n * 6;
  }
  // ---- STAGE 3: rivers, coarse to fine ----
  function* stage3() {
    const R = S.rivers, N = K.n;
    if (!R.on) { G.copy(K.base, K.s3); yield N * N; return; }
    const sizes = []; for (let s = Math.min(R.start, N); s < N; s *= 2) sizes.push(s); sizes.push(N);
    const wts = sizes.map((_, i) => Math.pow(R.ramp, i)), wsum = wts.reduce((a, b) => a + b, 0);
    let land = null, prevBase = null, prevN = 0;
    const own = [];      // textures made for this stage, freed at its end
    const mk = (n) => { const t = G.tex(n, n, 'rgba32f'); own.push(t); return t; };
    for (let l = 0; l < sizes.length; l++) {
      const n = sizes[l], cell = S.world / n, U = common(n);
      const base = n === N ? K.base : mk(n), rockf = n === N ? K.rockf : mk(n);
      if (n !== N) {
        // (with the spikes limited, a coarse size is the finished shapes averaged down, so every size is the same land;
        // otherwise the shapes worked out at that size, as always)
        if (spikesOn()) { let src = K.base; for (let m = N / 2; m >= n; m /= 2) { const dst = m === n ? base : mk(m); G.run(P.halve, [dst], { uSrc: src }); src = dst; } }
        else G.run(baseP(), [base], baseU(n));
        G.run(P.rockf, [rockf], rockU(n));
      }
      let A = mk(n), B = mk(n), FA = mk(n), FB = mk(n);
      if (l === 0) G.copy(base, A); else G.run(P.up, [A], { ...U, uLand: land, uBaseF: base, uBaseC: prevBase, uNc: prevN, uGuard: byWidth() ? 1 : 0, uEdgeWear: R.edgeWear ? 1 : 0 });
      // the hollows filled and the water counted exactly, on the processor, as this size starts (and every so often)
      const refill = () => {
        const px = G.read(A), hgt = new Float32Array(n * n), rate = new Float32Array(n * n);
        for (let i = 0; i < n * n; i++) { hgt[i] = px[i * 4] + px[i * 4 + 1]; rate[i] = px[i * 4 + 3]; }
        const fd = fillAndDrain(hgt, n, { eps: 1e-4, p: R.spread, cellArea: cell * cell, rate, sea: S.shapes.island && S.shapes.on ? 0 : null });
        for (let i = 0; i < n * n; i++) px[i * 4 + 2] = fd.W[i];
        G.upload(A, px);
        const fl = new Float32Array(n * n * 4); for (let i = 0; i < n * n; i++) { fl[i * 4] = fd.A[i]; fl[i * 4 + 1] = fd.Qs[i]; fl[i * 4 + 2] = fd.sumW[i]; fl[i * 4 + 3] = fd.smax[i]; }
        G.upload(FA, fl);
      };
      refill();
      live = { land: A, n, level: l + 1, levels: sizes.length };
      yield n * n * 40;
      // this size's share of the time, in steps short enough that the biggest river's cut moves about a cell a step
      const tau = R.time * wts[l] / wsum, Amax = Math.pow(0.25, R.m);
      const steps = Math.max(8, Math.min(3000, Math.ceil(tau * n * Amax / R.cfl))), dt = tau / steps;
      const EU = { ...U, uRock: rockf, uDt: dt, uK: 1, uM: R.m, uNexp: R.n, uG: R.deposit, uGlake: 4, uKsed: R.sedSoft, uL2: S.world * S.world, uSea: 0, uIsland: S.shapes.island && S.shapes.on ? 1 : 0, uEdgeWear: R.edgeWear ? 1 : 0 };
      const FU = { ...U, uP: R.spread, uCellArea: cell * cell };
      // (uneven wear: this size's map of how readily the rock wears, and the pass that uses it; even: the pass as it was)
      const uneven = (R.uneven || 0) > 0, wearMap = uneven ? mk(n) : null, erodeP = uneven ? P.erodeUneven : P.erode;
      if (uneven) { G.run(P.wear, [wearMap], { ...U, uSeed: (S.shapes.seed * 131 + 9) >>> 0, uUneven: R.uneven }); EU.uWear = wearMap; }
      for (let s = 0; s < steps; s++) {
        // (again every so often on the coarse sizes, where lakes still drain and move; the fine sizes only start with it)
        if (s > 0 && n <= 256 && s % R.refill === 0) { refill(); yield n * n * 40; }
        G.run(P.flow, [FB], { ...FU, uLand: A, uFlow: FA }); [FA, FB] = [FB, FA];
        G.run(erodeP, [B], { ...EU, uLand: A, uFlow: FA }); [A, B] = [B, A];
        live = { land: A, n, level: l + 1, levels: sizes.length, step: s, steps };
        yield n * n * 3;
      }
      land = A; prevBase = base; prevN = n;
    }
    G.copy(land, K.s3);
    live = null;
    for (const t of own) G.free(t);
    // WAYS UP AND WAYS THROUGH ("Way up", "Join the pieces"): a gorge the stream off the top has cut back into the rim,
    // its rubble lying as a fan below its mouth; a valley or a saddle cut through the thinnest band of cliff between two
    // stretches of ground. Found on the rivers' finished land (way.js: the valleys below are as the rivers left them),
    // then cut and laid into it; the raindrops, the weather, the crumbling and the lakes work on them like any other ground.
    K.way = null; K.ways = null;
    if (R.wayUp && S.shapes.on) { placeWay(); yield N * N * 20; }
    yield N * N;
  }
  function placeWay() {
    const R = S.rivers, N = K.n, n0 = Math.min(512, N), f = N / n0, px = G.read(K.s3), h0 = new Float32Array(n0 * n0);
    for (let j = 0; j < n0; j++) for (let i = 0; i < n0; i++) { let s = 0; for (let b = 0; b < f; b++) for (let a = 0; a < f; a++) { const k = ((j * f + b) * N + i * f + a) * 4; s += px[k] + px[k + 1]; } h0[j * n0 + i] = s / (f * f); }
    const r = pickWays({ h: h0, n: n0, world: S.world, height: S.height, sea: S.shapes.island ? (S.lakes.on ? S.lakes.sea || 0 : 0) : null, slope: R.waySlope ?? 18, wide: R.wayWide ?? 30, wallDeg: R.wayWall ?? 75,
      minHa: R.join ? (R.joinHa ?? 3) : Infinity, ups: R.wayUps ?? 2, seed: S.shapes.seed >>> 0 });
    K.ways = null;
    if (!r || !r.ways.length) return;
    K.ways = r.ways;
    // (laid at the full size, as the plan laid them at its own: px holds rock in r, loose ground in g)
    layWays(px, N, S.world, r.ways, S.shapes.seed >>> 0);
    G.upload(K.s3, px);
    K.way = { ways: r.ways.map((w) => ({ A: w.A, B: w.B, bend: w.bend, wig: w.wig, ...(w.pts ? { pts: w.pts.filter((_, i) => i % 4 === 0 || i === w.pts.length - 1).map((p) => p.map((v) => Math.round(v * 10) / 10)) } : {}), len: Math.round(w.len), lo: +w.lo.toFixed(1), hi: +w.hi.toFixed(1), deep: Math.round(w.deep), fill: Math.round(w.fill), up: w.up, second: !!w.second, ha: w.ha,
      narrowest: Math.round(2 * Math.min(...w.half)), widest: Math.round(2 * Math.max(...w.half)) })), top: r.top, pieces: r.pieces };
  }
  // ---- STAGE 4: raindrops ----
  function* stage4() {
    const R = S.rain, N = K.n;
    G.clear(K.wet);
    if (!R.on) { G.run(P.clean, [K.s4], { uLand: K.s3 }); yield N * N; return; }
    const Pn = N, own = [], mk = (n, f = 'rgba32f') => { const t = G.tex(n, n, f); own.push(t); return t; };
    let A = mk(N), B = mk(N), WA = mk(N), WB = mk(N), D0a = mk(Pn), D1a = mk(Pn), D0b = mk(Pn), D1b = mk(Pn);
    const E = mk(Pn), delta = mk(N, deltaFmt);
    G.copy(K.s3, A); G.clear(WA);
    const U = common(N), r = R.brush;
    const SU = { uInertia: R.inertia, uCap: R.capacity, uErode: R.erode, uDeposit: R.deposit, uEvap: R.evap, uLife: R.life, uMinSlope: 0.01, uGravity: 4 };
    const batches = Math.max(1, Math.round(R.drops));
    for (let b = 0; b < batches; b++) {
      G.run(P.dinit, [D0a, D1a], { ...U, uSeed: (S.shapes.seed * 977 + b * 7919 + 1) >>> 0, uP: Pn });
      for (let s = 0; s < R.life; s++) {
        G.run(P.dstep, [D0b, D1b, E], { ...U, ...SU, uD0: D0a, uD1: D1a, uLand: A, uRock: K.rockf }); [D0a, D0b] = [D0b, D0a]; [D1a, D1b] = [D1b, D1a];
        G.run(P.splat, [delta], { uE: E, uLand: A, uP: Pn, uN: N, uBrush: r }, { blend: true, points: true, count: Pn * Pn, clear: true });
        G.run(P.apply, [B, WB], { ...U, uLand: A, uDelta: delta, uWet: WA }); [A, B] = [B, A]; [WA, WB] = [WB, WA];
        live = { land: A, n: N, batch: b + 1, batches, step: s, steps: R.life };
        yield N * N * 4;
      }
    }
    // the chutes: the steep faces combed into ribs, straight down from the cap edges
    // (evenness 100%: the comb pass as it always was; under that, the uneven one)
    if (R.chutesOn && R.chuteDepth > 0) { const even = (R.chuteEven ?? 1) >= 1; G.run(even ? P.chutes : P.chutesUneven, [B], { ...U, uLand: A, uSpacing: R.chuteSpacing, uDepth: R.chuteDepth, uEven: R.chuteEven ?? 1, uSeed: (S.shapes.seed * 31 + 5) >>> 0 }); [A, B] = [B, A]; }
    G.copy(A, K.s4); G.copy(WA, K.wet);
    live = null;
    for (const t of own) G.free(t);
    yield N * N;
  }
  // ---- STAGE 5: weathering (each round: rock loosened where it is open to the weather, then a few rounds of the
  // crumbling to carry it down; then the cauliflower billows) ----
  const tan = (deg) => Math.tan(Math.min(89.5, deg) * Math.PI / 180);
  const crumbleU = (N) => { const C = S.crumble; return { ...common(N), uRock: K.rockf, uTanHard: tan(C.hard), uTanSoft: tan(C.soft), uTanScree: tan(C.scree), uRate: 0.1, uScreeDepth: 0.5, uCreep: C.creep ?? 0.02 }; };
  function* stage5() {
    const R = S.weather, N = K.n;
    if (!R.on) { G.copy(K.s4, K.s5); yield N * N; return; }
    let A = G.tex(N, N), B = G.tex(N, N);
    G.copy(K.s4, A);
    // the slots along the cracks under the cap rims (or everywhere: a stone forest), before the rounds widen them
    if (R.slotsOn && R.slots > 0) {
      // (tall and short stretches: its own program, only with slots everywhere and the control up)
      const tall = R.slotsEverywhere && (R.slotsTall || 0) > 0;
      G.run(tall ? P.slotsTall : P.slots, [B], { ...common(N), uRock: K.rockf, uLand: A, uDepth: R.slots, uReach: R.slotReach, uEverywhere: R.slotsEverywhere ? 1 : 0, uFloorH: S.height * 0.08, uGone: R.slotsGone ?? 0, uJointSize: S.rock.jointSize, uBelowH: (R.slotsBelow ?? 1) * S.height, uRockSeed: ((S.rock.seed ?? S.shapes.seed) >>> 0),
        ...(tall ? { uTallVar: R.slotsTall, uTallSize: Math.max(S.rock.jointSize, R.slotsTallSize || 500) } : {}) }); [A, B] = [B, A]; }
    const WU = { ...common(N), uRock: K.rockf, uWear: R.wearOn ? R.wear : 0, uFin: R.fin, uFrost: R.frostOn ? R.frost : 0, uFrostHigh: R.frostHigh,
      uHmin: 0, uHmax: S.height, uLower: (R.lowerOn !== false ? R.lower || 0 : 0) / Math.max(1, R.rounds) }, CU = crumbleU(N);
    if ((R.wearOn && R.wear > 0) || (R.frostOn && R.frost > 0) || R.lower > 0) for (let r = 0; r < R.rounds; r++) {
      G.run(P.weather, [B], { ...WU, uLand: A }); [A, B] = [B, A];
      for (let k = 0; k < R.settle; k++) { G.run(P.crumble, [B], { ...CU, uLand: A }); [A, B] = [B, A]; }
      live = { land: A, n: N, step: r, steps: R.rounds };
      yield N * N * (2 + R.settle);
    }
    if (R.billowOn && R.billow > 0) { G.run(P.billow, [B], { ...common(N), uRock: K.rockf, uLand: A, uAmp: R.billow, uSize: R.billowSize, uSeed: S.shapes.seed >>> 0 }); [A, B] = [B, A]; }
    G.copy(A, K.s5); G.free(A); G.free(B);
    live = null;
    yield N * N;
  }
  // ---- STAGE 6: crumble (and the fallen-rock map, the boulders picked from it, and the cliffs' undercut) ----
  function* stage6() {
    const R = S.crumble, N = K.n;
    if (!R.on || R.iters <= 0) G.copy(K.s5, K.s6);
    else {
      let A = G.tex(N, N), B = G.tex(N, N);
      G.copy(K.s5, A);
      const CU = crumbleU(N);
      for (let i = 0; i < R.iters; i++) {
        G.run(P.crumble, [B], { ...CU, uLand: A }); [A, B] = [B, A];
        live = { land: A, n: N, step: i, steps: R.iters };
        if (i % 4 === 3) yield N * N * 4;
      }
      // (lone spikes off: two passes)
      for (let k = 0; k < 2; k++) { G.run(P.despike, [B], { ...common(N), uLand: A }); [A, B] = [B, A]; }
      G.copy(A, K.s6); G.free(A); G.free(B);
    }
    // (no spikes: on the finished land, after the last stage that can make one, whether or not the crumbling ran)
    // WATER OVER THE SCREE ("Water wears the scree"): the crumbling lays its scree after the rivers and the rain are done,
    // so every apron was a smooth untouched cone. Here the raindrops run again over the finished crumbling: loose ground
    // is the softest thing on the map (a drop takes from it freely, from rock only by its hardness), so the aprons are cut
    // by rills and gullies and their fines carried out onto the floor.
    if (jointsOn()) { cutJoints(); yield N * N * 80; }
    const SW = R.on ? R.screeWear || 0 : 0;
    if (SW > 0 && S.rain.on) {
      const own = [], mk = (f = 'rgba32f') => { const t = G.tex(N, N, f); own.push(t); return t; };
      let A = mk(), B = mk(), WA = mk(), WB = mk(), D0a = mk(), D1a = mk(), D0b = mk(), D1b = mk(); const E = mk(), delta = mk(deltaFmt);
      G.copy(K.s6, A); G.clear(WA);
      const U = common(N), Rn = S.rain, life = 120, batches = Math.max(1, Math.round(SW * 8));
      const SU = { uInertia: Rn.inertia, uCap: Rn.capacity, uErode: Rn.erode, uDeposit: Rn.deposit, uEvap: Rn.evap, uLife: life, uMinSlope: 0.01, uGravity: 4 };
      for (let b = 0; b < batches; b++) {
        G.run(P.dinit, [D0a, D1a], { ...U, uSeed: (S.shapes.seed * 977 + b * 7919 + 5551) >>> 0, uP: N });
        for (let s = 0; s < life; s++) {
          G.run(P.dstep, [D0b, D1b, E], { ...U, ...SU, uD0: D0a, uD1: D1a, uLand: A, uRock: K.rockf }); [D0a, D0b] = [D0b, D0a]; [D1a, D1b] = [D1b, D1a];
          G.run(P.splat, [delta], { uE: E, uLand: A, uP: N, uN: N, uBrush: Rn.brush }, { blend: true, points: true, count: N * N, clear: true });
          G.run(P.apply, [B, WB], { ...U, uLand: A, uDelta: delta, uWet: WA }); [A, B] = [B, A]; [WA, WB] = [WB, WA];
          if (s % 6 === 5) { live = { land: A, n: N, step: b * life + s, steps: batches * life }; yield N * N * 4; }
        }
      }
      G.run(P.keepFall, [B], { uLand: A, uOld: K.s6 }); G.copy(B, K.s6);
      for (const t of own) G.free(t);
      live = null;
    }
    if (S.shapes.spikeOn) noSpikesOn(K.s6);
    G.run(P.fall, [K.fall], { ...common(N), uLand: K.s6, uRock: K.rockf });
    G.run(P.under, [K.under], { ...common(N), uLand: K.s6, uRock: K.rockf, uTanSoft: tan(R.soft), uOn: S.rock.on ? 1 : 0 });
    K.fallPx = G.read(K.fall);
    pickBoulders();
    live = null;
    yield N * N * 8;
  }
  // JOINTS CUT THE CAP ROCK, the skirt stepped into ledges, rubble at the wall's foot (see CUT and SKIRT in shaders.js):
  // after the crumbling, before the water runs over the scree. The joints need a cap rock (they cut what stands above
  // its base); a block is never narrower than about ten cells, so its parts are three cells or more and nothing the cut
  // leaves is a needle. After it the loose ground alone settles (the rock held as it was cut).
  const jointsOn = () => { const R = S.crumble; return !!(R.on && ((R.joints || 0) > 0 || (R.skirtSteps || 0) > 0 || (R.rubble || 0) > 0) && S.rock.on && S.rock.capOn !== false); };
  function cutJoints() {
    const R = S.crumble, N = K.n, cell = S.world / N, U = common(N), base = S.rock.cap * S.height, tanS = tan(R.scree), seed = S.shapes.seed >>> 0;
    let A = G.tex(N, N), B = G.tex(N, N);
    if ((R.joints || 0) > 0) {
      const W = Math.max(R.joints, 10.5 * cell), reach = Math.min(48, Math.ceil(1.5 * W / cell));
      let C1 = G.tex(N, N, 'rg32f'), C2 = G.tex(N, N, 'rg32f');
      G.run(P.coneInit, [C1], { uLand: K.s6 });
      for (let i = 0; i < reach; i++) { G.run(P.cone, [C2], { ...U, uSrc: C1, uS1: tanS, uS2: 1.6 }); [C1, C2] = [C2, C1]; }
      G.run(P.cut, [A], { ...U, uLand: K.s6, uRock: K.rockf, uCone: C1, uW: W, uTurn: (R.jointsTurn || 0) * Math.PI / 180, uBase: base, uTop: S.height, uClefts: R.clefts ?? 0, uLedges: R.wallLedges ?? 0, uThumbs: R.thumbs ?? 0, uBroken: 0.03, uTanScree: tanS, uSeed: seed });
      G.free(C1); G.free(C2);
    } else G.copy(K.s6, A);
    let S1 = G.tex(N, N, 'r32f'), S2 = G.tex(N, N, 'r32f');
    G.run(P.height, [S1], { uLand: A });
    if ((R.skirtSteps || 0) > 0) for (let i = 0; i < 14; i++) { G.run(P.smooth, [S2], { ...U, uSrc: S1 }); [S1, S2] = [S2, S1]; }
    G.run(P.skirt, [B], { ...U, uLand: A, uRock: K.rockf, uSmooth: S1, uBase: base, uStep: R.skirtSteps || 0, uRibs: R.skirtRibs ?? 1, uRubble: R.rubble || 0, uFloorZ: (S.shapes.forms ? S.shapes.formFloor ?? 0.08 : S.shapes.floor ?? 0.05) * S.height, uSeed: seed });
    const CU = { ...crumbleU(N), uTanHard: tan(89.5), uTanSoft: tan(89.5) };
    if ((R.rubble || 0) > 0) for (let i = 0; i < 14; i++) { G.run(P.crumble, [A], { ...CU, uLand: B }); [A, B] = [B, A]; }
    G.copy(B, K.s6); G.free(A); G.free(B); G.free(S1); G.free(S2);
  }
  // THE BOULDERS (where they stand; view.js draws them from a few rock shapes): on a grid of candidate spots (spacing from
// the size and density), each jittered; one stands where fallen rock
  // lies deep enough (more likely the deeper), bigger nearer the cliff above it and when it broke off harder rock, a
  // little random. Each is (x m, z m, size m, the height it fell from m, a random number for its shape).
  const hash = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 2147483647) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function pickBoulders() {
    const B = S.crumble, N = K.n, cell = S.world / N, F = K.fallPx;
    K.contact = K.contact && K.contact.length === N * N ? K.contact.fill(0) : new Float32Array(N * N);
    if (!F || !B.boulders || B.density <= 0) { K.boulders = new Float32Array(0); uploadContact(); return; }
    // (the candidate grid depends on the boulder size only, never on the density: each spot keeps its own random number and
    // stands when that number is under the density's share, so more density only ever ADDS boulders, the same ones staying;
    // the old grid spacing came from the density, and a whole-cell jump in it (66% to 67%) swapped every spot at once)
    const sp = Math.max(1, Math.round(Math.max(B.size * 0.8, cell) / cell)), keep = Math.min(1, Math.max(0.05, B.density) ** 2);
    const most = B.most || 60000, found = [];
    for (let j = 0; j < N; j += sp) for (let i = 0; i < N; i += sp) {
      if (hash(i, j, 8) >= keep) continue;
      const x = Math.min(N - 1, i + Math.floor(hash(i, j, 1) * sp)), y = Math.min(N - 1, j + Math.floor(hash(i, j, 2) * sp)), k = (y * N + x) * 4;
      const tal = F[k]; if (tal < 0.3) continue;
      // (only at a cliff's foot: a cliff above within ~40 m; the more fallen rock, the more likely)
      const above = F[k + 3]; if (above < 8) continue;
      const near = Math.min(1, Math.max(0, (above - 8) / 60)), hard = Math.min(1, Math.max(0, (F[k + 2] - 0.8) / 1.7));
      // ("Broken blocks": piled at the feet of the rock they fell from, few out on the open ground)
      if (B.blocky ? hash(i, j, 3) > Math.min(1, tal / 0.8) * (0.06 + 0.94 * near * near) : hash(i, j, 3) > Math.min(1, tal / 1.2) * (0.3 + 0.7 * near)) continue;
      // (size-sorted: the coarsest against the wall, finer out on the apron (bigAtWall, round 2); or as round 1 had them,
      // small against the wall and the biggest furthest out; harder rock breaks bigger)
      const out1 = Math.min(1, Math.max(0, 1.4 - near * 1.4));
      let size = B.size * (B.bigAtWall !== false ? 0.3 + 0.9 * near : 0.25 + 0.9 * out1) * (0.6 + 0.6 * hard) * (0.6 + 0.7 * hash(i, j, 4));
      // ("Broken blocks": a few big, many small)
      if (B.blocky) size *= 0.4 + 2.6 * hash(i, j, 10) ** 2.5;
      const bx = (x + hash(i, j, 5)) * cell - S.world / 2, bz = (y + hash(i, j, 6)) * cell - S.world / 2;
      found.push([bx, bz, size, F[k + 1], hash(i, j, 7) * 1000, hash(i, j, 9)]);
    }
    // (over the cap: thin evenly over the whole map by each boulder's own random number, never by stopping part way across)
    const cut = found.length > most ? found.map((f) => f[5]).sort((a, b) => a - b)[most - 1] : 2;
    const out = [];
    for (const [bx, bz, size, fell, shape, r] of found) {
      if (r > cut) continue;
      out.push(bx, bz, size, fell, shape);
      // (its contact shade on the ground round it)
      const rc = Math.max(0.8, (B.blocky ? 0.5 : 0.75) * size / cell), cx = (bx + S.world / 2) / cell - 0.5, cz = (bz + S.world / 2) / cell - 0.5;
      for (let jj = Math.floor(cz - rc); jj <= Math.ceil(cz + rc); jj++) for (let ii = Math.floor(cx - rc); ii <= Math.ceil(cx + rc); ii++) {
        if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
        const dd = Math.hypot(ii - cx, jj - cz) / rc; if (dd >= 1) continue;
        const q = jj * N + ii; K.contact[q] = Math.min(1, K.contact[q] + (1 - dd) * 0.7 * Math.min(1, size / cell));
      }
    }
    K.boulders = new Float32Array(out);
    uploadContact();
  }
  // (as 8-bit, so it is drawn smoothed between cells on every device, not as squares)
  function uploadContact() {
    const N = K.n;
    if (!K.contactTex || K.contactTex.w !== N) { if (K.contactTex) G.free(K.contactTex); K.contactTex = G.tex(N, N, 'rgba8', { linear: true }); }
    const b = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) b[i * 4] = Math.round(Math.min(1, K.contact[i]) * 255);
    G.upload(K.contactTex, b);
  }
  // ---- STAGE 7: lakes (and the water counted, for the green and the Rivers view) ----
  function* stage7() {
    const R = S.lakes, N = K.n, cell = S.world / N;
    const px = G.read(K.s6), hgt = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) hgt[i] = px[i * 4] + px[i * 4 + 1];
    // (the lowest ground on the map's edge: the block's sides are drawn down past it, however low a worn border goes)
    let low = Infinity; for (let i = 0; i < N; i++) low = Math.min(low, hgt[i], hgt[(N - 1) * N + i], hgt[i * N], hgt[i * N + N - 1]);
    K.edgeLow = low;
    const sea = S.shapes.island && S.shapes.on ? (R.on ? R.sea : 0) : null;
    // A WAVE-CUT STEP ("Wave-cut step", an island): the sea cuts a level step into the shore. Ground from just under the
    // waterline up to the step's height is taken down to a shelf 2.2 m under water, and the sea bed within a cell or two
    // of the land is brought up to that shelf: the land ends in a low bank, the waterline is one clean line, and a band
    // of shallow water of one depth lies along it.
    // SAND ON THE BEACHES ("Sand", an island). With beaches made by the shapes (Shapes: "Beaches"), the sea first lays
    // each one again: on the beach's arc of the coast the ground near the water goes back to the clean slope of sand the
    // shapes drew (the rivers and the rain had worn the low ground there into flats and pools), blending at the beach's
    // back and at its two ends into the land as it was. Then sand is laid on that beach and the shallows off it. Without
    // beaches made by the shapes: any low gentle shore is sand. Before the wave-cut step, which leaves the sand as it is.
    const sandOn = sea != null && R.on && !!R.sand;
    K.sandMask = null; let built = 0;
    if (sandOn) {
      const top = sea + (R.sandTop ?? 4), deep = Math.max(3 * cell, S.shapes.beachWide ?? 80), arcs = S.shapes.on && (S.shapes.beaches || 0) > 0;
      // (the sea: under its level and joined to the map's edge; how far each land cell is from it, and each sea cell from land)
      const seaM = seaOf(hgt, N, sea);
      const landM = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) landM[i] = 1 - seaM[i];
      const dLand = distanceTo(seaM, N, cell), dWater = distanceTo(landM, N, cell);
      const bwOf = new Float32Array(N * N).fill(1);
      if (arcs) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) bwOf[y * N + x] = beachWeight(S, (x + 0.5) * cell - S.world / 2, (y + 0.5) * cell - S.world / 2);
      // (the beach is the one the shapes drew (stage 1, BASE_BEACH): its waterline one clean curve and its slope of sand,
      // as they were before the rivers and the rain worked over the low ground. Within the beach's depth of that waterline
      // and a third again, and 150 m out to sea, the ground goes back to it; behind, it blends into the land as the stages
      // left it.)
      if (arcs) {
        const B0 = G.read(K.base), hb = new Float32Array(N * N), sB = new Uint8Array(N * N), lB = new Uint8Array(N * N);
        for (let i = 0; i < N * N; i++) { hb[i] = B0[i * 4]; sB[i] = hb[i] < sea ? 1 : 0; lB[i] = 1 - sB[i]; }
        const dl = distanceTo(sB, N, cell), dw = distanceTo(lB, N, cell);
        for (let i = 0; i < N * N; i++) {
          const bw = bwOf[i]; if (bw <= 0) continue;
          const d = sB[i] ? -dw[i] : dl[i]; if (d < -150 || d > deep * 2.2) continue;
          const fade = d >= 0 ? 1 - smoothstep(deep * 1.3, deep * 2.2, d) : 1 - smoothstep(100, 150, -d), h = hgt[i], to = h + (hb[i] - h) * bw * fade;
          if (Math.abs(to - h) < 1e-3) continue;
          if (to > h) px[i * 4 + 1] += to - h; else { const cut = h - to, es = Math.min(px[i * 4 + 1], cut); px[i * 4 + 1] -= es; px[i * 4] -= cut - es; }
          hgt[i] = px[i * 4] + px[i * 4 + 1]; built++;
        }
      }
      if (built) { seaM.set(seaOf(hgt, N, sea));
        for (let i = 0; i < N * N; i++) landM[i] = 1 - seaM[i];
        dLand.set(distanceTo(seaM, N, cell)); dWater.set(distanceTo(landM, N, cell)); }
      // the sand: on the beaches (or any low gentle shore) up to "Sand up to", and the shallows off it to 3 m deep
      const m = new Float32Array(N * N), reach = arcs ? deep * 1.15 : Math.max(2 * cell, deep * 1.3);
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x, h = hgt[i], bw = bwOf[i];
        if (bw < 0.5) continue;
        if (!seaM[i]) { const sl = Math.hypot(hgt[i + 1] - hgt[i - 1], hgt[i + N] - hgt[i - N]) / (2 * cell);
          if (dLand[i] <= reach) m[i] = (1 - smoothstep(0.2, 0.3, sl)) * (1 - smoothstep(top - 0.5, top + 1.5, h)) * (1 - smoothstep(reach * 0.75, reach, dLand[i])); }
        else m[i] = (1 - smoothstep(1.5, 3, sea - h)) * (1 - smoothstep(12, 30, dWater[i])); }
      // SAND ON EVERY SHALLOW SHORE ("Sand on shallow shores"; the game's maker, 2026-12-08: "There could even more more
      // sand, like anywhere it is shallow, and the steep cliffs can not have sandy beaches"). Beyond the bays, any stretch
      // of coast where the land comes down low (under "Sand up to") and gentle (under about 14°) to the water, and the sea
      // off it stays shallow (no deeper than 3 m for 20 m out from the water's edge), is sand too. And no sand anywhere,
      // bays included, within 25 m of ground steeper than "Cliffs steeper than" (35°): a cliff stays rock to the water.
      if (R.sandAll) {
        const tc = Math.tan((R.cliffDeg ?? 35) * Math.PI / 180), steep = new Uint8Array(N * N), deepM = new Uint8Array(N * N);
        for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x;
          if (!seaM[i]) { if (Math.hypot(hgt[i + 1] - hgt[i - 1], hgt[i + N] - hgt[i - N]) / (2 * cell) > tc) steep[i] = 1; } else if (sea - hgt[i] > 3) deepM[i] = 1; }
        const dSteep = distanceTo(steep, N, cell), dDeep = distanceTo(deepM, N, cell);
        K.sandRule = { cliffDeg: R.cliffDeg ?? 35, cliffReach: 15, gentleDeg: 20, shallow: 3, shallowOut: 10, reach: 40 };
        for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x;
          if (seaM[i]) continue;
          const away = smoothstep(10, 18, dSteep[i]); m[i] *= away;
          if (dLand[i] > 40 || hgt[i] > top + 1.5) continue;
          const sl = Math.hypot(hgt[i + 1] - hgt[i - 1], hgt[i + N] - hgt[i - N]) / (2 * cell);
          const k = (1 - smoothstep(0.3, 0.4, sl)) * (1 - smoothstep(top - 0.5, top + 1.5, hgt[i])) * (1 - smoothstep(30, 40, dLand[i])) * away * smoothstep(6, 14, dDeep[i] - dLand[i]);
          if (k > m[i]) m[i] = k; }
      }
      // (the shallows only off sand above the water)
      const dry = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) dry[i] = !seaM[i] && m[i] > 0.5 ? 1 : 0;
      const dBeach = distanceTo(dry, N, cell);
      for (let i = 0; i < N * N; i++) if (seaM[i]) m[i] *= 1 - smoothstep(12, 30, dBeach[i]);
      // (a soft edge: blurred once, three cells across)
      const b = new Float32Array(N * N);
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; b[i] = (4 * m[i] + m[i - 1] + m[i + 1] + m[i - N] + m[i + N]) / 8; }
      K.sandMask = b;
    }
    let stepped = 0;
    const WS = sea != null ? R.waveStep || 0 : 0;
    if (WS > 0) {
      const shelf = sea - 2.2, land = new Uint8Array(N * N), near = new Uint8Array(N * N);
      for (let i = 0; i < N * N; i++) land[i] = hgt[i] >= sea + WS ? 1 : 0;
      near.set(land);
      for (let pass = 0; pass < Math.max(1, Math.round(5 / cell)); pass++) { const src = near.slice();
        for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (!src[i] && (src[i - 1] || src[i + 1] || src[i - N] || src[i + N])) near[i] = 1; } }
      for (let i = 0; i < N * N; i++) {
        if (land[i] || (K.sandMask && K.sandMask[i] > 0.3)) continue;
        const h = hgt[i], to = h > shelf ? shelf : near[i] ? shelf - 0.02 * (shelf - h) : h;
        if (to === h) continue;
        if (to < h) { const cut = h - to, es = Math.min(px[i * 4 + 1], cut); px[i * 4 + 1] -= es; px[i * 4] -= cut - es; } else px[i * 4] += to - h;
        hgt[i] = px[i * 4] + px[i * 4 + 1]; stepped++;
      }
    }
    // THE STREAMS KEEP THE WAYS' BEDS (with the ways up and through the Rivers stage laid): down each, the rubble the
    // crumbling dropped on its floor and the steps the rain cut are worked into one even slope again, a track 14 m wide
    // never steeper than 26 degrees, as a mountain stream keeps its bed (way.js keepWay). After the beaches are laid
    // again (a way may come down onto one), before the lakes and rivers.
    let kept = 0;
    K.mends = null;
    K.keptBy = null;
    if (K.ways && S.rivers.wayUp) { K.keptBy = K.ways.map((w) => keepWay(px, N, S.world, w, { seed: S.shapes.seed >>> 0 })); kept += K.keptBy.reduce((a, b) => a + b, 0);
      // AND THE PIECES KEPT JOINED ("Join the pieces"): where the rain or the crumbling has broken a narrow neck between a
      // stretch and the biggest, a track across it worked into an even slope (way.js mendPieces); never up a cliff
      if (S.rivers.join) { K.mends = mendPieces(px, N, S.world, { sea: sea ?? 0, minHa: S.rivers.joinHa ?? 3, seed: S.shapes.seed >>> 0 }); kept += K.mends.length; }
      if (kept) for (let i = 0; i < N * N; i++) hgt[i] = px[i * 4] + px[i * 4 + 1]; }
    // SMALLER LAKES ("Biggest lake", hectares): a lake bigger than that drains through a cut in its rim down to a level
    // that leaves about that much under water (rivers.js, shrinkLakes). Off at 0, as every start but Dinosaur island.
    // (island round three: up to three times over, a little under the size, since a lake lowered once can still be over it
    // where its channel stopped short or two hollows met; a lagoon too near the sea's level to be lowered silts up instead)
    K.shrunk = null;
    if (R.on && (R.biggest || 0) > 0) for (let pass = 0; pass < 3; pass++) {
      const fd0 = fillAndDrain(hgt, N, { eps: 1e-5, p: S.rivers.spread, cellArea: cell * cell, sea });
      const r = shrinkLakes({ hgt, px, N, cell, sea, inSea: sea != null ? seaOf(hgt, N, sea) : null, depth: R.depth, maxHa: R.biggest * 0.92, fd: fd0 });
      K.shrunk = K.shrunk ? { lowered: K.shrunk.lowered + r.lowered, cells: K.shrunk.cells + r.cells, lakes: K.shrunk.lakes.concat(r.lakes) } : r;
      stepped += r.cells; if (!r.lowered) break;
    }
    const fd = fillAndDrain(hgt, N, { eps: 1e-5, p: S.rivers.spread, cellArea: cell * cell, sea });
    G.upload(K.area, fd.A);
    const lake = new Float32Array(N * N).fill(-1e6);
    // (a hollow too small for a lake is a round pit in the land: "Fill dry hollows" lays silt in it, up to that share of
    // the way to where it would spill, so it is a shallow pan. The land from here on is K.s7: stage 6's with that silt.)
    const fill = R.fillDry || 0;
    let wetCells = 0, silted = 0;
    if (R.on || fill > 0) {
      // each filled hollow (the cells under its level, joined) kept if it is deep enough somewhere and big enough
      const minCells = Math.max(4, Math.round(R.smallest * N * N)), seen = new Uint8Array(N * N), stack = new Int32Array(N * N), part = [];
      for (let s0 = 0; s0 < N * N; s0++) {
        if (seen[s0] || fd.W[s0] <= hgt[s0] + 1e-3) continue;
        let sp = 0, deepest = 0; part.length = 0; stack[sp++] = s0; seen[s0] = 1;
        while (sp) {
          const c = stack[--sp]; part.push(c); deepest = Math.max(deepest, fd.W[c] - hgt[c]);
          const x = c % N, y = (c / N) | 0;
          for (let d = 0; d < 4; d++) {
            const xx = x + (d === 0 ? 1 : d === 1 ? -1 : 0), yy = y + (d === 2 ? 1 : d === 3 ? -1 : 0);
            if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
            const q = yy * N + xx; if (seen[q] || fd.W[q] <= hgt[q] + 1e-3) continue;
            seen[q] = 1; stack[sp++] = q;
          }
        }
        if (R.on && deepest > R.depth && part.length >= minCells) for (const c of part) { lake[c] = fd.W[c]; wetCells++; }
        else if (fill > 0 && part.length < minCells) for (const c of part) { px[c * 4 + 1] += fill * (fd.W[c] - hgt[c]); silted++; }
      }
    }
    // RIVERS AS WATER ("Rivers as water"): wherever at least "Smallest river" of land drains through a cell (the lab's own
    // water count, the same that greens the floors), on land outside the lakes, a river: water over its bed, deeper and
    // wider the more land drains through (one cell across at the smallest; three when four times that; five when
    // sixteen). Each river runs on down to the sea or a lake. K.riverMask is kept for the bake whether shown or not.
    { const thr = Math.max(cell * cell * 4, (R.riverArea ?? 0.25) * 1e6), rv = new Uint8Array(N * N), lvl = new Float32Array(N * N).fill(-1e6);
      // RIVER BEDS (round two, with the rivers shown): each river in a bed cut below the land, banks standing over its
      // water, the water following the valley down (rivers.js, riverBeds); the view draws it from K.riverTex. Without
      // the rivers shown (Island cliffs), the river cells for the bake are found as round one found them.
      let RB = null;
      if (R.on && R.rivers) {
        const inSea = sea != null ? seaOf(hgt, N, sea) : null;
        RB = riverBeds({ hgt, px, N, cell, A: fd.A, W: fd.W, order: fd.order, lake, inSea, sea: sea ?? 0, thr });
        rv.set(RB.mask); lvl.set(RB.lvl); stepped += RB.cut;
      } else
      for (let i = 0; i < N * N; i++) {
        const A = fd.A[i]; if (A < thr || lake[i] > -1e5 || (sea != null && hgt[i] < sea)) continue;
        const k = Math.log2(A / thr), depth = 0.6 + 0.35 * Math.min(4, k), r = k >= 4 ? 2 : k >= 2 ? 1 : 0, x = i % N, y = (i / N) | 0, wl = hgt[i] + depth;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r + 1) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
          const q = yy * N + xx; if (lake[q] > -1e5 || (sea != null && hgt[q] < sea)) continue;
          if (q === i || wl > hgt[q] + 0.15) { rv[q] = 1; lvl[q] = Math.max(lvl[q], q === i ? wl : Math.min(wl, hgt[q] + depth)); } }
      }
      K.riverMask = rv; K.riverLvl = lvl; K.riverThr = thr; K.riverData = RB ? RB.tex : null; K.riverCut = RB ? RB.cut : 0;
      // SPRINGS ("Springs"): every stretch of ground a big animal can walk (gentler than 30 degrees, joined), of 2 hectares
      // or more, with no river, pond or lake on it or beside it, gets a spring: a small pool 1 m deep, about 12 m across,
      // where its water gathers most (a high plateau ringed by cliffs, a bench, a ridge between gorges). So nothing that can
      // walk there is cut off from a drink. K.springs keeps where they are.
      K.springs = [];
      if (R.on && R.springs) {
        const tw = Math.tan(30 * Math.PI / 180), walk = new Uint8Array(N * N), wet = new Uint8Array(N * N), comp = new Int32Array(N * N).fill(-1), st = new Int32Array(N * N), inSea = sea != null ? seaOf(hgt, N, sea) : null;
        for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x;
          // (fresh water only: the sea does not count)
          wet[i] = (lake[i] > -1e5 && !(inSea && inSea[i])) || rv[i] ? 1 : 0;
          if (!wet[i] && !(inSea && inSea[i]) && !(lake[i] > -1e5)) walk[i] = Math.hypot(hgt[i + 1] - hgt[i - 1], hgt[i + N] - hgt[i - N]) / (2 * cell) <= tw ? 1 : 0; }
        const minCells = Math.round(20000 / (cell * cell));
        for (let s0 = 0; s0 < N * N; s0++) {
          if (!walk[s0] || comp[s0] >= 0) continue;
          let sp = 0, size = 0, touches = false, best = s0; st[sp++] = s0; comp[s0] = s0;
          while (sp) { const c = st[--sp], x = c % N, y = (c / N) | 0; size++; if (fd.A[c] > fd.A[best]) best = c;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const q = yy * N + xx;
              if (wet[q]) touches = true; else if (walk[q] && comp[q] < 0) { comp[q] = s0; st[sp++] = q; } } }
          if (touches || size < minCells) continue;
          const bx = best % N, by = (best / N) | 0, lv = hgt[best] + 1, r = Math.max(1, Math.round(6 / cell));
          for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) { if (dx * dx + dy * dy > (r + 0.5) * (r + 0.5)) continue; const xx = bx + dx, yy = by + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
            const q = yy * N + xx; if (comp[q] !== s0) continue;
            // (the pool dug where the ground stands higher than its water)
            const to = Math.min(hgt[q], lv - 0.3 - 0.7 * (1 - Math.hypot(dx, dy) / (r + 0.5))); if (to < hgt[q]) { const cut = hgt[q] - to, es = Math.min(px[q * 4 + 1], cut); px[q * 4 + 1] -= es; px[q * 4] -= cut - es; hgt[q] = to; stepped++; }
            lake[q] = lv; }
          K.springs.push((bx + 0.5) * cell - S.world / 2, (by + 0.5) * cell - S.world / 2);
        }
        // AND NOWHERE FAR FROM A DRINK (island round three): a stretch with water at one end may still be a long walk
        // from it at the other (a high top joined to the ground below by its way up, its own ponds lowered to the
        // lakes' size). Wherever the walk to fresh water is longer than "Farthest from water", a spring where the water
        // gathers most within 150 m of the farthest place (on foot, and clear of the sea), again until none is that far (ten
        // at most).
        // (the cells sorted and the walk worked out as the land file does it, landfile.js, so the bake agrees)
        const far = R.springFar || 0, CL = far > 0 ? classify({ H: hgt, lake, river: rv, riverLvl: lvl, sand: K.sandMask, n: N, cell, sea }) : null;
        for (let k = 0; far > 0 && k < 10; k++) {
          const kind = CL.kind, walkF = CL.walk, D = drinkDistance(kind, walkF, N, cell);
          let fc = -1; for (let i = 0; i < N * N; i++) if (walkF[i] && D[i] < Infinity && D[i] > far && (fc < 0 || D[i] > D[fc])) fc = i;
          if (fc < 0) break;
          // (the place reached on foot from the farthest one within 150 m, never across a cliff onto other ground)
          const fx = fc % N, fy = (fc / N) | 0, rr = Math.round(150 / cell), seenF = new Map([[fc, 1]]), qf = [fc]; let best = fc;
          for (let h0 = 0; h0 < qf.length; h0++) { const c = qf[h0], x = c % N, y = (c / N) | 0; if (fd.A[c] > fd.A[best] && (sea == null || hgt[c] > sea + 2.5)) best = c;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 2 || yy < 2 || xx >= N - 2 || yy >= N - 2 || (xx - fx) ** 2 + (yy - fy) ** 2 > rr * rr) continue;
              const q = yy * N + xx; if (walkF[q] && kind[q] !== 5 && !seenF.has(q)) { seenF.set(q, 1); qf.push(q); } } }
          const bx = best % N, by = (best / N) | 0, lv = hgt[best] + 1, r = Math.max(1, Math.round(6 / cell));
          for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) { if (dx * dx + dy * dy > (r + 0.5) * (r + 0.5)) continue; const xx = bx + dx, yy = by + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
            const q = yy * N + xx; if (!walkF[q] || kind[q] === 5) continue;
            const to = Math.min(hgt[q], lv - 0.3 - 0.7 * (1 - Math.hypot(dx, dy) / (r + 0.5))); if (to < hgt[q]) { const cut = hgt[q] - to, es = Math.min(px[q * 4 + 1], cut); px[q * 4 + 1] -= es; px[q * 4] -= cut - es; hgt[q] = to; stepped++; }
            lake[q] = lv; walkF[q] = 0; kind[q] = 6; }
          K.springs.push((bx + 0.5) * cell - S.world / 2, (by + 0.5) * cell - S.world / 2);
        }
      }
      K.lakeLvl = Float32Array.from(lake);
    }
    // (and once more when the lakes, the river beds and the springs are in: where one of them has broken a neck again,
    // a track of a few metres at most, kept off the ponds, the lakes and the streams)
    if (K.ways && S.rivers.wayUp && S.rivers.join) {
      const wet = new Uint8Array(N * N); if (K.lakeLvl) for (let i = 0; i < N * N; i++) wet[i] = K.lakeLvl[i] > -1e5 || (K.riverMask && K.riverMask[i]) ? 1 : 0;
      const late = mendPieces(px, N, S.world, { sea: sea ?? 0, minHa: S.rivers.joinHa ?? 3, seed: (S.shapes.seed >>> 0) + 1, block: wet, maxCut: 4, rounds: 2 });
      if (late.length) { K.mends = (K.mends || []).concat(late.map((m) => ({ ...m, late: true }))); kept += late.length; for (let i = 0; i < N * N; i++) hgt[i] = px[i * 4] + px[i * 4 + 1]; }
    }
    if (silted || stepped || built || kept) G.upload(K.s7, px); else G.copy(K.s6, K.s7);
    // (the finished heights kept: the rough-rock mesh on steep faces is cut from them, and bushes take root on them)
    { const h7 = K.hgt7 && K.hgt7.length === N * N ? K.hgt7 : new Float32Array(N * N); for (let i = 0; i < N * N; i++) h7[i] = px[i * 4] + px[i * 4 + 1]; K.hgt7 = h7; K.hgt7v = (K.hgt7v || 0) + 1; }
    K.silted = silted;
    G.upload(K.lake, lake);
    // (the water and sand painted on the ground: red the sand, green the rivers, each soft at its edge; a river is painted
    // over its bed as running water, never raised as a flat sheet, so it follows the ground down the slopes)
    K.riverOn = !!(R.on && R.rivers && K.riverMask);
    if (K.sandMask || K.riverOn) { if (!K.sandTex || K.sandTex.w !== N) { if (K.sandTex) G.free(K.sandTex); K.sandTex = G.tex(N, N, 'rgba8', { linear: true }); }
      const sb = new Uint8Array(N * N * 4), rv = K.riverMask;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x;
        if (K.sandMask) sb[i * 4] = Math.round(Math.min(1, K.sandMask[i]) * 255);
        if (K.riverOn) { let r = rv[i] ? 1 : 0; if (!r && x > 0 && y > 0 && x < N - 1 && y < N - 1) r = 0.35 * Math.max(rv[i - 1], rv[i + 1], rv[i - N], rv[i + N]); sb[i * 4 + 1] = Math.round(r * 255); } }
      G.upload(K.sandTex, sb); }
    // (the rivers' water for the view: its surface, which way it flows, how steeply; rivers.js)
    if (K.riverOn && K.riverData) { if (!K.riverTex || K.riverTex.w !== N) { if (K.riverTex) G.free(K.riverTex); K.riverTex = G.tex(N, N, 'rgba32f'); } G.upload(K.riverTex, K.riverData); }
    K.lakeShare = wetCells / (N * N);
    yield N * N * 30;
  }
  // ---- STAGE 8: colour ----
  function colourU(land, before) {
    const C = S.colour, N = K.n;
    return { ...common(N), uLand: land, uRock: K.rockf, uLutC: K.lutC, uArea: before ? K.zero : K.area, uWet: before ? K.zero : K.wet, uLake: before ? K.low : K.lake,
      uOn: C.on ? 1 : 0, uGreen: C.green, uScreeAmt: C.screeAmt, uFlatPale: C.flatPale, uNoise: C.noise, uWetLo: C.wetLo, uCellArea: (S.world / N) ** 2, uAreaOn: before ? 0 : 1, uDrops: S.rain.on ? S.rain.drops : 1, uFloorDark: C.floorDark, uSiltGreen: C.siltGreen, uClump: C.clump, uTopGreen: C.topGreen, uHlo: 0, uHhi: S.height, uBench: C.bench || 0, uCapOnly: C.capOnly !== false ? 1 : 0, uCapZ: C.paleAt > 0 ? C.paleAt * S.height : S.rock.on && S.rock.capOn !== false ? S.rock.cap * S.height : 0,
      cScree: hex3(C.scree), cSoil: hex3(C.soil), cCap: hex3(S.rock.capColour), cGrass: hex3(C.grass), cPlain: hex3(C.plain), uSeed: S.shapes.seed >>> 0, uVary: K.vary, uVaryK: K.varyK };
  }
  // (the rock's tone and variance, rocklook.js: its noise, the same as the Dino Lab's for the same seed, made only when it is asked for)
  function rockVary() {
    const tone = S.rock.tone ?? 1, vary = S.rock.vary ?? 0, on = S.rock.on && (tone < 1 || vary > 0), key = S.shapes.seed + ',' + S.world;
    if (on && K.varyOf !== key) { const m = noiseMap(S.shapes.seed, S.world, 256); G.upload(K.vary, m.data); K.varyOf = key; }
    K.varyK = [tone, vary, 1 / (S.world * 1.6), on ? 1 : 0];
  }
  function* stage8() {
    rockVary();
    // (the rock colours are stage-8 controls, but their table is made in stage 2: made again here from the same settings,
    // so a colour change shows at once instead of waiting for something to re-run stage 2)
    K.bands = bands(); lutUpload(K.bands);
    const sandy = !!(K.sandMask && K.sandTex);
    G.run(sandy ? P.colourSand : P.colour, [K.alb], sandy ? { ...colourU(K.s7, false), uSand: K.sandTex, cSand: hex3(S.colour.sand || '#d8c49c') } : colourU(K.s7, false));
    K.vegPx = G.read(K.alb);
    pickTrees();
    yield K.n * K.n * 12;
  }
  // THE TREES: where things grow (the colour's fourth number), on a grid of candidate spots (spacing from the size and
  // density), each jittered; one stands the more likely the more grows there. Each is (x m, z m, height m, a random
  // number: its kind and its looks).
  function pickTrees() {
    const T = S.colour, N = K.n, cell = S.world / N, V = K.vegPx;
    if (!V || !T.trees || T.treeDensity <= 0) { K.trees = new Float32Array(0); K.coverOn = false; return; }
    const sp = Math.max(1, Math.round(Math.max(T.treeSize * 0.45, cell) / cell / Math.max(0.05, T.treeDensity))), most = T.treesMost || 90000, out = [];
    // THE REAL TREES (the Flora Library's kinds, "Real trees"): each tree its kind by where it stands, never one kind
    // evenly: every kind grows in its own patches; palms low by the sea on gentle ground, horsetails on wet flats by the
    // water, ferns and bracken on the steep rock, cycads and tree ferns on slopes, the big trees thinning out on cliffs.
    const kinds = T.flora ? String(T.floraKinds || '').split(',').filter(Boolean).slice(0, 16) : [], seaL = S.shapes.island && S.shapes.on ? (S.lakes.sea || 0) : -1e9, HH = K.hgt7 && K.hgt7.length === N * N ? K.hgt7 : null;
    const WT = { juniper: 4, oak: 4, beech: 4, poplar: 2, birch: 2, aspen: 2, spruce: 3, scotsPine: 3, ponderosa: 3, palm: 1, treeFern: 1.2, cycad: 0.7, horsetail: 0.3, groundFern: 0.6, bracken: 0.6, hazel: 1 };
    const floraAt = (i, j, x, y, patch = 0) => {
      const c = Math.max(1, Math.min(N - 2, y)) * N + Math.max(1, Math.min(N - 2, x)), h = HH ? HH[c] : 0, slope = HH ? Math.hypot(HH[c + 1] - HH[c - 1], HH[c + N] - HH[c - N]) / (2 * cell) : 0, low = h - seaL;
      let tot = 0; const w = kinds.map((id, k) => { const drift = hash(Math.floor(x * cell / 130), Math.floor(y * cell / 130), 40 + k); let v = (WT[id] ?? 1) * (0.35 + 1.6 * drift * drift);
        if (id === 'palm') v *= low < 28 && slope < 0.5 ? 7 : 0.04; else if (id === 'horsetail') v *= low < 9 && slope < 0.25 ? 12 : 0.02;
        else if (id === 'groundFern' || id === 'bracken') v *= slope > 0.7 ? 6 : 0.5; else if (id === 'cycad' || id === 'treeFern') v *= slope > 0.5 ? 2.5 : 1;
        else v *= patch ? (slope > 2.4 ? 0.5 : 1.3) : slope > 1.4 ? 0.08 : slope > 0.8 ? 0.45 : 1;
        if (patch && (id === 'groundFern' || id === 'bracken')) v *= 0.3;
        // ("Clinging plants": palms, horsetails, cycads and tree ferns stand upright, so only on ground they could stand
        // on; steep rock carries the kinds that cling: the bushy broadleaf (hazel, and the big trees small, as bush), ferns)
        if (T.clingers) { if (id === 'palm' || id === 'horsetail') { if (slope > 0.5) v = 0; } else if (id === 'cycad' || id === 'treeFern') { if (slope > 0.9) v = 0; } else if (id === 'hazel') v *= slope > 0.7 ? 5 : 0.25; }
        tot += v; return v; });
      let r = hash(i, j, 41) * tot, k = 0; for (; k < w.length - 1; k++) { r -= w[k]; if (r < 0) break; }
      const hh = FLORA_HEIGHT[kinds[k]] || [2, 5];
      return [(hh[0] + (hh[1] - hh[0]) * hash(i, j, 42) ** 1.5) * (patch ? patch : slope > 1.2 ? 0.7 : 1), k + 16 * Math.floor(hash(i, j, 17) * 60) + hash(i, j, 43)];
    };
    // SCRUB ON THE FLATS ("Scrub", Colour, with real trees: "Buttes in colour"): a desert's plants, not a forest's. Every
    // gentle place may hold one, a few everywhere and many where things grow (the colour's fourth number: the washes,
    // the feet of the skirts, the low ground); fewer on the skirts, none on the walls. Junipers where it is wettest,
    // sage everywhere, dry grass tufts on the bare ground between. 0: as before.
    const SC = kinds.length && HH ? T.scrub || 0 : 0;
    // (pines among the scrub, EROSION 7: like the junipers where it is wettest, fewer; a start without pines as before)
    const desertAt = (i, j, x, y, v, slope) => {
      const w = kinds.map((id) => id === 'juniper' ? 0.3 + 3.5 * v * v : id === 'ponderosa' || id === 'scotsPine' ? 0.1 + 2.2 * v * v : id === 'sagebrush' ? 2.2 + slope : id === 'tuftDry' || id === 'tuftShort' ? 1.6 * (1 - v) + 0.3 : 1);
      let r = hash(i, j, 41) * w.reduce((a, b) => a + b, 0), k = 0; for (; k < w.length - 1; k++) { r -= w[k]; if (r < 0) break; }
      const hh = FLORA_HEIGHT[kinds[k]] || [2, 5];
      return [(hh[0] + (hh[1] - hh[0]) * hash(i, j, 42) ** 1.5) * (kinds[k] === 'juniper' ? 0.55 + 0.45 * v : 1), k + 16 * Math.floor(hash(i, j, 17) * 60) + hash(i, j, 43)];
    };
    // PLANTS IN PATCHES ("Plants in patches", Colour, with real trees; EROSION 7). The game's maker: plants "should be
    // placed with some kind of noise or something so they are in patches reaching up from the forest. Having random dots
    // looks bad. Although steeper should have a big effect." So where a plant may stand is said by a patchy field (a noise
    // of three sizes, about 220, 80 and 30 m, raised where things grow), and a plant stands only where the field clears a
    // bar that climbs with the slope: on the flats most of the ground lies in a patch, on a slope a third, on steep ground
    // only tongues of the thickest; inside a patch the plants stand closer, at its ragged edge fewer. 0: as before.
    const FP = kinds.length && HH ? Math.min(1, T.floraPatch || 0) : 0;
    const pn = (x, y, s) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      return (hash(ix, iy, s) * (1 - ux) + hash(ix + 1, iy, s) * ux) * (1 - uy) + (hash(ix, iy + 1, s) * (1 - ux) + hash(ix + 1, iy + 1, s) * ux) * uy; };
    const slopeOf = (x, y) => { const c = Math.max(1, Math.min(N - 2, y)) * N + Math.max(1, Math.min(N - 2, x)); return Math.hypot(HH[c + 1] - HH[c - 1], HH[c + N] - HH[c - N]) / (2 * cell); };
    const patchAt = (x, y, veg, slope) => {
      const wx = x * cell, wz = y * cell, f = 0.5 * pn(wx / 220, wz / 220, 61) + 0.32 * pn(wx / 80, wz / 80, 62) + 0.18 * pn(wx / 30, wz / 30, 63);
      const inside = f + 0.35 * Math.min(1, veg * 1.8) - (0.5 + 0.3 * Math.min(1, Math.max(0, (slope - 0.12) / 0.6)));
      const k = Math.min(1, Math.max(0, (inside + 0.06) / 0.12));
      return 1 - FP + FP * k * k * (3 - 2 * k) * 1.7;
    };
    // (with rivers as water: no tree in a river or within about 8 m of it, so the rivers show as lanes through the forest)
    let RB = null;
    if (S.lakes.on && S.lakes.rivers && K.riverMask && K.riverMask.length === N * N) { const r = Math.max(1, Math.round(8 / cell)); RB = new Uint8Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (K.riverMask[y * N + x]) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < N && yy < N && dx * dx + dy * dy <= r * r + 1) RB[yy * N + xx] = 1; } }
    for (let j = 0; j < N; j += sp) for (let i = 0; i < N; i += sp) {
      const x = Math.min(N - 1, i + Math.floor(hash(i, j, 11) * sp)), y = Math.min(N - 1, j + Math.floor(hash(i, j, 12) * sp));
      if (SC > 0) {
        const c = Math.max(1, Math.min(N - 2, y)) * N + Math.max(1, Math.min(N - 2, x)), slope = Math.hypot(HH[c + 1] - HH[c - 1], HH[c + N] - HH[c - N]) / (2 * cell);
        if (slope > 0.75) continue;
        const veg = V[(y * N + x) * 4 + 3] / 255, chance = SC * (0.1 + 0.9 * Math.min(1, veg * 1.8)) * (slope < 0.25 ? 1 : 1 - (slope - 0.25) / 0.5 * 0.85) * (FP ? patchAt(x, y, veg, slope) : 1);
        if (hash(i, j, 13) > chance) continue;
        const [sz, kd] = desertAt(i, j, x, y, Math.min(1, veg * 1.8), slope);
        out.push((x + hash(i, j, 14)) * cell - S.world / 2, (y + hash(i, j, 15)) * cell - S.world / 2, sz, kd);
        if (out.length >= most * 4) break;
        continue;
      }
      const v = V[(y * N + x) * 4 + 3] / 255; if (v < 0.08) continue;
      if (hash(i, j, 13) > v * 1.6 * (FP ? patchAt(x, y, v, slopeOf(x, y)) : 1)) continue;
      if (kinds.length && HH && HH[y * N + x] < seaL + 1.2) continue;          // (nothing stands in the sea)
      if ((K.sandMask && K.sandMask.length === N * N && K.sandMask[y * N + x] > 0.4) || (RB && RB[y * N + x])) continue;   // (nor on the sand, nor in a river or on its banks)
      if (kinds.length) { const [sz, kd] = floraAt(i, j, x, y); out.push((x + hash(i, j, 14)) * cell - S.world / 2, (y + hash(i, j, 15)) * cell - S.world / 2, sz, kd); }
      else out.push((x + hash(i, j, 14)) * cell - S.world / 2, (y + hash(i, j, 15)) * cell - S.world / 2, T.treeSize * (0.45 + 0.8 * hash(i, j, 16)), hash(i, j, 17) * 1000);
      if (out.length >= most * 4) break;
    }
    // (plants on the rock: bushes and small trees rooted on steep faces, where the rough rock has ledges and clefts; more
    // of them low on a face and where the ground above is green)
    const RP = T.rockPlants || 0, H7 = K.hgt7;
    if (RP > 0 && H7 && H7.length === N * N && kinds.length) {
      // FOREST THAT CLIMBS THE STEEP GROUND IN PATCHES (real trees). Where trees stand is said by a patchy field, not
      // cell by cell: a noise of three sizes laid over each other, raised near ground a person could walk (the forest at
      // a cliff's foot and on its top), so tongues of closed forest reach up from below and down from above; a tree
      // stands only where the field is over a bar that climbs steeply with the slope (walkable: nearly everywhere; about
      // 60 degrees: half the face; 75: a fifth, more near the forest; sheer: seams). Inside a patch the crowns touch; at its ragged
      // edge the trees are fewer and smaller. No lone dots.
      const q = 4, M = Math.ceil(N / q), walk = new Float32Array(M * M), tmp = new Float32Array(M * M), slopeAt = (c) => Math.hypot(H7[c + 1] - H7[c - 1], H7[c + N] - H7[c - N]) / (2 * cell);
      for (let J = 0; J < M; J++) for (let I = 0; I < M; I++) { const c = Math.max(1, Math.min(N - 2, J * q + 2)) * N + Math.max(1, Math.min(N - 2, I * q + 2)); walk[J * M + I] = slopeAt(c) < 0.75 && H7[c] > seaL + 1.2 ? 1 : 0; }
      const rad = Math.max(1, Math.round(75 / (cell * q)));
      for (let pass = 0; pass < 2; pass++) {          // (a soft blur, twice across and down)
        for (let J = 0; J < M; J++) for (let I = 0; I < M; I++) { let s = 0, n = 0; for (let k = -rad; k <= rad; k++) { const x = I + k; if (x >= 0 && x < M) { s += walk[J * M + x]; n++; } } tmp[J * M + I] = s / n; }
        for (let J = 0; J < M; J++) for (let I = 0; I < M; I++) { let s = 0, n = 0; for (let k = -rad; k <= rad; k++) { const y = J + k; if (y >= 0 && y < M) { s += tmp[y * M + I]; n++; } } walk[J * M + I] = s / n; }
      }
      const vn = (x, y, s) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
        return (hash(ix, iy, s) * (1 - ux) + hash(ix + 1, iy, s) * ux) * (1 - uy) + (hash(ix, iy + 1, s) * (1 - ux) + hash(ix + 1, iy + 1, s) * ux) * uy; };
      const field = (wx, wz) => 0.5 * vn(wx / 260, wz / 260, 51) + 0.3 * vn(wx / 95, wz / 95, 52) + 0.2 * vn(wx / 38, wz / 38, 53);
      // ("Wider patches": the bar a patch must clear is lower on every slope but the sheerest, so each tongue of forest is
      // two to three times as wide and neighbours nearly meet, with narrow bare ribs between; 0: the bars as they were)
      const PW = T.patchWide || 0, barOf = (s) => { const old = s < 1.73 ? 0.3 + (s - 0.7) / 1.03 * 0.2 : s < 3.7 ? 0.5 + (s - 1.73) / 1.97 * 0.2 : 0.86;
        return PW > 0 ? old + PW * ((s < 1.73 ? 0.12 + (s - 0.7) / 1.03 * 0.16 : s < 3.7 ? 0.28 + (s - 1.73) / 1.97 * 0.22 : s < 5.7 ? 0.5 + (s - 3.7) / 2 * 0.28 : 0.82) - old) : old; };
      const insideAt = (x, y, s) => field(x * cell, y * cell) + 0.7 * RP * walk[Math.min(M - 1, (y / q) | 0) * M + Math.min(M - 1, (x / q) | 0)] - barOf(s);
      // THE COVER MAP ("Green under the patches"): how far inside a patch each place on the steep ground is, kept as a
      // picture the land's own shader reads: under and round every patch the rock itself is drawn green (moss, fern and
      // bush), fading at the patch's ragged edge, so no bare rock shows between the crowns. Walkable ground counts as
      // covered (it is forest), the sea as bare.
      if ((T.mossUnder || 0) > 0) {
        const q2 = N > 512 ? 2 : 1, M2 = Math.ceil(N / q2), cv = new Uint8Array(M2 * M2 * 4);
        for (let J = 0; J < M2; J++) for (let I = 0; I < M2; I++) { const x = Math.max(1, Math.min(N - 2, I * q2 + (q2 >> 1))), y = Math.max(1, Math.min(N - 2, J * q2 + (q2 >> 1))), c = y * N + x, s = slopeAt(c);
          cv[(J * M2 + I) * 4] = H7[c] < seaL + 1.5 ? 0 : s < 0.7 ? 255 : Math.round(255 * Math.min(1, Math.max(0, insideAt(x, y, s) / 0.09 * 0.5 + 0.5))); }
        if (!K.cover || K.cover.w !== M2) { if (K.cover) G.free(K.cover); K.cover = G.tex(M2, M2, 'rgba8', { linear: true }); }
        G.upload(K.cover, cv); K.coverOn = true;
      } else K.coverOn = false;
      const sq = Math.max(1, Math.round(4.5 / cell));
      for (let j = sq; j < N - sq && out.length < most * 4; j += sq) for (let i = sq; i < N - sq; i += sq) {
        const x = i + Math.floor(hash(i, j, 32) * sq), y = j + Math.floor(hash(i, j, 33) * sq), c = y * N + x, s = slopeAt(c);
        if (s < 0.7 || H7[c] < seaL + 1.5 || (RB && RB[c])) continue;
        const inside = insideAt(x, y, s);
        if (inside <= 0) continue;
        const edge = Math.min(1, inside / 0.09); if (hash(i, j, 39) > 0.3 + 0.7 * edge) continue;
        const [sz, kd] = floraAt(i + 7, j + 3, x, y, (0.42 + 0.3 * edge) * (s > 2.5 ? 0.7 : 1));
        out.push((x + hash(i, j, 34)) * cell - S.world / 2, (y + hash(i, j, 35)) * cell - S.world / 2, sz, kd);
      }
    } else if (RP > 0 && H7 && H7.length === N * N) {
      // (with the lab's own cones and blobs: bushes scattered on the steep ground, as before)
      const sq = Math.max(1, Math.round(5 / cell)), keep = 0.12 + 0.5 * RP;
      for (let j = sq; j < N - sq && out.length < most * 4; j += sq) for (let i = sq; i < N - sq; i += sq) {
        if (hash(i, j, 31) > keep) continue;
        const x = i + Math.floor(hash(i, j, 32) * sq), y = j + Math.floor(hash(i, j, 33) * sq), c = y * N + x;
        const gx = (H7[c + 1] - H7[c - 1]) / (2 * cell), gz = (H7[c + N] - H7[c - N]) / (2 * cell), slope = Math.hypot(gx, gz);
        if (slope < 0.7 || (slope > 3.7 && hash(i, j, 38) > 0.34) || (S.shapes.island && H7[c] < (S.lakes.sea || 0) + 4)) continue;
        out.push((x + hash(i, j, 34)) * cell - S.world / 2, (y + hash(i, j, 35)) * cell - S.world / 2, (2.5 + 4.5 * hash(i, j, 36) ** 2) * (0.7 + 0.6 * RP), hash(i, j, 37) * 1000);
      }
    }
    if (!(RP > 0 && H7 && H7.length === N * N && kinds.length)) K.coverOn = false;
    K.trees = new Float32Array(out);
  }
  // ---- STAGE 9: light ----
  function lightU(land, before) {
    const V = S.view, az = V.sunAz * Math.PI / 180, el = V.sunEl * Math.PI / 180;
    return { ...common(K.n), uLand: land, uLake: before ? K.low : K.lake, uSun: [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], uExag: V.exag, uAoRadius: S.world * 0.03, uVary: K.vary, uVaryK: K.varyK };
  }
  function* stage9() {
    G.run(P.light, [K.nrm, K.lgt], lightU(K.s7, false));
    yield K.n * K.n * 40;
  }
  const RUN = [null, stage1, stage2, stage3, stage4, stage5, stage6, stage7, stage8, stage9];

  function* all(from) {
    for (let s = from; s <= 9; s++) {
      stage = s; t0 = performance.now();
      yield* RUN[s]();
      // (the card works behind the page's back: wait for it at each stage's end, so each stage's time is its own)
      G.finish();
      times[s] = performance.now() - t0;
    }
    stage = 0;
  }
  return {
    P, K, times,
    get stage() { return stage; },
    get running() { return !!it; },
    get version() { return version; },
    start(settings, from = 1, { bench = false } = {}) {
      S = settings;
      if (K.n !== S.res) { alloc(S.res); from = 1; }
      // (the land before the erosion stages: its own colour and light, worked out again when wanted)
      freeBefore();
      for (let s = from; s <= 9; s++) delete times[s];
      it = all(from); live = null; version++;
    },
    pump(budget) {
      if (!it) return false;
      let used = 0; version++;
      while (used < budget) {
        const r = it.next();
        if (r.done) { it = null; live = null; return false; }
        used += r.value || 0;
      }
      return true;
    },
    stop() { it = null; live = null; version++; },
    out() {
      if (live) return { land: live.land, n: live.n, baked: false, live };
      return { sand: K.sandMask || K.riverOn ? K.sandTex : null, sandOn: !!K.sandMask, riverOn: !!K.riverOn, river: K.riverOn && K.riverData ? K.riverTex : null, riverData: K.riverOn ? K.riverData : null, sea: S && S.shapes.island && S.shapes.on ? S.lakes.sea || 0 : null, hgt: K.hgt7, hgtV: K.hgt7v, land: K.s7, n: K.n, lake: K.lake, area: K.area, wet: K.wet, alb: K.alb, nrm: K.nrm, lgt: K.lgt, fall: K.fall, boulders: K.boulders, trees: K.trees, cover: K.coverOn ? K.cover : null, contact: K.contactTex, edgeLow: K.edgeLow, baked: true };
    },
    // the land as stage 1 left it, with its own colour and light (the before of the before/after)
    before() {
      if (!K.base || !S) return null;
      if (!K.before) {
        const n = K.n;
        K.before = { alb: G.tex(n, n, 'rgba8', { linear: true }), nrm: G.tex(n, n, 'rgba8', { linear: true }), lgt: G.tex(n, n, 'rgba8', { linear: true }) };
        G.run(P.colour, [K.before.alb], colourU(K.base, true));
        G.run(P.light, [K.before.nrm, K.before.lgt], lightU(K.base, true));
      }
      return { land: K.base, n: K.n, lake: K.low, area: K.zero, wet: K.zero, ...K.before, baked: true };
    },
    read(name) { return G.read(K[name]); },
    // (the ways up and through stage 3 laid, or null: see way.js)
    way() { return K.way && { ...K.way, mends: K.mends, keptBy: K.keptBy }; },
    boulders(settings) { if (settings) S = settings; pickBoulders(); version++; return K.boulders; },
    trees(settings) { if (settings) S = settings; pickTrees(); version++; return K.trees; },
    // WHAT LATER PASSES CAN READ (kept after a run; the round-two arches, caves and lips are to start from these):
    //   bands      the rock layers: { zLo, zHi, hard[LUT_N] (hardness by height), colour[LUT_N*4], bands: [{ z0, z1, hd, col }] }
    //   textures   land (rock m, loose ground m, of which fallen rock m, the height the fallen rock broke off at m),
    //              rockf (band wobble m added to a height before the table is read, crack factor 0..1 times the
    //              hardness, -, -), area (drainage m², the flow), wet (raindrop water that passed), lake (water level m,
    //              or -1e6), under (see UNDERCUT in shaders.js), fall (THE FALLEN-ROCK MAP: fallen rock m, the height it
    //              broke off at m, that rock's hardness, how far the ground rises within ~6 cells m)
    //   boulders   Float32Array, 5 numbers a boulder: x m, z m, size m, the height it broke off at m, a random number
    //   hardness at a cell (i, j) and height z: bands.hard[floor((z + rockf.r - zLo) / (zHi - zLo) * LUT_N)] * rockf.g
    data() {
      return { n: K.n, world: S && S.world, height: S && S.height, bands: K.bands,
        textures: { land: K.s7, rockf: K.rockf, area: K.area, wet: K.wet, lake: K.lake, under: K.under, fall: K.fall }, boulders: K.boulders };
    },
  };
}

// THE SEA: the cells under its level joined to the map's edge (a hollow under sea level inland is not the sea)
function seaOf(h, N, sea) {
  const m = new Uint8Array(N * N), st = new Int32Array(N * N); let sp = 0;
  for (let i = 0; i < N; i++) for (const c of [i, (N - 1) * N + i, i * N, i * N + N - 1]) if (!m[c] && h[c] < sea) { m[c] = 1; st[sp++] = c; }
  while (sp) { const c = st[--sp], x = c % N, y = (c / N) | 0;
    if (x > 0 && !m[c - 1] && h[c - 1] < sea) { m[c - 1] = 1; st[sp++] = c - 1; } if (x < N - 1 && !m[c + 1] && h[c + 1] < sea) { m[c + 1] = 1; st[sp++] = c + 1; }
    if (y > 0 && !m[c - N] && h[c - N] < sea) { m[c - N] = 1; st[sp++] = c - N; } if (y < N - 1 && !m[c + N] && h[c + N] < sea) { m[c + N] = 1; st[sp++] = c + N; } }
  return m;
}
// THE BEACHES' ARCS (BASE_BEACH in shaders.js, the same numbers): how much a point (x, z metres from the middle) lies
// on one of the island's beaches, 0..1. hash1 is the shaders' own hash, to the bit.
const pcg1 = (x, y) => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; y = (Math.imul(y, 1664525) + 1013904223) >>> 0;
  x = (x + Math.imul(y, 1664525)) >>> 0; y = (y + Math.imul(x, 1664525)) >>> 0; x = (x ^ (x >>> 16)) >>> 0; y = (y ^ (y >>> 16)) >>> 0;
  x = (x + Math.imul(y, 1664525)) >>> 0; y = (y + Math.imul(x, 1664525)) >>> 0; return (x ^ (x >>> 16)) >>> 0; };
export const hash1 = (px, py, s) => pcg1((px ^ Math.imul(s, 0x9E3779B9)) >>> 0, (py ^ ((Math.imul(s, 0x85EBCA6B) + 0x6A09E667) >>> 0)) >>> 0) / 4294967295;
export function beachWeight(S, x, z) {
  const seed = S.shapes.seed >>> 0, ang = Math.atan2(z, x); let bw = 0;
  for (let k = 0; k < Math.min(3, S.shapes.beaches || 0); k++) {
    const a = 6.2831853 * (hash1(0, 11, (seed + 701) >>> 0) + k / Math.min(3, S.shapes.beaches) + 0.12 * (hash1(k, 11, (seed + 701) >>> 0) - 0.5)), hw = (S.shapes.beachLong ?? 0.12) * Math.PI * (0.8 + 0.4 * hash1(k, 12, (seed + 702) >>> 0));
    const d = Math.abs(((ang - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);
    bw = Math.max(bw, 1 - smoothstep(hw * 0.55, hw, d));
  }
  return bw;
}
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 32-bit floats to 16-bit (for the half-float band table)
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export function toHalf(a) {
  const out = new Uint16Array(a.length);
  for (let i = 0; i < a.length; i++) {
    f32[0] = a[i]; const x = u32[0], s = (x >>> 16) & 0x8000; let e = ((x >>> 23) & 0xff) - 127 + 15, m = x & 0x7fffff;
    if (e <= 0) out[i] = s; else if (e >= 31) out[i] = s | 0x7c00; else out[i] = s | (e << 10) | (m >>> 13);
  }
  return out;
}
