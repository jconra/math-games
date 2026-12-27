// WHAT THE KEYS DO, and the thumbs, as the page of settings lists it (setpage.js): this game's own, and whatever a part of the game brings with it. Every system has it as G.keys (systems.js):
//   const off = G.keys.add('Right button', 'aim', { when: () => ['adventure', 'scary'].includes(G.scare()) })      one line more, before the last; off() takes it away again
//        key: what is pressed, does: what it does, two or three small words each (either may be a function that gives the words); when: asked each time the page is drawn, left out: always;
//        thumb: true: a line of the thumbs' list instead (the two lists are never both there)      after: the key of the line it stands behind
//   G.keys.lines(touch) -> [[key, does], ...]      as it is now
// It is the list only: what a key does is done where it is asked for. tools: how many of what you carry the number keys reach (carry.js A.row)
export const MOUSE = [['W A S D', 'walk'], ['Shift', 'run'], ['Drag', 'look round'], ['Wheel', 'near or far'], ['V', 'your own eyes'], ['E', 'use a thing'], ['O', 'your partner'], ['I', 'your pack'], ['C', 'make'], ['M', 'map'], ['P', 'plan and build'], ['1', 'tools'], ['Esc', 'this page']];
export const THUMBS = [['Left thumb', 'walk, farther out: run'], ['Right thumb', 'look round'], ['Two fingers', 'near or far'], ['Tap a sign', 'do what it says'], ['Tap their name', 'your partner']];
export function makeKeys({ tools = () => 5 } = {}) {
  const row = (thumb) => ([key, does]) => ({ key: key === '1' ? () => (tools() > 1 ? '1 to ' + tools() : '1') : key, does, thumb, when: null }), list = [...MOUSE.map(row(false)), ...THUMBS.map(row(true))], say = (v) => String(typeof v === 'function' ? v() : v);
  return {
    add(key, does, { when = null, thumb = false, after = null } = {}) {
      const L = { key, does, thumb: !!thumb, when }, mine = list.filter((q) => q.thumb === L.thumb), by = after == null ? -1 : list.findIndex((q) => q.thumb === L.thumb && say(q.key) === after), last = list.indexOf(mine[mine.length - 1]);
      list.splice(by >= 0 ? by + 1 : L.thumb ? last + 1 : last, 0, L); return () => { const i = list.indexOf(L); if (i >= 0) list.splice(i, 1); };
    },
    lines: (touch = false) => list.filter((q) => q.thumb === !!touch && (!q.when || q.when())).map((q) => [say(q.key), say(q.does)]),
  };
}
