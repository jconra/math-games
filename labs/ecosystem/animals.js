// AN ANIMAL: its genes, where it is, what it needs and what has happened to it. This file makes animals and works
// out each one's body from its genes by the cost rules (costs.js): how much it weighs, burns, how fast it runs, how
// far it senses. What animals DO is behaviour.js; what goes wrong with them is health.js.
import { G } from './traits.js';
import { SPECIES, WEAPONS } from './species.js';
import { FOODS, TPD, TPY, LAND, POND, CELL } from './world.js';
import * as C from './costs.js';
import { founder } from './genetics.js';

export const STRIDE = 22;   // numbers sent to the page for each animal (see pack, below)
// what an animal is doing (the page shows these words)
export const DOING = ['idle', 'wandering', 'eating', 'going to water', 'drinking', 'resting', 'fleeing', 'stalking', 'chasing', 'fighting', 'eating a kill', 'looking for a mate', 'following its mother', 'staying with the herd', 'guarding its nest', 'heading for food', 'crossing the river', 'looking for food', 'driving off a rival', 'fishing'];
export const IDLE = 0, WANDER = 1, GRAZE = 2, TO_WATER = 3, DRINK = 4, REST = 5, FLEE = 6, STALK = 7, CHASE = 8, FIGHT = 9, FEED = 10, COURT = 11, FOLLOW = 12, HERD = 13, GUARD = 14, TO_FOOD = 15, CROSS = 16, SEEK = 17, RIVAL = 18, FISHING = 19;

export class Animal {
  constructor() {
    this.id = 0; this.k = 0; this.lin = 0; this.sex = 0; this.g = null; this.alive = true; this.gen = 0;
    this.x = 0; this.y = 0; this.h = 0; this.vx = 0; this.vy = 0; this.v = 0; this.cell = 0; this.bank = 0;
    this.born = 0; this.grow = 1; this.m = 1; this.adult = 1; this.hatch = 1;
    // needs: reserves of food, water (0..1), tiredness (0..1), breath for running (0..1), the urge to mate (0..1), health (0..1)
    this.energy = 0; this.eMax = 1; this.water = 1; this.tired = 0; this.wind = 1; this.urge = 0; this.health = 1; this.gut = 0;
    // what it is doing, why, and where it is headed
    this.state = IDLE; this.why = 0; this.tx = 0; this.ty = 0; this.target = null; this.thinkAt = 0; this.until = 0; this.pace = 0; this.day = 0;
    // its body, worked out from its genes by the cost rules (fitGenes, fitMass)
    this.restStep = 0; this.vtop = 1; this.load = 0; this.fatS = 0; this.turn = 0.5; this.bite = 0; this.digest = 0.5; this.attn = 1; this.wUse = 0; this.eff = null; this.meatEff = 0;
    this.seeD = 0; this.seeN = 0; this.hear = 0; this.nose = 0; this.seen = 1; this.show = 0; this.strike = 0; this.tough = 1; this.heat = 0; this.hShrub = 0; this.hHigh = 0;
    this.growSteps = 1; this.lifeSteps = 1; this.windSteps = 10; this.healDay = 0; this.len = 1; this.eats = 0;
    // family
    this.mom = 0; this.dad = 0; this.momRef = null; this.kids = 0; this.nest = null; this.gravid = 0; this.mate = null; this.lastBred = -1e9; this.dependents = 0;
    // injuries, sickness, parasites (health.js)
    this.bleed = 0; this.leg = 0; this.jaw = 0; this.ribs = 0; this.limp = 0; this.lostWeapon = 0; this.wound = 0; this.sick = 0; this.immuneUntil = 0; this.worms = 0; this.scars = 0;
    // memory and learning
    this.memWx = -1; this.memWy = 0; this.memWt = 0; this.memFx = -1; this.memFy = 0; this.memFv = 0; this.memFt = 0; this.memDx = -1; this.memDy = 0; this.memDt = 0;
    this.shyOf = -1; this.shyUntil = 0; this.likes = -1; this.hitBy = null; this.hitAt = -1e9; this.homeX = 0; this.homeY = 0; this.kills = 0; this.cause = 0;
  }
}

const s3 = (t) => t * t * (3 - 2 * t);
// (what depends only on its genes and the cost table: done at birth, and again for everyone when the table changes)
export function fitGenes(sim, a) {
  const g = a.g, T = sim.T, sp = SPECIES[a.k];
  a.adult = C.adultMass(g, T); a.hatch = C.clutchOf(a.adult, g, T).each;
  a.load = C.loadOf(g, T); a.fatS = C.fatShareOf(g, T);
  a.digest = C.digestOf(g, T); a.attn = C.attentionOf(g, T); a.wUse = C.waterUse(g, T) / TPD;
  a.growSteps = C.growYears(a.adult, g, T) * TPY; a.lifeSteps = C.lifeYears(a.adult, g, T) * TPY;
  a.show = C.displayOf(g, T);
  // what it gets from each food: its species' diet, widened (and thinned) by its diet range
  if (!a.eff) a.eff = new Float32Array(FOODS.length);
  let eats = 0;
  for (let f = 0; f < FOODS.length; f++) { const e = C.dietOf(sp.eats[FOODS[f]] || 0, sp.stretch[FOODS[f]] || 0, g, T); a.eff[f] = e; if (e > 0.12) eats |= 1 << f; }
  a.eats = eats;
  fitMass(sim, a);
}
// (what depends on its weight right now: done once a day as it grows)
export function fitMass(sim, a) {
  const g = a.g, T = sim.T, sp = SPECIES[a.k];
  const m = a.hatch + (a.adult - a.hatch) * s3(a.grow < 1 ? a.grow : 1);
  a.m = m; a.eMax = C.reservesOf(m, g, T); if (a.energy > a.eMax) a.energy = a.eMax;
  a.restStep = C.restFood(m, g, T) / TPD;
  a.vtop = C.topSpeed(m, g, T, a.fatS * (a.energy / a.eMax));
  a.turn = C.turnRate(m, g, T); a.bite = C.biteRate(m, T);
  const h = C.heightOf(m, g); a.hShrub = C.shrubReach(h); a.hHigh = C.highReach(h);
  a.seeD = T.sight * 0.92 * g[G.daySight] * (1 - T.glare * g[G.nightSight]); a.seeN = T.sight * 0.92 * g[G.nightSight];
  a.hear = C.hearingOf(g, T); a.nose = C.smellOf(g, T); a.seen = C.seenOf(m, g, T); a.heat = C.heatHold(m, g, T);
  a.windSteps = (T.windSteps || 12) * (0.3 + 1.4 * g[G.stamina]);
  a.strike = (T.strike || 1) * (0.2 + g[G.attack]) * Math.pow(m, 0.67) * (a.lostWeapon ? (T.lostWeapon || 0.65) : 1);
  a.tough = Math.pow(m, 0.67) * (1 + (T.armourBlock || 2) * g[G.armour] * (0.3 + 0.7 * Math.min(1, a.grow)));
  a.healDay = (T.heal || 0.05) * (0.3 + g[G.healing]) * C.paceOf(g, T);
  // (drawn length in map units: weight to the one-third, four-legged animals stockier)
  a.len = (sp.shape.legs === 4 ? 0.62 : 0.8) * Math.pow(m, 1 / 3) * (0.85 + 0.2 * g[G.neck] + 0.15 * g[G.tail]);
}

export function makeAnimal(sim, k, lin, genes, x, y, grow) {
  const a = new Animal(), rng = sim.rng;
  a.id = sim.nextId++; a.k = k; a.lin = lin; a.g = genes; a.sex = rng.next() < 0.5 ? 0 : 1;
  a.x = x; a.y = y; a.h = rng.next() * 6.283; a.homeX = x; a.homeY = y; a.cell = sim.world.cellAt(x, y); a.bank = sim.world.bank[a.cell];
  a.grow = grow; a.energy = 1e9;
  fitGenes(sim, a);
  a.born = sim.tick - Math.round(grow * a.growSteps);
  a.energy = a.eMax * 0.7; a.water = 0.6 + 0.4 * rng.next(); a.thinkAt = sim.tick + rng.int(8); a.day = rng.int(TPD);
  return a;
}

// ---- the animals a run starts with: each species in a few herds, on both banks, of all ages ----
export function populate(sim) {
  const w = sim.world, rng = sim.rng;
  for (let k = 0; k < SPECIES.length; k++) {
    const sp = SPECIES[k], set = sim.S.species[sp.id]; if (!set || !set.on) continue;
    const lin = sim.addLine(k, -1), base = sim.lines[lin].base;
    addHerds(sim, k, lin, base, Math.round(set.n * sim.S.world.w * sim.S.world.h / 16000));
  }
}
export function addHerds(sim, k, lin, base, n, at) {
  const w = sim.world, rng = sim.rng, sp = SPECIES[k], herds = at ? 1 : Math.max(2, Math.round(n / 45));
  const landCell = (bank) => { for (let tries = 0; tries < 400; tries++) { const c = rng.int(w.N); if ((w.type[c] === LAND) && (bank < 0 || w.bank[c] === bank) && (!sp.eats.fish || w.dry.d[c] < 4)) return c; } return -1; };
  const made = [];
  for (let hI = 0; hI < herds; hI++) {
    let cx, cy;
    if (at) { cx = at[0]; cy = at[1]; } else { const c = landCell(sim.S.world.river ? hI % 2 : -1); if (c < 0) continue; cx = (c % w.W + 0.5) * CELL; cy = (Math.floor(c / w.W) + 0.5) * CELL; }
    const count = Math.floor(n / herds) + (hI < n % herds ? 1 : 0), spreadR = 30 + 7 * Math.sqrt(count);
    for (let i = 0; i < count; i++) {
      let x = cx, y = cy;
      for (let tries = 0; tries < 12; tries++) {
        x = cx + rng.gauss() * spreadR; y = cy + rng.gauss() * spreadR;
        if (x < 2 || y < 2 || x > w.width - 2 || y > w.height - 2) continue;
        const t = w.type[w.cellAt(x, y)]; if (t === LAND || t === POND) break;
      }
      if (x < 2 || y < 2 || x > w.width - 2 || y > w.height - 2) { x = cx; y = cy; }
      const a = makeAnimal(sim, k, lin, founder(base, rng, sim.S.genetics.spread), x, y, rng.next() < 0.7 ? 1 : 0.25 + 0.75 * rng.next());
      if (a.grow >= 1) a.born -= Math.round(rng.next() * 0.5 * a.lifeSteps);
      sim.animals.push(a); made.push(a);
    }
  }
  return made;
}

// ---- what the page gets for each animal, STRIDE numbers ----
//   0 x  1 y  2 vx  3 vy  4 heading  5 length  6 species  7 lineage  8 skin colour  9 lightness  10 colourfulness  11 pattern
//   12 neck  13 legs  14 tail  15 head  16 doing  17 id  18 bulk  19 health  20 marks (1 young, 2 hurt, 4 sick, 8 female, 16 resting)  21 hunger
export function pack(sim, out) {
  const A = sim.animals, n = A.length;
  for (let i = 0, o = 0; i < n; i++, o += STRIDE) {
    const a = A[i], g = a.g;
    out[o] = a.x; out[o + 1] = a.y; out[o + 2] = a.vx; out[o + 3] = a.vy; out[o + 4] = a.h; out[o + 5] = a.len; out[o + 6] = a.k; out[o + 7] = a.lin;
    out[o + 8] = g[G.hue]; out[o + 9] = g[G.light]; out[o + 10] = 0.3 + 0.6 * g[G.display] - 0.25 * g[G.camouflage]; out[o + 11] = g[G.pattern];
    out[o + 12] = Math.max(g[G.neck], g[G.reach] * 0.9); out[o + 13] = g[G.legs]; out[o + 14] = g[G.tail]; out[o + 15] = g[G.head];
    out[o + 16] = a.state; out[o + 17] = a.id; out[o + 18] = 0.5 * g[G.armour] + 0.5 * g[G.fat] * (a.energy / a.eMax); out[o + 19] = a.health;
    out[o + 20] = (a.grow < 1 ? 1 : 0) | (a.bleed > 0 || a.leg > 0 || a.jaw > 0 || a.ribs > 0 || a.wound > 0 ? 2 : 0) | (a.sick > 0 ? 4 : 0) | (a.sex ? 8 : 0) | (a.state === REST ? 16 : 0);
    out[o + 21] = 1 - a.energy / a.eMax;
  }
  return n;
}
export { WEAPONS };
