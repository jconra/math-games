// WHERE TO STAND AT A STONE (the critic of slice 2, fault 2: "chopping from inside the rock"). A trunk is thin: whoever strikes its side stands clear of it wherever its middle
// is. A boulder is wide and flat, and one who stood to it as to a very thick trunk had his legs in it. So the blow is aimed at the stone's own face, at one place on it, and he
// stands an axe's reach from that place, turned out from the face as far as it takes to have his body clear of all of it. Plain arithmetic, no page (tests/stand.test.mjs).
//   standAt({ x, z, face, high, foot, clear, from, view, reach, blow, way }) -> { x, z, y, radius, side, b, spot: [x, z, yaw], high, miss, out } or null
//     x, z: the stone's middle; face(b, y): metres from there to its face on bearing b at the world's height y, 0 for none; high: its height over the ground;
//     foot(x, z): the ground; clear(x, z): can somebody stand there, the stone itself counted; from: [x, z] where you are now; view: the way the view looks (radians), or null;
//     blow: { low, high } how high over your feet the axe is swung; way: whose blow it is (labs/holo-ui/swing.js WAYS): the axe's, round from the side, or the pick's, face on
//     looks: the way a long flat face looks (a seam's), or null: he stands about square to it, and strikes it straight out of its middle
//     at: the world's height the blow is meant for (a seam's), or null: a little over the middle of it
//     close: a place no farther than this is walked to for a better view of the blow; every metre beyond it is dear
//   What comes back is a `tree` for grip.js: a thin one (THIN), just inside the face where the axe meets it.
import { CUT, WAYS, standFor } from '../../labs/holo-ui/swing.js?v=3';

const THIN = 0.1, TURNS = 40, OUT = [0, 0.3, -0.3, 0.55, -0.55, 0.8, -0.8, 1.05, -1.05], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const SQUARE = 0.6, SIDE_ON = -1.95, CLEAR = 0.3;          // (radians: how far from square one stands to a wall; radians from the way the view looks to the way you face, so that the swing is seen; metres from the middle of you to the stone's own face)
// from the middle of what is struck: the side of it the axe comes to, for one who faces `yaw`
export function contact(yaw, { BITE } = WAYS.axe) { const [ex, , ez] = BITE.e, l = Math.hypot(ex, ez); return Math.atan2(-ex / l * Math.cos(yaw) - ez / l * Math.sin(yaw), ex / l * Math.sin(yaw) - ez / l * Math.cos(yaw)); }
export function standAt({ x, z, face, high, foot, clear, from, view = null, reach = 1, blow = { low: 0.4, high: 1.2 }, way = WAYS.axe, not = [], looks = null, at: aim = null, close = Infinity }) {
  const [sx, sz] = standFor(THIN, reach, way), far = Math.hypot(sx, sz), turn = Math.PI - Math.atan2(sx, sz), K = contact(turn, way), sees = way === WAYS.axe ? (a) => Math.abs(wrap(a - SIDE_ON)) : (a) => Math.abs(Math.abs(wrap(a)) - Math.PI / 2) /* (a pick goes up and down before you: seen from either side) */, g0 = foot(x, z), mid = aim ?? g0 + clamp(high * 0.6, 0.3, 0.75);
  // (its face, read once for each bearing and each tenth of a metre up)
  const seen = new Map(), at = (i, h) => { i = ((i % TURNS) + TURNS) % TURNS; const y = Math.round(h * 10), k = y * 100 + i; if (!seen.has(k)) seen.set(k, face(i / TURNS * Math.PI * 2, y / 10)); return seen.get(k); };
  const near = (b, h) => { const u = b / (Math.PI * 2) * TURNS, i = Math.floor(u); return Math.max(at(i, h), at(i + 1, h)); };
  let best = null, least = Infinity;
  for (let i = 0; i < TURNS; i++) {
    const b = i / TURNS * Math.PI * 2, ux = Math.sin(b), uz = Math.cos(b), r0 = at(i, mid) || high; const g = foot(x + ux * (r0 + 0.6), z + uz * (r0 + 0.6)); let y = clamp(mid, g + blow.low, g + blow.high), d = 0; y = Math.round(y * 10) / 10; if (y < g + blow.low - 1e-6) y += 0.1;
    // (a low flat one: as high on it as there is a face to meet)
    for (d = at(i, y); !d && y > g + 0.15; d = at(i, y)) y -= 0.1; const da = at(i - 1, y), db = at(i + 1, y); if (!d || !da || !db) continue; if (looks != null && Math.abs(d * Math.sin(wrap(b - looks))) > 0.36) continue;
    // (its face there: across from the place on the one side to the place on the other)
    const b0 = b - Math.PI * 2 / TURNS, b1 = b + Math.PI * 2 / TURNS, tx = Math.sin(b1) * db - Math.sin(b0) * da, tz = Math.cos(b1) * db - Math.cos(b0) * da, l = Math.hypot(tx, tz) || 1, n = Math.atan2(-tz / l, tx / l), away = Math.abs(wrap(n - b)) < Math.PI / 2 ? n : wrap(n + Math.PI);
    for (const o of OUT) {
      const side = away + o; if (looks != null && Math.abs(wrap(side - looks)) > SQUARE) continue; const cx = x + ux * d - Math.sin(side) * THIN, cz = z + uz * d - Math.cos(side) * THIN, bear = side - K, px = cx + Math.sin(bear) * far, pz = cz + Math.cos(bear) * far, yaw = wrap(bear + turn);
      const walk = Math.hypot(px - from[0], pz - from[1]); let cost = 0.5 * Math.abs(o) + 0.35 * walk + 1.5 * Math.max(0, walk - close); if (cost >= least) continue; if (view != null) { cost += 0.8 * Math.max(0, sees(yaw - view) - 0.3) + Math.max(0, 0.1 + ((px - x) * Math.sin(view) + (pz - z) * Math.cos(view)) / (d + 0.6)); if (cost >= least) continue; }
      if (not.some((q) => Math.hypot(q[0] - px, q[1] - pz) < 0.35)) continue; const gp = foot(px, pz), miss = Math.max(0, gp + blow.low - y, y - gp - blow.high); cost += miss * 5; if (miss > 0.25 || cost >= least || !clear(px, pz)) continue;
      const bp = Math.atan2(px - x, pz - z), dp = Math.hypot(px - x, pz - z); if ([0.3, 0.9, 1.4].some((h) => near(bp, gp + h) + CLEAR > dp)) continue;
      least = cost; best = { x: cx, z: cz, y: clamp(y, gp + blow.low, gp + blow.high) - CUT, radius: THIN, side: wrap(side), b: wrap(bear), spot: [px, pz, yaw], high: y, miss, out: dp - near(bp, gp + 0.3) };
    }
  }
  return best;
}
