// THE SIMULATION ITSELF: no page, no drawing, nothing but the rules, so the same file runs in the page's background
// worker, in the tests and in the batch runner. THE REAL-TIME LAB: one step moves the clock on by a tick, half a real second;
// each animal moves on only on the ticks its own step ends (behaviour.js stepAnimals), and runTo skips the ticks on which
// nothing happens, so fast-forward costs only what the animals do. The same seed and settings always give the same run,
// stepped tick by tick at 1x or skipped through at the fastest, watched or not (the tests check it).
import { makeRng } from './rng.js?v=34';
import { makeWorld, TPD, TPY, lightAt, heatAt, setClock } from './world.js?v=38';
import { settingsWith } from './settings.js?v=39';
import { tableWith, familyOf, adultMass } from './costs.js?v=38';
import { makeTally, logColumns, logYear } from './runlog.js?v=39';
import { SPECIES, genesOf } from './species.js?v=39';
import { G } from './traits.js?v=34';
import { populate, fitGenes, pack, STRIDE } from './animals.js?v=41';
import { makeGrid, rates, stepAnimals, groundsDay, roomDay, stuckWatch, lowNow } from './behaviour.js?v=46';
import { healthDay } from './health.js?v=46';
import { yearly } from './lineage.js?v=39';
import { makeHerdWatch, watchHerds, EVERY as HERD_EVERY } from './herds.js?v=38';
import { placeBreeding, breedingDay } from './breeding.js?v=39';
import { makeSea, stepSea } from './sea.js?v=46';
import { formName } from './real.js?v=35';
import { setDownHerd, setDownNear } from './firstherd.js?v=9';
import { startFence } from './fence.js?v=1';
import { stepFolk, startFolk } from './tame.js?v=11';
import { stepMinds } from './people.js?v=15';
import './hunters.js?v=13';          // (a meat eater won over: so too)
import './eggs.js?v=13';          // (nests, eggs, babies: it hooks itself into tame.js)

// (the charts' samples: twice a day; the plants regrow five times a day; the scent fades ten times a day: ticks, from the clock)
const sampleEvery = () => TPD / 2, growEvery = () => TPD / 5, scentEvery = () => TPD / 10, lifeDay = () => Math.round(TPY / 20);

// (once a day: each kind's numbers against its usual numbers at this scale, for the balancing hands: `few` 0 at or above its
// usual numbers, rising to 1 as it nears none; and the chance a hatchling is male, leaning to the sex its grown are short of)
// (the real-time lab: a kind's usual number is its family: the number set for it, else the family rule by its adult weight)
// (round fourteen, "Species keep to their own": the species inside a kind that has several, each counted (animals and eggs in their
// nests) twice a day; when the last of one has died, and no egg of it is left, the news says so. `sim.formN[k * 4 + f]` how many now,
// `sim.formGone[k * 4 + f]` the tick it was gone at (0: there, or never was))
function speciesGone(sim) {
  const n = SPECIES.length * 4; if (!sim.formN) { sim.formN = new Int32Array(n); sim.formSeen = new Uint8Array(n); sim.formGone = new Float64Array(n); }
  const N = sim.formN; N.fill(0);
  for (const a of sim.animals) N[a.k * 4 + ((a.form | 0) & 3)]++;
  for (const q of sim.nests) if (q.alive && q.n > 0) N[q.k * 4 + ((q.form | 0) & 3)] += q.n;
  for (let k = 0; k < SPECIES.length; k++) {
    const F = SPECIES[k].forms; if (!F || F.length < 2) continue;
    for (let f = 0; f < F.length && f < 4; f++) { const i = k * 4 + f;
      if (N[i] > 0) { sim.formSeen[i] = 1; sim.formGone[i] = 0; continue; }
      if (sim.formSeen[i] && !sim.formGone[i]) { sim.formGone[i] = sim.tick; let left = 0; for (let g = 0; g < F.length && g < 4; g++) if (N[k * 4 + g] > 0) left++;
        sim.note('The last ' + formName(F[f][0]) + ' has died: ' + (left ? 'the ' + SPECIES[k].name.toLowerCase() + 's have ' + left + ' species left' : 'no ' + SPECIES[k].name.toLowerCase() + ' is left')); } }
  }
}
export function usualOf(sim, k) { const sp = SPECIES[k], set = sim.S.species[sp.id]; return set && set.n > 0 ? set.n : familyOf(adultMass(genesOf(sp), sim.T), sim.T); }
function countKinds(sim) {
  const n = SPECIES.length; if (!sim.kindN) { sim.kindN = new Int32Array(n); sim.few = new Float32Array(n); sim.many = new Float32Array(n); sim.pMale = new Float32Array(n).fill(0.5); }
  const N = sim.kindN, M = new Int32Array(n), F = new Int32Array(n); N.fill(0);
  // (round two: "Babies balance the sexes" counts every one of its kind, the young growing up as well as the grown, so a kind whose
  // grown are all one sex but whose young are not already balanced is not tipped the other way)
  for (const a of sim.animals) { N[a.k]++; if (a.sex) F[a.k]++; else M[a.k]++; }
  const hs = sim.T.handSexes || 0;
  // (`many`: how far above its usual numbers, 0 at or below, 1 at twice, for "Many means fewer eggs")
  if (!sim.usualN) sim.usualN = new Float32Array(n);
  // (round three: each sex's own `few` for "Fewer of one sex, less death": the last of a sex counts as all but gone)
  if (!sim.fewSex) sim.fewSex = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) { const u = usualOf(sim, k); sim.usualN[k] = u; sim.fewSex[k * 2] = Math.max(0, 1 - (M[k] - 1) / (u / 2)); sim.fewSex[k * 2 + 1] = Math.max(0, 1 - (F[k] - 1) / (u / 2)); sim.few[k] = Math.max(0, 1 - N[k] / u); sim.many[k] = Math.max(0, N[k] / u - 1); sim.pMale[k] = hs > 0 && M[k] + F[k] > 0 ? Math.max(0.15, Math.min(0.85, 0.5 + 0.5 * hs * (F[k] - M[k]) / (F[k] + M[k]))) : 0.5; }
}
// (round seven: a kind's own genes, with its "fight back" buff added when the cost table's number for it is above 0: the
// dome-heads' "Dome-heads fight back")
function buffed(sp, T) {
  const g = genesOf(sp); if (!sp.buff || !(T.domeTough > 0)) return g;
  for (const key in sp.buff) g[G[key]] = Math.min(1, g[G[key]] + (sp.buffT && sp.buffT[key] ? T[sp.buffT[key]] : sp.buff[key]) * T.domeTough);
  return g;
}
// (`land`: the island's land file, read (island.js); without it, or with world.land 'lab', the lab's own land)
export function makeSim(over, { land = null } = {}) {
  const S = settingsWith(over), seed = S.seed | 0;
  setClock(S.clock.dayMin, S.clock.dpy);   // (the run's day and year: every module reads them from world.js)
  const sim = {
    S, seed, tick: 0, rng: makeRng(Math.imul(seed, 2654435761) + 12345), world: null, T: tableWith(S.costs),
    light: 1, heat: 0, animals: [], carcasses: [], nests: [], nextId: 1, germCells: [], grounds: [], calls: [], callN: 0,
    // the last few things worth telling (the page shows them as they happen)
    events: [], eventN: 0,
    // (what a page has told of people, the food they offer, and the animals they have fed: tame.js; null till it does)
    folk: null, tameAt: 0,
    // (how scary the game is, where people and the lab are, and which animals have them in mind: people.js; null till a page says)
    minds: null, lures: null,          // (lures: what smells of meat and is no body, told by a page: people.js `smell`)
    // every species there has been in this run: the ones it started with, and any that split off later
    lines: [],
    // what the charts draw: one sample every SAMPLE steps
    // (traits: for each species, one row a year: the average of each of the 36 genes, then the spread of each)
    hist: { every: sampleEvery(), perYear: TPY, n: 0, plants: [[], [], []], pop: [], years: 0, traits: [] }, nextDue: 0,
    // the run log (runlog.js): this year's counts for each kind, and a row a year for each kind
    tally: [], log: { kinds: [], cols: [], rows: [] }, mapLow: 0, mapShrub: 0, mapDays: 0, herdWatch: makeHerdWatch(),
  };
  sim.world = makeWorld(seed, S.world, S.world.land !== 'lab' ? land : null, sim.T);   // (round two: the cost table says which trunks stop which bodies)
  sim.addLine = (k, parent, name, base) => {
    const id = sim.lines.length;
    // (deaths by cause, as behaviour.js's CAUSES; eggs laid, young hatched, young that died before growing up, eggs it has raided)
    sim.lines.push({ id, k, name: name || SPECIES[k].name, parent, born: sim.tick, ended: -1, n: 0, base: base || buffed(SPECIES[k], sim.T), deaths: new Int32Array(9), deathsYoung: new Int32Array(9), hunts: 0, kills: 0, killKg: 0, sickNow: 0, sickEver: 0, sparks: 0, outbreaks: 0, outbreak: false, outbreakDead: 0, eggs: 0, hatched: 0, diedYoung: 0, raids: 0 });
    sim.hist.pop.push({ from: sim.hist.n, data: [] }); sim.hist.traits.push({ from: sim.hist.years, rows: [] });
    return id;
  };
  // (the cost table changed: every body is worked out again)
  sim.refit = () => { rates(sim); for (const a of sim.animals) fitGenes(sim, a); };
  sim.note = (text) => { sim.events.push({ tick: sim.tick, text }); sim.eventN++; if (sim.events.length > 40) sim.events.shift(); };
  sim.sample = () => {
    const h = sim.hist, L = sim.lines;
    for (let l = 0; l < 3; l++) h.plants[l].push(Math.round(sim.world.share[l] * 1000) / 10);
    for (const ln of L) ln.n = 0;
    for (const a of sim.animals) L[a.lin].n++;
    if (sim.sea) for (const a of sim.sea.animals) L[a.lin].n++;
    for (const ln of L) {
      if (ln.ended >= 0) continue;
      h.pop[ln.id].data.push(ln.n);
      if (ln.n === 0 && sim.tick > ln.born && !sim.nests.some((n) => n.alive && n.lin === ln.id) && !(sim.sea && sim.sea.nests.some((n) => n.alive && n.n > 0 && n.lin === ln.id))) { ln.ended = sim.tick; sim.note('The last ' + ln.name + ' has died'); }
    }
    if (sim.T.ownSpecies > 0) speciesGone(sim);
    h.n++;
  };
  sim.pack = () => { const out = new Float32Array((sim.animals.length + (sim.sea ? sim.sea.animals.length : 0)) * STRIDE); pack(sim, out, (a) => lowNow(sim.T, a)); return out; };
  // (one tick: the land's turns that fall on it, and the animals whose step it is)
  sim.step = () => {
    const t = sim.tick, ge = growEvery(), se = scentEvery(), ld = lifeDay(), he = 2 * TPD;
    sim.light = lightAt(t); sim.heat = heatAt(t, S.world.seasons);
    if (t % ge === 0) sim.world.grow(t, ge / TPD);
    // (scent fades: to half in `scentHalf` hours, sooner in the rains)
    if (t % se === 0) sim.world.fadeScent(Math.pow(0.5, se / (sim.T.scentHalf / 24 * TPD) * (1 + sim.T.scentRain * sim.world.wetNow)));
    if (sim.folk !== null) stepFolk(sim);
    if (sim.minds !== null) stepMinds(sim);
    stepAnimals(sim);
    if (sim.sea) stepSea(sim);   // (round twelve: the sea's swimmers, after the land's, on their own steps and dice)
    if (t % ld === ld - 1) healthDay(sim);
    if (t % TPD === 0) { groundsDay(sim); breedingDay(sim); countKinds(sim); roomDay(sim); sim.mapLow += sim.world.share[0]; sim.mapShrub += sim.world.share[1]; sim.mapDays++; for (const n of sim.nests) if (n.alive) sim.tally[n.k].nestDays++; }
    if (t % he === he - 1) watchHerds(sim);
    if (t % Math.round(TPD / 10) === 0) stuckWatch(sim);   // (round twenty-four: the stuck-animal alarm, only looks; on a tick runTo stops at anyway)
    if (t % TPY === TPY - 1) { yearly(sim); logYear(sim); }
    if (t % sampleEvery() === 0) sim.sample();
    sim.tick = t + 1;
  };
  // (on to tick `end`: only the ticks on which an animal steps or the land has a turn are worked; the rest are skipped, which
  // changes nothing, so a run is the same whether it is stepped tick by tick or skipped through)
  sim.runTo = (end) => {
    // (animals of a saved game that are to be set down at the hour it was saved at: the run gets there first, tame.js startFolk)
    if (sim.tameAt > 0 && end >= sim.tameAt) { const at = sim.tameAt; sim.tameAt = 0; if (sim.tick < at) sim.runTo(at); startFolk(sim, sim.S.world.tame); }
    const ge = growEvery(), se = scentEvery(), ld = lifeDay(), he = 2 * TPD, sa = sampleEvery(), cv = Math.round(TPD / 10);
    const next = (t, p, off = 0) => { const r = ((t - off) % p + p) % p; return r === 0 ? t : t + p - r; };
    while (sim.tick < end) {
      const t = sim.tick;
      const due = sim.sea && sim.sea.due < sim.nextDue ? sim.sea.due : sim.nextDue;
      let n = due > t ? due : t;
      if (n > t) n = Math.min(n, next(t, ge), next(t, se), next(t, ld, ld - 1), next(t, TPD), next(t, he, he - 1), next(t, TPY, TPY - 1), next(t, sa), next(t, cv));
      if (n >= end) { sim.tick = end; break; }
      sim.tick = n; sim.step();
    }
  };
  makeGrid(sim); rates(sim);
  populate(sim);
  // (a clearing (physics.js makeObstacles): any that starts in it is set down at its edge, facing out: a young one laid at its mother's side, a flier)
  if (sim.world.clearing) { const w = sim.world, c = w.clearing; for (const a of sim.animals) { const dx = a.x - c.x, dy = a.y - c.y, d = Math.hypot(dx, dy) || 1, R = c.r + a.bodyS + a.bodyR + 0.1; if (d >= R) continue; const h = Math.atan2(dy, dx); a.x = a.x0 = c.x + Math.cos(h) * R; a.y = a.y0 = c.y + Math.sin(h) * R; a.h = h; a.homeX = a.x; a.homeY = a.y; a.cell = w.cellAt(a.x, a.y); a.bank = w.bank[a.cell]; } }
  // (a page's own beginning: a plant-eating family set down where it asks, firstherd.js; asked for by nobody else)
  { const first = S.world.first ? setDownHerd(sim, S.world.first) : null; if (S.world.near) setDownNear(sim, S.world.near, first); }
  // (a fence that stands as the run begins, a saved game's: fence.js; asked for by nobody else)
  if (S.world.fence) startFence(sim, S.world.fence);
  sim.breeding = placeBreeding(sim);   // (round six: each kind's breeding grounds, chosen from the land; used only with the switch on)
  // (round twelve, THE SEA: its four kinds after every land kind, with the sea's own dice (sea.js), so the land's run is as without it)
  sim.sea = makeSea(sim, S.world.land !== 'lab' ? land : null);
  countKinds(sim); roomDay(sim);
  // (the run log follows the kinds the run starts with)
  for (let k = 0; k < SPECIES.length; k++) sim.tally.push(makeTally());
  sim.log.kinds = sim.lines.map((l) => l.k); sim.log.cols = logColumns(sim.log.kinds);
  yearly(sim);   // (year 0: where every species starts)
  // (the animals that trusted someone in a saved game, found again: tame.js; asked for by nobody else)
  if (S.world.tame) { if (S.world.tameAt > 0) sim.tameAt = S.world.tameAt; else startFolk(sim, S.world.tame); }
  return sim;
}
