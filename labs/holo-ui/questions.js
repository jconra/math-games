// WHICH QUESTION THE LAB ASKS, and its window: a pretend child whose level moves as the card is answered, just as a saved
// player's does in a game (the calls a game makes are the ones in next() and answered(): README, "For the game"); or, for
// looking, any step of any ladder, which counts for nobody.
//   const S = makeAsks(A)     S.next(kind) -> the question     S.answered(q, i, { ms, helped })     S.window(...) (main.js openWin)
import { PLACE_OF, TITLES, deal, make, answer, fix } from '../../mathwood-valley/src/math/gathering.js?v=2';
import { stateOf } from '../../mathwood-valley/src/levels/model.js';

export const KIDS = { easy: ['Small', 'A new player who starts on Easy: the questions begin near the bottom.'], medium: ['Middle', 'A new player who starts on Medium.'], hard: ['Big', 'A new player who starts on Hard: the questions begin higher up.'] };
const NAMES = { tree: ['Tree', 'Chopping a tree: chops for every inch, then radius and diameter.'], stone: ['Stone', 'Splitting the boulder: rows of blocks, then slabs cut into squares.'], berries: ['Berries', 'Picking berries: so many bushes of so many, then some are eaten.'] };
// (0 is starting kindergarten, 10 starting first grade ... 80 starting eighth grade: mathwood-valley/src/math/strands.js)
export const gradeOf = (g) => (g < 10 ? 'kindergarten' : ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][Math.min(7, Math.floor(g / 10) - 1)] + ' grade');

export function makeAsks(A) {
  let child = null, kind = 'tree', step = 0, redraw = () => {}; const last = {}, log = { tree: [], stone: [], berries: [] };
  const fresh = (start) => { child = fix({ name: 'Pretend child', start, skill: {}, levels: {} }); for (const k in log) log[k] = []; redraw(); };
  const S = { get child() { return child; }, get kind() { return kind; }, get step() { return step; }, log, fresh, set(k, s = step) { kind = k; step = Math.min(s, PLACE_OF[k].levels.length); redraw(); },
    // the question at a thing: at the child's own level, or at the step chosen in the window
    next(k) { if (step && k === kind) { const q = make(k, step, { last: last[k], first: last[k] == null || !last[k].startsWith(`${k}:${PLACE_OF[k].levels[step - 1].id}:`) }); last[k] = q.key; return q; } const q = deal(child, k); last[k] = q.key; redraw(); return q; },
    answered(q, i, { ms, helped }) { if (!q.lv) return null; const r = answer(child, q, i, { ms, helped }); if (r && r.first) log[q.kind].push({ step: q.step, right: r.right, to: r.step }); redraw(); return r; },
    where(k) { const L = PLACE_OF[k].levels, st = stateOf(child, PLACE_OF[k].id), i = st ? L.findIndex((l) => l.id === st.id) : -1; return { step: i + 1, of: L.length, finding: !st || !st.placed, into: st?.into || 0, count: i < 0 ? 0 : L[i].count }; },
    window({ el, add, chips, buttons, note, push, sync }) {
      add(chips('Gathering', 'Which thing is asked about.', Object.entries(NAMES).map(([k, [t, tip]]) => [k, t, tip]), () => kind, (v) => { kind = v; step = Math.min(step, PLACE_OF[v].levels.length); fill(); A.asked?.(); }), buttons(['Ask it', 'Go to the thing and open its question. The next one, if one is open.', () => A.askNow(kind)], ['Help', 'Open or close the Help of the question on the card (H).', () => { if (!A.ask.isOpen) A.askNow(kind); A.ask.help(); }]));
      const pick = el('div', 'cw-row'), words = note(''); add(el('div', 'cw-h', 'Step'), pick, words); let bs = [];
      const fill = () => { pick.textContent = ''; const L = PLACE_OF[kind].levels; bs = [0, ...L.map((_, i) => i + 1)].map((n) => { const l = L[n - 1], b = el('button', 'chip', n ? String(n) : "Child's own"); b.title = n ? `${l.title}, about ${gradeOf(l.grade)}: ${l.line}` : 'Ask at the level of the pretend child below; the answers move it.'; b.onclick = () => { step = n; sync(); A.askNow(kind); }; pick.append(b); return b; }); };
      const face = el('div'), marks = note(''); face.style.cssText = 'display:flex;align-items:flex-end;gap:3px;height:62px;margin:4px 0 6px'; let bars = [];
      add(chips('A pretend child', 'Start again with a new child. Where they begin is found from their first few answers.', Object.entries(KIDS).map(([k, [t, tip]]) => [k, t, tip]), () => child.start, fresh), face, marks,
        buttons(['Answers right', 'The child answers one question of this gathering right, without the card.', () => S.pretend(kind, true)], ['Answers wrong', 'The child answers one wrong.', () => S.pretend(kind, false)], ['Ten answers', 'Ten answers in a row, about four in five of them right.', () => { for (let i = 0; i < 10; i++) S.pretend(kind, Math.random() < 0.8); }]));
      const ladder = () => { const L = PLACE_OF[kind].levels; if (bars.length !== L.length || bars.kind !== kind) { face.textContent = ''; bars = L.map((l, i) => { const b = el('div'); b.style.cssText = `flex:1;height:${10 + 50 * (i + 1) / L.length}px;border:1px solid rgba(88,189,255,.45);clip-path:polygon(0 0,calc(100% - 5px) 0,100% 5px,100% 100%,0 100%)`; b.title = `Step ${i + 1}: ${l.title}, about ${gradeOf(l.grade)}`; face.append(b); return b; }); bars.kind = kind; }
        const w = S.where(kind), list = log[kind]; bars.forEach((b, i) => { b.style.background = i + 1 === w.step ? '#8ad6ff' : i + 1 < w.step ? 'rgba(88,189,255,.32)' : 'rgba(88,189,255,.06)'; }); const tail = list.slice(-10).map((a) => (a.right ? 'right' : 'wrong')).join(', ');
        marks.textContent = (w.step ? `On step ${w.step} of ${w.of}: ${L[w.step - 1].title.toLowerCase()}. ` + (w.finding ? 'Still finding their level.' : w.step === w.of ? 'The top step.' : `${w.into} of ${w.count} toward the next.`) : `Not asked yet. Steps 1 to ${w.of}.`) + (tail ? ` Last answers: ${tail}.` : ''); };
      const show = () => { bs.forEach((b, i) => { b.classList.toggle('on', i === step); b.setAttribute('aria-pressed', String(i === step)); }); const l = PLACE_OF[kind].levels[step - 1], q = l ? l.line : A.ask.q?.kind === kind ? A.ask.q.text : ''; words.textContent = l ? `Step ${step}, about ${gradeOf(l.grade)}: ${q}` : q || TITLES[kind] + ", at the child's own level."; ladder(); };
      fill(); push({ sync: show }); redraw = () => sync();
    },
    // (an answer without the card: right, or the first wrong one)
    pretend(k, right) { const q = deal(child, k), i = q.answers.findIndex((v) => (v === q.right) === right); last[k] = q.key; return S.answered(q, i, { ms: null, helped: false }); },
  };
  fresh('medium'); return S;
}
