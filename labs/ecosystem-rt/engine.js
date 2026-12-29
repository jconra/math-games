// THE ENGINE ROOM: runs the simulation at the speed asked for and sends the page what it needs to draw: the animals a
// few dozen times a second, the land's picture and the charts' new samples a few times a second. It lives in a
// background worker (worker.js), so drawing never waits on it; the page can also run it itself (?worker=0).
//   the page sends: start {settings}, speed {v, to}, pause {on}, set {path, value}, ...
//   it answers:     world, frame, land, hist
import { makeSim } from './sim.js?v=52';
import { CELL } from './world.js?v=38';
import { setPath } from './settings.js?v=39';
import { TPD, TPY, LOW, SHRUB, HIGH, LAYER_CAP, LAND, DAY_SECS, TICK, DPY } from './world.js?v=38';
import { SPECIES, genesOf } from './species.js?v=39';
import { addHerds, fitGenes, failOf, STALK, CHASE, formShares, formAdult, runK } from './animals.js?v=41';
import { topSpeed } from './costs.js?v=38';
import { die, REMOVED, HOLD_AT, wake, heldBody } from './behaviour.js?v=45';
// (round twenty-four: the leading female of a's pack, if it has one: her id)
const packLeadId = (a) => { const gd = a.ground !== null ? a.ground : a.grp; const L = gd !== null ? gd.lead : null; return L !== undefined && L !== null && L.alive && L.grp === gd ? L.id : 0; };
import { G } from './traits.js?v=34';
import { sicken } from './health.js?v=45';
import { groupsNow } from './herds.js?v=38';
import { loadLand } from './island.js?v=34';
import { changeFence } from './fence.js?v=1';
import { tellFolk, folkNow } from './tame.js?v=10';
import { tellMind, mindsNow } from './people.js?v=11';
import { tellFish } from './fishing.js?v=2';
import { seaDie, seaCard, findAny, addFamily } from './sea.js?v=45';
// (round fourteen: the species inside its kind an animal is, by name, for a kind that has several; '' for a kind of one)
const formOf = (a) => { const F = SPECIES[a.k].forms; return F && F.length > 1 ? (F[a.form | 0] || F[0])[0] : ''; };

// (the real-time lab: ticks a second at 1x, real time: a tick is half a second. The speed choices: 1x, real time; 10x, a day in
// 3 minutes; 60x, a day in 30 seconds; 600x, a year in about 12 seconds at the defaults; 0, as fast as the machine allows.
// Every value is the same at any speed: the speed only decides how fast the run's clock goes against the wall clock)
export const BASE = 2;
// (numbers a call takes in a frame's `calls`: x, y, kind, why, how far it carries, the caller's weight (kg))
export const CALL_STRIDE = 6;
// (DINO SOUND 3: numbers a moment takes in a frame's `hurts` (an animal struck that lived) and `breaths` (a sea animal come up
// for air): x, y, kind, its weight (kg), the animal's id; MOST_MOMENTS of each a frame at most, the newest)
export const MOMENT_STRIDE = 5, MOST_MOMENTS = 60;
// (the run keeps them only when asked: behaviour.js strike and sea.js BREATHE push to these lists when they are there; nothing in
// the run reads them, so the run is the same with them as without)
export function momentsOf(L) {
  const n = Math.min(MOST_MOMENTS, Math.floor(L.length / MOMENT_STRIDE)), out = Float32Array.from(L.slice(L.length - n * MOMENT_STRIDE));
  L.length = 0; return out;
}

export function makeEngine(post, { budget = 14 } = {}) {
  let sim = null, speed = 1, until = Infinity, paused = false, acc = 0, last = 0, lastFrame = 0, lastLand = 0, lastHist = 0, histSent = 0;
  let lastGroups = 0, groupOf = new Map(), groupList = [];
  let rate = 0, rateT = 0, rateN = 0, running = false, newsSent = 0, traitSent = [], logSent = 0, watch = null, lastCard = 0, showScent = false, callSent = 0;
  const now = () => performance.now();
  const ch = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
  if (ch) ch.port1.onmessage = () => loop();
  const again = (soon) => { if (soon && ch) ch.port2.postMessage(0); else setTimeout(loop, 6); };

  // (the island's land file is fetched first, once; if it cannot be had the run is on the lab's own land, and the page says so)
  let starting = 0;
  async function start(settings) {
    const my = ++starting; let land = null, note = '';
    try { land = await loadLand(settings.world && settings.world.land !== undefined ? settings.world.land : 'dino-island-seed7'); } catch (e) { note = 'The island\'s land file could not be read (' + e.message + '): this run is on the lab\'s own land.'; }
    if (my !== starting) return;
    sim = makeSim(settings, { land }); sim.hurtLog = []; sim.breathLog = []; if (note) sim.note(note); histSent = 0; newsSent = 0; traitSent = []; logSent = 0; watch = null; acc = 0; until = Infinity; last = now(); callSent = 0;
    const w = sim.world;
    post({ type: 'world', W: w.W, H: w.H, cell: CELL, width: w.width, height: w.height, kind: w.type.slice(), fordRows: w.fordRows, seed: sim.seed, settings: sim.S, table: sim.T, breeding: sim.breeding.map((g) => ({ k: g.k, x: g.x, y: g.y, r: g.r, bank: g.bank })),
      clock: { tick: TICK, tpd: TPD, dpy: DPY, tpy: TPY, daySecs: DAY_SECS }, island: w.island ? w.islandInfo : null,
      // (round two: the island's trees and boulders, for the page to draw close up: where, how big, tree or boulder, how tall)
      obst: w.obstacles ? { n: w.obstacles.n, x: w.obstacles.x.slice(), y: w.obstacles.y.slice(), r: w.obstacles.r.slice(), kind: w.obstacles.kind.slice(), tall: w.obstacles.tall.slice() } : null });
    sendLand(); sendHist(); sendFrame();
    if (!running) { running = true; again(false); }
  }
  function sendLand() { const img = new Uint8ClampedArray(sim.world.N * 4); if (showScent) sim.world.paintScent(img); else sim.world.paint(img); post({ type: 'land', img }, [img.buffer]); lastLand = now(); }
  function sendHist(force) {
    const h = sim.hist; if (h.n === histSent && !force) return;
    // (each species' numbers since the last batch, and the list of species as it stands)
    const pop = h.pop.map((p, id) => ({ id, from: p.from, add: p.data.slice(Math.max(0, histSent - p.from)) }));
    const lines = sim.lines.map((l) => ({ id: l.id, k: l.k, name: l.name, parent: l.parent, born: l.born, ended: l.ended, n: l.n, why: l.why || '', deaths: Array.from(l.deaths), sick: l.sickNow, outbreaks: l.outbreaks, hatched: l.hatched }));
    // (each species' yearly gene averages and spreads since the last batch)
    const traits = h.traits.map((t, id) => ({ id, from: t.from, at: traitSent[id] || 0, add: t.rows.slice(traitSent[id] || 0) }));
    h.traits.forEach((t, id) => { traitSent[id] = t.rows.length; });
    post({ type: 'hist', from: histSent, n: h.n, every: h.every, perYear: h.perYear, plants: h.plants.map((a) => a.slice(histSent)), pop, lines, traits, years: h.years,
      // (the run log: its columns the first time, then each year's new rows)
      log: { at: logSent, cols: logSent === 0 ? sim.log.cols : null, add: sim.log.rows.slice(logSent) } });
    logSent = sim.log.rows.length;
    histSent = h.n; lastHist = now();
  }
  function sendFrame() {
    const buf = sim.pack(), C = sim.carcasses, N = sim.nests;
    // (what lies on the ground: carcasses [x, y, kg of meat left, kg it started with], nests [x, y, eggs, species])
    const dead = new Float32Array(C.length * 4), nests = new Float32Array(N.length * 4);
    for (let i = 0; i < C.length; i++) { dead[i * 4] = C[i].x; dead[i * 4 + 1] = C[i].y; dead[i * 4 + 2] = C[i].meat; dead[i * 4 + 3] = C[i].kg0; }
    for (let i = 0; i < N.length; i++) { nests[i * 4] = N[i].x; nests[i * 4 + 1] = N[i].y; nests[i * 4 + 2] = N[i].alive ? N[i].n : 0; nests[i * 4 + 3] = N[i].lin; }
    let news = null; if (sim.eventN > newsSent) { news = sim.events.slice(-Math.min(sim.events.length, sim.eventN - newsSent)); newsSent = sim.eventN; }
    // (the males' grounds [x, y, how far across, species line, the holder's id or 0, females, young], and the calls made
    // since the last frame [x, y, kind, why, how far it carries, the caller's weight in kg (DINO SOUND 2: the Dino Lab pitches a
    // young or small caller's call higher and the biggest lower; 0 if it is gone)]: the page draws each as a ring and plays its sound)
    const GR = sim.grounds, grounds = new Float32Array(GR.length * 7);
    for (let i = 0; i < GR.length; i++) { const g = GR[i], o = i * 7; grounds[o] = g.x; grounds[o + 1] = g.y; grounds[o + 2] = g.r; grounds[o + 3] = g.lin; grounds[o + 4] = g.male !== null ? g.male.id : 0; grounds[o + 5] = g.females; grounds[o + 6] = g.young; }
    const newCalls = Math.min(120, sim.callN - callSent, sim.calls.length), calls = new Float32Array(newCalls * CALL_STRIDE);
    let byId = null; const kgOf = (id) => { if (newCalls > 4 && !byId) byId = new Map(sim.animals.map((a) => [a.id, a])); const a = byId ? byId.get(id) : sim.animals.find((b) => b.id === id); return a ? a.m : 0; };
    for (let i = 0; i < newCalls; i++) { const c = sim.calls[sim.calls.length - newCalls + i], o = i * CALL_STRIDE; calls[o] = c.x; calls[o + 1] = c.y; calls[o + 2] = c.k; calls[o + 3] = c.why; calls[o + 4] = c.r; calls[o + 5] = kgOf(c.id); }
    callSent = sim.callN;
    const hurts = momentsOf(sim.hurtLog), breaths = momentsOf(sim.breathLog);
    // (round twelve: the sea's bodies, sinking or on the sea floor [x, y, depth, kg of meat left, kg it started with, species])
    const SC = sim.sea ? sim.sea.carcasses : [], seaDead = new Float32Array(SC.length * 7);
    // (seven numbers each: x, y, depth, the floor's depth there, meat left, its weight when it died, its kind)
    for (let i = 0; i < SC.length; i++) { const c = SC[i], o = i * 7; seaDead[o] = c.x; seaDead[o + 1] = c.y; seaDead[o + 2] = c.z; seaDead[o + 3] = c.floor; seaDead[o + 4] = c.meat; seaDead[o + 5] = c.kg0; seaDead[o + 6] = c.k; }
    // (round thirteen: the turtles' nests on the beach [x, y, eggs left, 1 if an egg eater dug into it in the last half minute], for the
    // Dino Lab to draw)
    const BN = sim.sea ? sim.sea.nests.filter((q) => q.dry && q.alive && q.n > 0) : [], beach = new Float32Array(BN.length * 4);
    for (let i = 0; i < BN.length; i++) { const q = BN[i]; beach[i * 4] = q.x; beach[i * 4 + 1] = q.y; beach[i * 4 + 2] = q.n; beach[i * 4 + 3] = q.dugAt !== undefined && sim.tick - q.dugAt < 60 ? 1 : 0; }
    // (the animal being watched: everything its card shows, a few times a second)
    let card = null; if (watch && now() - lastCard > 120) { card = cardOf(watch); lastCard = now(); }
    post({ type: 'frame', tick: sim.tick, speed, paused, rate, light: sim.light, wet: sim.world.wetNow, n: sim.animals.length + (sim.sea ? sim.sea.animals.length : 0), buf, dead, seaDead, beach, nests, news, card, tps: speed * BASE, grounds, calls, hurts, breaths, behind: acc, folk: sim.folk !== null ? folkNow(sim) : null, minds: sim.minds !== null ? mindsNow(sim) : null }, [buf.buffer, dead.buffer, seaDead.buffer, beach.buffer, nests.buffer, grounds.buffer, calls.buffer, hurts.buffer, breaths.buffer]);
    lastFrame = now();
  }
  // (round six: the big animals and the herds and packs, about once a second, for the Stories window. A big animal is a grown
  // or growing hunter of a kind that weighs over two tonnes grown; a herd or pack is three or more of a kind standing within
  // reach of one another, named after its longest-lived member, who is the one followed)
  function sendGroups() {
    const A = sim.animals, bySp = sim.T.ownSpecies > 0, now0 = groupsNow(sim, bySp), by = new Map();
    for (const a of A) { if (!a.alive) continue; const g = now0.id.get(a.id); let o = by.get(g); if (!o) by.set(g, o = { k: a.k, lin: a.lin, n: 0, young: 0, lead: a, x: 0, y: 0, form: bySp ? formOf(a) : '' }); o.n++; if (a.grow < 1) o.young++; o.x += a.x; o.y += a.y; if (a.born < o.lead.born || (a.born === o.lead.born && a.id < o.lead.id)) o.lead = a;
      if (packLeadId(a) === a.id && (o.fl === undefined || a.m > o.fl.m)) o.fl = a; }   // (round twenty-four: a pack seen with its leading female in it is named after her, the one it follows)
    groupOf = new Map(); groupList = [];
    const ent = new Map(); for (const [g, o] of by) { if (o.n < 3) continue; const e = { k: o.k, lin: o.lin, n: o.n, young: o.young, lead: (o.fl || o.lead).id, x: o.x / o.n, y: o.y / o.n, form: o.form }; groupList.push(e); ent.set(g, e); }
    for (const a of A) { const e = ent.get(now0.id.get(a.id)); if (e) groupOf.set(a.id, e); }
    const big = []; for (const a of A) if (a.alive && SPECIES[a.k].meat && a.adult > 2000) big.push({ id: a.id, k: a.k, lin: a.lin, sex: a.sex, grow: a.grow, age: (sim.tick - a.born) / TPY, state: a.state, health: a.health, x: a.x, y: a.y, kids: a.kids, kills: a.kills });
    post({ type: 'groups', big, groups: groupList.sort((p, q) => p.k - q.k || q.n - p.n), breeding: sim.T.breedGrounds > 0 ? sim.breeding.map((g) => [g.males, g.females, g.nests]) : null });
    lastGroups = now();
  }
  function bodyLine(a) {
    const sp = SPECIES[a.k], T = sim.T, fs = formShares(T, a.k, a.form); if (!fs || sp.sea) return null;
    const g0 = genesOf(sp), usual = formAdult(sp, a.form, T), top = (kg, g) => topSpeed(kg, g, T, (T.fatBase + T.fatMost * g[G.fat]) * 0.5) * fs[1] * runK(T, sp) * 3.6;
    return { adult: a.adult, usual, kmh: top(a.adult, a.g), usualKmh: top(usual, g0) };
  }
  function cardOf(a) {
    const t = a.target, L = sim.lines;
    return { id: a.id, lin: a.lin, k: a.k, tame: a.tm !== null ? { tame: a.tm.tame, trust: a.tm.trust } : null, name: L[a.lin].name, form: SPECIES[a.k].forms ? SPECIES[a.k].forms[a.form][0] : '', sex: a.sex, age: (sim.tick - a.born) / TPY, life: a.lifeSteps / TPY, grow: a.grow, kg: a.m, adultKg: a.adult, alive: a.alive, cause: a.cause, fail: a.alive ? failOf(sim, a) : 0, never: sim.T.oldNever > 0,
      energy: a.energy / a.eMax, water: a.water, tired: a.tired, wind: a.wind, health: a.health, state: a.state, why: a.why, u: [a.uFear, a.uThirst, a.uHunger, a.uRest, a.uMate],
      // (round sixteen: its own grown weight and top speed against its species' usual, with "Each species lives by its own weight and speed")
      body: bodyLine(a),
      kmh: a.vtop * a.slow * 3.6, walkKmh: a.walk * a.slow * 3.6, restDay: a.restSec * DAY_SECS, reserveDays: a.energy / (a.restSec * DAY_SECS), len: a.len, step: (a.next - a.last) * TICK,
      hurt: { bleed: a.bleed > 0, leg: a.leg / 20, jaw: a.jaw / 20, ribs: a.ribs / 20, limp: a.limp, lost: a.lostWeapon, wound: a.wound, sick: a.sick / 20, immune: sim.tick < a.immuneUntil && a.sick === 0, worms: a.worms, scars: a.scars },
      fam: { mom: a.mom, dad: a.dad, kids: a.kids, gen: a.gen, young: a.dependents, eggs: a.nest ? a.nest.n : 0, gravid: a.gravid > 0, kills: a.kills, withMom: !!a.momRef,
        // (round fourteen: the male she mated with, while she carries his eggs, and his species; whether species keep to their own)
        mate: a.gravid > 0 && a.mate ? { id: a.mate.id, form: formOf(a.mate) } : null, own: sim.T.ownSpecies > 0 },
      target: t && t.alive ? { id: t.id, name: L[t.lin].name, kg: t.m, young: t.grow < 1, form: formOf(t) } : null, genes: Array.from(a.g), x: a.x, y: a.y, herd: a.herdN,
      // (round six: its life story, and the herd or pack it is in as last seen)
      story: a.story ? a.story.slice() : [], group: groupOf.get(a.id) || null, avoid: a.avoidC && a.why === 46 ? { x: a.avoidC.x, y: a.avoidC.y } : null,
      warnOf: a.warnOf && a.warnOf.alive && a.state === 9 ? { id: a.warnOf.id, k: a.warnOf.k } : null,
      // (round twenty-eight: the raptors in the show it makes or faces; held: it has held its body against them and is still at it)
      pack: a.pkN ? { n: a.pkN, held: heldBody(sim, a) } : null,
      // (its group and its place in it)
      grp: { holds: a.ground !== null ? { r: a.ground.r, females: a.ground.females, young: a.ground.young } : null, inGround: a.grp !== null ? { male: a.grp.male !== null ? a.grp.male.id : 0, females: a.grp.females } : null,
        lead: packLeadId(a),   // (round twenty-four, "The biggest female leads a raptor pack": the female its pack follows (its own id if it is she), else 0)
        landless: a.landless, partner: a.partner !== null && a.partner.alive ? a.partner.id : 0, fam: a.famRef !== null && a.famRef.alive ? a.famRef.id : 0, left: a.left,
        kindHolds: sim.T.groundSize > 0 && a.g[G.territory] > HOLD_AT, until: sim.T.familyYoung, calledAgo: a.calledAt > 0 ? (sim.tick - a.calledAt) / TPD : -1, contestAgo: a.contestAt > 0 ? (sim.tick - a.contestAt) / TPD : -1 },
      // (round five: a hunter's tally of how its carcass trips have paid, and how hard hunger is driving it)
      hunt: { pay: a.carcPay, trips: a.trips, k: a.hungerK, onTrip: a.trip !== null, over: a.overCarc && (a.state === STALK || a.state === CHASE), learn: sim.T.learnHunt, hunger: sim.T.hungerHunt, help: sim.T.youngHunt,
        // (round seven: what it remembers, where it lies in wait, whether it hunts by night)
        mem: a.hm !== null ? { spots: a.hm.spots.length, water: a.hm.spots.filter((q) => q.water).length, searched: a.hm.vis.reduce((n, v) => n + (v > 0 && sim.tick - v < 20 * TPD ? 1 : 0), 0), squares: a.hm.vis.length } : null,
        ambush: sim.T.ambush > 0 && sim.tick < a.ambUntil, night: sim.T.nightHunt > 0 && a.seeN > 0.6 * a.seeD, reach: sim.reachK },
      // (round seven: a plant eater's alarm, whether it keeps near a three-horn, and the herd's move off after a kill)
      sea: a.sea ? seaCard(sim.sea, a, sim) : null,   // (round twelve: a swimmer's depth, the floor under it, its breath)
      herd7: { alarm: a.alarm, cycle: sim.T.herdCycle, nearArmed: a.gD >= 0 && a.gD < 60, mingle: sim.T.mingle > 0 && a.adult < 1000, off: sim.T.moveOff > 0 && sim.tick < a.offUntil } };
  }
  // (a species brought in by hand: a herd of it at a place, or spread over the map; a species that had died out comes back as a new line)
  function addSpecies(k, n, at) {
    if (SPECIES[k].sea) return addSwimmers(k, n, at);
    let lin = -1; for (const l of sim.lines) if (l.k === k && l.ended < 0 && l.parent < 0) lin = l.id;
    if (lin < 0) { const again = sim.lines.some((l) => l.k === k); lin = sim.addLine(k, -1, SPECIES[k].name + (again ? ' (brought back)' : '')); }
    const made = addHerds(sim, k, lin, sim.lines[lin].base, n, at); sim.lines[lin].n += made.length; sim.nextDue = sim.tick;
    sim.note(made.length + ' ' + sim.lines[lin].name + (made.length === 1 ? '' : 's') + ' added by hand');
  }
  // (round twelve: a sea kind brought in by hand: a family of it in open water at the place asked, or where the sea is deep enough)
  function addSwimmers(k, n, at) {
    const S = sim.sea; if (!S) return;
    let lin = -1; for (const l of sim.lines) if (l.k === k && l.ended < 0 && l.parent < 0) lin = l.id;
    if (lin < 0) { const again = sim.lines.some((l) => l.k === k); lin = sim.addLine(k, -1, SPECIES[k].name + (again ? ' (brought back)' : '')); }
    const spot = at && S.floorAt(at[0], at[1]) > 6 ? at : null;
    const made = addFamily(sim, S, k, lin, sim.lines[lin].base, Math.max(1, n | 0), spot);
    sim.note(made.length + ' ' + sim.lines[lin].name + (made.length === 1 ? '' : 's') + ' added by hand');
  }
  function loop() {
    if (!sim) { running = false; return; }
    const t0 = now(); let did = 0;
    if (!paused) {
      // (the run's clock against the wall clock: whole ticks, worked in chunks so a frame is never kept waiting)
      if (speed === 0) { while (now() - t0 < budget) { const s0 = sim.tick; sim.runTo(s0 + 240); did += sim.tick - s0; } }
      else {
        acc += (t0 - last) * speed * BASE / 1000; if (acc > speed * BASE) acc = speed * BASE;   // (never more than a second behind)
        while (acc >= 1 && now() - t0 < budget) { const n = Math.min(Math.floor(acc), 240, Math.max(1, until - sim.tick)), s0 = sim.tick; sim.runTo(s0 + n); acc -= n; did += n; if (sim.tick >= until) { speed = 1; until = Infinity; acc = 0; } }
      }
    }
    last = t0; rateN += did;
    if (t0 - rateT > 500) { rate = rateN * 1000 / (t0 - rateT); rateN = 0; rateT = t0; }
    const t1 = now();
    if (t1 - lastFrame > 32 && (did || t1 - lastFrame > 250)) sendFrame();
    if (t1 - lastLand > (showScent ? 120 : 400) && (did || t1 - lastLand > 2000)) sendLand();
    if (t1 - lastHist > 250) sendHist();
    if (t1 - lastGroups > 1000 && (did || t1 - lastGroups > 3000)) sendGroups();
    again(!paused && (speed === 0 || acc >= 1));
  }
  const handle = (m) => {
    if (m.type === 'start') start(m.settings);
    else if (m.type === 'speed') { speed = m.v; until = Number.isFinite(m.to) && sim && m.to > sim.tick ? m.to : Infinity; acc = 0; }          // (to: at that tick, and not one later, it goes on at 1x by itself, however slow the page is)
    else if (m.type === 'pause') { paused = !!m.on; last = now(); if (sim) sendFrame(); }
    else if (!sim) return;
    else if (m.type === 'set') { setPath(sim.S, m.path, m.value); }
    else if (m.type === 'view') { showScent = !!m.scent; sendLand(); }
    else if (m.type === 'watch') { watch = m.id ? findAny(sim, m.id) : null; lastCard = 0; sendFrame(); }
    else if (m.type === 'add') { addSpecies(m.k, m.n, m.at); sendHist(true); sendFrame(); }
    else if (m.type === 'remove') {
      if (m.id) { const a = findAny(sim, m.id); if (a) { if (a.sea) seaDie(sim, sim.sea, a, REMOVED); else die(sim, a, REMOVED); } }
      else { let n = 0; for (const a of sim.animals) if (a.k === m.k) { die(sim, a, REMOVED); n++; } if (sim.sea) { for (const a of sim.sea.animals) if (a.k === m.k) { seaDie(sim, sim.sea, a, REMOVED); n++; } for (const q of sim.sea.nests) if (q.k === m.k) q.n = 0; sim.sea.animals = sim.sea.animals.filter((a) => a.alive); } for (const nest of sim.nests) if (nest.k === m.k) nest.n = 0; sim.note(n + ' ' + SPECIES[m.k].name + (n === 1 ? '' : 's') + ' removed by hand'); }
      sim.animals = sim.animals.filter((a) => a.alive); sendFrame();
    }
    else if (m.type === 'feed') {
      // (plants put back by hand: every layer filled within a few cells of the place)
      const w = sim.world, cx = Math.floor(m.x / CELL), cy = Math.floor(m.y / CELL), R = 5;
      for (let y = Math.max(0, cy - R); y <= Math.min(w.H - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(w.W - 1, cx + R); x++) {
        if (Math.hypot(x - cx, y - cy) > R || w.type[y * w.W + x] !== LAND) continue;
        for (const l of [LOW, SHRUB, HIGH]) w.amt[l][y * w.W + x] = w.cap[l][y * w.W + x] * sim.S.world.plants * w.plantScale;
      }
      sendLand();
    }
    else if (m.type === 'move') { const a = sim.animals.find((x) => x.id === m.id); if (a && sim.world.canWalk(m.x, m.y, a)) { a.x = m.x; a.y = m.y; a.homeX = m.x; a.homeY = m.y; a.cell = sim.world.cellAt(m.x, m.y); a.bank = sim.world.bank[a.cell]; a.thinkAt = sim.tick; a.x0 = a.x; a.y0 = a.y; a.vx = a.vy = 0; a.last = sim.tick; a.next = sim.tick + 1; sim.nextDue = Math.min(sim.nextDue, a.next); sendFrame(); } }
    else if (m.type === 'fence') changeFence(sim, m);   // (a built fence's pieces put up and taken down, fence.js)
    else if (m.type === 'folk') tellFolk(sim, m);   // (where people are, the food they offer, what a tame one is asked: tame.js)
    else if (m.type === 'mind') tellMind(sim, m);   // (how scary it is, where people and the lab are, a pack called, a blow to one: people.js)
    else if (m.type === 'fish') post({ type: 'fish', at: tellFish(sim, m) });   // (what people ask of the water's fish, and take of them: fishing.js)
    else if (m.type === 'sicken') { const a = sim.animals.find((x) => x.id === m.id); if (a) { a.immuneUntil = 0; sicken(sim, a); sim.note('A sickness was started by hand in a ' + sim.lines[a.lin].name); } }
    else if (m.type === 'bench') {
      // (for timing the lab: fill the map to `n` animals, in the starters' shares, and count the steps run in a few seconds)
      const kinds = SPECIES.map((sp, k) => [k, sim.S.species[sp.id].on ? sim.S.species[sp.id].n : 0]).filter((p) => p[1] > 0), tot = kinds.reduce((s, p) => s + p[1], 0);
      const need = m.n - sim.animals.length; if (need > 0) for (const [k, share] of kinds) addSpecies(k, Math.round(need * share / tot));
      const t0 = now(); let steps = 0; while (now() - t0 < (m.ms || 2500)) { const s0 = sim.tick; sim.runTo(s0 + 120); steps += sim.tick - s0; }
      post({ type: 'bench', asked: m.n, start: m.n, end: sim.animals.length, stepsPerSec: steps * 1000 / (now() - t0) }); sendLand(); sendHist(true); sendFrame();
    }
    else if (m.type === 'rename') { if (sim.lines[m.id] && m.name) sim.lines[m.id].name = String(m.name).slice(0, 40); sendHist(true); }
    else if (m.type === 'cost') { sim.T[m.key] = m.value; sim.S.costs[m.key] = m.value; sim.refit(); }
  };
  return { handle, get sim() { return sim; } };
}
