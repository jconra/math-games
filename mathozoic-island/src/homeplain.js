// THE WAY HOME, WORKED OUT: plain data in, plain data out, no page and no three.js (tests/home.test.mjs). home.js, homepage.js, homejobs.js, homegifts.js and homeroom.js do what it says.
import { has } from '../../labs/holo-ui/type.js?v=2';
import { HOME } from './rules_home.js?v=1';
import { READY, JOBS, NAMES, WELCOME } from './letters.js?v=1';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
// what the save had of it, made into something this build can go on with
export function tidy(o) {
  const q = o && typeof o === 'object' ? o : {}, n = (v, m = 1e6) => (Number.isFinite(v) ? clamp(Math.round(v), 0, m) : 0), S = { door: !!q.door, sent: null, read: !!q.read, job: n(q.job, JOBS.length), found: q.found && typeof q.found === 'object' ? q.found : null, way: !!q.way, stays: !!q.stays, name: str(q.name, HOME.nameLongest), trips: n(q.trips), home: !!q.home, spots: q.spots && typeof q.spots === 'object' ? q.spots : {}, treeDay: Number.isFinite(q.treeDay) ? q.treeDay : undefined, pic: str(q.pic, 40000), base: str(q.base, 60000), asked: str(q.asked, 40), gifts: Array.isArray(q.gifts) ? q.gifts.filter((g) => typeof g === 'string') : [] };
  if (q.sent && typeof q.sent === 'object') S.sent = { id: str(q.sent.id, 12) || 'own', text: str(q.sent.text, HOME.longest), day: n(q.sent.day) }; if (!S.sent) { S.read = false; S.job = 0; S.found = null; } if (!S.read) S.job = 0; return S;
}
// how far the story has come: 'quiet' (nothing sent), 'waiting', 'calling' (there is an answer nobody has read), 'job' (they have asked for something), 'free'
export function stepOf(S, { day, hour }) { if (!S.sent) return 'quiet'; if (!S.read) { const d = day - S.sent.day; return d > HOME.answers.days || (d === HOME.answers.days && hour >= HOME.answers.from) ? 'calling' : 'waiting'; } return S.job < JOBS.length ? 'job' : 'free'; }
// a message as it can be written in light: big letters, and only such as the holograms have
export const cleanWords = (s, most = HOME.longest) => [...String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019`]/g, "'").toUpperCase()].filter((c) => has(c)).join('').replace(/\s+/g, ' ').trimStart().slice(0, most);

// WHAT IS ON THE DESK'S PAGE: contentOf(S) -> { title, big, nums: [{ n, label, hot }], lines, options: [{ id, text, off }] }
//   S: { page: 'main' | 'way' | 'letters' | 'names', step, have, job, ready, sent, wayOpen, name, typed, letters }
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
  if (S.step === 'waiting') return { title: 'Radio desk', big: 'Message sent', sent: S.sent, lines: ['Listen again in the morning.'], options: [] };
  const rest = [opt('way', 'The way home'), opt('letters', 'Letters')]; if (S.step === 'free') return { title: S.name || 'Radio desk', big: 'All is well', lines: [], options: rest };
  const J = JOBS.find((j) => j.id === S.job); return S.ready ? { title: 'Home is waiting', big: J.does, done: true, nums: needs(N.small, 'a small message needs'), lines: [], options: [opt('send', J.there, more(N.small) > 0), ...rest] } : { title: 'Home asks', big: J.does, lines: J.ask.lines, options: rest };
}

// (those that live on plants)
const EATS = new Set(['runner', 'horned', 'longneck', 'clubtail', 'plateback', 'duckbill', 'domehead']);
// the largest group of one kind among these, those within `wide` of the nearest of it: { name, list }, or null (plain: tests/home.test.mjs)
export function herdOf(animals, { least = HOME.jobs.herd.least, wide = HOME.jobs.herd.wide } = {}) {
  let best = null; const names = new Map(); for (const a of animals) if (EATS.has(a.kind) && a.air < 1) { const n = a.name.replace(/ ?Baby$/, ''); if (!names.has(n)) names.set(n, []); names.get(n).push(a); }
  for (const [name, L] of names) for (const a of L) { const list = L.filter((b) => Math.hypot(a.x - b.x, a.z - b.z) <= wide / 2); if (list.length >= least && (!best || list.length > best.list.length)) best = { name, list }; } return best;
}
// the tallest tree one can walk to: not in the lab's yard, not in the water, not over a cliff
export function tallest(trunks, { x, z }, ok = () => true, { from = HOME.jobs.leaf.from, to = HOME.jobs.leaf.to } = {}) { let b = null; for (const t of trunks) { const d = Math.hypot(t.x - x, t.z - z); if (d < from || d > to || (b && t.height <= b.height) || !/^(tall|crown|fig)/.test(t.kind || 'tall') || !ok(t)) continue; b = t; } return b; }
// how much of the tree there is, so many days after it was sown (plain: tests/home.test.mjs)
export const treeSize = (days, G = HOME.gifts.tree) => clamp(G.first + (1 - G.first) * Math.max(0, days) / G.days);
// the slides on the wall at home: what there is nothing to say of is left out (plain: tests/home.test.mjs)
export function welcome({ days, pets = [], picture = false }) {
  return WELCOME.map((s) => (s.id === 'days' ? { ...s, big: s.big.replace('{days}', days === 1 ? '1 day' : days + ' days') } : s.id === 'pets' ? (pets.length ? { ...s, lines: pets.slice(0, 6) } : null) : s.id === 'built' ? (picture ? { ...s, picture: true } : null) : s)).filter(Boolean);
}
// is this step through the skin? p, was: places in the plan; zAt: where the skin stands; side: 1 from the island (north through it), -1 from home
export const through = (p, was, zAt, side) => Math.abs(p[0]) < 6 && (was[1] - zAt) * side > 0 && (p[1] - zAt) * side <= 0;
