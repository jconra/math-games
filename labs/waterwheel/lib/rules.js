// THE WATER WHEEL'S NUMBERS: the settings, the ready-made wheels, the sizes that follow from them, the turning rule and
// the bucket layout. Plain numbers only (no three.js, no page), so the tests can check them in node.
// Metres and seconds throughout. The wheel turns about its axle, which runs along z; the water flows toward +x
// (downstream); y is up, and y = 0 is the water's surface in the tail race under the wheel.

export const G = 9.81;

// the three kinds: a setting of the one wheel, not three models
//   spin: +1 turns the bottom downstream (with the stream), -1 turns the top downstream (water poured on the top)
export const KINDS = {
  overshot: { label: 'Overshot', spin: -1, buckets: true, flume: true, tip: 'Water poured onto the top from a trough; the weight of the water in the buckets turns it. The kind on a hillside mill with a good fall of water.' },
  breastshot: { label: 'Breastshot', spin: 1, buckets: true, flume: true, tip: 'Water let in against the side at about axle height, held in the buckets by a curved wooden breast close under the wheel. For a smaller fall.' },
  undershot: { label: 'Undershot', spin: 1, buckets: false, flume: false, tip: 'Flat paddles dipping into the stream, pushed round by the current. No trough: the wheel stands in the creek.' },
};

export const DEFAULTS = {
  kind: 'overshot', build: 'sawn', diameter: 5, width: 1.2, arms: 8, armStyle: 'compass', felloes: 8, layers: 2,
  depth: 0.36, buckets: 40, lean: 45, reach: 0.12, axle: 'wood', iron: 'straps', stand: 'trestle', stone: 'mortared', flume: 1, flumeLength: 9,
  flow: 0.5, water: 1, age: 0.35, wet: 0.7, moss: 0.5, seed: 1, quality: 'normal', budget: 0,
};

// the ready-made wheels
export const PRESETS = {
  farm: { label: 'Small farm wheel', tip: 'A small overshot wheel for a farm: a dozen feet across, six arms, on a timber trestle, fed by a short trough.',
    s: { kind: 'overshot', build: 'sawn', diameter: 3.6, width: 0.9, arms: 6, armStyle: 'compass', felloes: 6, layers: 2, depth: 0.3, buckets: 30, lean: 45, axle: 'wood', iron: 'bolts', stand: 'trestle', flume: 1, flumeLength: 7, flow: 0.45, age: 0.5, wet: 0.7, moss: 0.5 } },
  mill: { label: 'Big mill wheel', tip: 'A big overshot wheel for the grist mill: about twenty-three feet across, eight arms running out from a hub, on stone piers, iron straps on every joint.',
    s: { kind: 'overshot', build: 'sawn', diameter: 7, width: 1.6, arms: 8, armStyle: 'compass', felloes: 8, layers: 2, depth: 0.42, buckets: 56, lean: 48, axle: 'wood', iron: 'straps', stand: 'stone', stone: 'mortared', flume: 1, flumeLength: 11, flow: 0.6, age: 0.35, wet: 0.75, moss: 0.6 } },
  breast: { label: 'Sawmill breast wheel', tip: 'A breastshot wheel for a sawmill on a smaller fall: the water comes in at the side, held by a curved breast of planks.',
    s: { kind: 'breastshot', build: 'sawn', diameter: 4.6, width: 1.4, arms: 8, armStyle: 'compass', felloes: 8, layers: 2, depth: 0.36, buckets: 36, lean: 35, axle: 'iron', iron: 'bolts', stand: 'trestle', flume: 1, flumeLength: 8, flow: 0.6, age: 0.4, wet: 0.7, moss: 0.5 } },
  survivors: { label: 'Survivors\' wheel', tip: 'A rough wheel lashed together from poles and split planks, standing in the stream: no iron, rope at every joint, resting in forked logs.',
    s: { kind: 'undershot', build: 'rough', diameter: 3, width: 0.8, arms: 6, armStyle: 'compass', felloes: 6, layers: 1, depth: 0.3, buckets: 12, lean: 0, reach: 0.2, axle: 'wood', iron: 'none', stand: 'logs', flume: 0, flumeLength: 6, flow: 0.55, age: 0.15, wet: 0.6, moss: 0.25 } },
};

// the slider ranges (min, max, step) and plain words, for the lab and for settle()
export const RANGES = {
  diameter: [2, 12, 0.1], width: [0.5, 3, 0.05], arms: [4, 16, 1], felloes: [4, 24, 1], layers: [1, 2, 1], depth: [0.2, 0.8, 0.01],
  buckets: [8, 96, 1], lean: [0, 70, 1], reach: [0, 0.4, 0.01], flumeLength: [4, 20, 0.5], flow: [0.05, 1, 0.01],
  age: [0, 1, 0.01], wet: [0, 1, 0.01], moss: [0, 1, 0.01], seed: [1, 99, 1], budget: [0, 20000, 50],
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// full settings from partial ones: every number inside its range, every choice one of its own
export function settle(s = {}) {
  const S = { ...DEFAULTS, ...s };
  for (const [k, [lo, hi]] of Object.entries(RANGES)) S[k] = clamp(+S[k], lo, hi);
  for (const k of ['arms', 'felloes', 'layers', 'buckets', 'seed']) S[k] = Math.round(S[k]);
  if (!KINDS[S.kind]) S.kind = DEFAULTS.kind;
  if (!['sawn', 'rough'].includes(S.build)) S.build = 'sawn';
  if (!['compass', 'clasp'].includes(S.armStyle)) S.armStyle = 'compass';
  if (!['wood', 'iron'].includes(S.axle)) S.axle = 'wood';
  if (!['none', 'bolts', 'straps'].includes(S.iron)) S.iron = 'bolts';
  if (!['trestle', 'stone', 'logs'].includes(S.stand)) S.stand = 'trestle';
  if (!['mortared', 'drystack', 'ledgestone'].includes(S.stone)) S.stone = 'mortared';
  if (!['potato', 'normal', 'gaming'].includes(S.quality)) S.quality = 'normal';
  // (the rim must stay inside the wheel)
  S.depth = Math.min(S.depth, S.diameter * 0.2);
  return S;
}

// the sizes that follow from the settings (all in metres)
export function sizes(S) {
  const K = KINDS[S.kind], R = S.diameter / 2, D = S.diameter, rough = S.build === 'rough';
  const dR = S.depth, rIn = R - dR, hw = S.width / 2;
  const ts = rough ? 0 : D > 6 ? 0.09 : 0.075;                 // the rim's thickness (both layers of felloes)
  const armW = 0.1 + 0.012 * D, armT = 0.075 + 0.01 * D;        // an arm's width (round the wheel) and thickness
  const poleR = rough ? Math.max(0.045, dR * 0.2) : 0;           // a rough wheel's rim poles
  const axleR = S.axle === 'iron' && !rough ? 0.05 + 0.008 * D : (rough ? 0.09 + 0.02 * D : 0.1 + 0.018 * D);
  const hubR = rough ? axleR + 0.07 + 0.01 * D : S.axle === 'iron' ? axleR + 0.1 + 0.015 * D : 0.22 + 0.03 * D;
  const journalR = S.axle === 'iron' || rough ? axleR : axleR * 0.45;   // what turns in the bearing
  const reach = K.buckets ? 0 : S.reach;                         // paddles stand out past the rim this far
  const spin = K.spin;
  // the axle's height above the tail water: an overshot wheel clears it, a breast wheel just clears it, paddles dip in
  const dip = K.buckets ? 0 : Math.min(0.7 * (dR + reach), 0.25 + 0.5 * (dR + reach));
  const axleY = K.buckets ? R + (S.kind === 'overshot' ? 0.25 : 0.08) : R + reach - dip;
  const sideOut = hw + (rough ? armW * 0.9 + 0.07 : armT + 0.02) + 0.004;   // the wheel's outermost face along the axle
  const bearingLen = 0.28, zb = sideOut + 0.16 + bearingLen / 2;               // the bearings' middles along the axle
  // the trough: inside width a little narrower than the gap between the rims, its floor above the top of the wheel
  const fw = Math.max(0.3, S.width - 2 * ts - 0.14), flumeOn = K.flume && !!S.flume;
  const yFloor = S.kind === 'overshot' ? axleY + R + 0.3 : axleY + R * 0.3;
  const xEnd = S.kind === 'overshot' ? R * 0.1 : -(R + 0.14);
  return { K, R, D, dR, rIn, hw, ts, armW, armT, poleR, axleR, hubR, journalR, reach, spin, dip, axleY, sideOut, bearingLen, zb, fw, flumeOn, yFloor, xEnd, rough, boardT: 0.032 };
}

// the water: how fast and how deep it comes (the one "water" slider: a trickle at the left, a full race at the right)
export function water(S) {
  const f = S.flow;
  return { speed: 0.4 + 1.6 * f, depth: 0.03 + 0.17 * f, stream: 0.4 + 2.0 * f };
}

// where the water from the trough lands on the wheel, and how fast it is going then (a thrown stone's path from the
// trough's lip). Points are relative to the axle. Returns { points, x, y, t, speed, angle }.
export function jet(S, Z = sizes(S)) {
  const w = water(S), x0 = Z.xEnd, y0 = Z.yFloor + w.depth * 0.5 - Z.axleY, rLand = Z.R - Z.dR * 0.35;
  const pts = [];
  let t = 0, x = x0, y = y0;
  for (let i = 0; i < 400; i++) {
    x = x0 + w.speed * t; y = y0 - 0.5 * G * t * t; pts.push([x, y]);
    if (Math.hypot(x, y) <= rLand || y < -Z.R) break;
    t += 0.005;
  }
  const vy = G * t;
  return { points: pts, x, y, t, speed: Math.hypot(w.speed, vy), angle: Math.atan2(y, x) };
}

// THE TURNING RULE. A water wheel's rim runs at a share of the speed of the water that drives it (the old millwrights'
// rule: an overshot or breast wheel's rim at about half the speed the water arrives at, an undershot's at about two
// fifths of the stream's, its best by Smeaton's trials). The turns a minute follow from the rim speed and the size:
//   water speed = the stream's (undershot), or the trough's speed with the fall to the buckets added:
//                 sqrt(trough speed^2 + 2 g fall), the fall from the trough's water to the top of the buckets
//                 (overshot) or to where it meets the wheel at the side (breast)
//   rim speed = share x water speed;  turns a minute = 60 x rim speed / (pi x diameter)
// So a big wheel turns slowly: a 7 m overshot about 5 a minute, a 3.6 m farm wheel about 9.
export const RIM_SHARE = { overshot: 0.5, breastshot: 0.5, undershot: 0.4 };
export function fall(S, Z = sizes(S)) {
  const w = water(S), meet = S.kind === 'overshot' ? Z.R - Z.dR * 0.35 : Z.R * 0.3 - 0.3;
  return Z.yFloor + w.depth * 0.5 - (Z.axleY + meet);
}
export function turning(S, Z = sizes(S)) {
  const w = water(S), driving = Z.K.flume ? Math.sqrt(w.speed * w.speed + 2 * G * Math.max(0, fall(S, Z))) : w.stream;
  const rim = RIM_SHARE[S.kind] * driving, rpm = 60 * rim / (Math.PI * S.diameter);
  return { driving, rim, rpm, omega: rpm * 2 * Math.PI / 60 };
}

// THE BUCKETS: evenly round the wheel. Bucket i's board starts on the sole (the inner ring of boards) at angle i x
// pitch, runs straight out to the middle of the rim's depth (the "start"), then leans back against the turn by `lean`
// degrees out to the rim (the "lip"), so the bucket's mouth faces up on the side that goes down full.
// Returns, in the wheel's own frame (angle 0 along +x, counter-clockwise looking along -z):
//   [{ a, sole: [x, y], start: [x, y], lip: [x, y] }]
export function bucketLayout(S, Z = sizes(S)) {
  const n = S.buckets, out = [], back = -Z.spin;                   // (back: the way the lip leans, against the turn)
  const pitch = 2 * Math.PI / n, rMid = Z.rIn + Z.dR * 0.45, rLip = Z.R - 0.006;
  // the lean is held short of reaching the next board (a bucket never closes off its neighbour)
  const maxLean = Math.atan2(Math.sin(pitch * 0.8) * Z.R, Z.dR * 0.55);
  const lean = Math.min(S.lean * Math.PI / 180, maxLean, 1.3);
  for (let i = 0; i < n; i++) {
    const a = i * pitch, ur = [Math.cos(a), Math.sin(a)], ut = [-Math.sin(a), Math.cos(a)];
    const P = [ur[0] * rMid, ur[1] * rMid];
    const d = [Math.cos(lean) * ur[0] + Math.sin(lean) * back * ut[0], Math.cos(lean) * ur[1] + Math.sin(lean) * back * ut[1]];
    // P + s d on the circle of radius rLip: s^2 + 2 s (P.d) + |P|^2 - rLip^2 = 0
    const pd = P[0] * d[0] + P[1] * d[1], s = -pd + Math.sqrt(pd * pd - (rMid * rMid - rLip * rLip));
    out.push({ a, sole: [ur[0] * Z.rIn, ur[1] * Z.rIn], start: P, lip: [P[0] + d[0] * s, P[1] + d[1] * s] });
  }
  return out;
}

// the paddles of an undershot wheel: straight out from the axle's line, tilted by `lean` (usually 0), to past the rim
export function paddleLayout(S, Z = sizes(S)) {
  const n = S.buckets, pitch = 2 * Math.PI / n, out = [];
  for (let i = 0; i < n; i++) out.push({ a: i * pitch + pitch * 0.5, r0: Z.rIn - (Z.rough ? 0 : 0.02), r1: Z.R + Z.reach });
  return out;
}

// QUALITY: a detail number from 0 (fewest triangles) to 1 (all the detail); each tier is one, and a triangle budget
// finds its own (wheel.js fitBudget)
export const TIERS = { potato: 0, normal: 0.55, gaming: 1 };
export function knobs(d) {
  d = clamp(d, 0, 1);
  return {
    d,
    around: Math.round(20 + 76 * d),          // rim pieces all the way round (each felloe gets its share, at least 2)
    sides: Math.round(6 + 6 * d),             // sides of round things: the axle, the poles, the hub
    // (each kind of round part steps up its sides at its own detail, so a triangle budget can be met closely)
    sidesAt: (off) => Math.max(5, Math.round(6 + 6 * d + off)),
    layers2: d >= 0.18,                       // the second layer of felloes (joints staggered)
    bolts: clamp((d - 0.22) / 0.6, 0, 1),     // the share of the bolt heads drawn (most visible first)
    straps: d >= 0.35,                        // iron straps over the joints
    yokes: d >= 0.12,                         // the trough's U-frames
  };
}
