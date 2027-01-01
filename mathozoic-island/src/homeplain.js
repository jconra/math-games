// THE WAY HOME, WORKED OUT: plain data in, plain data out, no page and no three.js (tests/home.test.mjs). home.js, homepage.js, homejobs.js, homegifts.js and homeroom.js do what it says.
import { has } from '../../labs/holo-ui/type.js?v=4';
import { HOME } from './rules_home.js?v=12';
import { READY, JOBS, NAMES, WELCOME } from './letters.js?v=2';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
// what the save had of it, made into something this build can go on with
export function tidy(o) {
  const q = o && typeof o === 'object' ? o : {}, n = (v, m = 1e6) => (Number.isFinite(v) ? clamp(Math.round(v), 0, m) : 0), S = { door: !!q.door, sent: null, read: !!q.read, job: n(q.job, JOBS.length), found: q.found && typeof q.found === 'object' ? q.found : null, way: !!q.way, stays: !!q.stays, name: str(q.name, HOME.nameLongest), trips: n(q.trips), home: !!q.home, spots: q.spots && typeof q.spots === 'object' ? q.spots : {}, treeDay: Number.isFinite(q.treeDay) ? q.treeDay : undefined, pic: str(q.pic, 40000), base: str(q.base, 60000), asked: str(q.asked, 40), gifts: Array.isArray(q.gifts) ? q.gifts.filter((g) => typeof g === 'string') : [] };
  if (q.sent && typeof q.sent === 'object') S.sent = { id: str(q.sent.id, 12) || 'own', text: str(q.sent.text, HOME.longest), day: n(q.sent.day), hour: n(q.sent.hour, 24) }; if (!S.sent) { S.read = false; S.job = 0; S.found = null; } if (!S.read) S.job = 0; S.gifts = sentTo(S); return S;
}
// everything home has sent by now, whatever became of the moment it came in: the picture once their first answer is read, one thing for each answer sent (a page shut in those seconds loses none of it)
export const sentTo = (S) => [...new Set([...S.gifts, ...(S.read ? ['photo'] : []), ...JOBS.slice(0, S.job).map((j) => j.gift)])];
// what is drawn again when the window has another shape (a phone turned): the slides or the page, if that is what is up. Over a question, and while the machine runs, nothing is
export const drawnAgain = (kind) => (kind === 'slides' ? 'slide' : kind === 'page' ? 'page' : null);
// what the view from above (P) may do about what is up here: 'none' nothing is, 'shut' it can be put away, 'hold' it must be waited for: the machine runs, or you are on the way through, or at home
export const lets = ({ kind = null, inside = false, crossing = false } = {}) => (inside || crossing || kind === 'crack' || kind === 'way' ? 'hold' : kind ? 'shut' : 'none');
// how far the story has come: 'quiet' (nothing sent), 'waiting', 'calling' (there is an answer nobody has read), 'job' (they have asked for something), 'free'. light: it is always day here
export function stepOf(S, { day, hour, light = false }) { if (!S.sent) return 'quiet'; if (!S.read) { const d = day - S.sent.day; if (light) return d * 24 + hour - (S.sent.hour || 0) >= HOME.answers.light ? 'calling' : 'waiting'; return d > HOME.answers.days || (d === HOME.answers.days && hour >= HOME.answers.from) ? 'calling' : 'waiting'; } return S.job < JOBS.length ? 'job' : 'free'; }
// a message as it can be written in light: big letters, and only such as the holograms have
export const cleanWords = (s, most = HOME.longest) => [...String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019`]/g, "'").toUpperCase()].filter((c) => has(c)).join('').replace(/\s+/g, ' ').trimStart().slice(0, most);

// WHAT IS ON THE DESK'S PAGE: contentOf(S) -> { title, big, nums: [{ n, label, hot }], lines, options: [{ id, text, off }] }
//   S: { page: 'main' | 'way' | 'letters' | 'names', step, light, have, job, ready, sent, wayOpen, name, typed, letters }
const N = HOME.power, num = (n, label, hot = false) => ({ n, label, hot });
export function contentOf(S) {
  const opt = (id, text, off = false) => ({ id, text, off }), more = (need) => Math.max(0, need - S.have), needs = (need, what) => [num(need, what), num(S.have, 'your base makes', S.have >= need), ...(more(need) ? [num(more(need), 'more to go', true)] : [])];
  if (S.typed != null) return { title: S.page === 'names' ? 'A name for your lab' : 'Your message', big: '', typed: S.typed, lines: [], options: [opt('done', 'Done', !S.typed.trim()), opt('untype', 'Back')] };
  if (S.page === 'pick') return { title: 'Send a message home', big: 'What do we say?', lines: [], options: [...READY.map((r) => opt('say:' + r.id, r.text)), opt('write', 'Write your own')] };
  if (S.page === 'names') return { title: 'A name for your lab', big: 'What is it called?', lines: [], options: [...NAMES.map((n, i) => opt('name:' + i, n)), opt('write', 'Another name'), opt('back', 'Back')] };
  if (S.page === 'letters') return { title: 'Letters from home', big: '', lines: [], options: [...S.letters.map((l) => opt('read:' + l.id, l.text)), opt('back', 'Back')] };
  if (S.page === 'way') {
    if (S.wayOpen) return { title: 'The way home', big: 'The way is open', lines: ['It is in the room across the hall.'], options: [opt('stay', S.name ? 'Change the name' : 'We are staying'), opt('back', 'Back')] };
    return { title: 'The way home', big: '', nums: needs(N.way, 'the way home needs'), lines: ['You can always come back.'], options: [opt('open', 'Open the way', more(N.way) > 0), opt('stay', S.name ? 'Change the name' : 'We are staying'), opt('back', 'Back')] };
  }
  // (the first page, by how far the story has come)
  if (S.step === 'quiet') return more(N.message) ? { title: 'Radio desk', big: 'Is anybody there?', nums: needs(N.message, 'a message needs'), lines: ['Make more power, and we can ask.'], options: [] } : { title: 'Radio desk', big: 'Is anybody there?', nums: needs(N.message, 'a message needs'), lines: [], options: [...READY.map((r) => opt('say:' + r.id, r.text)), opt('write', 'Write your own')] };
  if (S.step === 'waiting') return { title: 'Radio desk', big: 'Message sent', sent: S.sent, lines: [S.light ? 'The radio will call you.' : 'Listen again in the morning.'], options: [] };
  const rest = [opt('way', 'The way home'), opt('letters', 'Letters')]; if (S.step === 'free') return { title: S.name || 'Radio desk', big: 'All is well', lines: [], options: rest };
  const J = JOBS.find((j) => j.id === S.job); return S.ready ? { title: 'Home is waiting', big: S.does || J.does, done: true, nums: needs(N.small, 'this message needs'), lines: [], options: [opt('send', J.there, more(N.small) > 0), ...rest] } : { title: 'Home asks', big: S.does || J.does, lines: J.ask.lines, options: rest };
}

// THE WAY TO THE DESK ON FOOT for somebody at (x, z) outside, in the plan's metres: round to the nearer end of the hall behind the machine room, and down it to the door. -> [{ end, by }, the same by the other end]
export const waysIn = ([x], { out, z, by } = HOME.door.hall) => (x < 0 ? [-1, 1] : [1, -1]).map((k) => ({ end: [k * out, z], by: [k * by, z] }));
// (those that live on plants)
const EATS = new Set(['runner', 'horned', 'longneck', 'clubtail', 'plateback', 'duckbill', 'domehead']);
// the largest group of one kind among these, those within `wide` of the nearest of it: { name, list }, or null (plain: tests/home.test.mjs)
export function herdOf(animals, { least = HOME.jobs.herd.least, wide = HOME.jobs.herd.wide } = {}) {
  let best = null; const names = new Map(); for (const a of animals) if (EATS.has(a.kind) && a.air < 1) { const n = a.name.replace(/ ?Baby$/, ''); if (!names.has(n)) names.set(n, []); names.get(n).push(a); }
  for (const [name, L] of names) for (const a of L) { const list = L.filter((b) => Math.hypot(a.x - b.x, a.z - b.z) <= wide / 2); if (list.length >= least && (!best || list.length > best.list.length)) best = { name, list }; } return best;
}
// THE BIG HUNTER HOME WANTS A PICTURE OF: a T. rex, or the other giant that lives here, grown or young; and on an island that has neither, the largest hunters there are. Home cannot ask for one that is not there
export const giants = (animals) => { const big = animals.filter((a) => a.kind === 'tyrant'); return big.length ? big : animals.filter((a) => a.kind === 'midhunter' || a.kind === 'fisher'); };
// what it is called in a few letters
export const callIt = (name) => { const n = String(name || '').replace(/ ?Baby$/, ''); return !n || /^T(yranno|\. rex)/.test(n) ? 'T. rex' : n.split(' ')[0]; };
// what the desk calls it, once there is one, or when no T. rex lives here (null: as letters.js has it)
export const pictureOf = (name, rexes = true) => (name ? `A picture of ${/^[AEIOU]/.test(callIt(name)) ? 'an' : 'a'} ${callIt(name)}` : rexes ? null : 'A picture of a big hunter');
// how many trunks stand before a thing `wide` to either side of `to`, seen from `from` (the beast's head counts twice: homejobs.js)
export const before = (trunks, from, to, wide) => { const dx = to[0] - from[0], dz = to[1] - from[1], d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let n = 0; for (const t of trunks) { const x = t.x - from[0], z = t.z - from[1], k = (x * ux + z * uz) / d; if (k > 0.02 && k < 0.98 && Math.abs(x * uz - z * ux) < (t.r || 0.3) + wide * k) n++; } return n; };
// THE PICTURE OF A BEAST so long, so far off: how wide the eye must be open (degrees, up and down) for it to fill three quarters of the picture's width; part: how much of the screen's height the picture is
export const frameOf = (long, d, part = 1) => clamp(2 * Math.atan(long * 0.66 / Math.max(d, 1) / 1.6 / part) * 180 / Math.PI, 6, 75);
// (the sea, not the river that comes down to it, nor a lake: `w` is what the island says of the water there)
export const isSea = (w) => !!w && !w.fresh && w.depth > 0.05;
// the tallest tree one can walk to: not in the lab's yard, not in the water, not over a cliff
export function tallest(trunks, { x, z }, ok = () => true, { from = HOME.jobs.leaf.from, to = HOME.jobs.leaf.to } = {}) { let b = null; for (const t of trunks) { const d = Math.hypot(t.x - x, t.z - z); if (d < from || d > to || (b && t.height <= b.height) || !/^(tall|crown|fig)/.test(t.kind || 'tall') || !ok(t)) continue; b = t; } return b; }
// how much of the tree there is, so many days after it was sown (plain: tests/home.test.mjs)
export const treeSize = (days, G = HOME.gifts.tree) => clamp(G.first + (1 - G.first) * Math.max(0, days) / G.days);
// the slides on the wall at home: what there is nothing to say of is left out (plain: tests/home.test.mjs)
export function welcome({ days, pets = [], picture = false }) {
  return WELCOME.map((s) => (s.id === 'days' ? { ...s, big: s.big.replace('{days}', days === 1 ? '1 day' : days + ' days') } : s.id === 'pets' ? (pets.length ? { ...s, lines: pets.slice(0, 6) } : null) : s.id === 'built' ? (picture ? { ...s, picture: true } : null) : s)).filter(Boolean);
}
// THROUGH THE SKIN: when all is blue, and home is ready to be seen with its people in it (whoever goes on from a save may be there before it), but never longer than `most`
export const across = ({ t, to, warm }, most = HOME.way.waits) => t > 0.42 && (to !== 'home' || warm || t > most);
// THE VIEW STAYS ON YOUR SIDE OF THE SKIN: a, b: your head and the view's place, c: the ball's middle, r: how large, side: 1 you are in the ball (the island), -1 outside it (home); keep: so far from the
// skin. -> how much of the way from a to b is left before it, 0 to 1
export function sideOf(a, b, c, r, side, keep = 0) {
  const R = r - side * keep, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], o = [a[0] - c[0], a[1] - c[1], a[2] - c[2]], A = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, B = d[0] * o[0] + d[1] * o[1] + d[2] * o[2], C = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - R * R; if (C * side > 0) return 0; if (A < 1e-9) return 1;
  const q = B * B - A * C; if (q <= 0) return 1; const t = side > 0 ? (-B + Math.sqrt(q)) / A : (-B - Math.sqrt(q)) / A; return t < 0 ? 1 : Math.min(1, t);
}
// is this step through the skin? p, was: places in the plan; zAt: where the skin stands; side: 1 from the island (north through it), -1 from home
export const through = (p, was, zAt, side) => Math.abs(p[0]) < 6 && (was[1] - zAt) * side > 0 && (p[1] - zAt) * side <= 0;
