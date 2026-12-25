// A PRETEND MACHINE for testing a game's governor (shared/governor.js) with no browser: a clock of its own, a screen, a
// graphics card and frames as long as the game's rungs make them, so an hour of play runs in a moment. Imported before the
// game's own files (they read the page as they load). As mathwood-valley/tests/governor.climb.test.mjs does it.
//   PRETEND.now, PRETEND.store (what localStorage holds), PRETEND.warned (console.warn's lines, once muted())
//   renderer({ card, gl2 })             a renderer as the governor and shared/quality.js read one
//   play(G, W, secs, { work, hz, scene, draws })   secs of the game: work(G) ms a frame, scene(t s) its name, draws(scene)
//                                       whether that scene is drawn; returns every change: { t, scene, lane, from, to }
export const PRETEND = { now: 0, store: new Map(), warned: [], raf: [] };
const def = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
def('performance', { now: () => PRETEND.now }); Date.now = () => 1.8e12 + Math.round(PRETEND.now);
def('localStorage', { getItem: (k) => (PRETEND.store.has(k) ? PRETEND.store.get(k) : null), setItem: (k, v) => PRETEND.store.set(k, String(v)), removeItem: (k) => PRETEND.store.delete(k) });
def('location', { search: '' }); def('screen', { width: 1280, height: 720 }); def('window', globalThis); def('devicePixelRatio', 2);
def('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0)', maxTouchPoints: 0, deviceMemory: 8, hardwareConcurrency: 8 });
def('document', { hidden: false, addEventListener() {}, removeEventListener() {} });
def('WebGL2RenderingContext', class {});
def('requestAnimationFrame', (f) => PRETEND.raf.push(f));
export const CARD = 'A Pretend Card 100';
export const renderer = ({ card = CARD, gl2 = true } = {}) => {
  const gl = Object.assign(gl2 ? new WebGL2RenderingContext() : {}, { RENDERER: 1, getExtension: () => null, getParameter: () => card });
  return { getContext: () => gl, capabilities: { isWebGL2: gl2 }, domElement: { addEventListener() {}, removeEventListener() {} } };
};
export function play(G, W, secs, { work = () => 5, hz = 120, scene = () => 'play', draws = () => true } = {}) {
  const [slow, fast] = Object.keys(G.top), t0 = PRETEND.now, end = t0 + secs * 1000, seen = [];
  let s = G[slow], f = G[fast]; G.scene = () => scene((PRETEND.now - t0) / 1000);
  while (PRETEND.now < end) {
    const at = PRETEND.now, ms = work(G), here = G.scene();
    if (draws(here)) { PRETEND.now = at + ms; W.render(); G.work(at); }
    PRETEND.now = at + Math.max(1000 / hz, ms);
    const q = PRETEND.raf; PRETEND.raf = []; for (const fn of q) fn(PRETEND.now);
    const t = +((PRETEND.now - t0) / 1000).toFixed(2);
    if (G[slow] !== s) { seen.push({ t, scene: G.scene(), lane: slow, from: s, to: G[slow] }); s = G[slow]; }
    if (G[fast] !== f) { seen.push({ t, scene: G.scene(), lane: fast, from: f, to: G[fast] }); f = G[fast]; }
  }
  return seen;
}
export async function muted(fn) { const w = console.warn; PRETEND.warned = []; console.warn = (...a) => PRETEND.warned.push(a.join(' ')); try { return await fn(); } finally { console.warn = w; } }
