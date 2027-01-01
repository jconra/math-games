// "WHAT SHOULD I DO?": what your partner answers, and what they say when you seem to be stuck. next.js knows which step comes next; this says it in whole sentences, down to the very thing to be fetched or made now.
// The game's maker, 2027-01-01: "the partner needs to be able to guide you if either it seems like you are struggling, or if you ask them what you should do ... they should say "You should build a workbench" ... "I wish we had some power",
// "Can you build a water wheel" ... "Go get logs" or whatever is needed to further progression or take care of needs". Plain, no page (tests/advise.test.mjs).
//   toward(of, W) -> null (all of it is there) | { do: 'get' | 'make' | 'build' | 'saw' | 'power', id, n, at }       the first thing to be done towards a bill { id: n }: through what it is made of, where that is made and the tool it takes
//   advise(f, W, { id, but, again }) -> { id, what, lines: [1 to 3 sentences], line, go } | null      f: next.js's facts; id: about this step, else the next one; but(step): not that one; again: asked a second time ("Or you could ...")
//     what: what it is about, so that asked again something else is said; line: the recorded line that goes with it (sounds.js LINES); go: where they go ahead to (next.js)
// W: { has(id): how many you have, crates too; stands(kind): one stands; owns(tool); saw: it was found; left(kind): what a light of that kind still wants { id: n }, or null; cable: { n: bars } of a wheel that has none yet, or null; made: the base's power }
import { RECIPES, BUILDINGS, FROM, WORTH } from './rules_things.js?v=12';
import { HOME } from './rules_home.js?v=13';
import { many, word, a } from './say.js?v=12';
import { next, STEPS, URGENT } from './next.js?v=10';
const named = (id) => a(BUILDINGS[id].name.toLowerCase()), TOOL = { axe: 'axe', pick: 'pick', spear: 'spear' };

export function toward(of, W, deep = 0) {
  const lent = {}, left = (id) => W.has(id) - (lent[id] || 0), short = [];
  // (each thing's own first, then what it can be paid in: three small stones for a big one)
  for (const id of Object.keys(of).sort((p, q) => !!WORTH[p] - !!WORTH[q])) { let n = of[id]; const own = Math.min(n, Math.max(0, left(id))); lent[id] = (lent[id] || 0) + own; n -= own; for (const [o, k] of Object.entries(WORTH[id] || {})) { const m = Math.min(n, Math.floor(Math.max(0, left(o)) / k)); lent[o] = (lent[o] || 0) + m * k; n -= m; } if (n > 0) short.push([id, n]); }
  if (!short.length || deep > 9) return null; const [id, n] = short[0], r = RECIPES.find((q) => q.id === id && W.stands(q.at)) || RECIPES.find((q) => q.id === id);
  if (r) {
    if (r.at !== 'hand' && !W.stands(r.at)) return r.at === 'fabricator' ? { do: 'power', id: 'fabricator' } : building(r.at, W, deep + 1); if (id === 'board' && r.at === 'bench' && !W.saw) return { do: 'saw', id: 'circsaw' };
    const times = Math.ceil(n / r.gives), bill = Object.fromEntries(Object.entries(r.of).map(([k, m]) => [k, m * times])); if (r.burns) bill[r.burns[0]] = (bill[r.burns[0]] || 0) + Math.ceil(times / r.burns[1]); return toward(bill, W, deep + 1) || { do: 'make', id, n: times * r.gives, at: r.at };
  }
  // (a big stone without a pick: three small ones off the ground instead)
  const F = FROM[id], swap = Object.entries(WORTH[id] || {})[0]; if (F?.tool && !W.owns(F.tool)) return swap ? { do: 'get', id: swap[0], n: n * swap[1] - Math.max(0, left(swap[0])), more: W.has(swap[0]) > 0 } : toward({ [TOOL[F.tool]]: 1 }, W, deep + 1) || { do: 'make', id: TOOL[F.tool], n: 1, at: 'hand' };
  return { do: 'get', id, n, more: W.has(id) > 0 };
}
// towards a building that does not stand: the machine before it, then its bill (or what the light of it still wants)
export function building(id, W, deep = 0) { const K = BUILDINGS[id], light = W.left(id); if (K.after && !W.stands(K.after) && !light) return K.after === 'fabricator' ? { do: 'power', id: 'fabricator' } : building(K.after, W, deep + 1); return toward(light || K.of, W, deep) || { do: 'build', id, light: !!light }; }

const where = (at) => (at === 'hand' ? '' : ` at the ${BUILDINGS[at]?.name.toLowerCase() || at}`);
// one sentence for it: about: the building it is all for, already spoken of
export function say(t, about = null) {
  if (!t) return 'We have everything for it.'; if (t.do === 'saw') return 'Get the saw from the lab first.'; if (t.do === 'power') return 'The fabricator needs 3 power first.';
  if (t.do === 'build') return t.id !== about ? `Build ${named(t.id)} first.` : t.light ? 'Everything is there. Go and finish it.' : 'We have everything for it.'; if (t.do === 'make') return `Make ${t.n === 1 ? a(word(t.id, 1)) : many(t.id, t.n)}${where(t.at)}.`;
  const from = FROM[t.id]?.of, n = `${t.n}${t.more ? ' more' : ''} ${word(t.id, t.n)}`; return from === 'ground' ? `Go find ${n}.` : from === 'boulder' ? `Split boulders for ${n}.` : from === 'site' ? `Go dig ${n}.` : `Go get ${n}.`;
}
const LINE = { wood: 'lets gather wood', stone: 'look for stones', rock: 'we need more stone', ore: 'lets gather ore', copperore: 'lets gather ore', berries: 'lets pick berries' }, GO = { wood: 'trees', stone: 'loose', ore: 'ore', berries: 'bush' };
const heard = (t) => (t?.do === 'get' ? LINE[t.id] || 'we need tools' : t?.do === 'make' && ['axe', 'pick', 'spear'].includes(t.id) ? (t.id === 'axe' ? 'lets make an axe' : 'we need tools') : t?.do === 'make' ? 'lets make it' : t?.do === 'saw' ? 'we need tools' : t?.do === 'power' ? 'we need more power' : 'lets build');
const goes = (t) => (t?.do === 'get' ? GO[t.id] || null : t?.do === 'build' ? 'base' : null);

// what each step is about: two steps that lead to the same thing are one
const ABOUT = { parts: 'axe', wood: 'bench', plan: 'fence', ore: 'iron' };
export const about = (id) => ABOUT[id] || id;
export function advise(f, W, { id = null, but = null, again = false } = {}) {
  const s = id ? URGENT.find((q) => q.id === id) || STEPS.find((q) => q.id === id) : next(f, but); if (!s) return null; const what = about(s.id), out = (lines, line, go = null) => ({ id: s.id, what, lines, line, go }), could = again ? 'Or you could' : 'You should';
  const build = (k, first = null, line = null) => { const t = building(k, W); return out([...(first || [`${could} build ${named(k)}.`]), say(t, k)], line || heard(t), goes(t)); };
  const wheel = (lines) => { if (W.cable) { const t = toward({ copper: W.cable.n }, W); return out(['The water wheel needs a cable.', t ? `It takes ${many('copper', W.cable.n)}.` : 'Go to the wheel and lay it.', ...(t ? [say(t)] : [])], 'we need more power', goes(t)); } return build('wheel', lines, 'we need more power'); };
  switch (s.id) {
    case 'water': return out(['You should drink.', "Let's find water."], 'we should find water', 'water');
    case 'eat': return out(['You should eat.', 'You have some berries.'], 'lets eat');
    case 'food': return out(['You should eat soon.', "Let's pick berries."], 'lets pick berries', 'bush');
    case 'home': return out(['It is dark out here.', "Let's go back to the lab."], 'lets go back', 'base');
    case 'dusk': return out(["It's getting dark.", ...(f.planned || f.wood >= 9 ? ["Let's build a small fence."] : ['We should stay near the lab.'])], 'its getting dark', f.planned ? 'fence' : null);
    case 'night': return out(['It is night.', "Let's go in and sleep."], 'im tired', 'base');
    case 'parts': case 'axe': case 'pick': { const k = what, t = toward({ [k]: 1 }, W); return out([`${could} make ${a(word(k, 1))}.`, t && !(t.do === 'make' && t.id === k) ? say(t) : 'We have everything for it.'], k === 'axe' && !f.parts ? heard(t) : k === 'axe' ? 'lets make an axe' : 'we need tools', goes(t)); }
    case 'wood': case 'bench': return build('bench');
    case 'saw': return out([`${could} get the saw.`, 'It is on a table in the lab.'], 'we need tools');
    case 'crate': case 'smelter': case 'incubator': return build(s.id);
    case 'friend': return f.berries >= 5 ? out([`${could} make a friend.`, 'Feed berries to a dinosaur.'], 'lets feed the dinosaurs', 'friend') : out([`${could} make a friend.`, 'Dinosaurs like berries.', 'Go pick some.'], 'lets pick berries', 'bush');
    case 'ore': case 'iron': { const t = toward({ iron: Math.max(1, s.id === 'iron' ? 4 : 1) }, W); return out([again ? 'Or you could look for iron.' : 'We need some iron.', say(t)], heard(t), goes(t)); }
    case 'power': return wheel(['I wish we had some power.', 'Can you build a water wheel?']);
    case 'fabricator': return wheel(['The fabricator needs 3 power.', 'Can you build a water wheel?']);
    case 'plan': return out([again ? 'Or we could build a fence.' : 'We should build a fence.', 'It keeps hunters out.'], 'lets build a fence', 'base');
    case 'fence': { const n = f.lacks; return n ? out(['We should finish the fence.', say({ do: 'get', id: n === 'iron' ? 'ore' : n, n: '', more: false }).replace(/ {2,}/, ' more ')], n === 'wood' ? 'we need more wood' : n === 'stone' ? 'we need more stone' : 'we need more ore', GO[n === 'iron' ? 'ore' : n]) : out(['We should finish the fence.', 'We have enough to go on.'], 'lets build', 'fence'); }
    case 'message': case 'way': { const need = HOME.power[s.id], way = s.id === 'way'; if ((W.made || 0) >= need) return out(way ? ['We have enough power.', 'We can open the way home.'] : ['We have enough power.', "Let's send a message home."], 'come with me', 'desk'); if (W.cable) return wheel(); const q = build('goodwheel', [`${way ? 'The way home' : 'A message home'} takes ${need} power.`, 'A sawn water wheel makes 10.'], 'we need more power'); return q; }
    case 'radio': return out(['The radio might work now.', "Let's go and see."], 'come with me', 'desk');
    case 'answer': return out(['The radio is calling.', "Let's go and listen."], 'come with me', 'desk');
    case 'asked': return out(['Home asked us for something.', 'The radio desk says what.'], 'lets go');
    case 'egg': return out([`${could} find an egg.`, 'The incubator will hatch it.'], 'come with me', 'nest');
    default: return null;
  }
}
