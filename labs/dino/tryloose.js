// WHAT LIES LOOSE, ON THE TRY PAGE (Mathozoic Island, slice 4): the window for the stones, sticks and vines on the ground: seen or not, how thick each kind lies on each
// kind of ground (loose.js THICK, turned live), the glint, what is within reach of the walker, and one taken by walking up to it and pressing E. What the island
// does with it is isle.near().loose, isle.take and isle.loose (README.md); this is only a lab's way of asking.
import { THICK, thicker } from './loose.js?v=1';

const REACH = 1.6;          // (metres: a step and an arm; the hologram lab's REACH)
const ROWS = [['stone', 'On bare rock', ['rock']], ['stone', 'Below cliffs', ['cliff', 'scree']], ['stone', 'By streams', ['bed', 'bank']], ['stone', 'Round boulders', ['boulder']], ['stone', 'In soil and sand', ['soil', 'sand']], ['stick', 'Under a tree', ['under']], ['stick', 'Under a palm', ['palm']], ['vine', 'In damp woods', ['damp']], ['vine', 'Under a hung tree', ['under']]];
const NAME = { stone: 'Stones', stick: 'Sticks', vine: 'Vines' }, one = (n, k) => `${n} ${k}${n === 1 ? '' : 's'}`;
export function makeLooseLab({ isle, lab, me }) {
  const { chip, sec, menus } = lab, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, S = { shown: true, table: JSON.parse(JSON.stringify(THICK)), got: { stone: 0, stick: 0, vine: 0 }, secs: 0.35 };
  const copy = (t) => JSON.parse(JSON.stringify(t)), lay = (t) => { S.table = copy(t); isle.loose.setThick(S.table); draw(); };
  // (seen or not, and the glint)
  const seen = chip('Shown', 'The loose things in or out of sight', () => { S.shown = !S.shown; isle.loose.show(S.shown); }), glint = chip('Glint', 'A band of light runs over each thing near you every few seconds, each in its own time, and a spark stands over it', () => { isle.loose.glint = !isle.loose.glint; }); sec('loose', 'On the ground', [seen, glint]);
  // (its button in the menu is two buttons wide: its name is longer than one)
  for (const b of document.querySelectorAll('.cm-items .cm-b')) if (b.textContent === 'Loose things') b.style.gridColumn = 'span 2';
  const near = el('div', 'cw-sum', ''), take = chip('Take the nearest', 'The nearest thing within reach goes from the ground, as E does with the one before you', () => { const t = within()[0]; if (t) api.take(t.id); }), goes = [[0, 'At once'], [0.35, 'A moment'], [1.5, 'Slowly']].map(([s, w]) => [s, chip(w, 'How long a thing takes to go from the ground when it is taken: the call\'s `secs`', () => { S.secs = s; })]); sec('loose', 'Within reach', near, [take]); sec('loose', 'It goes', goes.map((g) => g[1]));
  // (the table: a row for each kind of ground, its slider how many lie there: the number beside it)
  const rows = ROWS.map(([kind, name, keys]) => { const r = el('label', 'cw-row'), t = el('span', '', name), s = el('input'), v = el('span', '', ''); r.title = kind === 'stick' || keys[0] === 'under' ? 'How many lie under one tree 14 metres tall' : 'How many lie in 100 square metres (ten steps by ten) of such ground'; t.style.cssText = 'flex: 0 0 9.5em'; v.style.cssText = 'flex: 0 0 2.6em; text-align: right; font-variant-numeric: tabular-nums'; s.type = 'range'; s.min = 0; s.max = 18; s.step = 0.05; s.setAttribute('aria-label', NAME[kind] + ': ' + name);
    s.oninput = () => { const was = Math.max(1e-6, THICK[kind][keys[0]]); for (const k of keys) S.table[kind][k] = +s.value * THICK[kind][k] / was; isle.loose.setThick(S.table); v.textContent = (+s.value).toFixed(1); }; r.append(t, s, v); return { kind, keys, r, s, v }; });
  sec('loose', 'How thick they lie', [chip('Sparse', 'Under half as many of everything', () => lay(thicker(0.4))), chip('As it is', 'The table as it stands in loose.js', () => lay(THICK)), chip('Plenty', 'More than twice as many of everything', () => lay(thicker(2.4)))]);
  for (const k of ['stone', 'stick', 'vine']) sec('loose', NAME[k] + (k === 'stick' ? ', for each tree' : ''), ...rows.filter((r) => r.kind === k).map((r) => r.r));
  const within = () => isle.near(me.x, me.z, REACH).loose;
  function draw() {
    seen.classList.toggle('on', S.shown); glint.classList.toggle('on', isle.loose.glint); for (const r of rows) { const v = S.table[r.kind][r.keys[0]]; if (document.activeElement !== r.s) r.s.value = v; r.v.textContent = v.toFixed(1); } for (const [s, b] of goes) b.classList.toggle('on', S.secs === s);
    const w = within(), a = isle.near(me.x, me.z, 30).loose, n = (k) => one(a.filter((t) => t.kind === k).length, k), g = Object.entries(S.got).filter(([, v]) => v).map(([k, v]) => one(v, k)); take.disabled = !w.length; near.textContent = (w.length ? w.map((t) => `A ${t.kind}, ${Math.round(t.size * 100)} cm`).join('. ') + '.' : 'Nothing.') + ` Within 30 metres: ${n('stone')}, ${n('stick')}, ${n('vine')}.` + (g.length ? ` Taken: ${g.join(', ')}.` : '');
  }
  let t = 0; const api = {
    S, draw, within, lay,
    // (the one he would take: within reach and more or less before him, the nearest)
    before() { const f = [-Math.sin(me.yaw), -Math.cos(me.yaw)]; return within().filter((q) => { const x = q.x - me.x, z = q.z - me.z, d = Math.hypot(x, z); return d < 0.6 || (x * f[0] + z * f[1]) / d > 0.35; })[0] || null; },
    take(id) { const h = isle.take(id, { secs: S.secs }); if (h) S.got[h.kind]++; draw(); return h; },
    frame(dt) { if ((t += dt) > 0.4) { t = 0; if (!document.getElementById('win-loose') || !document.getElementById('win-loose').hidden) draw(); } },
  };
  draw(); return api;
}
