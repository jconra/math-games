// QUALITY TIERS: potato, normal, gaming, and the governor's memory (shared; written for Mathwood Valley). A tier is picked
// once from what the browser says about the machine; the governor (shared/governor.js) then finds what the machine really
// runs, and what it found is remembered for the next load. ?q=potato|normal|gaming in the address forces a tier. Each game
// decides what a tier means for its own settings: this only decides the tier.
//
// Detection, in order:
//   a software renderer (SwiftShader, llvmpipe)    -> potato
//   no WebGL2                                      -> potato (an old work PC)
//   under 4 GB of memory or 4 cores                -> potato
//   a phone or tablet                              -> normal
//   a known dedicated GPU (GeForce, Radeon RX/Pro, Apple M, Arc) -> gaming
//   anything else (integrated graphics)            -> normal
//
// THE GOVERNOR'S MEMORY: with the tier left on Auto, a game remembers, for each graphics card, the rungs the governor last
// held there (or wanted, for the slow lane) and the band the slow lane's falls in. The next load starts in that band (the
// settings that need a reload), and the governor carries on from the level it held. A tier chosen by hand (saveTier) or in
// the address (?q=) pins it: no memory is used then.
// Each game has a memory of its own, under names of its own, so two games on one site never read each other's:
//   const MEMORY = memoryFor({ rungs: 'mygame.governor', choice: 'mygame.quality', lanes: { slow: 'scenery', fast: 'animals' } })
//     rungs   where the governor's rungs are kept (localStorage), a record for each graphics card
//     choice  where a tier chosen by hand is kept
//     lanes   the names of the governor's two lanes (shared/governor.js): the rungs are kept under them
//   MEMORY.chooseTier(renderer)  { tier, why, source }: forced (?q=) > chosen by hand > remembered for this card > detected
//   MEMORY.loadBand()            the tier this load will be, before the renderer is made (the same answer chooseTier gives)
//   MEMORY.wantAntialias()       false where the tier will be potato (the screen's smoothing costs a fill-bound machine most)
//   MEMORY.recall(gpu), .remember(gpu, rec)   the governor's record for a card: { v, <slow>, <fast>, band, at, hz, hold }
//   MEMORY.saveTier(tier | null), .savedTier()   the tier chosen by hand
// The same for every game:
//   probeGpu()            { name, gl2 } of the graphics card, from a throwaway context (before the game's renderer is made)
//   gpuName(renderer), detectTier(renderer), watchFrames(choice, onChange)
import { watchGpuMemory } from './gpumem.js';

export const TIERS = ['potato', 'normal', 'gaming'];

export function gpuName(renderer) {
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  } catch (e) { return ''; }
}

export function detectTier(renderer) {
  const name = gpuName(renderer), mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);
  if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(name)) return { tier: 'potato', why: 'software rendering, no graphics card in use' };
  if (!renderer.capabilities.isWebGL2) return { tier: 'potato', why: 'no WebGL2' + (name ? ' · ' + name : '') };
  if (mem < 4 || cores < 4) return { tier: 'potato', why: `${mem} GB, ${cores} cores` };
  if (mobile) return { tier: 'normal', why: 'phone or tablet' };
  if (/GeForce|RTX|GTX|Quadro|Radeon (RX|Pro)|Apple M\d|Arc\(TM\)|Arc A/i.test(name)) return { tier: 'gaming', why: name };
  return { tier: 'normal', why: name || 'unknown graphics' };
}

// Watch the frame rate for a while after starting (the first `settle` seconds are skipped: loading
// and baking). If a detected tier runs under `floor` fps it steps down once, and calls `onChange`.
// Nothing happens for a tier the person chose or forced.
export function watchFrames(choice, onChange, { settle = 6, window = 4, floor = 28 } = {}) {
  if (choice.source !== 'detected') return () => {};
  let t0 = performance.now(), frames = 0, done = false;
  return function tick() {
    if (done) return;
    const t = (performance.now() - t0) / 1000;
    if (t < settle) return;
    frames++;
    if (t >= settle + window) {
      done = true;
      const fps = frames / window, i = TIERS.indexOf(choice.tier);
      if (fps < floor && i > 0) { choice.tier = TIERS[i - 1]; choice.why = `ran at ${fps.toFixed(0)} fps`; onChange(choice); }
    }
  };
}

// the graphics card's name and whether it does WebGL 2, from a throwaway context (let go at once)
let probed = null;
export function probeGpu() {
  if (probed) return probed;
  probed = { name: '', gl2: false };
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) {
      probed.gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      probed.name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    }
  } catch (e) { /* (no WebGL at all: the game says so itself) */ }
  return probed;
}

// ── A GAME'S OWN MEMORY ──────────────────────────────────────────────────────────────────────────────────────────
const cardKey = (gpu) => String(gpu || 'unknown').replace(/\s+/g, ' ').trim().slice(0, 160);
export function memoryFor({ rungs, choice, lanes } = {}) {
  if (!rungs || !choice || rungs === choice) throw new Error('memoryFor: name where the rungs and the chosen tier are kept (rungs, choice), a name of its own for each');
  if (!lanes || !lanes.slow || !lanes.fast || lanes.slow === lanes.fast) throw new Error('memoryFor: name the two lanes, { slow, fast }');
  const { slow, fast } = lanes;

  // THE GOVERNOR'S RUNGS, by graphics card
  function memory() { try { const m = JSON.parse(localStorage.getItem(rungs) || 'null'); return m && m.cards ? m : { cards: {} }; } catch (e) { return { cards: {} }; } }
  function recall(gpu) { const r = memory().cards[cardKey(gpu)]; return r && Number.isFinite(r[slow]) && TIERS.includes(r.band) ? r : null; }
  function remember(gpu, rec) {
    try { const m = memory(); if (rec) m.cards[cardKey(gpu)] = { ...rec, at: Date.now() }; else delete m.cards[cardKey(gpu)]; localStorage.setItem(rungs, JSON.stringify(m)); } catch (e) { /* no storage */ }
  }

  // THE TIER CHOSEN BY HAND
  function saveTier(tier) { try { if (tier) localStorage.setItem(choice, tier); else localStorage.removeItem(choice); } catch (e) { /* no storage */ } }
  function savedTier() { try { const s = localStorage.getItem(choice); return TIERS.includes(s) ? s : null; } catch (e) { return null; } }

  // The tier to use now: forced by the address, else remembered, else detected.
  function chooseTier(renderer) {
    watchGpuMemory(renderer);   // (the graphics memory counted from the start: the ?perf overlay's total, gpumem.js)
    const q = new URLSearchParams(location.search).get('q');
    if (TIERS.includes(q)) return { tier: q, why: 'from the address', source: 'forced' };
    const saved = savedTier(); if (saved) return { tier: saved, why: 'your choice', source: 'saved' };
    const det = detectTier(renderer), gpu = gpuName(renderer), rec = recall(gpu);
    if (rec && TIERS.includes(rec.band)) {
      // (a card with no WebGL 2 keeps the potato band for what needs a reload, however high the governor climbed live)
      const band = !renderer.capabilities.isWebGL2 ? 'potato' : rec.band;
      return { tier: band, why: `remembered for this computer (${slow} ${rec[slow]}, ${fast} ${rec[fast]})`, source: 'remembered', detected: det.tier };
    }
    return { ...det, source: 'detected', detected: det.tier };
  }

  // THE BAND THIS LOAD WILL BE, before the game's renderer is made (chooseTier's answer, from the throwaway context's
  // card): for what must be chosen that early, the screen's smoothing and the files the game starts loading at once
  function loadBand() {
    const q = new URLSearchParams(location.search).get('q');
    if (TIERS.includes(q)) return q;
    const saved = savedTier(); if (saved) return saved;
    const g = probeGpu(), rec = recall(g.name);
    if (rec && TIERS.includes(rec.band)) return g.gl2 ? rec.band : 'potato';
    const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
    const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);
    if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(g.name) || !g.gl2 || mem < 4 || cores < 4) return 'potato';
    if (mobile) return 'normal';
    return /GeForce|RTX|GTX|Quadro|Radeon (RX|Pro)|Apple M\d|Arc\(TM\)|Arc A/i.test(g.name) ? 'gaming' : 'normal';
  }
  // the screen's smoothing (multisampling): off where the tier will be potato (forced, chosen, remembered, or a machine the
  // detection would call potato), on otherwise; it can only be set when the renderer is made
  const wantAntialias = () => loadBand() !== 'potato';
  return { rungs, choice, lanes: { slow, fast }, chooseTier, loadBand, wantAntialias, recall, remember, saveTier, savedTier };
}
