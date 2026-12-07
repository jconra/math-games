// THE ENGINE ROOM: runs the simulation at the speed asked for and sends the page what it needs to draw: the animals a
// few dozen times a second, the land's picture and the charts' new samples a few times a second. It lives in a
// background worker (worker.js), so drawing never waits on it; the page can also run it itself (?worker=0).
//   the page sends: start {settings}, speed {v}, pause {on}, set {path, value}, ...
//   it answers:     world, frame, land, hist
import { makeSim } from './sim.js';
import { CELL } from './world.js';
import { setPath } from './settings.js';

export const BASE = 10;   // steps a second at 1x: a day in 4 seconds, a year in 80

export function makeEngine(post, { budget = 14 } = {}) {
  let sim = null, speed = 2, paused = false, acc = 0, last = 0, lastFrame = 0, lastLand = 0, lastHist = 0, histSent = 0;
  let rate = 0, rateT = 0, rateN = 0, running = false, newsSent = 0, traitSent = [];
  const now = () => performance.now();
  const ch = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
  if (ch) ch.port1.onmessage = () => loop();
  const again = (soon) => { if (soon && ch) ch.port2.postMessage(0); else setTimeout(loop, 6); };

  function start(settings) {
    sim = makeSim(settings); histSent = 0; newsSent = 0; traitSent = []; acc = 0; last = now();
    const w = sim.world;
    post({ type: 'world', W: w.W, H: w.H, cell: CELL, width: w.width, height: w.height, kind: w.type.slice(), fordRows: w.fordRows, seed: sim.seed, settings: sim.S, table: sim.T });
    sendLand(); sendHist(); sendFrame();
    if (!running) { running = true; again(false); }
  }
  function sendLand() { const img = new Uint8ClampedArray(sim.world.N * 4); sim.world.paint(img); post({ type: 'land', img }, [img.buffer]); lastLand = now(); }
  function sendHist(force) {
    const h = sim.hist; if (h.n === histSent && !force) return;
    // (each species' numbers since the last batch, and the list of species as it stands)
    const pop = h.pop.map((p, id) => ({ id, from: p.from, add: p.data.slice(Math.max(0, histSent - p.from)) }));
    const lines = sim.lines.map((l) => ({ id: l.id, k: l.k, name: l.name, parent: l.parent, born: l.born, ended: l.ended, n: l.n, why: l.why || '', deaths: Array.from(l.deaths), sick: l.sickNow, outbreaks: l.outbreaks, hatched: l.hatched }));
    // (each species' yearly gene averages and spreads since the last batch)
    const traits = h.traits.map((t, id) => ({ id, from: t.from, at: traitSent[id] || 0, add: t.rows.slice(traitSent[id] || 0) }));
    h.traits.forEach((t, id) => { traitSent[id] = t.rows.length; });
    post({ type: 'hist', from: histSent, n: h.n, every: h.every, perYear: h.perYear, plants: h.plants.map((a) => a.slice(histSent)), pop, lines, traits, years: h.years });
    histSent = h.n; lastHist = now();
  }
  function sendFrame() {
    const buf = sim.pack(), C = sim.carcasses, N = sim.nests;
    // (what lies on the ground: carcasses [x, y, kg of meat left, kg it started with], nests [x, y, eggs, species])
    const dead = new Float32Array(C.length * 4), nests = new Float32Array(N.length * 4);
    for (let i = 0; i < C.length; i++) { dead[i * 4] = C[i].x; dead[i * 4 + 1] = C[i].y; dead[i * 4 + 2] = C[i].meat; dead[i * 4 + 3] = C[i].kg0; }
    for (let i = 0; i < N.length; i++) { nests[i * 4] = N[i].x; nests[i * 4 + 1] = N[i].y; nests[i * 4 + 2] = N[i].alive ? N[i].n : 0; nests[i * 4 + 3] = N[i].lin; }
    let news = null; if (sim.eventN > newsSent) { news = sim.events.slice(-Math.min(sim.events.length, sim.eventN - newsSent)); newsSent = sim.eventN; }
    post({ type: 'frame', tick: sim.tick, speed, paused, rate, light: sim.light, wet: sim.world.wetNow, n: sim.animals.length, buf, dead, nests, news, tps: speed * BASE }, [buf.buffer, dead.buffer, nests.buffer]);
    lastFrame = now();
  }
  function loop() {
    if (!sim) { running = false; return; }
    const t0 = now(); let did = 0;
    if (!paused) {
      if (speed === 0) { while (now() - t0 < budget) { sim.step(); did++; } }
      else {
        acc += (t0 - last) * speed * BASE / 1000; if (acc > speed * BASE) acc = speed * BASE;   // (never more than a second behind)
        while (acc >= 1 && now() - t0 < budget) { sim.step(); acc -= 1; did++; }
      }
    }
    last = t0; rateN += did;
    if (t0 - rateT > 500) { rate = rateN * 1000 / (t0 - rateT); rateN = 0; rateT = t0; }
    const t1 = now();
    if (t1 - lastFrame > 32 && (did || t1 - lastFrame > 250)) sendFrame();
    if (t1 - lastLand > 400 && (did || t1 - lastLand > 2000)) sendLand();
    if (t1 - lastHist > 250) sendHist();
    again(!paused && (speed === 0 || acc >= 1));
  }
  const handle = (m) => {
    if (m.type === 'start') start(m.settings);
    else if (!sim) return;
    else if (m.type === 'speed') { speed = m.v; acc = 0; }
    else if (m.type === 'pause') { paused = !!m.on; last = now(); sendFrame(); }
    else if (m.type === 'set') { setPath(sim.S, m.path, m.value); }
    else if (m.type === 'rename') { if (sim.lines[m.id] && m.name) sim.lines[m.id].name = String(m.name).slice(0, 40); sendHist(true); }
    else if (m.type === 'cost') { sim.T[m.key] = m.value; sim.S.costs[m.key] = m.value; sim.refit(); }
  };
  return { handle, get sim() { return sim; } };
}
