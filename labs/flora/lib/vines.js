// THE VINES (FLORA VINES): climbing ivy, wisteria (and white), grapevine, jungle liana and morning glory, from the game's
// maker's Plant list. A vine has no shape of its own: each recipe carries `vine: { on, grow(support) }`, the kinds of
// support it can use and the stems, leaves and flowers it grows on one (support.js); recipes.js adds them to RECIPES,
// each as it grows with nothing to climb (a low heap on the ground). A game hands one its support:
//   flora.plant('ivyClimbing', { support: wall({ w: 5, h: 3 }) })      or      onSupport(RECIPE.ivyClimbing, wall(...))
// Every vine is its own size whatever its age (`seedling: 1`): it grows by its stems getting longer and more, not by
// swelling, so a young one is a few stems starting up its support from the ground and an old one covers it. Its stems lie
// on the support and do not move in the wind (`bend: 0`); its leaves flutter, its hanging chains, bunches and ropes swing.
// Each set against its photographs (reference/flora/<id>/, kept outside the repository).
import { HEAP } from './support.js?v=42';

const NOBEND = { bend: 0 };
// the parts every vine has, whatever it grows on
const base = (o) => ({ family: 'Vines and climbers', seedling: 1, vary: 0, noSeedLeaves: true, youngLeaves: 1, ...o });
const finish = (r) => { const v = { ...r.vine, full: r.vine.grow, grow: (S, tier) => (tier ? lowForm(r.vine.grow(S), tier) : r.vine.grow(S)) }, q = { ...r, vine: v }; return { ...q, ...v.grow(HEAP), height: r.vine.heapH ?? 0.6, support: HEAP, on: 'heap', lowForms: lowForms(q, HEAP) }; };          // (the plant as listed is its heap on the ground, so its height is the heap's)
// THE CHEAP TIERS: far off a vine is its stems and its biggest shoots, fewer and in fewer pieces, with fewer leaves drawn
// bigger, so it keeps its green and its flowers (Potato); further, its main stems with a few big leaves (Map). The same
// plant: the same stems where it has them, from the same seed.
const scaleN = (n, f) => (Array.isArray(n) ? n.map((v) => Math.max(1, Math.round(v * f))) : Math.max(1, Math.round(n * f)));
export function lowForm(form, tier) {
  const map = tier === 'map', o = (form.low || {})[tier] || {}, top = map ? form.mapTop ?? 1 : 2, keepN = o.keepN ?? (map ? 0.45 : 0.65), leafN = o.leafN ?? (map ? 0.16 : 0.32), leafS = o.leafS ?? (map ? 2.0 : 1.4);          // (low: a vine's own shares, by tier; `mapCorners: false`, on the Map no rings at its guide's corners)
  const carries = new Set(form.flowers ? [].concat(form.flowers.on || []) : []), axes = form.axes.filter((a) => !(map && a.noMap)).filter((a) => (a.level ?? (a.on ? 1 : 0)) <= top || ((a.tube === false || carries.has(a.tag)) && !map));          // (what carries the flowers or the fruit stays at Potato)
  const tags = new Set(axes.map((a) => a.tag)), on = (o) => [].concat(o).every((t) => tags.has(t));
  const out = axes.filter((a) => !a.on || on(a.on)).map((a) => { const lv = a.level ?? (a.on ? 1 : 0); return { ...a, ...(map && a.mapCorners === false ? { corners: false } : {}), n: lv === 0 ? (map && (a.n ?? 1) !== 1 ? scaleN(a.n, o.stemN ?? 0.6) : o.stemN && (a.n ?? 1) !== 1 ? scaleN(a.n, o.stemN) : a.n) : scaleN(a.n ?? 1, keepN), segs: Math.max(map ? a.mapSegs ?? 2 : a.lowSegs ?? 2, Math.round((a.segs ?? 8) * (map ? (a.twine ? 0.12 : a.allSegs ? 0.35 : 0.3) : a.allSegs ? 0.75 : 0.6))), sides: 3, minSides: 3, ...(a.lowSegs && !map ? { allSegs: true } : {}), ...(map && a.twine ? { twine: { ...a.twine, turns: 0 } } : {}), ...(map ? { flare: 1 } : {}) }; });          // (Map: fewer stems in fewer pieces, and a twining stem runs straight beside what it twined round, so no short piece cuts through it)
  const kept = new Set(out.map((a) => a.tag));
  const foliage = (form.foliage || []).filter((f) => !f.on || [].concat(f.on).every((t) => kept.has(t))).map((f) => ({ ...f, n: scaleN(f.n ?? 1, leafN), size: Array.isArray(f.size) ? f.size.map((v) => v * leafS) : (f.size ?? 0.1) * leafS }));
  const fl = form.flowers && [].concat(form.flowers.on || []).some((t) => kept.has(t)) ? { ...form.flowers, on: [].concat(form.flowers.on).filter((t) => kept.has(t)) } : null;
  return { ...form, axes: out, foliage, flowers: fl };
}
export const lowForms = (r, S) => ({ potato: r.vine.grow(S, 'potato'), map: r.vine.grow(S, 'map') });

// CLIMBING IVY: the same plant as the ground ivy (its leaves, colours, runners and carpet from `ivyParts()`), here sending
// stems up whatever it meets: an old one a ragged fan of thick woody stems from the ground, branching over the face of a
// wall or round a trunk, covered in dark glossy lobed leaves standing out on their stalks over a carpet of overlapping
// leaves laid flat on it (the ground ivy's carpet picture, here on the wall); a young one a few thin stems starting up
function ivy(ivyParts) {
  const colours = { wood: { bark: 'fibre', a: '#4a3a26', b: '#76643e' }, leaf: { a: '#24442a', b: '#56824a', c: '#6a5a3a', mute: 0 } }, tip = { a: '#34603a', b: '#72a05c', c: '#6a5a3a', mute: 0 };
  return finish(base({ id: 'ivyClimbing', label: 'Ivy (climbing)', height: 2.6, quality: { potato: 600, normal: 2300, gaming: 5200 }, floor: { leaves: 0.15 }, ...colours,
    wind: { sway: 0.3, flutter: 0.5 }, light: { mix: 0.5, dark: 0.35 },
    vine: { on: ['wall', 'post', 'tree'], heapH: 0.45, grow: (S) => {
      const k = S.kind, H = k === 'wall' ? S.h : k === 'post' ? S.h : k === 'tree' ? Math.max(1.5, S.fork ?? 3) : 0.5, flat = k === 'heap';          // (up a tree: its trunk to the fork, where the great limbs leave it; a stem that went on up into the crotch cut through the limbs)
      const n = { wall: 10, post: 4, tree: 8, heap: 7 }[k], arc = k === 'post' ? 1.3 : k === 'tree' ? 2.4 : 1.1, round = k === 'post' || k === 'tree', low = k === 'tree' ? { potato: { stemN: 0.6, keepN: 0.5, leafN: 0.4 } } : undefined;
      const ground = ivyParts({ n: [5, 6], len: [0.5, 0.9], el: [-0.02, 0.02], strength: 0.04, pull: 'down', wander: 0.25, leaves: 9, branches: [0.5, 1], size: [0.1, 0.13], leafEl: [0.5, 0.9], droop: 0.12, crownEl: [0.1, 0.3], ground: true, rise: 2.5, tip });
      const runner = (a) => (a.tag === 'runner' || a.tag === 'branch' ? { ...a, dodge: true, tag: 'g' + a.tag, ...(a.on ? { on: 'g' + a.on } : {}) } : a.tag === 'crown' ? { ...a, tag: 'gcrown' } : a);
      const leafOn = (on, n, size, more) => ({ type: 'leaves', on, n, t: [0.05, 1], cells: ['ivy'], size, aspect: 1, el: [0.2, 0.6], fan: 0.9, droop: 0.08, face: 'out', arrange: 'alternate', sizeRamp: [1, 0.7], ...more });
      const mat = (on, n, size) => ({ type: 'leaves', on, n, t: [0.04, 0.96], cells: ['ivyMat'], size, aspect: 1, el: [0.04, 0.16], fan: Math.PI, droop: 0, face: 'out' });
      return {
        axes: [
          ...ground.axes.map(runner),
          { tag: 'stem', climb: true, n, min: 2, ...(round ? { allSegs: true } : {}), footSpread: k === 'wall' ? S.w * 0.3 : 0.75, arc, ...(round ? { stayOn: false } : {}), ...(flat ? { pull: 'out', el: [0.15, 0.4] } : { el: k === 'wall' ? [0.75, 1.5] : [1.05, 1.5] }), len: k === 'post' ? [H * 0.55, H * 0.82] : [H * 0.6, H * 1.0], youngLen: 0.12, r0: [0.018, 0.034], r1: 0.004, youngR: 0.15, segs: 9, sides: 5, minSides: 3, strength: flat ? 0.3 : 0.22, wander: 0.22, level: 0, keep: true, at: 0, full: 0.75, ...NOBEND, wood: { bark: 'oak', a: '#4a3c2c', b: '#7a6a52' } },
          { tag: 'branch', on: 'stem', cling: true, n: [4, 6], t: [0.1, 0.92], spread: 1.4, lift: flat ? 0 : 0.3, len: round ? [0.3, 0.8] : [0.45, 1.2], rOf: 0.5, r1: 0.0025, segs: round ? 8 : 4, ...(round ? { lowSegs: 5 } : {}), sides: 3,          /* (round a trunk or a post, in shorter pieces, so none cuts across the curve) */ strength: 0.1, wander: 0.35, level: 1, at: 0.15, full: 0.85, ...NOBEND },
        ],
        foliage: [
          ...ground.foliage.map((f) => ({ ...f, ...(f.on ? { on: 'g' + f.on } : {}) })),
          ...(flat ? [mat('stem', 7, [0.2, 0.26])] : [mat('stem', 9, [0.3, 0.42]), mat('branch', 3, [0.26, 0.36])]),          // (on a heap, smaller patches lying on it)
          leafOn('stem', 26, [0.075, 0.11]), leafOn('branch', 16, [0.065, 0.1]), leafOn('branch', 4, [0.05, 0.07], { t: [0.75, 1], leaf: tip }),
        ],
        low,
      };
    } } }));
}

// WISTERIA: a twisting grey woody trunk of two or three stems wound round each other and round their post, spreading over
// the top of a pergola (or trained out along a wall in arms), and in spring hung all over with long drooping chains of
// lilac-purple flowers before the leaves are out; then feathery leaves and long velvety bean pods hanging; yellow in
// autumn; bare twisted wood in winter
function wisteria(id, label, flower) {
  return finish(base({ id, label, height: 2.8, quality: { potato: 640, normal: 2350, gaming: 5400 }, floor: { leaves: 0.15, cards: 0.75 },
    wood: { bark: 'smooth', a: '#5a564e', b: '#9e988a' }, leaf: { a: '#2e4a22', b: '#6a8a44', c: '#6a5a44', mute: 0, autumn: { turn: 0.8, a: '#8a7a2a', b: '#d6c25a', drop: [0.55, 1] } },
    wind: { sway: 0.4, flutter: 0.7 }, light: { mix: 0.5, dark: 0.4 },
    vine: { on: ['pergola', 'wall', 'post'], heapH: 0.75, grow: (S) => {
      const k = S.kind, trunk = { tag: 'trunk', n: 3, min: 1, r0: [0.035, 0.05], r1: 0.026, youngR: 0.15, sides: 5, minSides: 3, level: 0, keep: true, at: 0, full: 0.6, allSegs: true, ...NOBEND };
      const racemes = (on) => ({ tag: 'raceme', on, dodge: true, away: 0.6, n: [3, 5], t: [0.15, 1], el: [-1.25, -0.9], pull: 'down', strength: 0.5, len: [0.002, 0.003], r0: 0.004, r1: 0.003, segs: 1, sides: 3, wander: 0, tube: false, bend: 0, level: 3, at: 0.45, full: 0.9 });          // (its own stalk too short to draw: the chain hangs from the cane
      const leaves = (on, n, size = [0.22, 0.3]) => ({ type: 'leaves', on, n, t: [0.1, 1], cells: ['wisteriaLeaf'], size, aspect: 0.42, el: [0.25, 0.7], fan: 1.2, droop: 0.3, face: 'out', arrange: 'alternate' });
      const flowers = { flower, on: ['raceme'], share: 1, leaves: 0.25, from: 0.4, hang: 1, fruit: { a: '#6e7a52', b: '#aab08a', card: 0.2, count: 2, cell: 'pods', over: 1.6, fall: 0.85 } };
      if (k === 'pergola') {          // (FLORA VINES FIX: its wood along the whole frame, its chains mostly along the outer beams, hanging free below them)
        const every = Math.ceil(S.guides.rafters.length / 2);          // (along every other rafter, its spurs reaching across the gaps between)
        return {
          axes: [
            { ...trunk, n: 1, guide: 'up', twine: { r: 0.03, turns: 0.55, jitter: 0.3 }, len: [2.4, 2.6], youngLen: 0.4, r0: [0.05, 0.06], r1: 0.034, segs: 12 },
            { ...trunk, tag: 'strand', n: 2, guide: 'up', twine: { turns: 0.55, phase: Math.PI * 0.6, jitter: 0.4 }, len: [1.9, 2.3], r0: [0.028, 0.034], r1: 0.014, segs: 10, at: 0.1 },
            { tag: 'limb', on: 'trunk', guide: 'beams', n: 1, min: 1, t: [1, 1], r0: [0.034, 0.04], r1: 0.018, len: [4, 4], segs: 12, sides: 5, minSides: 3, cling: true, wander: 0.02, level: 1, keep: true, at: 0.2, full: 0.65, allSegs: true, whole: true, ...NOBEND },
            { tag: 'back', on: 'trunk', guide: 'beams', guideFrom: 1, n: 1, min: 1, t: [1, 1], r0: [0.03, 0.034], r1: 0.016, len: [6.5, 6.5], segs: 14, sides: 4, minSides: 3, cling: true, wander: 0.02, level: 1, keep: true, at: 0.25, full: 0.7, allSegs: true, whole: true, ...NOBEND },
            { tag: 'rafter', on: 'limb', guide: 'rafters', guideStep: 2, t: 'guide', n: every, min: every, rOf: 0.55, r1: 0.008, len: [2.5, 2.7], segs: 5, sides: 3, minSides: 3, cling: true, wander: 0.02, level: 2, keep: true, at: 0.35, full: 0.8, allSegs: true, ...NOBEND },
            { tag: 'spur', on: 'rafter', cling: true, n: [4, 5], t: [0.2, 0.95], arrange: 'ranks', frame: 'parent', el: [0.1, 0.4], len: [0.35, 0.55], rOf: 0.7, r1: 0.005, segs: 2, sides: 3, strength: 0, wander: 0.2, level: 3, at: 0.4, full: 0.9, ...NOBEND },
            { tag: 'shoot', on: ['rafter', 'spur'], n: [1, 2], t: [0.15, 1], el: [0.3, 0.75], arrange: 'random', len: [0.45, 0.75], rOf: 0.6, r1: 0.003, segs: 2, sides: 3, strength: 0.1, sag: [0.5, 0.9], wander: 0.15, level: 4, at: 0.55, full: 0.95 },          // (summer's leafy shoots lying out over the top and arching over: the green roof, from above and from the side)
            { tag: 'edge', on: 'rafter', n: 2, t: [0.13, 0.17], frame: 'parent', arrange: 'ranks', el: [-1.45, -1.15], len: [0.7, 1.1], rOf: 0.5, r1: 0.003, segs: 3, sides: 3, pull: 'down', strength: 0.35, sag: [0.4, 0.8], wander: 0.12, level: 3, at: 0.55, full: 0.95 },          // (and over the front edge, out past the rafters' ends and down: its ragged hanging edge)
            { tag: 'edge', on: 'rafter', n: 2, t: [0.93, 1], frame: 'parent', arrange: 'ranks', el: [-0.1, 0.3], len: [0.7, 1.1], rOf: 0.5, r1: 0.003, segs: 3, sides: 3, pull: 'down', strength: 0.35, sag: [0.4, 0.8], wander: 0.12, level: 3, at: 0.55, full: 0.95 },          // (and over the back edge)
            { ...racemes('limb'), n: [38, 42], t: [0.04, 1], even: true, away: 0.9, el: [-1.0, -0.6] },          // (shoulder to shoulder along the outer beams)
            { ...racemes('back'), n: [30, 34], t: [0.56, 1], even: true, away: 0.9, el: [-1.0, -0.6] },
            { ...racemes('spur'), n: [2, 3], t: [0.25, 1] },
          ],
          foliage: [leaves('rafter', 14, [0.32, 0.42]), leaves('spur', 5, [0.32, 0.42]), ...['shoot', 'edge'].map((on) => ({ ...leaves(on, 9, [0.3, 0.4]), face: undefined, el: [0.3, 0.9], droop: 0.45 })), ...['limb', 'back'].map((on) => ({ ...leaves(on, 30, [0.32, 0.42]), face: 'out', fan: 0.9, el: [0.1, 0.4], droop: 0.35 })), { ...leaves('trunk', 4), t: [0.3, 1] }, { ...leaves('strand', 3), t: [0.4, 1] }],          // (along the beams' faces the leaves hang down them: summer's ragged green edge)          // (a leaf rule is on one kind of stem)
          flowers: { ...flowers, sizeK: 1.6, longK: [1.2, 2.6] }, leafSeason: [[0.2, 0.12], [1, 0.3], [1.5, 1], [2, 1]], low: { potato: { keepN: 0.55 } } };
      }
      if (k === 'wall') return {          // (FLORA VINES FIX: trained along the wall in tiers, a curtain of chains hanging under each)
        axes: [
          { ...trunk, climb: true, n: 2, footSpread: 0.08, el: [1.45, 1.55], len: [S.h * 0.9, S.h * 0.95], segs: 12, strength: 0.4, wander: 0.05 },
          { tag: 'arm', on: 'trunk', guide: 'arms', cling: true, n: 3, t: 'guide', r0: [0.032, 0.038], r1: 0.016, len: [1.6, 2.0], segs: 10, sides: 5, minSides: 3, wander: 0.08, level: 1, keep: true, at: 0.25, full: 0.8, allSegs: true, whole: true, ...NOBEND },
          { tag: 'spur', on: 'arm', cling: true, n: [4, 5], t: [0.15, 0.95], el: [0.5, 1.1], arrange: 'random', len: [0.18, 0.32], rOf: 0.55, r1: 0.005, segs: 2, sides: 3, strength: 0.05, wander: 0.3, level: 2, at: 0.4, full: 0.9, ...NOBEND },
          { tag: 'shoot', on: 'arm', n: [2, 3], t: [0.2, 1], away: 1.2, el: [0.3, 0.9], arrange: 'random', len: [0.35, 0.6], rOf: 0.4, r1: 0.003, segs: 2, sides: 3, strength: 0.1, sag: [0.3, 0.6], wander: 0.15, dodge: true, level: 2, at: 0.55, full: 0.95 },          // (summer's leafy shoots standing out from the wall)
          { ...racemes('arm'), n: [17, 19], t: [0.1, 1], even: true, away: 0.9, el: [-1.0, -0.6] },          // (shoulder to shoulder under each tier)
          { ...racemes('spur'), n: 1, t: [0.5, 1] },
        ],
        foliage: [{ ...leaves('arm', 14), face: 'out', fan: 0.9, el: [0.15, 0.45], droop: 0.35 }, leaves('spur', 3), { ...leaves('shoot', 7), face: undefined, el: [0.3, 0.9], droop: 0.45 }, { ...leaves('trunk', 5), t: [0.25, 1], face: undefined, el: [0.3, 0.8] }],
        flowers: { ...flowers, sizeK: 1.4, longK: [0.7, 1.7] }, leafSeason: [[0.2, 0.12], [1, 0.3], [1.5, 1], [2, 1]] };
      const H = k === 'post' ? S.h : 0.5;
      return {          // (up a post, a bush of it at the top; with nothing to climb, a low heap of stems)
        axes: [
          { ...trunk, ...(k === 'post' ? { guide: 'up', twine: { turns: 0.6, jitter: 0.6 }, len: [H, H] } : { climb: true, pull: 'out', el: [0.15, 0.4], len: [1.0, 1.4], strength: 0.3, wander: 0.2 }), segs: 14 },
          { tag: 'cane', on: 'trunk', n: [5, 7], t: [0.55, 1], spread: 1.0, lift: 0.15, len: [0.9, 1.4], rOf: 0.5, r1: 0.005, segs: 5, sides: 3, strength: -0.05, sag: [0.1, 0.3], wander: 0.3, level: 1, at: 0.3, full: 0.85, dodge: true },
          { ...racemes('cane'), n: [6, 9], t: [0.6, 1], level: 2 },          // (out along its arching canes, clear of the post: a fountain of chains)
        ],
        foliage: [leaves('cane', 10), { ...leaves('trunk', 4), t: [0.5, 1] }], flowers: k === 'post' ? { ...flowers, longK: [1, 1.7] } : flowers };
    } } }));
}

// GRAPEVINE: a gnarled shaggy trunk up a stake to the lowest wire, two arms trained along it (a vineyard row), green canes
// standing up from the arms between the higher wires with curling tendrils and big lobed leaves, bunches hanging under the
// arms going from small and green to purple; red and gold in autumn, bare canes in winter. Or over a pergola, its canes
// lying across the top, its bunches hanging down through the rafters. It is seen as rows, so one copy is one stretch of a
// row and copies set end to end make it.
function grapevine() {
  return finish(base({ id: 'grapevine', label: 'Grapevine', height: 1.7, quality: { potato: 560, normal: 2200, gaming: 5000 }, floor: { leaves: 0.35 },
    wood: { bark: 'fibre', a: '#4a3a2c', b: '#8a7458' }, leaf: { a: '#2c4a1e', b: '#6a8c3c', c: '#6a6a34', mute: 0, autumn: { turn: 0.75, a: '#7a2a1a', b: '#d29a2a', mix: [['#6a1e16', '#c0442a', 1], ['#7a5a16', '#d8aa2e', 1.2]], drop: [0.6, 1] } },
    wind: { sway: 0.5, flutter: 0.8 }, light: { mix: 0.5, dark: 0.45 },
    vine: { on: ['wires', 'pergola'], heapH: 0.55, grow: (S) => {
      const k = S.kind, cane = { tag: 'cane', n: [4, 6], t: [0.1, 0.95], r0: 0.008, r1: 0.004, segs: 5, sides: 3, wander: 0.12, level: 2, at: 0.3, full: 0.85, wood: { bark: 'flesh', a: '#5a6a2c', b: '#8a8a4a' } };
      const tendril = { tag: 'tendril', on: 'cane', n: 1, t: [0.45, 0.9], el: [-0.2, 0.5], len: [0.06, 0.1], r0: 0.0016, r1: 0.001, segs: 3, sides: 3, strength: 0, wander: 0.2, sag: [2.6, 3.4], sagPow: 1.4, level: 3, at: 0.5, full: 0.95, wood: { bark: 'flesh', a: '#6a7a34', b: '#9a9a5a' } };
      const bunch = { tag: 'bunch', on: 'cane', dodge: true, away: 0.5, n: [2, 3], t: [0.2, 0.4], el: [-0.9, -0.5], pull: 'down', strength: 0.7, len: [0.07, 0.1], r0: 0.004, r1: 0.003, segs: 1, sides: 3, wander: 0, level: 3, at: 0.45, full: 0.85 };          // (its short stalk, out from the cane and over, so the bunch hangs beside the cane, not round it)
      const leaves = (more) => ({ type: 'leaves', on: 'cane', n: 22, t: [0.04, 1], cells: ['grapeLeaf'], size: [0.22, 0.3], aspect: 1, el: [0.3, 0.9], droop: 0.25, arrange: 'alternate', ...more });
      const flowers = { flower: 'grapes', on: ['bunch'], share: 1, from: 0.5, hang: 0.4, sizeK: 1.8, picked: 0.6 }, mapTop = 2, low = { potato: { leafN: 0.7, leafS: 1.2, keepN: 0.8 }, map: { leafN: 0.3, leafS: 1.6, keepN: 0.6 } };          // (far off a vineyard row is still its leafy canes)
      const wood = { tag: 'trunk', n: 1, r0: [0.05, 0.065], r1: 0.034, youngR: 0.18, sides: 7, minSides: 4, level: 0, keep: true, at: 0, full: 0.5, bulge: 0.15, ...NOBEND };
      if (k === 'wires') return {
        axes: [
          { ...wood, guide: 'trunk', twine: { r: 0.024, turns: 0.15 }, len: [2, 2], segs: 6, wander: 0.03 },
          { tag: 'arm', on: 'trunk', guide: 'cordon', n: 2, min: 2, t: [1, 1], rOf: 0.8, r1: 0.016, len: [S.len * 0.5, S.len * 0.5], segs: 8, sides: 5, minSides: 3, wander: 0.025, level: 1, keep: true, at: 0.2, full: 0.6, allSegs: true, ...NOBEND },
          { ...cane, on: 'arm', n: [7, 9], el: [1.1, 1.45], spread: undefined, len: [0.75, 1.15], strength: 0.3, sag: [0.3, 0.7], sagPow: 3 },
          tendril, { ...bunch, on: 'arm', n: [7, 8], t: [0.08, 0.96], away: 0, el: [-1.5, -1.1], len: [0.04, 0.09], strength: 0.9 },          // (FLORA VINES FIX: hanging from the cordon in the open zone under the leaves, along the lowest wire)
        ],
        foliage: [leaves({ t: [0.22, 1] }), leaves({ on: 'trunk', n: 3, t: [0.6, 1], size: [0.14, 0.2] })], flowers: { ...flowers, hang: 0.85, sizeK: [0.75, 1.05], longK: [1.0, 1.75] }, mapTop, low };          // (the canes' first hand bare: the fruit zone open, as a vineyard's is kept)          // (a few on the trunk's top, so a young vine below its wire has leaves)
      if (k === 'pergola') {          // (FLORA VINES FIX: a thick green roof: its arms along the beams and every other rafter, canes across the top between them, leafy shoots standing up and arching over the edges, bunches hanging under it, seen from below and from the side)
        const every = Math.ceil(S.guides.rafters.length / 2), arm = { tag: 'arm', on: 'trunk', guide: 'beams', n: 1, min: 1, t: [1, 1], r0: [0.034, 0.04], r1: 0.02, len: [6.5, 6.5], segs: 12, sides: 4, minSides: 3, cling: true, wander: 0.02, level: 1, keep: true, at: 0.2, full: 0.7, allSegs: true, whole: true, mapCorners: false, ...NOBEND };
        return {
          axes: [
            { ...wood, guide: 'up', len: [2.4, 2.4], youngLen: 0.3, segs: 10, wander: 0.02 },
            arm, { ...arm, tag: 'arm2', guideFrom: 1, r0: [0.03, 0.034], at: 0.3 },
            { tag: 'rafter', on: 'arm', guide: 'rafters', guideStep: 2, t: 'guide', n: every, min: every, rOf: 0.55, r1: 0.01, len: [2.5, 2.7], segs: 5, sides: 3, minSides: 3, cling: true, wander: 0.02, level: 2, keep: true, at: 0.3, full: 0.8, allSegs: true, mapCorners: false, ...NOBEND },
            { ...cane, on: 'rafter', cling: true, n: [3, 4], t: [0.15, 0.95], arrange: 'ranks', frame: 'parent', el: [0.1, 0.45], len: [0.5, 0.8], segs: 3, strength: 0, wander: 0.25, level: 3, ...NOBEND },
            { ...cane, tag: 'shoot', on: 'rafter', n: [3, 4], t: [0.15, 1], el: [0.5, 1.15], arrange: 'random', len: [0.45, 0.75], segs: 3, strength: 0.1, sag: [0.3, 0.6], wander: 0.15, level: 3 },          // (leafy shoots standing up off the roof and arching over: the green roof seen from the side)
            { ...cane, tag: 'edge', on: 'rafter', n: 2, t: [0.13, 0.17], frame: 'parent', arrange: 'ranks', el: [-1.45, -1.15], len: [0.6, 0.95], pull: 'down', strength: 0.35, sag: [0.4, 0.8], wander: 0.12, level: 3 },          // (over the front edge, out past the rafters' ends and down)
            { ...cane, tag: 'edge', on: 'rafter', n: 2, t: [0.93, 1], frame: 'parent', arrange: 'ranks', el: [-0.1, 0.3], len: [0.6, 0.95], pull: 'down', strength: 0.35, sag: [0.4, 0.8], wander: 0.12, level: 3 },          // (and over the back edge)
            { ...bunch, n: 1, t: [0.3, 0.8], level: 4 },          // (hanging through the gaps between the rafters)
            { ...bunch, on: 'arm', n: [5, 6], t: [0.12, 0.95], even: true, away: 0.6, el: [-1.5, -1.2], len: [0.05, 0.07], strength: 0.9, level: 2 },          // (along the front beam, seen from the side)
            { ...bunch, on: 'arm2', n: [4, 5], t: [0.58, 0.98], even: true, away: 0.6, el: [-1.5, -1.2], len: [0.05, 0.07], strength: 0.9, level: 2 },
          ],
          foliage: [leaves({ n: 12, face: 'out', fan: Math.PI, el: [0.05, 0.45], droop: 0.12 }), leaves({ on: 'shoot', n: 9, t: [0.15, 1] }), leaves({ on: 'edge', n: 9, t: [0.1, 1], el: [0.2, 0.8], droop: 0.3 }), leaves({ on: 'rafter', n: 12, face: 'out', fan: Math.PI, el: [0.05, 0.45], droop: 0.12, size: [0.26, 0.34] }), leaves({ on: 'trunk', n: 3, t: [0.6, 1], size: [0.14, 0.2] })],
          flowers: { ...flowers, hang: 0.85, sizeK: [0.75, 1.05], longK: [1.0, 1.75] }, mapTop, low };
      }
      return {          // (nothing to climb: a sprawl of canes over a low heap)
        axes: [{ ...wood, r0: [0.035, 0.05], r1: 0.028, climb: true, pull: 'out', n: 2, el: [0.2, 0.4], len: [0.8, 1.1], segs: 6, strength: 0.3, wander: 0.2 },
          { ...cane, on: 'trunk', cling: true, spread: 1.2, lift: 0, len: [0.6, 1.0], strength: 0, wander: 0.3, lowSegs: 4, ...NOBEND }, tendril, { ...bunch, away: 0, el: [0.1, 0.5] }],
        foliage: [leaves({ face: 'out', fan: Math.PI, el: [0.1, 0.5], droop: 0.1 }), leaves({ on: 'trunk', n: 4, t: [0.4, 1], size: [0.14, 0.2], face: 'out', fan: Math.PI, el: [0.1, 0.5], droop: 0.1 })], flowers: { ...flowers, hang: 0, sizeK: 1 }, mapTop, low: { ...low, potato: { keepN: 1, leafN: 0.55, leafS: 1.15 } } };          // (a few on the old wood too: a cutting's first leaves; at Potato a heap keeps all its canes, so it keeps its height)
    } } }));
}

// JUNGLE LIANA: thick woody rope stems, two to four twisted round each other, up from the ground to a limb high in one tree,
// over it, looping down and up to a limb of the next, over that and hanging down; thinner stems hanging from the loop toward
// the ground; a few big heart leaves along them and thin aerial roots hanging (for the dinosaur game's jungle)
function liana() {
  return finish(base({ id: 'liana', label: 'Jungle liana', height: 8, quality: { potato: 600, normal: 2300, gaming: 5000 }, floor: { leaves: 0.4 },
    wood: { bark: 'oak', a: '#4a3826', b: '#8e6e4c' }, leaf: { a: '#1e3e1c', b: '#4e7a36', c: '#5a5a34', mute: 0 },
    wind: { sway: 0.6, flutter: 0.4 }, light: { mix: 0.5, dark: 0.45 },
    vine: { on: ['hang'], heapH: 0.55, grow: (S) => {
      const hangs = S.kind === 'hang', G = S.guides;
      const rope = { tag: 'rope', n: 3, min: 1, r0: [0.07, 0.095], r1: 0.05, youngR: 0.2, sides: 6, minSides: 3, stagger: true, level: 0, keep: true, at: 0, full: 0.7, allSegs: true };
      if (!hangs) return {          // (nothing to climb: a coil of rope lying on the ground)
        axes: [{ ...rope, r0: [0.045, 0.065], r1: 0.03, climb: true, pull: 'out', el: [0.1, 0.3], len: [1.6, 2.4], segs: 10, mapSegs: 5, strength: 0.3, wander: 0.15 }],
        foliage: [{ type: 'leaves', on: 'rope', n: 9, t: [0.3, 1], cells: ['heartLeaf'], size: [0.2, 0.3], aspect: 0.85, el: [-0.2, 0.6], droop: 0.35, arrange: 'alternate' }],
        low: { potato: { stemN: 0.67 }, map: { stemN: 0.34 } } };
      // (FLORA VINES FIX: an old liana between two trees is several brown ropes, thick as a leg down to an arm: the first,
      // three strands twisted together, winds once round tree A's trunk, runs out over a limb and loops across to tree B,
      // over a limb there and down; a second of two strands loops back the other way, deeper; two single ropes fall
      // straight from high limbs to the ground and lie there in a coil. Its few big leaves are up where the light is, by
      // the limbs; thin roots hang from the loops)
      const at = (g, k) => { const L = g[k][0], P = L.pts, cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); return (L.held || []).filter((h) => P[h][1] > 2.5).map((h) => cum[h] / cum[cum.length - 1]); };          // (where along its line a rope lies over a limb: high up, in the light)
      const leafAt = (on, ts, n, w) => ts.map((t) => ({ type: 'leaves', on, n, t: [Math.max(0, t - w), Math.min(1, t + w)], cells: ['heartLeaf'], size: [0.26, 0.38], aspect: 0.85, el: [-0.3, 0.6], droop: 0.4, arrange: 'random' }));
      const twist = (r, turns) => ({ r, turns, jitter: 0.25 });
      return {
        axes: [
          { ...rope, n: 2, guide: 'rope', twine: twist(0.06, 0.28), r0: [0.075, 0.085], r1: 0.055, len: [80, 80], youngLen: 0.12, segs: 36, sides: 5, hang: true, swing: 0.2, bend: 0.1 },
          ...(G.loops ? [{ ...rope, tag: 'loop', guide: 'loops', guideStep: 0, noMap: true, n: 2, twine: twist(0.045, 0.3), r0: [0.05, 0.056], r1: 0.036, len: [80, 80], youngLen: 0.1, segs: 26, sides: 4, hang: true, swing: 0.25, bend: 0.1, at: 0.25, full: 0.8 }] : []),
          ...(G.falls ? [{ ...rope, tag: 'fall', guide: 'falls', noMap: true, n: G.falls.length, min: 1, r0: [0.035, 0.085], r1: 0.035, len: [40, 40], youngLen: 0.1, segs: 12, sides: 5, wander: 0.06, hang: true, swing: 0.3, bend: 0.1, at: 0.4, full: 0.9 }] : []),
          { tag: 'drop', on: 'rope', guide: 'drops', t: 'guide', n: 1, min: 1, rOf: 0.4, r1: 0.016, len: [6, 6], segs: 6, sides: 4, minSides: 3, wander: 0.15, hang: true, swing: 0.6, level: 1, keep: true, at: 0.4, full: 0.9, allSegs: true },
          { tag: 'root', on: ['rope', 'loop'], noMap: true, n: [1, 2], t: [0.45, 0.75], el: [-1.55, -1.4], pull: 'down', strength: 0.6, len: [0.8, 2.4], r0: 0.004, r1: 0.002, segs: 5, sides: 3, wander: 0.04, hang: true, swing: 1.5, level: 1, at: 0.5, full: 1, dodge: true },
        ],
        foliage: [
          ...leafAt('rope', at(G, 'rope').slice(0, 2), 4, 0.05),
          ...(G.loops ? leafAt('loop', at(G, 'loops').slice(0, 2), 3, 0.05) : []),
          ...(G.falls ? [{ type: 'leaves', on: 'fall', n: 4, t: [0.02, 0.2], cells: ['heartLeaf'], size: [0.26, 0.36], aspect: 0.85, el: [-0.3, 0.6], droop: 0.4, arrange: 'random' }] : []),
          { type: 'leaves', on: 'drop', n: 3, t: [0.05, 0.5], cells: ['heartLeaf'], size: [0.2, 0.28], aspect: 0.85, el: [-0.2, 0.5], droop: 0.35, arrange: 'alternate' },
        ],
        low: { potato: { stemN: 0.67 }, map: { stemN: 0.34 } },          // (far off, two strands of each rope and then one: its loops between the trees are what read)
      };
    } } }));
}

// MORNING GLORY: a thin green twining stem winding up its strings, a post or the rails of a fence (anticlockwise, as the real
// one twines), covered in heart-shaped leaves on long stalks and wide blue-violet funnels with white throats facing up and
// out; an annual: frost browns its leaves and leaves the dead stems on their support
function morningGlory() {
  return finish(base({ id: 'morningGlory', label: 'Morning glory', height: 1.9, quality: { potato: 340, normal: 2000, gaming: 3400 }, floor: { leaves: 0.2 },
    wood: { bark: 'flesh', a: '#4e6a2a', b: '#7a8a44', autumn: { a: '#5a4a30', b: '#8a7a5a' } }, leaf: { a: '#2a4c20', b: '#64903e', c: '#5a6a2a', mute: 0, autumn: { turn: 0.6, a: '#5a5428', b: '#9a8a4a', drop: [0.5, 1] } },
    wind: { sway: 0.6, flutter: 0.9 }, light: { mix: 0.5, dark: 0.4 },
    vine: { on: ['wires', 'post'], heapH: 0.4, grow: (S) => {
      const k = S.kind, strings = k === 'wires' && S.look === 'strings', top = k === 'wires' ? S.heights[S.heights.length - 1] : k === 'post' ? S.h : 0.4;
      const stem = { tag: 'stem', r0: 0.0035, r1: 0.002, youngR: 0.5, sides: 3, minSides: 3, level: 0, keep: true, at: 0, full: 0.7, ...NOBEND };
      const axes = k === 'post' ? [{ ...stem, guide: 'up', n: 3, min: 1, twine: { turns: 1.2, jitter: 1 }, len: [top * 0.85, top], youngLen: 0.1, segs: 36, allSegs: true }]
        : strings ? [{ ...stem, guide: 'strings', n: S.guides.strings.length, min: 1, twine: { turns: 3, jitter: 1 }, len: [top * 0.8, top * 1.05], youngLen: 0.1, segs: 18 }]
        : k === 'wires' && S.atPost ? [{ ...stem, guide: 'up', n: 3, min: 1, twine: { turns: 1.2, jitter: 1 }, len: [top * 0.9, top * 1.1], youngLen: 0.1, segs: 14, allSegs: true },
          { ...stem, tag: 'along', on: 'stem', guide: 'lines', t: 'guide', n: 1, min: 1, twine: { turns: 0.8, jitter: 1 }, len: [S.len * 0.5, S.len * 0.9], youngLen: 0.1, segs: 16, allSegs: true, level: 1 }]
        : k === 'wires' ? [{ ...stem, guide: 'lines', n: S.guides.lines.length, min: 1, twine: { turns: 2.2, jitter: 1 }, len: [S.len * 0.5 + 0.6, S.len * 0.5 + 1.1], youngLen: 0.1, segs: 30 }]
        : [{ ...stem, climb: true, pull: 'out', n: 7, el: [0.1, 0.35], len: [0.8, 1.3], youngLen: 0.15, strength: 0.3, wander: 0.3, segs: 12 }];
      const stems = [...new Set(axes.map((a) => a.tag))];
      axes.push(...stems.map((on) => ({ tag: 'stalk' + on, on, n: [4, 6], t: [0.3, 1], el: [0.5, 1.1], len: [0.05, 0.08], r0: 0.0016, r1: 0.0012, segs: 2, sides: 3, strength: 0.6, wander: 0, dodge: true, level: 1, at: 0.5, full: 0.9 })));          // (each flower on its own stalk standing out from the leaves)
      return {
        axes,
        foliage: stems.map((on) => ({ type: 'leaves', on, n: 70, t: [0.04, 1], cells: ['heartLeaf'], size: [0.16, 0.22], aspect: 0.95, el: [0.4, 0.9], droop: 0.2, arrange: 'alternate', sizeRamp: [1, 0.75] })),
        flowers: { flower: 'morningGlory', on: stems.map((on) => 'stalk' + on), share: 1, from: 0.45 } };
    } } }));
}

export function vineRecipes({ ivyParts }) {
  return [ivy(ivyParts), wisteria('wisteria', 'Wisteria', 'wisteria'), wisteria('wisteriaWhite', 'Wisteria (white)', 'wisteriaWhite'), grapevine(), liana(), morningGlory()];
}
