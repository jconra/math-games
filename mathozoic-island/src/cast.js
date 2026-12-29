// WHO IS ROUND THE TABLE, and what each of them is as they sit there: plain data, no page and no three.js (tests/who.test.mjs). The game's maker: "a
// group of people around the table and you could select one to be your character". The names, the titles, who may be picked and what may be changed
// are his to say yet: rules.js `who`. How one is picked and changed: pick.js. Who makes their bodies: table.js; who walks them: people.js.
//   CAST       everyone, by id. body: 'man' | 'woman'; seat: their chair (labs/wormhole/places.js SEATS), or stand: where they stand, { at: [x, z], heading },
//              the plan's metres; leans: leaning in over the table (how everybody's hands rest: resting.js);
//              suit, head, hair, colours: Pi Nebula's crew kit's (kit/crew.js), as they are before anyone changes them;
//              colours.hair: the colour they begin with, whatever hair they are given (each of the kit's comes in a colour of its own, and it is the same person), by their eyebrows; another is picked (tint)
//   recipeOf(id, look)     that person as the kit makes them; look: { tone, head, hair, tint }, any of them left out: as they were
//   tidyLook(id, look, R)  a saved look made into one this build can make
import { RULES } from './rules.js?v=12';

// The chairs: the two nearest the door (0 and 4) lie inside the ball and come through to the island, so they stay empty. The last on the window side is the
// one the first slide is seen from. The head researcher stands by his screen, for six chairs do not seat seven
export const CAST = {
  sam: { body: 'man', seat: 7, suit: 'fieldResearcherMan', head: 't2', hair: 'crop', colours: { job: 'explorer', hair: '#2e1c12' } },
  mara: { body: 'woman', seat: 6, suit: 'fieldResearcherWoman', head: 't3', hair: 'ponytail', colours: { job: 'explorer', hair: '#2e1c14' } },
  s5: { body: 'woman', seat: 5, suit: 'researcherWoman', head: 't7', hair: 'braidcrown', colours: { job: 'explorer', hair: '#17110d' } },
  s4: { body: 'woman', seat: 1, suit: 'researcherWoman', head: 't5', hair: 'shortFull', colours: { job: 'explorer', hair: '#a9a49c' } },
  s3: { body: 'man', seat: 2, suit: 'researcherMan', head: 't8', hair: 'sidepart', colours: { job: 'explorer', hair: '#2e1f15' } },
  s1: { body: 'man', stand: { at: [2.25, -18.75], heading: -0.6 }, suit: 'researcherMan', head: 't4', hair: 'q_short', colours: { job: 'explorer', hair: '#8d8a86' } },
  s2: { body: 'woman', seat: 3, leans: true, suit: 'researcherWoman', head: 't9', hair: 'q_bob', colours: { job: 'explorer', hair: '#6b4127' } },
};
export const EVERYONE = Object.keys(CAST);
// where the middle of someone's face is, metres (measured on the bodies as they sit there: the men are a good hand taller in a chair than the women): over the chair's seat, or over
// the floor, and before the middle of the chair.  faceOf(id, seats) -> [x, y, z] in the plan (seats: labs/wormhole/places.js SEATS)
export const FACE = { sits: { man: 0.87, woman: 0.68 }, stands: 1.65, ahead: 0.07 };
export function faceOf(id, seats) { const C = CAST[id], s = C.stand ? { at: [C.stand.at[0], 0, C.stand.at[1]], heading: C.stand.heading } : seats[C.seat]; return [s.at[0] + Math.sin(s.heading) * FACE.ahead, s.at[1] + (C.stand ? FACE.stands : FACE.sits[C.body]), s.at[2] + Math.cos(s.heading) * FACE.ahead]; }
// (who a saved game of before there was a choice was, and what ?you= asks for)
export const FIRST = { man: 'sam', woman: 'mara' };
export const other = (body) => (body === 'man' ? 'woman' : 'man');

// (a head whose skin as made is not one a person has: the captain's was painted as pink as a sunburn. The colour it wears here when no other is picked, its hands with it)
export const SKIN_OF = { captain: '#d09f86' };
export function recipeOf(id, look = {}, R = RULES.who) {
  const C = CAST[id], tone = R.tones[look?.tone], head = look?.head || C.head, own = SKIN_OF[head], tint = R.tints?.[look?.tint];
  // (brows: the painted brows and beard in the hair's colour: once another is picked, or another's face is worn)
  return { suit: C.suit, head, hair: look?.hair || C.hair, colours: { ...C.colours, ...(own ? { ownSkin: own } : {}), ...(tone ? { skin: tone } : {}), ...(tint ? { hair: tint } : {}), ...(tint || head !== C.head ? { brows: true } : {}) } };
}
// (a head as made has a skin of its own: the nearest of the tones to it, for the mark on the page, and for another face to be given)
export const OWN = { t1: 4, t2: 5, t3: 3, t4: 3, t5: 3, t6: 3, t7: 3, t8: 4, t9: 4, t10: 3, t11: 2, crew1: 3, captain: 2 };
export const toneOf = (L) => L.tone ?? OWN[L.head] ?? 3;
// (and the hair colour each of them begins with has its place in the row too: the nearest of the tints to it)
export const OWN_TINT = { sam: 1, mara: 1, s5: 0, s4: 7, s3: 1, s1: 7, s2: 2 };
export const tintOf = (id, L) => L.tint ?? OWN_TINT[id] ?? 1;
const str = (v) => (typeof v === 'string' ? v : '');
// A NAME: letters of any writing, with spaces, hyphens, apostrophes and full stops between them; no longer than fits over a head; null: nothing that can be a name
export function cleanName(s, most = RULES.who.longest) {
  const t = [...str(s).normalize('NFKC').replace(/[\u2018\u2019\u02bc`]/g, "'").replace(/[^\p{L}\p{M}\p{N}' .-]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, most).join('').trim(); return /\p{L}|\p{N}/u.test(t) ? t : null;
}
export function tidyLook(id, L, R = RULES.who) {
  const C = CAST[id], o = L && typeof L === 'object' ? L : {}; return { name: cleanName(o.name) || R.names[id], title: R.titles[id], tone: Number.isInteger(o.tone) && R.tones[o.tone] ? o.tone : null, head: R.heads[C.body].includes(o.head) ? o.head : C.head, hair: R.hairs[C.body].includes(o.hair) ? o.hair : C.hair, tint: Number.isInteger(o.tint) && R.tints[o.tint] ? o.tint : null };
}
// THE TWO OF YOU AS THEY WERE KEPT (save.js), or as a game begins: { me: { id, name, title, tone, head, hair, tint }, partner: { ... } }. body: 'man' or 'woman' was
// asked for (?you=, or a save of before there was a choice): one kept that is not of that body gives way to the first of that body
export function tidyTwo(kept, body = null, R = RULES.who) {
  const o = kept && typeof kept === 'object' ? kept : {}, may = (q) => q && typeof q === 'object' && R.pick.includes(q.id), take = (q) => ({ id: q.id, ...tidyLook(q.id, q, R) });
  let me = may(o.me) && (!body || CAST[o.me.id].body === body) ? take(o.me) : take({ id: FIRST[body || 'man'] }), partner = me.id === o.me?.id && may(o.partner) && o.partner.id !== me.id ? take(o.partner) : take({ id: offered(me.id) }); return { me, partner };
}
// who is offered as your partner, before you have said: Mara to a man, Sam to a woman, as it was when there were only the two of them
export const offered = (id) => FIRST[other(CAST[id].body)];
