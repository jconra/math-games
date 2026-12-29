// WHAT IS SET ON THE PAGE OF SETTINGS (setpage.js), kept in this browser for whoever plays here: how loud, how quickly the view turns, whether up and down are turned over, and whether the
// tool bar is always there. How risky it is belongs to an island and is in its own save (save.js); how fine the picture is, the governor keeps (quality.js MEMORY). No page here (tests/settings.test.mjs).
//   const own = openSettings()     own.sound (a step of LOUD), own.turn (a step of TURN), own.over (true: up and down turned over), own.bar (true: the tools always on the screen)
//   own.music (a step of MUSIC), own.musicLoud: how loud the music is under everything else, 0 none
//   own.set('sound', 3) -> what it is now: kept at once, and everybody who asked is told      own.on(fn): fn(name, value) from now on
//   own.loud      how loud everything is, 0 (off) and up, 1 as the sounds are made            own.turned({ dx, dy }) -> the same drag, as this player wants it
export const KEY = 'mathozoic.settings', LOUD = [0, 0.35, 0.5, 0.7, 1, 1.2], MUSIC = [0, 0.55, 0.78, 1], TURN = [0.45, 0.68, 1, 1.45, 2.1], BEGIN = { sound: 4, music: 3, turn: 2, over: false, bar: false };
const right = { music: (v) => step(v, MUSIC.length, BEGIN.music), sound: (v) => step(v, LOUD.length, BEGIN.sound), turn: (v) => step(v, TURN.length, BEGIN.turn), over: (v) => v === true, bar: (v) => v === true };
const step = (v, n, or) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(n - 1, Math.round(v))) : or);
export function openSettings(key = KEY) {
  let was = null; try { was = JSON.parse(globalThis.localStorage.getItem(key)); } catch (e) { /* nothing kept, or nothing that can be read */ } was = was && typeof was === 'object' && !Array.isArray(was) ? was : {};
  const now = Object.fromEntries(Object.keys(BEGIN).map((k) => [k, k in was ? right[k](was[k]) : BEGIN[k]])), told = [];
  const own = { on(fn) { told.push(fn); }, get loud() { return LOUD[now.sound]; }, get musicLoud() { return MUSIC[now.music]; }, turned: (q) => { const k = TURN[now.turn]; return k === 1 && !now.over ? q : { ...q, dx: q.dx * k, dy: q.dy * k * (now.over ? -1 : 1) }; },
    set(name, v) { const to = right[name](v); if (to === now[name]) return to; now[name] = to; try { globalThis.localStorage.setItem(key, JSON.stringify({ ...was, ...now })); } catch (e) { /* it holds till the page is closed */ } for (const fn of told) fn(name, to); return to; } };
  for (const k of Object.keys(BEGIN)) Object.defineProperty(own, k, { enumerable: true, get: () => now[k] }); return own;
}
