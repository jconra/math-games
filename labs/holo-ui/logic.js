// THE PLAIN SUMS BEHIND THE SCREENS (nothing drawn here, so the tests can run it): what things are and weigh, how like
// things stack, the one weight against its limit, the storage bar's pieces, which axe is best, what a tree gives, the
// question on its card, how hunger slows a walk, and a planned fence.
//   A store is { slots: [{ id, n } | null, ...], limit: pounds }.

export const ITEMS = {
  wood: { name: 'Wood', lb: 5, does: 'Posts, rails and walls. Fuel for a fire.' },
  stone: { name: 'Stone', lb: 4, does: 'Walls, footings and tool heads.' },
  fibre: { name: 'Fibre', lb: 0.25, does: 'Twists into rope.' },
  berries: { name: 'Berries', lb: 0.1, does: 'Food for you, and for plant eaters.', use: 'food', gives: 5, word: 'Eat' },
  spear: { name: 'Spear', lb: 4, does: 'Keeps a raptor at arm\'s length.', use: 'hold', tool: 'spear', tier: 1, one: true },
  axe: { name: 'Stone axe', lb: 3, does: 'Fells a tree.', use: 'hold', tool: 'axe', tier: 1, one: true },
  ironaxe: { name: 'Iron axe', lb: 4, does: 'Fells a tree. Better than stone.', use: 'hold', tool: 'axe', tier: 2, one: true },
  skin: { name: 'Water skin', lb: 4, does: 'Carries clean water.', use: 'drink', gives: 25, word: 'Drink', keeps: true, one: true },
  hide: { name: 'Hide', lb: 3, does: 'Straps, grips and saddles.' },
  rope: { name: 'Rope', lb: 1, does: 'Lashes a fence together.' },
  ore: { name: 'Iron ore', lb: 8, does: 'Goes to the smelter for iron.' },
};
// the order things lie along the storage bar, so a piece never jumps about as others come and go
export const ORDER = ['wood', 'stone', 'ore', 'hide', 'rope', 'fibre', 'berries', 'skin', 'spear', 'axe', 'ironaxe'];
// the ten he wants to go over the icons for
export const TEN = ['wood', 'stone', 'fibre', 'berries', 'spear', 'axe', 'skin', 'hide', 'rope', 'ore'];

const tidy = (v) => Math.round(v * 100) / 100;
export const store = (limit, size, list = []) => { const s = { limit, slots: Array(size).fill(null) }; for (const [id, n] of list) add(s, id, n); return s; };
export const count = (s, id) => s.slots.reduce((a, q) => a + (q && q.id === id ? q.n : 0), 0);
export const weight = (s) => tidy(s.slots.reduce((a, q) => a + (q ? q.n * ITEMS[q.id].lb : 0), 0));
// how many more of a thing fit: by the weight left, and by there being a slot for it
export function room(s, id) {
  if (!s.slots.some((q) => !q || q.id === id)) return 0;
  return Math.max(0, Math.floor((s.limit - weight(s)) / ITEMS[id].lb + 1e-6));
}
// put n in: onto the stack of its kind if there is one, else in the first empty slot. Gives how many went in
export function add(s, id, n) {
  const k = Math.min(n, room(s, id)); if (k <= 0) return 0;
  const at = s.slots.find((q) => q && q.id === id);
  if (at) at.n += k; else s.slots[s.slots.indexOf(null)] = { id, n: k };
  return k;
}
// how many of n more would fit once everything on its way in has landed (coming: [{ id, n }, ...]): what is promised a place is never lost to
// a second thing picked up before it is in
export function fits(s, id, n, coming = []) {
  const s2 = { limit: s.limit, slots: s.slots.map((q) => q && { ...q }) }; for (const c of coming) add(s2, c.id, c.n);
  return Math.min(Math.max(0, n), room(s2, id));
}
export function take(s, i, n = Infinity) {
  const q = s.slots[i]; if (!q) return null;
  const k = Math.min(n, q.n); q.n -= k; if (!q.n) s.slots[i] = null;
  return { id: q.id, n: k };
}
// a whole stack across to the other store, or as many as fit: { id, n, left }
export function move(from, to, i) {
  const q = from.slots[i]; if (!q) return null;
  const n = add(to, q.id, q.n), id = q.id; if (n) take(from, i, n);
  return { id, n, left: from.slots[i] ? from.slots[i].n : 0 };
}
// the storage bar's pieces: one a kind, in ORDER, as long as its weight's share of the limit: [{ id, lb, from, to }]
export function segments(s, extra = {}) {
  const out = []; let at = 0;
  for (const id of ORDER) {
    const lb = tidy(count(s, id) * ITEMS[id].lb + (extra[id] || 0)); if (lb <= 0) continue;
    out.push({ id, lb, from: at / s.limit, to: (at + lb) / s.limit }); at += lb;
  }
  return out;
}
// the best tool of a kind among what is carried ("it will automatically get your best axe"), or null
export function bestTool(s, tool) {
  let best = null;
  for (const q of s.slots) if (q && ITEMS[q.id].tool === tool && (!best || ITEMS[q.id].tier > ITEMS[best].tier)) best = q.id;
  return best;
}

// the tools behind the number keys, in the same order whatever slot each is in: five places, the empty ones null
export const HANDY = ['spear', 'axe', 'ironaxe'];
// (the best of each kind only: with both axes in the pack the stone one waits there, and its key is the next tool's)
export const toolsIn = (s, places = 5) => { const have = HANDY.filter((id) => count(s, id) && bestTool(s, ITEMS[id].tool) === id); return Array.from({ length: Math.max(places, Math.min(9, have.length)) }, (_, i) => have[i] || null); };          // (five places, and up to nine for whoever has more: the number keys)

// ── a tree ──
export const CHOPS_AN_INCH = 3;
export const chopsFor = (radius) => CHOPS_AN_INCH * 2 * radius;
// (one swing seen does this many chops' worth, so a tree is a few heavy swings: the game's maker's choice, 2026-12-24. The
// question on the card is asked at the player's own level, so it may count 3 chops or 300. One rule for them all: 3 to a swing,
// never fewer than 2 swings nor more than 6, each then worth less or more, so a tree of more chops never takes fewer blows)
export const CHOPS_A_SWING = 3, swingsFor = (chops) => Math.max(2, Math.min(6, Math.round(chops / CHOPS_A_SWING)));
// What a tree gives: one log for every inch across. It does not ask whether math is on: two ways to play, one yield
export const woodFrom = (tree) => 2 * tree.radius;
// (the question on its card, its answers and its Help: mathwood-valley/src/math/gathering.js)

// ── hunger and thirst ── (food and drink 0 to 100: hungry, or thirsty, under 40; under 25 the walk slows, down to half pace at nothing)
export const HUNGRY = 40, VERY = 25;
export const pace = (food) => (food >= VERY ? 1 : 0.5 + 0.5 * Math.max(0, food) / VERY);
export const hungerWord = (food) => (food >= HUNGRY ? '' : food >= VERY ? 'Hungry' : 'Very hungry');
// thirst the same way (the game's maker: "the same as hunger: a sign says so, and you walk slower until you drink"): the same two marks; pace(drink)
export const thirstWord = (drink) => (drink >= HUNGRY ? '' : drink >= VERY ? 'Thirsty' : 'Very thirsty');
// how much of your pace is left, hungry or thirsty: whichever is worse
export const paceOf = (vital) => Math.min(pace(vital.food), pace(vital.drink ?? 100));

// ── planning a fence ── (the sums of the fence in the first screens: a post every 2 m at most, three rails between
// posts; a log makes 2 posts or 3 rails; a rope a post)
export const BAY = 2;
export const snap = (p, step = 1) => [Math.round(p[0] / step) * step + 0, Math.round(p[1] / step) * step + 0];
export function sides(points, closed) {
  const out = []; for (let i = 0; i + 1 < points.length + (closed && points.length > 2 ? 1 : 0); i++) out.push([points[i], points[(i + 1) % points.length]]);
  return out;
}
export const long = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export function fence(points, closed = false) {
  const S = sides(points, closed), bays = S.reduce((n, s) => n + (long(s) < 0.05 ? 0 : Math.max(1, Math.ceil(long(s) / BAY - 1e-6))), 0);
  const posts = bays ? bays + (closed && points.length > 2 ? 0 : 1) : points.length, rails = bays * 3;
  return { length: tidy(S.reduce((n, s) => n + long(s), 0)), posts, rails, logs: Math.ceil(posts / 2 + rails / 3), rope: posts };
}
// where the posts of one side stand
export function postsAlong(side) {
  const n = Math.max(1, Math.ceil(long(side) / BAY - 1e-6)), [a, b] = side;
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
}
// BESIDE, NEVER OVER: a card so wide hangs right of all that is between a and b, or left of it where only there is room; edge: how far from the picture's middle its side is, all in the same
// measure. In a picture so small that neither side has room it is drawn smaller, down to `small`. side: already settled (1 right, -1 left). -> { side, at: where its middle hangs, fit: how much of its size }
// does a line of light lie over any of these: [x, y, half its width, half its height], pixels from the middle of the screen, y up
export const laid = (list, [x, y, w, h], gap = 6) => (list || []).some((q) => Math.abs(q[0] - x) < q[2] + w + gap && Math.abs(q[1] - y) < q[3] + h + gap);
// WHERE A RING HANGS, seen from the eye, in metres at its own distance (x to the right, y up): beside the thing (x, half as wide as `wide`), and never over whoever works at it, `who` { x, wide, top }: their
// middle, half their width with the arms and the tool, and the top of their head; null: nobody in the way. r: the ring's own half; most: how far out its middle can go and be on the screen; side: where it
// hangs already (1 right, -1 left, 0 not yet). -> { x, up: how much higher than asked, side }. On the side that takes it least far from the thing; no room on either: over the head
export function ringBeside({ x, y, wide = 0, r, who = null, most = Infinity, side = 0 }) {
  const gap = r * 1.23, own = [x - wide - gap, x + wide + gap], at = (s) => { let q = own[s > 0 ? 1 : 0]; if (who && y - r < who.top && s * (q - who.x) < who.wide + r) q = who.x + s * (who.wide + r); return q; };
  const fit = (s) => Math.max(0, s * at(s) - most) <= r * 0.25, far = (s) => Math.abs(at(s) - x), pick = side && fit(side) ? side : [1, -1].filter(fit).sort((a, b) => far(a) - far(b) - (a === 1 ? 0.05 * r : 0))[0];
  if (pick) return { x: Math.max(-most, Math.min(most, at(pick))), up: 0, side: pick }; const s = side || 1; return who ? { x: Math.max(-most, Math.min(most, who.x)), up: Math.max(0, who.top + r * 1.1 - y), side: s } : { x: Math.max(-most, Math.min(most, at(s))), up: 0, side: s };
}
export function hangBeside(a, b, wide, gap, edge, side = 0, small = 0.8) {
  const right = edge - (b + gap), left = (a - gap) + edge; side ||= right < wide && left > right ? -1 : 1; const fit = Math.max(small, Math.min(1, (side > 0 ? right : left) / wide));
  return { side, fit, at: side > 0 ? b + gap + wide * fit / 2 : a - gap - wide * fit / 2 };
}
