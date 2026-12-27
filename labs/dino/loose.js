// WHAT LIES LOOSE ON THE ISLAND'S GROUND (Mathozoic Island, slice 4): stones, sticks and vines somebody can pick up, and the plain rules for where. Plain
// JavaScript, no page and no three.js (tests/loose.test.mjs). looseshape.js has their shapes, loosework.js draws them, island.js has the calls.
//
// The game begins with empty hands: the first axe is made of what lies about. So:
//   stones  where stone is: on bare rock, below cliffs and on scree, in stream beds and on their banks, round boulders; one here and there in the soil
//   sticks  under the trees that give wood (gather.js WOOD), each a piece of that tree, more under a big one
//   vines   fallen under the trees that are hung with them, and trailing in the damp woods
// All where they can be seen: on the bare litter between the ferns and bushes, hardly any under their leaves.
// None lies in water deeper than WADE, none in a clearing, none on ground too steep to hold it, none where nobody can walk to: only on the one stretch of
// walkable ground that every landing place is on.
//
// THE SAME THINGS IN THE SAME PLACES ALWAYS. Each kind has spots it could lie at, fixed by the land file alone (a stone or a trailing vine: a square of the
// land; a stick or a hung vine: a tree and which of its pieces), and each spot its own number between 0 and 1: something lies there if that is under what the
// table below says for that ground. So nothing hangs on the quality, on the clearing cut or on how somebody walked there; and a thicker table only adds: it
// never moves a thing, nor gives it another name.
import { WOOD, looseId } from './gather.js?v=5';
import { KINDS, drawnHeight } from './jungle.js?v=10';
import { inStone, SPAN } from './rock.js?v=3';
import { drain } from './steps.js?v=2';

// THE ONE PLACE FOR HOW THICK EACH LIES. Stand-ins, to be changed here (or handed to makeIsland({ loose: { thick } })).
//   stones and trailing vines: how many in 100 square metres (ten steps by ten) of such ground;   under: how many under one tree 14 m tall, more under a taller
//   (on open ground; where bushes, ferns and seedlings stand most of them are left out, for nobody would see them under the leaves)
export const THICK = {
  stone: { rock: 3.6, cliff: 5, scree: 4, bed: 5, bank: 4.5, boulder: 7, soil: 0.8, sand: 0.4 },
  stick: { under: 2.6, palm: 1 },
  // (damp 1.4 until 2026-12-27: a whole game played through spent a quarter of an hour looking for the ropes of five water wheels, forty vines: 415 to 775 m of walking from one to the next; now 330 to 480)
  vine: { damp: 2.8, under: 2.2 },
};
// (the same table so many times as thick)
export const thicker = (k, t = THICK) => Object.fromEntries(Object.entries(t).map(([kind, row]) => [kind, Object.fromEntries(Object.entries(row).map(([w, v]) => [w, v * (typeof k === 'number' ? k : k[kind] ?? 1)]))]));
// HOW BIG THEY ARE, metres along the longest side, least to most (a hand is 0.19 long, a fist 0.1 across)
// (stones, the game's maker, 2026-12-26: "I think a variety would be good. But they could be different categories. Big rocks for walls, small rocks for axes." These are the small ones, from a fist to a head, all of them
// what one hand can lift; the big ones are the boulders. BIG: which grounds have more of the larger ones, under 1, and which of the smaller, over 1: broken rock under a cliff, cobbles in a stream)
const BIG = { cliff: 0.75, boulder: 0.75, rock: 0.95, scree: 1, soil: 1.35, bank: 1.5, bed: 1.35, sand: 1.8 };
export const SIZE = { stone: [0.1, 0.27], stick: [0.74, 1.12], vine: [0.62, 0.9] };
export const KINDS3 = ['stone', 'stick', 'vine'], SHAPES = { stone: 8, stick: 6, vine: 4 };          // (how many shapes each has: looseshape.js)

export const WADE = 0.6;          // (metres of water: up to a person's knees and a little; nothing lies deeper)
const STEEP = { stone: 38, stick: 31, vine: 31 };          // (degrees: on steeper ground it would roll away)
const EVERY = 2, TRAIL = 4, SLOTS = 8, HUNG = 4, SQ = 16;          // (metres: a square for each stone and each trailing vine; the pieces a tree has; the squares things are looked up by)
const LEAFY = 0.92;          // (0: as much among small plants as beside them; 1: nothing where they stand thickest)
const HANG = 2e6;          // (a hung vine's number starts here, past every trailing one's)

const DEG = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// (0..1 for a number and a purpose, by whole numbers: the same on every machine)
export function lot(n, k) { let h = Math.imul(n | 0, 374761393) ^ Math.imul(k, 1274126177) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, k) { const i = Math.floor(x), j = Math.floor(y), u = ease(0, 1, x - i), v = ease(0, 1, y - j), h = (a, b) => lot(Math.imul(a, 73856093) ^ Math.imul(b, 19349663), k); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }

// WHETHER ONE IS LAID OUT TO BE SEEN, of those that lie near the eye. gone: taken, and its days not over; barred: something built stands there; here: it is laid out already; near: it would be seen to
// come. held (a Set of names) keeps those that are not there but were, or are not let be: such a one comes only when nobody is near, and what lay there first stays until you have gone
export function laysOut(held, id, { gone, barred, here, near }) { if (gone || (barred && !here)) { held.add(id); return false; } if (held.has(id)) { if (near) return false; held.delete(id); } return true; }
// (is a spot r metres round on a bar of a fence: a capsule on the ground, as walk.js has them: { x, z, r, heading, half })
export function onBar(q, x, z, r) { const s = Math.sin(q.heading || 0), c = Math.cos(q.heading || 0), dx = x - q.x, dz = z - q.z, h = q.half || 0, k = Math.max(-h, Math.min(h, dx * s + dz * c)); return Math.hypot(dx - s * k, dz - c * k) < r + q.r; }

// WHERE SOMEBODY CAN GET TO on foot: the land's biggest stretch of joined walkable squares (eight ways); every landing place is on it (clearing.js)
export function* stretchSteps(L) {
  const n = L.n, name = new Int32Array(n * n), st = new Int32Array(n * n); let big = 0, most = 0, names = 0, done = 0;
  for (let s = 0; s < n * n; s++) { if (!L.walk[s] || name[s]) continue; let top = 0, size = 0; names++; st[top++] = s; name[s] = names; while (top) { const q = st[--top], i = q % n, j = (q / n) | 0; size++; if (++done % 60000 === 0) yield; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b, k = v * n + u; if (u < 0 || v < 0 || u >= n || v >= n || !L.walk[k] || name[k]) continue; name[k] = names; st[top++] = k; } } if (size > most) { most = size; big = names; } }
  const out = new Uint8Array(n * n); for (let k = 0; k < n * n; k++) out[k] = name[k] === big ? 1 : 0; return out;
}

//   const S = makeLoose({ L, planted, thick })      L: the land file's (with a clearing in it or not); planted: jungle.js's lists, made with { loose: true }
//   S.near(x, z, r, { taken })    what lies within r metres of a spot, nearest first (taken(kind, n): what is gone already)
//   S.each(x, z, r, fn)           the same, in no order, nothing left out but what lies in the clearing
//   S.thing(id)                   the one of that name, wherever it lies, or null
//   S.setThick(table)             another table: at once
// A THING: { id, kind: 'stone' | 'stick' | 'vine', n (its number), x, z, size (metres along its longest side), turn (radians about straight up, the way its
//   long side lies), shape (0 .. SHAPES[kind] - 1), seed (0..1), deep (how much of its height is in the ground, 0..1), wet (0 dry .. 1 in or beside water),
//   moss (0..1), of (a stick's or a hung vine's: the kind of tree it fell from) }
export const makeLoose = (o) => drain(looseSteps(o));
export function* looseSteps({ L, planted, thick = THICK }) {
  if (!planted || !planted.loose) throw new Error('loose.js: the plants were laid without { loose: true }');
  const n = L.n, half = L.world / 2, C = L.clearing || null, T = L.trees || [], B = L.boulders || [], lie = planted.loose, trees = planted.near, H = L.height, K = L.kind;
  const own = C ? Object.create(L, { clearing: { value: null } }) : L, ground = drawnHeight(own, 1), stretch = yield* stretchSteps(L); yield;
  const across = Math.ceil(L.world / EVERY), over = Math.ceil(L.world / TRAIL), m = Math.ceil(L.world / SQ), woody = KINDS.map((k) => WOOD.includes(k)), hung = KINDS.indexOf('tallIvy'), palms = KINDS.map((k) => k.startsWith('palm'));
  // (the trunks and the boulders by squares of SQ metres: a list a square, one after another)
  const bySquare = (many, at) => { const from = new Int32Array(m * m + 1), of = new Int32Array(many); for (let i = 0; i < many; i++) { of[i] = clamp(Math.floor((at(i, 1) + half) / SQ), 0, m - 1) * m + clamp(Math.floor((at(i, 0) + half) / SQ), 0, m - 1); from[of[i] + 1]++; } for (let s = 0; s < m * m; s++) from[s + 1] += from[s]; const put = from.slice(), list = new Int32Array(many); for (let i = 0; i < many; i++) list[put[of[i]]++] = i; return { from, list }; };
  const TR = bySquare(T.length / 6, (i, c) => T[i * 6 + c]); yield; const BO = bySquare(B.length / 5, (i, c) => B[i * 5 + c]); yield;
  const round = (M, x, z, f) => { const a = Math.floor((x + half) / SQ), b = Math.floor((z + half) / SQ); for (let j = Math.max(0, b - 1); j <= Math.min(m - 1, b + 1); j++) for (let i = Math.max(0, a - 1); i <= Math.min(m - 1, a + 1); i++) for (let q = M.from[j * m + i]; q < M.from[j * m + i + 1]; q++) if (f(M.list[q])) return true; return false; };
  // (how thick a trunk is at its foot, as drawn at the most: jungle.js TRUNK_SHARE)
  const trunk = (t) => Math.max(T[t * 6 + 4], 0.055 * T[t * 6 + 3]), inTrunk = (x, z, room) => round(TR, x, z, (t) => T[t * 6 + 4] >= 0.02 && (T[t * 6] - x) ** 2 + (T[t * 6 + 1] - z) ** 2 < (trunk(t) + room) ** 2);

  // (under the leaves of a bush or a fern, where nobody would see it: nothing is laid there. By the plants as Normal draws them, whatever the quality)
  // (LEAFY: in the drifts of small plants on a forest's floor so much less lies than on the bare litter between them)
  const hidden = (x, z, q) => lot(q, 76) < LEAFY * lie.leafy(x, z) || round(TR, x, z, (t) => lie.cover[t] > 0 && (T[t * 6] - x) ** 2 + (T[t * 6 + 1] - z) ** 2 < lie.cover[t] ** 2) || lie.hidden(x, z);

  // WHAT THE SPOT IS LIKE, or null where nothing of that kind can lie: { k (its square of the land), h (the ground's height), slope (degrees), under (metres of water
  // over it, or less than 0: how far it stands above the water beside it; -9 where there is none near) }
  function spot(kind, x, z, room, q) {
    const k = L.cellAt(x, z); if (k < 0 || !stretch[k] || K[k] === 0 || K[k] === 4) return null;
    const h = ground(x, z), e = 0.6, slope = Math.atan(Math.hypot(ground(x + e, z) - ground(x - e, z), ground(x, z + e) - ground(x, z - e)) / (2 * e)) / DEG; if (slope > STEEP[kind]) return null;
    let under = -9; const i = k % n, j = (k / n) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= n || v >= n) continue; const q = v * n + u; if (K[q] === 5 || K[q] === 6) under = Math.max(under, L.water[q] - h); }
    under = Math.max(under, L.sea - h); if (kind === 'stone' ? under > WADE : under > -0.12) return null;
    if (inStone(L, x, z) || inTrunk(x, z, room) || hidden(x, z, q)) return null; return { k, h, slope, under };
  }
  // (is there a cliff over this square: how near the foot of one it is, 0..1; looked at once a square)
  const feet = new Map(), foot = (k) => { let v = feet.get(k); if (v !== undefined) return v; v = 0; const i = k % n, j = (k / n) | 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const u = i + a, w = j + b, d = Math.hypot(a, b); if (u < 0 || w < 0 || u >= n || w >= n || d > 3.3) continue; const q = w * n + u; if ((K[q] === 4 || L.slope[q] > 46) && H[q] - H[k] > 2.5) v = Math.max(v, 1 - ease(1.2, 3.4, d)); } feet.set(k, v); return v; };
  // HOW MANY STONES IN 100 SQUARE METRES of the ground here: by the most stony thing about it
  function stony(p, x, z) {
    const W = thick.stone, kd = K[p.k]; let v = kd === 1 ? W.sand : W.soil, by = kd === 1 ? 'sand' : 'soil'; const more = (q, w) => { if (q > v) { v = q; by = w; } };
    if (kd === 3) more(W.rock, 'rock'); more(W.scree * ease(17, 30, p.slope), 'scree'); more(W.cliff * foot(p.k), 'cliff');
    if (p.under > 0) more(W.bed, 'bed'); else more(W.bank * (1 - ease(3, 10, lie.bank[p.k] / 4)) * (1 - ease(1.2, 2.6, -p.under)), 'bank');
    round(BO, x, z, (b) => { const d = Math.hypot(B[b * 5] - x, B[b * 5 + 1] - z) - B[b * 5 + 3] * SPAN; if (d < 4) more(W.boulder * (1 - ease(0.6, 4, d)), 'boulder'); return false; });
    // (never evenly strewn: they lie in drifts, with bare ground between)
    return [v * (0.2 + 1.6 * ease(0.28, 0.72, vnoise(x / 7, z / 7, 61))), by];
  }
  const damp = (k) => lie.wet[k] / 255, wood = (k) => (trees[k] > 0 ? 1 : 0), long = (kind, r) => SIZE[kind][0] + (SIZE[kind][1] - SIZE[kind][0]) * r, wetAt = (p, k) => Math.max(1 - ease(0, 0.35, -p.under), 0.3 * damp(k));
  const make = (kind, q, x, z, p, more) => ({ id: looseId(kind, q), kind, n: q, x, z, turn: lot(q, 71) * 6.283185, shape: Math.floor(lot(q, 72) * SHAPES[kind]), seed: lot(q, 73), wet: wetAt(p, p.k), moss: wood(p.k) * damp(p.k) * (0.35 + 0.65 * lot(q, 74)), ...more });

  // ---- each spot by its number: what lies there, or null ----
  function stone(q) {
    const i = q % across, j = (q / across) | 0, x = (i + 0.06 + 0.88 * lot(q, 1)) * EVERY - half, z = (j + 0.06 + 0.88 * lot(q, 2)) * EVERY - half, own1 = lot(q, 3); if (own1 > 1) return null;
    const p = spot('stone', x, z, 0.2, q); if (!p) return null; const [v, by] = stony(p, x, z); if (own1 >= v * EVERY * EVERY / 100) return null;
    // (worn round by a stream, broken flat below a cliff and on bare rock: looseshape.js's even shapes are flat slabs, its odd ones round)
    const flat = { bed: 0.12, bank: 0.2, sand: 0.2, soil: 0.45, boulder: 0.6, rock: 0.7, scree: 0.75, cliff: 0.75 }[by], shape = Math.floor(lot(q, 72) * 4) * 2 + (lot(q, 75) < flat ? 0 : 1);
    return make('stone', q, x, z, p, { size: long('stone', lot(q, 4) ** BIG[by]), shape, deep: 0.16 + 0.26 * lot(q, 5), on: by });
  }
  function stick(q) {
    const t = Math.floor(q / SLOTS), o = t * 6; if (o >= T.length) return null; const kd = lie.kind[t]; if (kd === 255 || !woody[kd]) return null;
    const tall = T[o + 3], want = (palms[kd] ? thick.stick.palm : thick.stick.under) * clamp(tall / 14, 0.35, 2); if (lot(q, 11) >= want / SLOTS) return null;
    const r0 = trunk(t) + 0.55, r1 = 1.6 + 0.24 * tall, a = lot(q, 12) * 6.283185, d = r0 + (r1 - r0) * Math.sqrt(lot(q, 13)), x = T[o] + Math.cos(a) * d, z = T[o + 1] + Math.sin(a) * d, p = spot('stick', x, z, 0.4, q); if (!p) return null;
    return make('stick', q, x, z, p, { size: long('stick', lot(q, 14)), deep: 0.12 + 0.2 * lot(q, 15), of: KINDS[kd], on: 'under' });
  }
  function vine(q) {
    let x, z, of = null, on = 'damp'; if (q >= HANG) {
      const t = Math.floor((q - HANG) / HUNG), o = t * 6; if (o >= T.length || lie.kind[t] !== hung) return null; if (lot(q, 21) >= thick.vine.under * clamp(T[o + 3] / 14, 0.5, 1.6) / HUNG) return null;
      const a = lot(q, 22) * 6.283185, d = trunk(t) + 0.5 + 2.6 * lot(q, 23); x = T[o] + Math.cos(a) * d; z = T[o + 1] + Math.sin(a) * d; of = 'tallIvy'; on = 'under';
    } else {
      const own1 = lot(q, 24); if (own1 >= thick.vine.damp * 1.8 * TRAIL * TRAIL / 100) return null; const i = q % over, j = (q / over) | 0; x = (i + 0.08 + 0.84 * lot(q, 25)) * TRAIL - half; z = (j + 0.08 + 0.84 * lot(q, 26)) * TRAIL - half;
      const k = L.cellAt(x, z); if (k < 0 || !wood(k) || own1 >= thick.vine.damp * ease(0.25, 0.75, damp(k)) * (0.2 + 1.6 * ease(0.28, 0.72, vnoise(x / 11, z / 11, 62))) * TRAIL * TRAIL / 100) return null;
    }
    const p = spot('vine', x, z, 0.3, q); if (!p) return null; return make('vine', q, x, z, p, { size: long('vine', lot(q, 27)), deep: 0, of, on });
  }
  const BY = { stone, stick, vine };

  // ---- by squares of the land, worked out as somebody comes near and kept ----
  const squares = new Map();
  function square(a, b) {
    const key = b * m + a; let l = squares.get(key); if (l) { squares.delete(key); squares.set(key, l); return l; } l = [];
    const x0 = a * SQ - half, z0 = b * SQ - half, put = (t) => { if (t) l.push(t); }, s = SQ / EVERY, w = SQ / TRAIL;
    for (let j = b * s; j < (b + 1) * s && j < across; j++) for (let i = a * s; i < (a + 1) * s && i < across; i++) put(stone(j * across + i));
    for (let j = b * w; j < (b + 1) * w && j < over; j++) for (let i = a * w; i < (a + 1) * w && i < over; i++) put(vine(j * over + i));
    // (a tree's pieces may lie in the next square: each is kept by the one it lies in)
    round(TR, x0 + SQ / 2, z0 + SQ / 2, (t) => { const kd = lie.kind[t]; if (kd === 255 || !woody[kd]) return false; const mine = (v) => { if (v && v.x >= x0 && v.x < x0 + SQ && v.z >= z0 && v.z < z0 + SQ) l.push(v); }; for (let i = 0; i < SLOTS; i++) mine(stick(t * SLOTS + i)); if (kd === hung) for (let i = 0; i < HUNG; i++) mine(vine(HANG + t * HUNG + i)); return false; });
    squares.set(key, l); if (squares.size > 900) squares.delete(squares.keys().next().value); return l;
  }
  const clear = (t) => !C || Math.hypot(t.x - C.x, t.z - C.z) >= C.r + 1.5 + t.size / 2;
  function each(x, z, r, fn) { const f = (v) => clamp(Math.floor((v + half) / SQ), 0, m - 1); for (let b = f(z - r); b <= f(z + r); b++) for (let a = f(x - r); a <= f(x + r); a++) for (const t of square(a, b)) if ((t.x - x) ** 2 + (t.z - z) ** 2 <= r * r && clear(t)) fn(t); }
  return {
    each, stretch, get thick() { return thick; }, get kept() { return squares.size; },
    near(x, z, r, { taken = null } = {}) { const out = []; each(x, z, r, (t) => { if (!taken || !taken(t.kind, t.n)) out.push([Math.hypot(t.x - x, t.z - z), t]); }); return out.sort((a, b) => a[0] - b[0]).map((o) => o[1]); },
    thing(id) { for (const kind of KINDS3) { const q = looseNumber(kind, id); if (q >= 0) { const t = BY[kind](q); return t && clear(t) ? t : null; } } return null; },
    setThick(t) { thick = t; squares.clear(); feet.clear(); },
  };
}
const looseNumber = (kind, id) => { const p = looseId(kind, ''); return typeof id === 'string' && id.startsWith(p) && /^\d+$/.test(id.slice(p.length)) ? +id.slice(p.length) : -1; };
