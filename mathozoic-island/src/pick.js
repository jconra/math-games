// PICKING WHO YOU ARE, and then who is with you: the rules of it, plain, no page (tests/who.test.mjs). What it looks like on the screen is pickpaint.js's, where the
// view goes picking.js's. The game's maker: "you could click on a left and right arrow or click on a different person and it would zoom up on them and the projector
// screen would have customization options on it that you could use to make adjustments. But, it would let you quickly select from a starting point."
//   const P = makePick({ rules: RULES.who, had })      had: { me, partner } as cast.js tidyTwo gives them
//   P.turn        whose turn: 'me' or 'partner' (the slide says); each begins with everyone at the table      P.who { me, partner }: ids        P.id: the one looked at just now
//   P.near        gone up to them: what can be changed about them is on the screen, not the question     P.page: 'all' | 'one' | 'names'
//   P.list()      who can be picked on this turn, in the order the arrows take: round the table; never the same person twice
//   P.step(1), P.go(id)    on to someone, and up to them (chosen: false: the one offered, whoever that is)            P.out(): back to seeing everyone
//   P.look(id)    { name, title, tone, head, hair, tint } as they are now (tint: the hair's colour); P.heads(id), P.hairs(id): what they can change to
//   P.change('tone' | 'head' | 'hair' | 'tint', d), P.tone(k), P.tint(k), P.name(text)       P.version: goes up with every change
//   P.two()       { me: { id, ...look }, partner: { id, ...look } }: what is kept, and what the game is made of
import { CAST, tidyLook, cleanName, offered, toneOf, tintOf } from './cast.js?v=8';
export function makePick({ rules, had }) {
  const looks = {}, tell = () => { P.version++; }; for (const id of rules.pick) looks[id] = tidyLook(id, null, rules); for (const k of ['me', 'partner']) { const { id, ...L } = had[k]; looks[id] = tidyLook(id, L, rules); }
  // (nobody at the table wears another's face: one that someone else there has on is passed over)
  const worn = (id) => new Set(Object.keys(CAST).filter((q) => q !== id).map((q) => (looks[q] || CAST[q]).head));
  const P = {
    rules, tones: rules.tones, tints: rules.tints, turn: 'me', said: false, who: { me: had.me.id, partner: had.partner.id }, near: false, naming: false, version: 0,
    get id() { return P.who[P.turn]; }, get page() { return P.naming ? 'names' : P.near ? 'one' : 'all'; },
    begin(turn) { if (P.turn !== turn) { P.turn = turn; P.naming = P.near = false; tell(); } },
    list: (turn = P.turn) => rules.pick.filter((id) => turn === 'me' || id !== P.who.me),
    go(id, { up = true, chosen = true } = {}) { if (!P.list().includes(id)) return false; P.who[P.turn] = id; if (P.turn === 'partner') P.said ||= chosen; else if (!P.said || P.who.partner === id) { P.who.partner = offered(id); P.said = false; } P.naming = false; if (up) P.near = true; tell(); return true; },
    step(d) { const L = P.list(), i = L.indexOf(P.id); return P.go(L[(i + d + L.length) % L.length]); },
    out() { if (P.naming) { P.naming = false; tell(); return true; } if (!P.near) return false; P.near = false; tell(); return true; },
    look: (id = P.id) => looks[id],
    heads: (id = P.id) => { const no = worn(id); return rules.heads[CAST[id].body].filter((h) => h === looks[id].head || !no.has(h)); }, hairs: (id = P.id) => rules.hairs[CAST[id].body],
    change(what, d) { const L = looks[P.id], all = what === 'tone' ? rules.tones.map((_, i) => i) : what === 'tint' ? rules.tints.map((_, i) => i) : what === 'head' ? P.heads() : P.hairs(), i = all.indexOf(what === 'tone' ? toneOf(L) : what === 'tint' ? tintOf(P.id, L) : L[what]);
      // (another face keeps the skin the first one had)
      if (what === 'head') L.tone = toneOf(L); L[what] = all[(i + d + all.length) % all.length]; tell(); return true; },
    set(what, to) { if (!(what === 'head' ? P.heads() : P.hairs()).includes(to) || looks[P.id][what] === to) return false; if (what === 'head') looks[P.id].tone = toneOf(looks[P.id]); looks[P.id][what] = to; tell(); return true; },
    tone(k) { if (!rules.tones[k] || looks[P.id].tone === k) return false; looks[P.id].tone = k; tell(); return true; },
    tint(k) { if (!rules.tints[k] || looks[P.id].tint === k) return false; looks[P.id].tint = k; tell(); return true; },
    // (the names ready to tap: those of this body that nobody else at the table has)
    names: () => { const no = new Set(rules.pick.filter((q) => q !== P.id).map((q) => looks[q].name)); return rules.ready[CAST[P.id].body].filter((n) => !no.has(n)).slice(0, 6); },
    openNames() { P.naming = true; tell(); }, name(text) { const n = cleanName(text); looks[P.id].name = n || rules.names[P.id]; P.naming = false; tell(); return n; },
    two: () => ({ me: { id: P.who.me, ...looks[P.who.me] }, partner: { id: P.who.partner, ...looks[P.who.partner] } }),
  };
  return P;
}
