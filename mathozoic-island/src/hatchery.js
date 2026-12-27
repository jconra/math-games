// WHAT HATCHED WITH YOU, WRITTEN DOWN: the hatchery log, and who is yours still as a baby, plain data and sums, no page (tests/hatchery.test.mjs). So that a page shut in any second of a hatching loses neither the egg nor the baby.
//   const R = makeRecord(had)      had: what R.plain() gave when the game was saved
//   R.log   { [kind]: { n, names, day, form, eggs: [tokens] } }      R.kin   { [token]: { kind, form, sex, grow, name } }: the young ones
//   R.born({ token, kind, form, sex }, { name, day })   one has hatched: in the log and among yours, once, however often it is told; gives its record (its own name, if it was here before)
//   R.unheard(list)      those of the island's list (isle.tame.list()) that hatched with you and that nobody has written down: the page was shut before it heard
//   R.now(list)          each second: how big each is and what it is called now      R.lost(list, dt)   those that are yours and not there any more, a dozen seconds long: to be hatched again, as big as they were      R.grown(token)
// HOW FAR A NEWBORN HAS FILLED OUT, and what it weighed at its last meal: by its egg's own name, for the run gives an animal another number each time the game is opened (labs/ecosystem-rt/tame.js startFolk 'back')
//   const A = makeAges(had)     A.of(token)  { age, was } or undefined     A.plain(list of { egg, age, was })  what is saved: those here now, and those of the save that nobody has met yet     A.drop(token)  it has grown
export function makeAges(had = {}) {
  const old = new Map(Object.entries(had || {}).filter(([k]) => !/^\d+$/.test(k)));          // (by numbers they were kept at first)
  return { of: (token) => old.get(String(token)), plain(list) { for (const { egg, age, was } of list) if (egg) old.set(String(egg), { age, ...(was ? { was } : {}) }); return Object.fromEntries(old); }, drop(token) { old.delete(String(token)); } };
}
// WHAT STANDS ON THE LOG'S PAGE: every kind small in its own place, always, the chosen one too; and the chosen one large besides. lit: one has hatched
export const standing = (kinds, log, chosen) => [...kinds.map((kind, i) => ({ kind, big: false, place: i, lit: !!log[kind] })), ...(kinds.includes(chosen) ? [{ kind: chosen, big: true, place: -1, lit: !!log[chosen] }] : [])];
export const PATIENCE = 12;
export function makeRecord(had = {}) {
  const log = had.log || {}, kin = had.kin || {}, gone = new Map(), is = (list, token) => list.some((m) => String(m.egg) === token);
  return {
    log, kin, plain: () => ({ log, kin }),
    born({ token, kind, form = 0, sex = 1 }, { name, day }) {
      token = String(token); const old = kin[token]; kin[token] = { kind, form: old?.form ?? form, sex: old?.sex ?? sex, grow: old?.grow || 0, name: old?.name || name }; const q = log[kind] ||= { n: 0, names: [], day, form }; q.eggs ||= [];
      if (!q.eggs.includes(token)) { q.eggs.push(token); q.n++; q.names = [...q.names, kin[token].name].slice(-3); } return kin[token];
    },
    unheard: (list) => list.filter((m) => m.egg && m.tame && !log[m.kind]?.eggs?.includes(String(m.egg))),
    now(list) { for (const m of list) { const q = m.egg && kin[m.egg]; if (!q) continue; q.grow = Math.round((m.grow || 0) * 1000) / 1000; if (m.called) q.name = m.called; } for (const k in log) { const L = list.filter((m) => m.egg && m.tame && m.kind === k).map((m) => m.called).filter(Boolean); if (L.length) log[k].names = L; } },
    lost(list, dt) { const out = []; for (const token in kin) { if (is(list, token)) { gone.delete(token); continue; } const t = (gone.get(token) || 0) + dt; if (t < PATIENCE) { gone.set(token, t); continue; } gone.set(token, 0); out.push({ token, ...kin[token] }); } return out; },
    grown(token) { delete kin[token]; gone.delete(String(token)); },
  };
}
